import { resolveThemedDeep } from "../../../forms/themedColor";
import { chartAutoMode } from "../chartStyle";
import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { HOVER_PARAM_KEYS, renderCandlestickChart, renderCrosshair } from "../render/renderChart";
import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import { readChartCanvasStyle } from "../render/readChartCanvasStyle";
import { stabilizeParams } from "./stableParams";

export interface UseRenderCandlestickChartArgs extends RenderCandlestickChartParams {
  canvasRef: RefObject<HTMLCanvasElement>;
  /** The thin canvas stacked over `canvasRef` that carries only the hover crosshair. */
  crosshairCanvasRef: RefObject<HTMLCanvasElement>;
  wrapperRef: RefObject<HTMLDivElement>;
  /** Forces a re-render on theme/palette change even though nothing here reads it directly —
   *  renderCandlestickChart pulls its own colors straight off the DOM's CSS custom properties at
   *  draw time (canvas has no live binding to them the way SVG/CSS elements do), so nothing in
   *  `RenderCandlestickChartParams` itself would otherwise change when only the palette does. */
  themeTick: number;
}

const HOVER_KEYS = new Set<string>(HOVER_PARAM_KEYS);

/** CandlestickChart's canvas painting, in two layers.
 *
 *  The main canvas (candles, volume, panes, drawings…) is repainted only when something it shows
 *  changes: its effect depends on every param *except* the six hover fields. The crosshair goes on
 *  its own canvas above, repainted on every hover: a handful of dashed lines. Before this split a
 *  mouse move repainted everything, every candle and every pane, up to sixty times a second.
 *
 *  `params`' own keys are a fixed set (RenderCandlestickChartParams' own shape never changes
 *  between renders), so the value lists below are same-length arrays every call — valid (if
 *  eslint-illegible) dependency lists covering every one of their fields at once. */
export function useRenderCandlestickChart({ canvasRef, crosshairCanvasRef, wrapperRef, themeTick, ...rawParams }: UseRenderCandlestickChartArgs) {
  // Couleurs jour / nuit (light-dark(…), voir forms/themedColor) remplacées par celles du mode affiché : le canvas
  // ne sait pas les lire. Chaque valeur garde son identité si elle n'en contient pas (dépendances stables).
  // Les couleurs « Auto » suivent le fond réellement affiché (toile réglée comprise), pas seulement le mode.
  const themedMode = rawParams.chartStyle?.resolvedMode ?? "light";
  const autoMode = chartAutoMode(rawParams.chartStyle);
  const resolved = Object.fromEntries(Object.entries(rawParams).map(([k, v]) => [k, resolveThemedDeep(v, themedMode, autoMode)])) as typeof rawParams;
  // Même contenu sous une nouvelle identité (tableau vide recréé, alertes remappées, petit objet reconstruit à chaque
  // rendu de l'hôte) : la valeur d'avant est gardée, et le canevas n'est repeint que si ce qu'il montre change. Sans
  // cela, chaque rendu de la page (un cours, une requête qui répond, un état sans rapport) repeignait tout le
  // graphique : au retour sur un graphique, une vingtaine de repeints complets en deux secondes.
  const stableRef = useRef<typeof rawParams | null>(null);
  const params = stabilizeParams(resolved, stableRef.current);
  stableRef.current = params;
  const styleRef = useRef<ChartCanvasStyle | null>(null);
  // Couleurs du thème lues sur le DOM une fois par thème, pas à chaque image : relire les variables
  // CSS forçait un recalcul de style de la page à chaque repeint — en plein glisser, à chaque image.
  // `themeTick` change dès que la palette, la surface, la police, la classe ou le style de la racine
  // du thème changent (useThemePaletteTick).
  const themeStyleRef = useRef<{ key: string; style: ChartCanvasStyle } | null>(null);
  const entries = Object.entries(params);
  const baseDeps = entries.filter(([k]) => !HOVER_KEYS.has(k)).map(([, v]) => v);

  // Avant le repeint, dans la même image que le SVG posé par-dessus (point de fin de ligne, étiquettes) : dessiné
  // après coup (useEffect), le canevas arrivait une image après le SVG, et en plein glisser le point de fin semblait
  // décalé de la ligne.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;
    const key = `${themeTick}|${params.upColorOverride ?? ""}|${params.downColorOverride ?? ""}`;
    if (themeStyleRef.current?.key !== key) themeStyleRef.current = { key, style: readChartCanvasStyle(wrapper, params.upColorOverride, params.downColorOverride) };
    styleRef.current = renderCandlestickChart(canvas, wrapper, params, themeStyleRef.current.style);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasRef, wrapperRef, themeTick, ...baseDeps]);

  // After the main canvas' effect (declaration order), so the colours it just read are current.
  useLayoutEffect(() => {
    const canvas = crosshairCanvasRef.current;
    if (!canvas) return;
    renderCrosshair(canvas, params, styleRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crosshairCanvasRef, themeTick, ...entries.map(([, v]) => v)]);
}
