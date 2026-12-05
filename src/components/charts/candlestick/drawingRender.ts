import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import { contrastingTextColor } from "./formatting";
import { pillPalette } from "./pillPalette";
import { textPx } from "./render/canvasTextScale";

// `lineStyle` supersedes the older `dashed` boolean (kept for drawings saved before it existed —
// see its own doc on TrendLineDrawing).
export function lineDashArray(dr: TrendLineDrawing): number[] {
  switch (dr.lineStyle ?? (dr.dashed ? "dashed" : "solid")) {
    case "dashed":
      return [6, 4];
    case "dotted":
      return [1.5, 3];
    case "dashdot":
      return [6, 3, 1.5, 3];
    case "solid":
    default:
      return [];
  }
}

// Shared by every drawing type's `dr.text` label instead of each duplicating its own
// font/alignment/positioning — anchored along the line's own length (textHorizontalAlign) and
// offset to one side of it or centered on it (textVerticalAlign), optionally rotated to match the
// line's own on-screen slope (textAlignWithLine) and/or painted over its own background rect.
// (x1,y1)-(x2,y2) is whatever segment the caller considers "the line" for anchoring purposes —
// for multi-point tools that's usually just the first two points, not literally everything drawn.
export function drawDrawingText(
  ctx: CanvasRenderingContext2D,
  dr: TrendLineDrawing,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  fallbackColor: string,
  fontFamily: string,
  /** Le second bord d'un outil à deux bords (canal, rectangle, zones) : « Haut » se place au-dessus du bord le plus
   *  haut à l'écran, « Bas » sous le plus bas, « Centre » entre les deux. Sans lui, la seule ligne x1/y1–x2/y2. */
  secondLine?: readonly [number, number, number, number]
) {
  if (!dr.text) return;
  // « Gauche » / « Droite » : à l'écran, quel que soit le sens dans lequel l'outil a été tracé.
  if (x2 < x1) {
    [x1, y1, x2, y2] = [x2, y2, x1, y1];
    if (secondLine) secondLine = [secondLine[2], secondLine[3], secondLine[0], secondLine[1]];
  }

  // The bubble is a whole shape rather than a background behind glyphs, so it takes over the
  // drawing entirely instead of being another branch inside the text path below — no alignment,
  // no rotation, no background rect, all of which it defines for itself. Anchored at the label's
  // own point, which is where the plain text would have gone.
  if (dr.textBubble) {
    const bubbleAnchorX = x1 + (x2 - x1) * (dr.textHorizontalAlign === "left" ? 0 : dr.textHorizontalAlign === "right" ? 1 : 0.5);
    const bubbleAnchorY = y1 + (y2 - y1) * (dr.textHorizontalAlign === "left" ? 0 : dr.textHorizontalAlign === "right" ? 1 : 0.5);
    drawSpeechBubble(
      ctx,
      bubbleAnchorX,
      bubbleAnchorY,
      dr.text,
      // Falls back to the drawing's own colour rather than "no background": a bubble with no fill
      // is not a bubble, it is text with a tail pointing at nothing.
      dr.textBackgroundColor ?? dr.color ?? fallbackColor,
      dr.textColor ?? contrastingTextColor(dr.textBackgroundColor ?? dr.color ?? fallbackColor),
      fontFamily,
      dr.textSize ?? 11,
      dr.textBold !== false,
      dr.textItalic === true
    );
    return;
  }

  const hAlign = dr.textHorizontalAlign ?? "center";
  const vAlign = dr.textVerticalAlign ?? "top";
  const t = hAlign === "left" ? 0 : hAlign === "right" ? 1 : 0.5;
  let anchorX = x1 + (x2 - x1) * t;
  let anchorY = y1 + (y2 - y1) * t;
  if (secondLine) {
    const [sx1, sy1, sx2, sy2] = secondLine;
    const bx = sx1 + (sx2 - sx1) * t;
    const by = sy1 + (sy2 - sy1) * t;
    if (vAlign === "center") {
      anchorX = (anchorX + bx) / 2;
      anchorY = (anchorY + by) / 2;
    } else if (vAlign === "top" ? by < anchorY : by > anchorY) {
      anchorX = bx;
      anchorY = by;
    }
  }
  const size = textPx(dr.textSize ?? 11);
  const weight = dr.textBold === false ? 400 : 600;
  const style = dr.textItalic ? "italic" : "normal";
  const offset = 6;

  ctx.save();
  ctx.font = `${style} ${weight} ${size}px ${fontFamily}`;
  ctx.textAlign = hAlign;
  ctx.textBaseline = vAlign === "top" ? "bottom" : vAlign === "bottom" ? "top" : "middle";

  let angle = 0;
  if (dr.textAlignWithLine) {
    angle = Math.atan2(y2 - y1, x2 - x1);
    // Keeps the text upright (never upside-down) regardless of which of the two points is
    // actually "first" on screen.
    if (angle > Math.PI / 2) angle -= Math.PI;
    else if (angle < -Math.PI / 2) angle += Math.PI;
  }

  ctx.translate(anchorX, anchorY);
  if (angle !== 0) ctx.rotate(angle);
  const drawY = vAlign === "top" ? -offset : vAlign === "bottom" ? offset : 0;

  if (dr.textBackgroundColor) {
    // actualBoundingBoxAscent/Descent are already relative to whatever textBaseline is
    // currently set, so this works out regardless of vAlign.
    const metrics = ctx.measureText(dr.text);
    const ascent = metrics.actualBoundingBoxAscent ?? size * 0.8;
    const descent = metrics.actualBoundingBoxDescent ?? size * 0.25;
    const pad = 3;
    let bgX = 0;
    if (hAlign === "center") bgX = -metrics.width / 2;
    else if (hAlign === "right") bgX = -metrics.width;
    ctx.fillStyle = dr.textBackgroundColor;
    ctx.fillRect(bgX - pad, drawY - ascent - pad, metrics.width + pad * 2, ascent + descent + pad * 2);
  }

  ctx.fillStyle = dr.textColor ?? dr.color ?? fallbackColor;
  ctx.fillText(dr.text, 0, drawY);
  ctx.restore();
}

