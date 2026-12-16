import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";

/** How far a finger may travel between down and up and still count as a tap rather than a drag.
 *  Larger than the mouse equivalent (CLICK_DRAG_THRESHOLD) on purpose — a finger deciding to tap
 *  still rolls a few pixels. */
const TAP_SLOP = 8;


/** What `toClient` below builds: enough of a pointer event for the plot's own handlers, and
 *  nothing more. Structural on purpose — nothing here is a real DOM event. */
export interface SyntheticPlotEvent {
  clientX: number;
  clientY: number;
  pointerType: string;
  pointerId: number;
  currentTarget: { getBoundingClientRect: () => DOMRect; setPointerCapture: () => void; releasePointerCapture: () => void };
  preventDefault: () => void;
  stopPropagation: () => void;
}

export interface UseMobilePointPlacementArgs {
  /** Off entirely on the desktop layout, and off with no tool selected — a chart being read rather
   *  than drawn on must keep its ordinary pan/zoom/hover behaviour. */
  enabled: boolean;
  /** The plot's own hit rect, for turning viewport coordinates into plot-local ones and back. */
  plotRef: RefObject<SVGRectElement>;
  /** Hands the finished position to whatever normally handles a click on the plot — a synthetic
   *  `{ clientX, clientY }`, which is all `useDrawingInteractions`' own placement path ever reads
   *  from the event (`toDataPoint` is typed for exactly that shape). Every tool is therefore
   *  driven unchanged, with no per-tool work here. */
  onCommit: (point: SyntheticPlotEvent) => void;
  /** Called with the same synthetic point whenever the marker moves, so a half-drawn tool's own
   *  rubber-band preview follows it — the second point of a trend line tracking the marker instead
   *  of a finger that isn't touching the screen. */
  onPreview: (point: SyntheticPlotEvent) => void;
}

/**
 * Touch placement for every drawing tool: tap once to drop a marker roughly where you want it,
 * then drag anywhere on the chart to nudge it precisely, then tap again to commit.
 *
 * The point of the middle step is that a fingertip is about 8mm wide and the thing being placed is
 * a pixel. Dragging *anywhere* — not on the marker itself, which the finger would then cover —
 * moves it by the same delta from wherever it already was, so the hand never hides the target.
 *
 * Deliberately a layer above `useDrawingInteractions` rather than a change inside it: this stages
 * a position and eventually replays it as an ordinary click, so every tool, and every multi-point
 * tool's every point, goes through its existing branch untouched. Nothing here knows what is being
 * drawn.
 */
