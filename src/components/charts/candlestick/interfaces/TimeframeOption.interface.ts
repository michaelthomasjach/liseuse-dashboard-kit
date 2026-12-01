export interface TimeframeOption {
  label: string;
  value: string;
  /** Libellé court de l'en-tête compact et des barres personnalisées (« 5mn », « 1D »), dans la langue de
   *  l'application. Absent : déduit de `label` (« 5 minutes » → « 5mn », « 1 jour » → « 1J »). */
  shortLabel?: string;
}