/** A small filled triangle at (toX, toY), pointing away from (fromX, fromY) — the shared
 *  arrowhead shape for arrowLeft/arrowRight on plain trend lines, the elbow-arrow tool's end,
 *  and the arrow-line tool (a trend line with arrowRight preset). */
export function drawArrowhead(ctx: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number, color: string, size = 9) {
  const angle = Math.atan2(toY - fromY, toX - fromX);
  const spread = Math.PI / 7;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - size * Math.cos(angle - spread), toY - size * Math.sin(angle - spread));
  ctx.lineTo(toX - size * Math.cos(angle + spread), toY - size * Math.sin(angle + spread));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// A speech bubble's own padding/radius/tail size — not configurable (the reference "iPhone
// message" look this is modeled on doesn't vary these either).
const BUBBLE_PAD_X = 10;
const BUBBLE_PAD_Y = 7;
const BUBBLE_RADIUS = 10;
const BUBBLE_TAIL_WIDTH = 10;
const BUBBLE_TAIL_HEIGHT = 8;

/** A rounded speech bubble, its own tail pointing at (x, y), body sitting up-and-right of it —
 *  "comment"'s own look (see drawTextAndComment.ts), shared with "priceLabel" (see
 *  drawPriceLabel.ts), whose bubble reads a live-computed price string instead of `dr.text`. Takes
 *  raw text/font values instead of a `TrendLineDrawing` directly since the caller's own text isn't
 *  always `dr.text` verbatim. */
export function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg: string,
  fg: string,
  fontFamily: string,
  size: number,
  bold: boolean,
  italic: boolean,
  /** Corner radius. Defaults to the rounded bubble a hand-placed annotation gets; pass 0 where the
   *  bubble is part of the chart's own furniture rather than something the reader drew, so it sits
   *  in the same square-cornered family as every panel, badge and table around it. */
  radius: number = BUBBLE_RADIUS
) {
  const weight = bold ? 600 : 400;
  const fontStyle = italic ? "italic" : "normal";
  // Taille du texte du graphique : la bulle grandit avec son texte.
  size = textPx(size);
  ctx.save();
  ctx.font = `${fontStyle} ${weight} ${size}px ${fontFamily}`;
  const textWidth = ctx.measureText(text).width;
  const boxWidth = textWidth + BUBBLE_PAD_X * 2;
  const boxHeight = size + BUBBLE_PAD_Y * 2;
  const bottom = y - BUBBLE_TAIL_HEIGHT;
  const top = bottom - boxHeight;

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, top, boxWidth, boxHeight, radius);
  ctx.fill();
  ctx.beginPath();
  // The tail's own offset stays fixed whatever the corner radius: it is "far enough in from the
  // left edge to look attached", not "past the curve", and tying it to the radius would put a
  // square bubble's tail in its own corner.
  ctx.moveTo(x + BUBBLE_RADIUS + 2, bottom);
  ctx.lineTo(x, y);
  ctx.lineTo(x + BUBBLE_RADIUS + 2 + BUBBLE_TAIL_WIDTH, bottom);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = fg;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + BUBBLE_PAD_X, top + boxHeight / 2);
  ctx.restore();
}

