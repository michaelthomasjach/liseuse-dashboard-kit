import type { ScaleLinear } from "d3";
import { rectangleXs } from "./drawingFills";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import type { Candle } from "./interfaces/Candle.interface";
import { FIBONACCI_LEVELS, FIBONACCI_EXTENSION_LEVELS } from "./drawingCatalog";
import { allPointsOf, arrowMarkerExtent, distanceToSegment, effectiveExtendOf, extendSegmentToEdges, forecastCurvePoints, isOffsetPriceLabel, priceLabelText } from "./drawingGeometry";
import { calloutBox, calloutLabelBox } from "./drawingRender";
import { EMOJI_DEFAULT_SIZE } from "./constants";
import { pitchforkLines } from "./pitchforkGeometry";
import { SHAPE_LINE_TYPES, distanceToShape } from "./shapeGeometry";
import type { PitchforkVariant } from "./pitchforkGeometry";
import { textPx } from "./render/canvasTextScale";
import { drawingAxis, usesPaneFrame, type PaneFrame } from "./paneDrawings";

const PITCHFORK_LINE_TYPES = new Set(["pitchfork", "schiffPitchfork", "modifiedSchiffPitchfork", "insidePitchfork"]);

export interface HitTestContext {
  dims: { boundedWidth: number };
  plotBoundedHeight: number;
  priceHeight: number;
  zoomedXScale: ScaleLinear<number, number>;
  zoomedPriceScale: ScaleLinear<number, number>;
  indexForDate: (d: Date) => number;
  pixelYForDrawing: (dr: TrendLineDrawing) => number;
  overlayProjections: { drawing: TrendLineDrawing; mainReference: number; points: { i: number; price: number }[] }[];
  /** "signpost" only — its own vertical connector needs the actual candle at its own date to know
   *  where the *other* end (the close) lands, same lookup drawSignpost.ts does at render time. */
  data: Candle[];
  /** Cadre des panneaux (voir paneDrawings.ts). Donné, un dessin de panneau se teste dans son panneau seulement (son
   *  échelle, son haut), un dessin des prix dans la zone des prix seulement, et un dessin dont le panneau a disparu
   *  n'est jamais touché. Absent : tout se teste sur l'échelle des prix, comme avant. */
  paneFrame?: (axis: string) => PaneFrame | null;
}

/** Le point (mouseX, mouseY) dans le cadre du dessin : null quand il en est hors (autre panneau, panneau disparu). */
export function hitTestInFrame(
  dr: TrendLineDrawing,
  mouseY: number,
  ctx: HitTestContext,
  slack = 0,
): { mouseY: number; ctx: HitTestContext } | null {
  if (!ctx.paneFrame || dr.lineType === "vertical") return { mouseY, ctx };
  const axis = drawingAxis(dr);
  if (axis === "price") return mouseY <= ctx.priceHeight + slack ? { mouseY, ctx } : null;
  const frame = ctx.paneFrame(axis);
  if (!frame) return null;
  // Horizontale, demi-droite d'un panneau : déjà en coordonnées du tracé entier (pixelYForDrawing).
  if (!usesPaneFrame(dr)) return { mouseY, ctx };
  if (mouseY < frame.offset - slack || mouseY > frame.offset + frame.height + slack) return null;
  return { mouseY: mouseY - frame.offset, ctx: { ...ctx, zoomedPriceScale: frame.scale, priceHeight: frame.height, paneFrame: undefined } };
}

/** Pixel distance from (mouseX, mouseY) to a drawing, one dedicated per-lineType formula each
 *  matching exactly what its own render branch actually draws (see drawPriceDrawings.ts,
 *  drawPitchfork.ts, drawRangeForecast.ts) — pulled out of `useDrawingInteractions`'s own
 *  pointer-move handler purely to keep that file under its 1000-line budget; behavior unchanged,
 *  this is the same per-lineType if/else-if chain it always was. */