export function useMobilePointPlacement({ enabled, plotRef, onCommit, onPreview }: UseMobilePointPlacementArgs) {
  // The staged marker, in plot-local pixels — null when nothing is being placed. Local rather than
  // viewport coordinates because that is what the overlay draws it in; the conversion back to
  // client space happens once, at commit.
  const [marker, setMarker] = useState<{ x: number; y: number } | null>(null);
  // Whether a press is currently being tracked — see the re-entry guard in onPointerDown.
  const gestureInFlightRef = useRef(false);

  /** The staged position dressed up as the event the plot's own handlers expect. `clientX`/`clientY`
   *  are what the placement path reads (see `toDataPoint`), but `handlePointerMove` also measures
   *  the plot off `currentTarget` and branches on `pointerType` — passing the bare coordinate pair
   *  threw on its very first line, on every frame of a drag, which is what made the marker move in
   *  fits. `currentTarget` is a stand-in rather than the element itself so that
   *  `setPointerCapture` stays a no-op: there is no pointer to capture here, the finger driving
   *  this is somewhere else on the screen entirely, and handing a real element a synthetic
   *  `pointerId` would throw in its place. */
  const toClient = useCallback(
    (local: { x: number; y: number }) => {
      const rect = plotRef.current?.getBoundingClientRect();
      return {
        clientX: (rect?.left ?? 0) + local.x,
        clientY: (rect?.top ?? 0) + local.y,
        pointerType: "touch",
        pointerId: -1,
        currentTarget: {
          getBoundingClientRect: () => plotRef.current?.getBoundingClientRect() ?? new DOMRect(),
          setPointerCapture: () => {},
          releasePointerCapture: () => {},
        },
        preventDefault: () => {},
        stopPropagation: () => {},
      };
    },
    [plotRef]
  );

  function onPointerDown(e: ReactPointerEvent<SVGRectElement>) {
    if (!enabled) return;
    e.stopPropagation();
    beginGesture(e, e.currentTarget);
  }

  /** Corps du geste, partagé par le toucher direct sur le tracé et par celui qui tombe sur un élément posé
   *  par-dessus (dessin, badge, ligne de prix) : au doigt, tout le graphique valide le point. */
  function beginGesture(e: { clientX: number; clientY: number; pointerId: number }, captureTarget: Element) {
    // One gesture at a time. A second contact landing on the plot mid-drag (the other thumb, a
    // palm) used to re-enter here and register a competing set of window listeners with its own
    // origin — two handlers writing conflicting positions until one of them tore everything down.
    if (gestureInFlightRef.current) return;
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect) return;
    gestureInFlightRef.current = true;
    // Deliberately no `e.preventDefault()` here: on a pointerdown it does nothing against touch
    // scrolling (only touch-action and the underlying touch events' own preventDefault do), and
    // leaving one in place made this hook look defended when it had no defence at all.
    try {
      captureTarget.setPointerCapture(e.pointerId);
    } catch {
      // A pointer that has already ended (a very fast tap) throws here and needs no capture.
    }
    const pointerId = e.pointerId;
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    // No marker yet: this press both creates one and starts dragging it, so a press-and-slide
    // places a point in a single gesture without giving up the tap-then-adjust rhythm.
    const origin = marker ?? { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const createdNow = marker === null;
    if (createdNow) {
      setMarker(origin);
      onPreview(toClient(origin));
    }
    // Window listeners for the rest of the gesture, not React props on the plot rect — the same
    // shape every other drag in this library uses (useSymbolProfileSplit, the details sheet's own
    // grab bar, the price-scale pan). A drag tracked through the element's own onPointerMove dies
    // the moment the browser retargets or cancels the pointer, which is exactly what it did here:
    // the marker crept a few pixels past the tap threshold and then stopped until the finger was
    // lifted and put down again. `pointercancel` is handled alongside `pointerup` for the same
    // reason — a cancelled pointer must end the gesture, not strand it.
    let moved = false;
    // THE guard that keeps Chrome/Android from taking the drag as a page scroll ~8px in and
    // firing `pointercancel` at it — which ended the gesture and read, exactly, as "the marker
    // moves a few pixels and freezes until the finger is lifted". Nothing else in this path
    // provides it: `touch-action: none` on the plot's SVG <rect> is silently dropped by Blink (a
    // non-replaced inline element, which the property excludes), a preventDefault on pointerdown
    // does not block scrolling, and a React `onTouchMove` is registered passive by React DOM and so
    // cannot cancel anything. d3-zoom is what does this for every *other* touch drag on the chart
    // (its `touchmoved` calls preventDefault on the native touchmove) — and d3-zoom is detached the
    // whole time a tool is active, i.e. the only time this hook runs. So this listener does the one
    // thing d3-zoom would have done: a non-passive touchmove that cancels the default.
    const swallowTouchMove = (ev: TouchEvent) => {
      if (ev.cancelable) ev.preventDefault();
    };
    window.addEventListener("touchmove", swallowTouchMove, { passive: false });
    // The nudge is a slow, deliberate press — a few pixels, well under Android's own touch slop
    // (~8dp, ~24 CSS px on a 3x screen). Held that still for ~500ms, Chrome fires its long-press:
    // a contextmenu, and with it a pointercancel that ends this gesture. That is the one cancel
    // `touch-action` does not govern and that a fast drawing drag never meets (it clears the slop
    // before the timer). `user-select`/touch-callout are off in CSS while placing; this swallows
    // the contextmenu itself, which is what actually stops Chrome cancelling the pointer.
    const swallowContextMenu = (ev: Event) => ev.preventDefault();
    window.addEventListener("contextmenu", swallowContextMenu);
    // Every handler is gated on the pointer that started the gesture — a resting thumb on the
    // tools rail, a palm on the bezel, a stray second tap Chrome cancels, all dispatch their own
    // pointerup/pointercancel at window, and an ungated onUp would end the real finger's drag with
    // them.
    // One React commit per animation frame, not one per pointermove. This is the fix that the
    // symptom actually called for: every commit here re-renders the whole chart — a full canvas
    // redraw, every ChartAxis re-measuring each of its tick labels against a fresh getScreenCTM
    // (that effect has no dependency array), and on the workspace a hover sync that re-renders
    // every sibling panel. A phone can't clear that inside Chrome's touch-ack budget, and when the
    // renderer doesn't answer in time the compositor takes the gesture and fires pointercancel —
    // which is what ended the drag "a few pixels in", right after the first move that had worked.
    // Coalescing to the frame caps the render rate at what the screen can show anyway; the finger's
    // last known position is always the one committed, so nothing visible is lost.
    let pending: { x: number; y: number } | null = null;
    let frame = 0;
    const flush = () => {
      frame = 0;
      if (!pending) return;
      const next = pending;
      pending = null;
      setMarker(next);
      onPreview(toClient(next));
    };
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;
      if (!moved && Math.hypot(dx, dy) <= TAP_SLOP) return;
      moved = true;
      pending = { x: origin.x + dx, y: origin.y + dy };
      if (!frame) frame = requestAnimationFrame(flush);
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      gestureInFlightRef.current = false;
      window.removeEventListener("touchmove", swallowTouchMove);
      window.removeEventListener("contextmenu", swallowContextMenu);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      // Land whatever the last frame hadn't flushed yet, so the committed/staged position is the
      // finger's final one and not a frame behind it.
      if (frame) {
        cancelAnimationFrame(frame);
        flush();
      }
      // Every other capture site in this library pairs set with release; leaving it held on an
      // SVG element across gestures is the flakiest corner of the pointer-events implementations.
      try {
        if (captureTarget.hasPointerCapture(pointerId)) captureTarget.releasePointerCapture(pointerId);
      } catch {
        // Already released by the browser on pointerup — nothing to undo.
      }
      // A tap on an *already staged* marker is the confirmation. A tap that created the marker is
      // the first half of the gesture and leaves it staged; a drag of either kind likewise leaves
      // it staged, so the position can be adjusted, and re-adjusted, before being committed.
      // Toucher et relâcher aussitôt, n'importe où sur le graphique, valide le point (demande utilisateur) : au premier
      // toucher il est validé là où le doigt s'est posé, ensuite c'est le repère posé qui l'est. Seul le glisser
      // laisse le repère en attente, pour l'ajuster.
      if (moved) return;
      setMarker(null);
      onCommit(toClient(origin));
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }

  // Un toucher qui tombe sur un élément dessiné par-dessus le tracé (dessin existant, badge, ligne de prix…) n'atteint
  // pas le rectangle du tracé : on le capte avant lui, tant qu'il reste dans la zone du tracé et hors des boutons.
  const beginGestureRef = useRef(beginGesture);
  beginGestureRef.current = beginGesture;
  useEffect(() => {
    if (!enabled) return;
    const onDownCapture = (ev: PointerEvent) => {
      const plot = plotRef.current;
      if (!plot || ev.target === plot) return;
      const target = ev.target as Element | null;
      if (target?.closest?.("button, a, input, select, textarea, [role='button'], [role='menu'], [role='dialog'], .lq-chart__placement-banner")) return;
      const r = plot.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) return;
      ev.stopPropagation();
      ev.preventDefault();
      beginGestureRef.current(ev, plot);
    };
    window.addEventListener("pointerdown", onDownCapture, true);
    return () => window.removeEventListener("pointerdown", onDownCapture, true);
  }, [enabled, plotRef]);

  /** Drops the staged marker without committing it — for whoever cancels the tool (Escape, picking
   *  another tool, finishing a drawing), so a stale marker can't outlive what it was placing. */
  const clear = useCallback(() => {
    gestureInFlightRef.current = false;
    setMarker(null);
  }, []);

  /** Pose le repère sans geste (en px du tracé) : le point suivant d'un dessin en cours, proposé à côté du précédent
   *  (ou la largeur d'un canal ajustée aux bougies). Un glisser n'importe où l'ajuste, un toucher le valide. */
  const stage = useCallback(
    (local: { x: number; y: number }) => {
      setMarker(local);
      onPreview(toClient(local));
    },
    [onPreview, toClient],
  );

  /** Valide le repère posé (bouton « Valider » de la bannière). */
  const confirm = useCallback(() => {
    if (!marker) return;
    setMarker(null);
    onCommit(toClient(marker));
  }, [marker, onCommit, toClient]);

  return { marker: enabled ? marker : null, onPointerDown, clear, stage, confirm };
}
