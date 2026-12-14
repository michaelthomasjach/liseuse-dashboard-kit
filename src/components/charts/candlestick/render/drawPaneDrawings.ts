import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import { drawPriceDrawings } from "./drawPriceDrawings";
import { paneFrameDrawings, priceFrameDrawings, resolvePaneFrame, type PaneFrame } from "../paneDrawings";

/** Le panneau du dessin en cours de pose, ou "price". */
function placementAxisOf(params: RenderCandlestickChartParams): string {
  return params.placementAxis && params.placementAxis !== "price" ? params.placementAxis : "price";
}

/** Les paramètres de la passe des prix : sans les dessins des panneaux, ni l'aperçu d'un dessin posé dans un panneau. */
export function priceDrawingParams(params: RenderCandlestickChartParams): RenderCandlestickChartParams {
  const visibleDrawings = priceFrameDrawings(params.visibleDrawings);
  if (placementAxisOf(params) === "price") return visibleDrawings.length === params.visibleDrawings.length ? params : { ...params, visibleDrawings };
  return { ...params, visibleDrawings, pendingPoint: null, previewPoint: null, pendingSecondPoint: null, pendingExtraPoints: [], brushPreview: null };
}

/** Les panneaux à peindre : chacun avec ses dessins, plus celui où un dessin est en cours de pose. */
function panesToPaint(params: RenderCandlestickChartParams): { axis: string; frame: PaneFrame }[] {
  const axes = new Set<string>();
  for (const dr of params.visibleDrawings) {
    if (dr.valueAxis && dr.valueAxis !== "price") axes.add(dr.valueAxis);
  }
  const placing = placementAxisOf(params);
  if (placing !== "price") axes.add(placing);
  const out: { axis: string; frame: PaneFrame }[] = [];
  for (const axis of axes) {
    const frame = resolvePaneFrame(params, axis);
    if (frame) out.push({ axis, frame });
  }
  return out;
}

/**
 * Les dessins posés dans les panneaux (RSI, MACD, volume…, voir paneDrawings.ts), chacun coupé à son panneau : la même
 * peinture que sur les prix (`drawPriceDrawings`), dans un cadre dont l'origine est le haut du panneau, sa hauteur
 * celle du panneau et son échelle de valeurs celle du panneau. Ce que la passe des prix peint en plus des dessins
 * (ligne du dernier cours, comparaisons de symboles, mesure, cloches d'alerte) n'a pas sa place dans un panneau et
 * n'y est pas peint. Un dessin dont le panneau a disparu n'est peint nulle part.
 */
export function drawPaneDrawings(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const placing = placementAxisOf(params);
  const paneStyle: ChartCanvasStyle = { ...style, lastPriceLine: { ...(style.lastPriceLine ?? {}), visible: false } as ChartCanvasStyle["lastPriceLine"] };
  for (const { axis, frame } of panesToPaint(params)) {
    const onThisPane = placing === axis;
    const paneParams: RenderCandlestickChartParams = {
      ...params,
      zoomedPriceScale: frame.scale,
      priceHeight: frame.height,
      visibleDrawings: paneFrameDrawings(params.visibleDrawings, axis),
      pendingPoint: onThisPane ? params.pendingPoint : null,
      previewPoint: onThisPane ? params.previewPoint : null,
      pendingSecondPoint: onThisPane ? params.pendingSecondPoint : null,
      pendingExtraPoints: onThisPane ? params.pendingExtraPoints : [],
      brushPreview: onThisPane ? params.brushPreview : null,
      measurePoints: null,
      livePrice: false,
      overlayProjections: [],
      symbolOverlays: [],
      alertMarkers: undefined,
    };
    // drawPriceDrawings referme la découpe qu'il trouve ouverte (voir sa doc) : elle s'ouvre ici, au panneau.
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, frame.offset, params.dims.boundedWidth, frame.height);
    ctx.clip();
    ctx.translate(0, frame.offset);
    drawPriceDrawings(ctx, paneParams, paneStyle);
  }
}
