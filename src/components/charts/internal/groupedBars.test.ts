import { describe, expect, it } from "vitest";
import {
  autoGroupedBarPeriod,
  clampGroupedBarOffset,
  formatGroupedBarNumber,
  groupDatedSeries,
  groupedBarActiveSeries,
  groupedBarColor,
  groupedBarDelta,
  groupedBarGroupX,
  groupedBarHit,
  groupedBarLabelStep,
  groupedBarLayout,
  groupedBarNeutralHeight,
  groupedBarPeriodLabels,
  groupedBarPeriodOf,
  groupedBarValueDomain,
  groupedBarVisibleRange,
  inferGroupedBarFrequency,
  keepGroupedBarHover,
  resolveDeltaMode,
} from "./groupedBars";

const DAY = 86_400_000;
const at = (iso: string) => Date.parse(iso);

describe("regroupement par période", () => {
  it("donne la semaine ISO, le mois et le trimestre d'une parution", () => {
    expect(groupedBarPeriodOf(at("2026-12-31T13:30:00Z"), "week").key).toBe("2026-W53");
    expect(groupedBarPeriodOf(at("2027-01-04T13:30:00Z"), "week").key).toBe("2027-W01");
    expect(groupedBarPeriodOf(at("2026-01-01T00:00:00Z"), "week").key).toBe("2026-W01");
    expect(groupedBarPeriodOf(at("2026-12-10T13:30:00Z"), "month")).toEqual({ key: "2026-12", start: at("2026-12-01T00:00:00Z") });
    expect(groupedBarPeriodOf(at("2026-11-26T13:30:00Z"), "quarter")).toEqual({ key: "2026-Q4", start: at("2026-10-01T00:00:00Z") });
  });

  it("devine la fréquence d'une série à l'écart médian entre parutions", () => {
    const weekly = Array.from({ length: 10 }, (_, i) => at("2026-09-03T12:30:00Z") + i * 7 * DAY);
    const monthly = Array.from({ length: 10 }, (_, i) => Date.UTC(2026, i, 12));
    const quarterly = Array.from({ length: 6 }, (_, i) => Date.UTC(2025, i * 3, 28));
    const fomc = [Date.UTC(2026, 0, 28), Date.UTC(2026, 2, 18), Date.UTC(2026, 4, 6), Date.UTC(2026, 5, 17), Date.UTC(2026, 6, 29)];
    expect(inferGroupedBarFrequency(weekly)).toBe("weekly");
    expect(inferGroupedBarFrequency(monthly)).toBe("monthly");
    expect(inferGroupedBarFrequency(quarterly)).toBe("quarterly");
    expect(inferGroupedBarFrequency(fomc)).toBe("monthly");
    expect(inferGroupedBarFrequency([1])).toBe("irregular");
  });

  it("choisit le mois sauf si toutes les séries sont hebdomadaires ou trimestrielles", () => {
    expect(autoGroupedBarPeriod(["monthly", "weekly", "quarterly"])).toBe("month");
    expect(autoGroupedBarPeriod(["weekly", "weekly"])).toBe("week");
    expect(autoGroupedBarPeriod(["quarterly"])).toBe("quarter");
    expect(autoGroupedBarPeriod(["monthly", "monthly", "weekly"])).toBe("month");
    expect(autoGroupedBarPeriod([])).toBe("month");
  });

  it("garde la dernière parution d'une période, avec le nombre et la moyenne", () => {
    const claims = [220, 230, 210, 240].map((value, i) => ({ time: at("2026-11-05T13:30:00Z") + i * 7 * DAY, value }));
    const cpi = [{ time: at("2026-11-13T13:30:00Z"), value: 2.9 }, { time: at("2026-12-10T13:30:00Z"), value: 3.1 }];
    const groups = groupDatedSeries([{ id: "claims", points: claims }, { id: "cpi", points: cpi }], "month");
    expect(groups.map((g) => g.key)).toEqual(["2026-11", "2026-12"]);
    expect(groups[0]!.values.claims).toEqual({ value: 240, time: claims[3]!.time, count: 4, mean: 225 });
    expect(groups[0]!.values.cpi!.value).toBe(2.9);
    expect(groups[1]!.values.claims).toBeUndefined();
    expect(groupDatedSeries([{ id: "claims", points: claims }], "week").length).toBe(4);
    expect(groupDatedSeries([{ id: "claims", points: claims }], "week", { limit: 2 }).map((g) => g.values.claims!.value)).toEqual([210, 240]);
  });

  it("libelle les périodes selon la langue", () => {
    expect(groupedBarPeriodLabels(at("2026-12-01T00:00:00Z"), "month", "fr")).toEqual({ label: "déc.", sublabel: "2026" });
    expect(groupedBarPeriodLabels(at("2026-10-01T00:00:00Z"), "quarter", "en").label).toBe("Q4");
    expect(groupedBarPeriodLabels(at("2026-10-01T00:00:00Z"), "quarter", "fr").label).toBe("T4");
    expect(groupedBarPeriodLabels(at("2026-12-21T00:00:00Z"), "week", "fr").label).toBe("S52");
  });
});

