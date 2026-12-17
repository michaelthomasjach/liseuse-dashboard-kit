import type * as d3 from "d3";
import { VOLUME_PANE_ID } from "./attachedIndicators";
import type { IndicatorKind } from "./interfaces/IndicatorKind.interface";
import type { ChartContextMenuItem, ChartMenuTarget } from "./components/ChartContextMenu";
import type { Candle } from "./interfaces/Candle.interface";
import type { TrendLineDrawing } from "./interfaces/TrendLineDrawing.interface";
import { drawingNoun } from "./drawingCatalog";
import { formatCompactNumber } from "./formatting";
import type { PriceScaleMode } from "./interfaces/PriceScaleMode.interface";
import { uiText } from "./uiText";

/** Longueur au-delà de laquelle le nom cité par une entrée du menu (symbole, panneau) est raccourci d'une ellipse. */
const MENU_TARGET_MAX = 28;

/** Libellés des échelles de l'axe des prix, dans l'ordre du menu, dans la langue de l'interface. */
const priceScaleLabels = (): Record<PriceScaleMode, string> => ({
  linear: uiText("Linéaire", "Linear", "Lineal"),
  log: uiText("Logarithmique", "Logarithmic", "Logarítmica"),
  percent: uiText("Pourcentage", "Percent", "Porcentaje"),
});

/** Libellés des entrées du menu reprises par le menu d'un axe (comparées par libellé), dans la langue en cours. */
export const priceScaleMenuLabel = (): string => uiText("Échelle des prix", "Price scale", "Escala de precios");
export const resetZoomMenuLabel = (): string => uiText("Réinitialiser le zoom", "Reset zoom", "Restablecer el zoom");
export const isolateIndicatorMenuLabel = (): string => uiText("Isoler l'indicateur", "Isolate indicator", "Aislar el indicador");
export const isolationRestoreMenuLabel = (): string => uiText("Réafficher les indicateurs", "Show indicators again", "Volver a mostrar los indicadores");

/** Where the right-click landed, in both coordinate spaces the menu needs. */
export interface ChartContextMenuAnchor {
  menuX: number;
  menuY: number;
  price: number;
  index: number;
  bounds: { width: number; height: number };
  /** Clic droit sur le panneau d'un indicateur (RSI, MACD…) : son id et son nom, pour y poser une moyenne. */
  paneId?: string;
  paneLabel?: string;
  /** La valeur de l'indicateur du panneau à la hauteur du clic (sur son échelle à lui). */
  paneValue?: number;
  /** Clic droit sur le panneau Volume : le volume à la hauteur du clic (sur l'échelle du panneau). */
  volumeValue?: number;
  /** Clic droit sur le panneau Volume : pour y poser une moyenne. */
  volumePane?: boolean;
  /** Clic droit sur la ligne d'un indicateur : son id et son nom, pour ouvrir ses paramètres. */
  indicatorId?: string;
  indicatorLabel?: string;
  /** Légende de l'indicateur du panneau cliqué (`paneId`), et de celui de la ligne (`indicatorId`), masquée ou non. */
  paneLegendHidden?: boolean;
  indicatorLegendHidden?: boolean;
  /** Clic droit sur un axe : celui des valeurs (prix ou panneau, `y`) ou du temps (`x`). Le menu est alors celui de l'axe. */
  axis?: "x" | "y";
}

