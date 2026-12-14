import type { ScaleLinear } from "d3";
import type { Indicator } from "./interfaces/Indicator.interface";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";

/**
 * Dessins posés dans un panneau d'indicateur (RSI, MACD, panneau d'un script…) ou dans le volume.
 *
 * Un tel dessin garde ses dates (`x1`, `x2`, `extraPoints[].x`) et exprime ses valeurs (`y1`, `y2`, `extraPoints[].y`,
 * `channelOffset`…) sur l'échelle du panneau, nommé par `TrendLineDrawing.valueAxis` : "volume" ou l'id (stable,
 * enregistré avec l'indicateur) de l'indicateur qui possède le panneau. Sans `valueAxis` (ou "price"), le dessin
 * appartient aux prix : tous les dessins enregistrés avant cette fonction restent donc sur les prix, sans conversion.
 *
 * Tout le tracé, le survol et le glisser d'un dessin de panneau passent par le même code que sur les prix, dans un
 * « cadre » : l'échelle du panneau à la place de celle des prix, et son haut comme origine verticale (voir `PaneFrame`).
 * Les lignes horizontales et les demi-droites gardent leur propre chemin (déjà ancré aux panneaux avant), la verticale
 * traverse toujours tout le graphique.
 *
 * Panneau retiré : ses dessins sont supprimés avec lui (voir `drawingsWithoutPanes`) ; un dessin dont le panneau est
 * introuvable (liste d'indicateurs remplacée par un modèle, panneau replié) n'est ni tracé ni survolable, jamais
 * reporté sur l'échelle des prix. Un indicateur ajouté de nouveau reçoit un nouvel id : les anciens dessins ne
 * reviennent pas.
 */

/** Outils qui lisent les bougies ou parlent en prix (mesure, positions, figures et leur mouvement initial, régression,
 *  projections chiffrées en % du prix…) : posés sur les prix seulement, même cliqués dans un panneau. */
export const PRICE_ONLY_TOOLS: ReadonlySet<string> = new Set([
  "measure",
  "zoomIn",
  "rangeAsk",
  "futureCandles",
  "regressionTrend",
  "headShoulders",
  "cupHandle",
  "doubleBottom",
  "tripleBottom",
  "longPosition",
  "shortPosition",
  "forecast",
  "rangeForecast",
  "vertical",
]);

/** Types d'indicateur dont le panneau n'a pas d'axe de valeurs (une grille DOM, un tableau) : rien ne s'y dessine. */
export const PANE_KINDS_WITHOUT_VALUE_AXIS: ReadonlySet<string> = new Set(["trendCalculator"]);

/** Vrai quand l'outil peut être posé dans un panneau d'indicateur ou dans le volume. */
export function toolDrawsOnPanes(tool: string | null | undefined): boolean {
  return !!tool && !PRICE_ONLY_TOOLS.has(tool);
}

/** Le panneau du dessin : "price" pour tout dessin sans `valueAxis` (dessins enregistrés avant les panneaux compris). */
export function drawingAxis(dr: Pick<TrendLineDrawing, "valueAxis">): string {
  return dr.valueAxis && dr.valueAxis !== "price" ? dr.valueAxis : "price";
}

/** Vrai pour un dessin tracé dans le cadre d'un panneau (voir le commentaire du module). Les horizontales et
 *  demi-droites ancrées à un panneau ont leur propre chemin, déjà en coordonnées du graphique entier. */
export function usesPaneFrame(dr: Pick<TrendLineDrawing, "valueAxis" | "lineType">): boolean {
  if (drawingAxis(dr) === "price") return false;
  return dr.lineType !== "horizontal" && dr.lineType !== "ray" && dr.lineType !== "vertical";
}

/** Un panneau vu par un dessin : son échelle de valeurs, son haut et sa hauteur dans le tracé entier (pixels). */
export interface PaneFrame {
  scale: ScaleLinear<number, number>;
  offset: number;
  height: number;
}

/** Ce qu'il faut savoir de la pile des panneaux pour retrouver le cadre de l'un d'eux. */
export interface PaneFrameLayout {
  priceHeight: number;
  zoomedPriceScale: ScaleLinear<number, number>;
  volumeVisible: boolean;
  volumeCollapsed?: boolean;
  volumeTop: number;
  volumeHeight: number;
  zoomedVolumeScale: ScaleLinear<number, number>;
  ownPaneIndicators: Indicator[];
  indicatorPaneTops: number[];
  indicatorPaneHeights: number[];
  zoomedOwnPaneScales: Record<string, ScaleLinear<number, number>>;
}

/** Vrai quand le panneau de cet indicateur a un axe de valeurs sur lequel dessiner. */
export function paneAcceptsDrawings(ind: Pick<Indicator, "kind">): boolean {
  return !PANE_KINDS_WITHOUT_VALUE_AXIS.has(ind.kind);
}

/** Le cadre d'un panneau, ou null quand il n'existe pas (indicateur retiré), est replié, masqué en plein écran d'un
 *  autre panneau ou n'a pas d'axe de valeurs. "price" : les prix, de 0 à `priceHeight`. */
