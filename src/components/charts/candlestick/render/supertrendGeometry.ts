import type { IndicatorSupertrendPoint } from "../interfaces/IndicatorSupertrendPoint.interface";

export interface SupertrendRun {
  trend: "up" | "down";
  points: { i: number; value: number }[];
}

export interface SupertrendFlip {
  i: number;
  value: number;
  kind: "buy" | "sell";
}

/** Découpe le Supertrend en tronçons d'une seule tendance, comme les plateformes de marché : à chaque bascule, la ligne
 *  de l'ancienne bande s'arrête et celle de la nouvelle repart à la bougie de bascule, sans trait qui les relie. Les
 *  bascules (Achat à la reprise de la hausse, Vente à celle de la baisse) portent les étiquettes ▲B / ▼S. */
export function supertrendGeometry(points: { i: number; value: IndicatorSupertrendPoint }[]): { runs: SupertrendRun[]; flips: SupertrendFlip[] } {
  const runs: SupertrendRun[] = [];
  const flips: SupertrendFlip[] = [];
  let run: SupertrendRun | null = null;
  for (const p of points) {
    const trend = p.value.trend;
    if (!run || run.trend !== trend) {
      if (run) flips.push({ i: p.i, value: p.value.value, kind: trend === "up" ? "buy" : "sell" });
      run = { trend, points: [] };
      runs.push(run);
    }
    run.points.push({ i: p.i, value: p.value.value });
  }
  return { runs, flips };
}
