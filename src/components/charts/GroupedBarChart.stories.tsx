import type { Meta, StoryObj } from "@storybook/react";
import { useMemo, useState } from "react";
import { GroupedBarChart, type GroupedBarGroup, type GroupedBarSeries } from "./GroupedBarChart";
import { autoGroupedBarPeriod, groupDatedSeries, groupedBarPeriodLabels, inferGroupedBarFrequency, type GroupedBarPeriod } from "./internal/groupedBars";

const meta: Meta<typeof GroupedBarChart> = {
  title: "Charts/GroupedBarChart",
  component: GroupedBarChart,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof GroupedBarChart>;

/** Séries fictives (données simulées) au rythme réel des parutions : mensuelles, hebdomadaires, trimestrielles. */
function simulated() {
  const DAY = 86_400_000;
  const start = Date.UTC(2023, 0, 1);
  const end = Date.UTC(2026, 11, 20);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
  const monthly = (day: number, v0: number, step: number, min = -Infinity) => {
    const out: { time: number; value: number }[] = [];
    let v = v0;
    for (let t = start; t < end; ) {
      const d = new Date(t);
      out.push({ time: Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), day, 13, 30), value: Math.round(v * 10) / 10 });
      v = Math.max(min, v + rnd() * step);
      t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
    }
    return out;
  };
  const weekly = (v0: number, step: number) => {
    const out: { time: number; value: number }[] = [];
    let v = v0;
    for (let t = Date.UTC(2023, 0, 5, 13, 30); t < end; t += 7 * DAY) {
      out.push({ time: t, value: Math.round(v) });
      v = Math.max(180, v + rnd() * step);
    }
    return out;
  };
  const quarterly = () => {
    const out: { time: number; value: number }[] = [];
    for (let y = 2023; y <= 2026; y++) for (const m of [0, 3, 6, 9]) out.push({ time: Date.UTC(y, m, 27, 13, 30), value: Math.round((2 + rnd() * 4) * 10) / 10 });
    return out;
  };
  return [
    { id: "cpi", label: "Inflation (IPC, a/a)", unit: "%", colorSlot: 7, points: monthly(12, 3.4, 0.4, 1.5) },
    { id: "core", label: "Inflation sous-jacente", unit: "%", colorSlot: 4, points: monthly(12, 3.9, 0.3, 2) },
    { id: "pmi", label: "PMI manufacturier", unit: "", colorSlot: 0, points: monthly(1, 49, 2.4) },
    { id: "spmi", label: "PMI des services", unit: "", colorSlot: 2, points: monthly(3, 53, 2) },
    { id: "rate", label: "Taux directeur", unit: "%", colorSlot: 6, points: monthly(18, 5.25, 0.25, 3) },
    { id: "unemp", label: "Taux de chômage", unit: "%", colorSlot: 1, points: monthly(5, 3.8, 0.2, 3.4) },
    { id: "nfp", label: "Créations d'emplois (NFP)", unit: "k", colorSlot: 5, points: monthly(5, 180, 160) },
    { id: "gdp", label: "PIB (t/t annualisé)", unit: "%", colorSlot: 3, points: quarterly() },
    { id: "claims", label: "Inscriptions au chômage", unit: "k", colorSlot: 3, points: weekly(220, 18) },
  ];
}

function Demo({ ids, height = 360 }: { ids: string[]; height?: number }) {
  const all = useMemo(simulated, []);
  const [mode, setMode] = useState<"auto" | GroupedBarPeriod>("auto");
  const chosen = all.filter((s) => ids.includes(s.id));
  const period = mode === "auto" ? autoGroupedBarPeriod(chosen.map((s) => inferGroupedBarFrequency(s.points.map((p) => p.time)))) : mode;
  const buckets = groupDatedSeries(chosen, period);
  const groups: GroupedBarGroup[] = buckets.map((b) => {
    const { label, sublabel } = groupedBarPeriodLabels(b.start, period, "fr-FR");
    return {
      id: b.key,
      label,
      sublabel,
      values: Object.fromEntries(
        Object.entries(b.values).map(([id, v]) => [
          id,
          {
            value: v.value,
            details: [
              { label: "Parution", value: new Date(v.time).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) },
              ...(v.count > 1 ? [{ label: `Dernière des ${v.count} parutions`, value: `moyenne ${v.mean.toFixed(0)}` }] : []),
            ],
          },
        ]),
      ),
    };
  });
  const series: GroupedBarSeries[] = chosen.map((s) => ({ id: s.id, label: s.label, unit: s.unit, colorSlot: s.colorSlot }));
  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", gap: 4 }}>
        {(["auto", "week", "month", "quarter"] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m}>
            {m}
          </button>
        ))}
        <span style={{ opacity: 0.6, fontSize: 12, alignSelf: "center" }}>données simulées · période {period}</span>
      </div>
      <GroupedBarChart groups={groups} series={series} height={height} locale="fr-FR" />
    </div>
  );
}

export const Macro: Story = {
  name: "Économie d'un pays (données simulées)",
  render: () => <Demo ids={["cpi", "core", "pmi", "spmi", "rate", "unemp", "nfp", "gdp"]} />,
};

export const FewSeries: Story = {
  name: "Trois indicateurs",
  render: () => <Demo ids={["cpi", "pmi", "nfp"]} />,
};

export const WeeklyOnly: Story = {
  name: "Hebdomadaire seul (regroupement par semaine)",
  render: () => <Demo ids={["claims"]} />,
};

export const Empty: Story = {
  render: () => <GroupedBarChart groups={[]} series={[]} />,
};