export interface BuildChartContextMenuArgs {
  /** Reporter un dessin ou un indicateur sur une autre unité de temps (sous-menu) : les unités du graphique, et ce qui
   *  le fait. Absent (moins de deux unités) : pas d'entrée. */
  timeframeMove?: {
    options: { value: string; label: string }[];
    moveDrawing: (id: string, timeframe: string) => void;
    /** Unité de l'indicateur (undefined : ajouté sans unité, visible partout) ; null : pas un indicateur déplaçable. */
    indicatorTimeframe: (id: string) => string | undefined | null;
    moveIndicator: (id: string, timeframe: string) => void;
  };
  /** Null while no menu is open — the builder then returns an empty list. */
  anchor: ChartContextMenuAnchor | null;
  data: Candle[];
  drawings: TrendLineDrawing[];
  /** The drawing under the pointer when the menu opened, if any. Its commands come first. */
  targetDrawing: TrendLineDrawing | null;
  commitDrawings: (next: TrendLineDrawing[]) => void;
  setEditingDrawingId: (id: string) => void;
  /** Mutable counter behind every generated drawing id — shared with the rest of the chart so a
   *  menu-made line can never collide with a hand-drawn one. */
  nextDrawingId: () => string;
  priceScale: d3.ScaleLinear<number, number>;
  /** Same formatting the price axis itself uses, percent mode included. */
  formatPrice: (v: number) => string;
  formatDate: (d: Date) => string;
  /** Ouvre le catalogue des indicateurs ; depuis le panneau d'un indicateur, il cible ce panneau. */
  openIndicatorPicker: (pane?: { id: string; label: string }) => void;
  /** Pose une moyenne (SMA, EMA, WMA) sur le panneau du clic droit (`anchor.paneId`). */
  addOnPane?: (kind: IndicatorKind, paneId: string) => void;
  /** Ouvre les paramètres de l'indicateur du clic droit (`anchor.indicatorId`). */
  openIndicatorSettings?: (id: string) => void;
  /** Retire du graphique l'indicateur du clic droit (panneau ou ligne sous le pointeur), par son id : cet indicateur
   *  seul, même si un autre a le même nom (deux SMA(20)). Entrées absentes sans elle. */
  removeIndicator?: (id: string) => void;
  /** Ouvre la création d'une alerte sur un indicateur (celui du panneau cliqué, ou la ligne sous le pointeur), au
   *  niveau du clic ; « price » comme id : une alerte sur le prix. */
  openIndicatorAlert?: (id: string, label: string, value: number | undefined) => void;
  /** Ouvre la recherche pour ajouter un symbole au graphique ; entrée absente sans elle. */
  openAddSymbol?: () => void;
  resetZoom: () => void;
  /** Échelle de l'axe des prix et ajustement automatique aux bougies visibles : sous-menu « Échelle des
   *  prix » (clic droit sur la zone des prix ou son axe), le même réglage que Paramètres → Échelles. */
  priceScaleMode?: PriceScaleMode;
  setPriceScaleMode?: (mode: PriceScaleMode) => void;
  priceAutoFit?: boolean;
  setPriceAutoFit?: (on: boolean) => void;
  fullscreenToggle: boolean;
  isFullscreen: boolean;
  toggleFullscreen: () => void;
  marketStateOpen: boolean;
  toggleMarketState: () => void;
  /** Paramètres système (fenêtre des paramètres généraux du graphique). */
  openSettings: () => void;
  /** « Voir les raccourcis… » (zone des prix et panneaux) ; entrée absente sans elle. */
  openShortcuts?: () => void;
  /** « Quitter le graphique » : dernière entrée du menu (zone des prix et panneaux), après un filet ; absente sans elle. */
  exitChart?: { label: string; onExit: () => void };
  /** Paramètres du graphique : onglet du symbole (série principale), puis un onglet par indicateur tracé sur les prix. */
  openSymbolSettings?: () => void;
  /** Le nom du symbole affiché (nom complet s'il est connu, sinon le ticker) : la cible des entrées de la zone des prix,
   *  « Ajouter un indicateur sur (QUALCOMM Incorporated)… », « Paramètres du graphique (…)… ». */
  symbolLabel?: string;
  /** Ligne d'informations (symbole, OHLC) masquée, et la bascule. */
  symbolInfoHidden?: boolean;
  toggleSymbolInfo?: () => void;
  /** Barres d'outils personnalisées (« Ajouter une toolbar personnalisée », sous-menu des barres enregistrées) :
   *  proposées sur la zone des prix seulement. */
  customToolbarItems?: ChartContextMenuItem[];
  /** Entrées de l'application (`CandlestickChartProps.contextMenuActions`), sur la zone des prix seulement. */
  appActions?: { id: string; label: string; onSelect: () => void; hint?: string }[];
  /** Ouvre les paramètres du panneau Volume (clic droit sur le volume). */
  openVolumeSettings?: () => void;
  /** Masque / réaffiche la légende d'un indicateur (`Indicator.legendHidden`) ; entrées absentes sans elle. */
  toggleIndicatorLegend?: (id: string) => void;
  /** « Isoler l'indicateur » : l'indicateur sélectionné (son nom), qui masque tous les autres. Absent : pas d'entrée. */
  isolateIndicator?: { label: string; onIsolate: () => void };
  /** « Réafficher les indicateurs » : rallume ceux qu'un isolement a masqués (leur nombre). Absent : pas d'entrée. */
  restoreIndicators?: { count: number; onRestore: () => void };
  /** Légende du panneau Volume masquée, et la bascule. */
  volumeLegendHidden?: boolean;
  toggleVolumeLegend?: () => void;
  /** Ouvre les paramètres système à la page des échelles (« Paramètres des échelles… » du menu d'un axe). */
  openScaleSettings?: () => void;
  /** Ouvre la rubrique des couleurs des étiquettes des axes ; entrée « Couleur des étiquettes… » absente sans elle. */
  openAxisLabelColors?: () => void;
}

