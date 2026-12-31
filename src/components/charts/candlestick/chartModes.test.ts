import { describe, expect, it } from "vitest";
import {
  computeLineBreakBricks,
  computeRenkoBricks,
  computeTPOSessionProfiles,
  resolveRenkoBrickSize,
  tpoProfileKey,
  tpoSessionSlot,
  type TpoTradingSession,
} from "./chartModes";
import type { Candle } from "./interfaces/Candle.interface";

const day = (k: number) => new Date(Date.UTC(2026, 0, 5 + k));
const closes = (list: number[]): Candle[] => list.map((c, k) => ({ date: day(k), open: c, high: c, low: c, close: c }));
const shape = (bricks: { open: number; close: number; direction: number }[]) => bricks.map((b) => [b.open, b.close, b.direction]);

describe("Renko : règle standard", () => {
  it("un repli d'une brique ne renverse pas ; il en faut deux, et la brique de renversement part du bas de la dernière", () => {
    // Départ 100, briques de 10 : 110, 120 en hausse ; 109 = une brique sous 120 → rien ; 99 = deux briques → renversement.
    const bricks = computeRenkoBricks(closes([100, 111, 121, 109, 105, 99]), 10);
    expect(shape(bricks)).toEqual([
      [100, 110, 1],
      [110, 120, 1],
      [110, 100, -1],
    ]);
    expect(bricks[2].endIndex).toBe(5);
  });

  it("continue d'une brique dans le même sens, plusieurs briques sur une même bougie", () => {
    const bricks = computeRenkoBricks(closes([100, 135]), 10);
    expect(shape(bricks)).toEqual([
      [100, 110, 1],
      [110, 120, 1],
      [120, 130, 1],
    ]);
    expect(bricks.every((b) => b.endIndex === 1)).toBe(true);
  });

  it("renverse une baisse vers le haut seulement à deux briques du bas", () => {
    const bricks = computeRenkoBricks(closes([100, 89, 79, 89, 95, 101]), 10);
    // 89 → 100..90 ; 79 → 90..80 ; 89 et 95 : moins de deux briques au-dessus de 80 ; 101 ≥ 90 + 10 → 90..100.
    expect(shape(bricks)).toEqual([
      [100, 90, -1],
      [90, 80, -1],
      [90, 100, 1],
    ]);
  });

  it("taille fixe : la valeur réglée, en prix ; vide ou invalide : l'ATR", () => {
    const data: Candle[] = Array.from({ length: 40 }, (_, k) => ({ date: day(k), open: 100 + k, high: 102 + k, low: 99 + k, close: 101 + k }));
    expect(resolveRenkoBrickSize(data, { boxMode: "fixed", boxSize: 2.5 })).toBe(2.5);
    const atr = resolveRenkoBrickSize(data, { atrPeriod: 14 });
    expect(atr).toBeGreaterThan(0);
    expect(resolveRenkoBrickSize(data, { boxMode: "fixed" })).toBe(atr);
    expect(resolveRenkoBrickSize(data, { boxMode: "fixed", boxSize: -3 })).toBe(atr);
    expect(resolveRenkoBrickSize(data, { boxMode: "atr", boxSize: 2.5, atrPeriod: 14 })).toBe(atr);
  });

  it("taille fixe minuscule relevée à amplitude ÷ 5000 (pas de million de briques)", () => {
    const data = closes([100, 200]);
    expect(resolveRenkoBrickSize(data, { boxMode: "fixed", boxSize: 0.0001 })).toBeCloseTo(100 / 5000);
  });

  it("source plus haut / plus bas : une mèche suffit, lue dans l'ordre de la bougie", () => {
    const candles: Candle[] = [
      { date: day(0), open: 100, high: 100, low: 100, close: 100 },
      // Haussière : plus bas 98 puis plus haut 112 → une brique 100..110 (la clôture seule, 105, n'en donnerait pas).
      { date: day(1), open: 101, high: 112, low: 98, close: 105 },
    ];
    expect(shape(computeRenkoBricks(candles, 10, "close"))).toEqual([]);
    expect(shape(computeRenkoBricks(candles, 10, "hl"))).toEqual([[100, 110, 1]]);
    // Baissière qui touche les deux côtés : plus haut d'abord (rien au-delà de 120), puis plus bas 89 → renversement 100..90.
    const more: Candle[] = [...candles, { date: day(2), open: 108, high: 118, low: 89, close: 95 }];
    expect(shape(computeRenkoBricks(more, 10, "hl"))).toEqual([
      [100, 110, 1],
      [100, 90, -1],
    ]);
  });
});

