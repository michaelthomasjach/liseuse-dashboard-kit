import type { SymbolSearchCategory } from "./interfaces/SymbolSearchCategory.interface";
import { getIndicatorLanguage, type IndicatorLanguage } from "./indicatorLanguage";

/** Libellés des catégories de la recherche de symboles, par langue de l'interface (celle des noms d'indicateurs :
 *  `indicatorLanguage` / `locale` du graphique). */
const CATEGORY_LABELS: Record<IndicatorLanguage, Record<SymbolSearchCategory, string>> = {
  fr: {
    all: "Tous",
    stocks: "Actions",
    futures: "Contrats à terme",
    forex: "Devises",
    crypto: "Cryptos",
    indices: "Indices",
    bonds: "Obligations",
    economy: "Économie",
    options: "Options",
    favorites: "Favoris",
  },
  en: {
    all: "All",
    stocks: "Stocks",
    futures: "Futures",
    forex: "Forex",
    crypto: "Crypto",
    indices: "Indices",
    bonds: "Bonds",
    economy: "Economy",
    options: "Options",
    favorites: "Favorites",
  },
  es: {
    all: "Todos",
    stocks: "Acciones",
    futures: "Futuros",
    forex: "Divisas",
    crypto: "Criptos",
    indices: "Índices",
    bonds: "Bonos",
    economy: "Economía",
    options: "Opciones",
    favorites: "Favoritos",
  },
};

const CATEGORY_ORDER: SymbolSearchCategory[] = ["all", "stocks", "futures", "forex", "crypto", "indices", "bonds", "economy", "options", "favorites"];

/** Catégories de la recherche de symboles, libellées dans `language` (langue en cours de l'interface par défaut). */
export function symbolSearchCategories(language: IndicatorLanguage = getIndicatorLanguage()): { value: SymbolSearchCategory; label: string }[] {
  return CATEGORY_ORDER.map((value) => ({ value, label: CATEGORY_LABELS[language][value] }));
}

/** Catégories en anglais (ancienne liste fixe, gardée pour compatibilité) : préférer `symbolSearchCategories()`. */
export const SYMBOL_SEARCH_CATEGORIES: { value: SymbolSearchCategory; label: string }[] = symbolSearchCategories("en");

/** Textes fixes de la fenêtre de recherche de symboles, par langue de l'interface. */
export interface SymbolSearchText {
  title: string;
  placeholder: string;
  clear: string;
  myLists: string;
  recent: string;
  allSymbols: string;
  noMatchInList: string;
  emptyList: string;
  noResults: string;
}

const TEXT: Record<IndicatorLanguage, SymbolSearchText> = {
  fr: {
    title: "Rechercher un symbole",
    placeholder: "Rechercher un symbole…",
    clear: "Effacer la recherche",
    myLists: "Mes listes",
    recent: "Recherches récentes",
    allSymbols: "Tous les symboles",
    noMatchInList: "Aucun symbole de cette liste ne correspond.",
    emptyList: "Cette liste est vide.",
    noResults: "Aucun résultat.",
  },
  en: {
    title: "Symbol search",
    placeholder: "Search for a symbol…",
    clear: "Clear search",
    myLists: "My lists",
    recent: "Recent searches",
    allSymbols: "All symbols",
    noMatchInList: "No symbol in this list matches.",
    emptyList: "This list is empty.",
    noResults: "No results.",
  },
  es: {
    title: "Buscar un símbolo",
    placeholder: "Buscar un símbolo…",
    clear: "Borrar la búsqueda",
    myLists: "Mis listas",
    recent: "Búsquedas recientes",
    allSymbols: "Todos los símbolos",
    noMatchInList: "Ningún símbolo de esta lista coincide.",
    emptyList: "Esta lista está vacía.",
    noResults: "Sin resultados.",
  },
};

/** Textes fixes de la recherche de symboles dans `language` (langue en cours de l'interface par défaut). */
export function symbolSearchText(language: IndicatorLanguage = getIndicatorLanguage()): SymbolSearchText {
  return TEXT[language];
}

// Distinct from EVENT_COLORS/INDICATOR_COLORS so a symbol's own logo placeholder never
// accidentally matches an indicator line or event badge's color at a glance.
export const SYMBOL_LOGO_COLORS = ["#5c7cd1", "#3ea377", "#c9a13a", "#c15d7a", "#8a6fd6", "#4f9fc9"];

export function defaultSymbolLogoColor(index: number): string {
  return SYMBOL_LOGO_COLORS[((index % SYMBOL_LOGO_COLORS.length) + SYMBOL_LOGO_COLORS.length) % SYMBOL_LOGO_COLORS.length];
}

/** Lettres de la pastille d'un symbole sans logo : pour un indice (« ^GSPC »), les deux premières lettres de son nom
 *  (« S&P 500 » → « SP », « CAC 40 » → « CA ») ; sinon celles du ticker, sans « ^ » ni chiffres (« BTC-USD » → « BT »). */
export function symbolBadgeLetters(ticker: string, name?: string): string {
  const letters = (x: string) => x.replace(/[^\p{L}]/gu, "").slice(0, 2).toUpperCase();
  const fromName = ticker.startsWith("^") && name ? letters(name) : "";
  return fromName.length === 2 ? fromName : letters(ticker) || ticker.slice(0, 2).toUpperCase();
}
