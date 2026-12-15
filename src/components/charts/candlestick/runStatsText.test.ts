import { describe, expect, it } from "vitest";
import { computeColorRunStats, type RunDirection } from "./runStats";
import { fmtRunPoints, runCurrentText, runSideText } from "./runStatsText";

const NNBSP = /[\u202f\u00a0]/g;
const plain = (s: string) => s.replace(NNBSP, " ");

describe("fmtRunPoints", () => {
  it("entier dès 100, deux décimales dès 1, trois chiffres significatifs en dessous, compact dès 10 000", () => {
    expect(plain(fmtRunPoints(142.4))).toBe("142");
    expect(plain(fmtRunPoints(7.256))).toBe("7,26");
    expect(plain(fmtRunPoints(0.001234))).toBe("0,00123");
    expect(plain(fmtRunPoints(1234))).toBe("1 234");
    expect(fmtRunPoints(12_345)).toBe("12.3k");
    expect(fmtRunPoints(-20)).toBe("−20");
  });

  it("les décimales d'un écart suivent la valeur comparée", () => {
    expect(fmtRunPoints(0.923, 8.92)).toBe("0,92");
    expect(fmtRunPoints(3.4, 250)).toBe("3");
  });
});

describe("textes du bandeau", () => {
  const seq = "++++--+++---++";
  let price = 100;
  const bricks = [...seq].map((c) => {
    const direction: RunDirection = c === "+" ? 1 : -1;
    const open = price;
    price += direction * 10;
    return { open, close: price, direction };
  });
  const stats = computeColorRunStats(
    bricks.map((b) => b.direction),
    bricks
  );

  it("un sens : longueurs et amplitudes moyenne et médiane", () => {
    expect(runSideText(stats.up)).toBe("moy 3,5 (35 pts) · méd 3,5 (35 pts) · max 4");
  });

  it("série en cours : écarts en briques puis en points", () => {
    expect(runCurrentText(stats)).toEqual({ head: "2 ▲", compare: " (−1,5 vs moy · −1,5 vs méd) · 20 pts (−15 vs moy · −15 vs méd)" });
  });

  it("sans prix : le texte d'avant, sans points", () => {
    const s = computeColorRunStats(bricks.map((b) => b.direction));
    expect(runSideText(s.up)).toBe("moy 3,5 · méd 3,5 · max 4");
    expect(runCurrentText(s).compare).toBe(" (−1,5 vs moy · −1,5 vs méd)");
  });
});
