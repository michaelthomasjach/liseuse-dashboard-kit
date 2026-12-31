import type { Candle } from "../interfaces/Candle.interface";
import type { RenderCandlestickChartParams } from "../interfaces/RenderCandlestickChartParams.interface";
import type { ChartCanvasStyle } from "../interfaces/ChartCanvasStyle.interface";
import { computeTPOSessionProfiles, nominalCandleMs, tpoProfileKey, type TpoPeriod, type TpoSessionProfile, type TpoTradingSession } from "../chartModes";
import { formatNumber } from "../../../../theme/numberFormat";

/** Hauteur visée d'une case TPO, en pixels : la taille de prix d'une ligne en découle (arrondie à 1, 2, 2,5 ou 5). */
const TARGET_CELL_PX = 13;

/** Pas de prix « rond » le plus proche au-dessus de `raw` (1, 2, 2,5, 5 × 10ⁿ), pour une grille stable pendant un
 *  déplacement : la même taille de ligne tant que le zoom ne change pas d'ordre de grandeur. */
export function niceTpoRowSize(raw: number): number {
  if (!(raw > 0) || !Number.isFinite(raw)) return 1;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= raw) return m * pow;
  return 10 * pow;
}

/** Classe d'une case : dans la ligne du POC, dans la zone de valeur, ou dehors. */
export type TpoCellKind = "poc" | "value" | "outside";
export function tpoCellKind(profile: Pick<TpoSessionProfile, "pocRow" | "vahRow" | "valRow">, row: number): TpoCellKind {
  if (row === profile.pocRow) return "poc";
  return row >= profile.valRow && row <= profile.vahRow ? "value" : "outside";
}

/** Une ligne du profil : les lettres qui l'ont touchée, dans l'ordre chronologique (alignées à gauche). */
export function tpoRowLetters(profile: TpoSessionProfile): string[][] {
  const rows: string[][] = profile.rows.map(() => []);
  for (const block of profile.blocks) for (const r of block.rows) rows[r].push(block.label);
  return rows;
}

let cache: { data: Candle[]; start: number; end: number; key: string; profiles: TpoSessionProfile[] } | null = null;

/** Les profils des périodes visibles, recalculés seulement quand la plage, la taille de ligne, la séance ou les
 *  réglages changent. */
function visibleProfiles(data: Candle[], visStart: number, visEnd: number, period: TpoPeriod, blockMinutes: number, valueArea: number, rowSize: number, session: TpoTradingSession | null) {
  if (data.length === 0) return [];
  // La période de la première bougie visible commence peut-être avant l'écran : on remonte à son début pour un
  // profil complet, pas tronqué au bord gauche (les bougies hors séance d'avant l'ouverture ne l'arrêtent pas).
  let start = Math.max(0, Math.min(data.length - 1, visStart));
  const candleMin = nominalCandleMs(data.slice(Math.max(0, start - 100), start + 100)) / 60_000;
  const keyAt = (i: number) => tpoProfileKey(data[i].date, candleMin, period, session);
  let first = start;
  while (first < data.length - 1 && first <= visEnd && keyAt(first) === null) first++;
  const firstKey = keyAt(first);
  if (firstKey !== null) {
    start = first;
    while (start > 0) {
      const k = keyAt(start - 1);
      if (k !== firstKey && k !== null) break;
      start--;
    }
  }
  const end = Math.min(data.length, Math.max(start + 1, visEnd + 1));
  const key = `${period}|${blockMinutes}|${valueArea}|${rowSize}|${session ? `${session.timeZone}|${session.open}|${session.close}|${session.alwaysOpen ? 1 : 0}` : ""}`;
  if (cache && cache.data === data && cache.start === start && cache.end === end && cache.key === key) return cache.profiles;
  const profiles = computeTPOSessionProfiles(data.slice(start, end), 1, blockMinutes, "letters52", valueArea, { period, rowSize, session }).map((p) => ({
    ...p,
    startIndex: p.startIndex + start,
    endIndex: p.endIndex + start,
  }));
  cache = { data, start, end, key, profiles };
  return profiles;
}

