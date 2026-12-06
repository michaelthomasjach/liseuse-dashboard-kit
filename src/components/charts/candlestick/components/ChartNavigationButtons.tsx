import { ChevronLeftIcon, ChevronRightIcon, RefreshIcon, ZoomInIcon, ZoomOutIcon } from "../../../icons";
import type { ChartButtonsVisibility } from "../chartStyle";
import "./ChartCanvasOptions.css";
import { uiText } from "../uiText";

export interface ChartNavigationButtonsProps {
  /** Paramètres système → Toile → Boutons → Navigation. `hidden` (défaut) : rien n'est rendu. */
  visibility: ChartButtonsVisibility | undefined;
  /** Centre horizontal et bas (dans le repère de `.lq-chart__plot`) du panneau des prix. */
  centerX: number;
  bottom: number;
  zoomBy: (factor: number) => void;
  scrollBy: (bars: number) => void;
  reset: () => void;
}

/** Nombre de bougies par clic sur une flèche de défilement. */
const SCROLL_STEP = 10;

/**
 * Boutons de navigation en bas du panneau des prix, comme sur une plateforme de marché : zoom arrière, zoom avant,
 * défilement vers le passé et vers les plus récentes, remise à zéro de la vue. Toujours visibles, ou seulement au
 * survol du graphique ; masqués par défaut.
 */
export function ChartNavigationButtons({ visibility, centerX, bottom, zoomBy, scrollBy, reset }: ChartNavigationButtonsProps) {
  if (!visibility || visibility === "hidden") return null;
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  return (
    <div
      className={["lq-chart__nav-buttons", visibility === "hover" && "lq-chart__nav-buttons--hover"].filter(Boolean).join(" ")}
      style={{ left: centerX, top: bottom }}
      role="toolbar"
      aria-label={uiText("Navigation du graphique", "Chart navigation", "Navegación del gráfico")}
      onPointerDown={stop}
      onClick={stop}
      onDoubleClick={stop}
      onContextMenu={stop}
    >
      <button type="button" className="lq-chart__nav-button" onClick={() => zoomBy(1 / 1.25)} aria-label={uiText("Zoom arrière", "Zoom out", "Alejar")} title={uiText("Zoom arrière", "Zoom out", "Alejar")}>
        <ZoomOutIcon size={14} />
      </button>
      <button type="button" className="lq-chart__nav-button" onClick={() => zoomBy(1.25)} aria-label={uiText("Zoom avant", "Zoom in", "Acercar")} title={uiText("Zoom avant", "Zoom in", "Acercar")}>
        <ZoomInIcon size={14} />
      </button>
      <button type="button" className="lq-chart__nav-button" onClick={() => scrollBy(-SCROLL_STEP)} aria-label={uiText("Défiler vers le passé", "Scroll back in time", "Desplazar hacia el pasado")} title={uiText("Défiler vers le passé", "Scroll back in time", "Desplazar hacia el pasado")}>
        <ChevronLeftIcon size={14} />
      </button>
      <button type="button" className="lq-chart__nav-button" onClick={() => scrollBy(SCROLL_STEP)} aria-label={uiText("Défiler vers les plus récentes", "Scroll to most recent", "Desplazar hacia lo más reciente")} title={uiText("Défiler vers les plus récentes", "Scroll to most recent", "Desplazar hacia lo más reciente")}>
        <ChevronRightIcon size={14} />
      </button>
      <button type="button" className="lq-chart__nav-button" onClick={reset} aria-label={uiText("Réinitialiser la vue", "Reset view", "Restablecer la vista")} title={uiText("Réinitialiser la vue", "Reset view", "Restablecer la vista")}>
        <RefreshIcon size={14} />
      </button>
    </div>
  );
}
