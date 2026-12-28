import type { Candle } from "../CandlestickChart";

/**
 * Préréglages du filtre d'années de la saisonnalité : cycles électoraux par région, périodes (COVID, crise de 2008,
 * récessions), cycles de taux directeurs, performance du symbole. Chaque préréglage donne un ensemble d'années ; le
 * filtre coche l'union (ou l'intersection) des préréglages actifs, la moyenne est calculée sur les années cochées.
 *
 * Tables statiques, vérifiées à la main (sources dans les commentaires). Une élection anticipée ou un changement de
 * taux à venir s'ajoute ici, dans la table concernée — rien n'est téléchargé.
 */

export type SeasonalityRegion = "US" | "FR" | "DE" | "IT" | "ES" | "EU" | "GB" | "JP";

/** Libellé dans les trois langues de l'interface (`uiTable`). */
export interface PresetText {
  fr: string;
  en: string;
  es: string;
}

export type SeasonalityPresetGroup = "elections" | "periods" | "rates" | "performance";

export interface SeasonalityPreset {
  id: string;
  group: SeasonalityPresetGroup;
  /** Région de l'élection (groupe « elections »), pour le titre de sa section. */
  region?: SeasonalityRegion;
  label: PresetText;
  /** Info-bulle : ce que le préréglage retient, et pour les préréglages calculés, que l'année en cours n'est pas comptée. */
  title: PresetText;
  /** Calculé sur les cours du symbole (année en cours, incomplète, exclue). */
  computed?: boolean;
}

// ---------------------------------------------------------------------------------------------------------------
// Élections (années où le scrutin a eu lieu ; un scrutin à deux tours la même année compte une fois)
// ---------------------------------------------------------------------------------------------------------------

/** États-Unis : présidentielle tous les 4 ans, fixée par la Constitution (1er mardi après le 1er lundi de novembre
 *  des années divisibles par 4) — d'où un cycle calculé plutôt qu'une table. */
export const isUSPresidentialElectionYear = (year: number) => year % 4 === 0;
export const isUSPostElectionYear = (year: number) => year % 4 === 1;
export const isUSMidtermElectionYear = (year: number) => year % 4 === 2;
export const isUSPreElectionYear = (year: number) => year % 4 === 3;

/** France, élection présidentielle au suffrage universel (Ve République) : 1965, 1969 (démission de De Gaulle),
 *  1974 (décès de Pompidou), 1981, 1988, 1995, septennat puis quinquennat à partir de 2002 (référendum de 2000).
 *  Source : Conseil constitutionnel, résultats des élections présidentielles. Prochaine prévue : 2027. */
export const FR_PRESIDENTIAL_ELECTIONS = [1965, 1969, 1974, 1981, 1988, 1995, 2002, 2007, 2012, 2017, 2022];
export const FR_NEXT_PRESIDENTIAL = 2027;

/** France, élections législatives (Assemblée nationale, Ve République), dissolutions comprises (1962, 1968, 1981,
 *  1988, 1997, 2024). Source : ministère de l'Intérieur, résultats des élections législatives. */
export const FR_LEGISLATIVE_ELECTIONS = [1958, 1962, 1967, 1968, 1973, 1978, 1981, 1986, 1988, 1993, 1997, 2002, 2007, 2012, 2017, 2022, 2024];

/** Allemagne, élections au Bundestag (fédérales), anticipées comprises (1972, 1983, 2005, 2025). Source : Der
 *  Bundeswahlleiter, résultats des élections au Bundestag depuis 1949. */
export const DE_BUNDESTAG_ELECTIONS = [1949, 1953, 1957, 1961, 1965, 1969, 1972, 1976, 1980, 1983, 1987, 1990, 1994, 1998, 2002, 2005, 2009, 2013, 2017, 2021, 2025];

/** Union européenne, élections au Parlement européen (au suffrage direct depuis 1979, tous les 5 ans). Source :
 *  Parlement européen, résultats des élections européennes. */
export const EU_PARLIAMENT_ELECTIONS = [1979, 1984, 1989, 1994, 1999, 2004, 2009, 2014, 2019, 2024];

/** Royaume-Uni, élections générales (Chambre des communes) ; 1974 a connu deux scrutins (février et octobre).
 *  Source : House of Commons Library, « General election results from 1918 ». */
