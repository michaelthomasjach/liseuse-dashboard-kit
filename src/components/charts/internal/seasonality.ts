import type { Candle } from "../CandlestickChart";

/** How the reference year is sliced into buckets — "day" is the finest and what SeasonalityView
 *  actually renders with today (a real per-session curve, not smoothed away — every session gets
 *  its own bucket, placed at its own calendar date within the year, see `computeSeasonality`). */
export type SeasonalityGranularity = "day" | "week" | "month" | "quarter" | "year";

/** One year's own contribution to a bucket — kept around (not collapsed into just the average)
 *  so future features can be built as pure consumption of this same shape, without touching the
 *  engine's own traversal logic: dispersion bands and individual-occurrence overlays both just
 *  read this array directly, a weighted average re-weights it instead of `average`'s plain mean,
 *  and an automatic filter (e.g. dropping outlier years) can prune it before averaging. */
export interface SeasonalityOccurrence {
  year: number;
  /** % change from that year's own reference (its first available close, at or after Jan 1) to
   *  this bucket's own representative close (its last available one, at or before the bucket's
   *  end) — a cumulative "how far is the typical year at this point" reading, not a
   *  bucket-over-bucket delta. */
  value: number;
}

export interface SeasonalityBucket {
  /** 0-based position within the reference year — 0-364 for "day" (the calendar day of a non-leap
   *  year, see `calendarDayIndex`: 0 = Jan 1, 59 = Mar 1, 364 = Dec 31, whatever the asset's number
   *  of sessions per year — 252 for an index, ~260 for forex, 365 for a crypto), 0-51 for
   *  "week", 0-11 for "month", 0-3 for "quarter", always 0 for "year" (a single bucket covering
   *  the whole thing) — except -1, the synthetic "start of year" reference bucket every included
   *  year gets an
   *  `average`/every own `occurrences[].value` of exactly 0 at (see `computeSeasonality`'s own
   *  doc), so every line visibly starts from the same shared anchor instead of wherever its own
   *  first real bucket happens to already be. */
  index: number;
  /** Display label, e.g. "Semaine 12", "Mars", "T2", "Année". */
  label: string;
  /** Plain arithmetic mean of `occurrences[].value` — deliberately not configurable (weighting is
   *  a listed future extension, see `SeasonalityOccurrence`'s own doc comment) so this stays a
   *  pure, obvious "average of what's there" today. One exception, "day" only: the mean is taken over
   *  every year at that calendar day, not only the years that happen to have a session on it — a
   *  year without one (weekend, holiday) counts at its last close before it, a year whose first
   *  session is still to come at 0 %, and a finished year past its last session at its year-end
   *  value (see `computeSeasonality`). */
  average: number;
  /** Médiane des mêmes valeurs que `average` (même report des années finies en fin d'année) : moins tirée par une
   *  année extrême (+5000 % du bitcoin en 2013) que la moyenne. */
  median: number;
  occurrences: SeasonalityOccurrence[];
}

export interface SeasonalityResult {
  granularity: SeasonalityGranularity;
  /** Only buckets at least one included year actually has data for — a bucket past the end of
   *  the current (incomplete) year, say, is simply absent rather than showing as a false zero. */
  buckets: SeasonalityBucket[];
  /** Years that contributed at least one occurrence, ascending — not necessarily every year
   *  present in `data`, since `excludedYears` can drop some and a year with no candles at all
   *  (shouldn't happen, but isn't assumed) contributes none either. */
  years: number[];
}

const DAY_BUCKET_COUNT = 365;
const MS_PER_DAY = 86_400_000;

/**
 * Jour de l'année d'une date (UTC), compté dans une année non bissextile : 0 = 1er janvier, 59 = 1er mars, 364 =
 * 31 décembre. Le 29 février d'une année bissextile tombe sur le 28 et les jours suivants reprennent la place qu'ils
 * ont les autres années : les mois tombent au même endroit pour toutes les années, et l'axe s'arrête au 31 décembre.
 * C'est la position des séances de la vue Saisonnalité (granularité "day"), quel que soit le nombre de séances par an
 * de l'actif (5 j/7 pour une action, un indice ou le forex, 7 j/7 pour une crypto).
 */
export function calendarDayIndex(date: Date): number {
  const month = date.getUTCMonth();
  const day = month === 1 ? Math.min(date.getUTCDate(), 28) : date.getUTCDate();
  return Math.round((Date.UTC(2001, month, day) - Date.UTC(2001, 0, 1)) / MS_PER_DAY);
}
const WEEK_BUCKET_COUNT = 52;
const MONTH_LABELS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

// Shared by "week" bucketing below (see bucketIndexFor) — a date's own 0-based offset from Jan 1
// of its *own* year (so Dec 31 of a leap year is 365, folded down to the last bucket by each
// caller rather than getting a sparse 366th bucket only leap years could ever contribute to).
// "day" uses `calendarDayIndex` instead (Feb 29 folded onto Feb 28, so months line up exactly).
function dayOfYear(date: Date): number {
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  const today = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.round((today - yearStart) / MS_PER_DAY);
}

