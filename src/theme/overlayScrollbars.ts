import { interruptInertialScroll } from "../components/primitives/inertialScroll";

/**
 * Barres de défilement dessinées par-dessus le contenu, pour toute l'application (page et zones qui défilent dedans).
 *
 * Une barre native, même transparente, prend sa largeur : la page est plus étroite dès qu'elle déborde, et tout se
 * décale de 10 à 17 px quand on passe d'une page courte à une longue, ou quand une zone se met à déborder. Ici la barre
 * native est masquée partout (`scrollbar-width: none`, `::-webkit-scrollbar` sans largeur) et remplacée par un pouce
 * fin posé sur le bord droit (ou bas) de l'élément qui défile, dans un calque fixe au-dessus de tout :
 *
 * - il apparaît pendant le défilement, quelle qu'en soit la cause (molette et son inertie, pavé tactile, clavier,
 *   `scrollTo`…), suit la position à chaque image (un seul écouteur passif + `requestAnimationFrame`) et s'efface
 *   800 ms après le dernier mouvement, en fondu (direct sous `prefers-reduced-motion: reduce`) ;
 * - pointeur amené contre le bord d'une zone qui déborde : le pouce apparaît et se saisit à la souris (le glisser arrête
 *   une inertie en cours) ; un clic dans la piste avance d'une page. Hors de ce bord fin, il ne capte aucun clic ;
 * - rien au toucher ni sans souris (`(hover: hover) and (pointer: fine)` faux) : la barre flottante du système reste ;
 * - ignoré pour les zones dont la barre est volontairement cachée (bandes d'onglets, colonnes d'outils qui dessinent
 *   leur propre pouce…) : attribut `data-lq-scrollbar="none"`, propriété CSS `--lq-scrollbar: none` posée sur la zone,
 *   ou sélecteur passé dans `exclude` ;
 * - le clavier, le lecteur d'écran et le défilement lui-même ne changent pas : le calque est `aria-hidden` et ne reçoit
 *   jamais le focus.
 */

export interface OverlayScrollbarsOptions {
  /** Zones à laisser sans barre, en plus de la liste du kit (`OVERLAY_SCROLLBAR_EXCLUDE`). */
  exclude?: string;
  /** Temps sans mouvement avant que la barre s'efface (ms). Par défaut 800. */
  hideDelay?: number;
}

/** Classe posée sur `<html>` : masque les barres natives (pointeur fin seulement). */
export const OVERLAY_SCROLLBARS_CLASS = "lq-overlay-scrollbars";

/** Zones du kit dont la barre est cachée exprès (bandes qui défilent de côté, colonne d'outils à pouce propre…). */
export const OVERLAY_SCROLLBAR_EXCLUDE = [
  '[data-lq-scrollbar="none"]',
  ".lq-chart__tools-rail-items",
  ".lq-chart__header",
  ".lq-chart__modal-filter-list--vertical",
  ".lq-quant__runs",
  ".lq-script-editor-panel__files-scroller",
  ".lq-strategy__tabs",
  ".lq-financials__tabs",
  ".lq-chart-workspace__mobile-topbar",
  ".lq-chart-workspace__side-rail",
  ".lq-chart-workspace__mobile-tabs-scroll",
  ".lq-ws-top__tabs",
  ".lq-ws-status",
  ".lq-floating-nav__list",
  ".lq-demand--vertical",
  ".lq-icon-dock--horizontal",
].join(", ");

const POINTER_QUERY = "(hover: hover) and (pointer: fine)";
/** Largeur de la bande sensible contre le bord (et de la piste saisissable). */
const EDGE = 12;
/** Écart entre le pouce et le bord de la zone. */
const INSET = 2;
const THUMB = 6;
const THUMB_ACTIVE = 8;
const MIN_THUMB = 28;
const FADE_MS = 160;
const SCROLLABLE_OVERFLOW = /^(auto|scroll|overlay)$/;

