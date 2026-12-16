import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import type { DataPoint } from "../interfaces/DataPoint.interface";
import { TIMEFRAME_LABEL_PADDING_X, timeframeLabelBoxes } from "./timeframeLabelBoxes";
import { pillPalette } from "../pillPalette";
import { drawPendingPatternLabels } from "./drawPendingPatternLabels";
import {
  FIBONACCI_LEVELS,
  FIBONACCI_EXTENSION_LEVELS,
  ELLIOTT_IMPULSE_VERTEX_LABELS,
  ELLIOTT_CORRECTION_VERTEX_LABELS,
  MULTI_POINT_TOOLS,
} from "../drawingCatalog";
import {
  allPointsOf,
  arrowMarkerExtent,
  snapPixel,
  extendSegmentToEdges,
  effectiveExtendOf,
  channelOffsetFromClick,
  forecastControlPoint,
  rangeForecastMaxMin,
} from "../drawingGeometry";
import { lineDashArray, drawDrawingText, drawArrowhead } from "../drawingRender";
import { formatCompactNumber, formatPlainNumber } from "../formatting";
import { channelEdges, channelMarginPctOf, marginBand } from "../channelMargin";
import { drawRegressionTrend } from "./drawRegressionTrend";
import { FILL_ALPHA, PALE_GREEN, PALE_NEUTRAL, PALE_RED, rectangleXs } from "../drawingFills";
import { defaultIndicatorColor } from "../indicatorCatalog";
import { drawPitchforkDrawings } from "./drawPitchfork";
import { drawRangeForecastDrawings } from "./drawRangeForecast";
import { drawHeadShouldersDrawings } from "./drawHeadShoulders";
import { drawCupHandleDrawings } from "./drawCupHandle";
import { drawDoubleTripleBottomDrawings } from "./drawDoubleTripleBottom";
import { drawPatternTargets } from "./drawPatternTargets";
import { drawAlertMarkers } from "./drawAlertMarkers";
import { drawLongShortPositionDrawings } from "./drawLongShortPosition";
import { drawTextAndCommentDrawings } from "./drawTextAndComment";
import { drawNoteDrawings } from "./drawNote";
import { drawMarkerDrawings } from "./drawMarkers";
import { drawEmojiDrawings } from "./drawEmoji";
import { drawCalloutDrawings } from "./drawCallout";
import { drawSignpostDrawings } from "./drawSignpost";
import { drawPriceLabelDrawings } from "./drawPriceLabel";
import { drawTableDrawings } from "./drawTable";
import { drawHighlighterPreview, drawShapeDrawings, drawShapePreview } from "./drawShapes";
import { SHAPE_LINE_TYPES } from "../shapeGeometry";
import { canvasPrice, textPx } from "./canvasTextScale";
import { drawSupportResistance } from "./drawSupportResistance";
import { srAutoActive } from "../supportResistance";
import { deviationDashArray, deviationLineWidthOf, deviationOf } from "../lineDeviation";

const PITCHFORK_LINE_TYPES = new Set(["pitchfork", "schiffPitchfork", "modifiedSchiffPitchfork", "insidePitchfork"]);

/** Phase 2 of `renderCandlestickChart`, continuing directly inside the price clip
 *  `drawPriceCandles` left open (closes it at the end, see that function's own doc comment):
 *  every drawing type (trend-line family, rectangle/zones/elbowArrow/brush/arrow markers), the
 *  active drawing tool's own live preview, the brush's in-progress stroke, the measure tool's
 *  completed measurement, the live-price dashed reference line, and symbol-comparison overlays. */
