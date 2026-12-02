import { describe, expect, it } from "vitest";
import { sessionExtrapolation } from "./sessionExtrapolation";
import type { Candle } from "./interfaces/Candle.interface";

const MIN = 60_000;
const DAY = 86_400_000;

/** Bougies d'un CFD d'indice : du lundi au vendredi, cotation de 00:00 à 22:00 UTC. */
function series(fromIso: string, toIso: string, stepMs: number, sundayEvening = false): Candle[] {
  const out: Candle[] = [];
  for (let t = Date.parse(fromIso); t <= Date.parse(toIso); t += stepMs) {
    const d = new Date(t);
    const tod = t - Math.floor(t / DAY) * DAY;
    // Réouverture du dimanche soir (23:00 UTC), comme un CFD.
    if (sundayEvening && d.getUTCDay() === 0 && tod >= 23 * 3_600_000) {
      out.push({ date: d, open: 1, high: 1, low: 1, close: 1 });
      continue;
    }
    if (d.getUTCDay() === 0 || d.getUTCDay() === 6) continue;
    if (tod >= 22 * 3_600_000) continue;
    out.push({ date: d, open: 1, high: 1, low: 1, close: 1 });
  }
  return out;
}

/** Même calcul que `indexForDate` du graphique : rang dans les bougies, extrapolé au-delà. */
function indexForDate(data: Candle[], spacing: number, date: number): number {
  const s = sessionExtrapolation(data, spacing);
  const first = data[0].date.getTime();
  const last = data[data.length - 1].date.getTime();
  if (date < first) return s.barsBetween(first, date);
  if (date > last) return data.length - 1 + s.barsBetween(last, date);
  const i = data.findIndex((c) => c.date.getTime() >= date);
  return i;
}

/** Prix d'une droite (ancres date / prix) à une date : droite tracée dans l'espace des bougies, comme le graphique. */
function priceAt(data: Candle[], spacing: number, a: [string, number], b: [string, number], at: string): number {
  const ia = indexForDate(data, spacing, Date.parse(a[0]));
  const ib = indexForDate(data, spacing, Date.parse(b[0]));
  const ix = indexForDate(data, spacing, Date.parse(at));
  return a[1] + ((b[1] - a[1]) * (ix - ia)) / (ib - ia);
}

describe("sessionExtrapolation : une droite garde le même prix quelle que soit l'unité de temps", () => {
  const anchorA: [string, number] = ["2026-11-24T10:00:00Z", 27000];
  const anchorB: [string, number] = ["2026-11-27T10:00:00Z", 27200];
  const at = "2026-12-01T21:00:00Z";
  // 15 minutes : trois semaines d'historique, les deux ancres sont dans les bougies.
  const m15 = series("2026-11-09T00:00:00Z", "2026-12-01T21:45:00Z", 15 * MIN);
  // 1 minute : un seul jour d'historique, les deux ancres sont avant la première bougie.
  const m1 = series("2026-12-01T00:00:00Z", "2026-12-01T21:59:00Z", MIN);

  it("1 minute et 15 minutes donnent le même prix à la même date", () => {
    const p15 = priceAt(m15, 15 * MIN, anchorA, anchorB, at);
    const p1 = priceAt(m1, MIN, anchorA, anchorB, at);
    expect(Math.abs(p1 - p15)).toBeLessThan(1);
  });

  it("réouverture du dimanche soir : le samedi reste fermé", () => {
    const m15s = series("2026-11-09T00:00:00Z", "2026-12-01T21:45:00Z", 15 * MIN, true);
    const m1s = series("2026-12-01T00:00:00Z", "2026-12-01T21:59:00Z", MIN, true);
    const p15 = priceAt(m15s, 15 * MIN, anchorA, anchorB, at);
    const p1 = priceAt(m1s, MIN, anchorA, anchorB, at);
    // Seule l'heure du dimanche soir, inconnue d'un historique d'un jour, reste en écart.
    expect(Math.abs(p1 - p15)).toBeLessThan(5);
  });

  it("l'extrapolation calendaire d'avant (nuits et week-end comptés) s'en écartait nettement", () => {
    const p15 = priceAt(m15, 15 * MIN, anchorA, anchorB, at);
    const first = m1[0].date.getTime();
    const last = m1[m1.length - 1].date.getTime();
    const idx = (d: number) => (d < first ? (d - first) / MIN : d > last ? m1.length - 1 + (d - last) / MIN : m1.findIndex((c) => c.date.getTime() >= d));
    const ia = idx(Date.parse(anchorA[0]));
    const ib = idx(Date.parse(anchorB[0]));
    const old = anchorA[1] + ((anchorB[1] - anchorA[1]) * (idx(Date.parse(at)) - ia)) / (ib - ia);
    expect(Math.abs(old - p15)).toBeGreaterThan(20);
  });

  it("dateAfter est l'inverse de barsBetween, dans les deux sens et à travers un week-end", () => {
    const s = sessionExtrapolation(m1, MIN);
    const from = m1[0].date.getTime();
    for (const iso of ["2026-11-27T10:00:00Z", "2026-11-24T03:17:00Z", "2026-12-04T15:30:00Z", "2026-12-08T01:00:00Z"]) {
      const bars = s.barsBetween(from, Date.parse(iso));
      expect(Math.abs(s.dateAfter(from, bars) - Date.parse(iso))).toBeLessThan(MIN);
    }
  });

  it("au-delà d'un jour par bougie : temps calendaire, comme avant", () => {
    const weekly: Candle[] = [0, 1, 2].map((k) => ({ date: new Date(Date.parse("2026-11-02T00:00:00Z") + k * 7 * DAY), open: 1, high: 1, low: 1, close: 1 }));
    const s = sessionExtrapolation(weekly, 7 * DAY);
    expect(s.barsBetween(0, 14 * DAY)).toBe(2);
  });
});
