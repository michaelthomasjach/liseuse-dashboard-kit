import { describe, expect, it } from "vitest";
import { formatCountdown, marketSessionStatus, type MarketSession } from "./marketSessions";

const paris: MarketSession = { id: "xpar", name: "Euronext Paris", timeZone: "Europe/Paris", open: "09:00", close: "17:30" };

describe("marketSessionStatus", () => {
  it("ouverte en séance, compte à rebours jusqu'à la clôture", () => {
    // Lundi 7 décembre 2026, 15:00 à Paris (14:00 UTC).
    const s = marketSessionStatus(paris, new Date("2026-12-07T14:00:00Z"));
    expect(s.open).toBe(true);
    expect(s.msUntilChange).toBe(150 * 60000);
  });
  it("fermée le soir, rouvre le lendemain matin", () => {
    const s = marketSessionStatus(paris, new Date("2026-12-07T20:00:00Z"));
    expect(s.open).toBe(false);
    expect(s.msUntilChange).toBe(12 * 60 * 60000);
  });
  it("fermée le samedi, rouvre lundi", () => {
    const s = marketSessionStatus(paris, new Date("2026-12-12T08:00:00Z"));
    expect(s.open).toBe(false);
    expect(s.msUntilChange).toBe((2 * 1440 - 0) * 60000 - 0);
  });
  it("jour férié : fermée, rouvre le jour ouvré suivant", () => {
    const s = marketSessionStatus({ ...paris, closedToday: true }, new Date("2026-12-07T10:00:00Z"));
    expect(s.open).toBe(false);
    expect(s.msUntilChange).toBe((1440 - 120) * 60000);
  });
  it("en continu", () => {
    expect(marketSessionStatus({ ...paris, alwaysOpen: true })).toEqual({ open: true, msUntilChange: null });
  });
  it("format", () => {
    expect(formatCountdown(125 * 60000)).toBe("2 h 05");
    expect(formatCountdown(12 * 60000)).toBe("12 min");
    expect(formatCountdown((3 * 1440 + 240) * 60000)).toBe("3 j 4 h");
  });
});
