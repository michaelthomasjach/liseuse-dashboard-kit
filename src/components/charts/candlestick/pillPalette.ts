import { formatHex, parseColor, type RgbaColor } from "../../forms/colorUtils";
import { contrastRatio } from "../../forms/themedColor";

/** Contraste minimal du texte d'un tag sur son fond (WCAG AA, texte normal). */
export const PILL_TEXT_MIN_CONTRAST = 4.5;
/** Contraste minimal entre le fond d'un tag et le fond du graphique : en dessous, le tag se confond avec la toile
 *  (figure blanche sur graphique clair) et sa couleur est assombrie ou éclaircie jusqu'à ce seuil. */
export const PILL_FILL_MIN_CONTRAST = 2;
/** Contraste sous lequel un trait de figure se perd dans le fond du graphique : il reçoit alors une ombre légère. */
export const STROKE_MIN_CONTRAST = 1.5;

const BLACK = "#000000";
const WHITE = "#ffffff";

/** `c` posé à son opacité (fois `alpha`) sur `under` (opaque), en couleur opaque. */
function over(c: RgbaColor, under: RgbaColor, alpha: number): RgbaColor {
  const a = Math.max(0, Math.min(1, c.a * alpha));
  const mix = (x: number, y: number) => Math.round(x * a + y * (1 - a));
  return { r: mix(c.r, under.r), g: mix(c.g, under.g), b: mix(c.b, under.b), a: 1 };
}

/** Le fond du graphique, s'il est connu et opaque (une toile transparente laisse voir un fond qu'on ne connaît pas). */
function opaqueChartBg(chartBg: string | undefined): RgbaColor | null {
  const c = parseColor(chartBg);
  return c && c.a >= 0.999 ? c : null;
}

/** Noir ou blanc, celui qui contraste le plus avec `bg` (opaque) : au moins 4,58:1 sur n'importe quel fond. */
export function bestTextOn(bg: string): string {
  return contrastRatio(BLACK, bg) >= contrastRatio(WHITE, bg) ? BLACK : WHITE;
}

/**
 * Couleurs d'un tag (pilule) de figure :
 * - `fill` : la couleur demandée ; si, peinte sur le fond du graphique, elle s'en distingue trop peu (figure blanche sur
 *   graphique clair, noire sur graphique sombre), elle est assombrie ou éclaircie, teinte gardée, jusqu'à
 *   `PILL_FILL_MIN_CONTRAST`, et rendue opaque (`alpha` 1) ;
 * - `text` : `preferredText` s'il atteint 4,5:1 sur le fond réellement peint (couleur du tag à son opacité sur le fond du
 *   graphique), sinon le noir ou le blanc qui contraste le plus.
 * Fond du graphique inconnu ou transparent : le tag garde sa couleur et le texte se choisit sur elle seule.
 */
export function pillPalette(
  bg: string,
  chartBg: string | undefined,
  preferredText?: string,
  alpha = 1
): { fill: string; alpha: number; text: string } {
  const c = parseColor(bg);
  if (!c) return { fill: bg, alpha, text: preferredText ?? BLACK };
  const under = opaqueChartBg(chartBg);
  let fill = bg;
  let fillAlpha = alpha;
  let painted = formatHex(under ? over(c, under, alpha) : { ...c, a: 1 });
  if (under && contrastRatio(painted, formatHex(under)) < PILL_FILL_MIN_CONTRAST) {
    const underHex = formatHex(under);
    // Vers le noir sur un fond clair, vers le blanc sur un fond sombre.
    const toward = contrastRatio(BLACK, underHex) >= contrastRatio(WHITE, underHex) ? { r: 0, g: 0, b: 0, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
    const base = parseColor(painted)!;
    for (let t = 0.05; t <= 1.0001; t += 0.05) {
      painted = formatHex(over({ ...toward, a: t }, base, 1));
      if (contrastRatio(painted, underHex) >= PILL_FILL_MIN_CONTRAST) break;
    }
    fill = painted;
    fillAlpha = 1;
  }
  const text = preferredText && parseColor(preferredText) && contrastRatio(preferredText, painted) >= PILL_TEXT_MIN_CONTRAST ? preferredText : bestTextOn(painted);
  return { fill, alpha: fillAlpha, text };
}

/** Vrai quand un trait de `color` se perd sur le fond du graphique `chartBg` (blanc sur clair, noir sur sombre). */
export function strokeNeedsHalo(color: string, chartBg: string | undefined): boolean {
  const under = opaqueChartBg(chartBg);
  const c = parseColor(color);
  if (!under || !c) return false;
  return contrastRatio(formatHex(over(c, under, 1)), formatHex(under)) < STROKE_MIN_CONTRAST;
}

/** Ombre légère, sombre sur un fond clair et claire sur un fond sombre, posée sur `ctx` quand le trait de `color` se
 *  perdrait sur le fond du graphique (à appeler entre `save()` et `restore()`). */
export function applyStrokeHalo(ctx: CanvasRenderingContext2D, color: string, chartBg: string | undefined): void {
  if (!strokeNeedsHalo(color, chartBg)) return;
  const dark = bestTextOn(formatHex(opaqueChartBg(chartBg)!)) === BLACK;
  ctx.shadowColor = dark ? "rgba(0, 0, 0, 0.6)" : "rgba(255, 255, 255, 0.7)";
  ctx.shadowBlur = 3;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
}
