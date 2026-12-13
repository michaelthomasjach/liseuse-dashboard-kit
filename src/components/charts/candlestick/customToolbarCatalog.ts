import type { ComponentType } from "react";
import {
  MagnetIcon,
  EyeOffIcon,
  LockIcon,
  ZoomInIcon,
  ZoomOutIcon,
  CopyIcon,
  CameraIcon,
  PlayIcon,
  ActivityIcon,
  LayersIcon,
  GaugeIcon,
  SettingsIcon,
  MaximizeIcon,
  KeyboardIcon,
} from "../../icons";
import { DRAWING_TOOL_CATEGORIES } from "./drawingCatalog";
import { INDICATOR_CATALOG, isFundamentalKind } from "./indicatorCatalog";
import { isTimeframeGroup } from "./timeframes";
import type { TimeframeEntry } from "./interfaces/TimeframeEntry.interface";
import { uiText } from "./uiText";

/** Un outil que l'on peut poser sur une barre d'outils personnalisée. */
export interface CustomToolbarToolDef {
  /** Identifiant enregistré dans `ChartCustomToolbar.tools`. */
  id: string;
  /** Nom complet (infobulle, nom accessible, liste du sélecteur). */
  label: string;
  /** Rubrique du sélecteur. */
  group: string;
  /** Icône du bouton ; absente : `text` (unité de temps, indicateur). */
  icon?: ComponentType<{ size?: number }>;
  /** Libellé court du bouton quand il n'y a pas d'icône (« 1J », « RSI »). */
  text?: string;
}

export interface CustomToolbarCatalogContext {
  timeframes?: TimeframeEntry[];
  /** Les unités de temps ne sont proposées que si l'hôte sait en changer. */
  canChangeTimeframe: boolean;
  /** Types d'indicateurs mis en favori dans le catalogue des indicateurs : proposés en premier. */
  favoriteIndicatorKinds: string[];
  /** Voir `CandlestickChartProps.hiddenIndicatorKinds`. */
  hiddenIndicatorKinds?: string[];
  zoomable: boolean;
  replay: boolean;
  fullscreenToggle: boolean;
  /** Outil « Bougies futures » proposé (défaut true). */
  futureCandlesTool?: boolean;
}

/** Unité de temps abrégée pour un bouton carré : « 1 jour » → « 1J », « 4 heures » → « 4H », « 15 minutes » → « 15m ». */
export function shortTimeframeLabel(text: string): string {
  const m = /^(\d+)\s*([a-zA-Zéû]+)/.exec(text.trim());
  if (!m) return text.slice(0, 3);
  const unit = m[2].toLowerCase();
  const short = unit.startsWith("min") ? "m" : unit.startsWith("h") ? "H" : unit.startsWith("j") || unit.startsWith("d") ? uiText("J", "D", "D") : unit.startsWith("s") || unit.startsWith("w") ? uiText("S", "W", "S") : unit.startsWith("mo") ? "M" : unit.startsWith("a") || unit.startsWith("y") ? uiText("A", "Y", "A") : unit.slice(0, 1).toUpperCase();
  return `${m[1]}${short}`;
}

/** Tout ce qu'une barre personnalisée peut recevoir, rubrique par rubrique : les outils de dessin du rail (mêmes noms,
 *  mêmes icônes), les actions du graphique, les unités de temps de l'en-tête et les indicateurs (favoris d'abord). */
