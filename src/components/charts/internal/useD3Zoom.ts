import { useEffect, useRef, useState, type RefObject } from "react";
import * as d3 from "d3";
import { PAN_SMOOTHING_MS, PINCH_INERTIA_MS, WHEEL_ZOOM_SMOOTHING_MS, PanVelocityTracker, prefersReducedMotion, startPanInertia, type PanInertiaHandle } from "./panInertia";

export interface UseD3ZoomOptions {
  width: number;
  height: number;
  /** [min, max] scale factor. Default [1, 8]. */
  scaleExtent?: [number, number];
  enabled?: boolean;
  onZoom: (transform: d3.ZoomTransform) => void;
  /** Extra predicate (on top of d3-zoom's own default filter) to reject a gesture — e.g.
   *  rejecting a drag that starts on top of a draggable annotation so it doesn't also pan the
   *  chart underneath it. Read fresh on every event (not memoized — always pass the live value,
   *  a ref-backed callback works well here). */
  filter?: (event: Event) => boolean;
  /** Overrides d3-zoom's own default translateExtent-based clamping of the resulting transform
   *  — e.g. allowing panning past the data's own edges by an amount that scales with the current
   *  zoom level, which a fixed translateExtent can't express (it clamps in constant world units,
   *  not as a fraction of the current viewport). Read fresh on every event, same as `filter`. */
  constrain?: (transform: d3.ZoomTransform, extent: [[number, number], [number, number]], translateExtent: [[number, number], [number, number]]) => d3.ZoomTransform;
  /** Called on every zoom/pan the *user* makes on the element (drag, wheel, pinch) — never for a
   *  transform applied through `setTransform`/`setTransformAnimated`/`reset`. Lets the caller tell
   *  "the user took the view" apart from its own programmatic moves. Read fresh, like `filter`. */
  onUserZoom?: () => void;
  /** Inertie au relâchement d'un glisser rapide (voir panInertia.ts) : la vue continue un peu sur sa lancée, à
   *  travers `constrain` à chaque image, et repasse par `onZoom`/`onUserZoom` comme pendant le glisser. Défaut vrai. */
  panInertia?: boolean;
  /** Axes que l'inertie prolonge — ceux que le graphique lit vraiment dans la transformation (un graphique qui ne se
   *  déplace qu'en X ignore `y`). Défaut `"xy"`. */
  inertiaAxes?: "x" | "y" | "xy";
  /** Vrai pendant qu'un autre geste a pris le pointeur en cours de route (le dessin à main levée du graphique, armé
   *  par un appui maintenu) : le glisser que d3-zoom avait commencé ne déplace plus la vue, et finit sans inertie. Lu à
   *  chaque évènement. */
  suspendedRef?: { current: boolean };
  /** Glisser amorti : pendant qu'on tient le bouton, la vue rejoint le pointeur en douceur (quelques dizaines de
   *  millisecondes) au lieu de sauter à chaque évènement. Défaut vrai ; jamais sous `prefers-reduced-motion`. */
  panSmoothing?: boolean;
}

export interface UseD3ZoomResult<T extends Element> {
  ref: RefObject<T>;
  reset: () => void;
  /** Imperatively apply a transform (e.g. from a drag on the axis strip) — goes through the
   *  d3-zoom behavior itself so its internally-tracked state stays in sync with wheel/drag input. */
  setTransform: (transform: d3.ZoomTransform) => void;
  /** Same as `setTransform`, animated (e.g. the "zoom in on this rectangle" drawing tool) — same
   *  transition `reset` itself already applies toward identity specifically, generalized to any
   *  target transform. */
  setTransformAnimated: (transform: d3.ZoomTransform, duration?: number) => void;
}

/**
 * Wires a d3-zoom behavior (wheel/pinch to zoom, drag to pan) onto the
 * returned ref's element — typically a transparent overlay `<rect>` on
 * top of the plot area. Call `reset()` to animate back to identity.
 */
