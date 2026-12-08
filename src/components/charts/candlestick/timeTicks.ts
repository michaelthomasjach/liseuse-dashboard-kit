/**
 * Graduations de l'axe du temps calées sur le calendrier : au zoom large, seulement les jours (« 05 », « 07 ») et le
 * nom du mois à son premier jour (« déc. ») ; en zoomant, les heures rondes s'intercalent (« 06:00 », « 12:00 »), puis
 * les quarts d'heure. Le libellé se lit sur la date elle-même : minuit → le jour, le 1er à minuit → le mois, le 1er
 * janvier → l'année, sinon l'heure.
 */
import type { Candle } from "./interfaces/Candle.interface";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** Pas possibles, du plus fin au plus large. Les pas d'un jour et plus suivent le calendrier local. */
const STEPS: { ms: number; kind: "time" | "day" | "month" | "year"; n: number }[] = [
  { ms: 5 * MIN, kind: "time", n: 5 },
  { ms: 15 * MIN, kind: "time", n: 15 },
  { ms: 30 * MIN, kind: "time", n: 30 },
  { ms: HOUR, kind: "time", n: 60 },
  { ms: 3 * HOUR, kind: "time", n: 180 },
  { ms: 6 * HOUR, kind: "time", n: 360 },
  { ms: 12 * HOUR, kind: "time", n: 720 },
  { ms: DAY, kind: "day", n: 1 },
  { ms: 2 * DAY, kind: "day", n: 2 },
  { ms: 7 * DAY, kind: "day", n: 7 },
  { ms: 30 * DAY, kind: "month", n: 1 },
  { ms: 91 * DAY, kind: "month", n: 3 },
  { ms: 365 * DAY, kind: "year", n: 1 },
];

/** Repère de la case de calendrier d'une date pour un pas donné : deux dates de la même case ont le même repère. */
function bucket(d: Date, step: (typeof STEPS)[number]): number {
  switch (step.kind) {
    case "time":
      return Math.floor((d.getHours() * 60 + d.getMinutes()) / step.n) + d.getFullYear() * 1e6 + (d.getMonth() * 31 + d.getDate()) * 1e3;
    case "day": {
      // Jours de 2 ou 7 : les jours du mois multiples du pas (1, 3, 5… ou 1, 8, 15, 22), le mois repartant à 1.
      const day = d.getDate() - 1;
      return d.getFullYear() * 1e4 + d.getMonth() * 100 + Math.floor(day / step.n);
    }
    case "month":
      return d.getFullYear() * 100 + Math.floor(d.getMonth() / step.n);
    case "year":
      return d.getFullYear();
  }
}

/**
 * Valeurs des graduations (index de bougie + 0,5, le milieu de la bougie) pour la vue [i0, i1], avec au moins
 * `minSpacingPx` entre deux graduations.
 */
export function calendarTickValues(data: readonly Candle[], i0: number, i1: number, width: number, minSpacingPx = 64): number[] {
  const from = Math.max(0, Math.floor(i0));
  const to = Math.min(data.length - 1, Math.ceil(i1));
  if (to <= from || width <= 0) return [];
  const pxPerCandle = width / Math.max(1, i1 - i0);
  // Durée moyenne d'une bougie (les week-ends sans cotation comptent : on mesure sur les données elles-mêmes).
  const span = data[to]!.date.getTime() - data[from]!.date.getTime();
  const msPerCandle = span / Math.max(1, to - from);
  if (!(msPerCandle > 0)) return [];
  const msPerPx = msPerCandle / pxPerCandle;
  // Pas choisi sur les données elles-mêmes : on compte les changements de case dans la vue (les nuits et week-ends
  // sans cotation ne comptent pas), et on garde le pas le plus fin dont l'écart moyen reste lisible.
  const count = (step: (typeof STEPS)[number]): number => {
    let n = 0;
    let p = bucket(data[from]!.date, step);
    for (let i = from + 1; i <= to; i++) {
      const b = bucket(data[i]!.date, step);
      if (b !== p) n++;
      p = b;
    }
    return n;
  };
  const step =
    STEPS.find((s) => s.ms >= msPerCandle * 0.99 && (count(s) === 0 || width / count(s) >= minSpacingPx * 1.2)) ??
    STEPS[STEPS.length - 1]!;
  void msPerPx;
  const ticks: number[] = [];
  let prev = bucket(data[Math.max(0, from - 1)]!.date, step);
  let lastPx = -Infinity;
  for (let i = from; i <= to; i++) {
    const b = bucket(data[i]!.date, step);
    if (b !== prev || (i === 0 && from === 0)) {
      const px = (i - i0) * pxPerCandle;
      if (px - lastPx >= minSpacingPx * 0.75) {
        ticks.push(i + 0.5);
        lastPx = px;
      }
    }
    prev = b;
  }
  return ticks;
}

/** Libellé d'une graduation, lu sur sa date (voir le commentaire du fichier). */
export function calendarTickLabel(d: Date, locale?: string, prev?: Date): string {
  // Première bougie d'un nouveau jour (la séance ne commence pas forcément à minuit) : le jour, le mois ou l'année.
  const newDay = prev
    ? prev.getFullYear() !== d.getFullYear() || prev.getMonth() !== d.getMonth() || prev.getDate() !== d.getDate()
    : d.getHours() === 0 && d.getMinutes() === 0;
  if (newDay) {
    const newYear = prev ? prev.getFullYear() !== d.getFullYear() : d.getMonth() === 0 && d.getDate() === 1;
    const newMonth = prev ? newYear || prev.getMonth() !== d.getMonth() : d.getDate() === 1;
    if (newYear) return String(d.getFullYear());
    if (newMonth) return new Intl.DateTimeFormat(locale, { month: "short" }).format(d);
    return String(d.getDate()).padStart(2, "0");
  }
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
