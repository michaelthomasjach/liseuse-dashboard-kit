import { describe, expect, it } from "vitest";
import type { Candle } from "./interfaces/Candle.interface";
import type { Indicator } from "./interfaces/Indicator.interface";
import {
  CANDLE_DETECTION_PATTERNS,
  type CandleDetectionPattern,
  candleDetectionSettingsOf,
  candleMatchesOf,
  computeCandleDetectionValues,
  detectCandlesAt,
  precedingTrend,
  upgradeLegacyIndicators,
} from "./candleDetection";

const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i));
/** Une bougie [ouverture, plus haut, plus bas, clôture]. */
type Ohlc = [number, number, number, number];
const candles = (rows: Ohlc[]): Candle[] => rows.map(([open, high, low, close], i) => ({ date: day(i), open, high, low, close }));

/** Cinq bougies de tendance avant la figure : petites bougies qui montent (ou descendent) de 2 par bougie. */
function trend(dir: "up" | "down", from = 100, n = 5): Ohlc[] {
  const s = dir === "up" ? 2 : -2;
  return Array.from({ length: n }, (_, k) => {
    const o = from + k * s;
    const c = o + s;
    return [o, Math.max(o, c) + 0.5, Math.min(o, c) - 0.5, c] as Ohlc;
  });
}

const base = { id: "cdl", kind: "candleDetection", period: 0 } as Indicator;
/** Toutes les figures activées (le doji simple compris), seuils par défaut. */
const allOn = candleDetectionSettingsOf({ ...base, cdlPatterns: Object.fromEntries(CANDLE_DETECTION_PATTERNS.map((p) => [p.id, true])) });

/** Les figures qui se terminent sur la dernière bougie. */
function last(rows: Ohlc[], settings = allOn): CandleDetectionPattern[] {
  const data = candles(rows);
  return detectCandlesAt(data, data.length - 1, settings).map((f) => f.type);
}

describe("candleDetection : une bougie", () => {
  it("doji simple : corps nul, mèches équilibrées", () => {
    expect(last([[100, 105, 95, 100.2]])).toEqual(["doji"]);
  });
  it("doji libellule : longue mèche basse, rien au-dessus", () => {
    expect(last([[100, 100.2, 90, 100.1]])).toEqual(["dragonflyDoji"]);
  });
  it("doji pierre tombale : longue mèche haute, rien en dessous", () => {
    expect(last([[100, 110, 99.9, 100.1]])).toEqual(["gravestoneDoji"]);
  });
  it("marteau après une baisse", () => {
    expect(last([...trend("down"), [88, 89.2, 84, 89]])).toContain("hammer");
  });
  it("pendu : la même bougie après une hausse", () => {
    expect(last([...trend("up"), [112, 113.2, 108, 113]])).toContain("hangingMan");
  });
  it("marteau inversé après une baisse", () => {
    expect(last([...trend("down"), [88, 93, 87.8, 89]])).toContain("invertedHammer");
  });
  it("étoile filante après une hausse", () => {
    expect(last([...trend("up"), [113, 118, 111.8, 112]])).toContain("shootingStar");
  });
  it("même silhouette sans tendance : ni marteau, ni pendu", () => {
    const flat: Ohlc[] = Array.from({ length: 5 }, () => [100, 101, 99, 100.5]);
    const found = last([...flat.map((r, k) => (k % 2 ? r : ([100.5, 101, 99, 100] as Ohlc))), [99.6, 100.8, 96, 100.6]]);
    expect(found).not.toContain("hammer");
    expect(found).not.toContain("hangingMan");
  });
  it("une grande bougie pleine n'est ni doji ni marteau", () => {
    const found = last([[90, 100.5, 89.5, 100]]);
    expect(found).toEqual([]);
  });
});

