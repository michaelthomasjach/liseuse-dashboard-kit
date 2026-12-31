import { describe, expect, it } from "vitest";
import { formatNumber, numberFormat, parseNumberInput, installDotDecimalNumbers } from "./numberFormat";
import { priceFormatterFor } from "../components/charts/candlestick/instrumentPrecision";
import { formatCompactNumber } from "../components/charts/candlestick/formatting";

const NNBSP = "\u202F";

describe("format des nombres : point décimal partout", () => {
  it("point décimal et espace fine des milliers en français, anglais et espagnol", () => {
    for (const locale of ["fr-FR", "en-US", "es-ES"]) {
      expect(formatNumber(27516.1, locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })).toBe(`27${NNBSP}516.10`);
      expect(formatNumber(1234567, locale)).toBe(`1${NNBSP}234${NNBSP}567`);
      expect(formatNumber(0.45, locale, { minimumFractionDigits: 2 })).toBe("0.45");
    }
  });

  it("garde le signe moins et les règles de regroupement de la langue", () => {
    expect(formatNumber(-3.25, "fr-FR")).toMatch(/^[-−]3\.25$/);
    expect(formatNumber(1234.5, "fr-FR")).toBe(`1${NNBSP}234.5`);
    expect(formatNumber(1234.5, "es-ES")).toBe("1234.5");
  });

  it("pourcentage sans espace avant « % »", () => {
    const pct = (locale: string) => numberFormat(locale, { style: "percent", minimumFractionDigits: 2, signDisplay: "exceptZero" }).format(-0.0045);
    expect(pct("fr-FR")).toMatch(/^[-−]0\.45%$/);
    expect(pct("en-US")).toMatch(/^[-−]0\.45%$/);
    expect(pct("es-ES")).toMatch(/^[-−]0\.45%$/);
  });

  it("formatToParts suit le même format", () => {
    const parts = numberFormat("fr-FR", { minimumFractionDigits: 2 }).formatToParts(1234.5);
    expect(parts.find((p) => p.type === "decimal")?.value).toBe(".");
    expect(parts.find((p) => p.type === "group")?.value).toBe(NNBSP);
  });

  it("les cours du graphique et les nombres compacts", () => {
    expect(priceFormatterFor(2, "fr-FR")(27900)).toBe(`27${NNBSP}900.00`);
    expect(priceFormatterFor(4, "es-ES")(1.0612)).toBe("1.0612");
    expect(formatCompactNumber(3_560_000_000, priceFormatterFor(2, "fr-FR"))).toBe("3.56B");
    expect(formatCompactNumber(1_500_000, priceFormatterFor(2, "fr-FR"))).toBe("1.5M");
    expect(formatCompactNumber(100_000, priceFormatterFor(2, "fr-FR"))).toBe("100k");
  });

  it("lit une saisie au point ou à la virgule", () => {
    expect(parseNumberInput("1.5")).toBe(1.5);
    expect(parseNumberInput("1,5")).toBe(1.5);
    expect(parseNumberInput(`27${NNBSP}516.10`)).toBe(27516.1);
    expect(parseNumberInput("27 516,10")).toBe(27516.1);
    expect(parseNumberInput("−2.5")).toBe(-2.5);
    expect(parseNumberInput("")).toBeNaN();
    expect(parseNumberInput("abc")).toBeNaN();
  });
});

describe("installDotDecimalNumbers : toute la page", () => {
  it("Intl.NumberFormat (avec ou sans new) et toLocaleString donnent le point", () => {
    installDotDecimalNumbers();
    expect(new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2 }).format(27516.1)).toBe(`27${NNBSP}516.10`);
    expect(Intl.NumberFormat("de-DE").format(1234.5)).toBe(`1${NNBSP}234.5`);
    expect((27516.1).toLocaleString("en-US", { minimumFractionDigits: 2 })).toBe(`27${NNBSP}516.10`);
    expect((0.5).toLocaleString("fr-FR")).toBe("0.5");
    expect(new Intl.NumberFormat("fr-FR") instanceof Intl.NumberFormat).toBe(true);
    expect(Intl.NumberFormat.supportedLocalesOf(["fr-FR"])).toEqual(["fr-FR"]);
    // Les dates ne changent pas.
    expect(new Date(2026, 3, 1).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })).toBe("1 avr.");
  });
});