function formatLevel(price: number, rowSize: number): string {
  const decimals = rowSize >= 1 ? (Number.isInteger(rowSize) ? 0 : 1) : Math.min(6, Math.ceil(-Math.log10(rowSize)) + 1);
  return formatNumber(price, undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/**
 * Type de graphique TPO (Market Profile) : à la place des bougies, un profil de lettres par période (séance de cotation
 * du symbole, semaine ou mois), qui part du début de la période vers la droite. Chaque case carrée porte la lettre de
 * sa tranche de temps (A–Z puis a–z, A à l'ouverture de la séance) ; grises dans la zone de valeur, brunes dehors,
 * claires sur la ligne du POC. VAH, VAL et POC en pointillés sur la largeur de la période, avec leur valeur à gauche.
 * Initial Balance (première heure) et single prints (lignes à une lettre) : teinte de fond bleue et ambre.
 */
export function drawTpoChart(ctx: CanvasRenderingContext2D, params: RenderCandlestickChartParams, style: ChartCanvasStyle) {
  const { data, visibleRange, zoomedXScale, zoomedPriceScale, priceHeight } = params;
  const t = style.chartTypes?.tpo ?? {};
  const period: TpoPeriod = t.period ?? "session";
  const blockMinutes = Math.max(1, Math.min(60, Math.round(t.blockMinutes ?? 30)));
  const valueArea = Math.max(0.1, Math.min(1, (t.valueAreaPercent ?? 70) / 100));
  const pxPerPrice = Math.abs(zoomedPriceScale(0) - zoomedPriceScale(1));
  if (!(pxPerPrice > 0)) return;
  const rowSize = niceTpoRowSize(TARGET_CELL_PX / pxPerPrice);
  const profiles = visibleProfiles(data, visibleRange.start, visibleRange.end, period, blockMinutes, valueArea, rowSize, params.tradingSession ?? null);

  const valueColor = t.value ?? (style.isEink ? "#9a9a9a" : "#6b7280");
  const outsideColor = t.outside ?? (style.isEink ? "#d4d4d4" : "#8a4b34");
  const pocColor = t.poc ?? (style.isEink ? "#ffffff" : "#e5e7eb");
  const levelColor = t.level ?? style.colorMuted;
  const showIb = t.initialBalance !== false;
  const showSingles = t.singlePrints !== false;
  const ibColor = t.ib ?? (style.isEink ? "#8c8c8c" : "#3b82f6");
  const singleColor = t.singlePrint ?? (style.isEink ? "#b5b5b5" : "#f59e0b");

  for (const profile of profiles) {
    const x0 = zoomedXScale(profile.startIndex);
    const x1 = zoomedXScale(profile.endIndex + 1);
    if (x1 < 0 || x0 > params.dims.boundedWidth) continue;
    // Période commencée hors de l'écran : le profil part du bord gauche visible, sinon ses lettres (alignées à
    // gauche) resteraient cachées quand on zoome sur la fin d'une séance.
    const left = Math.max(x0, 0);
    const sessionWidth = Math.max(1, x1 - left);
    const letters = tpoRowLetters(profile);
    const maxTouches = letters.reduce((m, l) => Math.max(m, l.length), 1);
    const cellH = Math.max(1, zoomedPriceScale(profile.rows[0].priceLow) - zoomedPriceScale(profile.rows[0].priceHigh));
    // Cases carrées tant que le profil tient dans la largeur de sa période ; plus étroites sinon.
    const cellW = Math.max(1, Math.min(cellH, sessionWidth / maxTouches));
    const gap = cellW > 5 ? 1 : 0;
    const showLetters = cellW >= 8 && cellH >= 8;
    const fontPx = Math.max(7, Math.min(11, Math.floor(Math.min(cellW, cellH) * 0.72)));

    ctx.save();
    ctx.beginPath();
    ctx.rect(left, 0, sessionWidth, priceHeight);
    ctx.clip();
    // Initial Balance puis single prints : une teinte de fond sur la largeur de la période, sous les lettres (pas de
    // trait ni de barre au bord).
    const rowTop = (r: number) => zoomedPriceScale(profile.rows[r].priceHigh);
    if (showIb && profile.ibLowRow !== undefined && profile.ibHighRow !== undefined) {
      const yTop = rowTop(profile.ibHighRow);
      const yBottom = zoomedPriceScale(profile.rows[profile.ibLowRow].priceLow);
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = ibColor;
      ctx.fillRect(left, yTop, sessionWidth, Math.max(1, yBottom - yTop));
      ctx.globalAlpha = 1;
    }
    if (showSingles && profile.singlePrintRows.length > 0) {
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = singleColor;
      for (const r of profile.singlePrintRows) ctx.fillRect(left, rowTop(r), sessionWidth, cellH);
      ctx.globalAlpha = 1;
    }
    ctx.font = `600 ${fontPx}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    letters.forEach((row, r) => {
      if (row.length === 0) return;
      const yTop = zoomedPriceScale(profile.rows[r].priceHigh);
      if (yTop > priceHeight || yTop + cellH < 0) return;
      const kind = tpoCellKind(profile, r);
      const fill = kind === "poc" ? pocColor : kind === "value" ? valueColor : outsideColor;
      row.forEach((label, ci) => {
        const x = left + ci * cellW;
        ctx.fillStyle = fill;
        ctx.fillRect(x + gap / 2, yTop + gap / 2, Math.max(1, cellW - gap), Math.max(1, cellH - gap));
        if (showLetters) {
          ctx.fillStyle = kind === "poc" ? "#111827" : "#f3f4f6";
          ctx.fillText(label, x + cellW / 2, yTop + cellH / 2 + 0.5);
        }
      });
    });
    ctx.restore();

    // VAH, POC, VAL : pointillés sur la largeur de la période, valeur écrite à gauche, au-dessus de la ligne.
    const levels: [number, string][] = [
      [profile.rows[profile.vahRow].priceHigh, "VAH"],
      [(profile.rows[profile.pocRow].priceLow + profile.rows[profile.pocRow].priceHigh) / 2, "POC"],
      [profile.rows[profile.valRow].priceLow, "VAL"],
    ];
    ctx.save();
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = levelColor;
    ctx.fillStyle = levelColor;
    ctx.font = `600 10px ${style.fontFamily}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    for (const [price, name] of levels) {
      const y = Math.round(zoomedPriceScale(price)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(left, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
      if (sessionWidth > 60) ctx.fillText(`${name} ${formatLevel(price, rowSize)}`, left + 3, y - 2);
    }
    // « IB » en haut à droite de sa teinte, loin des valeurs VAH / POC / VAL écrites à gauche.
    if (showIb && profile.ibHighRow !== undefined && sessionWidth > 60) {
      ctx.fillStyle = ibColor;
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText("IB", x1 - 3, zoomedPriceScale(profile.rows[profile.ibHighRow].priceHigh) + 2);
    }
    ctx.restore();
  }
}
