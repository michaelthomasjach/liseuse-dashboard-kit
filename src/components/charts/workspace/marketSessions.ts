/**
 * Horaires des places boursières pour la barre d'état de l'espace de travail : ouverte ou fermée maintenant, et dans
 * combien de temps elle ferme (ou ouvre). Les heures sont celles de la place, dans son propre fuseau (IANA) : le
 * passage à l'heure d'été suit donc tout seul. Pas de jours fériés : l'application les signale par `closedToday`.
 */
export interface MarketSession {
  id: string;
  /** Nom court affiché (« Euronext Paris », « NYSE »). */
  name: string;
  /** Fuseau IANA de la place (« Europe/Paris », « America/New_York »). */
  timeZone: string;
  /** Ouverture et clôture, heure locale de la place, « HH:MM ». */
  open: string;
  close: string;
  /** Jours d'ouverture, 0 = dimanche … 6 = samedi. Défaut : lundi à vendredi. */
  days?: number[];
  /** Ouverte en continu (cryptomonnaies). */
  alwaysOpen?: boolean;
  /** Fermée aujourd'hui (jour férié connu de l'application). */
  closedToday?: boolean;
}

export interface MarketSessionStatus {
  open: boolean;
  /** Millisecondes avant le prochain changement (clôture si ouverte, ouverture sinon) ; null en continu. */
  msUntilChange: number | null;
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/** Jour de la semaine et minute du jour à l'instant donné, dans le fuseau donné. */
export function zonedClock(now: Date, timeZone: string): { weekday: number; minute: number; second: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  return { weekday: WEEKDAYS[get("weekday")] ?? 0, minute: Number(get("hour")) * 60 + Number(get("minute")), second: Number(get("second")) };
}

export function marketSessionStatus(session: MarketSession, now: Date = new Date()): MarketSessionStatus {
  if (session.alwaysOpen) return { open: true, msUntilChange: null };
  const days = session.days ?? [1, 2, 3, 4, 5];
  const { weekday, minute, second } = zonedClock(now, session.timeZone);
  const openMin = minutesOf(session.open);
  const closeMin = minutesOf(session.close);
  const nowMin = minute + second / 60;
  const tradingToday = days.includes(weekday) && !session.closedToday;
  if (tradingToday && nowMin >= openMin && nowMin < closeMin) return { open: true, msUntilChange: Math.round((closeMin - nowMin) * 60000) };
  for (let d = 0; d <= 7; d++) {
    const day = (weekday + d) % 7;
    if (!days.includes(day)) continue;
    if (d === 0 && (!tradingToday || nowMin >= openMin)) continue;
    return { open: false, msUntilChange: Math.round((d * 1440 + openMin - nowMin) * 60000) };
  }
  return { open: false, msUntilChange: null };
}

/** « 2 h 05 », « 12 min », « 3 j 4 h ». */
export function formatCountdown(ms: number): string {
  const totalMin = Math.max(0, Math.ceil(ms / 60000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d} j ${h} h`;
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")}`;
  return `${m} min`;
}

/** Décalage du fuseau par rapport à UTC à cet instant, en minutes (Paris l'hiver : +60). */
export function utcOffsetMinutes(now: Date, timeZone: string): number {
  const local = zonedClock(now, timeZone).minute;
  const utc = now.getUTCHours() * 60 + now.getUTCMinutes();
  let d = local - utc;
  if (d > 720) d -= 1440;
  if (d < -720) d += 1440;
  return d;
}

/** Séance du jour sur une frise de 24 h en UTC : un ou deux segments [début, fin) en minutes (deux si elle passe minuit). */
export function sessionSegmentsUtc(session: MarketSession, now: Date = new Date()): [number, number][] {
  if (session.alwaysOpen) return [[0, 1440]];
  const off = utcOffsetMinutes(now, session.timeZone);
  const norm = (m: number) => ((m % 1440) + 1440) % 1440;
  const a = norm(minutesOf(session.open) - off);
  const b = norm(minutesOf(session.close) - off);
  if (a < b) return [[a, b]];
  return [
    [a, 1440],
    [0, b],
  ].filter(([x, y]) => y > x) as [number, number][];
}

/** « 14:30 » en UTC. */
export function utcHHMM(m: number): string {
  const n = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
}