describe("candleDetection : deux bougies", () => {
  it("avalement haussier", () => {
    expect(last([...trend("down"), [92, 92.5, 89.5, 90], [89.5, 93, 89, 92.8]])).toContain("bullishEngulfing");
  });
  it("avalement baissier", () => {
    expect(last([...trend("up"), [110, 112.5, 109.5, 112], [112.5, 113, 108.5, 109]])).toContain("bearishEngulfing");
  });
  it("harami haussier", () => {
    expect(last([...trend("down"), [100, 100.5, 89.5, 90], [93, 95.5, 92.5, 95]])).toContain("bullishHarami");
  });
  it("harami baissier", () => {
    expect(last([...trend("up"), [100, 110.5, 99.5, 110], [107, 107.5, 104.5, 105]])).toContain("bearishHarami");
  });
  it("pas de harami quand la 2e bougie est de la même couleur", () => {
    expect(last([...trend("down"), [100, 100.5, 89.5, 90], [95, 95.5, 92.5, 93]])).not.toContain("bullishHarami");
  });
  it("pénétrante", () => {
    expect(last([...trend("down"), [100, 100.5, 89.5, 90], [88, 97, 87.5, 96.5]])).toContain("piercingLine");
  });
  it("couverture en nuage noir", () => {
    expect(last([...trend("up"), [100, 110.5, 99.5, 110], [112, 112.5, 103, 103.5]])).toContain("darkCloudCover");
  });
  it("une pénétrante qui ne passe pas le milieu du corps n'en est pas une", () => {
    expect(last([...trend("down"), [100, 100.5, 89.5, 90], [88, 94, 87.5, 93.5]])).not.toContain("piercingLine");
  });
});

describe("candleDetection : trois bougies", () => {
  it("étoile du matin", () => {
    expect(last([...trend("down"), [100, 100.5, 89.5, 90], [89, 89.8, 87.5, 88.5], [90, 97.5, 89.5, 97]])).toContain("morningStar");
  });
  it("étoile du soir", () => {
    expect(last([...trend("up"), [100, 110.5, 99.5, 110], [111, 112.5, 110.2, 111.5], [110, 110.5, 102.5, 103]])).toContain("eveningStar");
  });
  it("bébé abandonné haussier : remplace l'étoile du matin", () => {
    const found = last([...trend("down"), [100, 100.5, 89.5, 90], [87, 87.8, 86.2, 87.05], [90, 97.5, 89, 97]]);
    expect(found).toContain("bullishAbandonedBaby");
    expect(found).not.toContain("morningStar");
  });
  it("bébé abandonné baissier", () => {
    expect(last([...trend("up"), [100, 110.5, 99.5, 110], [113, 113.8, 112.2, 113.05], [110, 111, 102.5, 103]])).toContain("bearishAbandonedBaby");
  });
  it("sans écart, le doji du milieu fait une étoile, pas un bébé abandonné", () => {
    const found = last([...trend("down"), [100, 100.5, 89.5, 90], [89, 90, 88, 89.05], [90, 97.5, 89, 97]]);
    expect(found).not.toContain("bullishAbandonedBaby");
    expect(found).toContain("morningStar");
  });
  it("trois soldats blancs", () => {
    expect(last([...trend("down"), [90, 94.2, 89.8, 94], [92, 98.2, 91.8, 98], [96, 102.2, 95.8, 102]])).toContain("threeWhiteSoldiers");
  });
  it("trois corbeaux noirs", () => {
    expect(last([...trend("up"), [110, 110.2, 105.8, 106], [108, 108.2, 101.8, 102], [104, 104.2, 97.8, 98]])).toContain("threeBlackCrows");
  });
  it("pas de soldats si une bougie ouvre hors du corps de la précédente", () => {
    expect(last([...trend("down"), [90, 94.2, 89.8, 94], [95, 99.2, 94.8, 99], [96, 102.2, 95.8, 102]])).not.toContain("threeWhiteSoldiers");
  });
});