export const GB_GENERAL_ELECTIONS = [1945, 1950, 1951, 1955, 1959, 1964, 1966, 1970, 1974, 1979, 1983, 1987, 1992, 1997, 2001, 2005, 2010, 2015, 2017, 2019, 2024];

/** Japon, élections générales à la Chambre des représentants depuis 1946. Source : ministère des Affaires intérieures
 *  et des Communications (総務省), résultats des élections générales. */
export const JP_GENERAL_ELECTIONS = [1946, 1947, 1949, 1952, 1953, 1955, 1958, 1960, 1963, 1967, 1969, 1972, 1976, 1979, 1980, 1983, 1986, 1990, 1993, 1996, 2000, 2003, 2005, 2009, 2012, 2014, 2017, 2021, 2024];

/** Italie, élections générales (Chambre des députés et Sénat) depuis 1948. Source : ministère de l'Intérieur
 *  italien, archives historiques des élections (Eligendo). */
export const IT_GENERAL_ELECTIONS = [1948, 1953, 1958, 1963, 1968, 1972, 1976, 1979, 1983, 1987, 1992, 1994, 1996, 2001, 2006, 2008, 2013, 2018, 2022];

/** Espagne, élections générales (Cortes) depuis 1977 ; 2019 a connu deux scrutins (avril et novembre). Source :
 *  ministère de l'Intérieur espagnol, résultats électoraux. */
export const ES_GENERAL_ELECTIONS = [1977, 1979, 1982, 1986, 1989, 1993, 1996, 2000, 2004, 2008, 2011, 2015, 2016, 2019, 2023];

// ---------------------------------------------------------------------------------------------------------------
// Périodes
// ---------------------------------------------------------------------------------------------------------------

/** Récessions américaines datées par le NBER (Business Cycle Dating Committee) : les années qui contiennent au
 *  moins un mois de récession, du mois qui suit le pic au creux — janv.-nov. 1970 (pic de déc. 1969),
 *  déc. 1973-mars 1975, févr.-juil. 1980, août 1981-nov. 1982, août 1990-mars 1991, avr.-nov. 2001,
 *  janv. 2008-juin 2009 (pic de déc. 2007), mars-avr. 2020. Source : NBER, « US Business Cycle Expansions and
 *  Contractions ». */
export const US_RECESSION_YEARS = [1970, 1973, 1974, 1975, 1980, 1981, 1982, 1990, 1991, 2001, 2008, 2009, 2020];

// ---------------------------------------------------------------------------------------------------------------
// Cycles de taux directeurs : variation nette sur l'année civile (hausse si le taux finit l'année plus haut qu'il ne
// l'a commencée, baisse s'il finit plus bas ; une année sans variation nette — 1995 pour la Fed, 1999 et 2011 pour la
// BCE — n'est dans aucune des deux listes).
// ---------------------------------------------------------------------------------------------------------------

/** Fed, cible des fonds fédéraux depuis 1990. Source : Federal Reserve, « Open Market Operations — Policy tools »
 *  (historique des décisions du FOMC). */
export const FED_HIKE_YEARS = [1994, 1997, 1999, 2000, 2004, 2005, 2006, 2015, 2016, 2017, 2018, 2022, 2023];
export const FED_CUT_YEARS = [1990, 1991, 1992, 1996, 1998, 2001, 2002, 2003, 2007, 2008, 2019, 2020, 2024, 2025];

/** BCE, taux de la facilité de dépôt depuis 1999 (le taux directeur de référence de la BCE). Source : BCE, « Key ECB
 *  interest rates ». 2013 : seul le taux de refinancement a baissé, la facilité de dépôt est restée à 0 %. */
export const ECB_HIKE_YEARS = [2000, 2005, 2006, 2007, 2022, 2023];
export const ECB_CUT_YEARS = [2001, 2002, 2003, 2008, 2009, 2012, 2014, 2015, 2016, 2019, 2024, 2025];

// ---------------------------------------------------------------------------------------------------------------
// Régions affichées selon le pays du symbole
// ---------------------------------------------------------------------------------------------------------------

/** Pays de la zone euro (membres de l'UEM) : leurs symboles reçoivent aussi les élections européennes et la BCE. */
const EURO_AREA = new Set(["AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV", "MT", "NL", "PT", "SI", "SK", "BG"]);