describe("Line Break : règle standard", () => {
  it("prolonge sur un nouvel extrême, ignore les clôtures intermédiaires, renverse sous le plus bas des N dernières lignes", () => {
    // 100 → 105 → 110 → 115 : trois lignes haussières ; 112 : ignorée ; 104 : au-dessus de 100 (plus bas des 3) → rien ;
    // 99 : sous 100 → ligne baissière depuis le bas de la dernière ligne (110), jusqu'à 99.
    const lines = computeLineBreakBricks(closes([100, 105, 110, 115, 112, 104, 99]), 3);
    expect(shape(lines)).toEqual([
      [100, 105, 1],
      [105, 110, 1],
      [110, 115, 1],
      [110, 99, -1],
    ]);
    expect(lines[3].startIndex).toBe(3);
    expect(lines[3].endIndex).toBe(6);
  });

  it("le nombre de lignes réglé change le seuil de renversement", () => {
    const series = [100, 105, 110, 115, 107];
    // N = 2 : plus bas des 2 dernières lignes = 105 → 107 ne renverse pas ; N = 1 (minimum du réglage : 2, ici le calcul
    // seul) → 110 → renverse.
    expect(computeLineBreakBricks(closes(series), 2).length).toBe(3);
    expect(shape(computeLineBreakBricks(closes(series), 1)).at(-1)).toEqual([110, 107, -1]);
  });

  it("compte les N dernières lignes quel que soit leur sens pour renverser à nouveau", () => {
    // Hausse 100→110→120, renversement à 95 (ligne 110→95), puis 118 : sous 120, le plus haut des 3 dernières → rien ;
    // 121 → renversement haussier depuis le haut de la ligne baissière (110).
    const lines = computeLineBreakBricks(closes([100, 110, 120, 95, 118, 121]), 3);
    expect(shape(lines)).toEqual([
      [100, 110, 1],
      [110, 120, 1],
      [110, 95, -1],
      [110, 121, 1],
    ]);
  });

  it("moins de N lignes : toutes celles qui existent comptent", () => {
    const lines = computeLineBreakBricks(closes([100, 110, 99]), 3);
    expect(shape(lines)).toEqual([
      [100, 110, 1],
      [100, 99, -1],
    ]);
  });

  it("une première clôture égale au départ ne trace pas de ligne de hauteur nulle", () => {
    const lines = computeLineBreakBricks(closes([100, 100, 104]), 3);
    expect(shape(lines)).toEqual([[100, 104, 1]]);
    expect(lines[0].startIndex).toBe(0);
  });
});

const NY: TpoTradingSession = { timeZone: "America/New_York", open: "09:30", close: "16:00" };
const FX: TpoTradingSession = { timeZone: "America/New_York", open: "17:00", close: "17:00" };
const CRYPTO: TpoTradingSession = { timeZone: "UTC", open: "00:00", close: "24:00", alwaysOpen: true };
const bar = (iso: string, low: number, high: number): Candle => ({ date: new Date(iso), open: low, high, low, close: high });

/** Bougies de 30 min de `fromIso` (UTC) pendant `count` tranches, prix qui montent d'un cran à chaque bougie. */
function series(fromIso: string, count: number, step = 30): Candle[] {
  const t0 = new Date(fromIso).getTime();
  return Array.from({ length: count }, (_, k) => bar(new Date(t0 + k * step * 60_000).toISOString(), 100 + k, 101 + k));
}

