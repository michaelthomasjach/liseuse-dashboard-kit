import { describe, expect, it } from "vitest";
import { candleRemainingMs } from "./formatting";

const M = 60_000;
describe("candleRemainingMs", () => {
  const last = new Date("2026-12-18T20:55:00Z");
  const prev = new Date(last.getTime() - 5 * M);

  it("counts down to the close of the current candle during the session", () => {
    expect(candleRemainingMs(last, prev, last.getTime() + 2 * M)).toBe(3 * M);
  });

  it("keeps ticking toward the next candle close once candles stop arriving (out of session)", () => {
    // 1 h 2 min après le début de la dernière bougie de la séance : prochaine fin de bougie dans 3 min.
    expect(candleRemainingMs(last, prev, last.getTime() + 62 * M)).toBe(3 * M);
    expect(candleRemainingMs(last, prev, last.getTime() + 65 * M)).toBe(5 * M);
  });
});