/**
 * Les régions dont on propose les élections, pour le pays du symbole (code ISO à deux lettres, « EU » pour la zone
 * euro, « WORLD » ou rien pour un actif mondial) : le pays lui-même s'il a une table, l'Union européenne pour la zone
 * euro, et toujours les États-Unis (moteur mondial des marchés). Actif mondial (or, pétrole, crypto) : États-Unis et
 * Union européenne. Zone euro sans pays précis : Union européenne, Allemagne et France.
 */
export function seasonalityRegionsFor(country: string | null | undefined): SeasonalityRegion[] {
  const c = (country ?? "").trim().toUpperCase();
  const own: Record<string, SeasonalityRegion> = { FR: "FR", DE: "DE", IT: "IT", ES: "ES", GB: "GB", UK: "GB", JP: "JP" };
  if (c === "US") return ["US"];
  if (c === "EU" || c === "EZ" || c === "EA") return ["EU", "DE", "FR", "US"];
  if (EURO_AREA.has(c)) return [...(own[c] ? [own[c]] : []), "EU", "US"];
  if (own[c]) return [own[c], "US"];
  return ["US", "EU"];
}

/** Le symbole relève de la zone euro : on propose aussi les cycles de la BCE. */
export const isEuroAreaSymbol = (country: string | null | undefined) => {
  const c = (country ?? "").trim().toUpperCase();
  return c === "EU" || c === "EZ" || c === "EA" || EURO_AREA.has(c);
};

export const REGION_LABELS: Record<SeasonalityRegion, PresetText> = {
  US: { fr: "États-Unis", en: "United States", es: "Estados Unidos" },
  FR: { fr: "France", en: "France", es: "Francia" },
  DE: { fr: "Allemagne", en: "Germany", es: "Alemania" },
  IT: { fr: "Italie", en: "Italy", es: "Italia" },
  ES: { fr: "Espagne", en: "Spain", es: "España" },
  EU: { fr: "Union européenne", en: "European Union", es: "Unión Europea" },
  GB: { fr: "Royaume-Uni", en: "United Kingdom", es: "Reino Unido" },
  JP: { fr: "Japon", en: "Japan", es: "Japón" },
};

export const GROUP_LABELS: Record<SeasonalityPresetGroup, PresetText> = {
  elections: { fr: "Élections", en: "Elections", es: "Elecciones" },
  periods: { fr: "Périodes", en: "Periods", es: "Periodos" },
  rates: { fr: "Cycles de taux", en: "Rate cycles", es: "Ciclos de tipos" },
  performance: { fr: "Performance", en: "Performance", es: "Rendimiento" },
};

const T = (fr: string, en: string, es: string): PresetText => ({ fr, en, es });
const COMPUTED_NOTE = T(
  " Calculé sur les cours de ce symbole ; l'année en cours, incomplète, n'est pas comptée.",
  " Computed from this symbol's prices; the current, incomplete year is not counted.",
  " Calculado con las cotizaciones de este símbolo; el año en curso, incompleto, no se cuenta.",
);