export function distanceToDrawing(dr: TrendLineDrawing, mouseX: number, mouseY: number, hitCtx: HitTestContext): number {
  // Dessin de panneau : testé dans son panneau, sur son échelle ; hors de son panneau, jamais touché.
  const framed = hitTestInFrame(dr, mouseY, hitCtx, 2);
  if (!framed) return Infinity;
  if (framed.ctx !== hitCtx) return distanceToDrawing(dr, mouseX, framed.mouseY, framed.ctx);
  const ctx = hitCtx;
  const { dims, plotBoundedHeight, priceHeight, zoomedXScale, zoomedPriceScale, indexForDate, pixelYForDrawing, overlayProjections, data } = ctx;
  // Axis-constrained lines render full-span (see the canvas draw effect) rather than between
  // their stored x1/x2 pixel positions, so hit-testing has to match that.
  if (dr.lineType === "horizontal") {
    const y = pixelYForDrawing(dr);
    return distanceToSegment(mouseX, mouseY, 0, y, dims.boundedWidth, y);
  }
  if (dr.lineType === "ray") {
    const x = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const y = pixelYForDrawing(dr);
    return distanceToSegment(mouseX, mouseY, x, y, dims.boundedWidth, y);
  }
  if (dr.lineType === "vertical") {
    const x = zoomedXScale(indexForDate(dr.x1) + 0.5);
    return distanceToSegment(mouseX, mouseY, x, 0, x, plotBoundedHeight);
  }
  if (dr.lineType === "channel") {
    const cx1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const cy1 = zoomedPriceScale(dr.y1);
    const cx2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const cy2 = zoomedPriceScale(dr.y2);
    const offsetPx = zoomedPriceScale(dr.y1 + (dr.channelOffset ?? 0)) - zoomedPriceScale(dr.y1);
    return Math.min(
      distanceToSegment(mouseX, mouseY, cx1, cy1, cx2, cy2),
      distanceToSegment(mouseX, mouseY, cx1, cy1 + offsetPx, cx2, cy2 + offsetPx)
    );
  }
  if (dr.lineType === "fibonacci") {
    const fx1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const fx2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
    return Math.min(
      // The diagonal x1/y1–x2/y2 line itself, same as a regular trend line...
      distanceToSegment(mouseX, mouseY, fx1, zoomedPriceScale(dr.y1), fx2, zoomedPriceScale(dr.y2)),
      // ...plus whichever retracement level line is closest.
      ...FIBONACCI_LEVELS.map((ratio) => {
        const y = zoomedPriceScale(dr.y2 + (dr.y1 - dr.y2) * ratio);
        return distanceToSegment(mouseX, mouseY, fx1, y, fx2, y);
      })
    );
  }
  if (
    dr.lineType === "elliottImpulse" ||
    dr.lineType === "elliottCorrection" ||
    dr.lineType === "brush" ||
    dr.lineType === "elbowArrow" ||
    dr.lineType === "headShoulders" ||
    dr.lineType === "cupHandle" ||
    dr.lineType === "doubleBottom" ||
    dr.lineType === "tripleBottom"
  ) {
    // Same "polyline through every point" distance for a freehand stroke, an open-ended
    // elbow-arrow polyline, or an Elliott wave's/Head & Shoulders'/Cup & Handle's own fixed
    // vertices.
    const screenPoints = allPointsOf(dr).map((p) => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) }));
    let minSegmentDist = Infinity;
    for (let i = 1; i < screenPoints.length; i++) {
      minSegmentDist = Math.min(minSegmentDist, distanceToSegment(mouseX, mouseY, screenPoints[i - 1].x, screenPoints[i - 1].y, screenPoints[i].x, screenPoints[i].y));
    }
    return minSegmentDist;
  }
  // Formes de l'onglet « Formes » : contour à l'écran (intérieur compris pour une forme pleine), voir shapeGeometry.ts.
  if (SHAPE_LINE_TYPES.has(dr.lineType ?? "")) {
    const pts = allPointsOf(dr).map((p) => ({ x: zoomedXScale(indexForDate(p.x) + 0.5), y: zoomedPriceScale(p.y) }));
    return distanceToShape(dr.lineType!, pts, mouseX, mouseY, dr.strokeWidth);
  }
  if (dr.lineType === "rectangle") {
    const [rx1, rx2] = rectangleXs(zoomedXScale(indexForDate(dr.x1) + 0.5), zoomedXScale(indexForDate(dr.x2) + 0.5), dr.extend, dims.boundedWidth);
    const ry1 = zoomedPriceScale(dr.y1);
    const ry2 = zoomedPriceScale(dr.y2);
    return Math.min(
      distanceToSegment(mouseX, mouseY, rx1, ry1, rx2, ry1),
      distanceToSegment(mouseX, mouseY, rx2, ry1, rx2, ry2),
      distanceToSegment(mouseX, mouseY, rx2, ry2, rx1, ry2),
      distanceToSegment(mouseX, mouseY, rx1, ry2, rx1, ry1)
    );
  }
  if (dr.lineType === "table") {
    // Unlike "rectangle" above (outline-only), the grid reads as one filled shape — anywhere
    // inside counts as a direct hit (d = 0), matching "zones"' own reasoning below, since a cell
    // needs to be clickable/double-clickable everywhere within its own bounds, not just its border.
    const rx1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const ry1 = zoomedPriceScale(dr.y1);
    const rx2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const ry2 = zoomedPriceScale(dr.y2);
    const left = Math.min(rx1, rx2);
    const right = Math.max(rx1, rx2);
    const top = Math.min(ry1, ry2);
    const bottom = Math.max(ry1, ry2);
    return mouseX >= left && mouseX <= right && mouseY >= top && mouseY <= bottom
      ? 0
      : Math.min(
          distanceToSegment(mouseX, mouseY, left, top, right, top),
          distanceToSegment(mouseX, mouseY, right, top, right, bottom),
          distanceToSegment(mouseX, mouseY, right, bottom, left, bottom),
          distanceToSegment(mouseX, mouseY, left, bottom, left, top)
        );
  }
  if (dr.lineType === "zones") {
    // Unlike "rectangle" above (outline-only hit-testing), the three bands together fill the
    // whole pane height for this x-range — so anywhere inside that column counts as a direct hit
    // (d = 0), not just near one of the two boundary lines.
    const rx1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const rx2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const left = Math.min(rx1, rx2);
    const right = Math.max(rx1, rx2);
    return mouseX >= left && mouseX <= right && mouseY >= 0 && mouseY <= priceHeight
      ? 0
      : Math.min(
          distanceToSegment(mouseX, mouseY, left, 0, right, 0),
          distanceToSegment(mouseX, mouseY, left, priceHeight, right, priceHeight),
          distanceToSegment(mouseX, mouseY, left, 0, left, priceHeight),
          distanceToSegment(mouseX, mouseY, right, 0, right, priceHeight)
        );
  }
  if (dr.lineType === "arrowUp" || dr.lineType === "arrowDown") {
    // The arrow is drawn entirely to one side of its anchor (see arrowMarkerExtent), so measuring
    // to the anchor pixel meant the pointer had to be some twenty-five pixels clear of the shape
    // to register — past every hover threshold, which is why neither arrow ever showed a tooltip.
    // Same clamp-into-the-box technique as pin/flagMark below.
    const x = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const y = zoomedPriceScale(dr.y1);
    const { dir, near, far, halfWidth } = arrowMarkerExtent(dr.strokeWidth, dr.lineType);
    const top = Math.min(y + dir * near, y + dir * far);
    const bottom = Math.max(y + dir * near, y + dir * far);
    const clampedX = Math.min(Math.max(mouseX, x - halfWidth), x + halfWidth);
    const clampedY = Math.min(Math.max(mouseY, top), bottom);
    return Math.hypot(mouseX - clampedX, mouseY - clampedY);
  }
  if (dr.lineType === "emoji") {
    // Centré sur son point (voir drawEmoji.ts) : une boîte carrée de la taille de l'émoji.
    const x = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const y = zoomedPriceScale(dr.y1);
    const half = (dr.textSize ?? EMOJI_DEFAULT_SIZE) / 2;
    const clampedX = Math.min(Math.max(mouseX, x - half), x + half);
    const clampedY = Math.min(Math.max(mouseY, y - half), y + half);
    return Math.hypot(mouseX - clampedX, mouseY - clampedY);
  }
  if (dr.lineType === "callout") {
    // La bulle (coin bas gauche en x2/y2, voir drawCallout.ts) ou sa pointe jusqu'à l'ancre.
    const ax = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const ay = zoomedPriceScale(dr.y1);
    const bx = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const by = zoomedPriceScale(dr.y2);
    const box = calloutBox(bx, by, dr.text ?? "", dr.textSize ?? 12);
    const clampedX = Math.min(Math.max(mouseX, box.left), box.left + box.width);
    const clampedY = Math.min(Math.max(mouseY, box.top), box.top + box.height);
    const tail = distanceToSegment(mouseX, mouseY, ax, ay, box.left + box.width / 2, box.top + box.height / 2);
    return Math.min(Math.hypot(mouseX - clampedX, mouseY - clampedY), tail);
  }
  if (dr.lineType === "pin" || dr.lineType === "flagMark") {
    // Both markers draw entirely *above* their own anchor (see drawMarkers.ts) — a plain distance
    // to the anchor pixel itself would need the pointer right at its very tip/base, missing most
    // of what's actually visible. Same clamp-into-a-box technique as text/comment above, just a
    // fixed size instead of one estimated from text content, since these have no text at all.
    const x = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const y = zoomedPriceScale(dr.y1);
    const halfWidth = dr.lineType === "pin" ? 8 : 15;
    const height = dr.lineType === "pin" ? 26 : 20;
    const clampedX = Math.min(Math.max(mouseX, x - halfWidth), x + halfWidth);
    const clampedY = Math.min(Math.max(mouseY, y - height), y);
    return Math.hypot(mouseX - clampedX, mouseY - clampedY);
  }
  if (dr.lineType === "signpost" && dr.text && data.length > 0) {
    // Min of the vertical connector (distanceToSegment, down/up to whatever candle's own close
    // sits at x1's date — same lookup drawSignpost.ts uses at render time) and the label's own
    // box, same clamp-into-the-box technique as text/comment below (grows upward from x1/y1,
    // "top"-aligned like "comment", see commitTextEntry).
    const x = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const labelY = zoomedPriceScale(dr.y1);
    const idx = Math.min(data.length - 1, Math.max(0, Math.round(indexForDate(dr.x1) - 0.5)));
    const closeY = zoomedPriceScale(data[idx].close);
    const lineDist = distanceToSegment(mouseX, mouseY, x, labelY, x, closeY);
    const size = textPx(dr.textSize ?? 11);
    const boxWidth = dr.text.length * size * 0.55 + 20;
    const bottom = labelY - 6;
    const top = bottom - size - 4;
    const clampedX = Math.min(Math.max(mouseX, x), x + boxWidth);
    const clampedY = Math.min(Math.max(mouseY, top), bottom);
    return Math.min(lineDist, Math.hypot(mouseX - clampedX, mouseY - clampedY));
  }
  if (dr.lineType === "priceLabel" && isOffsetPriceLabel(dr)) {
    // Two-click label: its box (centred on x2/y2), the leader line, or the anchor dot all count.
    const ax = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const ay = zoomedPriceScale(dr.y1);
    const lx = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const ly = zoomedPriceScale(dr.y2);
    const box = calloutLabelBox(lx, ly, priceLabelText(dr), dr.textSize ?? 11);
    const clampedX = Math.min(Math.max(mouseX, box.left), box.left + box.width);
    const clampedY = Math.min(Math.max(mouseY, box.top), box.top + box.height);
    return Math.min(Math.hypot(mouseX - clampedX, mouseY - clampedY), distanceToSegment(mouseX, mouseY, ax, ay, lx, ly));
  }
  if (dr.lineType === "priceLabel") {
    // Same bubble shape as "comment" below (both go through drawSpeechBubble) — estimated from the
    // shown string's length (see priceLabelText: the price, unless the drawing carries a text).
    const x = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const y = zoomedPriceScale(dr.y1);
    const size = textPx(dr.textSize ?? 11);
    const boxWidth = priceLabelText(dr).length * size * 0.55 + 20;
    const top = y - 8 - size - 14;
    const bottom = y - 8;
    const clampedX = Math.min(Math.max(mouseX, x), x + boxWidth);
    const clampedY = Math.min(Math.max(mouseY, top), bottom);
    return Math.hypot(mouseX - clampedX, mouseY - clampedY);
  }
  if (dr.lineType === "text" || dr.lineType === "comment") {
    // No canvas context here to measure the *actual* rendered width (see drawTextAndComment.ts),
    // so this estimates it from character count — close enough for "is the pointer roughly over
    // the label," the only thing this feeds into. Clamping the pointer into the box and measuring
    // from there gives 0 (a direct hit) anywhere inside it and the distance to the nearest edge
    // outside it, in one formula, same idea "zones"' own hit-test above already uses.
    const x = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const y = zoomedPriceScale(dr.y1);
    if (!dr.text) return Math.hypot(mouseX - x, mouseY - y);
    const size = textPx(dr.textSize ?? 11);
    const estWidth = dr.text.length * size * 0.55;
    const boxWidth = estWidth + 20;
    // Both start exactly at the anchor and grow right — "comment"'s bubble always does (its own
    // fillText is always left-aligned); "text" does too since it's created with
    // textHorizontalAlign: "left" (see useDrawingState's own commitTextEntry) so the live input
    // and the committed render line up instead of the render re-centering out from under it.
    const left = x;
    // "comment"'s bubble sits above its anchor (tail pointing down at it); "text" (created with
    // textVerticalAlign: "bottom", see commitTextEntry) grows downward from its own instead.
    const top = dr.lineType === "comment" ? y - 8 - size - 14 : y + 6;
    const bottom = dr.lineType === "comment" ? y - 8 : top + size + 4;
    const clampedX = Math.min(Math.max(mouseX, left), left + boxWidth);
    const clampedY = Math.min(Math.max(mouseY, top), bottom);
    return Math.hypot(mouseX - clampedX, mouseY - clampedY);
  }
  if (dr.lineType === "note" || dr.lineType === "priceNote") {
    // Min of the plain anchor-to-label line (distanceToSegment, same as a regular trend line)
    // and the label's own box at the far end (same clamp-into-the-box technique as text/comment
    // above) — "priceNote" pads its own estimate for the price prefix drawNote.ts always adds
    // ahead of `dr.text` (not itself part of the stored string), close enough at a fixed guess
    // since the actual price string's length barely varies test to test.
    const x1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const y1 = zoomedPriceScale(dr.y1);
    const x2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const y2 = zoomedPriceScale(dr.y2);
    const lineDist = distanceToSegment(mouseX, mouseY, x1, y1, x2, y2);
    if (!dr.text) return lineDist;
    const size = textPx(dr.textSize ?? 11);
    const pricePadding = dr.lineType === "priceNote" ? 9 * size * 0.55 : 0;
    const boxWidth = dr.text.length * size * 0.55 + pricePadding + 20;
    // Grows upward from y2 (textVerticalAlign: "top", set at creation — see commitTextEntry).
    const bottom = y2 - 6;
    const top = bottom - size - 4;
    const clampedX = Math.min(Math.max(mouseX, x2), x2 + boxWidth);
    const clampedY = Math.min(Math.max(mouseY, top), bottom);
    return Math.min(lineDist, Math.hypot(mouseX - clampedX, mouseY - clampedY));
  }
  if (dr.lineType === "symbolOverlay") {
    // Same "polyline through every point" distance as a freehand stroke — over its own projected
    // (rebased-to-price-space) points, not x1/y1/x2/y2, which aren't meaningful for this lineType
    // (see its own doc comment).
    const projection = overlayProjections.find((p) => p.drawing.id === dr.id);
    const screenPoints = (projection?.points ?? []).map((p) => ({ x: zoomedXScale(p.i + 0.5), y: zoomedPriceScale(p.price) }));
    let minSegmentDist = Infinity;
    for (let i = 1; i < screenPoints.length; i++) {
      minSegmentDist = Math.min(minSegmentDist, distanceToSegment(mouseX, mouseY, screenPoints[i - 1].x, screenPoints[i - 1].y, screenPoints[i].x, screenPoints[i].y));
    }
    return minSegmentDist;
  }
  if (dr.lineType === "fibonacciExtension") {
    const ax = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const ay = zoomedPriceScale(dr.y1);
    const bx = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const by = zoomedPriceScale(dr.y2);
    const distances = [distanceToSegment(mouseX, mouseY, ax, ay, bx, by)];
    const pointC = dr.extraPoints?.[0];
    if (pointC) {
      const cx = zoomedXScale(indexForDate(pointC.x) + 0.5);
      const cy = zoomedPriceScale(pointC.y);
      distances.push(distanceToSegment(mouseX, mouseY, bx, by, cx, cy));
      const legDelta = dr.y2 - dr.y1;
      const levelX1 = Math.min(bx, cx);
      const levelX2 = Math.max(bx, cx);
      for (const ratio of FIBONACCI_EXTENSION_LEVELS) {
        const y = zoomedPriceScale(pointC.y + legDelta * ratio);
        distances.push(distanceToSegment(mouseX, mouseY, levelX1, y, levelX2, y));
      }
    }
    return Math.min(...distances);
  }
  if (dr.lineType === "flatTopBottom") {
    const fx1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const fx2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const distances = [distanceToSegment(mouseX, mouseY, fx1, zoomedPriceScale(dr.y1), fx2, zoomedPriceScale(dr.y2))];
    const level = dr.extraPoints?.[0];
    if (level) {
      const fy = zoomedPriceScale(level.y);
      distances.push(distanceToSegment(mouseX, mouseY, fx1, fy, fx2, fy));
      // Le 3e point (sa poignée) peut être posé hors de la durée du canal : il reste attrapable.
      distances.push(Math.hypot(mouseX - zoomedXScale(indexForDate(level.x) + 0.5), mouseY - fy));
    }
    return Math.min(...distances);
  }
  if (dr.lineType === "disjointChannel") {
    const jx1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const jy1 = zoomedPriceScale(dr.y1);
    const jx2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const jy2 = zoomedPriceScale(dr.y2);
    const distances = [distanceToSegment(mouseX, mouseY, jx1, jy1, jx2, jy2)];
    const [p3, p4] = dr.extraPoints ?? [];
    if (p3 && p4) {
      distances.push(
        distanceToSegment(mouseX, mouseY, zoomedXScale(indexForDate(p3.x) + 0.5), zoomedPriceScale(p3.y), zoomedXScale(indexForDate(p4.x) + 0.5), zoomedPriceScale(p4.y))
      );
    }
    return Math.min(...distances);
  }
  if (PITCHFORK_LINE_TYPES.has(dr.lineType ?? "") && dr.extraPoints?.length) {
    // Same 3 extended lines the renderer itself draws (see pitchforkLines' own doc) — reused
    // verbatim rather than re-derived here, so hovering always matches what's shown.
    const p0 = { x: zoomedXScale(indexForDate(dr.x1) + 0.5), y: zoomedPriceScale(dr.y1) };
    const p1 = { x: zoomedXScale(indexForDate(dr.x2) + 0.5), y: zoomedPriceScale(dr.y2) };
    const p2Point = dr.extraPoints[0];
    const p2 = { x: zoomedXScale(indexForDate(p2Point.x) + 0.5), y: zoomedPriceScale(p2Point.y) };
    const { handle, spine, median, tine1, tine2 } = pitchforkLines(p0, p1, p2, dr.lineType as PitchforkVariant, 0, dims.boundedWidth);
    const segments = [handle, spine];
    if (dr.pitchforkShowMedian ?? true) segments.push(median);
    if (dr.pitchforkShowTine1 ?? true) segments.push(tine1);
    if (dr.pitchforkShowTine2 ?? true) segments.push(tine2);
    return Math.min(...segments.map((s) => distanceToSegment(mouseX, mouseY, s.x1, s.y1, s.x2, s.y2)));
  }
  if (dr.lineType === "rangeForecast" && dr.extraPoints?.length) {
    // Three independent segments fanning from the same start point (Current) to Max/Avg/Min —
    // unlike every other polyline type above, they don't chain point-to-point. Avg isn't one of
    // this drawing's own stored points (see MULTI_POINT_TOOLS' own doc on "rangeForecast") —
    // always the midpoint of Max/Min, recomputed here in screen space.
    const minPoint = dr.extraPoints[0];
    const sx = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const sy = zoomedPriceScale(dr.y1);
    const maxX = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const maxY = zoomedPriceScale(dr.y2);
    const minX = zoomedXScale(indexForDate(minPoint.x) + 0.5);
    const minY = zoomedPriceScale(minPoint.y);
    return Math.min(
      distanceToSegment(mouseX, mouseY, sx, sy, maxX, maxY),
      distanceToSegment(mouseX, mouseY, sx, sy, (maxX + minX) / 2, (maxY + minY) / 2),
      distanceToSegment(mouseX, mouseY, sx, sy, minX, minY)
    );
  }
  if ((dr.lineType === "longPosition" || dr.lineType === "shortPosition") && dr.extraPoints?.length) {
    // Two bounded rectangles (target zone, stop zone), same "inside either one counts as a
    // direct hit" convention "zones" above uses for its own (unbounded) bands — falling back to
    // distance from the 3 boundary lines (entry/target/stop) drawLongShortPositionDrawings.ts
    // actually draws only once the pointer's outside both rects entirely.
    const stopPoint = dr.extraPoints[0];
    const ex = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const ey = zoomedPriceScale(dr.y1);
    const tx = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const ty = zoomedPriceScale(dr.y2);
    const spx = zoomedXScale(indexForDate(stopPoint.x) + 0.5);
    const spy = zoomedPriceScale(stopPoint.y);
    const insideRect = (ax: number, ay: number, bx: number, by: number) =>
      mouseX >= Math.min(ax, bx) && mouseX <= Math.max(ax, bx) && mouseY >= Math.min(ay, by) && mouseY <= Math.max(ay, by);
    if (insideRect(ex, ey, tx, ty) || insideRect(ex, ey, spx, spy)) return 0;
    return Math.min(
      distanceToSegment(mouseX, mouseY, ex, ey, Math.max(tx, spx), ey),
      distanceToSegment(mouseX, mouseY, Math.min(ex, tx), ty, Math.max(ex, tx), ty),
      distanceToSegment(mouseX, mouseY, Math.min(ex, spx), spy, Math.max(ex, spx), spy)
    );
  }
  if (dr.lineType === "forecast") {
    // Same "polyline through sampled points" distance as brush/elliott/symbolOverlay above —
    // "forecast" bows away from its own straight x1/y1→x2/y2 chord by up to 28% of that chord's
    // own length (see forecastControlPoint's doc), so testing distance-to-the-chord itself would
    // miss the actually-drawn curve almost entirely.
    const fcx1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const fcy1 = zoomedPriceScale(dr.y1);
    const fcx2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
    const fcy2 = zoomedPriceScale(dr.y2);
    const screenPoints = forecastCurvePoints(fcx1, fcy1, fcx2, fcy2);
    let minSegmentDist = Infinity;
    for (let i = 1; i < screenPoints.length; i++) {
      minSegmentDist = Math.min(minSegmentDist, distanceToSegment(mouseX, mouseY, screenPoints[i - 1].x, screenPoints[i - 1].y, screenPoints[i].x, screenPoints[i].y));
    }
    return minSegmentDist;
  }
  const x1 = zoomedXScale(indexForDate(dr.x1) + 0.5);
  const y1 = zoomedPriceScale(dr.y1);
  const x2 = zoomedXScale(indexForDate(dr.x2) + 0.5);
  const y2 = zoomedPriceScale(dr.y2);
  // A regular trend line ("extended" included — see effectiveExtendOf) can be extended past
  // x1/x2 via the Style tab, not only when drawn with the dedicated tool.
  const extend = effectiveExtendOf(dr);
  if (extend === "none") return distanceToSegment(mouseX, mouseY, x1, y1, x2, y2);
  const extended = extendSegmentToEdges(x1, y1, x2, y2, 0, dims.boundedWidth, extend);
  return distanceToSegment(mouseX, mouseY, extended.x1, extended.y1, extended.x2, extended.y2);
}
