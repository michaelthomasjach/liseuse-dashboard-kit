import { describe, expect, it } from "vitest";
import { computeDayQuote, computeOhlcReadout, resolveDayOpen } from "./formatting";

const bar = (iso: string, close: number) => ({ date: new Date(iso), open: close, high: close, low: close, close });

describe("computeOhlcReadout : variation depuis la clôture de la veille", () => {
  const intraday = [bar("2026-11-30T16:58:00", 100), bar("2026-11-30T16:59:00", 101), bar("2026-12-01T09:00:00", 99), bar("2026-12-01T09:01:00", 103)];

  it("en 1 min, compare la bougie en cours à la dernière clôture de la veille", () => {
    const r = computeOhlcReadout(intraday, null);
    expect(r.candle?.close).toBe(103);
    expect(r.delta).toBeCloseTo(2);
    expect(r.deltaPct).toBeCloseTo((2 / 101) * 100);
    expect(r.sign).toBe("+");
  });

  it("la clôture de la veille fournie par l'hôte passe avant pour la bougie en cours", () => {
    const r = computeOhlcReadout(intraday, null, 110);
    expect(r.delta).toBeCloseTo(-7);
    expect(r.sign).toBe("");
  });

  it("une bougie survolée se compare à la veille de son propre jour", () => {
    const r = computeOhlcReadout(intraday, 2, 110);
    expect(r.delta).toBeCloseTo(-2);
  });

  it("sans bougie d'un jour antérieur, prend la bougie précédente", () => {
    const r = computeOhlcReadout(intraday.slice(2), null);
    expect(r.delta).toBeCloseTo(4);
  });
});

describe("resolveDayOpen : ouverture de la bougie journalière", () => {
  const bars = [
    { date: new Date("2026-12-10T23:45:00"), open: 25900, high: 25950, low: 25890, close: 25930 },
    { date: new Date("2026-12-11T00:00:00"), open: 25922.5, high: 25940, low: 25910, close: 25935 },
  ];
  it("prend l'ouverture fournie par l'hôte en priorité", () => {
    expect(resolveDayOpen(bars, 25800)).toBe(25800);
  });
  it("revient à la première bougie du jour civil sans valeur fournie", () => {
    expect(resolveDayOpen(bars, null)).toBe(25922.5);
    expect(resolveDayOpen(bars, Number.NaN)).toBe(25922.5);
    expect(resolveDayOpen(bars)).toBe(25922.5);
  });
});

describe("computeDayQuote : bloc O / C / variation du jour", () => {
  const fmt = (v: number) => v.toFixed(2);
  const c = (iso: string, open: number, close: number) => ({ date: new Date(iso), open, high: Math.max(open, close), low: Math.min(open, close), close });
  // Veille close à 100 ; jour J : ouverture 102 (gap), puis 101, puis 104 (dernière, cachée en replay).
  const bars = [c("2026-12-10T21:55:00", 99, 100), c("2026-12-11T15:30:00", 102, 101), c("2026-12-11T15:35:00", 101, 104)];

  it("cas normal : O de l'hôte, C de la dernière bougie, variation depuis la clôture de la veille de l'hôte", () => {
    const q = computeDayQuote(bars, { lastIndex: 2, previousDayClose: 100, dayOpen: 102, format: fmt });
    expect(q).toMatchObject({ openText: "102.00", priceText: "104.00", changeText: "+4.00 (+4.00%)", changeUp: true, aboveOpen: true });
  });

  it("après un gap, C sous O avec une variation positive reste possible (choix de référence conservé)", () => {
    const q = computeDayQuote(bars.slice(0, 2), { lastIndex: 1, previousDayClose: 100, dayOpen: 102, format: fmt });
    expect(q).toMatchObject({ changeText: "+1.00 (+1.00%)", changeUp: true, aboveOpen: false });
  });

  it("replay : lit la bougie de la coupure, jamais les bougies cachées après elle", () => {
    const q = computeDayQuote(bars, { lastIndex: 1, format: fmt });
    expect(q).toMatchObject({ openText: "102.00", priceText: "101.00", changeText: "+1.00 (+1.00%)", aboveOpen: false });
  });

  it("bougies futures : un index au-delà des bougies réelles se borne à la dernière", () => {
    const q = computeDayQuote(bars, { lastIndex: 10, previousDayClose: 100, format: fmt });
    expect(q.priceText).toBe("104.00");
  });

  it("sans ouverture ni clôture de l'hôte : celles des bougies chargées (première bougie du jour, veille)", () => {
    const q = computeDayQuote(bars, { lastIndex: 2, format: fmt });
    expect(q).toMatchObject({ openText: "102.00", changeText: "+4.00 (+4.00%)" });
  });

  it("variation qui s'arrondit à zéro : « +0.00 » en vert, jamais « -0.00 » en rouge", () => {
    const q = computeDayQuote([c("2026-12-10T21:55:00", 99, 100), c("2026-12-11T15:30:00", 100, 99.998)], { lastIndex: 1, format: fmt });
    expect(q.changeText).toBe("+0.00 (+0.00%)");
    expect(q.changeUp).toBe(true);
  });

  it("cours égal à l'ouverture une fois arrondi : vert", () => {
    const q = computeDayQuote([c("2026-12-11T15:30:00", 100.004, 100.001)], { lastIndex: 0, format: fmt });
    expect(q.aboveOpen).toBe(true);
  });

  it("variation négative : signe moins et rouge, texte et couleur alignés", () => {
    const q = computeDayQuote(bars, { lastIndex: 2, previousDayClose: 105, format: fmt });
    expect(q.changeText).toBe("-1.00 (-0.95%)");
    expect(q.changeUp).toBe(false);
  });

  it("référence négative (taux, spread) : le pourcentage garde le signe de la variation", () => {
    const q = computeDayQuote([c("2026-12-11T15:30:00", -0.2, -0.1)], { lastIndex: 0, previousDayClose: -0.2, format: fmt });
    expect(q.changeText).toBe("+0.10 (+50.00%)");
  });

  it("aucune bougie : rien à afficher", () => {
    expect(computeDayQuote([], { lastIndex: -1, format: fmt }).changeText).toBeUndefined();
  });
});