const ELECTION_PRESETS: Record<SeasonalityRegion, SeasonalityPreset[]> = {
  US: [
    { id: "us-election", group: "elections", region: "US", label: T("Présidentielle", "Presidential", "Presidenciales"), title: T("Années d'élection présidentielle américaine (2016, 2020, 2024…)", "US presidential election years (2016, 2020, 2024…)", "Años de elecciones presidenciales de EE. UU. (2016, 2020, 2024…)") },
    { id: "us-post", group: "elections", region: "US", label: T("Post-électorale", "Post-election", "Postelectoral"), title: T("1re année du mandat présidentiel américain (2017, 2021, 2025…)", "1st year of the US presidential term (2017, 2021, 2025…)", "1.er año del mandato presidencial de EE. UU. (2017, 2021, 2025…)") },
    { id: "us-midterm", group: "elections", region: "US", label: T("Mi-mandat", "Midterm", "Mitad de mandato"), title: T("Années des élections de mi-mandat américaines (2018, 2022, 2026…)", "US midterm election years (2018, 2022, 2026…)", "Años de elecciones de mitad de mandato de EE. UU. (2018, 2022, 2026…)") },
    { id: "us-pre", group: "elections", region: "US", label: T("Pré-électorale", "Pre-election", "Preelectoral"), title: T("Années précédant une présidentielle américaine (2015, 2019, 2023…)", "Years before a US presidential election (2015, 2019, 2023…)", "Años previos a unas presidenciales de EE. UU. (2015, 2019, 2023…)") },
  ],
  FR: [
    { id: "fr-presidential", group: "elections", region: "FR", label: T("Présidentielle", "Presidential", "Presidenciales"), title: T("Années d'élection présidentielle française (2012, 2017, 2022…)", "French presidential election years (2012, 2017, 2022…)", "Años de elecciones presidenciales francesas (2012, 2017, 2022…)") },
    { id: "fr-post", group: "elections", region: "FR", label: T("Après la présidentielle", "Year after presidential", "Año tras las presidenciales"), title: T("L'année qui suit une présidentielle française (2013, 2018, 2023…)", "The year after a French presidential election (2013, 2018, 2023…)", "El año siguiente a unas presidenciales francesas (2013, 2018, 2023…)") },
    { id: "fr-pre", group: "elections", region: "FR", label: T("Avant la présidentielle", "Year before presidential", "Año antes de las presidenciales"), title: T("L'année qui précède une présidentielle française (2016, 2021, 2026…)", "The year before a French presidential election (2016, 2021, 2026…)", "El año anterior a unas presidenciales francesas (2016, 2021, 2026…)") },
    { id: "fr-legislative", group: "elections", region: "FR", label: T("Législatives", "Legislative", "Legislativas"), title: T("Années d'élections législatives françaises, dissolutions comprises (2017, 2022, 2024…)", "French legislative election years, snap elections included (2017, 2022, 2024…)", "Años de elecciones legislativas francesas, anticipadas incluidas (2017, 2022, 2024…)") },
  ],
  DE: [{ id: "de-bundestag", group: "elections", region: "DE", label: T("Élections fédérales", "Federal elections", "Elecciones federales"), title: T("Années d'élection au Bundestag (2017, 2021, 2025…)", "Bundestag election years (2017, 2021, 2025…)", "Años de elecciones al Bundestag (2017, 2021, 2025…)") }],
  IT: [{ id: "it-general", group: "elections", region: "IT", label: T("Élections générales", "General elections", "Elecciones generales"), title: T("Années d'élections générales italiennes (2013, 2018, 2022…)", "Italian general election years (2013, 2018, 2022…)", "Años de elecciones generales italianas (2013, 2018, 2022…)") }],
  ES: [{ id: "es-general", group: "elections", region: "ES", label: T("Élections générales", "General elections", "Elecciones generales"), title: T("Années d'élections générales espagnoles (2016, 2019, 2023…)", "Spanish general election years (2016, 2019, 2023…)", "Años de elecciones generales españolas (2016, 2019, 2023…)") }],
  EU: [{ id: "eu-parliament", group: "elections", region: "EU", label: T("Élections européennes", "European elections", "Elecciones europeas"), title: T("Années d'élection du Parlement européen (2014, 2019, 2024…)", "European Parliament election years (2014, 2019, 2024…)", "Años de elecciones al Parlamento Europeo (2014, 2019, 2024…)") }],
  GB: [{ id: "gb-general", group: "elections", region: "GB", label: T("Élections générales", "General elections", "Elecciones generales"), title: T("Années d'élections générales britanniques (2017, 2019, 2024…)", "UK general election years (2017, 2019, 2024…)", "Años de elecciones generales británicas (2017, 2019, 2024…)") }],
  JP: [{ id: "jp-general", group: "elections", region: "JP", label: T("Élections générales", "General elections", "Elecciones generales"), title: T("Années d'élections à la Chambre des représentants du Japon (2017, 2021, 2024…)", "Japanese House of Representatives election years (2017, 2021, 2024…)", "Años de elecciones a la Cámara de Representantes de Japón (2017, 2021, 2024…)") }],
};

const PERIOD_PRESETS: SeasonalityPreset[] = [
  { id: "pre-covid", group: "periods", label: T("Pré-COVID", "Pre-COVID", "Pre-COVID"), title: T("Jusqu'en 2019 inclus", "Up to and including 2019", "Hasta 2019 incluido") },
  { id: "covid", group: "periods", label: T("COVID", "COVID", "COVID"), title: T("2020 et 2021", "2020 and 2021", "2020 y 2021") },
  { id: "post-covid", group: "periods", label: T("Post-COVID", "Post-COVID", "Post-COVID"), title: T("Depuis 2022", "From 2022 on", "Desde 2022") },
  { id: "gfc", group: "periods", label: T("Crise financière 2008", "2008 financial crisis", "Crisis financiera de 2008"), title: T("2007 à 2009", "2007 to 2009", "De 2007 a 2009") },
  { id: "us-recession", group: "periods", label: T("Récessions US", "US recessions", "Recesiones de EE. UU."), title: T("Années avec au moins un mois de récession américaine datée par le NBER (2001, 2008, 2009, 2020…)", "Years with at least one month of US recession as dated by the NBER (2001, 2008, 2009, 2020…)", "Años con al menos un mes de recesión en EE. UU. según el NBER (2001, 2008, 2009, 2020…)") },
  ...[5, 10, 20].map((n): SeasonalityPreset => ({
    id: `recent-${n}`,
    group: "periods",
    label: T(`${n} dernières années`, `Last ${n} years`, `Últimos ${n} años`),
    title: T(`Les ${n} années les plus récentes de l'historique`, `The ${n} most recent years of the history`, `Los ${n} años más recientes del historial`),
  })),
];

