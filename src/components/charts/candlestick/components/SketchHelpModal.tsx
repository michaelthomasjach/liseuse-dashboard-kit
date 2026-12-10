import { Modal } from "../../../primitives/Modal";
import { uiText } from "../uiText";
import "./SketchOverlay.css";

/** Le geste tel qu'une main le trace : chaque segment droit est découpé et légèrement bougé (déterministe). */
function handDrawn(path: string): string {
  if (/[AaCcQq]/.test(path)) return path.replace(/A22 12/g, "A23 11.5");
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280 - 0.5) * 1.6;
  const out: string[] = [];
  let x0 = 0, y0 = 0, sx = 0, sy = 0;
  for (const m of path.matchAll(/([MLZ])\s*(?:(-?[\d.]+)\s+(-?[\d.]+))?/g)) {
    const cmd = m[1]!;
    let x = Number(m[2]), y = Number(m[3]);
    if (cmd === "Z") { x = sx; y = sy; }
    if (cmd === "M") { out.push(`M${x} ${y}`); sx = x; sy = y; }
    else {
      for (let k = 1; k <= 4; k++) {
        const t = k / 4;
        const j = k === 4 ? 0 : 1;
        out.push(`L${(x0 + (x - x0) * t + rnd() * j).toFixed(1)} ${(y0 + (y - y0) * t + rnd() * j).toFixed(1)}`);
      }
    }
    x0 = x; y0 = y;
  }
  return out.join(" ");
}

export interface SketchHelpModalProps {
  open: boolean;
  onClose: () => void;
}

/** Une forme reconnue : le geste dessiné (chemin SVG dans une boîte 56 × 36), son nom et ce qu'il devient. */
interface SketchHelpShape {
  path: string;
  /** La forme générée, tracée nette après le geste (couleur d'accent). Absente : le geste s'efface (gribouillis). */
  result?: string;
  name: () => string;
  detail: () => string;
}

const SHAPES: SketchHelpShape[] = [
  {
    path: "M6 30 L50 8",
    result: "M2 32 L54 6",
    name: () => uiText("Trait droit", "Straight stroke", "Trazo recto"),
    detail: () => uiText("Ligne de tendance", "Trend line", "Línea de tendencia"),
  },
  {
    path: "M6 18 L50 19",
    result: "M2 18 L54 18",
    name: () => uiText("Trait presque horizontal", "Nearly horizontal stroke", "Trazo casi horizontal"),
    detail: () =>
      uiText(
        "Ligne horizontale, accrochée au plus haut ou au plus bas d'une mèche proche",
        "Horizontal line, snapped to a nearby wick high or low",
        "Línea horizontal, enganchada al máximo o mínimo de una mecha cercana",
      ),
  },
  {
    path: "M28 4 L29 32",
    result: "M28 1 L28 35",
    name: () => uiText("Trait presque vertical", "Nearly vertical stroke", "Trazo casi vertical"),
    detail: () => uiText("Ligne verticale", "Vertical line", "Línea vertical"),
  },
  {
    path: "M6 18 L44 18 M44 6 L44 30 M44 6 L54 6 L54 30 L44 30",
    result: "M6 18 L44 18",
    name: () => uiText("Trait qui finit sur l'axe des prix", "Stroke ending on the price axis", "Trazo que termina en el eje de precios"),
    detail: () =>
      uiText(
        "Ligne horizontale à partir d'une date, ou demi-droite prolongée à droite",
        "Horizontal ray, or a line extended to the right",
        "Rayo horizontal, o semirrecta prolongada a la derecha",
      ),
  },
  {
    path: "M8 6 L48 6 L48 30 L8 30 Z",
    result: "M8 6 L48 6 L48 30 L8 30 Z",
    name: () => uiText("Boucle à quatre coins", "Closed loop with four corners", "Bucle con cuatro esquinas"),
    detail: () => uiText("Rectangle", "Rectangle", "Rectángulo"),
  },
  {
    path: "M6 18 A22 12 0 1 0 50 18 A22 12 0 1 0 6 18",
    result: "M6 18 A22 12 0 1 0 50 18 A22 12 0 1 0 6 18",
    name: () => uiText("Boucle ronde", "Round loop", "Bucle redondo"),
    detail: () => uiText("Ellipse (ou cercle, avec Tab)", "Ellipse (or circle, with Tab)", "Elipse (o círculo, con Tab)"),
  },
  {
    path: "M8 30 L28 5 L48 30 Z",
    result: "M8 30 L28 5 L48 30 Z",
    name: () => uiText("Boucle à trois coins", "Closed loop with three corners", "Bucle con tres esquinas"),
    detail: () => uiText("Triangle", "Triangle", "Triángulo"),
  },
  {
    path: "M6 5 L22 28 L34 14 L50 32",
    result: "M6 5 L50 5 M6 15 L50 15 M6 22 L50 22 M6 28 L50 28",
    name: () => uiText("Baisse, hausse, baisse (ou l'inverse)", "Down, up, down (or the reverse)", "Bajada, subida, bajada (o al revés)"),
    detail: () =>
      uiText(
        "Retracement de Fibonacci entre les extrêmes du mouvement",
        "Fibonacci retracement between the swing's extremes",
        "Retroceso de Fibonacci entre los extremos del movimiento",
      ),
  },
  {
    path: "M5 30 L18 8 L32 24 L42 6 L52 16",
    result: "M5 30 L18 8 L32 24 L42 6 L52 16 M47 10 L52 16 L45 17",
    name: () => uiText("Ligne brisée à angles vifs", "Polyline with sharp corners", "Línea quebrada con ángulos vivos"),
    detail: () => uiText("Flèche coudée (tracé brisé)", "Elbow arrow (path)", "Flecha acodada (trazado)"),
  },
  {
    path: "M6 28 L46 10 L38 8",
    result: "M6 28 L46 10 M38 8 L46 10 L41 17",
    name: () => uiText("Trait avec un petit crochet au bout", "Stroke with a small hook at the end", "Trazo con un pequeño gancho al final"),
    detail: () => uiText("Ligne fléchée, la pointe au bout du tracé", "Arrow line, the tip at the end of the stroke", "Línea con flecha, la punta al final del trazo"),
  },
  {
    path: "M10 10 L46 12 L10 16 L46 18 L10 22 L46 24 L10 28",
    name: () => uiText("Gribouillis serré sur un dessin", "Dense scribble over a drawing", "Garabato denso sobre un dibujo"),
    detail: () => uiText("Efface ce dessin", "Erases that drawing", "Borra ese dibujo"),
  },
];