export function buildCustomToolbarCatalog(ctx: CustomToolbarCatalogContext): CustomToolbarToolDef[] {
  const chartActions = uiText("Actions du graphique", "Chart actions", "Acciones del gráfico");
  // « Émojis » se choisit dans son sélecteur (barre d'outils de gauche) : pas de bouton sans émoji à poser.
  const drawing: CustomToolbarToolDef[] = DRAWING_TOOL_CATEGORIES.filter((c) => c.id !== "emoji").flatMap((c) =>
    c.tools.filter((t) => ctx.futureCandlesTool !== false || t.type !== "futureCandles").map((t) => ({ id: `draw:${t.type}`, label: t.label, group: c.id === "measure" ? chartActions : `${uiText("Dessin", "Drawing", "Dibujo")} — ${c.label}`, icon: t.icon })),
  );
  const actions: CustomToolbarToolDef[] = [
    { id: "action:magnet", label: uiText("Aimant", "Magnet", "Imán"), group: chartActions, icon: MagnetIcon },
    { id: "action:hideDrawings", label: uiText("Masquer / afficher les dessins", "Hide / show drawings", "Ocultar / mostrar los dibujos"), group: chartActions, icon: EyeOffIcon },
    { id: "action:lockDrawings", label: uiText("Verrouiller / déverrouiller les dessins", "Lock / unlock drawings", "Bloquear / desbloquear los dibujos"), group: chartActions, icon: LockIcon },
    ...(ctx.zoomable
      ? [
          { id: "action:zoomIn", label: uiText("Zoomer sur une zone", "Zoom into a range", "Ampliar una zona"), group: chartActions, icon: ZoomInIcon },
          { id: "action:resetZoom", label: uiText("Réinitialiser le zoom", "Reset zoom", "Restablecer el zoom"), group: chartActions, icon: ZoomOutIcon },
        ]
      : []),
    { id: "action:captureCopy", label: uiText("Capture : copier l'image", "Screenshot: copy image", "Captura: copiar la imagen"), group: chartActions, icon: CopyIcon },
    { id: "action:captureDownload", label: uiText("Capture : télécharger l'image", "Screenshot: download image", "Captura: descargar la imagen"), group: chartActions, icon: CameraIcon },
    ...(ctx.replay ? [{ id: "action:replay", label: "Replay", group: chartActions, icon: PlayIcon }] : []),
    { id: "action:indicators", label: uiText("Ajouter un indicateur…", "Add an indicator…", "Añadir un indicador…"), group: chartActions, icon: ActivityIcon },
    { id: "action:drawingsManager", label: uiText("Dessins et indicateurs", "Drawings and indicators", "Dibujos e indicadores"), group: chartActions, icon: LayersIcon },
    { id: "action:marketState", label: uiText("État du marché", "Market state", "Estado del mercado"), group: chartActions, icon: GaugeIcon },
    { id: "action:symbolSettings", label: uiText("Paramètres du graphique (symbole)", "Chart settings (symbol)", "Ajustes del gráfico (símbolo)"), group: chartActions, icon: SettingsIcon },
    { id: "action:settings", label: uiText("Paramètres système", "System settings", "Ajustes del sistema"), group: chartActions, icon: SettingsIcon },
    { id: "action:shortcuts", label: uiText("Voir les raccourcis", "View shortcuts", "Ver los atajos"), group: chartActions, icon: KeyboardIcon },
    ...(ctx.fullscreenToggle ? [{ id: "action:fullscreen", label: uiText("Plein écran", "Full screen", "Pantalla completa"), group: chartActions, icon: MaximizeIcon }] : []),
  ];
  const timeframes: CustomToolbarToolDef[] = ctx.canChangeTimeframe
    ? (ctx.timeframes ?? []).flatMap((e) => (isTimeframeGroup(e) ? e.options : [e])).map((o) => ({ id: `tf:${o.value}`, label: `${uiText("Unité de temps :", "Timeframe:", "Temporalidad:")} ${o.label}`, group: uiText("Unités de temps", "Timeframes", "Temporalidades"), text: o.shortLabel ?? shortTimeframeLabel(o.label) }))
    : [];
  const indicatorEntries = INDICATOR_CATALOG.filter((e) => e.pane !== "attached" && e.kind !== "correlation" && !isFundamentalKind(e.kind) && !ctx.hiddenIndicatorKinds?.includes(e.kind));
  const toIndicator = (group: string) => (e: (typeof indicatorEntries)[number]): CustomToolbarToolDef => ({ id: `ind:${e.kind}`, label: e.label, group, text: e.shortLabel });
  const favorites = indicatorEntries.filter((e) => ctx.favoriteIndicatorKinds.includes(e.kind)).map(toIndicator(uiText("Indicateurs favoris", "Favorite indicators", "Indicadores favoritos")));
  const others = indicatorEntries.filter((e) => !ctx.favoriteIndicatorKinds.includes(e.kind)).map(toIndicator(uiText("Indicateurs", "Indicators", "Indicadores")));
  // Les actions d'abord (« Mesure » y est rangée avec elles, comme dans le rail).
  const measure = drawing.filter((t) => t.group === chartActions);
  return [...actions.slice(0, 3), ...measure, ...actions.slice(3), ...drawing.filter((t) => t.group !== chartActions), ...timeframes, ...favorites, ...others];
}
