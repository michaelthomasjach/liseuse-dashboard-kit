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
  /** Appui maintenu, pas encore armé : anneau de progression à cet endroit (px du tracé). */
  hold?: { x: number; y: number } | null;
  /** Clic ou toucher sur l'étiquette : l'interprétation suivante, comme Tab. */
  onCycle: () => void;
  /** « ? » : rouvre l'aide du dessin à main levée. */
  onHelp?: () => void;
  /** Style du dessin posé, réglable depuis l'étiquette. */
  style?: { color: string; strokeWidth: number; lineStyle: "solid" | "dashed" | "dotted" | "dashdot" };
  onStyleChange?: (patch: { color?: string; strokeWidth?: number; lineStyle?: "solid" | "dashed" | "dotted" | "dashdot" }) => void;
}

const SKETCH_COLORS = ["#4c8dff", "#e8e8ea", "#ff8a3d", "#2fc77a", "#e5484d", "#e3b341", "#a78bfa", "#2dd4bf"];
const SKETCH_WIDTHS = [1, 2, 3, 4];
const SKETCH_STYLES = ["solid", "dashed", "dotted"] as const;

/** « Dessiner à main levée » : le trait en cours, puis l'étiquette de la forme reconnue (son nom, Tab pour une autre
 *  interprétation, Échap pour la supprimer). Le trait laisse passer le pointeur ; seule l'étiquette le prend. */
export function SketchOverlay({ left, top, width, height, pathRef, tag, hold, onCycle, onHelp, style, onStyleChange }: SketchOverlayProps) {
  const alignRight = tag !== null && tag.x > width - 230;
  return (
    <>
      {hold && (
        <svg className="lq-chart__sketch-hold" style={{ left: left + hold.x - 14, top: top + hold.y - 14 }} width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
          <circle className="lq-chart__sketch-hold-track" cx="14" cy="14" r="11" />
          <circle className="lq-chart__sketch-hold-fill" cx="14" cy="14" r="11" pathLength={1} />
        </svg>
      )}
      <svg className="lq-chart__sketch-stroke" style={{ left, top, width, height }} aria-hidden="true">
        <path ref={pathRef} />
      </svg>
      {tag && (
        <div
          className={["lq-chart__sketch-bar", alignRight && "lq-chart__sketch-tag--left"].filter(Boolean).join(" ")}
          style={{ left: left + (alignRight ? tag.x - 20 : tag.x), top: top + tag.y }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="lq-chart__sketch-bar-row">
        <button
          type="button"
          className="lq-chart__sketch-tag"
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
            {onHelp && (
              <button type="button" className="lq-chart__sketch-help-btn" onClick={onHelp} aria-label={uiText("Aide du dessin à main levée", "Freehand drawing help", "Ayuda del dibujo a mano alzada")} title={uiText("Aide", "Help", "Ayuda")}>
                ?
              </button>
            )}
          </div>
          {style && onStyleChange && (
            <div className="lq-chart__sketch-bar-row">
              {SKETCH_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={["lq-chart__sketch-swatch", style.color.toLowerCase() === c && "lq-chart__sketch-swatch--on"].filter(Boolean).join(" ")}
                  style={{ ["--sw" as string]: c }}
                  onClick={() => onStyleChange({ color: c })}
                  aria-label={uiText(`Couleur ${c}`, `Colour ${c}`, `Color ${c}`)}
                  aria-pressed={style.color.toLowerCase() === c}
                />
              ))}
              <span className="lq-chart__sketch-sep" aria-hidden="true" />
              {SKETCH_WIDTHS.map((w) => (
                <button
                  key={w}
                  type="button"
                  className={["lq-chart__sketch-opt", style.strokeWidth === w && "lq-chart__sketch-opt--on"].filter(Boolean).join(" ")}
                  onClick={() => onStyleChange({ strokeWidth: w })}
                  aria-label={uiText(`Épaisseur ${w} px`, `Width ${w} px`, `Grosor ${w} px`)}
                  aria-pressed={style.strokeWidth === w}
                >
                  <svg width="16" height="12" aria-hidden="true"><line x1="1" y1="6" x2="15" y2="6" stroke="currentColor" strokeWidth={w} strokeLinecap="round" /></svg>
                </button>
              ))}
              <span className="lq-chart__sketch-sep" aria-hidden="true" />
              {SKETCH_STYLES.map((ls) => (
                <button
                  key={ls}
                  type="button"
                  className={["lq-chart__sketch-opt", style.lineStyle === ls && "lq-chart__sketch-opt--on"].filter(Boolean).join(" ")}
                  onClick={() => onStyleChange({ lineStyle: ls })}
                  aria-label={ls === "solid" ? uiText("Trait plein", "Solid line", "Línea continua") : ls === "dashed" ? uiText("Tirets", "Dashed", "Discontinua") : uiText("Pointillés", "Dotted", "Punteada")}
                  aria-pressed={style.lineStyle === ls}
                >
                  <svg width="18" height="12" aria-hidden="true"><line x1="1" y1="6" x2="17" y2="6" stroke="currentColor" strokeWidth="2" strokeDasharray={ls === "dashed" ? "5 3" : ls === "dotted" ? "1.5 3" : undefined} strokeLinecap="round" /></svg>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
