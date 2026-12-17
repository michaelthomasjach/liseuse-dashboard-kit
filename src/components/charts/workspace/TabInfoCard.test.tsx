import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TabInfoCardContent, formatTabChangePct, tabSymbolQuote } from "./TabInfoCard";
import type { WorkspaceTab } from "./WorkspaceTopBar";

const tab: WorkspaceTab = {
  id: "t1",
  label: "Indices",
  info: {
    symbols: [{ symbol: "^FCHI", timeframe: "15 min" }, { symbol: "^GDAXI" }, { symbol: "EURUSD=X" }, { symbol: "MSFT" }],
    panels: 4,
  },
  tickerLabels: [
    { label: "CAC 40", symbol: "^FCHI", price: "8 207,80", changePct: 0.52, dir: 1 },
    { label: "DAX", symbol: "^GDAXI", price: "23 415,12", changePct: -1.3, dir: -1 },
    { label: "EUR/USD", symbol: "EURUSD=X", price: "1,0612", changePct: 0, dir: 0 },
  ],
};

describe("infobulle d'un onglet : cours et variation du jour", () => {
  it("formate la variation signée à deux décimales", () => {
    expect(formatTabChangePct(0.52)).toMatch(/^\+0,52\s%$/);
    expect(formatTabChangePct(-1.3)).toMatch(/^−1,30\s%$/);
    expect(formatTabChangePct(0)).toMatch(/^0,00\s%$/);
  });

  it("retrouve le cours d'un symbole, rien sans cotation", () => {
    expect(tabSymbolQuote(tab, "^FCHI")).toEqual({ price: "8 207,80", changePct: 0.52 });
    expect(tabSymbolQuote(tab, "MSFT")).toBeUndefined();
    // Ancien format (sans `symbol`) : aucun cours n'est attribué au hasard.
    expect(tabSymbolQuote({ ...tab, tickerLabels: [{ label: "CAC 40", price: "8 207,80" }] }, "^FCHI")).toBeUndefined();
  });

  it("montre le cours et la variation en vert, en rouge ou neutre en face de chaque symbole", () => {
    const out = renderToStaticMarkup(<TabInfoCardContent tab={tab} />);
    const rows = out.split('class="lq-ws-top__tab-card-item"').slice(1);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain("^FCHI");
    expect(rows[0]).toContain('<span class="lq-ws-top__tab-card-price">8 207,80</span>');
    expect(rows[0]).toMatch(/class="lq-ws-top__tab-card-change is-up">\+0,52\s%</);
    expect(rows[1]).toMatch(/class="lq-ws-top__tab-card-change is-down">−1,30\s%</);
    expect(rows[2]).toMatch(/class="lq-ws-top__tab-card-change">0,00\s%</);
    // Sans cotation : ni « 0 » ni variation.
    expect(rows[3]).toContain('<span class="lq-ws-top__tab-card-price"></span><span class="lq-ws-top__tab-card-change"></span>');
  });
});