export function resolvePaneFrame(layout: PaneFrameLayout, axis: string): PaneFrame | null {
  if (axis === "price") return layout.priceHeight > 0 ? { scale: layout.zoomedPriceScale, offset: 0, height: layout.priceHeight } : null;
  if (axis === "volume") {
    if (!layout.volumeVisible || layout.volumeCollapsed || !(layout.volumeHeight > 0)) return null;
    return { scale: layout.zoomedVolumeScale, offset: layout.priceHeight + layout.volumeTop, height: layout.volumeHeight };
  }
  const idx = layout.ownPaneIndicators.findIndex((ind) => ind.id === axis);
  if (idx === -1) return null;
  const ind = layout.ownPaneIndicators[idx];
  const scale = layout.zoomedOwnPaneScales[axis];
  const height = layout.indicatorPaneHeights[idx] ?? 0;
  if (ind.paneCollapsed || !scale || !(height > 0) || !paneAcceptsDrawings(ind)) return null;
  return { scale, offset: layout.priceHeight + (layout.indicatorPaneTops[idx] ?? 0), height };
}

/** Le panneau sous un point du tracé (y depuis le haut du tracé), s'il accepte un dessin : "price", "volume", l'id
 *  d'un indicateur — ou null sur un panneau sans axe de valeurs, replié, ou hors de tout panneau. */
export function drawableAxisAtY(layout: PaneFrameLayout, mouseY: number): string | null {
  if (mouseY <= layout.priceHeight) return "price";
  const relY = mouseY - layout.priceHeight;
  if (layout.volumeVisible && relY > layout.volumeTop && relY <= layout.volumeTop + layout.volumeHeight) {
    return resolvePaneFrame(layout, "volume") ? "volume" : null;
  }
  const idx = layout.indicatorPaneTops.findIndex((top, i) => relY >= top && relY < top + (layout.indicatorPaneHeights[i] ?? 0));
  if (idx === -1) return null;
  const id = layout.ownPaneIndicators[idx]?.id;
  return id && resolvePaneFrame(layout, id) ? id : null;
}

/** Valeur sur l'échelle du cadre d'un point du tracé (y depuis le haut du tracé). */
export function frameValueAt(frame: Pick<PaneFrame, "scale" | "offset">, mouseY: number): number {
  return frame.scale.invert(mouseY - frame.offset);
}

/** Position verticale dans le tracé entier d'une valeur du cadre. */
export function framePixelAt(frame: Pick<PaneFrame, "scale" | "offset">, value: number): number {
  return frame.offset + frame.scale(value);
}

/** Les dessins nouvellement créés (id absent de `prev`) reçoivent le panneau où ils ont été posés. Les dessins déjà
 *  présents, et ceux qui portent déjà un `valueAxis`, sont rendus tels quels. Sur les prix, la liste est inchangée. */
export function tagNewDrawings(prev: readonly TrendLineDrawing[], next: TrendLineDrawing[], axis: string): TrendLineDrawing[] {
  if (axis === "price") return next;
  const known = new Set(prev.map((d) => d.id));
  let changed = false;
  const out = next.map((d) => {
    if (known.has(d.id) || d.valueAxis || PRICE_ONLY_TOOLS.has(d.lineType ?? "")) return d;
    changed = true;
    return { ...d, valueAxis: axis };
  });
  return changed ? out : next;
}

/** Les dessins tracés dans le cadre de `axis` (voir `usesPaneFrame`). */
export function paneFrameDrawings(drawings: readonly TrendLineDrawing[], axis: string): TrendLineDrawing[] {
  return drawings.filter((d) => usesPaneFrame(d) && drawingAxis(d) === axis);
}

/** Les dessins tracés sur les prix : tous, sauf ceux tracés dans le cadre d'un panneau. */
export function priceFrameDrawings(drawings: readonly TrendLineDrawing[]): TrendLineDrawing[] {
  return drawings.filter((d) => !usesPaneFrame(d));
}

/** La liste sans les dessins ancrés à l'un des panneaux retirés (`ids`). Même référence quand aucun n'y est. */
export function drawingsWithoutPanes(drawings: TrendLineDrawing[], ids: readonly string[]): TrendLineDrawing[] {
  if (ids.length === 0) return drawings;
  const gone = new Set(ids);
  const kept = drawings.filter((d) => !(d.valueAxis && gone.has(d.valueAxis)));
  return kept.length === drawings.length ? drawings : kept;
}

/** Aimant d'un panneau : la valeur la plus proche parmi `candidates` (les courbes du panneau à la bougie visée), comme
 *  l'aimant des prix prend le plus proche de l'ouverture, du plus haut, du plus bas et de la clôture ; `maxPx` borne
 *  l'écart (pixels sur l'échelle du cadre). Aucune valeur : la valeur brute. */
export function snapToPaneValues(rawY: number, candidates: readonly number[], scale: ScaleLinear<number, number>, maxPx = Infinity): number {
  let best = rawY;
  let bestPx = maxPx;
  const at = scale(rawY);
  for (const v of candidates) {
    if (!Number.isFinite(v)) continue;
    const d = Math.abs(scale(v) - at);
    if (d < bestPx) {
      bestPx = d;
      best = v;
    }
  }
  return best;
}