/** « Dessiner à main levée » : les formes reconnues, chacune avec l'illustration de son geste, et les gestes qui
 *  suivent (Tab, Échap, gribouillis). Ouverte depuis le menu « Lignes » de la barre d'outils. */
/** Le contenu de l'aide du dessin à main levée : l'onglet « Dessin à main levée » de l'aide de l'espace de travail, et
 *  la fenêtre `SketchHelpModal` d'un graphique utilisé seul. */
export function SketchHelpContent() {
  return (
      <div className="lq-chart__sketch-help">
        <p>
          {uiText(
            "Sans outil choisi, maintenez l'appui une demi-seconde sans bouger sur la zone des prix (souris ou doigt), puis tracez. Au relâchement, le tracé est reconnu et remplacé par le dessin qu'il évoque, sélectionné avec sa barre d'outils. Un appui bref garde le défilement habituel du graphique.",
            "With no tool selected, press and hold half a second without moving on the price pane (mouse or finger), then draw. On release, the stroke is recognised and replaced by the drawing it resembles, selected with its toolbar. A quick press keeps the chart's usual panning.",
            "Sin herramienta elegida, mantén pulsado medio segundo sin moverte sobre la zona de precios (ratón o dedo) y luego traza. Al soltar, el trazo se reconoce y se sustituye por el dibujo que evoca, seleccionado con su barra de herramientas. Una pulsación breve conserva el desplazamiento habitual del gráfico.",
          )}
        </p>
        <h3 className="lq-chart__sketch-help-title">{uiText("Formes reconnues", "Recognised shapes", "Formas reconocidas")}</h3>
        <ul className="lq-chart__sketch-help-list">
          {SHAPES.map((shape) => (
            <li key={shape.path} className="lq-chart__sketch-help-item">
              <svg className="lq-chart__sketch-help-figure" viewBox="0 0 56 36" aria-hidden="true">
                <path className="lq-chart__sketch-help-stroke" d={handDrawn(shape.path)} pathLength={1} />
                {shape.result && <path className="lq-chart__sketch-help-result" d={shape.result} />}
              </svg>
              <div>
                <strong>{shape.name()}</strong>
                <span>{shape.detail()}</span>
              </div>
            </li>
          ))}
        </ul>
        <h3 className="lq-chart__sketch-help-title">{uiText("Après le tracé", "After drawing", "Después del trazo")}</h3>
        <p>
          <kbd>Tab</kbd>{" "}
          {uiText(
            "(ou un toucher sur l'étiquette près du dessin) : l'interprétation suivante — Maj + Tab revient à la précédente. Le tracé tel quel (« Tracé libre ») est toujours proposé.",
            "(or a tap on the tag next to the drawing): the next interpretation — Shift + Tab goes back. The raw stroke (“Freehand”) is always offered.",
            "(o un toque en la etiqueta junto al dibujo): la interpretación siguiente — Mayús + Tab vuelve a la anterior. El trazo tal cual (« Trazo libre ») siempre se ofrece.",
          )}
        </p>
        <p>
          <kbd>{uiText("Échap", "Esc", "Esc")}</kbd>{" "}
          {uiText(
            ": supprime le dessin tout juste créé. Ctrl + Z annule aussi le tracé, comme tout dessin.",
            ": deletes the drawing just created. Ctrl + Z also undoes it, like any drawing.",
            ": elimina el dibujo recién creado. Ctrl + Z también lo deshace, como cualquier dibujo.",
          )}
        </p>
      </div>
  );
}

/** Fenêtre de l'aide du dessin à main levée, pour un graphique hors `ChartWorkspace` (dans un espace de travail, le
 *  « ? » ouvre l'aide de l'espace de travail sur l'onglet « Dessin à main levée »). */
export function SketchHelpModal({ open, onClose }: SketchHelpModalProps) {
  if (!open) return null;
  return (
    <Modal open onClose={onClose} title={uiText("Dessiner à main levée", "Freehand drawing", "Dibujar a mano alzada")} size="wide" footer={null}>
      <SketchHelpContent />
    </Modal>
  );
}