/** Box of a two-click "priceLabel" label, centred on its point (see `drawCalloutLabel`): estimated from the
 *  character count where no canvas is at hand (hit-testing), measured when drawing. */
export function calloutLabelBox(x: number, y: number, text: string, size: number, measuredWidth?: number) {
  const px = textPx(size);
  const width = (measuredWidth ?? text.length * px * 0.55) + BUBBLE_PAD_X * 2;
  const height = px + BUBBLE_PAD_Y * 2;
  return { left: x - width / 2, top: y - height / 2, width, height };
}

/** Box of a "callout" (« Bulle légende ») : its bottom-left corner on x2/y2, growing up and right like the live
 *  entry it replaces — estimated from the character count where no canvas is at hand (hit-testing), measured
 *  when drawing. */
export function calloutBox(x: number, y: number, text: string, size: number, measuredWidth?: number) {
  const px = textPx(size);
  const width = (measuredWidth ?? text.length * px * 0.55) + BUBBLE_PAD_X * 2;
  const height = px + BUBBLE_PAD_Y * 2;
  return { left: x, top: y - height, width, height };
}

/** Font stack for a native Unicode emoji (« Émojis » tool): the operating system's colour emoji font. */
export const EMOJI_FONT_STACK = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Segoe UI Symbol", sans-serif';

/** A rounded label box centred on (x, y) — the far end of a two-click "priceLabel", whose leader line comes in
 *  from its anchor underneath it. */
export function drawCalloutLabel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bg: string,
  fg: string,
  fontFamily: string,
  size: number,
  bold: boolean,
  italic: boolean
) {
  ctx.save();
  ctx.font = `${italic ? "italic" : "normal"} ${bold ? 600 : 400} ${textPx(size)}px ${fontFamily}`;
  const box = calloutLabelBox(x, y, text, size, ctx.measureText(text).width);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(box.left, box.top, box.width, box.height, Math.min(BUBBLE_RADIUS, box.height / 2));
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** A small rounded, filled "badge" label — unlike every other drawing type's plain `fillText`
 *  (see drawDrawingText above), used where a annotation needs to read as a standalone marker
 *  rather than plain text floating next to the line: "rangeForecast"'s own Current/Max/Avg/Min
 *  price readouts, and "headShoulders"'s own "Left Shoulder"/"Head"/"Right Shoulder" peak names.
 *  Anchored to one side of a point and vertically centered on it. */
export function drawPillLabel(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  text: string,
  bg: string,
  fg: string,
  fontFamily: string,
  side: "left" | "right" | "center",
  /** Fond du graphique sous le tag. Donné, la couleur du tag est assombrie ou éclaircie quand elle se confond avec lui
   *  (figure blanche sur graphique clair), et le texte se choisit sur le fond réellement peint (voir `pillPalette`).
   *  Absent : le tag garde `bg`. Dans tous les cas, `fg` n'est gardé que s'il contraste à 4,5:1 sur le tag. */
  chartBg?: string
) {
  const palette = pillPalette(bg, chartBg, fg);
  ctx.save();
  ctx.font = `700 ${textPx(10)}px ${fontFamily}`;
  const width = ctx.measureText(text).width;
  const paddingX = 7;
  const height = textPx(17);
  const boxWidth = width + paddingX * 2;
  const gap = 8;
  const x = side === "right" ? anchorX + gap : side === "left" ? anchorX - gap - boxWidth : anchorX - boxWidth / 2;
  const y = anchorY - height / 2;
  ctx.fillStyle = palette.fill;
  ctx.beginPath();
  ctx.roundRect(x, y, boxWidth, height, height / 2);
  ctx.fill();
  ctx.fillStyle = palette.text;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + paddingX, anchorY + 0.5);
  ctx.restore();
}