/** What the chart's right-click menu offers, top to bottom.
 *
 *  A plain function rather than a hook or a memo: it closes over a dozen handlers that are fresh
 *  every render anyway, and the list is only ever read while a menu is actually open. Kept out of
 *  `CandlestickChart` because it is a piece of copy as much as it is code — the labels, the order,
 *  and which commands are offered at all are the thing being decided here. */
export function buildChartContextMenu({
  anchor,
  data,
  drawings,
  targetDrawing,
  commitDrawings,
  timeframeMove,
  setEditingDrawingId,
  nextDrawingId,
  priceScale,
  formatPrice,
  formatDate,
  openIndicatorPicker,
  addOnPane,
  openIndicatorSettings,
  removeIndicator,
  openIndicatorAlert,
  openAddSymbol,
  resetZoom,
  priceScaleMode,
  setPriceScaleMode,
  priceAutoFit,
  setPriceAutoFit,
  fullscreenToggle,
  isFullscreen,
  toggleFullscreen,
  openSettings,
  openShortcuts,
  exitChart,
  openSymbolSettings,
  symbolLabel,
  symbolInfoHidden,
  toggleSymbolInfo,
  customToolbarItems,
  appActions,
  toggleIndicatorLegend,
  isolateIndicator,
  restoreIndicators,
  openVolumeSettings,
  volumeLegendHidden,
  toggleVolumeLegend,
  openScaleSettings,
  openAxisLabelColors,
}: BuildChartContextMenuArgs): ChartContextMenuItem[] {
  if (anchor === null) return [];
  // La cible d'une entrée, entre parenthèses : « Ajouter une alerte sur (Volume) ». Un nom long est raccourci.
  const on = (name: string) => `(${name.length > MENU_TARGET_MAX ? `${name.slice(0, MENU_TARGET_MAX - 1).trimEnd()}…` : name})`;
  const symbolTarget = on(symbolLabel?.trim() || uiText("prix", "price", "precio"));
  const PRICE_SCALE_LABELS = priceScaleLabels();
  // Nom d'un dessin, avec une majuscule (anglais, espagnol : « Line settings… »).
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
  const candle = data[Math.max(0, Math.min(data.length - 1, anchor.index))] ?? null;

  // Sous-menu « Reporter sur l'unité de temps » : l'unité actuelle marquée, les autres déplacent l'objet.
  const timeframeSubmenu = (current: string | undefined, onPick: (tf: string) => void): ChartContextMenuItem[] =>
    (timeframeMove?.options ?? []).map((o) => ({
      label: o.label,
      ...(o.value === current ? { hint: uiText("actuelle", "current", "actual"), disabled: true } : {}),
      onSelect: () => onPick(o.value),
    }));
  const canMoveTimeframe = (timeframeMove?.options.length ?? 0) >= 2;

  // Clic droit sur le panneau d'un indicateur ou sur le volume (pas sur les prix).
  const inSubPane = Boolean(anchor.paneId || anchor.volumePane);
  // Ce que vise chaque entrée, entouré sur le graphique tant qu'elle est survolée (voir ChartContextMenu) : le panneau
  // cliqué, celui des prix, le graphique entier, ou une courbe précise dans son panneau.
  const zone = anchor.paneId ?? (anchor.volumePane ? "volume" : "price");
  const onZone: ChartMenuTarget = { pane: zone };
  const onPrice: ChartMenuTarget = { pane: "price" };
  const onChart: ChartMenuTarget = { pane: "chart" };
  const onLine: ChartMenuTarget | undefined = anchor.indicatorId ? { pane: zone, lineId: anchor.indicatorId } : undefined;
  const t = (target: ChartMenuTarget | undefined, items: ChartContextMenuItem[]): ChartContextMenuItem[] =>
    items.map((item) => (item.separator || item.target ? item : { ...item, target }));
  // Titre d'un groupe du menu (« DESSINER », « COPIER »…) : non cliquable, sauté au clavier (voir ChartContextMenu).
  const H = (fr: string, en: string, es: string): ChartContextMenuItem => ({ separator: true, heading: uiText(fr, en, es) });
  const short = (name: string) => (name.length > MENU_TARGET_MAX ? `${name.slice(0, MENU_TARGET_MAX - 1).trimEnd()}…` : name);
  const indicatorItems: ChartContextMenuItem[] = [
    // Sur un panneau (indicateur, script, volume) : d'abord ses paramètres, où que l'on clique dans le panneau.
    ...(anchor.paneId && openIndicatorSettings
      ? ([
          {
            label: uiText(`Paramètres du ${anchor.paneLabel ?? "panneau"}…`, `${anchor.paneLabel ?? "Pane"} settings…`, `Configuración de ${anchor.paneLabel ?? "el panel"}…`),
            onSelect: () => openIndicatorSettings(anchor.paneId as string),
            target: onZone,
          },
        ] as ChartContextMenuItem[])
      : []),
    ...(anchor.volumePane && openVolumeSettings ? [{ label: uiText("Paramètres du Volume…", "Volume settings…", "Configuración del volumen…"), onSelect: openVolumeSettings, target: onZone }] : []),
    // Le catalogue limité à ce qui se calcule sur les valeurs du panneau cliqué, posé sur lui.
    ...(anchor.paneId && addOnPane
      ? [
          {
            label: `${uiText("Ajouter un indicateur sur", "Add indicator on", "Añadir un indicador en")} ${on(anchor.paneLabel ?? uiText("ce panneau", "this pane", "este panel"))}…`,
            onSelect: () => openIndicatorPicker({ id: anchor.paneId as string, label: anchor.paneLabel ?? uiText("ce panneau", "this pane", "este panel") }),
            target: onZone,
          },
        ]
      : []),
    // Sur le panneau Volume : le même catalogue limité, posé sur le volume (le choix se fait dans la fenêtre).
    ...(anchor.volumePane && addOnPane
      ? [{ label: `${uiText("Ajouter un indicateur sur", "Add indicator on", "Añadir un indicador en")} ${on("Volume")}…`, onSelect: () => openIndicatorPicker({ id: VOLUME_PANE_ID, label: "Volume" }), target: onZone }]
      : []),
    // (Les moyennes sur le panneau d'un indicateur passent par « Ajouter un indicateur sur … », qui les propose.)
    // Sur la ligne d'un indicateur : ses paramètres (période, couleurs, style…), juste avant ceux du graphique
    // (sauf l'indicateur du panneau lui-même, déjà proposé juste au-dessus).
    ...(anchor.indicatorId && openIndicatorSettings && anchor.indicatorId !== anchor.paneId
      ? ([
          {
            // « Paramètres du SMA(14)… », comme « Paramètres du RSI(14)… » juste au-dessus.
            label: anchor.indicatorLabel
              ? uiText(`Paramètres du ${anchor.indicatorLabel}…`, `${anchor.indicatorLabel} settings…`, `Configuración de ${anchor.indicatorLabel}…`)
              : uiText("Paramètres de l'indicateur…", "Indicator settings…", "Configuración del indicador…"),
            onSelect: () => openIndicatorSettings(anchor.indicatorId as string),
            target: onLine,
          },
        ] as ChartContextMenuItem[])
      : []),
    // L'indicateur visé (sa ligne, sinon celui du panneau) reporté sur une autre unité de temps.
    ...((() => {
      const id = anchor.indicatorId ?? anchor.paneId;
      if (!id || !canMoveTimeframe || !timeframeMove) return [];
      const current = timeframeMove.indicatorTimeframe(id);
      if (current === null) return [];
      const name = anchor.indicatorId ? anchor.indicatorLabel : anchor.paneLabel;
      return [
        {
          label: name
            ? uiText(`Reporter le ${name} sur l'unité de temps`, `Move ${name} to timeframe`, `Pasar ${name} a la temporalidad`)
            : uiText("Reporter l'indicateur sur l'unité de temps", "Move the indicator to timeframe", "Pasar el indicador a la temporalidad"),
          onSelect: () => {},
          submenu: timeframeSubmenu(current, (tf) => timeframeMove.moveIndicator(id, tf)),
          target: anchor.indicatorId ? onLine : onZone,
        },
      ] as ChartContextMenuItem[];
    })()),
    // Supprimer ce que vise le clic : la ligne sous le pointeur, sinon le panneau. Par son id, jamais par son nom.
    ...(removeIndicator && (anchor.indicatorId || anchor.paneId)
      ? ([
          anchor.indicatorId && anchor.indicatorId !== anchor.paneId
            ? {
                label: anchor.indicatorLabel
                  ? uiText(`Supprimer le ${anchor.indicatorLabel}`, `Remove ${anchor.indicatorLabel}`, `Eliminar ${anchor.indicatorLabel}`)
                  : uiText("Supprimer l'indicateur", "Remove indicator", "Eliminar el indicador"),
                onSelect: () => removeIndicator(anchor.indicatorId as string),
                target: onLine,
              }
            : {
                label: uiText(`Supprimer le ${anchor.paneLabel ?? "panneau"}`, `Remove ${anchor.paneLabel ?? "pane"}`, `Eliminar ${anchor.paneLabel ?? "el panel"}`),
                onSelect: () => removeIndicator(anchor.paneId as string),
                target: onZone,
              },
        ] as ChartContextMenuItem[])
      : []),
  ];
  const indicatorName = anchor.indicatorId && anchor.indicatorId !== anchor.paneId ? anchor.indicatorLabel : anchor.paneId ? anchor.paneLabel : undefined;
  const indicatorGroup: ChartContextMenuItem[] = indicatorItems.length === 0
    ? []
    : [
        anchor.volumePane && !anchor.indicatorId
          ? H("Volume", "Volume", "Volumen")
          : indicatorName
            ? H(`Indicateur : ${short(indicatorName)}`, `Indicator: ${short(indicatorName)}`, `Indicador: ${short(indicatorName)}`)
            : H("Indicateur", "Indicator", "Indicador"),
        ...indicatorItems,
      ];
  const raw: ChartContextMenuItem[] = [
    // Object commands first, and only when the click actually landed on one — a menu whose top
    // item changes meaning depending on where you clicked is exactly what a context menu is for.
    ...(targetDrawing === null
      ? []
      : (() => {
          // Le dessin nommé par ce qu'il est : « la ligne », « le rectangle »…
          const noun = drawingNoun(targetDrawing);
          const patch = (p: Partial<TrendLineDrawing>) => commitDrawings(drawings.map((d) => (d.id === targetDrawing.id ? { ...d, ...p } : d)));
          return t({ pane: zone, drawingId: targetDrawing.id }, [
            H("Dessin", "Drawing", "Dibujo"),
            { label: uiText(`Paramètres ${noun.of}…`, `${cap(noun.bare)} settings…`, `Configuración de ${noun.the}…`), onSelect: () => setEditingDrawingId(targetDrawing.id) },
            {
              label: targetDrawing.locked
                ? uiText(`Déverrouiller ${noun.the}`, `Unlock the ${noun.bare}`, `Desbloquear ${noun.the}`)
                : uiText(`Verrouiller ${noun.the}`, `Lock the ${noun.bare}`, `Bloquear ${noun.the}`),
              onSelect: () => patch({ locked: !targetDrawing.locked }),
            },
            ...(targetDrawing.timeframe && targetDrawing.lineType !== "symbolOverlay"
              ? [
                  {
                    label: targetDrawing.timeframeOnly
                      ? uiText(`Afficher ${noun.the} sur toutes les unités de temps`, `Show the ${noun.bare} on all timeframes`, `Mostrar ${noun.the} en todas las temporalidades`)
                      : uiText(`Masquer ${noun.the} sur les autres unités de temps`, `Hide the ${noun.bare} on other timeframes`, `Ocultar ${noun.the} en las demás temporalidades`),
                    onSelect: () => patch({ timeframeOnly: !targetDrawing.timeframeOnly }),
                  },
                  ...(canMoveTimeframe
                    ? [
                        {
                          label: uiText(`Reporter ${noun.the} sur l'unité de temps`, `Move the ${noun.bare} to timeframe`, `Pasar ${noun.the} a la temporalidad`),
                          onSelect: () => {},
                          submenu: timeframeSubmenu(targetDrawing.timeframe, (tf) => timeframeMove!.moveDrawing(targetDrawing.id, tf)),
                        },
                      ]
                    : []),
                ]
              : []),
            { label: uiText(`Supprimer ${noun.the}`, `Delete the ${noun.bare}`, `Eliminar ${noun.the}`), onSelect: () => commitDrawings(drawings.filter((d) => d.id !== targetDrawing.id)) },
          ] as ChartContextMenuItem[]);
        })()),
    H("Dessiner", "Draw", "Dibujar"),
    ...t(onPrice, [
    {
      label: uiText("Ligne horizontale ici", "Horizontal line here", "Línea horizontal aquí"),
      hint: formatPrice(anchor.price),
      onSelect: () =>
        commitDrawings([
          ...drawings,
          {
            id: nextDrawingId(),
            x1: data[0].date,
            y1: anchor.price,
            x2: data[data.length - 1].date,
            y2: anchor.price,
            lineType: "horizontal",
          },
        ]),
    },
    {
      label: uiText("Ligne verticale ici", "Vertical line here", "Línea vertical aquí"),
      hint: candle ? formatDate(candle.date) : undefined,
      disabled: candle === null,
      onSelect: () => {
        if (!candle) return;
        const [p0, p1] = priceScale.domain() as [number, number];
        commitDrawings([
          ...drawings,
          { id: nextDrawingId(), x1: candle.date, y1: p0, x2: candle.date, y2: p1, lineType: "vertical" },
        ]);
      },
    },
    ]),
    H("Copier", "Copy", "Copiar"),
    // Reading a number off a chart and retyping it is the small friction every trading tool has.
    ...t(onPrice, [
    { label: uiText("Copier le prix", "Copy price", "Copiar el precio"), onSelect: () => void navigator.clipboard?.writeText(formatPrice(anchor.price)) },
    {
      label: uiText("Copier la date", "Copy date", "Copiar la fecha"),
      disabled: candle === null,
      onSelect: () => void (candle && navigator.clipboard?.writeText(formatDate(candle.date))),
    },
    ]),
    // Une alerte au niveau du clic : sur l'indicateur du panneau cliqué (RSI, MACD…), sur la ligne d'indicateur
    // sous le pointeur, ou sinon sur le prix — comme « Ajouter une alerte » de TradingView.
    ...(() => {
      if (!openIndicatorAlert) return [];
      const target = anchor.paneId
        ? { id: anchor.paneId, label: anchor.paneLabel ?? uiText("ce panneau", "this pane", "este panel"), value: anchor.paneValue, hint: anchor.paneLabel }
        : anchor.volumePane
          ? { id: VOLUME_PANE_ID, label: "Volume", value: anchor.volumeValue, hint: undefined as string | undefined }
        : anchor.indicatorId
          ? { id: anchor.indicatorId, label: anchor.indicatorLabel ?? uiText("cet indicateur", "this indicator", "este indicador"), value: anchor.price, hint: anchor.indicatorLabel }
          : { id: "price", label: uiText("Prix", "Price", "Precio"), value: anchor.price, hint: formatPrice(anchor.price) };
      return [
        H("Alertes", "Alerts", "Alertas"),
        {
          // La cible entre parenthèses : le symbole, le panneau cliqué ou la courbe sous le pointeur ; à droite le niveau.
          label: `${uiText("Ajouter une alerte sur", "Add alert on", "Añadir una alerta en")} ${target.id === "price" ? symbolTarget : on(target.label)}`,
          hint: target.id === "price" ? target.hint : target.value !== undefined ? formatCompactNumber(target.value) : target.hint,
          onSelect: () => openIndicatorAlert(target.id, target.label, target.value),
          target: anchor.paneId || anchor.volumePane ? onZone : (onLine ?? onPrice),
        },
      ] as ChartContextMenuItem[];
    })(),
    // Le menu suit la zone cliquée : sur les prix, ce qui concerne le graphique principal ; sur le panneau d'un
    // indicateur ou le volume, ce qui concerne ce panneau seulement.
    ...(!inSubPane ? [H("Ajouter", "Add", "Añadir")] : []),
    ...(!inSubPane && openAddSymbol ? [{ label: `${uiText("Ajouter un symbole sur", "Add symbol on", "Añadir un símbolo en")} ${symbolTarget}…`, onSelect: openAddSymbol, target: onPrice }] : []),
    ...(!inSubPane ? [{ label: `${uiText("Ajouter un indicateur sur", "Add indicator on", "Añadir un indicador en")} ${symbolTarget}…`, onSelect: () => openIndicatorPicker(), target: onPrice }] : []),
    ...(!inSubPane && customToolbarItems?.length ? [H("Toolbars", "Toolbars", "Barras de herramientas"), ...customToolbarItems] : []),
    ...(!inSubPane && appActions?.length
      ? [H("Partage & verrouillage", "Share & lock", "Compartir y bloqueo"), ...appActions.map((a) => ({ label: a.label, onSelect: a.onSelect, target: onChart, ...(a.hint ? { hint: a.hint } : {}) }))]
      : []),
    H("Affichage", "Display", "Visualización"),
    { label: resetZoomMenuLabel(), hint: uiText("Espace", "Space", "Espacio"), onSelect: resetZoom, target: onChart },
    // L'indicateur sélectionné seul sur le graphique, puis le retour des indicateurs que cet isolement a masqués (ceux
    // qui l'étaient déjà restent masqués).
    ...(restoreIndicators
      ? [{ label: isolationRestoreMenuLabel(), hint: String(restoreIndicators.count), onSelect: restoreIndicators.onRestore, target: onChart }]
      : []),
    ...(isolateIndicator
      ? [{ label: isolateIndicatorMenuLabel(), hint: short(isolateIndicator.label), onSelect: isolateIndicator.onIsolate, target: onChart }]
      : []),
    ...(!inSubPane && setPriceScaleMode && setPriceAutoFit
      ? ([
          {
            label: priceScaleMenuLabel(),
            hint: [priceAutoFit ? "Auto" : null, PRICE_SCALE_LABELS[priceScaleMode ?? "linear"]].filter(Boolean).join(" · "),
            onSelect: () => {},
            target: onPrice,
            submenu: [
              {
                label: uiText("Auto (ajuster aux données visibles)", "Auto (fit to visible data)", "Auto (ajustar a los datos visibles)"),
                hint: priceAutoFit ? "✓" : undefined,
                onSelect: () => setPriceAutoFit(!priceAutoFit),
              },
              { separator: true },
              ...(Object.keys(PRICE_SCALE_LABELS) as PriceScaleMode[]).map((mode) => ({
                label: PRICE_SCALE_LABELS[mode],
                hint: (priceScaleMode ?? "linear") === mode ? "✓" : undefined,
                onSelect: () => setPriceScaleMode(mode),
              })),
            ],
          },
        ] as ChartContextMenuItem[])
      : []),
    ...(fullscreenToggle
      ? ([{ label: isFullscreen ? uiText("Quitter le plein écran", "Exit fullscreen", "Salir de pantalla completa") : uiText("Plein écran", "Fullscreen", "Pantalla completa"), onSelect: toggleFullscreen, target: onChart }] as ChartContextMenuItem[])
      : []),
    // La légende en haut à gauche : nom du symbole, type de bougies, ouverture / plus haut / plus bas / clôture.
    ...(!inSubPane && toggleSymbolInfo
      ? [{ label: symbolInfoHidden
              ? uiText("Afficher la légende du symbole (OHLC)", "Show symbol legend (OHLC)", "Mostrar la leyenda del símbolo (OHLC)")
              : uiText("Masquer la légende du symbole (OHLC)", "Hide symbol legend (OHLC)", "Ocultar la leyenda del símbolo (OHLC)"), onSelect: toggleSymbolInfo, target: onPrice }]
      : []),
    // La légende de ce que vise le clic, comme celle du symbole : le panneau d'un indicateur, le volume, et la courbe
    // sous le pointeur (un indicateur sur les prix, ou posé sur le panneau). Masquée, elle se réduit à une poignée.
    ...(anchor.paneId && toggleIndicatorLegend
      ? [
          {
            label: uiText(
              `${anchor.paneLegendHidden ? "Afficher" : "Masquer"} la légende du ${anchor.paneLabel ?? "panneau"}`,
              `${anchor.paneLegendHidden ? "Show" : "Hide"} ${anchor.paneLabel ?? "pane"} legend`,
              `${anchor.paneLegendHidden ? "Mostrar" : "Ocultar"} la leyenda de ${anchor.paneLabel ?? "el panel"}`,
            ),
            onSelect: () => toggleIndicatorLegend(anchor.paneId as string),
            target: onZone,
          },
        ]
      : []),
    ...(anchor.volumePane && toggleVolumeLegend
      ? [{ label: uiText(
              `${volumeLegendHidden ? "Afficher" : "Masquer"} la légende du volume`,
              `${volumeLegendHidden ? "Show" : "Hide"} volume legend`,
              `${volumeLegendHidden ? "Mostrar" : "Ocultar"} la leyenda del volumen`,
            ), onSelect: toggleVolumeLegend, target: onZone }]
      : []),
    ...(anchor.indicatorId && anchor.indicatorId !== anchor.paneId && toggleIndicatorLegend
      ? [
          {
            label: uiText(
              `${anchor.indicatorLegendHidden ? "Afficher" : "Masquer"} la légende du ${anchor.indicatorLabel ?? "l'indicateur"}`,
              `${anchor.indicatorLegendHidden ? "Show" : "Hide"} ${anchor.indicatorLabel ?? "indicator"} legend`,
              `${anchor.indicatorLegendHidden ? "Mostrar" : "Ocultar"} la leyenda de ${anchor.indicatorLabel ?? "el indicador"}`,
            ),
            onSelect: () => toggleIndicatorLegend(anchor.indicatorId as string),
            target: onLine,
          },
        ]
      : []),
    // L'indicateur visé (la ligne sous le pointeur, sinon le panneau cliqué, ou le volume) : ses commandes réunies
    // sous son nom, « INDICATEUR : RSI(14) ».
    ...indicatorGroup,
    H("Réglages", "Settings", "Configuración"),
    // Sur la zone des prix seulement (sur un panneau, ceux du panneau, plus haut) : les paramètres du graphique — le
    // symbole et les indicateurs tracés sur les prix, en onglets —, puis les paramètres système (tout le graphique).
    ...(!inSubPane && openSymbolSettings
      ? [{ label: `${uiText("Paramètres du graphique", "Chart settings", "Configuración del gráfico")} ${symbolTarget}…`, onSelect: openSymbolSettings, target: onPrice }]
      : []),
    // Paramètres système : sur tous les panneaux (prix, volume, indicateur), toujours. Sur un panneau, après un filet :
    // sinon l'entrée se rangerait avec « Supprimer le panneau ».
    { label: uiText("Paramètres système…", "System settings…", "Configuración del sistema…"), onSelect: openSettings, target: onChart },
    // Sur la zone des prix comme sur un panneau : tous les raccourcis du graphique et de l'espace de travail.
    ...(openShortcuts ? [{ label: uiText("Voir les raccourcis…", "Keyboard shortcuts…", "Ver los atajos…"), onSelect: openShortcuts, target: onChart }] : []),
    ...(exitChart ? [{ separator: true } as ChartContextMenuItem, { label: exitChart.label, onSelect: exitChart.onExit, family: "exit" }] : []),
  ];
  // Un titre ou un filet suivi d'un autre (groupe vide) ou en fin de menu disparaît ; un filet en tête aussi.
  const items = raw.filter((item, i) => {
    if (!item.separator) return true;
    const next = raw[i + 1];
    if (!next || next.separator) return false;
    return Boolean(item.heading) || i > 0;
  });
  if (!anchor.axis) return items;
  // Clic droit sur un axe : son propre menu, comme sur une plateforme de marché — la couleur de ses étiquettes, l'échelle
  // des prix (sur l'axe des prix), la remise à zéro du zoom (sur l'axe du temps), puis la page des échelles.
  const axisItems: ChartContextMenuItem[] = [
    ...(openAxisLabelColors
      ? [{ label: anchor.axis === "x" ? uiText("Couleur de l'étiquette de date…", "Date label color…", "Color de la etiqueta de fecha…") : uiText("Couleur des étiquettes…", "Label color…", "Color de las etiquetas…"), onSelect: openAxisLabelColors, target: onChart }]
      : []),
    ...(anchor.axis === "y" && !inSubPane ? items.filter((item) => !item.separator && item.label === priceScaleMenuLabel()) : []),
    ...(anchor.axis === "x" ? items.filter((item) => !item.separator && item.label === resetZoomMenuLabel()) : []),
    ...(openScaleSettings ? [{ separator: true } as ChartContextMenuItem, { label: uiText("Paramètres des échelles…", "Scale settings…", "Configuración de escalas…"), onSelect: openScaleSettings, target: onChart }] : []),
  ];
  return axisItems.length > 1 || (axisItems.length === 1 && !axisItems[0].separator) ? axisItems.filter((item, i) => !(i === 0 && item.separator)) : items;
}
