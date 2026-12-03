import { describe, expect, it } from "vitest";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import { hasPatternTags, patternTagKinds, patternTagsShown, withPatternTags } from "./patternTags";
import { targetProjectionOn } from "./patternTargets";

const dr = (lineType: string, extra: Partial<TrendLineDrawing> = {}) => ({ id: "d", lineType, ...extra }) as TrendLineDrawing;

describe("interrupteur « Tags » de la barre du dessin", () => {
  it("ne concerne que les dessins qui portent des tags indicatifs", () => {
    for (const t of ["headShoulders", "doubleBottom", "tripleBottom", "cupHandle", "elliottImpulse", "elliottCorrection"]) expect(hasPatternTags(dr(t))).toBe(true);
    for (const t of ["trendLine", "horizontalLine", "rectangle", "longPosition"]) expect(hasPatternTags(dr(t))).toBe(false);
    expect(patternTagKinds(dr("cupHandle"))).toEqual({ labels: false, odds: true, target: true });
    expect(patternTagKinds(dr("headShoulders"))).toEqual({ labels: true, odds: true, target: true });
  });

  it("masque puis réaffiche d'un coup étiquettes, probabilités et objectif, sur les réglages de la fenêtre du dessin", () => {
    const db = dr("doubleBottom");
    expect(patternTagsShown(db)).toBe(true);
    const hidden = withPatternTags(db, false);
    expect(hidden).toMatchObject({ patternLabelsHidden: true, exitOddsHidden: true, targetProjection: false });
    expect(patternTagsShown(hidden)).toBe(false);
    const shown = withPatternTags(hidden, true);
    expect(shown).toMatchObject({ patternLabelsHidden: false, exitOddsHidden: false, targetProjection: true });
    expect(targetProjectionOn(shown)).toBe(true);
  });

  it("allumé tant qu'un seul des tags reste affiché (case cochée dans la fenêtre)", () => {
    expect(patternTagsShown(dr("headShoulders", { patternLabelsHidden: true, exitOddsHidden: false }))).toBe(true);
    expect(patternTagsShown(dr("headShoulders", { patternLabelsHidden: true, exitOddsHidden: true, targetProjection: false }))).toBe(false);
  });

  it("laisse intacts les champs d'un tag que le dessin ne porte pas", () => {
    const cup = withPatternTags(dr("cupHandle"), false);
    expect(cup.patternLabelsHidden).toBeUndefined();
    expect(cup).toMatchObject({ exitOddsHidden: true, targetProjection: false });
    const wave = withPatternTags(dr("elliottImpulse", { targetProjection: true }), false);
    expect(wave.exitOddsHidden).toBeUndefined();
    expect(wave.targetProjection).toBe(false);
  });
});

describe("objectif théorique projeté par défaut", () => {
  it("ETE comme double / triple bottom et tasse : activé sans réglage, désactivable", () => {
    for (const t of ["headShoulders", "doubleBottom", "tripleBottom", "cupHandle"]) expect(targetProjectionOn(dr(t))).toBe(true);
    expect(targetProjectionOn(dr("headShoulders", { targetProjection: false }))).toBe(false);
    expect(targetProjectionOn(dr("elliottImpulse"))).toBe(false);
  });
});
