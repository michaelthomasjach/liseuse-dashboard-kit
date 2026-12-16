import { useEffect, useRef, type RefObject } from "react";
import { InertialScroller, isNotchedWheel, wheelDeltaPx } from "./inertialScroll";
import { DRAG_PAN_THRESHOLD, dragPanStarted } from "./useDragPan";

/**
 * Inertie pour toutes les zones qui défilent à l'intérieur d'un conteneur (fenêtre de recherche du graphique : liste des
 * symboles et menu de gauche, liste et aperçu des indicateurs, fil de l'Assistant IA…), sans brancher chaque zone une à
 * une : les évènements sont écoutés sur le conteneur, et le geste est confié à la zone défilable la plus proche du
 * pointeur. Le même moteur (`InertialScroller`) et donc le même ressenti que le graphique, le tableau Tendance MTF et la
 * bande des onglets :
 *
 * - molette à crans : la zone glisse en douceur vers sa nouvelle position ; pavé tactile : ses pas (déjà animés et
 *   prolongés par le système) passent tels quels. Une zone arrivée au bord laisse la molette à la zone qui l'entoure ;
 * - glisser à la souris (option `drag`) : seulement depuis une ligne cliquable (bouton, option, lien…) ou le fond de la
 *   zone, jamais depuis un texte (la sélection de texte reste possible dans un message ou une description), ni depuis un
 *   champ de saisie ou un élément déplaçable. Il faut bouger de quelques pixels avant que le glisser parte : un clic sur
 *   une ligne reste un clic ; le clic qui termine un glisser est avalé. Au relâchement, la zone continue sur sa lancée ;
 * - un appui sur une zone encore lancée l'arrête, sans ouvrir la ligne dessous ;
 * - le doigt garde le défilement natif du navigateur et son inertie (rien n'est fait au toucher) ;
 * - `prefers-reduced-motion: reduce` : défilement direct, sans lissage ni lancée (géré par `InertialScroller`).
 *
 * Tout défilement venu d'ailleurs (flèches du clavier qui ramènent la ligne active à l'écran, `scrollIntoView`, fil de
 * l'assistant qui suit le dernier message) prend la main : l'animation en cours s'efface. Les barres de défilement qui
 * n'apparaissent que pendant le défilement suivent toutes seules (chaque image émet l'évènement `scroll`).
 * Une zone peut refuser ce traitement avec l'attribut `data-native-scroll`.
 */

export interface InertialScrollRegionOptions {
  /** Glisser à la souris pour faire défiler (avec lancée au relâchement). Par défaut : oui. */
  drag?: boolean;
}

/** Champs et éléments où un appui ou une molette garde son comportement natif. */
const NATIVE_TARGET = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [draggable="true"], [data-native-scroll], [data-no-drag-scroll]';
/** Ce depuis quoi on peut glisser à la souris : une ligne cliquable (on n'y sélectionne pas de texte). */
const DRAG_HANDLE = 'button, a[href], [role="button"], [role="option"], [role="tab"], [role="menuitem"], [role="treeitem"], label';

const SCROLLABLE_OVERFLOW = /^(auto|scroll|overlay)$/;

/** L'élément défile-t-il dans ce sens (débordement réel et `overflow` qui le permet). */
export function canScrollAxis(el: HTMLElement, axis: "x" | "y"): boolean {
  const view = el.ownerDocument?.defaultView;
  if (!view) return false;
  const style = view.getComputedStyle(el);
  if (axis === "y") return SCROLLABLE_OVERFLOW.test(style.overflowY) && el.scrollHeight - el.clientHeight > 1;
  return SCROLLABLE_OVERFLOW.test(style.overflowX) && el.scrollWidth - el.clientWidth > 1;
}

/** Peut-il encore avancer dans ce sens (pas déjà au bord) : sinon la molette revient à la zone qui l'entoure. */
export function hasRoomToScroll(el: { scrollTop: number; scrollLeft: number; scrollHeight: number; scrollWidth: number; clientHeight: number; clientWidth: number }, axis: "x" | "y", delta: number): boolean {
  if (!delta) return false;
  const pos = axis === "y" ? el.scrollTop : el.scrollLeft;
  const max = axis === "y" ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;
  return delta < 0 ? pos > 0.5 : pos < max - 0.5;
}

/** La cible d'un évènement si c'est un élément (pas un nœud texte ni la fenêtre). */
function asElement(target: EventTarget | null): Element | null {
  return target && typeof (target as Element).matches === "function" ? (target as Element) : null;
}

/** La zone défilable la plus proche de `target` dans `root` (bornes comprises), pour ce sens et ce pas, ou `null`. */
export function findScrollTarget(root: HTMLElement, target: EventTarget | null, axis: "x" | "y", delta?: number): HTMLElement | null {
  let el = asElement(target) as HTMLElement | null;
  while (el) {
    if (el.matches?.(NATIVE_TARGET)) return null;
    if (canScrollAxis(el, axis) && (delta === undefined || hasRoomToScroll(el, axis, delta))) return el;
    if (el === root) return null;
    el = el.parentElement;
  }
  return null;
}

