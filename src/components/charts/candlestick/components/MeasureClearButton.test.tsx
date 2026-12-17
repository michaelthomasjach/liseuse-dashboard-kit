import { describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { MeasureClearButton } from "./MeasureClearButton";
import { measureLabelBox, measureLabelLines, measureLabelTextWidth } from "../render/measureLabel";

// Téléphone : pas de touche Suppr. La croix au coin bas-droit de l'encart de la mesure l'efface au doigt.
const p1 = { x: new Date("2026-01-05T00:00:00Z"), y: 100 };
const p2 = { x: new Date("2026-01-15T00:00:00Z"), y: 110 };
const indexForDate = (d: Date) => Math.round((d.getTime() - p1.x.getTime()) / 86_400_000);
const x = (d: Date) => indexForDate(d) * 10 + 5;
const y = (v: number) => 500 - v * 2;

function button(onClear: () => void) {
  return MeasureClearButton({ measurePoints: { p1, p2 }, x, y, indexForDate, canvas: null, onClear }) as ReactElement<Record<string, (e: unknown) => void>>;
}

describe("croix « Supprimer la mesure »", () => {
  it("est un bouton nommé, ancré au coin bas-droit de l'encart, avec une zone touchable de 32 px", () => {
    const html = renderToStaticMarkup(<svg>{button(() => {})}</svg>);
    const lines = measureLabelLines(p1, p2, indexForDate);
    const box = measureLabelBox(x(p1.x), y(p1.y), x(p2.x), y(p2.y), measureLabelTextWidth(lines, "sans-serif"), lines.length);
    expect(html).toContain('role="button"');
    expect(html).toContain('aria-label="Supprimer la mesure"');
    expect(html).toContain(`translate(${box.x + box.width}, ${box.y + box.height})`);
    expect(html).toMatch(/class="lq-chart__measure-clear-hitarea" r="16"/);
  });

  it("reste dans la zone des prix quand l'encart en déborde", () => {
    const el = MeasureClearButton({ measurePoints: { p1, p2 }, x, y, indexForDate, canvas: null, bounds: { width: 120, height: 200 }, onClear: () => {} }) as ReactElement<{ transform: string }>;
    expect(el.props.transform).toBe("translate(108, 188)");
  });

  it("efface la mesure au toucher, sans laisser l'appui atteindre le tracé", () => {
    const onClear = vi.fn();
    const el = button(onClear);
    const down = { stopPropagation: vi.fn() };
    el.props.onPointerDown(down);
    expect(down.stopPropagation).toHaveBeenCalled();
    expect(onClear).not.toHaveBeenCalled();
    const click = { stopPropagation: vi.fn() };
    el.props.onClick(click);
    expect(click.stopPropagation).toHaveBeenCalled();
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("répond aussi au clavier (Entrée, Espace)", () => {
    const onClear = vi.fn();
    const el = button(onClear);
    el.props.onKeyDown({ key: "Enter", preventDefault: vi.fn(), stopPropagation: vi.fn() });
    el.props.onKeyDown({ key: "a", preventDefault: vi.fn(), stopPropagation: vi.fn() });
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("est branchée sur le même chemin que Suppr, et exclue du placement au doigt", () => {
    const chart = readFileSync(resolve(__dirname, "../../CandlestickChart.tsx"), "utf8");
    const state = readFileSync(resolve(__dirname, "../hooks/useDrawingState.ts"), "utf8");
    const placement = readFileSync(resolve(__dirname, "../hooks/useMobilePointPlacement.ts"), "utf8");
    expect(chart).toContain("onClearMeasure={clearMeasurement}");
    expect(state).toMatch(/e\.key !== "Delete"[\s\S]{0,400}clearMeasurement\(\);/);
    expect(placement).toContain("[role='button']");
  });
});
