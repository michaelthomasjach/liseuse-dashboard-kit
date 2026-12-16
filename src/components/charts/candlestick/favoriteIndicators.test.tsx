import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { IndicatorPickerPanel, type IndicatorPickerPanelProps } from "./components/IndicatorPickerPanel";
import { toggleFavoriteIndicatorKey } from "./recentIndicators";

// Favoris de l'onglet « Indicateurs » de la recherche. Bug corrigé : la liste vivait dans l'état propre de chaque
// graphique — l'étoile mise sur la fenêtre « $ » n'apparaissait pas dans Favoris de la fenêtre Nasdaq 100 du même
// onglet, et tout se perdait au rechargement. Elle est désormais fournie par l'application (une liste pour le compte).

const noop = () => {};
const base: IndicatorPickerPanelProps = {
  onClose: noop,
  searchQuery: "",
  onPicked: noop,
  setInfoKind: noop,
  setCodeTarget: noop,
  showVolume: false,
  setVolumePaneState: noop,
  addIndicator: noop,
  indicators: [],
  commitIndicators: noop,
  customIndicators: undefined,
  addCustomIndicator: noop,
  scripts: [],
  toggleScriptEnabled: noop,
  openCorrelationSetup: noop,
  favoriteIndicatorIds: [],
  toggleFavoriteIndicator: noop,
  onDuplicate: noop,
  onRequestDeleteScript: noop,
};
const starOn = (html: string, label: string) =>
  new RegExp(`class="[^"]*lq-chart__indicator-picker-star--on[^"]*"[^>]*aria-label="Retirer ${label} des favoris"`).test(html);

describe("toggleFavoriteIndicatorKey", () => {
  it("ajoute à la fin, retire au second clic", () => {
    expect(toggleFavoriteIndicatorKey(["rsi"], "macd")).toEqual(["rsi", "macd"]);
    expect(toggleFavoriteIndicatorKey(["rsi", "macd"], "rsi")).toEqual(["macd"]);
  });

  it("fusionne sans doublon une liste enregistrée qui en contenait", () => {
    expect(toggleFavoriteIndicatorKey(["rsi", "rsi", "sma"], "macd")).toEqual(["rsi", "sma", "macd"]);
    expect(toggleFavoriteIndicatorKey(["rsi", "rsi"], "rsi")).toEqual([]);
  });
});

describe("favoris d'indicateurs partagés entre les fenêtres", () => {
  it("un favori ajouté depuis une fenêtre est étoilé dans une autre fenêtre (autre symbole)", () => {
    // La liste de l'application (une pour le compte) ; la fenêtre « $ » y ajoute le RSI.
    let accountFavorites: string[] = [];
    const onChange = (ids: string[]) => (accountFavorites = ids);
    onChange(toggleFavoriteIndicatorKey(accountFavorites, "rsi"));
    // La fenêtre Nasdaq 100 reçoit la même liste.
    const html = renderToStaticMarkup(<IndicatorPickerPanel {...base} favoriteIndicatorIds={accountFavorites} />);
    expect(starOn(html, "Relative Strength Index \\(RSI\\)")).toBe(true);
    expect(starOn(html, "MACD")).toBe(false);
    // Le compteur de la section Favoris en tient compte.
    expect(html).toMatch(/Favoris<\/span><span class="lq-chart__symbol-search-list-count">1</);
  });

  it("le graphique prend la liste de l'application et lui rend chaque clic sur une étoile", () => {
    const src = readFileSync(resolve(__dirname, "../CandlestickChart.tsx"), "utf8");
    expect(src).toContain("const favoriteIndicatorIds = favoriteIndicatorIdsProp ?? ownFavoriteIndicatorIds;");
    expect(src).toContain("onFavoriteIndicatorIdsChange?.(next);");
    expect(src).toContain("toggleFavoriteIndicator={toggleFavoriteIndicator}");
    const props = readFileSync(resolve(__dirname, "interfaces/CandlestickChartProps.interface.ts"), "utf8");
    expect(props).toMatch(/favoriteIndicatorIds\?: string\[\];/);
    expect(props).toMatch(/onFavoriteIndicatorIdsChange\?: \(ids: string\[\]\) => void;/);
  });
});
