import { useEffect, useRef, type RefObject } from "react";
import { prefersReducedMotion } from "../charts/internal/panInertia";
import { InertialScroller, WheelKindTracker, wheelDeltaPx } from "./inertialScroll";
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
 *
 * Restent toujours natifs : les champs (saisie, nombre, curseur, liste), les éléments déplaçables, les `canvas`
 * (graphiques, globe et carte zooment à la molette), les éditeurs de code, les zones à points d'accroche
 * (`scroll-snap-type`) ou à défilement déjà adouci (`scroll-behavior: smooth`). Une zone arrivée au bord avec
 * `overscroll-behavior: contain | none` garde la molette pour elle, comme le navigateur.
 */

export interface InertialScrollRegionOptions {
  /** Glisser à la souris pour faire défiler (avec lancée au relâchement). Par défaut : oui. */
  drag?: boolean;
  /**
   * Mode « page » (`installPageInertialScroll`) : écoute la fenêtre, après tous les autres gestionnaires, et ne lisse
   * que les crans verticaux d'une molette. Pavé tactile, Maj + molette, molette horizontale, bouton de souris tenu
   * (sélection de texte) et `prefers-reduced-motion` restent au navigateur ; pas de glisser à la souris.
   */
  page?: boolean;
}

/** Champs et éléments où un appui ou une molette garde son comportement natif. */
const NATIVE_TARGET = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [draggable="true"], [data-native-scroll], [data-no-drag-scroll], canvas, .cm-editor, .monaco-editor';
/** Ce depuis quoi on peut glisser à la souris : une ligne cliquable (on n'y sélectionne pas de texte). */
const DRAG_HANDLE = 'button, a[href], [role="button"], [role="option"], [role="tab"], [role="menuitem"], [role="treeitem"], label';

const SCROLLABLE_OVERFLOW = /^(auto|scroll|overlay)$/;

type ScrollStyle = Pick<CSSStyleDeclaration, "overflowX" | "overflowY"> & Partial<Pick<CSSStyleDeclaration, "overscrollBehaviorX" | "overscrollBehaviorY" | "scrollSnapType" | "scrollBehavior">>;

function styleOf(el: Element): ScrollStyle | null {
  const view = el.ownerDocument?.defaultView;
  return view ? (view.getComputedStyle(el) as ScrollStyle) : null;
}

/** L'élément qui fait défiler la page entière (`document.scrollingElement`, d'ordinaire `<html>`). */
export function isDocumentScroller(el: Element): boolean {
  const doc = el.ownerDocument as Document | undefined;
  return !!doc && doc.scrollingElement === el;
}

/** `overflow` dans ce sens ; pour la page : celui de `<html>`, ou de `<body>` quand `<html>` le laisse à `visible`
 *  (règle de propagation du CSS), `visible` y valant `auto`. */
function overflowOf(el: HTMLElement, axis: "x" | "y"): string {
  if (isDocumentScroller(el)) {
    const doc = el.ownerDocument;
    const html = styleOf(doc.documentElement);
    if (!html) return "hidden";
    const src = html.overflowX === "visible" && html.overflowY === "visible" && doc.body ? styleOf(doc.body) ?? html : html;
    const v = axis === "y" ? src.overflowY : src.overflowX;
    return v === "hidden" || v === "clip" ? "hidden" : "auto";
  }
  const style = styleOf(el);
  if (!style) return "visible";
  return axis === "y" ? style.overflowY : style.overflowX;
}

/** L'élément défile-t-il dans ce sens (débordement réel et `overflow` qui le permet). */
export function canScrollAxis(el: HTMLElement, axis: "x" | "y"): boolean {
  if (!el.ownerDocument?.defaultView) return false;
  if (!SCROLLABLE_OVERFLOW.test(overflowOf(el, axis))) return false;
  return axis === "y" ? el.scrollHeight - el.clientHeight > 1 : el.scrollWidth - el.clientWidth > 1;
}

/** Zone que le navigateur doit garder : points d'accroche (chaque position écrite serait ramenée au point le plus
 *  proche) ou défilement déjà adouci (chaque image relancerait sa propre animation). */
function keepsNativeScroll(el: HTMLElement): boolean {
  const style = styleOf(isDocumentScroller(el) ? el.ownerDocument.documentElement : el);
  if (!style) return false;
  const snap = style.scrollSnapType;
  return (!!snap && snap !== "none") || style.scrollBehavior === "smooth";
}

/** Au bord, `overscroll-behavior: contain | none` : la molette ne passe pas à la zone qui l'entoure. */
function stopsChaining(el: HTMLElement, axis: "x" | "y"): boolean {
  const style = styleOf(el);
  const v = axis === "y" ? style?.overscrollBehaviorY : style?.overscrollBehaviorX;
  return v === "contain" || v === "none";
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
  // Tout ce qui est dans une zone native l'est aussi (la zone qui défile d'un éditeur de code est dans `.cm-editor`).
  if (el?.closest?.(NATIVE_TARGET)) return null;
  while (el) {
    if (canScrollAxis(el, axis)) {
      if (delta === undefined || hasRoomToScroll(el, axis, delta)) return keepsNativeScroll(el) ? null : el;
      if (stopsChaining(el, axis)) return null;
    }
    if (el === root) return null;
    el = el.parentElement;
  }
  return null;
}

