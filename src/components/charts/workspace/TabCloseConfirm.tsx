import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { uiText } from "../candlestick/uiText";

/** Marge (px) entre la bulle et le bord de l'écran, et entre l'onglet et la bulle. */
const EDGE = 8;
const GAP = 6;

export interface TabCloseConfirmProps {
  /** Élément ancre (l'onglet) : la bulle s'ouvre sous lui, alignée sur son bord gauche. */
  anchor: HTMLElement;
  /** Bouton qui a ouvert la bulle : un appui dessus est laissé à son propre clic (qui referme la bulle). */
  trigger?: HTMLElement;
  label: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Bulle « Fermer l'onglet « CAC » ? » + Fermer / Annuler, ancrée sous un onglet du graphique (barre du haut, rangée
 * d'onglets du téléphone). Entrée = fermer, Échap, toucher ailleurs, défilement ou redimensionnement = annuler.
 * Rendue dans `.lq-chart-workspace` (le thème y est défini) en position fixe ; si un ancêtre déplace le repère des
 * positions fixes (transform, contain, container), l'écart mesuré au premier rendu est corrigé.
 */
export function TabCloseConfirm({ anchor, trigger, label, onConfirm, onCancel }: TabCloseConfirmProps) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const host = (anchor.closest(".lq-chart-workspace") as HTMLElement | null) ?? document.body;

  const finish = (confirm: boolean) => {
    if (done.current) return;
    done.current = true;
    if (confirm) onConfirm();
    else onCancel();
  };

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const a = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const vw = window.innerWidth;
    const left = Math.max(EDGE, Math.min(a.left, vw - w - EDGE));
    const top = a.bottom + GAP;
    // Repère réel des positions fixes : on pose la bulle à (0, 0) et on lit où elle tombe.
    el.style.left = "0px";
    el.style.top = "0px";
    const origin = el.getBoundingClientRect();
    setPos({ left: left - origin.left, top: top - origin.top });
  }, [anchor]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finish(false);
      } else if (e.key === "Enter") {
        // Empêche aussi le clic natif du bouton qui a le focus (sinon double appel).
        e.preventDefault();
        e.stopPropagation();
        const onCancelBtn = (e.target as HTMLElement | null)?.dataset?.tabCloseCancel !== undefined;
        finish(!onCancelBtn);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (ref.current?.contains(e.target as Node) || trigger?.contains(e.target as Node)) return;
      finish(false);
    };
    const onMove = (e: Event) => {
      if (e.target instanceof Node && ref.current?.contains(e.target)) return;
      finish(false);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <div
      ref={ref}
      className="lq-ws-tabclose"
      role="alertdialog"
      aria-label={uiText("Confirmer la fermeture de l'onglet", "Confirm closing the tab", "Confirmar el cierre de la pestaña")}
      style={pos ? { left: pos.left, top: pos.top } : { visibility: "hidden" }}
    >
      <span className="lq-ws-tabclose__text">{uiText(`Fermer l'onglet « ${label} » ?`, `Close the "${label}" tab?`, `¿Cerrar la pestaña «${label}»?`)}</span>
      <span className="lq-ws-tabclose__actions">
        <button type="button" className="lq-ws-layouts__btn" data-tab-close-cancel="" onClick={() => finish(false)}>
          {uiText("Annuler", "Cancel", "Cancelar")}
        </button>
        <button type="button" className="lq-ws-layouts__btn lq-ws-layouts__btn--danger lq-ws-tabclose__confirm" autoFocus onClick={() => finish(true)}>
          {uiText("Fermer", "Close", "Cerrar")}
        </button>
      </span>
    </div>,
    host,
  );
}