const RATE_PRESETS_US: SeasonalityPreset[] = [
  { id: "fed-hikes", group: "rates", label: T("Hausses de taux Fed", "Fed hikes", "Subidas de la Fed"), title: T("Années où la Fed a fini plus haut qu'elle n'a commencé (2017, 2018, 2022, 2023…)", "Years in which the Fed ended higher than it started (2017, 2018, 2022, 2023…)", "Años en que la Fed terminó más alta de lo que empezó (2017, 2018, 2022, 2023…)") },
  { id: "fed-cuts", group: "rates", label: T("Baisses de taux Fed", "Fed cuts", "Bajadas de la Fed"), title: T("Années où la Fed a fini plus bas qu'elle n'a commencé (2008, 2019, 2020, 2024…)", "Years in which the Fed ended lower than it started (2008, 2019, 2020, 2024…)", "Años en que la Fed terminó más baja de lo que empezó (2008, 2019, 2020, 2024…)") },
];
const RATE_PRESETS_ECB: SeasonalityPreset[] = [
  { id: "ecb-hikes", group: "rates", label: T("Hausses de taux BCE", "ECB hikes", "Subidas del BCE"), title: T("Années où le taux de dépôt de la BCE a fini plus haut qu'il n'a commencé (2007, 2022, 2023…)", "Years in which the ECB deposit rate ended higher than it started (2007, 2022, 2023…)", "Años en que la facilidad de depósito del BCE terminó más alta de lo que empezó (2007, 2022, 2023…)") },
  { id: "ecb-cuts", group: "rates", label: T("Baisses de taux BCE", "ECB cuts", "Bajadas del BCE"), title: T("Années où le taux de dépôt de la BCE a fini plus bas qu'il n'a commencé (2014, 2019, 2024…)", "Years in which the ECB deposit rate ended lower than it started (2014, 2019, 2024…)", "Años en que la facilidad de depósito del BCE terminó más baja de lo que empezó (2014, 2019, 2024…)") },
];

const withNote = (p: SeasonalityPreset): SeasonalityPreset => ({ ...p, computed: true, title: { fr: p.title.fr + COMPUTED_NOTE.fr, en: p.title.en + COMPUTED_NOTE.en, es: p.title.es + COMPUTED_NOTE.es } });
const PERFORMANCE_PRESETS: SeasonalityPreset[] = [
  withNote({ id: "positive", group: "performance", label: T("Années positives", "Up years", "Años positivos"), title: T("Les années où ce symbole a fini en hausse.", "The years this symbol ended up.", "Los años en que este símbolo terminó al alza.") }),
  withNote({ id: "negative", group: "performance", label: T("Années négatives", "Down years", "Años negativos"), title: T("Les années où ce symbole a fini en baisse.", "The years this symbol ended down.", "Los años en que este símbolo terminó a la baja.") }),
  withNote({ id: "after-negative", group: "performance", label: T("Après une année négative", "After a down year", "Tras un año negativo"), title: T("Les années qui suivent une année de baisse de ce symbole.", "The years following a down year of this symbol.", "Los años que siguen a un año de baja de este símbolo.") }),
];

/** Les préréglages proposés pour le pays du symbole, dans l'ordre d'affichage : élections par région, périodes,
 *  cycles de taux (Fed toujours, BCE pour la zone euro), performance. */
export function seasonalityPresetsFor(country: string | null | undefined): SeasonalityPreset[] {
  return [
    ...seasonalityRegionsFor(country).flatMap((r) => ELECTION_PRESETS[r]),
    ...PERIOD_PRESETS,
    ...RATE_PRESETS_US,
    ...(isEuroAreaSymbol(country) ? RATE_PRESETS_ECB : []),
    ...PERFORMANCE_PRESETS,
  ];
}