function bucketCountFor(granularity: SeasonalityGranularity): number {
  switch (granularity) {
    case "day":
      return DAY_BUCKET_COUNT;
    case "week":
      return WEEK_BUCKET_COUNT;
    case "month":
      return 12;
    case "quarter":
      return 4;
    case "year":
      return 1;
  }
}

// Not called for "day" (see the main loop's own calendar-day handling below).
function bucketIndexFor(date: Date, granularity: Exclude<SeasonalityGranularity, "day">): number {
  switch (granularity) {
    case "week":
      // A leap-ish 53rd week's worth of overflow days folds into the last bucket instead of
      // getting a sparse bucket of its own that only a handful of years could ever contribute to.
      return Math.min(Math.floor(dayOfYear(date) / 7), WEEK_BUCKET_COUNT - 1);
    case "month":
      return date.getUTCMonth();
    case "quarter":
      return Math.floor(date.getUTCMonth() / 3);
    case "year":
      return 0;
  }
}

function bucketLabel(index: number, granularity: SeasonalityGranularity): string {
  switch (granularity) {
    case "day":
      return `Jour ${index + 1}`;
    case "week":
      return `Semaine ${index + 1}`;
    case "month":
      return MONTH_LABELS[index];
    case "quarter":
      return `T${index + 1}`;
    case "year":
      return "Année";
  }
}

/**
 * Aggregates `data` into an average seasonal path across its own historical years — pure,
 * independent of any rendering: takes candles and a config, returns numbers. Each included year
 * is one "occurrence": rebased to a % change from its own first available close (so years at very
 * different price levels still compare on equal footing, same rebasing idea `CandlestickChart`'s
 * own symbol-overlay comparison uses), then read off at each bucket's own last available close
 * within it.
 *
 * "day" : chaque séance est placée à sa date dans l'année (`calendarDayIndex`, 0 = 1er janvier, 364 = 31 décembre),
 * pas à son rang de séance. Le rang supposait une année de 252 séances : le bitcoin (365 séances par an) et le forex
 * (~260) débordaient au-delà de décembre et le réticule affichait des dates de l'année suivante. Avec la date, une
 * courbe tient de janvier à décembre quel que soit le nombre de séances de l'actif, et les mois de l'axe tombent au bon
 * endroit. Les années n'ont pas toutes une séance le même jour (week-ends, jours fériés) : la moyenne et la médiane d'un
 * jour se calculent donc sur toutes les années, chacune à sa dernière clôture connue ce jour-là (celle du vendredi un
 * samedi), à 0 % avant sa première séance, à sa valeur de fin d'année après sa dernière séance si elle est terminée —
 * jamais sur les seules années qui cotent ce jour-là, qui changeraient d'un jour à l'autre et feraient sauter la
 * courbe. Les `occurrences`, elles, ne gardent que les vraies séances : la courbe de chaque année s'arrête où
 * s'arrêtent ses données (l'année en cours à sa dernière séance, pas plus loin). Un jour sans aucune séance (1er
 * janvier d'un indice) n'a pas de bucket.
 *
 * `average` is the plain mean of every year's own value at that bucket — see
 * `SeasonalityOccurrence`'s doc comment for how future features (dispersion bands, individual
 * occurrences, weighted averages, automatic filters) are meant to build on the same `occurrences`
 * array instead of changing this traversal.
 *
 * `buckets[0]` (the earliest real bucket some year actually has data for) is *not* necessarily
 * every included year's own 0% starting point — it's already that year's cumulative change by the
 * end of that bucket, which is rarely exactly 0. Without an explicit anchor, every line would
 * appear to "start" wherever its own first real bucket already happens to be (visibly already up
 * or down), with no shared reference the way every year trivially shares one at its own true
 * start. A synthetic bucket at index -1 is prepended for that: every year that contributed at
 * least one real occurrence gets an entry there too, always exactly 0 by construction (it *is*
 * each year's own reference point, divided by itself) — so every line visibly starts from the same
 * shared (-1, 0%) anchor before diverging into its own real buckets. Skipped for "year"
 * granularity, whose single real bucket is meant to read as one summary number, not a line.
 */
/** Médiane d'une liste non vide. */
function medianOf(values: number[]): number {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Jour de janvier au-delà duquel la première année de l'historique est jugée entamée (premier jour de bourse au plus
 *  tard vers le 4 janvier ; marge pour un historique qui commence au premier jour ouvré après les fêtes). */
const FULL_YEAR_FIRST_DAY = 10;

/**
 * Retire la première année de l'historique quand elle commence en cours d'année (cotation ouverte en octobre,
 * historique qui démarre en mars…) : la saisonnalité compte les séances de chaque année depuis sa première, une année
 * entamée en octobre aurait placé ses séances d'octobre sur celles de janvier des autres années. Gardée si c'est la
 * seule année. Bougies triées par date, comme partout ailleurs.
 */