describe("variations entre barres", () => {
  it("écart en points pour une série en %, variation relative sinon", () => {
    expect(resolveDeltaMode("auto", [2.9, 3.1], "%")).toBe("difference");
    expect(resolveDeltaMode("auto", [48.2, 51.3], "")).toBe("percent");
    expect(resolveDeltaMode("auto", [48.2, 51.3], "pts")).toBe("difference");
    expect(groupedBarDelta(48.2, 51.3, "difference", "pts", "fr")!.text).toBe("+3.1 pts");
    expect(resolveDeltaMode("auto", [-12, 45], "k")).toBe("difference");
    expect(resolveDeltaMode("percent", [-12, 45], "k")).toBe("percent");
    expect(groupedBarDelta(2.9, 3.2, "difference", "%", "fr")!.text).toBe("+0.3 pt");
    expect(groupedBarDelta(50, 48.5, "percent", "", "fr")!.text).toBe("−3.0%");
    expect(groupedBarDelta(180, 225, "difference", "k", "en")!.text).toBe("+45k");
    expect(groupedBarDelta(3.1, 3.1, "difference", "%", "fr")!.text).toBe("0 pt");
    expect(groupedBarDelta(0, 3, "percent")).toBeNull();
  });
});

describe("échelle de la série survolée", () => {
  it("part de zéro pour une série proche de zéro, juste sous le minimum pour un PMI", () => {
    const [lo, hi] = groupedBarValueDomain([2.7, 3.1, 2.9]);
    expect(lo).toBe(0);
    expect(hi).toBeGreaterThanOrEqual(3.1);
    const [plo, phi] = groupedBarValueDomain([48.2, 51.3, 49.9]);
    expect(plo).toBeGreaterThan(40);
    expect(plo).toBeLessThan(48.2);
    expect(phi).toBeGreaterThanOrEqual(51.3);
    const [nlo, nhi] = groupedBarValueDomain([-30, 120, 250]);
    expect(nlo).toBeLessThan(-30);
    expect(nhi).toBeGreaterThanOrEqual(250);
  });

  it("donne une hauteur relative lisible sans survol", () => {
    expect(groupedBarNeutralHeight(10, 10, 20)).toBeCloseTo(0.2);
    expect(groupedBarNeutralHeight(20, 10, 20)).toBe(1);
    expect(groupedBarNeutralHeight(5, 5, 5)).toBe(0.6);
  });
});