/** Branche l'inertie sur `root` ; rend la fonction qui la débranche. */
export function attachInertialScrollRegion(root: HTMLElement, options: InertialScrollRegionOptions = {}): () => void {
  const dragEnabled = options.drag !== false;
  const scrollers = new Map<HTMLElement, InertialScroller>();
  const scrollerFor = (el: HTMLElement) => {
    let s = scrollers.get(el);
    if (!s) {
      s = new InertialScroller(el);
      scrollers.set(el, s);
    }
    // Zones retirées du document (onglet changé) : leur moteur est arrêté et oublié.
    for (const [other, os] of scrollers) {
      if (!other.isConnected) {
        os.destroy();
        scrollers.delete(other);
      }
    }
    return s;
  };

  const onWheel = (e: WheelEvent) => {
    if (e.defaultPrevented || e.ctrlKey) return;
    // Le sens dominant ; Maj + molette verticale fait défiler de côté, comme le navigateur.
    const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY) || (e.shiftKey && !e.deltaX);
    const axis = horizontal ? "x" : "y";
    const raw = horizontal ? e.deltaX || e.deltaY : e.deltaY;
    const el = findScrollTarget(root, e.target, axis, raw);
    if (!el) return;
    e.preventDefault();
    const px = wheelDeltaPx(raw, e.deltaMode, axis === "y" ? el.clientHeight : el.clientWidth);
    scrollerFor(el).wheel(axis === "x" ? px : 0, axis === "y" ? px : 0, isNotchedWheel(e));
  };

  let press: { id: number; x: number; y: number; el: HTMLElement; scroller: InertialScroller } | null = null;
  let moved = false;
  let swallowClick = false;
  const releaseSwallow = () => window.setTimeout(() => { swallowClick = false; }, 0);

  const onPointerDown = (e: PointerEvent) => {
    // Appui sur une zone encore lancée : elle s'arrête, et ce clic-là n'ouvre rien.
    swallowClick = false;
    let stoppedMoving = false;
    for (const [el, s] of scrollers) {
      if (el.contains(e.target as Node) && s.pressed()) stoppedMoving = true;
    }
    if (stoppedMoving) swallowClick = true;
    press = null;
    moved = false;
    if (!dragEnabled || e.pointerType !== "mouse" || e.button !== 0) return;
    const target = asElement(e.target);
    if (!target || target.closest(NATIVE_TARGET)) return;
    const el = findScrollTarget(root, target, "y") ?? findScrollTarget(root, target, "x");
    if (!el) return;
    const handle = target.closest(DRAG_HANDLE);
    // Depuis un texte (message, description) : la sélection de texte garde la main.
    if (target !== el && !(handle && el.contains(handle))) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, el, scroller: scrollerFor(el) };
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    if (!moved) {
      if (!dragPanStarted(e.clientX - press.x, e.clientY - press.y, DRAG_PAN_THRESHOLD)) return;
      moved = true;
      press.scroller.beginDrag(press.x, press.y);
      press.el.classList.add("lq-inertial-scroll--dragging");
      try { press.el.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
    }
    e.preventDefault();
    press.scroller.drag(e.clientX, e.clientY);
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    const { el, scroller } = press;
    press = null;
    if (!moved) return;
    moved = false;
    el.classList.remove("lq-inertial-scroll--dragging");
    try { el.releasePointerCapture(e.pointerId); } catch { /* déjà relâché */ }
    if (e.type === "pointerup") scroller.endDrag();
    else scroller.stop();
    // Le clic qui suit le relâchement d'un glisser n'est pas un choix de ligne.
    swallowClick = true;
    releaseSwallow();
  };

  const onClickCapture = (e: MouseEvent) => {
    if (!swallowClick) return;
    swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  };
  const onPointerUpAfterStop = () => {
    if (swallowClick && !moved) releaseSwallow();
  };

  root.addEventListener("wheel", onWheel, { passive: false });
  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("pointermove", onPointerMove);
  root.addEventListener("pointerup", onPointerUp);
  root.addEventListener("pointercancel", onPointerUp);
  root.addEventListener("pointerup", onPointerUpAfterStop, true);
  root.addEventListener("click", onClickCapture, true);
  return () => {
    root.removeEventListener("wheel", onWheel);
    root.removeEventListener("pointerdown", onPointerDown);
    root.removeEventListener("pointermove", onPointerMove);
    root.removeEventListener("pointerup", onPointerUp);
    root.removeEventListener("pointercancel", onPointerUp);
    root.removeEventListener("pointerup", onPointerUpAfterStop, true);
    root.removeEventListener("click", onClickCapture, true);
    press?.el.classList.remove("lq-inertial-scroll--dragging");
    for (const s of scrollers.values()) s.destroy();
    scrollers.clear();
  };
}

/**
 * `attachInertialScrollRegion` sur l'élément de `ref`, pour la vie du composant (rebranché si l'élément change, par
 * exemple quand une modale rend son contenu dans un portail après coup).
 */
export function useInertialScrollRegion(ref: RefObject<HTMLElement | null>, options: InertialScrollRegionOptions = {}): void {
  const attached = useRef<{ el: HTMLElement; drag: boolean; detach: () => void } | null>(null);
  const drag = options.drag !== false;
  useEffect(() => {
    const el = ref.current;
    const cur = attached.current;
    if (cur && cur.el === el && cur.drag === drag) return;
    cur?.detach();
    attached.current = el ? { el, drag, detach: attachInertialScrollRegion(el, { drag }) } : null;
  });
  useEffect(() => () => {
    attached.current?.detach();
    attached.current = null;
  }, []);
}