describe("TPO : séances de cotation", () => {
  it("action à New York : 9:30–16:00 heure locale (heure d'hiver : 14:30–21:00 UTC), le reste hors séance", () => {
    expect(tpoSessionSlot(Date.parse("2026-12-08T14:30:00Z"), 30, NY)).toEqual({ day: expect.any(Number), minuteInSession: 0, inSession: true });
    expect(tpoSessionSlot(Date.parse("2026-12-08T20:30:00Z"), 30, NY).inSession).toBe(true);
    expect(tpoSessionSlot(Date.parse("2026-12-08T21:00:00Z"), 30, NY).inSession).toBe(false);
    expect(tpoSessionSlot(Date.parse("2026-12-08T13:00:00Z"), 30, NY).inSession).toBe(false);
    // Bougie d'une heure de 9:00 : recouvre l'ouverture, comptée dès la première lettre.
    expect(tpoSessionSlot(Date.parse("2026-12-08T14:00:00Z"), 60, NY)).toMatchObject({ minuteInSession: 0, inSession: true });
    // Heure d'été (juillet) : 9:30 New York = 13:30 UTC.
    expect(tpoSessionSlot(Date.parse("2026-07-08T13:30:00Z"), 30, NY).minuteInSession).toBe(0);
  });

  it("un profil par séance régulière, pas par jour calendaire de Paris ; les bougies hors séance n'y entrent pas", () => {
    // Deux jours de bougies 24 h / 24 (CFD) : 96 bougies de 30 min à partir du 8 décembre 0:00 UTC.
    const candles = series("2026-12-08T00:00:00Z", 96);
    const profiles = computeTPOSessionProfiles(candles, 1, 30, "letters52", 0.7, { rowSize: 1, session: NY });
    expect(profiles).toHaveLength(2);
    // 14:30 UTC = bougie 29 ; 20:30 UTC = bougie 41 (13 tranches : A à M).
    expect(profiles[0].startIndex).toBe(29);
    expect(profiles[0].endIndex).toBe(41);
    expect(profiles[0].blocks.map((b) => b.label).join("")).toBe("ABCDEFGHIJKLM");
    expect(profiles[1].startIndex).toBe(48 + 29);
  });

  it("première lettre à l'ouverture de la séance, pas à la première bougie : une tranche manquante saute sa lettre", () => {
    const candles = ["15:00", "15:30", "16:30", "17:00", "17:30"].map((h) => bar(`2026-12-08T${h}:00Z`, 10, 11));
    const [p] = computeTPOSessionProfiles(candles, 1, 30, "letters", 0.7, { rowSize: 1, session: NY });
    // 10:00 New York = tranche B ; 10:30 = C ; 11:00 manque ; 11:30 = E…
    expect(p.blocks.map((b) => b.label)).toEqual(["B", "C", "E", "F", "G"]);
  });

  it("devise : séance de 17:00 à 17:00 New York ; la soirée appartient au jour de bourse suivant", () => {
    const slotEvening = tpoSessionSlot(Date.parse("2026-12-08T22:00:00Z"), 30, FX); // 17:00 New York le 8
    const slotMorning = tpoSessionSlot(Date.parse("2026-12-09T15:00:00Z"), 30, FX); // 10:00 New York le 9
    expect(slotEvening.inSession && slotMorning.inSession).toBe(true);
    expect(slotEvening.day).toBe(slotMorning.day);
    expect(slotEvening.minuteInSession).toBe(0);
    expect(tpoSessionSlot(Date.parse("2026-12-08T21:30:00Z"), 30, FX).day).toBe(slotEvening.day - 1);
    // 48 bougies de 30 min à partir de 22:00 UTC : un seul profil, A à v (letters52).
    const profiles = computeTPOSessionProfiles(series("2026-12-08T22:00:00Z", 48), 1, 30, "letters52", 0.7, { rowSize: 1, session: FX });
    expect(profiles).toHaveLength(1);
    expect(profiles[0].blocks).toHaveLength(48);
    expect(profiles[0].blocks[0].label).toBe("A");
  });

  it("cryptomonnaie : 24 h de minuit à minuit UTC", () => {
    const profiles = computeTPOSessionProfiles(series("2026-12-08T12:00:00Z", 48), 1, 30, "letters52", 0.7, { rowSize: 1, session: CRYPTO });
    expect(profiles.map((p) => [p.startIndex, p.endIndex])).toEqual([
      [0, 23],
      [24, 47],
    ]);
    // 12:00 UTC = 25e tranche (Y) ; minuit = A.
    expect(profiles[0].blocks[0].label).toBe("Y");
    expect(profiles[1].blocks[0].label).toBe("A");
  });

  it("clé de profil : null hors séance, la même pour toute une séance", () => {
    const a = tpoProfileKey(new Date("2026-12-08T14:30:00Z"), 30, "session", NY);
    expect(a).not.toBeNull();
    expect(tpoProfileKey(new Date("2026-12-08T20:30:00Z"), 30, "session", NY)).toBe(a);
    expect(tpoProfileKey(new Date("2026-12-08T22:00:00Z"), 30, "session", NY)).toBeNull();
    expect(tpoProfileKey(new Date("2026-12-09T14:30:00Z"), 30, "week", NY)).toBe(tpoProfileKey(new Date("2026-12-08T14:30:00Z"), 30, "week", NY));
  });
});

