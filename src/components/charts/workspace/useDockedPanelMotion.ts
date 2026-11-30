import { useEffect, type RefObject } from "react";

/** Durée de l'ouverture et de la fermeture d'une colonne ancrée à droite. */
export const DOCK_MOTION_MS = 280;
const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

const reducedMotion = (): boolean => typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

/** Colonne du panneau de droite (listes, alertes, panneaux de l'application), hors page plein écran du téléphone. */
const isSidePanel = (el: Element): el is HTMLElement => el instanceof HTMLElement && el.classList.contains("lq-chart__side-panel") && !el.classList.contains("lq-chart__side-panel--fullscreen");

/**
 * Ouverture et fermeture animées des colonnes ancrées à droite des graphiques d'un `ChartWorkspace` : le panneau de
 * droite (`ChartSidePanel`) et l'assistant ancré (rendu par portail dans `.lq-chart-workspace__ai-slot`).
 *
 * À l'ouverture, la colonne passe de 0 à sa largeur pendant que les graphiques, voisins dans la même rangée flex, se
 * resserrent du même mouvement ; son contenu garde sa largeur finale et glisse depuis la droite (il ne se recompose
 * pas pendant l'animation). À la fermeture, React a déjà retiré la colonne : le même nœud est remis à sa place, inerte,
 * le temps de se replier pendant que les graphiques s'agrandissent, puis retiré. Les positions de défilement de son
 * contenu sont retenues pendant qu'elle est ouverte (un nœud détaché les perd), pour que rien ne saute en se fermant.
 *
 * Fonctionne sur le DOM (MutationObserver) plutôt qu'en retardant le démontage : les appelants (`ChartWorkspace`,
 * `CandlestickChart` pour l'assistant) démontent leur colonne dès qu'elle se ferme, et leur état (onglet actif, texte
 * de l'assistant) ne doit pas attendre la fin d'une animation.
 */
export function useDockedPanelMotion(rowRef: RefObject<HTMLElement>, aiSlot: HTMLElement | null) {
  useEffect(() => {
    const row = rowRef.current;
    if (!row || typeof MutationObserver === "undefined" || typeof Element.prototype.animate !== "function") return;
    const scrolls = new WeakMap<Element, { top: number; left: number }>();
    const ghosts = new Set<HTMLElement>();
    const onScroll = (e: Event) => {
      const t = e.target;
      if (t instanceof Element) scrolls.set(t, { top: t.scrollTop, left: t.scrollLeft });
    };
    row.addEventListener("scroll", onScroll, true);

    const dropGhosts = () => {
      for (const g of ghosts) g.remove();
      ghosts.clear();
    };

    /** `box` s'ouvre (0 → sa largeur) ; `content` garde la largeur finale pendant ce temps. */
    const open = (box: HTMLElement, content: HTMLElement) => {
      if (reducedMotion()) return;
      const w = box.getBoundingClientRect().width;
      if (w < 1) return;
      const prev = content.style.width;
      content.style.width = `${w}px`;
      content.style.flexShrink = "0";
      const a = box.animate(
        [
          { minWidth: "0px", maxWidth: "0px", flexBasis: "0px", overflow: "hidden" },
          { minWidth: `${w}px`, maxWidth: `${w}px`, flexBasis: `${w}px`, overflow: "hidden" },
        ],
        { duration: DOCK_MOTION_MS, easing: EASING }
      );
      content.animate([{ opacity: 0.4, transform: "translateX(24px)" }, { opacity: 1, transform: "none" }], { duration: DOCK_MOTION_MS, easing: EASING });
      const done = () => {
        content.style.width = prev;
        content.style.flexShrink = "";
      };
      a.finished.then(done, done);
    };

    /** Le nœud `node` que React vient de retirer de `parent` est remis à sa place le temps de se replier. */
    const close = (node: HTMLElement, parent: Node, next: Node | null, prev: Node | null, box: (ghost: HTMLElement) => HTMLElement) => {
      if (reducedMotion()) return;
      const before = next && next.parentNode === parent ? next : prev && prev.parentNode === parent ? prev.nextSibling : null;
      node.style.pointerEvents = "none";
      node.setAttribute("aria-hidden", "true");
      node.dataset.lqGhost = "";
      parent.insertBefore(node, before);
      ghosts.add(node);
      const target = box(node);
      const w = target.getBoundingClientRect().width;
      // Le contenu reprend ses positions de défilement, et garde sa largeur pendant le repli.
      for (const el of [node, ...node.querySelectorAll("*")]) {
        const s = scrolls.get(el);
        if (s) {
          el.scrollTop = s.top;
          el.scrollLeft = s.left;
        }
      }
      if (w < 1) {
        node.remove();
        ghosts.delete(node);
        return;
      }
      node.style.flexShrink = "0";
      if (target !== node) node.style.width = `${w}px`;
      const a = target.animate(
        [
          { minWidth: `${w}px`, maxWidth: `${w}px`, flexBasis: `${w}px`, overflow: "hidden" },
          { minWidth: "0px", maxWidth: "0px", flexBasis: "0px", overflow: "hidden" },
        ],
        { duration: DOCK_MOTION_MS, easing: EASING, fill: "forwards" }
      );
      // Le nœud garde sa marque : son retrait passe aussi par l'observateur, qui ne doit pas le replier une seconde fois.
      // Il n'est plus jamais réutilisé (React en a monté un nouveau s'il le faut).
      const end = () => {
        node.remove();
        ghosts.delete(node);
        a.cancel();
      };
      a.finished.then(end, end);
    };

    const rowObserver = new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (!isSidePanel(n as Element) || (n as HTMLElement).dataset.lqGhost !== undefined) continue;
          dropGhosts();
          const panel = n as HTMLElement;
          const content = (panel.querySelector(":scope > .lq-chart__side-panel-content") as HTMLElement | null) ?? panel;
          open(panel, content);
        }
        for (const n of r.removedNodes) {
          if (!isSidePanel(n as Element) || (n as HTMLElement).dataset.lqGhost !== undefined) continue;
          close(n as HTMLElement, r.target, r.nextSibling, r.previousSibling, (g) => g);
        }
      }
    });
    rowObserver.observe(row, { childList: true });

    // L'assistant : le portail ajoute ou retire son unique enfant dans la colonne ; c'est la colonne qui s'ouvre.
    let slotObserver: MutationObserver | null = null;
    if (aiSlot) {
      slotObserver = new MutationObserver((records) => {
        for (const r of records) {
          for (const n of r.addedNodes) {
            if (!(n instanceof HTMLElement) || n.dataset.lqGhost !== undefined) continue;
            for (const g of ghosts) if (g.parentNode === aiSlot) {
              g.remove();
              ghosts.delete(g);
            }
            open(aiSlot, n);
          }
          for (const n of r.removedNodes) {
            if (!(n instanceof HTMLElement) || n.dataset.lqGhost !== undefined) continue;
            // Remplacé dans le même passage (changement de vue de l'assistant) : rien à replier.
            if (aiSlot.querySelector(":scope > :not([data-lq-ghost])")) continue;
            close(n, aiSlot, r.nextSibling, r.previousSibling, () => aiSlot);
          }
        }
      });
      slotObserver.observe(aiSlot, { childList: true });
    }

    return () => {
      rowObserver.disconnect();
      slotObserver?.disconnect();
      row.removeEventListener("scroll", onScroll, true);
      dropGhosts();
    };
  }, [rowRef, aiSlot]);
}