const STYLE_ID = "lq-overlay-scrollbars-style";
const STYLE = `
@media ${POINTER_QUERY} {
  html.${OVERLAY_SCROLLBARS_CLASS}, html.${OVERLAY_SCROLLBARS_CLASS} * { scrollbar-width: none !important; }
  html.${OVERLAY_SCROLLBARS_CLASS}::-webkit-scrollbar, html.${OVERLAY_SCROLLBARS_CLASS} ::-webkit-scrollbar { display: none !important; width: 0 !important; height: 0 !important; background: transparent !important; }
}
.lq-oscroll { position: fixed; inset: 0; z-index: 2147483000; pointer-events: none; overflow: hidden; contain: strict; }
.lq-oscroll__track { position: absolute; left: 0; top: 0; pointer-events: none; opacity: 0; transition: opacity ${FADE_MS}ms ease; }
.lq-oscroll__track--shown { opacity: 1; }
.lq-oscroll__track--grab { pointer-events: auto; cursor: default; }
.lq-oscroll__thumb { position: absolute; border-radius: 999px; background: currentColor; opacity: 0.42; transition: opacity 120ms ease, width 120ms ease, height 120ms ease; }
.lq-oscroll__track--y .lq-oscroll__thumb { top: 0; right: ${INSET}px; width: ${THUMB}px; }
.lq-oscroll__track--x .lq-oscroll__thumb { left: 0; bottom: ${INSET}px; height: ${THUMB}px; }
.lq-oscroll__track--grab.lq-oscroll__track--y .lq-oscroll__thumb { width: ${THUMB_ACTIVE}px; opacity: 0.58; }
.lq-oscroll__track--grab.lq-oscroll__track--x .lq-oscroll__thumb { height: ${THUMB_ACTIVE}px; opacity: 0.58; }
.lq-oscroll__track--dragging .lq-oscroll__thumb { opacity: 0.7; }
@media (prefers-reduced-motion: reduce) {
  .lq-oscroll__track, .lq-oscroll__thumb { transition: none; }
}
`;

type Axis = "x" | "y";

/** Taille et décalage du pouce dans sa piste : proportionnels à la part visible et à la position. */
export function thumbGeometry(track: number, viewport: number, content: number, pos: number, minThumb = MIN_THUMB): { size: number; offset: number } {
  const max = content - viewport;
  if (track <= 0 || max <= 0) return { size: Math.max(0, track), offset: 0 };
  const size = Math.min(track, Math.max(Math.min(minThumb, track), (viewport / content) * track));
  const ratio = Math.min(1, Math.max(0, pos / max));
  return { size, offset: ratio * (track - size) };
}

/** Position de défilement quand le pouce a été tiré de `delta` pixels depuis `startPos`. */
export function scrollForThumbDrag(startPos: number, delta: number, track: number, thumb: number, viewport: number, content: number): number {
  const max = Math.max(0, content - viewport);
  const room = track - thumb;
  if (room <= 0 || max <= 0) return Math.min(max, Math.max(0, startPos));
  return Math.min(max, Math.max(0, startPos + (delta * max) / room));
}

function isDocumentScroller(el: Element): boolean {
  return el.ownerDocument.scrollingElement === el;
}

function overflowOf(el: Element, axis: Axis): string {
  const view = el.ownerDocument.defaultView;
  if (!view) return "hidden";
  if (isDocumentScroller(el)) {
    const doc = el.ownerDocument;
    const html = view.getComputedStyle(doc.documentElement);
    const src = html.overflowX === "visible" && html.overflowY === "visible" && doc.body ? view.getComputedStyle(doc.body) : html;
    const v = axis === "y" ? src.overflowY : src.overflowX;
    return v === "hidden" || v === "clip" ? "hidden" : "auto";
  }
  const style = view.getComputedStyle(el);
  return axis === "y" ? style.overflowY : style.overflowX;
}

function overflows(el: Element, axis: Axis): boolean {
  return axis === "y" ? el.scrollHeight - el.clientHeight > 1 : el.scrollWidth - el.clientWidth > 1;
}

