/** Onglets de la fenêtre « Rechercher un symbole » : la liste des symboles, le catalogue des indicateurs et
 *  l'assistant IA, sous un même champ de recherche. */
export type SymbolSearchTab = "symbols" | "indicators" | "ai";

/** Ce que le texte saisi vaut côté indicateurs : « exact » (le nom, l'abréviation ou l'identifiant d'un indicateur,
 *  3 caractères au moins : « rsi », « macd »), « prefix » (le début d'un nom ou d'un mot d'un nom, 4 caractères au
 *  moins : « supertre », ou une abréviation de 2 lettres), ou rien. */
export type IndicatorQueryMatch = "exact" | "prefix" | null;

/** Minuscules, sans accents ni espaces autour. */
export function normalizeSearchText(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function wordsOf(text: string): string[] {
  return text.split(/[^a-z0-9]+/).filter(Boolean);
}

/** Voir `IndicatorQueryMatch`. `names` : noms, abréviations et identifiants des indicateurs proposés. */
export function indicatorQueryMatch(query: string, names: readonly string[]): IndicatorQueryMatch {
  const q = normalizeSearchText(query);
  if (q.length < 2) return null;
  let prefix = false;
  for (const raw of names) {
    const n = normalizeSearchText(raw);
    if (!n) continue;
    // Le nom entier, ou l'abréviation entre parenthèses (« Moyenne mobile simple (SMA) »).
    const abbreviations = Array.from(n.matchAll(/\(([^)]+)\)/g), (m) => m[1].trim());
    if (n === q || abbreviations.includes(q)) {
      if (q.length >= 3) return "exact";
      prefix = true;
      continue;
    }
    if (q.length >= 4 && (n.startsWith(q) || wordsOf(n).some((w) => w.startsWith(q)))) prefix = true;
  }
  return prefix ? "prefix" : null;
}

/** Un symbole trouvé répond-il au texte saisi (son ticker ou son nom commence par ce texte) ? Départage un début de nom
 *  d'indicateur (« boll » : Bolloré ou Bollinger) ; un mot au milieu d'un nom ne compte pas (« supertre » : l'indice
 *  « … Biotech Supertrends Index » ne passe pas devant le Supertrend). */
export function symbolsAnswerQuery(query: string, results: readonly { ticker: string; name: string }[] | undefined): boolean {
  const q = normalizeSearchText(query);
  if (!q || !results) return false;
  return results.some((r) => normalizeSearchText(r.ticker).startsWith(q) || normalizeSearchText(r.name).startsWith(q));
}

/** Bascule automatique d'onglet selon le texte saisi. Renvoie le nouvel onglet (et s'il est choisi automatiquement), ou
 *  null pour ne rien changer.
 *
 *  - Choix de l'utilisateur (`locked` : un onglet cliqué, ou la fenêtre ouverte sur un onglet précis) : rien ne
 *    bouge tant qu'il n'a pas effacé le texte.
 *  - Texte effacé : retour sur « Symboles » si c'est la bascule automatique qui avait quitté cet onglet.
 *  - Nom exact d'un indicateur : « Indicateurs » tout de suite, sans attendre la recherche des symboles.
 *  - Sinon on attend la fin de la recherche des symboles (jamais de clignotement d'un onglet à l'autre) : début d'un
 *    nom d'indicateur sans symbole qui y réponde → « Indicateurs » ; aucun symbole → « Assistant IA » ; sinon
 *    « Symboles ». */
export function nextAutoTab(s: {
  /** Onglets proposés par la fenêtre. */
  tabs: readonly SymbolSearchTab[];
  query: string;
  /** Recherche des symboles en cours. */
  pending: boolean;
  /** Nombre de symboles trouvés ; undefined : pas encore de résultats. */
  resultCount: number | undefined;
  /** Voir `symbolsAnswerQuery`. */
  symbolHit: boolean;
  indicatorMatch: IndicatorQueryMatch;
  tab: SymbolSearchTab;
  auto: boolean;
  locked: boolean;
}): { tab: SymbolSearchTab; auto: boolean } | null {
  if (s.locked || s.tabs.length < 2) return null;
  const has = (t: SymbolSearchTab) => s.tabs.includes(t);
  const q = s.query.trim();
  if (!q) return s.auto && s.tab !== "symbols" && has("symbols") ? { tab: "symbols", auto: false } : null;
  const settled = !s.pending && s.resultCount !== undefined;
  let target: SymbolSearchTab;
  if (has("indicators") && s.indicatorMatch === "exact") target = "indicators";
  else if (!settled) return null;
  else if (has("indicators") && s.indicatorMatch === "prefix" && !s.symbolHit) target = "indicators";
  else if (s.resultCount === 0 && has("ai")) target = "ai";
  else target = "symbols";
  if (!has(target) || target === s.tab) return null;
  return { tab: target, auto: target !== "symbols" };
}
