import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ChartTypeExplainer, lineBreakSample } from "./ChartTypeExplainer";
import { chartTypeExplanation, EXPLAINED_CHART_TYPES, isExplainedChartType } from "./chartTypeExplanations";
import { computeLineBreakBricks } from "../chartModes";
import { setIndicatorLanguage } from "../indicatorLanguage";
import type { IndicatorLanguage } from "../indicatorLanguage";

afterEach(() => setIndicatorLanguage("fr"));

const LANGS: IndicatorLanguage[] = ["fr", "en", "es"];
const texts = (mode: (typeof EXPLAINED_CHART_TYPES)[number], lang: IndicatorLanguage) => {
  const e = chartTypeExplanation(mode, {}, lang);
  return [e.purposeTitle, e.calcTitle, e.purpose, ...e.steps, e.figureLabel, e.caption];
};

describe("explications des types de graphique (Heikin Ashi, Renko, Line Break, TPO)", () => {
  it("seuls ces quatre types ont une explication", () => {
    expect(EXPLAINED_CHART_TYPES).toEqual(["heikinAshi", "renko", "lineBreak", "tpo"]);
    expect(isExplainedChartType("candle")).toBe(false);
    expect(isExplainedChartType("line")).toBe(false);
  });

  it("chaque type a son texte en français, anglais et espagnol, différent d'une langue à l'autre", () => {
    for (const mode of EXPLAINED_CHART_TYPES) {
      const byLang = LANGS.map((l) => chartTypeExplanation(mode, {}, l));
      for (const e of byLang) {
        expect(e.purpose.length, mode).toBeGreaterThan(80);
        expect(e.steps.length, mode).toBeGreaterThanOrEqual(4);
        expect(e.figureLabel.length).toBeGreaterThan(20);
        expect(e.caption.length).toBeGreaterThan(20);
      }
      expect(new Set(byLang.map((e) => e.purpose)).size, mode).toBe(3);
      expect(new Set(byLang.map((e) => e.steps.join(" "))).size, mode).toBe(3);
    }
    expect(chartTypeExplanation("renko", {}, "fr").calcTitle).toBe("Comment c'est calculé");
    expect(chartTypeExplanation("renko", {}, "en").purposeTitle).toBe("What it is for");
    expect(chartTypeExplanation("renko", {}, "es").purposeTitle).toBe("Para qué sirve");
  });

  it("aucune marque de mise en forme brute (dièses, étoiles, accents graves, balises)", () => {
    for (const mode of EXPLAINED_CHART_TYPES)
      for (const lang of LANGS)
        for (const t of texts(mode, lang)) {
          expect(t, `${mode} ${lang}`).not.toMatch(/(^|\s)#{1,4}\s/);
          expect(t, `${mode} ${lang}`).not.toMatch(/\*\*|(^|\s)\*\S|\S\*(\s|$)/);
          expect(t).not.toMatch(/`|:::|__|\[\[|<\/?[a-z]/i);
        }
  });

  it("Line Break : le nombre de lignes réglé apparaît dans la règle de renversement", () => {
    expect(chartTypeExplanation("lineBreak", {}, "fr").steps.join(" ")).toContain("il faut dépasser les 3 dernières lignes");
    expect(chartTypeExplanation("lineBreak", { lineBreakLines: 5 }, "fr").steps.join(" ")).toContain("il faut dépasser les 5 dernières lignes");
    expect(chartTypeExplanation("lineBreak", { lineBreakLines: 5 }, "fr").purpose).toContain("5 dernières lignes");
    expect(chartTypeExplanation("lineBreak", { lineBreakLines: 4 }, "en").steps.join(" ")).toContain("break the last 4 lines");
    expect(chartTypeExplanation("lineBreak", { lineBreakLines: 6 }, "es").steps.join(" ")).toContain("superar las 6 últimas líneas");
  });

  it("Renko et TPO : les réglages en cours apparaissent (période de l'ATR, minutes, zone de valeur, durée)", () => {
    expect(chartTypeExplanation("renko", {}, "fr").steps[0]).toContain("l'ATR sur 14 bougies");
    expect(chartTypeExplanation("renko", { renkoAtrPeriod: 20 }, "fr").steps[0]).toContain("l'ATR sur 20 bougies");
    const tpo = chartTypeExplanation("tpo", { tpoBlockMinutes: 15, tpoValueAreaPercent: 80, tpoPeriod: "week" }, "fr");
    expect(tpo.purpose).toContain("15 minutes");
    expect(tpo.purpose).toContain("80 %");
    expect(tpo.steps[0]).toContain("par semaine");
    expect(tpo.steps[2]).toContain("96 pour une bougie d'un jour");
    expect(chartTypeExplanation("tpo", {}, "fr").steps[0]).toContain("par séance");
  });

  it("le schéma Line Break suit le calcul du graphique : n + 1 lignes haussières puis un renversement", () => {
    for (let n = 2; n <= 10; n++) {
      const closes = lineBreakSample(n);
      const data = closes.map((c, k) => ({ date: new Date(2026, 0, 1 + k), open: c, high: c, low: c, close: c }));
      const lines = computeLineBreakBricks(data, n);
      expect(lines.slice(0, n + 1).every((l) => l.direction === 1), `n = ${n}`).toBe(true);
      expect(lines[n + 1].direction, `n = ${n}`).toBe(-1);
      // La clôture ignorée (entre les deux) n'a produit aucune ligne.
      expect(lines.length, `n = ${n}`).toBe(n + 3);
    }
  });

  it("rend les deux parties, un schéma accessible et la liste des étapes", () => {
    for (const mode of EXPLAINED_CHART_TYPES) {
      const html = renderToStaticMarkup(<ChartTypeExplainer mode={mode} settings={{ lineBreakLines: 4 }} />);
      expect(html, mode).toContain("À quoi ça sert");
      expect(html, mode).toContain("Comment c&#x27;est calculé");
      expect(html, mode).toMatch(/<svg[^>]*role="img"[^>]*aria-label="[^"]{20,}"/);
      expect(html, mode).toContain("<ol");
      expect(html, mode).toMatch(/<rect/);
    }
    setIndicatorLanguage("en");
    expect(renderToStaticMarkup(<ChartTypeExplainer mode="tpo" settings={{}} />)).toContain("How it is calculated");
  });
});