/** Branche l'inertie sur `root` ; rend la fonction qui la débranche. */
export function attachInertialScrollRegion(root: HTMLElement, options: InertialScrollRegionOptions = {}): () => void {
  const page = options.page === true;
  const dragEnabled = !page && options.drag !== false;
  const kind = new WheelKindTracker();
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
    // Déjà pris par une zone qui gère sa molette (graphique, fenêtre, bande d'onglets…), zoom du navigateur (Ctrl), ou
    // évènement que le navigateur ne laisse plus annuler (suite d'un geste déjà laissé au natif).
    if (e.defaultPrevented || e.ctrlKey || e.cancelable === false) return;
    const notched = kind.notched(e);
    if (page) {
      // Pavé tactile : son inertie est celle du système ; une animation de crans en cours lui cède la place.
      if (!notched) {
        for (const s of scrollers.values()) s.stop();
        return;
      }
      if (e.shiftKey || e.buttons || Math.abs(e.deltaX) > Math.abs(e.deltaY) || prefersReducedMotion()) return;
    }
    // Le sens dominant ; Maj + molette verticale fait défiler de côté, comme le navigateur.
    const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY) || (e.shiftKey && !e.deltaX);
    const axis = horizontal ? "x" : "y";
    const raw = horizontal ? e.deltaX || e.deltaY : e.deltaY;
    const el = findScrollTarget(root, e.target, axis, raw);
    if (!el) return;
    e.preventDefault();
    const px = wheelDeltaPx(raw, e.deltaMode, axis === "y" ? el.clientHeight : el.clientWidth);
    scrollerFor(el).wheel(axis === "x" ? px : 0, axis === "y" ? px : 0, notched);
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

  // Page : la fenêtre, en fin de propagation, pour que toute zone qui gère sa molette (ou l'arrête) passe avant.
  const wheelTarget: EventTarget = page ? (root.ownerDocument?.defaultView ?? window) : root;
  wheelTarget.addEventListener("wheel", onWheel as EventListener, { passive: false });
  if (!page) {
    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("pointermove", onPointerMove);
    root.addEventListener("pointerup", onPointerUp);
    root.addEventListener("pointercancel", onPointerUp);
    root.addEventListener("pointerup", onPointerUpAfterStop, true);
    root.addEventListener("click", onClickCapture, true);
  }
  return () => {
    wheelTarget.removeEventListener("wheel", onWheel as EventListener);
    if (!page) {
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerup", onPointerUp);
      root.removeEventListener("pointercancel", onPointerUp);
      root.removeEventListener("pointerup", onPointerUpAfterStop, true);
      root.removeEventListener("click", onClickCapture, true);
    }
    press?.el.classList.remove("lq-inertial-scroll--dragging");
    for (const s of scrollers.values()) s.destroy();
    scrollers.clear();
  };
}

let pageDetach: (() => void) | null = null;

/**
 * L'inertie de la molette pour toute l'application, branchée une fois au démarrage (comme `installScrollActivity`) : la
 * page et toutes les zones qui défilent à l'intérieur (listes, panneaux, tableaux, fenêtres, menus longs) rejoignent en
 * douceur la position visée par un cran de molette, avec le moteur et les réglages du graphique (`InertialScroller`).
 * La zone défilable la plus proche du pointeur passe d'abord ; arrivée au bord, elle laisse la molette à celle qui
 * l'entoure (sauf `overscroll-behavior: contain | none`), et son animation s'arrête net au bord, sans faire sauter la page.
 *
 * Laissés au navigateur : pavé tactile (inertie du système), doigt (inertie native, tirer pour rafraîchir, barre
 * d'adresse), Ctrl + molette (zoom), Maj + molette et molette horizontale, bouton tenu (sélection de texte),
 * `prefers-reduced-motion`, et tout ce que la règle commune exclut (champs, `canvas`, éditeurs de code, zones
 * `data-native-scroll`, à points d'accroche ou à `scroll-behavior: smooth`). Une zone qui gère déjà sa molette
 * (`preventDefault` ou `stopPropagation`) passe avant. Clavier, ancres, `scrollIntoView` et `window.scrollTo` restent
 * natifs et reprennent la main sur une animation en cours. Rend la fonction qui débranche.
 */
export function installPageInertialScroll(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};
  if (!pageDetach) pageDetach = attachInertialScrollRegion(document.documentElement, { page: true });
  return () => {
    pageDetach?.();
    pageDetach = null;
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