export function withoutPartialFirstYear(candles: Candle[]): Candle[] {
  const first = candles[0];
  if (!first) return candles;
  const year = first.date.getUTCFullYear();
  const partial = first.date.getUTCMonth() > 0 || first.date.getUTCDate() > FULL_YEAR_FIRST_DAY;
  if (!partial) return candles;
  const rest = candles.filter((c) => c.date.getUTCFullYear() > year);
  return rest.length ? rest : candles;
}

export function computeSeasonality(
  rawData: Candle[],
  granularity: SeasonalityGranularity,
  excludedYears?: ReadonlySet<number> | number[]
): SeasonalityResult {
  const excluded = excludedYears instanceof Set ? excludedYears : new Set(excludedYears ?? []);
  const data = withoutPartialFirstYear(rawData);

  // Grouped by year first (not bucketed directly) since each year needs its own reference (its
  // own first close) before any of its candles can be turned into a bucket value.
  const byYear = new Map<number, Candle[]>();
  for (const candle of data) {
    const year = candle.date.getUTCFullYear();
    if (excluded.has(year)) continue;
    const forYear = byYear.get(year);
    if (forYear) forYear.push(candle);
    else byYear.set(year, [candle]);
  }

  const bucketCount = bucketCountFor(granularity);
  const occurrencesByBucket: SeasonalityOccurrence[][] = Array.from({ length: bucketCount }, () => []);
  const contributingYears = new Set<number>();
  // "day" only: each year's value on every calendar day of its range, last close carried over
  // the days without a session — what the mean and the median read (see this function's doc).
  const latestYear = Math.max(...byYear.keys());
  const dayValuesByYear: (number | undefined)[][] = [];

  for (const [year, candles] of byYear) {
    if (candles.length === 0) continue;
    const reference = candles[0].close;
    if (reference === 0) continue;

    if (granularity === "day") {
      // Each session at its own calendar day (see `calendarDayIndex`); the 29th of February shares
      // the 28th's bucket, the later of the two (last one wins) kept.
      const byDay = new Map<number, number>();
      for (const candle of candles) byDay.set(calendarDayIndex(candle.date), ((candle.close / reference) - 1) * 100);
      for (const [idx, value] of byDay) occurrencesByBucket[idx].push({ year, value });
      contributingYears.add(year);
      // Dense row for the mean: 0 before the first session, last close carried forward after
      // each one, up to Dec 31 for a finished year and up to its last session for the year in
      // progress (nothing past "today").
      const last = candles[candles.length - 1];
      const finished = year < latestYear || (last.date.getUTCMonth() === 11 && last.date.getUTCDate() >= 24);
      const lastIndex = finished ? DAY_BUCKET_COUNT - 1 : calendarDayIndex(last.date);
      const row: (number | undefined)[] = new Array(DAY_BUCKET_COUNT).fill(undefined);
      let carried = 0;
      for (let idx = 0; idx <= lastIndex; idx++) {
        const own = byDay.get(idx);
        if (own !== undefined) carried = own;
        row[idx] = carried;
      }
      dayValuesByYear.push(row);
      continue;
    }

    // Last candle seen (candles are date-ordered, same assumption every date-indexed feature in
    // this library already makes) within each bucket is that bucket's own representative close.
    const lastCloseByBucket = new Map<number, number>();
    for (const candle of candles) {
      lastCloseByBucket.set(bucketIndexFor(candle.date, granularity), candle.close);
    }
    for (const [idx, close] of lastCloseByBucket) {
      occurrencesByBucket[idx].push({ year, value: ((close / reference) - 1) * 100 });
      contributingYears.add(year);
    }
  }

  const buckets: SeasonalityBucket[] = [];
  // Every contributing year is 0% at its own true start, by construction — see this function's
  // own doc comment for why that needs an explicit bucket rather than relying on `buckets[0]`.
  if (granularity !== "year" && contributingYears.size > 0) {
    const referenceOccurrences = Array.from(contributingYears)
      .sort((a, b) => a - b)
      .map((year) => ({ year, value: 0 }));
    buckets.push({ index: -1, label: "Réf.", average: 0, median: 0, occurrences: referenceOccurrences });
  }
  for (let idx = 0; idx < bucketCount; idx++) {
    const occurrences = occurrencesByBucket[idx];
    if (occurrences.length === 0) continue;
    // "day": every year at this calendar day, not only the ones with a session on it (see this
    // function's doc) — otherwise the set of years would change from one day to the next (each
    // year has its weekends on different dates) and the line would jump for no seasonal reason.
    // `occurrences` keeps only real sessions: each year's own line still stops where its data does.
    const values = granularity === "day" ? dayValuesByYear.flatMap((row) => (row[idx] === undefined ? [] : [row[idx] as number])) : occurrences.map((o) => o.value);
    const average = values.reduce((total, v) => total + v, 0) / values.length;
    buckets.push({ index: idx, label: bucketLabel(idx, granularity), average, median: medianOf(values), occurrences });
  }

  return { granularity, buckets, years: Array.from(contributingYears).sort((a, b) => a - b) };
}