describe("TPO : Initial Balance et single prints", () => {
  it("Initial Balance : les lignes de la première heure (2 lettres de 30 min)", () => {
    const candles = [
      bar("2026-12-08T14:30:00Z", 100, 103), // A : 100–103
      bar("2026-12-08T15:00:00Z", 102, 106), // B : 102–106
      bar("2026-12-08T15:30:00Z", 95, 104), // C : hors IB
    ];
    const [p] = computeTPOSessionProfiles(candles, 1, 30, "letters", 0.7, { rowSize: 1, session: NY });
    expect(p.rows[p.ibLowRow!].priceLow).toBe(100);
    // Ligne du haut de l'IB : celle qui porte 106 (la dernière, 105–106).
    expect(p.rows[p.ibHighRow!].priceHigh).toBe(106);
    expect(p.ibHighRow).toBe(p.rows.length - 1);
    // Lettres de 15 min : la première heure = 4 lettres.
    const quarter = [0, 15, 30, 45, 60].map((m, k) => bar(new Date(Date.parse("2026-12-08T14:30:00Z") + m * 60_000).toISOString(), 100 + k * 2, 101 + k * 2));
    const [q] = computeTPOSessionProfiles(quarter, 1, 15, "letters", 0.7, { rowSize: 1, session: NY });
    // A à D : 100–107 ; la cinquième lettre (108–109) n'en fait pas partie.
    expect(q.rows[q.ibHighRow!].priceHigh).toBe(108);
    expect(q.ibHighRow).toBeLessThan(q.rows.length - 1);
    // Profil d'une semaine : pas d'Initial Balance.
    const [w] = computeTPOSessionProfiles(candles, 1, 30, "letters", 0.7, { rowSize: 1, session: NY, period: "week" });
    expect(w.ibLowRow).toBeUndefined();
  });

  it("single prints : les lignes touchées par une seule lettre", () => {
    const candles = [
      bar("2026-12-08T14:30:00Z", 100, 102), // A : lignes 100, 101, 102
      bar("2026-12-08T15:00:00Z", 101, 102), // B : lignes 101, 102
      bar("2026-12-08T15:30:00Z", 102, 105), // C : lignes 102 à 104 (105 est le haut de la dernière ligne)
    ];
    const [p] = computeTPOSessionProfiles(candles, 1, 30, "letters", 0.7, { rowSize: 1, session: NY });
    const prices = p.singlePrintRows.map((r) => p.rows[r].priceLow);
    expect(prices).toEqual([100, 103, 104]);
    // Une seule lettre : pas de single print.
    const [one] = computeTPOSessionProfiles([candles[0]], 1, 30, "letters", 0.7, { rowSize: 1, session: NY });
    expect(one.singlePrintRows).toEqual([]);
  });

  it("garde POC et zone de valeur", () => {
    const candles = [bar("2026-12-08T14:30:00Z", 100, 104), bar("2026-12-08T15:00:00Z", 101, 103), bar("2026-12-08T15:30:00Z", 102, 102.5)];
    const [p] = computeTPOSessionProfiles(candles, 1, 30, "letters", 0.7, { rowSize: 1, session: NY });
    expect(p.rows[p.pocRow].priceLow).toBe(102);
    expect(p.valRow).toBeLessThanOrEqual(p.pocRow);
    expect(p.vahRow).toBeGreaterThanOrEqual(p.pocRow);
  });

  it("bougies d'un jour avec une séance régulière : autant de lettres que la séance (13 pour 6 h 30)", () => {
    const daily: Candle[] = [0, 1, 2].map((k) => ({ date: day(k), open: 100, high: 110, low: 95, close: 108 }));
    const profiles = computeTPOSessionProfiles(daily, 12, 30, "letters", 0.7, { session: NY });
    expect(profiles).toHaveLength(3);
    expect(profiles[0].blocks.map((b) => b.label).join("")).toBe("ABCDEFGHIJKLM");
  });
});
