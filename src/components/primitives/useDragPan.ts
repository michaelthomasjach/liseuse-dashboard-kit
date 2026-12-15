import { useEffect, useRef, useState, type RefObject } from "react";
import { InertialScroller, isNotchedWheel, wheelDeltaPx } from "./inertialScroll";

/** Distance (px) à parcourir avant qu'un appui devienne un déplacement : en deçà, c'est un clic. */
export const DRAG_PAN_THRESHOLD = 4;

export interface DragPanOverflow {
  x: boolean;
  y: boolean;
}

/** Le contenu dépasse-t-il de sa zone visible, et dans quel sens (1 px de tolérance pour les arrondis). */
export function dragPanOverflow(box: { scrollWidth: number; scrollHeight: number; clientWidth: number; clientHeight: number }): DragPanOverflow {
  return { x: box.scrollWidth - box.clientWidth > 1, y: box.scrollHeight - box.clientHeight > 1 };
}

/** L'appui a-t-il assez bougé pour devenir un déplacement. */
export const dragPanStarted = (dx: number, dy: number, threshold = DRAG_PAN_THRESHOLD): boolean => Math.hypot(dx, dy) >= threshold;

/**
 * Glisser pour déplacer une zone qui défile (`overflow: auto`) : activé seulement quand son contenu dépasse (détecté à
 * chaque changement de taille de la zone ou de son contenu). Souris, stylet et doigt : l'appui suivi d'un mouvement
 * déplace le contenu dans les sens où il dépasse ; un clic sans mouvement reste un clic (cellules, bulles d'aide), un
 * clic à la fin d'un déplacement est absorbé. La molette fait défiler la zone sans atteindre le graphique dessous, et
 * aucun geste commencé dans la zone ne remonte au graphique (pas de zoom ni de défilement du graphique en même temps).
 * Inertie comme le graphique (`InertialScroller`) : la zone continue sur sa lancée au relâchement, la molette à crans
 * glisse en douceur ; un appui qui arrête une zone encore lancée n'est pas un clic.
 * Rend les sens de dépassement, pour l'affichage (curseur « main », fondu sur les bords).
 */
/** `remeasure` : valeur qui change quand les enfants changent (ajout d'un onglet…), pour recompter le dépassement. */
export function useDragPan(ref: RefObject<HTMLElement | null>, remeasure?: unknown): DragPanOverflow & { dragging: boolean } {
  const [overflow, setOverflow] = useState<DragPanOverflow>({ x: false, y: false });
  const [dragging, setDragging] = useState(false);
  // Un seul moteur d'inertie pour la vie de la zone : les branchements ci-dessous sont refaits à chaque `remeasure`
  // (onglet ajouté, renommé…), ce qui ne doit pas couper un lancer en cours.
  const overflowRef = useRef(overflow);
  overflowRef.current = overflow;
  const scrollerRef = useRef<InertialScroller | null>(null);
  useEffect(() => () => {
    scrollerRef.current?.destroy();
    scrollerRef.current = null;
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const next = dragPanOverflow(el);
      setOverflow((prev) => (prev.x === next.x && prev.y === next.y ? prev : next));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => ro.disconnect();
  }, [ref, remeasure]);

  useEffect(() => {
    const el = ref.current;
    if (!el || (!overflow.x && !overflow.y)) return;
    if (!scrollerRef.current || scrollerRef.current.element !== el) {
      scrollerRef.current?.destroy();
      scrollerRef.current = new InertialScroller(el, () => overflowRef.current);
    }
    const scroller = scrollerRef.current;
    let start: { id: number; x: number; y: number } | null = null;
    let moved = false;
    // Appui qui a arrêté une zone encore lancée : son clic est avalé, comme celui qui termine un glisser.
    let stopTap = false;
    const stop = (e: Event) => e.stopPropagation();
    const down = (e: PointerEvent) => {
      e.stopPropagation();
      stopTap = scroller.pressed();
      // Au doigt, le défilement natif de la zone (touch-action pan-x pan-y) fait le travail, avec son inertie.
      if (e.button !== 0 || e.pointerType === "touch") return;
      start = { id: e.pointerId, x: e.clientX, y: e.clientY };
      moved = false;
    };
    const move = (e: PointerEvent) => {
      e.stopPropagation();
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!moved) {
        if (!dragPanStarted(dx, dy)) return;
        moved = true;
        setDragging(true);
        // Le contenu part d'où était l'appui : le seuil franchi ne fait pas sauter la zone.
        scroller.beginDrag(start.x, start.y);
        try { el.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
      }
      e.preventDefault();
      scroller.drag(e.clientX, e.clientY);
    };
    const up = (e: PointerEvent) => {
      e.stopPropagation();
      if (!start || e.pointerId !== start.id) return;
      start = null;
      if (moved) {
        setDragging(false);
        try { el.releasePointerCapture(e.pointerId); } catch { /* déjà relâché */ }
        if (e.type === "pointerup") scroller.endDrag();
        else scroller.stop();
      }
    };
    // Clic à la fin d'un déplacement : absorbé (pas d'ouverture de bulle d'aide en lâchant le tableau).
    const click = (e: MouseEvent) => {
      if (!moved && !stopTap) return;
      moved = false;
      stopTap = false;
      e.stopPropagation();
      e.preventDefault();
    };
    const wheel = (e: WheelEvent) => {
      e.stopPropagation();
      // Zone qui ne déborde qu'en largeur : la molette verticale la fait défiler de côté.
      const rawX = overflow.x ? ((e.shiftKey || !overflow.y) && !e.deltaX ? e.deltaY : e.deltaX) : 0;
      const rawY = overflow.y && !(e.shiftKey && !e.deltaX) ? e.deltaY : 0;
      if (rawX || rawY) {
        e.preventDefault();
        scroller.wheel(wheelDeltaPx(rawX, e.deltaMode, el.clientWidth), wheelDeltaPx(rawY, e.deltaMode, el.clientHeight), isNotchedWheel(e));
      }
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchstart", stop, { passive: true });
    el.addEventListener("touchmove", stop, { passive: true });
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchstart", stop);
      el.removeEventListener("touchmove", stop);
    };
  }, [ref, overflow.x, overflow.y, remeasure]);

  return { ...overflow, dragging };
}