describe("géométrie et défilement", () => {
  const layout = groupedBarLayout({ groupCount: 40, seriesCount: 4, plotWidth: 600, barWidth: 10, barGap: 2, groupGap: 20 });

  it("calcule le pas des groupes et le défilement maximal", () => {
    expect(layout.groupWidth).toBe(46);
    expect(layout.pitch).toBe(66);
    expect(layout.contentWidth).toBe(2640);
    expect(layout.maxOffset).toBe(2040);
  });

  it("borne le défilement aux données", () => {
    expect(clampGroupedBarOffset(-50, layout)).toBe(0);
    expect(clampGroupedBarOffset(99_999, layout)).toBe(2040);
    expect(clampGroupedBarOffset(Number.NaN, layout)).toBe(0);
  });

  it("montre les dernières périodes à droite au départ, les plus anciennes au bout du défilement", () => {
    const last = groupedBarGroupX(39, layout, 600, 0);
    expect(last + layout.groupWidth).toBeCloseTo(600 - 10);
    expect(groupedBarVisibleRange(40, layout, 600, 0)).toEqual([31, 39]);
    expect(groupedBarGroupX(0, layout, 600, layout.maxOffset)).toBe(10);
    expect(groupedBarVisibleRange(40, layout, 600, layout.maxOffset)![0]).toBe(0);
  });

  it("aligne à gauche quand tout tient", () => {
    const small = groupedBarLayout({ groupCount: 3, seriesCount: 2, plotWidth: 600, barWidth: 10, barGap: 2, groupGap: 20 });
    expect(small.maxOffset).toBe(0);
    expect(groupedBarGroupX(0, small, 600, 0)).toBe(10);
  });

  it("trouve la barre sous le pointeur et rien dans l'espace vide", () => {
    const x = groupedBarGroupX(39, layout, 600, 0);
    expect(groupedBarHit(x + 1, 40, layout, 600, 0, 4)).toEqual({ group: 39, slot: 0 });
    expect(groupedBarHit(x + 12 * 2 + 3, 40, layout, 600, 0, 4)).toEqual({ group: 39, slot: 2 });
    expect(groupedBarHit(x - 8, 40, layout, 600, 0, 4)).toBeNull();
  });

  it("déduit une largeur de barre lisible", () => {
    const auto = groupedBarLayout({ groupCount: 100, seriesCount: 8, plotWidth: 340, barGap: 2, groupGap: 14 });
    expect(auto.barWidth).toBeGreaterThanOrEqual(4);
    const wide = groupedBarLayout({ groupCount: 100, seriesCount: 2, plotWidth: 1200, barGap: 2, groupGap: 14 });
    expect(wide.barWidth).toBeLessThanOrEqual(22);
  });

  it("espace les libellés de l'axe X", () => {
    expect(groupedBarLabelStep(66, 30)).toBe(1);
    expect(groupedBarLabelStep(20, 30)).toBe(2);
  });
});

describe("nombres et couleurs", () => {
  it("écrit des nombres compacts au point, sans « G », quelle que soit la langue", () => {
    expect(formatGroupedBarNumber(100, "fr")).toBe("100");
    expect(formatGroupedBarNumber(1000, "fr")).toBe("1000");
    expect(formatGroupedBarNumber(100_000, "fr")).toBe("100k");
    expect(formatGroupedBarNumber(1_000_000, "fr")).toBe("1M");
    expect(formatGroupedBarNumber(2_500_000_000, "fr")).toBe("2.5B");
    expect(formatGroupedBarNumber(-3.25, "fr")).toBe("−3.25");
    expect(formatGroupedBarNumber(52.14, "en")).toBe("52.1");
  });

  it("donne une couleur stable par case, différente jour et nuit", () => {
    expect(groupedBarColor(0, false)).not.toBe(groupedBarColor(0, true));
    expect(groupedBarColor(8, false)).toBe(groupedBarColor(0, false));
  });
});

describe("GroupedBarChart : série mise en avant", () => {
  const ids = new Set(["cpi", "pmi", "nfp"]);
  it("barre survolée, puis légende, puis survol hors du graphique, puis série figée", () => {
    expect(groupedBarActiveSeries({ bar: "pmi", legend: "nfp", preview: "cpi", pinned: "cpi" }, ids)).toBe("pmi");
    expect(groupedBarActiveSeries({ legend: "nfp", preview: "cpi", pinned: "pmi" }, ids)).toBe("nfp");
    expect(groupedBarActiveSeries({ preview: "cpi", pinned: "pmi" }, ids)).toBe("cpi");
    expect(groupedBarActiveSeries({ pinned: "pmi" }, ids)).toBe("pmi");
    expect(groupedBarActiveSeries({}, ids)).toBeNull();
  });
  it("une série absente du graphique (décochée) n'est jamais mise en avant", () => {
    expect(groupedBarActiveSeries({ preview: "gdp", pinned: "pmi" }, ids)).toBe("pmi");
    expect(groupedBarActiveSeries({ pinned: "gdp" }, ids)).toBeNull();
  });
  it("barre touchée effacée quand la série figée change ailleurs, survol à la souris gardé", () => {
    expect(keepGroupedBarHover(null, "cpi")).toBe(false);
    expect(keepGroupedBarHover({ seriesId: "cpi", touch: false }, "pmi")).toBe(true);
    expect(keepGroupedBarHover({ seriesId: "cpi", touch: true }, "cpi")).toBe(true);
    expect(keepGroupedBarHover({ seriesId: "cpi", touch: true }, "pmi")).toBe(false);
    expect(keepGroupedBarHover({ seriesId: "cpi", touch: true }, null)).toBe(false);
  });
});