export function useD3Zoom<T extends Element>({
  width,
  height,
  scaleExtent = [1, 8],
  enabled = true,
  onZoom,
  filter,
  constrain,
  onUserZoom,
  panInertia = true,
  inertiaAxes = "xy",
  suspendedRef,
  panSmoothing = true,
}: UseD3ZoomOptions): UseD3ZoomResult<T> {
  const behaviorRef = useRef<d3.ZoomBehavior<T, unknown> | null>(null);
  const onZoomRef = useRef(onZoom);
  onZoomRef.current = onZoom;
  // Mirrors whatever `onZoom` was last called with — real gesture, `setTransform`, or
  // `setTransformAnimated`'s own per-frame calls alike — purely so the latter has a known
  // starting point to interpolate *from* without needing its own separate "last transform" prop
  // threaded in from outside.
  const lastTransformRef = useRef(d3.zoomIdentity);
  function emitZoom(t: d3.ZoomTransform) {
    lastTransformRef.current = t;
    onZoomRef.current(t);
  }
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const constrainRef = useRef(constrain);
  constrainRef.current = constrain;
  const onUserZoomRef = useRef(onUserZoom);
  onUserZoomRef.current = onUserZoom;
  const suspendedRefRef = useRef(suspendedRef);
  suspendedRefRef.current = suspendedRef;
  const inertiaOptionsRef = useRef({ panInertia, inertiaAxes, panSmoothing });
  inertiaOptionsRef.current = { panInertia, inertiaAxes, panSmoothing };
  // Le glisser amorti en cours (voir `panSmoothing`) : la vue montrée court après celle du pointeur.
  const followRef = useRef<{ shown: d3.ZoomTransform; target: d3.ZoomTransform; frame: number; last: number; el: Element } | null>(null);
  /** Arrête le suivi. La vue montrée devient celle de d3-zoom, pour que le geste suivant reparte de là. */
  function stopFollow() {
    const f = followRef.current;
    if (!f) return;
    followRef.current = null;
    window.cancelAnimationFrame(f.frame);
    (f.el as unknown as { __zoom: d3.ZoomTransform }).__zoom = f.shown;
  }
  // L'inertie en cours, arrêtée par tout nouveau geste et toute transformation appliquée par programme.
  const inertiaRef = useRef<PanInertiaHandle | null>(null);
  function stopInertia() {
    stopFollow();
    inertiaRef.current?.cancel();
    inertiaRef.current = null;
  }
  const [scaleMin, scaleMax] = scaleExtent;

  // A plain `useRef` never tells this hook when its *element* gets swapped for a new one — e.g.
  // the plot area unmounting/remounting when toggling SeasonalityView on and off leaves the
  // attach effect below none the wiser, since `ref.current` isn't itself a dependency (refs never
  // trigger re-renders) and nothing else in the effect's own deps necessarily changes across that
  // remount. The result: the fresh element never gets d3-zoom's event listeners, and pan/zoom
  // silently stops working the moment the user comes back. `current` is instead a getter/setter
  // pair over a plain variable — functionally identical to a normal ref for every existing reader
  // (`ref.current`, `ref={ref}` in JSX), but the setter (which React calls on mount *and* unmount)
  // bumps `mountTick`, so the effect's dependency array below can see the swap and re-attach.
  const [mountTick, setMountTick] = useState(0);
  const nodeRef = useRef<{ current: T | null }>();
  if (!nodeRef.current) {
    let node: T | null = null;
    nodeRef.current = Object.defineProperty({} as { current: T | null }, "current", {
      get: () => node,
      set: (v: T | null) => {
        node = v;
        setMountTick((t) => t + 1);
      },
      enumerable: true,
    });
  }
  const ref = nodeRef.current;

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled || width <= 0 || height <= 0) return;

    const behavior = d3
      .zoom<T, unknown>()
      .scaleExtent([scaleMin, scaleMax])
      .translateExtent([
        [0, 0],
        [width, height],
      ])
      .extent([
        [0, 0],
        [width, height],
      ])
      .filter((event: Event & { ctrlKey?: boolean; button?: number }) => {
        // Mirrors d3-zoom's own default filter exactly (ctrl+wheel is a trackpad pinch gesture,
        // not a modifier click, so it stays allowed; only ctrl+drag/click is rejected).
        const defaultOk = (!event.ctrlKey || event.type === "wheel") && !event.button;
        // Deux doigts (ou plus) posés : toujours un zoom au pincement, même si l'un d'eux est sur un dessin, un
        // indicateur ou une mesure (que le filtre de l'appelant refuse pour un doigt seul). d3-zoom reprend alors
        // tous les doigts posés (event.touches), le premier compris, même si son propre appui avait été refusé.
        if (event.type === "touchstart" && ((event as unknown as TouchEvent).touches?.length ?? 0) >= 2) return true;
        return defaultOk && (filterRef.current ? filterRef.current(event) : true);
      })
      .on("start", (event: d3.D3ZoomEvent<T, unknown>) => {
        // Les images de l'inertie passent elles-mêmes par d3-zoom (`translateBy`) : ce n'est pas un nouveau geste.
        if (inertiaStepping) return;
        stopInertia();
        if (wheelZoom && (event.sourceEvent as Event | null)?.type !== "wheel") {
          window.cancelAnimationFrame(wheelZoom.frame);
          wheelZoom = null;
        }
        const source = event.sourceEvent as (Event & { touches?: TouchList }) | null;
        // Seul un glisser à un doigt ou à la souris peut finir en inertie — ni la molette, ni un pincement, ni une
        // transformation appliquée par programme (sans `sourceEvent`).
        const drag = !!source && (source.type === "mousedown" || (source.type === "touchstart" && (source.touches?.length ?? 0) === 1));
        gesture = { drag, k: event.transform.k, suspended: false };
        tracker.reset();
        if (drag) tracker.push(event.transform.x, event.transform.y);
      })
      .on("zoom", (event: d3.D3ZoomEvent<T, unknown>) => {
        // Geste repris en cours de route (voir `suspendedRef`) : la vue reste où elle est. d3-zoom a déjà rangé sa
        // nouvelle transformation sur l'élément ; on y remet la dernière émise, pour que le geste suivant reparte de là.
        if (event.sourceEvent && suspendedRefRef.current?.current) {
          if (gesture) gesture.suspended = true;
          (el as unknown as { __zoom: d3.ZoomTransform }).__zoom = lastTransformRef.current;
          return;
        }
        // d3-zoom only attaches a `sourceEvent` to zooms driven by real input; a `zoom.transform`
        // call (setTransform & co.) arrives with none.
        if (event.sourceEvent) onUserZoomRef.current?.();
        const source = event.sourceEvent as (Event & { touches?: TouchList }) | null;
        if (gesture?.drag && source && (source.type === "mousemove" || source.type === "touchmove")) {
          // Un deuxième doigt ou un changement d'échelle : c'est un pincement, pas un glisser.
          if (event.transform.k !== gesture.k || (source.touches?.length ?? 1) > 1) gesture.drag = false;
          else {
            tracker.push(event.transform.x, event.transform.y);
            if (inertiaOptionsRef.current.panSmoothing && !prefersReducedMotion() && typeof window.requestAnimationFrame === "function") {
              followTo(event.transform);
              return;
            }
          }
        }
        stopFollow();
        // Pincement à deux doigts : on garde l'échelle des ~100 dernières ms, pour l'élan au relâchement.
        if (gesture && source?.type === "touchmove" && (source.touches?.length ?? 0) >= 2) {
          const touches = source.touches!;
          const rect = el.getBoundingClientRect();
          const p: [number, number] = [(touches[0]!.clientX + touches[1]!.clientX) / 2 - rect.left, (touches[0]!.clientY + touches[1]!.clientY) / 2 - rect.top];
          const t = performance.now();
          const samples = (gesture.pinch ??= []);
          samples.push({ t, lk: Math.log(event.transform.k), p });
          while (samples.length > 2 && samples[0]!.t < t - 120) samples.shift();
        }
        emitZoom(event.transform);
      })
      .on("end", () => {
        if (inertiaStepping) return;
        // Un suivi encore en route : sans inertie il finit son chemin jusqu'au pointeur ; avec, l'inertie part de la vue
        // montrée (sa propre course couvre l'écart restant).
        const ended = gesture;
        gesture = null;
        const { panInertia: inertiaOn, inertiaAxes: axes } = inertiaOptionsRef.current;
        if (ended?.suspended) {
          (el as unknown as { __zoom: d3.ZoomTransform }).__zoom = lastTransformRef.current;
          return;
        }
        // Élan du pincement : le zoom continue un peu dans le même sens et ralentit, au lieu de s'arrêter net.
        if (ended?.pinch && ended.pinch.length >= 2 && inertiaOn && !prefersReducedMotion()) {
          const first = ended.pinch[0]!;
          const last = ended.pinch[ended.pinch.length - 1]!;
          const now = performance.now();
          if (now - last.t < 90 && last.t > first.t) {
            let v = (last.lk - first.lk) / (last.t - first.t);
            if (Math.abs(v) > 0.0004) {
              v = Math.max(-0.006, Math.min(0.006, v));
              let prev = now;
              const run = { done: false, frame: 0, cancel() { run.done = true; window.cancelAnimationFrame(run.frame); } };
              const tick = () => {
                if (run.done || behaviorRef.current !== behavior) return;
                const t = performance.now();
                const dt = t - prev;
                prev = t;
                v *= Math.exp(-dt / PINCH_INERTIA_MS);
                const k = d3.zoomTransform(el).k;
                const next = Math.max(scaleMin, Math.min(scaleMax, k * Math.exp(v * dt)));
                inertiaStepping = true;
                try {
                  behavior.scaleTo(selection, next, last.p);
                } finally {
                  inertiaStepping = false;
                }
                onUserZoomRef.current?.();
                if (Math.abs(v) < 0.00005 || next === k) return;
                run.frame = window.requestAnimationFrame(tick);
              };
              run.frame = window.requestAnimationFrame(tick);
              inertiaRef.current = run as unknown as PanInertiaHandle;
            }
          }
          return;
        }
        if (!ended?.drag || !inertiaOn) return;
        const velocity = tracker.release();
        if (!velocity) return;
        stopFollow();
        if (axes === "x") velocity.vy = 0;
        if (axes === "y") velocity.vx = 0;
        inertiaRef.current = startPanInertia(velocity, (dx, dy) => {
          if (behaviorRef.current !== behavior) {
            stopInertia();
            return;
          }
          const before = d3.zoomTransform(el);
          inertiaStepping = true;
          try {
            behavior.translateBy(selection, dx / before.k, dy / before.k);
          } finally {
            inertiaStepping = false;
          }
          // L'inertie prolonge le geste de l'utilisateur : même annonce qu'une image du glisser.
          onUserZoomRef.current?.();
          const after = d3.zoomTransform(el);
          return { dx: after.x - before.x, dy: after.y - before.y };
        });
      });

    // Captures d3-zoom's own default translateExtent-based constrain function before
    // (optionally) overriding it below, so a caller-supplied `constrain` can still be swapped in
    // and out (e.g. re-enabled/disabled) via the ref without losing the fallback.
    const defaultConstrain = behavior.constrain();
    behavior.constrain((transform, extent, translateExtent) =>
      constrainRef.current ? constrainRef.current(transform, extent, translateExtent) : defaultConstrain(transform, extent, translateExtent)
    );

    behaviorRef.current = behavior;
    const selection = d3.select(el);
    // Le geste d3-zoom en cours (voir les écouteurs "start"/"zoom"/"end" plus haut) et la vitesse mesurée pendant.
    let gesture: { drag: boolean; k: number; suspended: boolean; pinch?: { t: number; lk: number; p: [number, number] }[] } | null = null;
    const tracker = new PanVelocityTracker();
    let inertiaStepping = false;
    // Zoom à la molette en cours (voir plus bas) : l'échelle visée et le point sous le pointeur.
    let wheelZoom: { target: number; point: [number, number]; last: number; frame: number } | null = null;
    // Une image du glisser amorti : la vue montrée parcourt la part 1 − e^(−dt/τ) de l'écart qui la sépare du pointeur.
    const followTo = (target: d3.ZoomTransform) => {
      const f = followRef.current;
      if (f) {
        f.target = target;
        return;
      }
      const state = { shown: lastTransformRef.current, target, frame: 0, last: performance.now(), el };
      followRef.current = state;
      const tick = () => {
        if (followRef.current !== state) return;
        const t = performance.now();
        const a = 1 - Math.exp(-(t - state.last) / PAN_SMOOTHING_MS);
        state.last = t;
        const { shown, target: to } = state;
        const x = shown.x + (to.x - shown.x) * a;
        const y = shown.y + (to.y - shown.y) * a;
        const close = Math.abs(to.x - x) < 0.5 && Math.abs(to.y - y) < 0.5;
        state.shown = close ? to : new d3.ZoomTransform(to.k, x, y);
        emitZoom(state.shown);
        if (close) {
          followRef.current = null;
          return;
        }
        state.frame = window.requestAnimationFrame(tick);
      };
      state.frame = window.requestAnimationFrame(tick);
    };
    // d3-zoom garde le geste en cours sur l'élément (`__zooming`, avec les doigts posés). Un comportement rattaché en
    // plein toucher (la hauteur du graphique change quand la barre d'adresse d'un mobile apparaît ou disparaît) ou un
    // toucher dont la fin s'est perdue laissait ce geste orphelin : chaque nouveau doigt devenait le « deuxième » d'un
    // pincement figé, et ni le zoom ni le déplacement dans le temps ne répondaient plus — le glisser vertical, géré à
    // part, si. Le geste repart donc de zéro au rattachement, et à chaque nouveau toucher à un seul doigt.
    delete (el as unknown as { __zooming?: unknown }).__zooming;
    const freshTouch = (event: TouchEvent) => {
      if (event.touches.length === 1) delete (el as unknown as { __zooming?: unknown }).__zooming;
    };
    el.addEventListener("touchstart", freshTouch as EventListener, { capture: true, passive: true });
    selection.call(behavior);
    // Molette horizontale (deuxième molette d'une souris, glisser à deux doigts d'un pavé tactile) : déplacement dans
    // le temps, pas un zoom — d3-zoom ne lit que `deltaY`. Le reste (molette verticale : zoom) est laissé à d3-zoom.
    const zoomWheel = selection.on("wheel.zoom") as ((this: T, event: WheelEvent, d: unknown) => void) | undefined;
    selection.on("wheel.zoom", function (this: T, event: WheelEvent, d: unknown) {
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if (filterRef.current && !filterRef.current(event)) {
        zoomWheel?.call(this, event, d);
        return;
      }
      if (!horizontal || event.ctrlKey) {
        // Zoom amorti : la molette fixe une échelle visée, la vue la rejoint en douceur (pas de saut à chaque cran,
        // pas d'arrêt net). Même pas que d3-zoom (2^(−deltaY × 0,002), ×10 pour le pincement d'un pavé tactile).
        if (prefersReducedMotion() || typeof window.requestAnimationFrame !== "function") {
          zoomWheel?.call(this, event, d);
          return;
        }
        event.preventDefault();
        stopInertia();
        const unit = event.deltaMode === 1 ? 0.05 : event.deltaMode ? 1 : 0.002;
        const factor = Math.pow(2, -event.deltaY * unit * (event.ctrlKey ? 10 : 1));
        const point = d3.pointer(event, this as unknown as Element) as [number, number];
        const current = d3.zoomTransform(this as unknown as Element).k;
        const w = wheelZoom;
        const base = w ? w.target : current;
        const target = Math.max(scaleMin, Math.min(scaleMax, base * factor));
        onUserZoomRef.current?.();
        if (w) {
          w.target = target;
          w.point = point;
          return;
        }
        const state = { target, point, last: performance.now(), frame: 0 };
        wheelZoom = state;
        const tick = () => {
          if (wheelZoom !== state || behaviorRef.current !== behavior) return;
          const t = performance.now();
          const a = 1 - Math.exp(-(t - state.last) / WHEEL_ZOOM_SMOOTHING_MS);
          state.last = t;
          const k = d3.zoomTransform(el).k;
          const close = Math.abs(Math.log(state.target / k)) < 0.002;
          const next = close ? state.target : k * Math.pow(state.target / k, a);
          inertiaStepping = true;
          try {
            behavior.scaleTo(selection, next, state.point);
          } finally {
            inertiaStepping = false;
          }
          onUserZoomRef.current?.();
          if (close || d3.zoomTransform(el).k === k) {
            wheelZoom = null;
            return;
          }
          state.frame = window.requestAnimationFrame(tick);
        };
        state.frame = window.requestAnimationFrame(tick);
        return;
      }
      event.preventDefault();
      // Lignes ou pages (Firefox) ramenées en pixels ; vers la droite = plus récent.
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1;
      const k = d3.zoomTransform(this as unknown as Element).k;
      onUserZoomRef.current?.();
      behavior.translateBy(selection, (-event.deltaX * unit) / k, 0);
    });
    // d3-zoom garde sa transformation sur l'élément (`__zoom`) et repart de là au geste suivant. Une
    // transformation appliquée pendant que le comportement était détaché (outil de dessin actif :
    // `setTransform` retombe alors sur `emitZoom`) ou avant un remontage de l'élément ne l'a pas
    // mise à jour, et le premier glisser ramènerait la vue d'avant. On la recale donc sur la
    // dernière transformation émise — par exemple un graphique lié qui a suivi un autre pendant
    // qu'un outil était armé.
    selection.property("__zoom", lastTransformRef.current);

    return () => {
      stopInertia();
      if (wheelZoom) window.cancelAnimationFrame(wheelZoom.frame);
      wheelZoom = null;
      el.removeEventListener("touchstart", freshTouch as EventListener, { capture: true });
      selection.on(".zoom", null);
      delete (el as unknown as { __zooming?: unknown }).__zooming;
      behaviorRef.current = null;
    };
  }, [enabled, width, height, scaleMin, scaleMax, mountTick, ref]);

  function setTransformAnimated(t: d3.ZoomTransform, duration = 250) {
    stopInertia();
    const el = ref.current;
    const behavior = behaviorRef.current;
    if (el && behavior) {
      d3.select(el).transition().duration(duration).call(behavior.transform, t);
      return;
    }
    // No attached zoom behavior right now — e.g. the "zoom in on this rectangle" drawing tool
    // calling this from *inside* its own active-tool click handling, exactly when `enabled`
    // (`zoomable && activeTool === null`) is false and the attach effect above has torn the real
    // behavior down (see its own cleanup) so plain click-drag panning doesn't fight the tool's own
    // click-to-place gesture. Falling back to a real d3-zoom call here would silently no-op, so
    // this instead drives the same k/x/y interpolation directly — the same plain lerp a
    // ZoomTransform (no registered custom d3.interpolate for it) already reduces to once handed
    // to `selection.transition().call(behavior.transform, …)` in the attached branch above.
    const start = lastTransformRef.current;
    const kAt = d3.interpolateNumber(start.k, t.k);
    const xAt = d3.interpolateNumber(start.x, t.x);
    const yAt = d3.interpolateNumber(start.y, t.y);
    // A detached, never-rendered `<div>` — not `{}`/`null` — purely because d3-transition needs a
    // real object it can privately stash its own bookkeeping on (`__transition`) for the
    // duration; nothing about it is ever read, rendered, or attached to the document.
    d3.select(document.createElement("div"))
      .transition()
      .duration(duration)
      .tween("zoom", () => (time: number) => {
        emitZoom(new d3.ZoomTransform(kAt(time), xAt(time), yAt(time)));
      });
  }

  return {
    ref,
    reset: () => setTransformAnimated(d3.zoomIdentity),
    setTransform: (t: d3.ZoomTransform) => {
      stopInertia();
      const el = ref.current;
      const behavior = behaviorRef.current;
      if (el && behavior) {
        d3.select(el).call(behavior.transform, t);
      } else {
        emitZoom(t);
      }
    },
    setTransformAnimated,
  };
}
