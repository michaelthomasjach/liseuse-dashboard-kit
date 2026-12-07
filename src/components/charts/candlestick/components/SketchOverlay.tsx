import type { RefObject } from "react";
import type { SketchTag } from "../hooks/useSketchDrawing";
import { uiText } from "../uiText";
import "./SketchOverlay.css";

export interface SketchOverlayProps {
  /** Coin haut gauche du tracé des prix dans `.lq-chart__plot`, et sa taille (axe des prix compris, où un trait peut
   *  finir pour devenir une demi-droite). */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Le trait brut, mis à jour directement par useSketchDrawing pendant le tracé (aucun rendu React par mouvement). */
  pathRef: RefObject<SVGPathElement>;
  tag: SketchTag | null;
  /** Clic ou toucher sur l'étiquette : l'interprétation suivante, comme Tab. */
  onCycle: () => void;
}

/** « Dessiner à main levée » : le trait en cours, puis l'étiquette de la forme reconnue (son nom, Tab pour une autre
 *  interprétation, Échap pour la supprimer). Le trait laisse passer le pointeur ; seule l'étiquette le prend. */
export function SketchOverlay({ left, top, width, height, pathRef, tag, onCycle }: SketchOverlayProps) {
  const alignRight = tag !== null && tag.x > width - 230;
  return (
    <>
      <svg className="lq-chart__sketch-stroke" style={{ left, top, width, height }} aria-hidden="true">
        <path ref={pathRef} />
      </svg>
      {tag && (
        <button
          type="button"
          className={["lq-chart__sketch-tag", alignRight && "lq-chart__sketch-tag--left"].filter(Boolean).join(" ")}
          style={{ left: left + (alignRight ? tag.x - 20 : tag.x), top: top + tag.y }}
          onClick={(e) => {
            e.stopPropagation();
            onCycle();
          }}
          disabled={tag.count < 2}
          aria-live="polite"
          title={tag.count > 1 ? uiText("Autre interprétation du tracé", "Another interpretation of the stroke", "Otra interpretación del trazo") : undefined}
        >
          <span className="lq-chart__sketch-tag-name">{tag.label}</span>
          {tag.count > 1 && (
            <span className="lq-chart__sketch-tag-hint">
              {tag.touch ? (
                uiText("toucher : autre forme", "tap: other shape", "tocar: otra forma")
              ) : (
                <>
                  <kbd>Tab</kbd> {uiText("autre forme", "other shape", "otra forma")}
                </>
              )}
            </span>
          )}
          {!tag.touch && (
            <span className="lq-chart__sketch-tag-hint">
              <kbd>{uiText("Échap", "Esc", "Esc")}</kbd> {uiText("supprimer", "delete", "eliminar")}
            </span>
          )}
        </button>
      )}
    </>
  );
}
