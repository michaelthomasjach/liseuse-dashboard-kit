import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import { drawSpeechBubble } from "../drawingRender";
import { contrastingTextColor } from "../formatting";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import { drawMarkerIcon } from "./drawMarkerIcon";
import { textPx } from "./canvasTextScale";

/** Taille d'une icône repère posée par un script à la place de l'épingle (`TrendLineDrawing.icon`). */
const PIN_ICON_SIZE = 18;

// Fixed pixel sizes — unrelated to strokeWidth (see TrendLineDrawing.lineType's own doc), same
// stance arrowUp/arrowDown's own fixed-size triangle already takes.
const PIN_CIRCLE_RADIUS = 7;
const PIN_CIRCLE_OFFSET_Y = 16;
const PIN_INNER_DOT_RADIUS = 2.5;
const FLAG_POLE_HEIGHT = 20;
const FLAG_WIDTH = 14;
const FLAG_HEIGHT = 8;

/** "pin"/"flagMark" (see TrendLineDrawing.lineType's own doc): single-point markers, x1/y1 the
 *  planted point (x2/y2 an unused mirror, same convention arrowUp/arrowDown already use) — a
 *  map-pin teardrop (tip at the point, hollow center punched through with the theme's own
 *  background so it reads as a ring instead of a solid dot) or a flag on a pole (base at the
 *  point). Called from `drawPriceDrawings` while its own price-section clip is still open, same
 *  as every other price-space drawing type. */
/** A closed trade's own two outcomes, pale on purpose: the badge is a filled block carrying dark
 *  text, and a saturated green would fight the text it holds. Literals rather than theme tokens for
 *  the reason given at the call site — the one-ink palette collapses the theme's pair, and this is
 *  a distinction that has to survive it. */
const EXIT_WIN_COLOR = "#9cc4a4";
const EXIT_LOSS_COLOR = "#d9a5a5";

export function drawMarkerDrawings(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const { visibleDrawings, zoomedXScale, zoomedPriceScale, indexForDate } = params;
  const { colorAccent, colorBg, colorUp, colorDown, fontFamily } = style;
  for (const dr of visibleDrawings) {
    if (dr.lineType !== "pin" && dr.lineType !== "flagMark") continue;
    const x = zoomedXScale(indexForDate(dr.x1) + 0.5);
    const y = zoomedPriceScale(dr.y1);
    // A strategy fill names its side rather than a colour (see TrendLineDrawing.markerSide): an
    // entry takes the same green/red the candles use, and an exit takes the colour of its own
    // result, so a losing exit reads as one without having to open the trade list.
    //
    // An *exit* takes its pale pair rather than the candles' own up/down, and that is the whole
    // reason those two constants exist: on the one-ink palette `colorUp` and `colorDown` are both
    // the text colour — by design, it is a palette with one ink — so a won exit and a lost one came
    // out as the same black badge, which is precisely the distinction this is for. Entries are left
    // on the theme's own pair: they have no result to report, and keeping them there is what makes
    // the two ends of a trade tell themselves apart at a glance.
    const sideColor =
      dr.markerSide === "win"
        ? EXIT_WIN_COLOR
        : dr.markerSide === "loss"
          ? EXIT_LOSS_COLOR
          : dr.markerSide === "long"
            ? colorUp
            : dr.markerSide === "short"
              ? colorDown
              : null;
    const color = dr.color ?? sideColor ?? colorAccent;
    // The marker's own body. `color` stays the label's colour, so the two controls the edit modal
    // offers for these tools do genuinely different things rather than one shadowing the other.
    const bodyColor = dr.fillColor ?? color;
    ctx.save();
    ctx.fillStyle = bodyColor;

    if (dr.lineType === "pin") {
      const cy = y - PIN_CIRCLE_OFFSET_Y;
      if (dr.icon) {
        // Icône choisie par un script (`plot.signal({ icon })`) : à la place de la goutte, au même endroit.
        drawMarkerIcon(ctx, dr.icon, x, y - PIN_ICON_SIZE / 2 - 4, PIN_ICON_SIZE, bodyColor, colorBg);
      } else {
        const tipHalfWidth = PIN_CIRCLE_RADIUS * 0.6;
        ctx.beginPath();
        ctx.arc(x, cy, PIN_CIRCLE_RADIUS, 0, Math.PI * 2);
        ctx.moveTo(x - tipHalfWidth, cy + PIN_CIRCLE_RADIUS * 0.55);
        ctx.lineTo(x, y);
        ctx.lineTo(x + tipHalfWidth, cy + PIN_CIRCLE_RADIUS * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, cy, PIN_INNER_DOT_RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = colorBg;
        ctx.fill();
      }
      // The label beside the badge — what turns a dot on the chart into "Achat 1 @ 412.88". Drawn
      // only when there is one, so a hand-placed pin (which has no text) is untouched. Offset past
      // the circle rather than centred in it: a fill's own description never fits inside a badge
      // this size, and shrinking the badge to fit it would lose the shape entirely.
      if (dr.text) {
        if (dr.textBubble) {
          // The "Étiquette de prix" look (see TrendLineDrawing.textBubble): the label sits in a
          // rounded bubble whose tail points at the pin, instead of running off to its right. That
          // keeps a fill's own description attached to the bar it belongs to rather than trailing
          // across the next few candles — which is what made a run of closely-spaced fills
          // unreadable.
          drawSpeechBubble(
            ctx,
            x,
            cy - PIN_CIRCLE_RADIUS,
            dr.text,
            color,
            contrastingTextColor(color),
            fontFamily,
            dr.textSize ?? 10,
            true,
            false,
            // Square, like every other badge, panel and table on this chart. A fill's own label is
            // chart furniture, not an annotation somebody drew.
            0
          );
        } else {
          ctx.fillStyle = color;
          ctx.font = `600 ${textPx(dr.textSize ?? 10)}px ${fontFamily}`;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(dr.text, x + PIN_CIRCLE_RADIUS + 4, cy);
        }
      }
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - FLAG_POLE_HEIGHT);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y - FLAG_POLE_HEIGHT);
      ctx.lineTo(x + FLAG_WIDTH, y - FLAG_POLE_HEIGHT + FLAG_HEIGHT / 2);
      ctx.lineTo(x, y - FLAG_POLE_HEIGHT + FLAG_HEIGHT);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}
