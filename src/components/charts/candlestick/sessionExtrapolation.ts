import type { Candle } from "./interfaces/Candle.interface";

const DAY_MS = 86_400_000;

/**
 * Passage date ↔ position en bougies hors des bougies chargées, au rythme des séances.
 *
 * Dans les bougies, la position d'une date est son rang : les nuits et les week-ends, sans bougie, ne prennent aucune
 * place. Au-delà (dessin ancré avant la première bougie chargée, ou dans la zone future), une extrapolation sur le temps
 * calendaire comptait chaque nuit et chaque week-end comme des heures de cotation : en 1 minute, où l'historique ne
 * couvre qu'un jour ou deux, une ancre posée quelques jours plus tôt partait des milliers de bougies trop loin, et la
 * pente d'un canal (prix par bougie) changeait d'une unité de temps à l'autre — le cours passait sous le bas du canal
 * en 1 minute et au-dessus en 15 minutes.
 *
 * Le modèle, appris sur les bougies chargées : les créneaux de la journée (UTC, de la taille d'une bougie) où il y a des
 * bougies sont cotés, les autres non — un profil commun du lundi au vendredi, un pour le samedi et un pour le dimanche
 * (vides quand aucune bougie ne tombe ces jours-là ; un CFD rouvre le dimanche soir). Au-delà d'un jour par bougie
 * (hebdomadaire, mensuel) : temps calendaire, comme avant.
 */
export interface SessionExtrapolation {
  /** Écart signé `to − from`, en bougies. */
  barsBetween(from: number, to: number): number;
  /** La date à `bars` bougies (signé) de `from`. Inverse de `barsBetween`. */
  dateAfter(from: number, bars: number): number;
}

const dayStart = (ms: number): number => Math.floor(ms / DAY_MS) * DAY_MS;

export function sessionExtrapolation(data: Candle[], spacingMs: number): SessionExtrapolation {
  const calendar: SessionExtrapolation = {
    barsBetween: (from, to) => (to - from) / spacingMs,
    dateAfter: (from, bars) => from + bars * spacingMs,
  };
  if (!(spacingMs > 0) || spacingMs > DAY_MS || data.length < 2) return calendar;

  // Créneaux de la journée : la taille d'une bougie, au moins une minute, un nombre entier par jour.
  const binCount = Math.max(1, Math.round(DAY_MS / Math.max(60_000, spacingMs)));
  const binMs = DAY_MS / binCount;
  const weekdays = new Uint8Array(binCount);
  const saturday = new Uint8Array(binCount);
  const sunday = new Uint8Array(binCount);
  const profileOfDay = (day: number): Uint8Array => (day === 6 ? saturday : day === 0 ? sunday : weekdays);
  for (const c of data) {
    const t = c.date.getTime();
    profileOfDay(new Date(t).getUTCDay())[Math.floor((t - dayStart(t)) / binMs) % binCount] = 1;
  }
  const fullDay = new Map<Uint8Array, number>([weekdays, saturday, sunday].map((p) => [p, p.reduce((sum, v) => sum + v * binMs, 0)]));
  if ([...fullDay.values()].every((v) => v === 0)) return calendar;
  const profileOf = (d: number): Uint8Array => profileOfDay(new Date(d).getUTCDay());

  // Temps coté dans [a, b) d'un même jour (a, b relatifs au début du jour), selon le profil de ce jour.
  const inDay = (covered: Uint8Array, a: number, b: number): number => {
    if (a === 0 && b === DAY_MS) return fullDay.get(covered)!;
    let sum = 0;
    for (let k = Math.floor(a / binMs); k * binMs < b && k < binCount; k++) {
      if (!covered[k]) continue;
      sum += Math.min(b, (k + 1) * binMs) - Math.max(a, k * binMs);
    }
    return sum;
  };
  const traded = (a: number, b: number): number => {
    let sum = 0;
    for (let d = dayStart(a); d < b; d += DAY_MS) sum += inDay(profileOf(d), Math.max(a, d) - d, Math.min(b, d + DAY_MS) - d);
    return sum;
  };

  return {
    barsBetween: (from, to) => (from <= to ? traded(from, to) : -traded(to, from)) / spacingMs,
    dateAfter: (from, bars) => {
      let remaining = Math.abs(bars) * spacingMs;
      if (remaining === 0) return from;
      const forward = bars > 0;
      let t = from;
      // Jour entier quand c'est possible, puis créneau par créneau dans le jour où l'on s'arrête.
      for (let guard = 0; guard < 400_000; guard++) {
        const d = forward ? dayStart(t) : t === dayStart(t) ? t - DAY_MS : dayStart(t);
        const covered = profileOf(d);
        const segFrom = forward ? t - d : 0;
        const segTo = forward ? DAY_MS : t - d;
        const avail = inDay(covered, segFrom, segTo);
        if (avail >= remaining) {
          if (forward) {
            for (let k = Math.floor(segFrom / binMs); k < binCount; k++) {
              if (!covered[k]) continue;
              const start = Math.max(segFrom, k * binMs);
              const len = (k + 1) * binMs - start;
              if (len >= remaining) return d + start + remaining;
              remaining -= len;
            }
          } else {
            for (let k = Math.ceil(segTo / binMs) - 1; k >= 0; k--) {
              if (!covered[k]) continue;
              const end = Math.min(segTo, (k + 1) * binMs);
              const len = end - k * binMs;
              if (len >= remaining) return d + end - remaining;
              remaining -= len;
            }
          }
          return forward ? d + DAY_MS : d;
        }
        remaining -= avail;
        t = forward ? d + DAY_MS : d;
      }
      return t;
    },
  };
}