export function drawPriceDrawings(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const {
    dims,
    priceHeight,
    zoomedPriceScale,
    zoomedXScale,
    data,
    visibleRange,
    visibleDrawings,
    hoveredDrawingId,
    activeTool,
    pendingPoint,
    previewPoint,
    pendingSecondPoint,
    pendingExtraPoints,
    brushPreview,
    measurePoints,
    livePrice,
    overlayProjections,
    symbolOverlays,
    indexForDate,
    candleWidth,
    upColorOverride,
    downColorOverride,
  } = params;
  const { colorUp, colorDown, colorBg, colorAccent, fontFamily } = style;


    // Regular trend lines plus "horizontal"/"ray" price lines (ones anchored to volume or an
    // own-pane indicator are drawn within that pane's own clipped section instead, "vertical"
    // ones are drawn full-height further down, outside any clip).
    for (const dr of visibleDrawings) {
      // « Régression linéaire » : sa droite et son canal sont calculés sur les bougies, pas tirés de x1/y1–x2/y2.
      if (dr.lineType === "regressionTrend") {
        drawRegressionTrend(ctx, dr, params, style);
        continue;
      }
      // "rectangle"/"zones"/"elbowArrow"/"brush"/"arrowUp"/"arrowDown"/"forecast"/every pitchfork
      // variant/"rangeForecast"/"longPosition"/"shortPosition"/"headShoulders" have their own
      // geometry entirely unlike the "diagonal x1/y1–x2/y2, optionally extended, plus per-lineType
      // extras" shape every other type below shares — drawn in their own dedicated loops (or, for
      // the pitchfork family, "rangeForecast", "longPosition"/"shortPosition", and "headShoulders",
      // dedicated files — see drawPitchfork.ts/drawRangeForecast.ts/drawLongShortPosition.ts/
      // drawHeadShoulders.ts) further down instead, same reasoning "vertical" (full-height, outside
      // this clip) already skips this one for. "forecast" specifically draws a *curved* line
      // between the same two points instead of a straight one, so it can't share this loop's own
      // straight moveTo/lineTo call the way even every other excluded type here still visually
      // builds on in its own loop.
      if (
        dr.lineType === "vertical" ||
        dr.lineType === "rectangle" ||
        dr.lineType === "zones" ||
        dr.lineType === "elbowArrow" ||
        dr.lineType === "brush" ||
        dr.lineType === "arrowUp" ||
        dr.lineType === "arrowDown" ||
        dr.lineType === "forecast" ||
        dr.lineType === "rangeForecast" ||
        dr.lineType === "longPosition" ||
        dr.lineType === "shortPosition" ||
        dr.lineType === "text" ||
        dr.lineType === "comment" ||
        dr.lineType === "note" ||
        dr.lineType === "priceNote" ||
        dr.lineType === "pin" ||
        dr.lineType === "flagMark" ||
        dr.lineType === "signpost" ||
        dr.lineType === "priceLabel" ||
        dr.lineType === "table" ||
        dr.lineType === "callout" ||
        dr.lineType === "emoji" ||
        dr.lineType === "headShoulders" ||
        dr.lineType === "cupHandle" ||
        dr.lineType === "doubleBottom" ||
        dr.lineType === "tripleBottom" ||
        PITCHFORK_LINE_TYPES.has(dr.lineType ?? "") ||
        // Its x1/y1/x2/y2 aren't real coordinates (see the lineType's own doc comment) — just
        // the overlay's own first/last raw points, unrelated to the main series' price space.
        // Drawn separately, correctly rebased, by the dedicated symbol-overlay loop further
        // down — without this exclusion it also fell through to here and got drawn a second
        // time, as a straight line connecting those two raw (wrongly-scaled) points.
        dr.lineType === "symbolOverlay" ||
        // Formes de l'onglet « Formes » : dessinées par drawShapeDrawings (voir drawShapes.ts).
        SHAPE_LINE_TYPES.has(dr.lineType ?? "") ||
        ((dr.lineType === "horizontal" || dr.lineType === "ray") && dr.valueAxis && dr.valueAxis !== "price")
      )
        continue;
      // « Support / résistance automatique » : tracé coloré par morceaux selon la clôture des bougies.
      if (srAutoActive(dr)) {
        drawSupportResistance(ctx, dr, params, style);
        continue;
      }
      const lineColor = dr.color ?? colorAccent;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = (dr.strokeWidth ?? 1.5) + (hoveredDrawingId === dr.id ? 1 : 0);
      ctx.setLineDash(lineDashArray(dr));
      const startsFromEdge = dr.lineType === "horizontal";
      let x1: number, y1: number, x2: number, y2: number;
      if (dr.lineType === "horizontal" || dr.lineType === "ray") {
        // "ray" starts at its own anchor date instead of the plot's left edge — everything else
        // about it (ends at the right edge, single price/volume value) matches "horizontal".
        x1 = startsFromEdge ? 0 : zoomedXScale(indexForDate(dr.x1) + 0.5);
        x2 = dims.boundedWidth;
        y1 = y2 = zoomedPriceScale(dr.y1);
      } else {
        x1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
        y1 = zoomedPriceScale(dr.y1);
        x2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
        y2 = zoomedPriceScale(dr.y2);
      }

      // A regular trend line ("extended" included — see effectiveExtendOf) can be extended past
      // x1/x2 (fully, or just one side) via the Style tab, not only when drawn with the dedicated
      // "extended" tool — computed separately from x1/y1/x2/y2 themselves, which stay the two
      // defining (and draggable, and text-anchoring) points regardless of how far the line
      // itself actually reaches.
      const extend = effectiveExtendOf(dr);
      let drawX1 = x1,
        drawY1 = y1,
        drawX2 = x2,
        drawY2 = y2;
      if (extend !== "none") {
        const extended = extendSegmentToEdges(x1, y1, x2, y2, 0, dims.boundedWidth, extend);
        drawX1 = extended.x1;
        drawY1 = extended.y1;
        drawX2 = extended.x2;
        drawY2 = extended.y2;
      }
      ctx.beginPath();
      ctx.moveTo(drawX1, drawY1);
      ctx.lineTo(drawX2, drawY2);
      ctx.stroke();

      // « Déviation » : deux parallèles à ± l'écart de prix, et un fond léger entre elles (la ligne devient une zone).
      const deviation = deviationOf(dr);
      if (deviation > 0) {
        const up1 = zoomedPriceScale(dr.y1 + deviation) - zoomedPriceScale(dr.y1);
        const up2 = startsFromEdge || dr.lineType === "ray" ? up1 : zoomedPriceScale(dr.y2 + deviation) - zoomedPriceScale(dr.y2);
        const dn1 = zoomedPriceScale(dr.y1 - deviation) - zoomedPriceScale(dr.y1);
        const dn2 = startsFromEdge || dr.lineType === "ray" ? dn1 : zoomedPriceScale(dr.y2 - deviation) - zoomedPriceScale(dr.y2);
        // Écarts en pixels aux deux bouts tracés (ligne prolongée : interpolés le long de x1 → x2).
        const t = (x: number) => (x2 === x1 ? 0 : (x - x1) / (x2 - x1));
        const at = (a: number, b: number, x: number) => a + (b - a) * t(x);
        const u1 = at(up1, up2, drawX1), u2 = at(up1, up2, drawX2), d1 = at(dn1, dn2, drawX1), d2 = at(dn1, dn2, drawX2);
        ctx.save();
        ctx.globalAlpha = FILL_ALPHA;
        ctx.fillStyle = dr.fillColor ?? lineColor;
        ctx.beginPath();
        ctx.moveTo(drawX1, drawY1 + u1);
        ctx.lineTo(drawX2, drawY2 + u2);
        ctx.lineTo(drawX2, drawY2 + d2);
        ctx.lineTo(drawX1, drawY1 + d1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.save();
        ctx.globalAlpha *= 0.8;
        ctx.setLineDash(deviationDashArray(dr));
        ctx.lineWidth = deviationLineWidthOf(dr, ctx.lineWidth);
        ctx.beginPath();
        ctx.moveTo(drawX1, drawY1 + u1);
        ctx.lineTo(drawX2, drawY2 + u2);
        ctx.moveTo(drawX1, drawY1 + d1);
        ctx.lineTo(drawX2, drawY2 + d2);
        ctx.stroke();
        ctx.restore();
      }

      // arrowLeft/arrowRight only apply to a free two-point line — always drawn at x1/y1–x2/y2
      // themselves (never the extended edges above, since the two are mutually exclusive in the
      // edit modal anyway) and identified by screen position, not by which of x1/x2 is smaller.
      if ((!dr.lineType || dr.lineType === "extended") && (dr.arrowLeft || dr.arrowRight)) {
        const leftPoint = x1 <= x2 ? { x: x1, y: y1 } : { x: x2, y: y2 };
        const rightPoint = x1 <= x2 ? { x: x2, y: y2 } : { x: x1, y: y1 };
        if (dr.arrowLeft) drawArrowhead(ctx, rightPoint.x, rightPoint.y, leftPoint.x, leftPoint.y, lineColor);
        if (dr.arrowRight) drawArrowhead(ctx, leftPoint.x, leftPoint.y, rightPoint.x, rightPoint.y, lineColor);
      }

      // "channel" draws a second segment parallel to x1/x2, offset by channelOffset (a price
      // delta — constant in pixel terms too, since zoomedPriceScale is linear).
      if (dr.lineType === "channel") {
        const offsetPx = zoomedPriceScale(dr.y1 + (dr.channelOffset ?? 0)) - zoomedPriceScale(dr.y1);
        // The corridor between the two lines, filled — a channel's subject is the space it
        // encloses, and two bare lines leave the reader to imagine it.
        ctx.save();
        ctx.globalAlpha = FILL_ALPHA;
        ctx.fillStyle = dr.fillColor ?? lineColor;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x2, y2 + offsetPx);
        ctx.lineTo(x1, y1 + offsetPx);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.beginPath();
        ctx.moveTo(x1, y1 + offsetPx);
        ctx.lineTo(x2, y2 + offsetPx);
        ctx.stroke();
        // Median line, halfway between the two: the level price tends to come back to inside a
        // channel. Dashed so it never reads as a third boundary. Off only if asked (`channelMedian: false`).
        if (dr.channelMedian !== false) strokeMedian(ctx, x1, y1 + offsetPx / 2, x2, y2 + offsetPx / 2);
      }

      // « Flat top/bottom » : le bord en pente (x1/y1–x2/y2, déjà tracé plus haut) et un bord plat, horizontal au prix
      // du 3e point, sur la même durée ; l'espace entre les deux est rempli comme celui des autres canaux.
      if (dr.lineType === "flatTopBottom" && dr.extraPoints?.length) {
        const fy = zoomedPriceScale(dr.extraPoints[0].y);
        ctx.save();
        ctx.globalAlpha = FILL_ALPHA;
        ctx.fillStyle = dr.fillColor ?? lineColor;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x2, fy);
        ctx.lineTo(x1, fy);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.beginPath();
        ctx.moveTo(x1, fy);
        ctx.lineTo(x2, fy);
        ctx.stroke();
        if (dr.channelMedian !== false) strokeMedian(ctx, x1, (y1 + fy) / 2, x2, (y2 + fy) / 2);
      }

      // "disjointChannel"'s line 2 is just its own two stored, independently-draggable points
      // (extraPoints[0]/[1]) — no offset/mirror math needed here, that only happens once, at
      // placement time (see handleOverlayClick).
      if (dr.lineType === "disjointChannel" && dr.extraPoints?.length === 2) {
        const [p3, p4] = dr.extraPoints;
        const p3x = zoomedXScale(indexForDate(p3.x) + 0.5);
        const p3y = zoomedPriceScale(p3.y);
        const p4x = zoomedXScale(indexForDate(p4.x) + 0.5);
        const p4y = zoomedPriceScale(p4.y);
        // extraPoints[0] lines up with x2/y2 and [1] with x1/y1 (see the lineType's own doc), so
        // the enclosed quad runs x1 → x2 → p3 → p4.
        ctx.save();
        ctx.globalAlpha = FILL_ALPHA;
        ctx.fillStyle = dr.fillColor ?? lineColor;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(p3x, p3y);
        ctx.lineTo(p4x, p4y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        ctx.beginPath();
        ctx.moveTo(p3x, p3y);
        ctx.lineTo(p4x, p4y);
        ctx.stroke();
        // Median: through the middles of each end (x1/y1 with p4, x2/y2 with p3).
        if (dr.channelMedian !== false) strokeMedian(ctx, (x1 + p4x) / 2, (y1 + p4y) / 2, (x2 + p3x) / 2, (y2 + p3y) / 2);
      }

      // Marge d'erreur d'un canal : de part et d'autre de chaque bord, une bande translucide de la couleur du canal
      // (± x % du prix du bord), bordée de deux traits fins en pointillés. Elle dit « le prix peut déborder jusqu'ici
      // avant de rebondir » sans se lire comme une troisième ligne : moins appuyée que le remplissage du canal.
      const marginPct = channelMarginPctOf(dr);
      if (marginPct !== null) {
        const toPx = (p: { x: Date; y: number }) => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) });
        for (const edge of channelEdges(dr)) {
          const band = marginBand(edge, marginPct);
          const [u1, u2] = band.upper.map(toPx);
          const [l1, l2] = band.lower.map(toPx);
          ctx.save();
          ctx.globalAlpha = FILL_ALPHA * 0.9;
          ctx.fillStyle = dr.fillColor ?? lineColor;
          ctx.beginPath();
          ctx.moveTo(u1.x, u1.y);
          ctx.lineTo(u2.x, u2.y);
          ctx.lineTo(l2.x, l2.y);
          ctx.lineTo(l1.x, l1.y);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = lineColor;
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(u1.x, u1.y);
          ctx.lineTo(u2.x, u2.y);
          ctx.moveTo(l1.x, l1.y);
          ctx.lineTo(l2.x, l2.y);
          ctx.stroke();
          ctx.restore();
        }
      }

      // "fibonacci" slices y2 (0%, the move's end) to y1 (100%, its start) into the standard retracement ratios, each its
      // own horizontal segment spanning x1/x2 — on top of the diagonal x1/y1–x2/y2 already drawn
      // above, which is unaffected (drawX*/drawY* only differ from x1/y1/x2/y2 when extended).
      // Labeled directly (not through the `formatPrice` prop's pFmt — that's declared after this
      // effect in source order, and pulling it in as a dependency would rerun the whole effect
      // on every render since it's a fresh function each time, unless the caller memoizes it).
      if (dr.lineType === "fibonacci") {
        ctx.save();
        ctx.setLineDash(lineDashArray(dr));
        ctx.font = `600 ${textPx(10)}px ${fontFamily}`;
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        for (const ratio of FIBONACCI_LEVELS) {
          const price = dr.y2 + (dr.y1 - dr.y2) * ratio;
          const y = zoomedPriceScale(price);
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();
          ctx.fillStyle = lineColor;
          ctx.fillText(`${(ratio * 100).toFixed(1)}% · ${canvasPrice(price)}`, Math.max(x1, x2) - 4, y - 3);
        }
        ctx.restore();
      }

      // "elliottImpulse"/"elliottCorrection": x1/x2 (already drawn above as the diagonal) is
      // just the first of several segments — draws the rest of the polyline through
      // extraPoints, then labels every vertex (0-1-2-3-4-5 or 0-A-B-C).
      if ((dr.lineType === "elliottImpulse" || dr.lineType === "elliottCorrection") && dr.extraPoints?.length) {
        const restScreen = dr.extraPoints.map((p) => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) }));
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        for (const p of restScreen) ctx.lineTo(p.x, p.y);
        ctx.stroke();

        const vertexLabels = dr.lineType === "elliottImpulse" ? ELLIOTT_IMPULSE_VERTEX_LABELS : ELLIOTT_CORRECTION_VERTEX_LABELS;
        const allScreen = [{ x: x1, y: y1 }, { x: x2, y: y2 }, ...restScreen];
        ctx.save();
        ctx.setLineDash([]);
        ctx.font = `700 ${textPx(10)}px ${fontFamily}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillStyle = lineColor;
        allScreen.forEach((p, i) => ctx.fillText(vertexLabels[i] ?? "", p.x, p.y - 6));
        ctx.restore();
      }

      // "fibonacciExtension": x1/x2 (the A-B leg, already drawn above) is followed by a B-C
      // segment to its 3rd point, then extension levels projected from C by each ratio's share
      // of the A-B leg's own price span — the conventional "trend-based" extension formula.
      if (dr.lineType === "fibonacciExtension" && dr.extraPoints?.length) {
        const pointC = dr.extraPoints[0];
        const cx = zoomedXScale(indexForDate(pointC.x) + 0.5);
        const cy = zoomedPriceScale(pointC.y);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(cx, cy);
        ctx.stroke();

        ctx.save();
        ctx.setLineDash(lineDashArray(dr));
        ctx.font = `600 ${textPx(10)}px ${fontFamily}`;
        ctx.textAlign = "right";
        ctx.textBaseline = "bottom";
        const legDelta = dr.y2 - dr.y1;
        const levelX1 = Math.min(x2, cx);
        const levelX2 = Math.max(x2, cx);
        for (const ratio of FIBONACCI_EXTENSION_LEVELS) {
          const price = pointC.y + legDelta * ratio;
          const y = zoomedPriceScale(price);
          ctx.beginPath();
          ctx.moveTo(levelX1, y);
          ctx.lineTo(levelX2, y);
          ctx.stroke();
          ctx.fillStyle = lineColor;
          ctx.fillText(`${(ratio * 100).toFixed(1)}% · ${canvasPrice(price)}`, levelX2 - 4, y - 3);
        }
        ctx.restore();
      }

      // "horizontal"/"ray" ignore textHorizontalAlign/textAlignWithLine — they're always
      // perfectly flat and span to the plot's own right edge, so anchoring "with the line" or at
      // its "left"/"right" wouldn't mean anything different from what this already does.
      if (dr.lineType === "horizontal" || dr.lineType === "ray") {
        if (dr.text) {
          ctx.save();
          ctx.font = `${dr.textBold === false ? 400 : 600} ${textPx(dr.textSize ?? 11)}px ${fontFamily}`;
          ctx.textAlign = "right";
          ctx.textBaseline = "bottom";
          ctx.fillStyle = dr.color ?? lineColor;
          ctx.fillText(dr.text, dims.boundedWidth - 4, Math.min(y1, y2) - 6);
          ctx.restore();
        }
      } else {
        // Canal : le texte se place par rapport au bon bord (« Bas » sous la ligne la plus basse, « Haut » au-dessus de
        // la plus haute), quelle que soit la ligne tracée en premier.
        let secondLine: [number, number, number, number] | undefined;
        if (dr.lineType === "channel") {
          const offsetPx = zoomedPriceScale(dr.y1 + (dr.channelOffset ?? 0)) - zoomedPriceScale(dr.y1);
          secondLine = [x1, y1 + offsetPx, x2, y2 + offsetPx];
        } else if (dr.lineType === "disjointChannel" && dr.extraPoints?.length === 2) {
          const [p3, p4] = dr.extraPoints;
          secondLine = [zoomedXScale(indexForDate(p4.x) + 0.5), zoomedPriceScale(p4.y), zoomedXScale(indexForDate(p3.x) + 0.5), zoomedPriceScale(p3.y)];
        }
        drawDrawingText(ctx, dr, x1, y1, x2, y2, lineColor, fontFamily, secondLine);
      }
    }

    // "rectangle": x1/y1 and x2/y2 as opposite corners — stroked, plus a faint fill of its own
    // color so it reads as a filled region instead of just an outline.
    for (const dr of visibleDrawings) {
      if (dr.lineType !== "rectangle") continue;
      const lineColor = dr.color ?? colorAccent;
      const [rx1, rx2] = rectangleXs(zoomedXScale(indexForDate(dr.x1) + 0.5), zoomedXScale(indexForDate(dr.x2) + 0.5), dr.extend, dims.boundedWidth);
      const ry1 = zoomedPriceScale(dr.y1);
      const ry2 = zoomedPriceScale(dr.y2);
      const rectX = Math.min(rx1, rx2);
      const rectY = Math.min(ry1, ry2);
      const rectW = Math.abs(rx2 - rx1);
      const rectH = Math.abs(ry2 - ry1);
      ctx.save();
      ctx.globalAlpha = FILL_ALPHA;
      ctx.fillStyle = dr.fillColor ?? lineColor;
      ctx.fillRect(rectX, rectY, rectW, rectH);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = (dr.strokeWidth ?? 1.5) + (hoveredDrawingId === dr.id ? 1 : 0);
      ctx.setLineDash(lineDashArray(dr));
      ctx.strokeRect(rectX, rectY, rectW, rectH);
      ctx.restore();
      // Bord haut et bord bas : « Haut » au-dessus du rectangle, « Bas » dessous, quel que soit le coin tracé en premier.
      drawDrawingText(ctx, dr, rectX, rectY, rectX + rectW, rectY, lineColor, fontFamily, [rectX, rectY + rectH, rectX + rectW, rectY + rectH]);
    }

    // "zones": x1/y1 and x2/y2 as opposite corners, same as "rectangle", but instead of one
    // filled box they split the whole price pane into three horizontal bands — above the higher
    // boundary (positive), the box itself (neutral), below the lower boundary (negative). The
    // positive/negative bands always extend to the pane's own top/bottom edge (0/priceHeight),
    // not to the drawing's own data range, since they represent "everything above/below", not a
    // bounded region. Only the two horizontal boundaries always draw; the box's left/right sides
    // are opt-in (showZoneSides) since the bands read as open regions without them.
    for (const dr of visibleDrawings) {
      if (dr.lineType !== "zones") continue;
      const lineColor = dr.color ?? colorAccent;
      // Pale green and pale red by default rather than the theme's own up/down, for the same
      // reason a risk/reward box uses them: on a monochrome palette those are two greys, and a
      // tool whose whole output is "above this is good, below it is bad" then says nothing.
      const posColor = dr.positiveColor ?? PALE_GREEN;
      const negColor = dr.negativeColor ?? PALE_RED;
      const neutColor = dr.neutralColor ?? PALE_NEUTRAL;
      const rx1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
      const ry1 = zoomedPriceScale(dr.y1);
      const rx2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
      const ry2 = zoomedPriceScale(dr.y2);
      const rectX = Math.min(rx1, rx2);
      const rectW = Math.abs(rx2 - rx1);
      const topY = Math.min(ry1, ry2);
      const bottomY = Math.max(ry1, ry2);
      ctx.save();
      ctx.globalAlpha = FILL_ALPHA;
      ctx.fillStyle = posColor;
      ctx.fillRect(rectX, 0, rectW, topY);
      ctx.fillStyle = neutColor;
      ctx.fillRect(rectX, topY, rectW, bottomY - topY);
      ctx.fillStyle = negColor;
      ctx.fillRect(rectX, bottomY, rectW, priceHeight - bottomY);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = (dr.strokeWidth ?? 1.5) + (hoveredDrawingId === dr.id ? 1 : 0);
      ctx.setLineDash(lineDashArray(dr));
      ctx.beginPath();
      ctx.moveTo(rectX, topY);
      ctx.lineTo(rectX + rectW, topY);
      ctx.moveTo(rectX, bottomY);
      ctx.lineTo(rectX + rectW, bottomY);
      ctx.stroke();
      if (dr.showZoneSides) {
        ctx.beginPath();
        ctx.moveTo(rectX, topY);
        ctx.lineTo(rectX, bottomY);
        ctx.moveTo(rectX + rectW, topY);
        ctx.lineTo(rectX + rectW, bottomY);
        ctx.stroke();
      }
      ctx.restore();
      drawDrawingText(ctx, dr, rectX, topY, rectX + rectW, topY, lineColor, fontFamily, [rectX, bottomY, rectX + rectW, bottomY]);
    }

    // "elbowArrow": an open-ended polyline (x1/y1, x2/y2, then however many extraPoints were
    // clicked before Escape finalized it — see handleOverlayClick/the keydown effect), drawn as
    // a straight segment between each consecutive point, with a single arrowhead at the last one
    // pointing in that final segment's own direction.
    for (const dr of visibleDrawings) {
      if (dr.lineType !== "elbowArrow") continue;
      const lineColor = dr.color ?? colorAccent;
      const screenPoints = allPointsOf(dr).map((p) => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) }));
      if (screenPoints.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = (dr.strokeWidth ?? 1.5) + (hoveredDrawingId === dr.id ? 1 : 0);
      ctx.lineJoin = "round";
      ctx.setLineDash(lineDashArray(dr));
      ctx.beginPath();
      screenPoints.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
      const last = screenPoints[screenPoints.length - 1];
      const secondToLast = screenPoints[screenPoints.length - 2];
      drawArrowhead(ctx, secondToLast.x, secondToLast.y, last.x, last.y, lineColor);
      drawDrawingText(ctx, dr, screenPoints[0].x, screenPoints[0].y, last.x, last.y, lineColor, fontFamily);
    }

    // "brush": a freehand polyline through x1/y1, extraPoints (in order), then x2/y2 — no
    // per-point handles/hit-testing (see allPointsOf's callers), the whole stroke only moves or
    // deletes as one piece.
    for (const dr of visibleDrawings) {
      if (dr.lineType !== "brush") continue;
      const lineColor = dr.color ?? colorAccent;
      const screenPoints = allPointsOf(dr).map((p) => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) }));
      if (screenPoints.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = (dr.strokeWidth ?? 2.5) + (hoveredDrawingId === dr.id ? 1 : 0);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.setLineDash(lineDashArray(dr));
      ctx.beginPath();
      screenPoints.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
      // The label, anchored to the stroke's own two ends — the same `drawDrawingText` every other
      // tool's label already goes through. It was simply never called here, so the Texte tab
      // accepted a label for a brush stroke and then nothing appeared.
      const brushEnd = screenPoints[screenPoints.length - 1];
      drawDrawingText(ctx, dr, screenPoints[0].x, screenPoints[0].y, brushEnd.x, brushEnd.y, lineColor, fontFamily);
    }

    // Cercle, rectangle orientable, ellipse, triangle, arc, courbes, surligneur.
    drawShapeDrawings(ctx, params, style);

    // "forecast": a curved (not straight) arrow from x1/y1 to x2/y2 — a price-projection
    // annotation, not a support/resistance line — each end labeled with its own price/date, and
    // the end additionally with the price change and elapsed time from the start. Bows via a
    // quadratic curve through a control point offset perpendicular to the straight A-B segment,
    // by a fixed fraction of that segment's own length — the same bow ratio regardless of whether
    // B is above or below A, so a rise and a decline read as mirror images of the same arc (same
    // radius of curvature) rather than two different curve families.
    for (const dr of visibleDrawings) {
      if (dr.lineType !== "forecast") continue;
      const lineColor = dr.color ?? colorAccent;
      const ax = zoomedXScale(indexForDate(dr.x1) + 0.5);
      const ay = zoomedPriceScale(dr.y1);
      const bx = zoomedXScale(indexForDate(dr.x2) + 0.5);
      const by = zoomedPriceScale(dr.y2);

      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = (dr.strokeWidth ?? 1.5) + (hoveredDrawingId === dr.id ? 1 : 0);
      ctx.setLineDash(lineDashArray(dr));
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      const control = forecastControlPoint(ax, ay, bx, by);
      ctx.quadraticCurveTo(control.x, control.y, bx, by);
      const tangentFromX = control.x;
      const tangentFromY = control.y;
      ctx.stroke();
      ctx.restore();
      // Arrowhead direction follows the curve's own tangent at B (its last segment, whichever
      // shape drew it), not the straight A->B direction, so it visually continues the curve
      // instead of pointing slightly off from where it actually arrives.
      drawArrowhead(ctx, tangentFromX, tangentFromY, bx, by, lineColor);

      ctx.beginPath();
      ctx.arc(ax, ay, 3, 0, Math.PI * 2);
      ctx.fillStyle = lineColor;
      ctx.fill();

      const days = Math.round((dr.x2.getTime() - dr.x1.getTime()) / 86_400_000);
      const pctChange = dr.y1 !== 0 ? ((dr.y2 - dr.y1) / dr.y1) * 100 : 0;
      const sign = dr.y2 >= dr.y1 ? "+" : "";
      const fmtDate = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;

      // Labels follow the drawing's own text color (like every other drawing type's own text —
      // see drawDrawingText), not the line color — only the change line in the middle stays
      // sign-colored (green/red by up/down), since that's meaningful info rather than styling.
      const textColor = dr.textColor ?? lineColor;
      ctx.save();
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = textColor;
      ctx.font = `600 ${textPx(11)}px ${fontFamily}`;
      ctx.fillText(canvasPrice(dr.y1), ax + 6, ay - 4);
      ctx.font = `400 ${textPx(10)}px ${fontFamily}`;
      ctx.fillText(fmtDate(dr.x1), ax + 6, ay + 12);

      ctx.fillStyle = pctChange >= 0 ? colorUp : colorDown;
      ctx.font = `600 ${textPx(11)}px ${fontFamily}`;
      ctx.fillText(`${sign}${canvasPrice(dr.y2 - dr.y1)} (${sign}${pctChange.toFixed(2)}%) en ${days}j`, bx + 6, by - 12);
      ctx.fillStyle = textColor;
      ctx.font = `400 ${textPx(10)}px ${fontFamily}`;
      ctx.fillText(`${canvasPrice(dr.y2)} · ${fmtDate(dr.x2)}`, bx + 6, by + 4);
      ctx.restore();

      drawDrawingText(ctx, dr, ax, ay, bx, by, lineColor, fontFamily);
    }

    // "arrowUp"/"arrowDown": a single-point marker, drawn as a real arrow (a stroked shaft plus
    // an arrowhead at its tip — `drawArrowhead` on its own only ever draws the head, same as it's
    // used for "arrowLine"'s own end, see the trend-line loop above) just clear of its own point
    // (below it pointing up, above it pointing down) rather than centered on it, so it doesn't
    // sit on top of whatever candle it's marking. `shaftLength` is deliberately longer than
    // `headSize` so the two read as visually distinct parts (a thin line, then a wider
    // triangle) — equal lengths left the shaft entirely hidden under the head's own base,
    // reading as just a solid triangle with no arrow "line" to it at all.
    for (const dr of visibleDrawings) {
      if (dr.lineType !== "arrowUp" && dr.lineType !== "arrowDown") continue;
      const lineColor = dr.color ?? colorAccent;
      const ax = zoomedXScale(indexForDate(dr.x1) + 0.5);
      const ay = zoomedPriceScale(dr.y1);
      const { dir, near, far, headSize, strokeW } = arrowMarkerExtent(dr.strokeWidth, dr.lineType);
      const tailY = ay + dir * far;
      const headY = ay + dir * near;
      ctx.save();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = strokeW;
      ctx.setLineDash(lineDashArray(dr));
      ctx.beginPath();
      ctx.moveTo(ax, tailY);
      ctx.lineTo(ax, headY);
      ctx.stroke();
      ctx.restore();
      drawArrowhead(ctx, ax, tailY, ax, headY, lineColor, headSize);
      if (dr.text) {
        ctx.save();
        ctx.font = `${dr.textBold === false ? 400 : 600} ${textPx(dr.textSize ?? 11)}px ${fontFamily}`;
        ctx.textAlign = "center";
        ctx.textBaseline = dr.lineType === "arrowUp" ? "top" : "bottom";
        ctx.fillStyle = dr.color ?? lineColor;
        ctx.fillText(dr.text, ax, tailY + dir * 4);
        ctx.restore();
      }
    }

    drawPitchforkDrawings(ctx, params, style);
    drawRangeForecastDrawings(ctx, params, style);
    drawLongShortPositionDrawings(ctx, params, style);
    drawTextAndCommentDrawings(ctx, params, style);
    drawNoteDrawings(ctx, params, style);
    drawMarkerDrawings(ctx, params, style);
    drawCalloutDrawings(ctx, params, style);
    drawEmojiDrawings(ctx, params);
    drawSignpostDrawings(ctx, params, style);
    drawPriceLabelDrawings(ctx, params, style);
    drawTableDrawings(ctx, params, style);
    drawHeadShouldersDrawings(ctx, params, style);
    drawCupHandleDrawings(ctx, params, style);
    drawDoubleTripleBottomDrawings(ctx, params, style);
    // Objectif théorique des figures chartistes qui le demandent, par-dessus la figure.
    drawPatternTargets(ctx, params, style);
    // Cloche contre l'axe des prix au-dessus de chaque ligne qui porte une alerte.
    drawAlertMarkers(ctx, params, style);

    // L'outil Mesurer (armé depuis la barre ou au raccourci Maj + clic) montre son résultat en direct,
    // rectangle et encart chiffré compris, au lieu d'un simple trait jusqu'au pointeur.
    if (activeTool === "measure" && pendingPoint && previewPoint) {
      drawMeasurement(pendingPoint, previewPoint);
    } else if (activeTool && pendingPoint && previewPoint) {
      ctx.save();
      ctx.strokeStyle = colorAccent;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);

      if (activeTool === "rangeAsk") {
        // Zone en cours de pose : dessinée hors du panneau des prix, sur toute la hauteur (voir drawRangeAskPreview).
      } else if (activeTool === "channel" && pendingSecondPoint) {
        // Line 1 is fixed now (points 1 and 2 already placed) — the live cursor (previewPoint)
        // instead previews line 2's offset, the tool's 3rd/final click.
        const x1 = zoomedXScale(indexForDate(pendingPoint.x) + 0.5);
        const y1 = zoomedPriceScale(pendingPoint.y);
        const x2 = zoomedXScale(indexForDate(pendingSecondPoint.x) + 0.5);
        const y2 = zoomedPriceScale(pendingSecondPoint.y);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        const x1i = indexForDate(pendingPoint.x);
        const x2i = indexForDate(pendingSecondPoint.x);
        const onLineY =
          x2i === x1i
            ? pendingPoint.y
            : pendingPoint.y + (pendingSecondPoint.y - pendingPoint.y) * ((indexForDate(previewPoint.x) - x1i) / (x2i - x1i));
        const offsetPx = zoomedPriceScale(pendingPoint.y + (previewPoint.y - onLineY)) - zoomedPriceScale(pendingPoint.y);
        ctx.beginPath();
        ctx.moveTo(x1, y1 + offsetPx);
        ctx.lineTo(x2, y2 + offsetPx);
        ctx.stroke();
        ctx.save();
        ctx.setLineDash([2, 5]);
        ctx.beginPath();
        ctx.moveTo(x1, y1 + offsetPx / 2);
        ctx.lineTo(x2, y2 + offsetPx / 2);
        ctx.stroke();
        ctx.restore();
      } else if (activeTool === "disjointChannel" && pendingSecondPoint) {
        // Same 3rd-click offset preview as "channel" above, but line 2 is the point-2-centered
        // mirror of line 1 (opposite slope) rather than a parallel copy — matches the commit
        // branch's channelOffsetFromClick + mirror math in handleOverlayClick.
        const x1 = zoomedXScale(indexForDate(pendingPoint.x) + 0.5);
        const y1 = zoomedPriceScale(pendingPoint.y);
        const x2 = zoomedXScale(indexForDate(pendingSecondPoint.x) + 0.5);
        const y2 = zoomedPriceScale(pendingSecondPoint.y);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        const offset = channelOffsetFromClick(pendingPoint, pendingSecondPoint, previewPoint, indexForDate);
        const p3 = { x: pendingSecondPoint.x, y: pendingSecondPoint.y + offset };
        const p4 = { x: pendingPoint.x, y: 2 * pendingSecondPoint.y - pendingPoint.y + offset };
        ctx.beginPath();
        ctx.moveTo(zoomedXScale(indexForDate(p3.x) + 0.5), zoomedPriceScale(p3.y));
        ctx.lineTo(zoomedXScale(indexForDate(p4.x) + 0.5), zoomedPriceScale(p4.y));
        ctx.stroke();
      } else if (activeTool === "rectangle" || activeTool === "zones" || activeTool === "zoomIn" || activeTool === "table") {
        // "zoomIn" never commits a `drawings` entry (its 2nd click zooms instead — see
        // useDrawingInteractions' own handling) but previews identically to rectangle/zones while
        // placing its own two corners, so it's just folded into this same branch.
        const x1 = zoomedXScale(indexForDate(pendingPoint.x) + 0.5);
        const y1 = zoomedPriceScale(pendingPoint.y);
        const x2 = zoomedXScale(indexForDate(previewPoint.x) + 0.5);
        const y2 = zoomedPriceScale(previewPoint.y);
        ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
      } else if (activeTool === "rangeForecast") {
        // Previews exactly what the 2nd ("direction") click would commit — the same Max/Min
        // bracket rangeForecastMaxMin derives, fanning out from the fixed start point.
        const sx = zoomedXScale(indexForDate(pendingPoint.x) + 0.5);
        const sy = zoomedPriceScale(pendingPoint.y);
        const { max, min } = rangeForecastMaxMin(previewPoint);
        const maxX = zoomedXScale(indexForDate(max.x) + 0.5);
        const maxY = zoomedPriceScale(max.y);
        const minX = zoomedXScale(indexForDate(min.x) + 0.5);
        const minY = zoomedPriceScale(min.y);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(maxX, maxY);
        ctx.moveTo(sx, sy);
        ctx.lineTo(minX, minY);
        ctx.moveTo(sx, sy);
        ctx.lineTo((maxX + minX) / 2, (maxY + minY) / 2);
        ctx.stroke();
      } else if (activeTool === "headShoulders") {
        // Same "polyline through whatever's placed so far, plus a live segment to the cursor"
        // preview the generic multi-point tools below get, plus (once point 5 exists —
        // pendingExtraPoints[2]) a live preview of the neckline itself, extended to the plot's own
        // right edge same as the committed render's own "unbroken" state (point 7 doesn't exist
        // yet to have confirmed a breakout) — matches the "quand j'arrive au point 5, une droite
        // apparaît" request driving this whole tool's own design.
        const placed = [pendingPoint, pendingSecondPoint, ...pendingExtraPoints].filter((p): p is DataPoint => p !== null);
        ctx.beginPath();
        placed.forEach((p, i) => {
          const x = zoomedXScale(indexForDate(p.x) + 0.5);
          const y = zoomedPriceScale(p.y);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.lineTo(zoomedXScale(indexForDate(previewPoint.x) + 0.5), zoomedPriceScale(previewPoint.y));
        ctx.stroke();

        if (pendingExtraPoints.length >= 3) {
          const p1x = zoomedXScale(indexForDate(pendingPoint.x) + 0.5);
          const p1y = zoomedPriceScale(pendingPoint.y);
          const point5 = pendingExtraPoints[2];
          const p5x = zoomedXScale(indexForDate(point5.x) + 0.5);
          const p5y = zoomedPriceScale(point5.y);
          const extended = extendSegmentToEdges(p1x, p1y, p5x, p5y, 0, dims.boundedWidth, "right");
          ctx.save();
          ctx.setLineDash([1.5, 3]);
          ctx.beginPath();
          ctx.moveTo(p1x, p1y);
          ctx.lineTo(extended.x2, extended.y2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (activeTool === "elbowArrow") {
        // Open-ended — same "polyline through whatever's placed so far, plus a live segment to
        // the cursor" preview as the fixed-count multi-point tools below, just without a point
        // count to stop at (Escape is what ends it, see the keydown effect).
        const placed = [pendingPoint, ...pendingExtraPoints];
        ctx.beginPath();
        placed.forEach((p, i) => {
          const x = zoomedXScale(indexForDate(p.x) + 0.5);
          const y = zoomedPriceScale(p.y);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.lineTo(zoomedXScale(indexForDate(previewPoint.x) + 0.5), zoomedPriceScale(previewPoint.y));
        ctx.stroke();
      } else if (
        SHAPE_LINE_TYPES.has(activeTool) &&
        drawShapePreview(ctx, params, style, [pendingPoint, pendingSecondPoint, ...pendingExtraPoints].filter((p): p is DataPoint => p !== null), previewPoint)
      ) {
        // La forme elle-même suit le pointeur (voir drawShapePreview).
      } else if (MULTI_POINT_TOOLS[activeTool]) {
        // fibonacciExtension/elliottCorrection/elliottImpulse: preview the polyline through
        // whatever points have been placed so far, plus one more segment out to the live cursor
        // for whichever point comes next.
        const placed = [pendingPoint, pendingSecondPoint, ...pendingExtraPoints].filter((p): p is DataPoint => p !== null);
        ctx.beginPath();
        placed.forEach((p, i) => {
          const x = zoomedXScale(indexForDate(p.x) + 0.5);
          const y = zoomedPriceScale(p.y);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.lineTo(zoomedXScale(indexForDate(previewPoint.x) + 0.5), zoomedPriceScale(previewPoint.y));
        ctx.stroke();
      } else if (activeTool === "forecast") {
        // Same bow formula as the committed render (see the "forecast" loop below), so the
        // preview doesn't visually snap to a different curve the instant the 2nd click commits it.
        const x1 = zoomedXScale(indexForDate(pendingPoint.x) + 0.5);
        const y1 = zoomedPriceScale(pendingPoint.y);
        const x2 = zoomedXScale(indexForDate(previewPoint.x) + 0.5);
        const y2 = zoomedPriceScale(previewPoint.y);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        const previewControl = forecastControlPoint(x1, y1, x2, y2);
        ctx.quadraticCurveTo(previewControl.x, previewControl.y, x2, y2);
        ctx.stroke();
      } else {
        const x1 = zoomedXScale(indexForDate(pendingPoint.x) + 0.5);
        const y1 = zoomedPriceScale(pendingPoint.y);
        const x2 = zoomedXScale(indexForDate(previewPoint.x) + 0.5);
        const y2 = zoomedPriceScale(previewPoint.y);
        let drawX1 = x1,
          drawY1 = y1,
          drawX2 = x2,
          drawY2 = y2;
        if (activeTool === "extended") {
          const extended = extendSegmentToEdges(x1, y1, x2, y2, 0, dims.boundedWidth);
          drawX1 = extended.x1;
          drawY1 = extended.y1;
          drawX2 = extended.x2;
          drawY2 = extended.y2;
        }
        ctx.beginPath();
        ctx.moveTo(drawX1, drawY1);
        ctx.lineTo(drawX2, drawY2);
        ctx.stroke();
      }
      ctx.restore();
      // Tags des points d'une figure chartiste, au fil des clics (le point du pointeur compris).
      if (activeTool === "headShoulders" || activeTool === "doubleBottom" || activeTool === "tripleBottom") {
        const placed = [pendingPoint, pendingSecondPoint, ...pendingExtraPoints, previewPoint].filter((p): p is DataPoint => p !== null);
        const toScreen = (p: DataPoint) => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) });
        drawPendingPatternLabels(ctx, activeTool, placed, toScreen, params.pendingToolStyle, params.pendingToolStyle?.color ?? colorAccent, colorBg, fontFamily);
      }
    }

    // Brush's own in-progress stroke — driven by brushPreview state (mirrored from
    // brushPointsRef on every sampled point, see handlePointerMove) rather than
    // pendingPoint/previewPoint, since it's a drag gesture, not a click sequence.
    if (brushPreview && brushPreview.length >= 2 && activeTool === "highlighter") {
      drawHighlighterPreview(ctx, params, style, brushPreview);
    } else if (brushPreview && brushPreview.length >= 2) {
      ctx.save();
      ctx.strokeStyle = colorAccent;
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      brushPreview.forEach((p, i) => {
        const x = zoomedXScale(indexForDate(p.x) + 0.5);
        const y = zoomedPriceScale(p.y);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Measure's own last completed measurement — a translucent box between the two points (green
    // if the price went up from p1 to p2, red if down, same up/down convention as candles) plus a
    // small stats panel: % change, price delta ("points"), bar count and calendar-day count
    // between them.
    if (measurePoints) drawMeasurement(measurePoints.p1, measurePoints.p2);

    function drawMeasurement(p1: DataPoint, p2: DataPoint) {
      const mx1 = zoomedXScale(indexForDate(p1.x) + 0.5);
      const my1 = zoomedPriceScale(p1.y);
      const mx2 = zoomedXScale(indexForDate(p2.x) + 0.5);
      const my2 = zoomedPriceScale(p2.y);
      const up = p2.y >= p1.y;
      const boxColor = up ? colorUp : colorDown;

      ctx.save();
      ctx.globalAlpha = 0.15;
      ctx.fillStyle = boxColor;
      ctx.fillRect(Math.min(mx1, mx2), Math.min(my1, my2), Math.abs(mx2 - mx1), Math.abs(my2 - my1));
      ctx.globalAlpha = 1;
      ctx.strokeStyle = boxColor;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(mx1, my1);
      ctx.lineTo(mx2, my2);
      ctx.stroke();

      // Un nombre entier de barres : indexForDate rend un index fractionnaire pour un point posé au-delà des
      // données (voir sa doc), d'où l'arrondi — l'encart écrivait « 50.000 barres ».
      const bars = Math.round(Math.abs(indexForDate(p2.x) - indexForDate(p1.x)));
      const durationMs = Math.abs(p2.x.getTime() - p1.x.getTime());
      const days = Math.round(durationMs / 86_400_000);
      const priceDelta = p2.y - p1.y;
      const pct = p1.y !== 0 ? (priceDelta / p1.y) * 100 : 0;
      // Format du kit : pas de zéros inutiles, k / M / B au-delà de 10 000, « + » devant une hausse, « − » devant une
      // baisse. Le pourcentage garde deux décimales au plus (0,004 % s'écrit « 0% »).
      const signed = (text: string, value: number) => (value > 0 && text !== "0" ? `+${text}` : text);
      const pctText = formatCompactNumber(pct, (v) => String(Number(v.toFixed(2))));
      const priceText = formatCompactNumber(priceDelta, formatPlainNumber);
      const integer = (v: number) => formatCompactNumber(v, (x) => String(x));
      const lines = [
        `${signed(pctText, pct)}%`,
        `${integer(bars)} barre${bars > 1 ? "s" : ""}`,
        // Sous une journée (unités intrajournalières), la durée en heures et minutes plutôt que « 0 jour ».
        durationMs < 86_400_000 ? formatShortDuration(durationMs) : `${integer(days)} jour${days > 1 ? "s" : ""}`,
        `${signed(priceText, priceDelta)} point${Math.abs(priceDelta) >= 2 ? "s" : ""}`,
      ];
      ctx.setLineDash([]);
      ctx.font = `600 ${textPx(11)}px ${fontFamily}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      const padding = 6;
      const lineHeight = 14;
      const boxWidth = Math.max(...lines.map((l) => ctx.measureText(l).width)) + padding * 2;
      const boxHeight = lines.length * lineHeight + padding * 2;
      const labelX = Math.max(mx1, mx2) + 8;
      const labelY = Math.min(my1, my2);
      ctx.fillStyle = colorBg;
      ctx.fillRect(labelX, labelY, boxWidth, boxHeight);
      ctx.strokeStyle = boxColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(labelX, labelY, boxWidth, boxHeight);
      ctx.fillStyle = boxColor;
      lines.forEach((line, i) => ctx.fillText(line, labelX + padding, labelY + padding + i * lineHeight));
      ctx.restore();
    }

    // Live last-close reference line — drawn last (on top of candles/indicators/TPO) so it's
    // never obscured. Its own Y-axis price badge and the countdown-to-next-candle badge below it
    // are plain DOM (not canvas), see the JSX further down — this is only the dashed line itself.
    // Réglage « Ligne du dernier prix » (Échelles et lignes) : absent, en direct seulement, comme avant ; vrai, aussi
    // hors direct (jamais pendant un replay, où elle trahirait le futur) ; faux, jamais. Tirets et couleur réglables.
    const lastLine = style.lastPriceLine;
    if ((lastLine?.visible ?? livePrice) && !params.replayActive && data.length > 0) {
      // Bougies futures : la ligne reste sur le dernier cours réel, pas sur la fin de la projection.
      const realLength = params.projection ? Math.min(data.length, params.projection.realLength) : data.length;
      const lastClose = params.projection ? params.projection.realLastClose : data[data.length - 1].close;
      const prevCandle = realLength > 1 ? data[realLength - 2] : null;
      const up = prevCandle ? lastClose >= prevCandle.close : true;
      const y = snapPixel(zoomedPriceScale(lastClose));
      ctx.save();
      // Hausse / baisse réglées à part ; à défaut l'ancienne couleur unique, sinon celle de la bougie.
      ctx.strokeStyle = (up ? lastLine?.upColor : lastLine?.downColor) ?? lastLine?.color ?? (up ? colorUp : colorDown);
      ctx.lineWidth = 1;
      ctx.setLineDash(lastLine?.dash ?? [3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(dims.boundedWidth, y);
      ctx.stroke();
      ctx.restore();
    }

    // Symbol-comparison overlays (see onAddSymbolOverlay/compareMode) — drawn through their own
    // overlayProjections (already rebased onto the main series' own price space, see that memo's
    // own doc comment), same clip as everything else in this section since it's conceptually
    // "another series over price", same as SMA/EMA above. `overlayDisplayMode` picks the shape: a
    // plain line through each point's rebased close (the default, and the only option when
    // `overlayData` doesn't carry open/high/low), OHLC bars ("bar"), candle bodies
    // ("candle"/"heikinAshi"), or
    // bricks ("renko"/"lineBreak") — every non-line shape hollow (stroke-only, never filled) in
    // the overlay's own color rather than the theme's up/down hues, so it reads as "a comparison
    // instrument" instead of a second primary series competing with `data`'s own filled candles,
    // and so multiple overlays in the same mode still stay visually distinct from each other by
    // outline color alone.
    const windowStart = Math.max(0, visibleRange.start - 2);
    const windowEnd = Math.min(data.length, visibleRange.end + 2);
    for (const { drawing: dr, points, haPoints, bricks } of overlayProjections) {
      if (dr.hidden) continue;
      const visiblePoints = points.filter((p) => p.i >= windowStart && p.i <= windowEnd);
      if (visiblePoints.length < 2) continue;
      const color = dr.color ?? defaultIndicatorColor(symbolOverlays.indexOf(dr));
      // Bars, candles and bricks of a compared symbol: rising ones in the up colour, falling ones in
      // the down colour (its own, else the main series' — see overlayUpColor), like the main series
      // — one single outline colour used to make every bar look the same whatever its direction.
      // Bodies are filled but translucent, outline and wick opaque, so the compared symbol still
      // reads as a second series laid over the main one's solid candles.
      const upCol = dr.overlayUpColor ?? upColorOverride ?? colorUp;
      const downCol = dr.overlayDownColor ?? downColorOverride ?? colorDown;
      const barLineWidth = 1 + (hoveredDrawingId === dr.id ? 1 : 0);
      const candleAt = (cx: number, open: number, close: number, high: number, low: number) => {
        const c = close >= open ? upCol : downCol;
        const bodyTop = zoomedPriceScale(Math.max(open, close));
        const bodyH = Math.max(1, zoomedPriceScale(Math.min(open, close)) - bodyTop);
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(cx, zoomedPriceScale(high));
        ctx.lineTo(cx, zoomedPriceScale(low));
        ctx.stroke();
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = c;
        ctx.fillRect(cx - candleWidth / 2, bodyTop, candleWidth, bodyH);
        ctx.globalAlpha = 1;
        ctx.strokeRect(cx - candleWidth / 2, bodyTop, candleWidth, bodyH);
      };

      if (dr.overlayDisplayMode === "heikinAshi" && haPoints) {
        ctx.save();
        ctx.lineWidth = barLineWidth;
        for (const p of haPoints) {
          if (p.i < windowStart || p.i > windowEnd) continue;
          candleAt(zoomedXScale(p.i + 0.5), p.open, p.price, p.high, p.low);
        }
        ctx.restore();
      } else if ((dr.overlayDisplayMode === "renko" || dr.overlayDisplayMode === "lineBreak") && bricks) {
        // Same geometry as the main series' own renko/lineBreak rendering (see drawPriceCandles)
        // — bricks positioned on the existing index-based X scale, one slot's worth of overlap
        // trimmed off whichever brick shares a boundary with the previous one — in the up / down
        // colours, translucent like the candles above.
        ctx.save();
        ctx.lineWidth = barLineWidth;
        for (let bi = 0; bi < bricks.length; bi++) {
          const brick = bricks[bi];
          if (brick.endIndex < windowStart || brick.startIndex > windowEnd) continue;
          const prevBrick = bi > 0 ? bricks[bi - 1] : null;
          const sharesBoundaryWithPrev = prevBrick !== null && brick.startIndex === prevBrick.endIndex && brick.startIndex !== brick.endIndex;
          const renderStartIndex = sharesBoundaryWithPrev ? brick.startIndex + 1 : brick.startIndex;
          const x1 = zoomedXScale(renderStartIndex);
          const x2 = zoomedXScale(brick.endIndex + 1);
          const top = zoomedPriceScale(Math.max(brick.open, brick.close));
          const bottom = zoomedPriceScale(Math.min(brick.open, brick.close));
          const inset = Math.min(1.5, (x2 - x1) / 4);
          const c = brick.close >= brick.open ? upCol : downCol;
          ctx.strokeStyle = c;
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = c;
          ctx.fillRect(x1 + inset, top, Math.max(1, x2 - x1 - inset * 2), Math.max(1, bottom - top));
          ctx.globalAlpha = 1;
          ctx.strokeRect(x1 + inset, top, Math.max(1, x2 - x1 - inset * 2), Math.max(1, bottom - top));
        }
        ctx.restore();
      } else if (dr.overlayDisplayMode === "bar" && visiblePoints.every((p) => p.open !== undefined && p.high !== undefined && p.low !== undefined)) {
        // OHLC bars, same notation as the main series' own "bar" mode, in the up / down colours.
        ctx.save();
        ctx.lineWidth = barLineWidth + 0.5;
        const tick = Math.max(1, candleWidth / 2);
        for (const p of visiblePoints) {
          const cx = zoomedXScale(p.i + 0.5);
          ctx.strokeStyle = p.price >= p.open! ? upCol : downCol;
          ctx.beginPath();
          ctx.moveTo(cx, zoomedPriceScale(p.high!));
          ctx.lineTo(cx, zoomedPriceScale(p.low!));
          const openY = zoomedPriceScale(p.open!);
          ctx.moveTo(cx - tick, openY);
          ctx.lineTo(cx, openY);
          const closeY = zoomedPriceScale(p.price);
          ctx.moveTo(cx, closeY);
          ctx.lineTo(cx + tick, closeY);
          ctx.stroke();
        }
        ctx.restore();
      } else if (dr.overlayDisplayMode === "candle" && visiblePoints.every((p) => p.open !== undefined && p.high !== undefined && p.low !== undefined)) {
        ctx.save();
        ctx.lineWidth = barLineWidth;
        for (const p of visiblePoints) candleAt(zoomedXScale(p.i + 0.5), p.open!, p.price, p.high!, p.low!);
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = (dr.strokeWidth ?? 1.5) + (hoveredDrawingId === dr.id ? 1 : 0);
        ctx.setLineDash(lineDashArray(dr));
        ctx.beginPath();
        visiblePoints.forEach((p, k) => {
          const x = zoomedXScale(p.i + 0.5);
          const y = zoomedPriceScale(p.price);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.restore();
      }
    }

    drawTimeframeLabels(ctx, params, style);

    ctx.restore(); // end price-section clip
}

/**
 * Étiquette d'unité de temps de chaque dessin du panneau des prix : petit cartouche de la couleur du
 * dessin, au bout gauche (point le plus à gauche ; bord gauche pour une horizontale, haut du panneau
 * pour une verticale). Un seul passage pour tous les types de dessin, quel que soit leur propre tracé.
 */
function drawTimeframeLabels(
  ctx: CanvasRenderingContext2D,
  params: RenderCandlestickChartParams,
  style: ChartCanvasStyle,
) {
  const boxes = timeframeLabelBoxes(ctx, params, style.fontFamily);
  if (boxes.length === 0) return;
  ctx.save();
  ctx.setLineDash([]);
  ctx.font = `600 ${textPx(10)}px ${style.fontFamily}`;
  ctx.textBaseline = "middle";
  // Tag aux bords arrondis, même arrondi que les tags « Épaule gauche » / « Tête » (drawPillLabel : rayon = moitié
  // de la hauteur), avec la marge horizontale qui garde le texte hors des arrondis.
  for (const { dr, text, x: bx, y: by, w, h } of boxes) {
    ctx.fillStyle = dr.color ?? style.colorAccent;
    // Couleur normalisée par le canevas (#rrggbb ou rgba(…)), posée à 85 % sur le fond du graphique : assombrie ou
    // éclaircie si elle s'y confond (dessin blanc sur graphique clair), texte noir ou blanc choisi sur le fond réellement
    // peint (voir `pillPalette` ; fond transparent : sur la couleur de l'étiquette seule).
    const palette = pillPalette(String(ctx.fillStyle), style.colorBg, undefined, 0.85);
    ctx.globalAlpha = palette.alpha;
    ctx.fillStyle = palette.fill;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, h, h / 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = palette.text;
    ctx.fillText(text, bx + TIMEFRAME_LABEL_PADDING_X, by + h / 2 + 0.5);
  }
  ctx.restore();
}

/** A channel's median line: dashed, slightly fainter than its two boundaries, same colour and width. */
function strokeMedian(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number): void {
  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.globalAlpha *= 0.8;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.restore();
}

/** Durée de moins d'un jour, pour l'encart de la mesure : « 45 min », « 3 h », « 3 h 20 min ». */
function formatShortDuration(ms: number): string {
  const totalMinutes = Math.round(ms / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}
