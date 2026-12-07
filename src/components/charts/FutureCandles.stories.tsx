import { useMemo, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";
import { CandlestickChart, type Candle, type TimeframeEntry } from "./CandlestickChart";
import { ChartWorkspace } from "./ChartWorkspace";
import type { FutureCandlesSettings, ProjectedCandlesBySymbol } from "./candlestick/futureCandles";

const meta: Meta<typeof CandlestickChart> = {
  title: "Charts/CandlestickChart/Bougies futures",
  component: CandlestickChart,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof CandlestickChart>;

const MIN = 60_000;

/** Générateur pseudo-aléatoire reproductible (les captures doivent se ressembler d'une fois à l'autre). */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bougies d'une minute sur `days` séances américaines (14 h 30 – 21 h UTC, du lundi au vendredi) se terminant
 *  vendredi 4 décembre 2026 à 18 h 59 UTC (séance en cours) — une seule série, regroupée ensuite dans les autres
 *  unités, pour que toutes les unités de temps racontent la même histoire. */
function minuteCandles(days: number, start: number, seed: number): Candle[] {
  const rand = mulberry32(seed);
  const out: Candle[] = [];
  const lastDay = Date.UTC(2026, 11, 4);
  const sessions: number[] = [];
  for (let d = lastDay; sessions.length < days; d -= 86_400_000) {
    const wd = new Date(d).getUTCDay();
    if (wd !== 0 && wd !== 6) sessions.unshift(d);
  }
  let close = start;
  for (const day of sessions) {
    const open0 = day + 14.5 * 60 * MIN;
    const end = day === lastDay ? day + 19 * 60 * MIN : day + 21 * 60 * MIN;
    for (let t = open0; t < end; t += MIN) {
      const open = close;
      close = Math.max(1, open * (1 + (rand() - 0.5) * 0.0024 + 0.00001));
      const high = Math.max(open, close) * (1 + rand() * 0.0008);
      const low = Math.min(open, close) * (1 - rand() * 0.0008);
      out.push({ date: new Date(t), open, high, low, close, volume: Math.round(2_000 + rand() * 6_000) });
    }
  }
  return out;
}

/** Regroupe des bougies en périodes de `step` minutes depuis l'ouverture de la séance (1 440 : une par jour). */
function aggregate(candles: Candle[], stepMinutes: number): Candle[] {
  const out: Candle[] = [];
  for (const c of candles) {
    const t = c.date.getTime();
    const day = Math.floor(t / 86_400_000) * 86_400_000;
    const sessionOpen = day + 14.5 * 60 * MIN;
    const start = stepMinutes >= 1440 ? day : sessionOpen + Math.floor((t - sessionOpen) / (stepMinutes * MIN)) * stepMinutes * MIN;
    const prev = out[out.length - 1];
    if (prev && prev.date.getTime() === start) {
      prev.high = Math.max(prev.high, c.high);
      prev.low = Math.min(prev.low, c.low);
      prev.close = c.close;
      prev.volume = (prev.volume ?? 0) + (c.volume ?? 0);
    } else out.push({ ...c, date: new Date(start) });
  }
  return out;
}

const TIMEFRAMES: TimeframeEntry[] = [
  { group: "Minutes", options: [{ label: "1 minute", value: "1m" }, { label: "5 minutes", value: "5m" }, { label: "15 minutes", value: "15m" }] },
  { group: "Heures", options: [{ label: "1 heure", value: "1h" }] },
  { group: "Jours", options: [{ label: "1 jour", value: "1d" }] },
];

function useDataset() {
  return useMemo(() => {
    const m1 = minuteCandles(30, 180, 7);
    return { "1m": m1.slice(-3000), "5m": aggregate(m1, 5), "15m": aggregate(m1, 15), "1h": aggregate(m1, 60), "1d": aggregate(m1, 1440) } as Record<string, Candle[]>;
  }, []);
}

const INDICATORS = [
  { id: "sma20", kind: "sma" as const, period: 20 },
  { id: "rsi", kind: "rsi" as const, period: 14 },
];

/**
 * Outil « Bougies futures » (barre de gauche, catégorie Projections) : pointez à droite de la dernière bougie — autant
 * de bougies que de colonnes d'écart se dessinent, la dernière clôturant au prix sous le pointeur ; un clic les ajoute,
 * puis on repart de la dernière. La SMA 20, le RSI et le volume se recalculent avec elles, dès l'aperçu. Les réglages
 * (roue de la barre de l'outil) ajoutent de l'aléa, bornent la variation par bougie, règlent mèches et volume.
 *
 * Changez d'unité de temps : les bougies dessinées en 5 minutes sont regroupées en 15 minutes, en 1 heure ou en 1 jour
 * (la part qui tombe dans la bougie en cours y est fusionnée), et découpées en 1 minute. L'état (contrôlé ici) est le
 * JSON affiché sous le graphique : ce que l'application enregistre.
 */
export const FutureCandlesTool: Story = {
  name: "Outil « Bougies futures »",
  render: () => <FutureCandlesDemo futureBars={40} />,
};

/** Dernière bougie collée à l'axe des prix (aucune marge droite) : à l'armement de l'outil, la vue avance seule pour
 *  laisser de la place où viser ; pointeur contre le bord droit pendant l'aperçu, elle continue d'avancer. */
export const FutureCandlesNoRightMargin: Story = {
  name: "Bougies futures, sans marge à droite",
  render: () => <FutureCandlesDemo futureBars={0} />,
};

function FutureCandlesDemo({ futureBars }: { futureBars: number }) {
    const data = useDataset();
    const [timeframe, setTimeframe] = useState("5m");
    const [book, setBook] = useState<ProjectedCandlesBySymbol>({});
    const [settings, setSettings] = useState<Partial<FutureCandlesSettings>>({});
    const json = JSON.stringify(book);
    return (
      <div style={{ padding: 8 }}>
        <CandlestickChart
          data={data[timeframe]}
          symbol="DEMO"
          height={620}
          drawingTools
          showIndicators
          showVolume
          replay
          zoomable
          timeframes={TIMEFRAMES}
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
          viewResetKey={`DEMO|${timeframe}`}
          initialVisibleCandles={120}
          futureBars={futureBars}
          defaultIndicators={INDICATORS}
          projectedCandles={book}
          onProjectedCandlesChange={setBook}
          futureCandlesSettings={settings}
          onFutureCandlesSettingsChange={setSettings}
        />
        <pre data-testid="future-candles-state" style={{ margin: "8px 0 0", font: "11px monospace", maxHeight: 120, overflow: "auto", whiteSpace: "pre-wrap", wordBreak: "break-all" }}>
          {`${(json.length / 1024).toFixed(1)} ko — réglages ${JSON.stringify(settings)}\n${json.slice(0, 600)}${json.length > 600 ? "…" : ""}`}
        </pre>
      </div>
    );
}

/** Deux fenêtres du même symbole, en 5 minutes et en 1 heure : les bougies futures sont partagées par l'espace de
 *  travail (état non contrôlé), chacune les montre dans son unité de temps. */
export const FutureCandlesWorkspace: Story = {
  name: "Bougies futures dans l'espace de travail",
  render: () => {
    const data = useDataset();
    const [tfs, setTfs] = useState(["5m", "1h"]);
    return (
      <div style={{ height: 640 }}>
        <ChartWorkspace defaultPanels={2} panelHeight={600}>
          {tfs.map((tf, i) => (
            <CandlestickChart
              key={i}
              data={data[tf]}
              symbol="DEMO"
              drawingTools
              showIndicators
              showVolume
              timeframes={TIMEFRAMES}
              timeframe={tf}
              onTimeframeChange={(v) => setTfs((prev) => prev.map((p, j) => (j === i ? v : p)))}
              viewResetKey={`DEMO|${tf}`}
              initialVisibleCandles={90}
              futureBars={30}
              defaultIndicators={INDICATORS}
            />
          ))}
        </ChartWorkspace>
      </div>
    );
  },
};
