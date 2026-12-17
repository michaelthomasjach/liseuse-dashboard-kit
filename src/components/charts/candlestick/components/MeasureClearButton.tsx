import type * as React from "react";
import type { DataPoint } from "../interfaces/DataPoint.interface";
import { uiText } from "../uiText";
import { measureLabelBox, measureLabelLines, measureLabelTextWidth } from "../render/measureLabel";

/** Croix « Supprimer la mesure », ancrée au coin bas-droit de l'encart de la mesure (même boîte que celle peinte sur
 *  le canvas, voir measureLabel.ts), recalculée à chaque rendu avec les mêmes échelles : elle suit le déplacement et
 *  le zoom sans retard. Sur un téléphone, qui n'a pas de touche Suppr, c'est la seule sortie au doigt ; à la souris,
 *  elle reste discrète (voir `.lq-chart__measure-clear`). Icône petite, zone touchable de 32 px. `role="button"` :
 *  le placement au doigt d'un outil (useMobilePointPlacement) ne la prend pas pour un point à poser. */
export function MeasureClearButton({
  measurePoints,
  x,
  y,
  indexForDate,
  canvas,
  bounds,
  onClear,
}: {
  measurePoints: { p1: DataPoint; p2: DataPoint };
  x: (date: Date) => number;
  y: (value: number) => number;
  indexForDate: (date: Date) => number;
  canvas: HTMLCanvasElement | null;
  /** Zone des prix : la croix y reste (à 12 px du bord), même quand l'encart en déborde, pour rester touchable. */
  bounds?: { width: number; height: number };
  onClear: () => void;
}) {
  const { p1, p2 } = measurePoints;
  const lines = measureLabelLines(p1, p2, indexForDate);
  const fontFamily = (canvas ? getComputedStyle(canvas).getPropertyValue("--lq-font-family").trim() : "") || "sans-serif";
  const box = measureLabelBox(x(p1.x), y(p1.y), x(p2.x), y(p2.y), measureLabelTextWidth(lines, fontFamily), lines.length);
  const cx = bounds ? Math.max(12, Math.min(box.x + box.width, bounds.width - 12)) : box.x + box.width;
  const cy = bounds ? Math.max(12, Math.min(box.y + box.height, bounds.height - 12)) : box.y + box.height;
  const label = uiText("Supprimer la mesure", "Delete the measure", "Eliminar la medición");
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <g
      className="lq-chart__measure-clear"
      transform={`translate(${cx}, ${cy})`}
      role="button"
      tabIndex={0}
      aria-label={label}
      onPointerDown={stop}
      onPointerUp={stop}
      onDoubleClick={stop}
      onClick={(e) => {
        e.stopPropagation();
        onClear();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        e.stopPropagation();
        onClear();
      }}
    >
      <title>{label}</title>
      <circle className="lq-chart__measure-clear-hitarea" r={16} />
      <circle className="lq-chart__measure-clear-bg" r={8} />
      <path className="lq-chart__measure-clear-icon" d="M-3,-3 L3,3 M3,-3 L-3,3" />
    </g>
  );
}
