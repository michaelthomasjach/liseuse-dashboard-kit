import { afterEach, describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SymbolProfilePanel } from "./SymbolProfilePanel";
import { currentSymbolProfile } from "./currentSymbolProfile";
import { setIndicatorLanguage } from "../candlestick/indicatorLanguage";
import { CandlestickChart } from "../CandlestickChart";
import { EarningsDotChart } from "../EarningsDotChart";
import { numberFormat } from "../../../theme/numberFormat";
import type { CandlestickChartProps } from "../CandlestickChart";
import type { ReactElement } from "react";

/** Le cours et la variation du panneau d'information, tels qu'écrits dans le HTML rendu. */
function priceRow(html: string): { price: string; change: string } {
  const price = /symbol-profile-price">([^<]*)</.exec(html)?.[1] ?? "";
  const change = /symbol-profile-change">([^<]*)</.exec(html)?.[1] ?? "";
  return { price, change };
}

/** Espaces insécables (fines ou non) ramenées à une espace simple, pour comparer sans les distinguer. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

afterEach(() => setIndicatorLanguage("fr"));

describe("panneau d'information du symbole : cours au format du graphique", () => {
  it("écrit le cours et la variation au format français, avec les décimales de l'instrument", () => {
    setIndicatorLanguage("fr");
    const html = renderToStaticMarkup(
      <SymbolProfilePanel symbol="NQ" price={27467.6} change={-123.4} changePercent={-0.45} profile={undefined} />,
    );
    const row = priceRow(html);
    expect(plain(row.price)).toBe("27 467.60");
    expect(plain(row.change).trim()).toBe("−123.40");
    expect(html).not.toContain("27467.60");
  });

  it("suit la langue de l'interface en anglais", () => {
    setIndicatorLanguage("en");
    const row = priceRow(renderToStaticMarkup(<SymbolProfilePanel symbol="NQ" price={27467.6} change={5} changePercent={0.02} profile={undefined} />));
    expect(plain(row.price)).toBe("27 467.60");
    expect(row.change.trim()).toBe("+5.00");
  });

  it("prend le formateur de cours du graphique quand il est donné (mêmes décimales que la chart)", () => {
    setIndicatorLanguage("fr");
    const chartFormat = (v: number) => numberFormat("fr-FR", { minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(v);
    const row = priceRow(
      renderToStaticMarkup(<SymbolProfilePanel symbol="EURUSD" price={1.0612} change={0.0021} changePercent={0.2} formatPrice={chartFormat} profile={undefined} />),
    );
    expect(row.price).toBe("1.0612");
    expect(row.change.trim()).toBe("+0.0021");
  });

  it("reprend la prop formatPrice de la fenêtre suivie", () => {
    const formatPrice = (v: number) => `#${v}`;
    const panel = createElement(CandlestickChart, {
      symbol: "NQ",
      data: [
        { date: new Date(2026, 0, 1), open: 1, high: 2, low: 1, close: 2, volume: 0 },
        { date: new Date(2026, 0, 2), open: 2, high: 3, low: 2, close: 3, volume: 0 },
      ],
      formatPrice,
    }) as ReactElement<CandlestickChartProps>;
    const current = currentSymbolProfile(0, [panel], () => "NQ", undefined);
    expect(current.formatPrice).toBe(formatPrice);
    expect(current.price).toBe(3);
  });

  it("écrit les BPA du graphique des résultats au point décimal, dans toutes les langues", () => {
    setIndicatorLanguage("fr");
    const html = renderToStaticMarkup(
      <EarningsDotChart points={[{ date: "T1", estimateEps: 1.25, actualEps: 1.5 }, { date: "T2", estimateEps: 1.75 }]} />,
    );
    expect(html).toMatch(/>1\.\d\d</);
    expect(html).not.toMatch(/>\d,\d\d</);
  });
});