describe("candleDetection : réglages", () => {
  it("le doji simple est masqué par défaut, les autres figures affichées", () => {
    const def = candleDetectionSettingsOf(base);
    expect(def.enabled.has("doji")).toBe(false);
    expect(def.enabled.has("dragonflyDoji")).toBe(true);
    expect(def.enabled.size).toBe(CANDLE_DETECTION_PATTERNS.length - 1);
    expect(computeCandleDetectionValues(candles([[100, 105, 95, 100.2]]), def)).toEqual([null]);
  });
  it("une figure décochée n'est plus marquée", () => {
    const rows: Ohlc[] = [...trend("down"), [92, 92.5, 89.5, 90], [89.5, 93, 89, 92.8]];
    const off = candleDetectionSettingsOf({ ...base, cdlPatterns: { bullishEngulfing: false } });
    const values = computeCandleDetectionValues(candles(rows), off);
    expect(values.some((v) => v && candleMatchesOf(v).some((m) => m.type === "bullishEngulfing"))).toBe(false);
  });
  it("le seuil du doji est réglable", () => {
    const rows: Ohlc[] = [[100, 105, 95, 101.5]]; // corps = 15 % de l'amplitude
    expect(last(rows)).toEqual([]);
    expect(last(rows, candleDetectionSettingsOf({ ...base, cdlDojiBodyPercent: 20, cdlPatterns: { doji: true } }))).toEqual(["doji"]);
  });
  it("plusieurs figures sur la même bougie : la première dans la valeur, les autres dans `more`", () => {
    // Harami haussier dont la 2e bougie est aussi un marteau... en tendance baissière : un harami et un marteau.
    const rows: Ohlc[] = [...trend("down", 120), [110, 110.5, 99.5, 100], [104, 104.6, 101, 104.5]];
    const v = computeCandleDetectionValues(candles(rows), allOn).at(-1)!;
    expect(v).not.toBeNull();
    const types = candleMatchesOf(v).map((m) => m.type);
    expect(types[0]).toBe("bullishHarami");
    expect(types).toContain("hammer");
    expect(v.spanIndex).toBe(rows.length - 2);
  });
  it("tendance : sens des N bougies précédentes", () => {
    const data = candles([...trend("up"), [0, 0, 0, 0]]);
    expect(precedingTrend(data, 5, 5)).toBe("up");
    expect(precedingTrend(data, 3, 5)).toBe("flat");
    expect(precedingTrend(candles([...trend("down"), [0, 0, 0, 0]]), 5, 5)).toBe("down");
  });
  it("chaque figure a un nom et un tag dans les trois langues", () => {
    for (const p of CANDLE_DETECTION_PATTERNS) {
      for (const lang of ["fr", "en", "es"] as const) {
        expect(p.names[lang].length).toBeGreaterThan(0);
        expect(p.tags[lang].length).toBeGreaterThan(0);
      }
    }
  });
});

describe("candleDetection : portée et fusion de « Bougies »", () => {
  // Avalement haussier à l'index 6, puis une bougie neutre sans figure à l'index 7.
  const rows: Ohlc[] = [...trend("down"), [92, 92.5, 89.5, 90], [89.5, 93, 89, 92.8], [93, 96, 92, 95]];

  it("par défaut, seule la dernière bougie est examinée", () => {
    const def = candleDetectionSettingsOf(base);
    expect(def.scope).toBe("last");
    expect(computeCandleDetectionValues(candles(rows), def).every((v) => v === null)).toBe(true);
    const v = computeCandleDetectionValues(candles(rows.slice(0, 7)), def).at(-1);
    expect(v && candleMatchesOf(v).map((m) => m.type)).toContain("bullishEngulfing");
  });
  it("portée « last » avec une date limite : la bougie de cette date", () => {
    const values = computeCandleDetectionValues(candles(rows), candleDetectionSettingsOf({ ...base, recognitionDateLimit: day(6) }));
    expect(values.findIndex((v) => v !== null)).toBe(6);
    expect(values.filter((v) => v !== null)).toHaveLength(1);
  });
  it("portée « all » : tout l'historique", () => {
    const values = computeCandleDetectionValues(candles(rows), candleDetectionSettingsOf({ ...base, cdlScope: "all" }));
    expect(values[6] && candleMatchesOf(values[6]).map((m) => m.type)).toContain("bullishEngulfing");
  });
  it("trois à l'intérieur haussier et baissier", () => {
    expect(last([...trend("down"), [100, 100.5, 89.5, 90], [92, 96, 91.5, 95], [95, 102, 94.5, 101]])).toContain("threeInsideUp");
    expect(last([...trend("up"), [100, 110.5, 99.5, 110], [108, 108.5, 104, 105], [105, 105.5, 98, 99]])).toContain("threeInsideDown");
  });
  it("un ancien indicateur « Bougies » devient une Détection limitée à la dernière bougie", () => {
    const limit = day(3);
    const old = { id: "recognition-1", kind: "candleRecognition", period: 0, recognitionDateLimit: limit, color: "#f00" } as Indicator;
    const [upgraded] = upgradeLegacyIndicators([old]);
    expect(upgraded).toMatchObject({ id: "recognition-1", kind: "candleDetection", cdlScope: "last", recognitionDateLimit: limit, color: "#f00" });
    const list = [base];
    expect(upgradeLegacyIndicators(list)).toBe(list);
  });
});