/** Rectangle visible de la zone (la fenêtre pour la page), sans ses bordures. */
function boxOf(el: Element): { left: number; top: number; width: number; height: number } {
  if (isDocumentScroller(el)) {
    const root = el.ownerDocument.documentElement;
    return { left: 0, top: 0, width: root.clientWidth, height: root.clientHeight };
  }
  const r = el.getBoundingClientRect();
  const h = el as HTMLElement;
  return { left: r.left + h.clientLeft, top: r.top + h.clientTop, width: h.clientWidth, height: h.clientHeight };
}

interface Bar {
  el: Element;
  axis: Axis;
  track: HTMLDivElement;
  thumb: HTMLDivElement;
  shown: boolean;
  near: boolean;
  drag: { id: number; start: number; pos: number; track: number; thumb: number } | null;
  hideTimer: number;
  removeTimer: number;
  /** Dernière géométrie posée (piste, pouce), pour le glisser. */
  trackLen: number;
  thumbLen: number;
}

let uninstallCurrent: (() => void) | null = null;

/** Branche les barres dessinées par-dessus le contenu (une seule fois) ; rend la fonction qui les retire. */
export function installOverlayScrollbars(options: OverlayScrollbarsOptions = {}): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};
  if (uninstallCurrent) return uninstallCurrent;

  const doc = document;
  const win = window;
  const hideDelay = options.hideDelay ?? 800;
  const exclude = [OVERLAY_SCROLLBAR_EXCLUDE, options.exclude].filter(Boolean).join(", ");
  const media = win.matchMedia?.(POINTER_QUERY);
  let active = media ? media.matches : true;

  // `--lq-scrollbar` ne doit valoir que pour l'élément qui le pose, pas pour les zones qu'il contient.
  try {
    (win.CSS as { registerProperty?: (d: { name: string; syntax: string; inherits: boolean; initialValue?: string }) => void } | undefined)?.registerProperty?.({ name: "--lq-scrollbar", syntax: "*", inherits: false });
  } catch {
    /* déjà déclarée */
  }

  let style = doc.getElementById(STYLE_ID) as HTMLStyleElement | null;
  const ownStyle = !style;
  if (!style) {
    style = doc.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    doc.head.appendChild(style);
  }
  doc.documentElement.classList.add(OVERLAY_SCROLLBARS_CLASS);

  let layer: HTMLDivElement | null = null;
  const ensureLayer = () => {
    if (!layer) {
      layer = doc.createElement("div");
      layer.className = "lq-oscroll";
      layer.setAttribute("aria-hidden", "true");
    }
    if (!layer.isConnected) doc.body.appendChild(layer);
    return layer;
  };

  const bars = new Map<Element, { x?: Bar; y?: Bar }>();
  const lastPos = new WeakMap<Element, { left: number; top: number }>();

  const excluded = (el: Element) => {
    if (isDocumentScroller(el)) return false;
    try {
      if (exclude && el.matches(exclude)) return true;
    } catch {
      /* sélecteur invalide : ignoré */
    }
    const v = win.getComputedStyle(el).getPropertyValue("--lq-scrollbar").trim();
    return v === "none";
  };

  const canShow = (el: Element, axis: Axis) => el.isConnected && overflows(el, axis) && SCROLLABLE_OVERFLOW.test(overflowOf(el, axis)) && !excluded(el);

  const place = (bar: Bar) => {
    const { el, axis } = bar;
    if (!el.isConnected || !overflows(el, axis)) {
      hideNow(bar);
      return;
    }
    const box = boxOf(el);
    const other = axis === "y" ? bars.get(el)?.x : bars.get(el)?.y;
    const corner = other?.shown ? EDGE : INSET;
    if (axis === "y") {
      const len = Math.max(0, box.height - INSET - corner);
      const g = thumbGeometry(len, el.clientHeight, el.scrollHeight, el.scrollTop);
      bar.track.style.transform = `translate(${box.left + box.width - EDGE}px, ${box.top + INSET}px)`;
      bar.track.style.width = `${EDGE}px`;
      bar.track.style.height = `${len}px`;
      bar.thumb.style.height = `${g.size}px`;
      bar.thumb.style.transform = `translateY(${g.offset}px)`;
      bar.trackLen = len;
      bar.thumbLen = g.size;
    } else {
      const len = Math.max(0, box.width - INSET - corner);
      const g = thumbGeometry(len, el.clientWidth, el.scrollWidth, el.scrollLeft);
      bar.track.style.transform = `translate(${box.left + INSET}px, ${box.top + box.height - EDGE}px)`;
      bar.track.style.height = `${EDGE}px`;
      bar.track.style.width = `${len}px`;
      bar.thumb.style.width = `${g.size}px`;
      bar.thumb.style.transform = `translateX(${g.offset}px)`;
      bar.trackLen = len;
      bar.thumbLen = g.size;
    }
  };

  const setGrab = (bar: Bar) => {
    bar.track.classList.toggle("lq-oscroll__track--grab", bar.near || !!bar.drag);
  };

  const scheduleHide = (bar: Bar) => {
    win.clearTimeout(bar.hideTimer);
    if (bar.near || bar.drag) return;
    bar.hideTimer = win.setTimeout(() => hideNow(bar), hideDelay);
  };

  const hideNow = (bar: Bar) => {
    win.clearTimeout(bar.hideTimer);
    bar.shown = false;
    bar.near = false;
    bar.drag = null;
    bar.track.classList.remove("lq-oscroll__track--shown", "lq-oscroll__track--grab", "lq-oscroll__track--dragging");
    win.clearTimeout(bar.removeTimer);
    bar.removeTimer = win.setTimeout(() => {
      if (bar.shown) return;
      bar.track.remove();
      const pair = bars.get(bar.el);
      if (pair) {
        delete pair[bar.axis];
        if (!pair.x && !pair.y) bars.delete(bar.el);
      }
    }, FADE_MS + 40);
  };

  const pageStep = (bar: Bar) => Math.max(40, (bar.axis === "y" ? bar.el.clientHeight : bar.el.clientWidth) * 0.875);

  const createBar = (el: Element, axis: Axis): Bar => {
    const track = doc.createElement("div");
    track.className = `lq-oscroll__track lq-oscroll__track--${axis}`;
    const thumb = doc.createElement("div");
    thumb.className = "lq-oscroll__thumb";
    track.appendChild(thumb);
    const bar: Bar = { el, axis, track, thumb, shown: false, near: false, drag: null, hideTimer: 0, removeTimer: 0, trackLen: 0, thumbLen: 0 };

    track.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      interruptInertialScroll(el);
      const rect = thumb.getBoundingClientRect();
      const coord = axis === "y" ? e.clientY : e.clientX;
      const lo = axis === "y" ? rect.top : rect.left;
      const hi = axis === "y" ? rect.bottom : rect.right;
      if (coord < lo || coord > hi) {
        // Clic dans la piste : une page vers le clic.
        const dir = coord < lo ? -1 : 1;
        const smooth = !win.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        const step = pageStep(bar) * dir;
        el.scrollBy({ left: axis === "x" ? step : 0, top: axis === "y" ? step : 0, behavior: smooth ? "smooth" : "auto" });
        return;
      }
      bar.drag = { id: e.pointerId, start: coord, pos: axis === "y" ? el.scrollTop : el.scrollLeft, track: bar.trackLen, thumb: bar.thumbLen };
      track.classList.add("lq-oscroll__track--dragging");
      setGrab(bar);
      win.clearTimeout(bar.hideTimer);
      try {
        track.setPointerCapture(e.pointerId);
      } catch {
        /* pointeur déjà relâché */
      }
    });
    track.addEventListener("pointermove", (e) => {
      const d = bar.drag;
      if (!d || e.pointerId !== d.id) return;
      e.preventDefault();
      interruptInertialScroll(el);
      const coord = axis === "y" ? e.clientY : e.clientX;
      const viewport = axis === "y" ? el.clientHeight : el.clientWidth;
      const content = axis === "y" ? el.scrollHeight : el.scrollWidth;
      const next = scrollForThumbDrag(d.pos, coord - d.start, d.track, d.thumb, viewport, content);
      // Sans animation, même sous `scroll-behavior: smooth` (pages publiques) : le contenu suit le pouce.
      if (typeof el.scrollTo === "function") el.scrollTo({ [axis === "y" ? "top" : "left"]: next, behavior: "instant" as ScrollBehavior });
      else if (axis === "y") el.scrollTop = next;
      else el.scrollLeft = next;
    });
    const endDrag = (e: PointerEvent) => {
      const d = bar.drag;
      if (!d || e.pointerId !== d.id) return;
      bar.drag = null;
      track.classList.remove("lq-oscroll__track--dragging");
      try {
        track.releasePointerCapture(e.pointerId);
      } catch {
        /* déjà relâché */
      }
      // Relâché hors du bord : la barre s'efface comme après un défilement.
      const r = track.getBoundingClientRect();
      bar.near = e.type === "pointerup" && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      setGrab(bar);
      scheduleHide(bar);
    };
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);
    track.addEventListener("lostpointercapture", (e) => endDrag(e as PointerEvent));
    return bar;
  };

  const show = (el: Element, axis: Axis) => {
    let pair = bars.get(el);
    if (!pair) bars.set(el, (pair = {}));
    let bar = pair[axis];
    if (!bar) {
      bar = createBar(el, axis);
      pair[axis] = bar;
    }
    win.clearTimeout(bar.removeTimer);
    if (!bar.track.isConnected) {
      ensureLayer().appendChild(bar.track);
    }
    if (!bar.shown) {
      // Couleur du texte de la zone : lisible sur son fond, de jour comme de nuit.
      const colorSource = isDocumentScroller(el) ? doc.body ?? el : el;
      bar.track.style.color = win.getComputedStyle(colorSource).color;
      place(bar);
      // Un cadre plus tard : le fondu part de l'opacité nulle, à la bonne place.
      void bar.track.offsetWidth;
      bar.shown = true;
      bar.track.classList.add("lq-oscroll__track--shown");
    }
    scheduleHide(bar);
    return bar;
  };

  let frame = 0;
  const dirty = new Set<Element>();
  const flush = () => {
    frame = 0;
    for (const el of dirty) {
      const prev = lastPos.get(el);
      const now = { left: el.scrollLeft, top: el.scrollTop };
      lastPos.set(el, now);
      for (const axis of ["y", "x"] as const) {
        // Première fois qu'on la voit défiler : le sens qui a quitté son origine.
        const from = prev ?? { left: 0, top: 0 };
        const moved = axis === "y" ? Math.abs(now.top - from.top) >= 0.5 : Math.abs(now.left - from.left) >= 0.5;
        if (!moved) continue;
        if (!canShow(el, axis)) continue;
        show(el, axis);
      }
    }
    dirty.clear();
    // Toutes les barres visibles suivent : celle d'une liste bouge aussi quand la page défile.
    for (const pair of bars.values()) {
      if (pair.y?.shown) place(pair.y);
      if (pair.x?.shown) place(pair.x);
    }
  };
  const request = () => {
    if (!frame) frame = win.requestAnimationFrame(flush);
  };

  const onScroll = (e: Event) => {
    if (!active) return;
    const t = e.target;
    const el = t === doc || t === win ? doc.scrollingElement : t instanceof Element ? t : null;
    if (!el) return;
    dirty.add(el);
    request();
  };

  const onResize = () => {
    if (bars.size) request();
  };

  // Pointeur contre le bord d'une zone qui déborde : sa barre apparaît et se saisit.
  let pointer: { x: number; y: number; target: EventTarget | null; buttons: number } | null = null;
  let pointerFrame = 0;
  const nearTarget = (x: number, y: number, target: EventTarget | null): { el: Element; axis: Axis } | null => {
    let el = target instanceof Element ? target : null;
    while (el && el !== doc.body && el !== doc.documentElement) {
      if (overflows(el, "y") || overflows(el, "x")) {
        const box = boxOf(el);
        const inside = x >= box.left && x <= box.left + box.width && y >= box.top && y <= box.top + box.height;
        if (inside) {
          if (x >= box.left + box.width - EDGE && canShow(el, "y")) return { el, axis: "y" };
          if (y >= box.top + box.height - EDGE && canShow(el, "x")) return { el, axis: "x" };
        }
      }
      el = el.parentElement;
    }
    const page = doc.scrollingElement;
    if (page) {
      const box = boxOf(page);
      if (x >= box.width - EDGE && canShow(page, "y")) return { el: page, axis: "y" };
      if (y >= box.height - EDGE && canShow(page, "x")) return { el: page, axis: "x" };
    }
    return null;
  };
  const processPointer = () => {
    pointerFrame = 0;
    const p = pointer;
    if (!p) return;
    let hit: { el: Element; axis: Axis } | null = null;
    // Sur une piste déjà saisissable : on y reste.
    if (p.target instanceof Element && layer?.contains(p.target)) {
      for (const pair of bars.values()) {
        for (const b of [pair.x, pair.y]) if (b && b.track.contains(p.target as Node)) hit = { el: b.el, axis: b.axis };
      }
    } else if (!p.buttons) {
      hit = nearTarget(p.x, p.y, p.target);
    }
    for (const pair of bars.values()) {
      for (const b of [pair.x, pair.y]) {
        if (!b || !b.near || (hit && hit.el === b.el && hit.axis === b.axis)) continue;
        b.near = false;
        setGrab(b);
        scheduleHide(b);
      }
    }
    if (hit) {
      const bar = show(hit.el, hit.axis);
      if (!bar.near) {
        bar.near = true;
        setGrab(bar);
      }
      win.clearTimeout(bar.hideTimer);
    }
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!active || e.pointerType !== "mouse") return;
    pointer = { x: e.clientX, y: e.clientY, target: e.target, buttons: e.buttons };
    if (!pointerFrame) pointerFrame = win.requestAnimationFrame(processPointer);
  };
  const onPointerLeave = (e: MouseEvent) => {
    if (e.relatedTarget) return;
    pointer = { x: -1, y: -1, target: null, buttons: 0 };
    if (!pointerFrame) pointerFrame = win.requestAnimationFrame(processPointer);
  };

  const onMedia = () => {
    active = media ? media.matches : true;
    if (!active) for (const pair of bars.values()) for (const b of [pair.x, pair.y]) if (b) hideNow(b);
  };

  doc.addEventListener("scroll", onScroll, { capture: true, passive: true });
  win.addEventListener("resize", onResize, { passive: true });
  doc.addEventListener("pointermove", onPointerMove, { capture: true, passive: true });
  doc.documentElement.addEventListener("mouseleave", onPointerLeave);
  media?.addEventListener?.("change", onMedia);

  uninstallCurrent = () => {
    doc.removeEventListener("scroll", onScroll, { capture: true });
    win.removeEventListener("resize", onResize);
    doc.removeEventListener("pointermove", onPointerMove, { capture: true });
    doc.documentElement.removeEventListener("mouseleave", onPointerLeave);
    media?.removeEventListener?.("change", onMedia);
    if (frame) win.cancelAnimationFrame(frame);
    if (pointerFrame) win.cancelAnimationFrame(pointerFrame);
    for (const pair of bars.values()) {
      for (const b of [pair.x, pair.y]) {
        if (!b) continue;
        win.clearTimeout(b.hideTimer);
        win.clearTimeout(b.removeTimer);
      }
    }
    bars.clear();
    (layer as HTMLDivElement | null)?.remove();
    doc.documentElement.classList.remove(OVERLAY_SCROLLBARS_CLASS);
    if (ownStyle) style?.remove();
    uninstallCurrent = null;
  };
  return uninstallCurrent;
}