/** Performance de chaque année entière : dernière clôture de l'année contre la dernière de l'année précédente (la
 *  première clôture de l'année pour la toute première année de l'historique). */
export function yearlyReturns(data: Candle[]): Map<number, number> {
  const lastClose = new Map<number, number>();
  const firstClose = new Map<number, number>();
  for (const c of data) {
    const y = c.date.getUTCFullYear();
    if (!firstClose.has(y)) firstClose.set(y, c.close);
    lastClose.set(y, c.close);
  }
  const out = new Map<number, number>();
  for (const [y, close] of lastClose) {
    const ref = lastClose.get(y - 1) ?? firstClose.get(y)!;
    if (ref) out.set(y, close / ref - 1);
  }
  return out;
}

export interface PresetContext {
  /** Années présentes dans l'historique, croissantes. */
  availableYears: number[];
  currentYear: number;
  /** Performance par année (`yearlyReturns`). */
  returns: Map<number, number>;
}

const inTable = (table: number[]) => (y: number) => table.includes(y);

/** Les années de l'historique que retient un préréglage. */
export function presetYears(id: string, ctx: PresetContext): number[] {
  const { availableYears, currentYear, returns } = ctx;
  const complete = (y: number) => y < currentYear;
  // « N dernières années » : rien quand l'historique n'en compte pas plus de N (le préréglage reviendrait à « Toutes »).
  const recent = (n: number) => (y: number) => availableYears.length > n && y >= availableYears[availableYears.length - n];
  const tests: Record<string, (y: number) => boolean> = {
    "us-election": isUSPresidentialElectionYear,
    "us-post": isUSPostElectionYear,
    "us-midterm": isUSMidtermElectionYear,
    "us-pre": isUSPreElectionYear,
    "fr-presidential": inTable(FR_PRESIDENTIAL_ELECTIONS),
    "fr-post": (y) => FR_PRESIDENTIAL_ELECTIONS.includes(y - 1),
    "fr-pre": (y) => [...FR_PRESIDENTIAL_ELECTIONS, FR_NEXT_PRESIDENTIAL].includes(y + 1),
    "fr-legislative": inTable(FR_LEGISLATIVE_ELECTIONS),
    "de-bundestag": inTable(DE_BUNDESTAG_ELECTIONS),
    "it-general": inTable(IT_GENERAL_ELECTIONS),
    "es-general": inTable(ES_GENERAL_ELECTIONS),
    "eu-parliament": inTable(EU_PARLIAMENT_ELECTIONS),
    "gb-general": inTable(GB_GENERAL_ELECTIONS),
    "jp-general": inTable(JP_GENERAL_ELECTIONS),
    "pre-covid": (y) => y <= 2019,
    covid: (y) => y === 2020 || y === 2021,
    "post-covid": (y) => y >= 2022,
    gfc: (y) => y >= 2007 && y <= 2009,
    "us-recession": inTable(US_RECESSION_YEARS),
    "recent-5": recent(5),
    "recent-10": recent(10),
    "recent-20": recent(20),
    "fed-hikes": inTable(FED_HIKE_YEARS),
    "fed-cuts": inTable(FED_CUT_YEARS),
    "ecb-hikes": inTable(ECB_HIKE_YEARS),
    "ecb-cuts": inTable(ECB_CUT_YEARS),
    positive: (y) => complete(y) && (returns.get(y) ?? 0) > 0,
    negative: (y) => complete(y) && (returns.get(y) ?? 0) < 0,
    "after-negative": (y) => complete(y) && complete(y - 1) && (returns.get(y - 1) ?? 0) < 0,
  };
  const test = tests[id];
  return test ? availableYears.filter(test) : [];
}

/** Les années cochées par un ensemble de préréglages actifs : leur union, ou leur intersection. Aucun préréglage :
 *  toutes les années. */
export function combinePresetYears(ids: string[], ctx: PresetContext, mode: "union" | "intersection"): number[] {
  if (ids.length === 0) return ctx.availableYears.slice();
  const sets = ids.map((id) => new Set(presetYears(id, ctx)));
  return ctx.availableYears.filter((y) => (mode === "union" ? sets.some((s) => s.has(y)) : sets.every((s) => s.has(y))));
}
