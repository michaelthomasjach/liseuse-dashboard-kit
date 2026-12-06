import { getIndicatorLanguage, type IndicatorLanguage } from "./indicatorLanguage";

/** Textes fixes de l'interface des graphiques (rails, barres d'outils, menus, fenêtres de réglages…), dans la langue
 *  de l'interface : celle des noms d'indicateurs (`indicatorLanguage` / `locale` du graphique ou de l'espace de
 *  travail, voir `indicatorLanguage.ts`). Le français reste la langue de référence et la langue par défaut.
 *
 *  `uiText("Alertes", "Alerts", "Alertas")` : le texte de la langue en cours. L'espagnol absent donne l'anglais. */
export function uiText(fr: string, en: string, es?: string, language: IndicatorLanguage = getIndicatorLanguage()): string {
  if (language === "en") return en;
  if (language === "es") return es ?? en;
  return fr;
}

/** Table de textes par langue (même forme pour chaque langue) : celle de la langue en cours. L'espagnol absent donne
 *  l'anglais. */
export function uiTable<T>(table: { fr: T; en: T; es?: T }, language: IndicatorLanguage = getIndicatorLanguage()): T {
  if (language === "en") return table.en;
  if (language === "es") return table.es ?? table.en;
  return table.fr;
}

const LOCALES: Record<IndicatorLanguage, string> = { fr: "fr-FR", en: "en-US", es: "es-ES" };

/** Locale BCP 47 des nombres et des dates de l'interface (« fr-FR », « en-US », « es-ES »). */
export function uiLocale(language: IndicatorLanguage = getIndicatorLanguage()): string {
  return LOCALES[language];
}
