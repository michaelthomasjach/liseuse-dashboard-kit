import type { Indicator } from "./Indicator.interface";
import type { ScriptParamValue } from "./ScriptParam.interface";

/** Un script posé sur le graphique au moment de l'enregistrement d'un modèle, avec ses entrées. */
export interface ChartTemplateScript {
  /** `ScriptDef.id` : le script lui-même reste dans la liste des scripts, le modèle ne garde que le fait qu'il soit
   *  affiché. Un script supprimé depuis est ignoré à l'application. */
  id: string;
  /** Ses entrées (`ScriptDef.paramValues`) telles qu'elles étaient. */
  paramValues?: Record<string, ScriptParamValue>;
}

/** Everything a saved layout needs to reproduce "all the indicators/panes" (see the Save button
 *  in the chart's own header) — deliberately just the indicator/pane *configuration*, not
 *  transient view state like zoom/pan or a pane's own manual Y-axis rescale, which nobody
 *  reloading a template later would expect to jump back to. */
export interface ChartTemplateSnapshot {
  indicators: Indicator[];
  /** Where the Volume pane sits among the "own"-pane indicators — see `usePaneLayout`'s own
   *  `volumePaneOrder` doc. */
  volumePaneOrder: number;
  volumePaneState: "expanded" | "collapsed" | "hidden";
  /** Volume affiché sur le graphique des prix (voir `ChartPaneLayout.volumeOverlay`). Absent : inchangé au chargement. */
  volumeOverlay?: boolean;
  /** Keyed by "volume" or an indicator's own id — see `usePaneLayout`'s own `paneHeightFractions`
   *  doc. */
  paneHeightFractions: Record<string, number>;
  /** Ordre des panneaux laissé par le dernier glisser — voir `ChartPaneLayout.paneOrder` (place des panneaux de
   *  scripts). Absent : inchangé au chargement. */
  paneOrder?: string[];
  /** Les scripts affichés sur le graphique (`ScriptDef.enabled`), avec leurs entrées. Appliquer le modèle affiche
   *  exactement ceux-là et retire les autres. Absent (modèle enregistré avant cette information) : aucun script. */
  scripts?: ChartTemplateScript[];
}

export interface ChartTemplate extends ChartTemplateSnapshot {
  id: string;
  name: string;
}

/** Une entrée de l'application dans la liste du bouton « Modèles enregistrés » (le dossier de l'en-tête) — voir
 *  `CandlestickChartProps.templateMenuSections`. La bibliothèque n'en fait rien d'autre que l'afficher et appeler
 *  `onSelect` : ce que l'entrée applique au graphique reste à l'application. */
export interface ChartTemplateMenuItem {
  id: string;
  label: string;
  /** Texte d'aide, affiché au survol. */
  description?: string;
  /** Le choix en cours : une coche devant le libellé. */
  active?: boolean;
  /** Grisée et non cliquable ; `disabledReason` s'affiche au survol (ex. « Réservé aux actions »). */
  disabled?: boolean;
  disabledReason?: string;
  /** Clic sur une entrée non grisée : la liste se ferme, puis `onSelect` est appelé. */
  onSelect: () => void;
}

/** Une rubrique d'entrées de l'application, sous les modèles enregistrés, avec son titre. */
export interface ChartTemplateMenuSection {
  id: string;
  label: string;
  items: ChartTemplateMenuItem[];
}

/** Ordre et hauteurs des panneaux, tels que `CandlestickChartProps.onPaneLayoutChange` les annonce. */
export interface ChartPaneLayout {
  /** Voir `ChartTemplateSnapshot.volumePaneOrder`. */
  volumePaneOrder: number;
  /** Voir `ChartTemplateSnapshot.paneHeightFractions`. */
  paneHeightFractions: Record<string, number>;
  /** Ordre des panneaux du bas laissé par le dernier glisser (ids, « volume » compris) : il place les panneaux des
   *  scripts, qui ne sont pas dans la liste des indicateurs. Absent : chaque panneau de script après les autres. */
  paneOrder?: string[];
  /** Volume affiché sur le graphique des prix (barres en bas de la zone des prix, sur leur propre échelle) plutôt que
   *  dans son panneau. Absent : dans son panneau. */
  volumeOverlay?: boolean;
  /** Listes d'indicateurs repliées dans les légendes (chevron) : « price » pour la légende en haut à gauche, « volume »
   *  ou l'id de l'indicateur d'un panneau pour celle de ce panneau. Absent : tout déplié. */
  legendCollapsed?: Record<string, boolean>;
  /** Panneau des prix replié (menu « … » de la ligne du symbole) : réduit à sa ligne de titre, les panneaux du bas se
   *  partagent la place. Absent : déplié. */
  priceCollapsed?: boolean;
  /** Prix masqués (menu « … » de la ligne du symbole) : bougies ou ligne du symbole effacées, les indicateurs restent.
   *  Absent : affichés. */
  priceHidden?: boolean;
}
