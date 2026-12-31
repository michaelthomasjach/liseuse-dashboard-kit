import type { WorkspaceSyncFlags, WorkspaceSyncKey } from "./workspace/WorkspaceLayoutMenu";
import type { PriceScaleMode } from "./candlestick/interfaces/PriceScaleMode.interface";
import { useDockedPanelMotion } from "./workspace/useDockedPanelMotion";
import { Children, cloneElement, Fragment, type ReactElement, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { captureChartCanvas, runChartCapture, type ChartCaptureActionKind } from "./candlestick/captureChart";
import { Spinner } from "../feedback/Spinner";
import type { WorkspaceRailAction } from "./workspace/WorkspaceSideRail";
import { WorkspaceStatusBar, WorkspaceTradingPanel, type ChartWorkspaceStatusBar } from "./workspace/WorkspaceStatusBar";
import { WorkspaceTopBar, type ChartWorkspaceTopBar, type ChartSetup } from "./workspace/WorkspaceTopBar";
import { TabCloseConfirm } from "./workspace/TabCloseConfirm";
import type { SymbolSearchList } from "./candlestick/interfaces/SymbolSearchList.interface";
import { DetachedWindow } from "./candlestick/components/DetachedWindow";
import type { CandlestickChartProps } from "./candlestick/interfaces/CandlestickChartProps.interface";
import type { Indicator } from "./candlestick/interfaces/Indicator.interface";
import type { SymbolSearchCategory } from "./candlestick/interfaces/SymbolSearchCategory.interface";
import type { SymbolSearchResult } from "./candlestick/interfaces/SymbolSearchResult.interface";
import type { ScriptDef } from "./candlestick/interfaces/ScriptDef.interface";
import type { ScriptVisibilityOptions } from "./candlestick/interfaces/ScriptVisibilityOptions.interface";
import type { ScriptAlertEvent } from "./candlestick/interfaces/ScriptAlertEvent.interface";
import type { ChartVisibleRange } from "./candlestick/interfaces/ChartVisibleRange.interface";
import { useLinkGroups } from "./workspace/useLinkGroups";
import { useWorkspaceLockHold } from "./workspace/useWorkspaceLockHold";
import { usePanelCrosshairSync } from "./workspace/usePanelCrosshairSync";
import { usePanelVisibleRangeSync } from "./workspace/usePanelVisibleRangeSync";
import { useWorkspaceSymbolRouting } from "./workspace/useWorkspaceSymbolRouting";
import { useWorkspaceSidePanelState } from "./workspace/useWorkspaceSidePanelState";
import { LinkGroupsModal } from "./workspace/LinkGroupsModal";
import { SymbolTargetModal } from "./workspace/SymbolTargetModal";
import { WatchlistPanel } from "./workspace/WatchlistPanel";
import { SymbolProfilePanel } from "./workspace/SymbolProfilePanel";
import type { SymbolProfile } from "./workspace/SymbolProfile.interface";
export type {
  SymbolProfile,
  SymbolProfilePerformancePoint,
  SymbolProfileNewsItem,
  SymbolProfileKeyStats,
  SymbolProfileEarningsPoint,
} from "./workspace/SymbolProfile.interface";
import { useSymbolProfileSplit } from "./workspace/useSymbolProfileSplit";
import { useSidePanel } from "./candlestick/hooks/useSidePanel";
import { useScriptingState } from "./candlestick/hooks/useScriptingState";
import { ChartSidePanel } from "./candlestick/components/ChartSidePanel";
import { panelScriptingProps } from "./workspace/panelScriptingProps";
import { WorkspaceSideRail } from "./workspace/WorkspaceSideRail";
import { WorkspaceLayoutMenu } from "./workspace/WorkspaceLayoutMenu";
import { WorkspaceHelpModal, type WorkspaceHelpTab } from "./workspace/WorkspaceHelpModal";
import { WorkspaceTour } from "./workspace/WorkspaceTour";
import { workspaceTourSteps } from "./workspace/workspaceTourSteps";
import { currentSymbolProfile } from "./workspace/currentSymbolProfile";
import { ScriptEditorPanel } from "./candlestick/scripting/components/ScriptEditorPanel";
import { WatchlistIcon, AlarmClockIcon, PlusIcon, CandleModeIcon, LockIcon, SettingsIcon, SparkleIcon, CloseIcon } from "../icons";
import { IconButton } from "../primitives/IconButton";
import { useFullscreen } from "./internal/useFullscreen";
import { useChartDimensions } from "./internal/useChartDimensions";
import { MOBILE_LAYOUT_BREAKPOINT } from "./candlestick/constants";
import { useViewportWidth } from "./internal/useViewportWidth";
import { claimChartContextMenu } from "../../internal/chartContextMenu";
import type { AiWorkspaceControls } from "./candlestick/ai/interfaces/AiWorkspaceControls.interface";
import {
  CHART_WORKSPACE_GRID_LAYOUTS,
  DEFAULT_GRID_LAYOUT_BY_PANELS,
  gridLayoutLabel,
  gridAreaValue,
  resolveGridLayout,
  type ChartWorkspaceGridLayout,
  type ChartWorkspaceGridLayoutId,
  type ChartWorkspacePanelCount,
} from "./workspace/gridLayouts";
import "./ChartWorkspace.css";

import type { ChartRangeAskRequest } from "./candlestick/interfaces/ChartRangeAsk.interface";
export type { ChartWorkspaceGridArea, ChartWorkspaceGridLayout, ChartWorkspaceGridLayoutId, ChartWorkspacePanelCount } from "./workspace/gridLayouts";



export type {
  ChartWorkspaceWatchlist,
  ChartWorkspaceWatchlistColumn,
  ChartWorkspaceWatchlistRow,
} from "./workspace/ChartWorkspaceWatchlist.interface";
import type { ChartWorkspaceWatchlist, ChartWorkspaceWatchlistRow } from "./workspace/ChartWorkspaceWatchlist.interface";
export type { WatchlistEarningsRow, WatchlistDividendRow, WatchlistNewsItem } from "./workspace/WatchlistExposureModal";
import type { WatchlistEarningsRow, WatchlistDividendRow, WatchlistNewsItem } from "./workspace/WatchlistExposureModal";

/** Which of the docked panel's (up to) two tabs is currently showing — see `watchlists`/`alerts`. */
export type { ChartWorkspaceSidePanelTab } from "./workspace/useWorkspaceSidePanelState";
import type { ChartWorkspaceSidePanelTab } from "./workspace/useWorkspaceSidePanelState";
import type { BrokerAdapter } from "./candlestick/broker/interfaces/Broker.interface";
import { BrokerConnectModal } from "./candlestick/broker/components/BrokerConnectModal";
import { BrokerHelpModal } from "./candlestick/broker/components/BrokerHelpModal";
import { BrokerPanel } from "./candlestick/broker/components/BrokerPanel";
import { useBrokerState } from "./candlestick/broker/useBrokerState";
import { Modal } from "../primitives/Modal";
import { anthropicSend } from "./candlestick/ai/anthropicSend";
import { askScriptDocsWithSend, type AskScriptDocs } from "./candlestick/scripting/docsSearch/scriptDocsAnswer";
import { ColorPreferencesProvider, type ColorPreferences } from "../forms/ColorPreferences";
import { getIndicatorLanguage, indicatorLanguageOf, setIndicatorLanguage, type IndicatorLanguage } from "./candlestick/indicatorLanguage";
import { indicatorCatalogEntry } from "./candlestick/indicatorCatalog";
import { uiText } from "./candlestick/uiText";
import { TypingDots } from "../feedback/TypingDots";
import { normalizeFutureCandlesSettings, type FutureCandlesSettings, type ProjectedCandlesBySymbol } from "./candlestick/futureCandles";

/** A stable empty list, so a workspace given no brokers does not hand `useBrokerState` a fresh
 *  array on every render and re-run everything that depends on it. */
const EMPTY_BROKER_ADAPTERS: BrokerAdapter[] = [];

/** Where "this reader has met the tour" is kept. Per browser, like every other viewer preference
 *  in this component. */
const WORKSPACE_TOUR_SEEN_KEY = "lq-workspace-tour-seen";

/** Un panneau de l'application dans le panneau de droite de l'espace de travail (voir `ChartWorkspaceProps.appPanels`). */
export interface ChartWorkspaceAppPanel {
  id: string;
  label: string;
  icon: import("react").ReactNode;
  content: import("react").ReactNode;
  badge?: number;
  /** Pastille verte qui clignote en haut à droite du bouton (d'autres personnes sont en ligne…). */
  live?: boolean;
  /** Le bouton clignote une fois toutes les 10 secondes pour attirer l'œil (messages non lus…). */
  attention?: boolean;
  /** Trois points qui ondulent sur le bouton, panneau fermé : quelqu'un écrit dans la discussion. */
  typing?: boolean;
  /** Information affichée à droite du titre, dans l'en-tête du panneau ouvert (« 3 en ligne »…). */
  headerInfo?: import("react").ReactNode;
  /** Téléphone : le panneau a aussi son onglet dans la barre du bas, juste à gauche de « Paramètres ». */
  mobileBottomNav?: boolean;
  /** Libellé court de cet onglet (sinon `label`). */
  mobileLabel?: string;
  /** Libellé accessible de la croix qui ferme le panneau sur téléphone (ex. « Fermer la discussion ») ; par défaut
   *  « Fermer » suivi de `label`. */
  closeLabel?: string;
}

/** Une action de l'application dans la barre du bas sur téléphone (voir `ChartWorkspaceProps.mobileNavActions`). */
export interface ChartWorkspaceMobileNavAction {
  id: string;
  label: string;
  icon: import("react").ReactNode;
  /** Appelée au toucher : l'application ouvre ce qu'elle veut (une fenêtre…). */
  onSelect: () => void;
  /** Libellé court sous l'icône (sinon `label`). */
  mobileLabel?: string;
}

export interface ChartWorkspaceProps {
  /** Uncontrolled initial panel count, for a caller that only cares how many panels there are —
   *  the grid is that count's default layout (`DEFAULT_GRID_LAYOUT_BY_PANELS`): 1 is a plain single
   *  chart, 2 and 3 a single row, 4/6/8 two rows of 2/3/4 columns (the grids this workspace always
   *  had for those counts), 5 is 2 above 3, 7 is 3 above 4. `defaultGridLayout` wins when both are
   *  given. Owned internally from here on (same uncontrolled pattern as everywhere else in this
   *  library): the right-edge rail's own layout menu lets the user change it live — including going
   *  from 1 up to a split view and back — same as the chain-link button does for groups. Default
   *  1. */
  defaultPanels?: ChartWorkspacePanelCount;
  /** Fires whenever the panel count changes via the rail's own layout menu — only when the *count*
   *  changes; switching between two layouts of the same count fires `onGridLayoutChange` alone. */
  onPanelsChange?: (panels: ChartWorkspacePanelCount) => void;
  /** Controlled layout: how many panels, and where each one goes (side by side, stacked, one large
   *  beside several small…) — an id from `CHART_WORKSPACE_GRID_LAYOUTS`, e.g. `"3-big-left"`. Set
   *  it to drive the layout from outside (and update it from `onGridLayoutChange`); leave it out for
   *  the usual uncontrolled behaviour (`defaultGridLayout`/`defaultPanels`). An id that names no
   *  layout falls back to the default layout for `defaultPanels`.
   *
   *  Named `gridLayout` rather than `layout`, which already exists and means something else (the
   *  desktop/mobile switch below). */
  gridLayout?: ChartWorkspaceGridLayoutId;
  /** Uncontrolled initial layout (see `gridLayout`) — wins over `defaultPanels`. The workspace
   *  remembers nothing on its own; to bring the reader's choice back on the next visit, keep what
   *  `onGridLayoutChange` reports (localStorage, an account preference…) and hand it back here. An
   *  id that names no layout (an older saved value, say) falls back to `defaultPanels`. */
  defaultGridLayout?: ChartWorkspaceGridLayoutId;
  /** Fires whenever the reader picks another layout in the rail's own layout menu. */
  onGridLayoutChange?: (layout: ChartWorkspaceGridLayoutId) => void;
  /** A single pre-configured `<CandlestickChart {...allTheOptions} />` — the same "compose, don't
   *  configure" shape as everywhere else a caller hands this library a data source of their own,
   *  `ChartWorkspace` only adds layout and cross-chart sync on top. Every panel gets its own
   *  independent *instance* of exactly this configuration (own drawings, own indicators, own
   *  zoom, own templates — everything `CandlestickChart` itself owns internally), not a cut-down
   *  version of it, so splitting from one window to several never loses toolbar/drawing-tool/
   *  indicator access in the new ones. Pass an array instead (one element per panel, in order —
   *  "Fenêtre 1" = the first) if different panels should show genuinely different data/symbols;
   *  extra array entries past the current panel count are ignored, fewer leave the remaining grid
   *  cells empty. */
  children: ReactElement<CandlestickChartProps> | ReactElement<CandlestickChartProps>[];
  /** Fixed height in px applied to every panel uniformly, overriding each child's own `height`
   *  prop if it set one — a mixed-height grid wouldn't read as one coherent workspace. Omit
   *  (default) to instead fill 100% of the viewport height, splitting that budget evenly across
   *  however many rows the current panel count needs (a plain CSS grid fraction per row) — the
   *  usual choice for a workspace that's the main content of its own page. Always filled this way
   *  once the layout has more than one row (2×2, stacked panels, one large above several…)
   *  regardless of this prop: stacking several rows' worth of a height meant for *one* row would
   *  run well past the screen, and a panel spanning two rows has to be exactly as tall as the two
   *  beside it. */
  panelHeight?: number;
  /** Uncontrolled initial link groups — each a plain array of panel indices (0-based). */
  defaultLinkGroups?: number[][];
  /** Fires whenever a group is created, changed, or dissolved from the "Graphiques liés" modal. */
  onLinkGroupsChange?: (groups: number[][]) => void;
  /** Named lists for a collapsible, resizable panel docked to the *workspace's* own right edge,
   *  switched via a right-edge icon rail alongside `alerts` (TradingView's own watchlist/alerts
   *  rail is the reference point) — deliberately a `ChartWorkspace`-level prop rather than
   *  something read off each panel's own `CandlestickChart.sidePanel` (which still exists, for a
   *  single standalone chart used outside a workspace entirely): a single `children` template
   *  gets cloned into every panel here (see `panelElements` below), so a docked panel set on that
   *  template would render once *per panel* instead of once for the whole workspace — a watchlist
   *  duplicated up to 8 times over instead of shown once beside the whole grid.
   *  `CandlestickChart.sidePanel` is stripped from every cloned panel below for exactly that
   *  reason; set it here instead. More than one list gets a clickable name + caret in the panel's
   *  own header that opens a dropdown of every list to switch between (see
   *  `defaultActiveWatchlistId`) — a single list still gets the same clickable header, simply with
   *  nothing else to switch to. The header also gets a "+" (opens the same `SymbolSearchModal`
   *  shell `CandlestickChart`'s own symbol search uses, see `watchlistSymbolSearchResults`, to add
   *  a row to whichever list is active) and a "…" (toggles which of a list's own optional
   *  `columns` are currently shown, see `defaultVisibleColumnIds`). Omit entirely (or pass an
   *  empty array) to skip the watchlist tab altogether — its own rail icon only appears once
   *  there's at least one list to show. */
  /** Which layout to use, when the screen is not the right thing to ask.
   *
   *  `"auto"` (the default, and what every real app wants) decides from the viewport, the same way
   *  the chart itself does. The two overrides exist for a workspace shown *inside* something —
   *  a landing page's laptop mock-up, a documentation figure, a screenshot — where the window's
   *  width says nothing about the box the workspace is actually in, and a 1366px laptop would
   *  otherwise render the phone layout in a picture of a desktop. */
  layout?: "auto" | "desktop" | "mobile";
  /** Bouton plein écran du rail de droite. Défaut true ; à retirer quand la page affiche déjà l'espace de travail en
   *  grand. */
  fullscreenButton?: boolean;
  /** Chargement en cours (ex. un autre symbole) : les graphiques sont masqués et ce texte s'affiche avec un indicateur,
   *  au centre de leur zone — plutôt qu'un graphique vide marqué « Aucune donnée ». */
  loadingLabel?: string;
  /** Pont des outils du graphique au premier plan (celui mis en avant, sinon le premier) — voir
   *  `CandlestickChartProps.onToolBridge`. Rappelé avec le nouveau pont quand le premier plan change. Le pont (comme
   *  l'assistant intégré) a aussi les outils de l'espace de travail : `comparer_cote_a_cote` (un symbole par fenêtre)
   *  et l'affichage « nouvelle_fenetre » de `creer_un_indice_ratio` — voir `CandlestickChartProps.aiWorkspace` ; les
   *  bougies de chaque fenêtre restent à l'application (`onPanelSymbolChange`). */
  onToolBridge?: (bridge: import("./candlestick/ai/chartToolBridge").ChartToolBridge | null) => void;
  /** Boutons de l'application dans le rail de droite, juste au-dessus de l'aide (ex. une connexion MCP). */
  railActions?: WorkspaceRailAction[];
  /** Barre d'état sous les fenêtres (offre, agents, connexions, annuler/rétablir, micro, places boursières, heure UTC,
   *  latence) — ordinateur seulement. Absente : pas de barre. */
  statusBar?: ChartWorkspaceStatusBar;
  /** Barre du haut au-dessus des fenêtres (onglets, recherche Ctrl+K) — ordinateur seulement. Les alertes, la
   *  capture et la disposition quittent alors le rail de droite pour elle. Absente : pas de barre. */
  topBar?: ChartWorkspaceTopBar;
  /** Boutons de l'application dans le rail de droite, juste sous l'appareil photo (ex. graphique collaboratif). */
  railCaptureActions?: WorkspaceRailAction[];
  /** Panneaux de l'application dans le panneau de droite (ex. une discussion en direct) : un bouton chacun dans le rail,
   *  juste au-dessus de l'appareil photo (sur téléphone, dans la barre du haut du panneau). `content` est rendu sous
   *  un en-tête portant `label` ; `badge` : un nombre sur le bouton (messages non lus…). */
  appPanels?: ChartWorkspaceAppPanel[];
  /** Téléphone : actions de l'application dans la barre du bas, juste à gauche de « Paramètres » (ex. ouvrir une
   *  fenêtre). Contrairement à `appPanels`, elles n'ouvrent pas de panneau : `onSelect` est simplement appelée. */
  mobileNavActions?: ChartWorkspaceMobileNavAction[];
  /** Boutons de l'application tout en bas du rail de droite, sous l'aide (ex. une croix qui ferme le graphique). */
  railBottomActions?: WorkspaceRailAction[];
  /** Sur téléphone seulement : un bouton rouge « Quitter le graphique » (`exitLabel`) fixé en bas de la fenêtre des
   *  paramètres du graphique (ouverte par « Paramètres » de la barre du bas). Au clic, la fenêtre se ferme puis
   *  `onExit` est appelé (ex. quitter une page graphique en plein écran). Absent : pas de bouton. */
  onExit?: () => void;
  /** Texte du bouton `onExit` ; par défaut « Quitter le graphique ». */
  exitLabel?: string;
  watchlists?: ChartWorkspaceWatchlist[];
  /** Uncontrolled initial pick among `watchlists` (by id) — defaults to the first one. */
  defaultActiveWatchlistId?: string;
  onActiveWatchlistChange?: (id: string) => void;
  /** Uncontrolled initial set of visible optional-column ids (see `ChartWorkspaceWatchlist.columns`)
   *  — shared across every list rather than tracked per list (see that prop's own doc). Defaults
   *  to every column, across every list, actually visible. */
  defaultVisibleColumnIds?: string[];
  onVisibleColumnsChange?: (ids: string[]) => void;
  /** Results for the watchlist panel's own "+" (add a symbol) modal — same shape
   *  `CandlestickChartProps.symbolSearchResults`/`onSymbolSearchChange` already use for the main
   *  chart's own symbol search (a real app can likely feed both from the same source). Omit to
   *  leave the modal's own results list empty regardless of what's typed into it. */
  watchlistSymbolSearchResults?: SymbolSearchResult[];
  onWatchlistSymbolSearchChange?: (query: string, category: SymbolSearchCategory) => void;
  /** Fires when a result is picked from the "+" modal — the caller owns `watchlists` itself (see
   *  its own doc), so this only reports "the user wants `result` added to list `watchlistId`";
   *  updating that list's own `rows` (and giving the new row whatever `values` it should show) is
   *  entirely up to whatever this does. */
  onAddWatchlistSymbol?: (watchlistId: string, result: SymbolSearchResult) => void;
  /** Fires when a watchlist row is clicked — same "which symbol should show now" role
   *  `CandlestickChartProps.onSymbolSelect` already plays for the main chart's own symbol search.
   *  What "opens in the candle chart" means in a multi-panel workspace (which panel gets it) is
   *  entirely up to whatever this does with it. */
  onWatchlistRowClick?: (row: ChartWorkspaceWatchlistRow, watchlistId: string) => void;
  /** Fires whenever one panel is given a symbol of its own — a watchlist row sent to it (after its
   *  symbol name was clicked, or through the "which window" dialog), or its own symbol search — with
   *  that panel's index (0 = "Fenêtre 1") and the ticker. The workspace only relabels the panel
   *  (`symbol`); its `data` is still whatever the caller passes. A caller showing different data per
   *  panel keeps one symbol per panel from this, and renders one child per panel from it (see the
   *  "Choisir le symbole d'une fenêtre" story). `onWatchlistRowClick` still fires for row clicks, but
   *  cannot say which panel the row went to. */
  onPanelSymbolChange?: (panelIndex: number, symbol: string) => void;
  /** Fires from the watchlist dropdown's own "Nouvelle liste" button once a name is entered —
   *  the caller owns `watchlists` itself (see its own doc), so this only reports the chosen name;
   *  appending a new entry (and picking its own `id`) is entirely up to whatever this does.
   *  Omitting this hides the "Nouvelle liste" button entirely rather than showing one that
   *  silently does nothing. */
  onCreateWatchlist?: (name: string, firstSymbol?: SymbolSearchResult) => void;
  /** Fires from a list's own "Nouvelle section" button once a name is entered — same "caller owns
   *  the data, this only reports the chosen name" shape as `onCreateWatchlist`. Omitting this
   *  hides the button. */
  onCreateWatchlistSection?: (watchlistId: string, name: string) => void;
  /** Fires from a row's own hover-revealed trash button — `sectionId` is `null` when the row
   *  being removed isn't inside any of that list's own `sections`. Omitting this hides the trash
   *  button entirely (no half-working delete affordance). */
  onRemoveWatchlistSymbol?: (watchlistId: string, rowId: string, sectionId: string | null) => void;
  /** Renommer une ligne : un double-clic sur son nom ouvre un champ, enregistré quand il perd le focus (ou avec
   *  Entrée ; Échap abandonne). `name` vide : revenir au ticker. L'application garde le nom et le rend dans
   *  `ChartWorkspaceWatchlistRow.label`. Absent : pas de renommage. */
  onRenameWatchlistRow?: (watchlistId: string, rowId: string, name: string) => void;
  /** Fires from a section's own hover-revealed trash button, already past a confirmation modal
   *  whenever that section actually contains rows (an empty one is removed immediately — nothing
   *  a confirmation would protect). Omitting this hides the trash button entirely. */
  onRemoveWatchlistSection?: (watchlistId: string, sectionId: string) => void;
  /** Fires when a row is dragged (from anywhere on the row) to a precise position — within its
   *  own section/the no-section zone (reordering) or a different one (moving), `toIndex` either
   *  way giving where it lands *after* removal from wherever it started (see
   *  `MoveWatchlistRowArgs`'s own doc for the exact convention) — see
   *  `ChartWorkspaceWatchlistSection`'s own doc. The caller owns `watchlists` itself, so this only
   *  reports the move; actually moving the row between `rows`/`sections[].rows` arrays is up to
   *  whatever this does. */
  onMoveWatchlistRow?: (watchlistId: string, rowId: string, fromSectionId: string | null, toSectionId: string | null, toIndex: number) => void;
  /** Fires while a section is being dragged (via its own grip handle) past a neighbor — live, not
   *  just on drop (see `useWatchlistSectionDrag`'s own doc) — with the section list's own new
   *  order. Same "caller owns `watchlists`, this only reports the intent" shape as
   *  `onMoveWatchlistRow`; reordering `sections` itself is up to whatever this does. */
  onReorderWatchlistSections?: (watchlistId: string, orderedSectionIds: string[]) => void;
  /** Rows/items for the "Répartition" modal's own "Résultats"/"Dividendes"/"Actualités" tabs
   *  (opened from a watchlist's own pie-chart icon) — same "caller owns the data, this never
   *  fetches or infers any of it" stance as `watchlists` itself. Omitting any of the three just
   *  leaves that tab's own table empty. */
  watchlistEarnings?: WatchlistEarningsRow[];
  watchlistDividends?: WatchlistDividendRow[];
  watchlistNews?: WatchlistNewsItem[];
  /** Name/exchange/performance/seasonality for whichever symbols the caller wants covered — same
   *  "caller owns the data, this never fetches or infers any of it" stance as `watchlistEarnings`
   *  etc. above. The side panel's own "company info" section (below the watchlist/alerts, see
   *  `SymbolProfilePanel`) looks up whichever entry's `ticker` matches the currently-focused
   *  panel's own symbol; the section itself only appears once `hasWatchlists || hasAlerts` is
   *  already true (it rides on that same docked panel, not a separate one of its own) and the
   *  focused panel actually resolves to a symbol. Missing a `SymbolProfile` for the current symbol
   *  entirely still shows a bare price/change readout — see that component's own doc. */
  symbolProfiles?: SymbolProfile[];
  /** Content for the docked panel's own "Alertes" tab, alongside `watchlists` — same "structure
   *  only, caller owns the content" shape. Omit entirely to skip the tab — its own rail icon only
   *  appears once this is set. */
  alerts?: ReactNode;
  /** Uncontrolled initial open/collapsed state for the docked panel (`watchlists`/`alerts`) —
   *  collapsing gives the grid back its full width. Day to day this is driven by the right-edge
   *  rail's own two icons instead (clicking whichever tab is already showing collapses the panel;
   *  clicking the other one opens it there, or switches to it if already open) — this only seeds
   *  where it starts. Default true (open). */
  defaultSidePanelOpen?: boolean;
  onSidePanelOpenChange?: (open: boolean) => void;
  /** Uncontrolled initial active tab among whichever of `watchlists`/`alerts` is actually set —
   *  defaults to "watchlist" if set, else "alerts". */
  defaultSidePanelTab?: ChartWorkspaceSidePanelTab;
  onSidePanelTabChange?: (tab: ChartWorkspaceSidePanelTab) => void;
  /** The AI assistant: a button on the workspace's own right-hand rail, and a panel docked beside
   *  whichever panel is currently focused (the first one when none is).
   *
   *  A workspace-wide concept rather than a per-panel one, like `watchlists` and `scripting`: one
   *  assistant, pointed at whichever chart is in front. Forwarded verbatim to that panel's own
   *  `CandlestickChart.ai` — see that prop for what it accepts, and for why an `apiKey` in a
   *  browser is a decision to take deliberately. */
  ai?: CandlestickChartProps["ai"];
  /** « Demander à la documentation » dans la documentation de l'éditeur de script : l'IA de
   *  l'application, qui reçoit la question et les seuls passages trouvés par la recherche locale
   *  (`AskScriptDocs`). Non fourni, la bibliothèque s'en sert d'elle-même seulement avec `ai.apiKey`
   *  (Anthropic depuis le navigateur) ; `null` l'en empêche. Sans IA, la question passe par la
   *  recherche locale seule, et les passages trouvés s'affichent. */
  onAskScriptDocs?: AskScriptDocs | null;
  /** Pourquoi la réponse de l'IA manque (offre, quota…), affiché sous les passages trouvés quand
   *  aucune IA n'est branchée. */
  askScriptDocsNotice?: ReactNode;
  /** The brokers this workspace can trade through. Passing a non-empty list is what puts the plug
   *  button on the right-hand rail — one button for the whole workspace, since a connection is to
   *  an account and not to a panel.
   *
   *  **This library ships none.** Each entry is a `BrokerAdapter` the host implements: it declares
   *  what its form asks for and carries every call that leaves the browser. See that interface for
   *  why a front-end library must not be the thing holding credentials or signing orders.
   *  `SAMPLE_BROKERS` in the test data is four fakes that answer from a file, for trying the flow
   *  out. */
  brokers?: BrokerAdapter[];
  /** The account's realised change today, from the host — what the daily-loss ceiling is checked
   *  against. This library never sees a fill, so it cannot compute one, and a limit measured
   *  against a number it invented would be worse than no limit. Absent, that ceiling never
   *  triggers and the panel says so. */
  brokerPnlToday?: number;
  /** Shows the rail's own "</>" button and shares *one* script list (and one editor) across every
   *  panel — unlike every other `CandlestickChartProps` scripting prop, which stays per-panel for
   *  a standalone chart, a workspace script explicitly targets one chosen panel (see
   *  `ScriptDef.targetPanelIndex`'s own doc) rather than living inside any one panel's own state.
   *  Default false. */
  scripting?: boolean;
  /** Les scripts du compte tournent sur les fenêtres même sans l'éditeur (`scripting` à false) : c'est ce qui permet
   *  d'afficher les indicateurs de la communauté (`CandlestickChartProps.communityIndicators`, copies en lecture
   *  seule) à un compte qui n'a pas l'éditeur. Pas de bouton « </> » ni d'éditeur pour autant. Défaut false. */
  runScriptsWithoutEditor?: boolean;
  /** Bascule « Public / Privé » d'un script dans la barre de l'éditeur (`ScriptDef.visibility`). `privateAllowed` à
   *  false : la bascule reste visible, verrouillée sur « Public », et un clic explique pourquoi avec, si fourni, un
   *  lien vers les offres (`upgradeHref`) ou une action (`onUpgrade`). `defaultVisibility` : statut donné aux
   *  nouveaux scripts (« public » par défaut ; « private » ignoré sans `privateAllowed`). Absent : pas de bascule. */
  scriptVisibility?: ScriptVisibilityOptions;
  defaultScripts?: ScriptDef[];
  /** Relance de la visite guidée par l'application (un lien « Relancer la visite guidée ») : chaque nouvelle valeur
   *  l'ouvre, même déjà vue. */
  tourRequest?: number;
  /** Message de l'application posé sur la zone des graphiques (ex. « Historique disponible jusqu'au… »), centré sur
   *  elle et non sur toute la largeur (liste, assistant, rail). Le contenu garde son propre style. */
  notice?: ReactNode;
  /** Demande d'ouverture venue de l'application (par exemple le clic sur la notification « Réponse de l'assistant
   *  prête ») : chaque nouveau `seq` ouvre l'assistant (`assistant`) et, si `scriptId` existe, l'éditeur de script sur
   *  cet onglet. Un script pas encore chargé est ouvert dès qu'il arrive. */
  focusRequest?: { seq: number; assistant?: boolean; scriptId?: string | null };
  onScriptsChange?: (scripts: ScriptDef[]) => void;
  onScriptAlert?: (event: ScriptAlertEvent) => void;
  className?: string;
  /** Mémoire des sélecteurs de couleur (couleurs récentes, jeux de couleurs, jeu appliqué), partagée par tous les
   *  graphiques de l'espace de travail — elle prime sur celle que chaque graphique recevrait. Voir
   *  `CandlestickChart.colorPreferences`. */
  colorPreferences?: Partial<ColorPreferences> | null;
  /** Appelé à chaque changement de cette mémoire, avec l'ensemble à jour (à enregistrer sur le compte). */
  onColorPreferencesChange?: (preferences: ColorPreferences) => void;
  /** Langue de l'interface de l'espace de travail (rails, panneaux, fenêtres, visite guidée) : français (défaut),
   *  anglais, espagnol. Absente : celle du graphique modèle (`children` : son `indicatorLanguage` ou sa `locale`).
   *  Posée avant le rendu des rails, qui précèdent les graphiques dans l'arbre. */
  indicatorLanguage?: IndicatorLanguage;
  /** Bougies futures de tous les symboles, partagées par les fenêtres (voir `CandlestickChart.projectedCandles`) :
   *  chaque fenêtre montre celles de son symbole, dans son unité de temps, et deux fenêtres du même symbole montrent
   *  les mêmes. Contrôlé quand cette prop est donnée ; sinon l'espace de travail les garde (voir
   *  `defaultProjectedCandles`). Celles du graphique modèle (`children`) servent si l'espace de travail n'en reçoit pas. */
  projectedCandles?: ProjectedCandlesBySymbol;
  defaultProjectedCandles?: ProjectedCandlesBySymbol;
  /** Appelé à chaque ajout, retrait ou effacement dans une fenêtre, avec l'objet complet et le symbole concerné. */
  onProjectedCandlesChange?: (next: ProjectedCandlesBySymbol, symbol: string) => void;
  /** Réglages de l'outil « Bougies futures », communs aux fenêtres (voir `CandlestickChart.futureCandlesSettings`). */
  futureCandlesSettings?: Partial<FutureCandlesSettings>;
  defaultFutureCandlesSettings?: Partial<FutureCandlesSettings>;
  onFutureCandlesSettingsChange?: (settings: FutureCandlesSettings) => void;
  /** Outil « Bougies futures » dans chaque fenêtre (voir `CandlestickChart.futureCandlesTool`). Absent : celui de chaque
   *  graphique (défaut vrai) ; `false` le retire partout, bougies enregistrées comprises (masquées, pas effacées). */
  futureCandlesTool?: boolean;
  /** « Dessiner à main levée » dans chaque fenêtre (voir `CandlestickChart.sketchDrawing`). Absent : celui de chaque
   *  graphique (défaut vrai) ; `false` le coupe partout. */
  sketchDrawing?: boolean;
}

/** A split-screen grid of `CandlestickChart`s (1 to 8 panels, side by side, stacked or a mix of
 *  both — see `gridLayout`) whose crosshairs can be synced
 *  across whichever ones the user links together — hovering a candle on any panel in a group
 *  draws the same crosshair (vertical line, date badge, OHLC readout, plus the horizontal price
 *  line/badge) on every other panel in that group, each axis translated to that panel's own
 *  scale (nearest candle by date on X, the same price re-projected through that panel's own
 *  price scale on Y) rather than a raw shared index/pixel, so panels showing different symbols,
 *  zoom levels, or ranges still line up correctly. Le groupe partage aussi sa fenêtre visible :
 *  déplacer ou zoomer un panneau (glisser, molette, axe des dates, remise à zéro…) cale à chaque
 *  image les autres panneaux du groupe sur la même plage de dates, chacun sur ses propres bougies,
 *  et leur axe des prix s'ajuste aux bougies affichées (voir `usePanelVisibleRangeSync` et
 *  `CandlestickChart.syncedVisibleRange`). Grouping itself happens through the
 *  chain-link button each panel's own header gets (`CandlestickChart.linkable`, wired here) —
 *  opens one shared "Graphiques liés" modal (see `LinkGroupsModal`) regardless of which panel's
 *  button was clicked, since the groups themselves are workspace-wide, not per-panel. */
export function ChartWorkspace(props: ChartWorkspaceProps) {
  // Langue de l'interface, posée avant le rendu des rails (voir `indicatorLanguage`) : la prop, sinon celle du
  // graphique modèle.
  const template = (Array.isArray(props.children) ? props.children[0] : props.children) as ReactElement<CandlestickChartProps> | undefined;
  const language = props.indicatorLanguage ?? template?.props?.indicatorLanguage ?? (template?.props?.locale ? indicatorLanguageOf(template.props.locale) : undefined);
  if (language) setIndicatorLanguage(language);
  // Couleurs récentes et jeux de couleurs : les mêmes dans tous les graphiques de l'espace de travail.
  return (
    <ColorPreferencesProvider value={props.colorPreferences} onChange={props.onColorPreferencesChange}>
      <ChartWorkspaceBody {...props} />
    </ColorPreferencesProvider>
  );
}

function ChartWorkspaceBody({
  defaultPanels = 1,
  onPanelsChange,
  gridLayout,
  defaultGridLayout,
  onGridLayoutChange,
  children,
  panelHeight,
  defaultLinkGroups,
  onLinkGroupsChange,
  layout = "auto",
  fullscreenButton = true,
  loadingLabel,
  onToolBridge,
  railActions,
  railCaptureActions,
  statusBar,
  topBar,
  appPanels,
  mobileNavActions,
  railBottomActions,
  onExit,
  exitLabel,
  watchlists,
  defaultActiveWatchlistId,
  onActiveWatchlistChange,
  defaultVisibleColumnIds,
  onVisibleColumnsChange,
  watchlistSymbolSearchResults,
  onWatchlistSymbolSearchChange,
  onAddWatchlistSymbol,
  onWatchlistRowClick,
  onPanelSymbolChange,
  onCreateWatchlist,
  onCreateWatchlistSection,
  onRemoveWatchlistSymbol,
  onRenameWatchlistRow,
  onRemoveWatchlistSection,
  onMoveWatchlistRow,
  onReorderWatchlistSections,
  watchlistEarnings,
  watchlistDividends,
  watchlistNews,
  symbolProfiles,
  alerts,
  defaultSidePanelOpen,
  onSidePanelOpenChange,
  defaultSidePanelTab,
  onSidePanelTabChange,
  scripting = false,
  runScriptsWithoutEditor = false,
  scriptVisibility,
  ai,
  onAskScriptDocs,
  askScriptDocsNotice,
  brokers,
  brokerPnlToday,
  defaultScripts,
  focusRequest,
  tourRequest,
  notice,
  onScriptsChange,
  onScriptAlert,
  className,
  projectedCandles,
  defaultProjectedCandles,
  onProjectedCandlesChange,
  futureCandlesSettings,
  defaultFutureCandlesSettings,
  onFutureCandlesSettingsChange,
  futureCandlesTool,
  sketchDrawing,
}: ChartWorkspaceProps) {
  // Bougies futures et réglages de leur outil : un seul état pour toutes les fenêtres (chacune lit son symbole), tenu
  // ici quand l'hôte ne le contrôle pas — sinon chaque fenêtre aurait le sien, et deux fenêtres du même symbole
  // montreraient des projections différentes.
  const futureTemplate = (Array.isArray(children) ? children[0] : children) as ReactElement<CandlestickChartProps> | undefined;
  const [ownProjectedCandles, setOwnProjectedCandles] = useState<ProjectedCandlesBySymbol>(
    () => defaultProjectedCandles ?? futureTemplate?.props.defaultProjectedCandles ?? {},
  );
  const sharedProjectedCandles = projectedCandles ?? futureTemplate?.props.projectedCandles ?? ownProjectedCandles;
  const [ownFutureSettings, setOwnFutureSettings] = useState<FutureCandlesSettings>(() =>
    normalizeFutureCandlesSettings(defaultFutureCandlesSettings ?? futureTemplate?.props.defaultFutureCandlesSettings),
  );
  const sharedFutureSettings = futureCandlesSettings ?? futureTemplate?.props.futureCandlesSettings ?? ownFutureSettings;
  // The layout is the one piece of state here; the panel count is read off it rather than kept
  // beside it, so the two can never disagree. Uncontrolled by default (seeded once from
  // `defaultGridLayout`, else `defaultPanels`' own default layout), controlled while `gridLayout`
  // is set — the own state still follows every pick, so dropping `gridLayout` later carries on
  // from the last layout shown rather than jumping back to the seed.
  const [ownGridLayoutId, setOwnGridLayoutId] = useState<ChartWorkspaceGridLayoutId>(() => resolveGridLayout(defaultGridLayout, defaultPanels).id);
  const currentGridLayout = resolveGridLayout(gridLayout ?? ownGridLayoutId, defaultPanels);
  const panels = currentGridLayout.panels;
  // Barre de trading (positions du courtier) au-dessus du pied de page, ouverte / fermée par son bouton.
  // Onglets du téléphone : renommage par double toucher.
  const [mobileTabEdit, setMobileTabEdit] = useState<{ id: string; value: string } | null>(null);
  const mobileLastTap = useRef<{ id: string; at: number } | null>(null);
  const [mobileTabClosing, setMobileTabClosing] = useState<{ id: string; anchor: HTMLElement; trigger: HTMLElement } | null>(null);
  const [tradingOpen, setTradingOpen] = useState(() => !!statusBar?.tradingPanel?.defaultOpen);
  const { groups, linkPanels, unlinkGroup } = useLinkGroups({ defaultLinkGroups, onLinkGroupsChange });
  // `groups` clamped to the current panel count, without touching the underlying committed state
  // — same "recompute from source rather than mutate" pattern `effectiveFocusedPanelIndex` below
  // already uses: a group involving a panel index the workspace no longer has recovers
  // automatically if it grows back to include that index again, instead of permanently losing
  // that membership the moment it briefly shrinks (reducing the panel count is always reachable
  // via the rail's own layout menu, no gate on it). Each group's own *membership* is
  // filtered here, not the groups array itself sliced down — a group's position in this array
  // still matches unlinkGroup's own index into the *real* array below, so LinkGroupsModal can
  // still dissolve the right one; it just skips rendering any group left with fewer than 2 real
  // members instead of dropping it from the array outright. Left unclamped before this fix, a
  // panel still grouped with one that's now gone could keep reading that removed panel's own
  // last-known (now permanently frozen — it can never update again) hover position forever, via
  // syncedDateForPanel/syncedPriceForPanel below.
  const effectiveGroups = groups.map((g) => g.filter((idx) => idx < panels));
  // Synchro par type du menu de division : un type actif lie toutes les fenêtres pour lui seul.
  const [syncFlags, setSyncFlags] = useState<WorkspaceSyncFlags>({ symbol: false, interval: false, crosshair: false, time: false, priceScale: false });
  const [appearance, setAppearance] = useState<"standard" | "clean">("standard");
  const [sharedScale, setSharedScale] = useState<PriceScaleMode | undefined>(undefined);
  const [indicatorsRev, setIndicatorsRev] = useState(0);
  const allPanelsGroup = [Array.from({ length: panels }, (_, i) => i)];
  const crosshairGroups = syncFlags.crosshair && panels > 1 ? allPanelsGroup : effectiveGroups;
  const timeGroups = syncFlags.time && panels > 1 ? allPanelsGroup : effectiveGroups;
  const groupIndexIn = (gs: number[][]) => (panelIndex: number): number | null => {
    const i = gs.findIndex((g) => g.length >= 2 && g.includes(panelIndex));
    return i === -1 ? null : i;
  };
  function effectiveGroupIndexOfPanel(panelIndex: number): number | null {
    const i = effectiveGroups.findIndex((g) => g.length >= 2 && g.includes(panelIndex));
    return i === -1 ? null : i;
  }
  // Kept beside the groups it reads rather than with the rest of the per-panel state below,
  // because "which panels see each other's crosshair" *is* the grouping — see the hook's own doc.
  const { reportHoverDate, reportHoverPrice, syncedDateForPanel, syncedPriceForPanel } = usePanelCrosshairSync({
    groups: crosshairGroups,
    groupIndexOfPanel: groupIndexIn(crosshairGroups),
  });
  // Mêmes groupes, pour la fenêtre visible : déplacer ou zoomer un panneau lié cale les autres
  // panneaux de son groupe sur la même plage de dates — voir le doc du hook.
  const { reportVisibleRange, syncedRangeForPanel } = usePanelVisibleRangeSync({
    groups: timeGroups,
    groupIndexOfPanel: groupIndexIn(timeGroups),
  });
  const sidePanelState = useSidePanel({ defaultSidePanelOpen, onSidePanelOpenChange });
  const symbolProfileSplit = useSymbolProfileSplit();
  // Whole-workspace fullscreen (the rail's own "Plein écran de l'espace de travail" button below,
  // item 3) — a plain, uncontrolled `useFullscreen()` like a standalone CandlestickChart's own,
  // just applied to the outer `.lq-chart-workspace` row instead of one panel. Distinct from
  // focusedPanelIndex right below: this one covers the whole viewport (grid + side panel + rail);
  // that one only takes over the grid's own area, and only one panel at a time.
  const { isFullscreen: workspaceFullscreen, toggle: toggleWorkspaceFullscreen } = useFullscreen();
  // Which panel (if any) is "focused" — occupying the whole grid's area, other panels still
  // mounted underneath but visually covered (see the cloneElement below and
  // .lq-chart-workspace__panel--focused in ChartWorkspace.css). A single index rather than one
  // piece of state per panel: every panel's own CandlestickChart.isFullscreen reads off this same
  // value, so focusing a new panel automatically defocuses whichever one had it before, for free.
  // Clamped against the current `panels` count at read time (just below) rather than reset via an
  // effect — simpler, and a panel count change can never leave it referencing a since-removed panel.
  const [focusedPanelIndex, setFocusedPanelIndex] = useState<number | null>(null);
  // Colonne pleine hauteur où l'assistant ancré est rendu (voir plus bas).
  const [aiSlot, setAiSlot] = useState<HTMLDivElement | null>(null);
  // Panneau de droite et assistant ancré : ouverture et fermeture animées, les graphiques se resserrent ou
  // s'agrandissent du même mouvement (voir useDockedPanelMotion).
  const dockRowRef = useRef<HTMLDivElement>(null);
  useDockedPanelMotion(dockRowRef, aiSlot);
  // One shared script list (and one shared editor) for the whole workspace — see
  // ChartWorkspaceProps.scripting's own doc for why this lives here rather than inside any one
  // panel. Uncontrolled at this level (nothing above ChartWorkspace itself needs to drive it).
  const workspaceScripting = useScriptingState({ defaultScripts, onScriptsChange });
  useEffect(() => {
    const id = pendingFocusScriptRef.current;
    if (!id || !workspaceScripting.scripts.some((s) => s.id === id)) return;
    pendingFocusScriptRef.current = null;
    workspaceScripting.openScript(id);
  });
  // Les listes du panneau de droite, proposées aussi dans la recherche de symbole de chaque fenêtre
  // (bouton du symbole affiché) : chaque liste avec tous ses symboles, sections comprises.
  // Recalculées seulement quand le contenu des listes change (noms, symboles, logos) : un hôte reconstruit
  // souvent `watchlists` à chaque cours reçu, et un tableau neuf redessinerait les fenêtres du graphique.
  const symbolListsSignature = JSON.stringify(
    watchlists?.map((list) => [
      list.id,
      list.name,
      [...list.rows, ...(list.sections ?? []).flatMap((section) => section.rows)].map((row) => [
        row.id,
        row.ticker,
        row.assetType ?? "",
        row.logoUrl ?? "",
        row.label || row.name || "",
        row.onSettings ? (row.settingsLabel ?? uiText("Réglages", "Settings", "Ajustes")) : "",
      ]),
    ]) ?? null,
  );
  // Les actions des lignes (composition d'un symbole personnalisé…) : des fonctions, hors de la signature ; relues au clic.
  const rowSettingsRef = useRef(new Map<string, () => void>());
  rowSettingsRef.current = new Map(
    (watchlists ?? []).flatMap((list) =>
      [...list.rows, ...(list.sections ?? []).flatMap((section) => section.rows)].flatMap((row) => (row.onSettings ? [[row.id, row.onSettings] as const] : [])),
    ),
  );
  const workspaceSymbolLists: SymbolSearchList[] | undefined = useMemo(
    () =>
      (JSON.parse(symbolListsSignature) as [string, string, [string, string, string, string, string, string][]][] | null)?.map(([id, name, rows]) => ({
        id,
        name,
        // « CAC 40 - ^FCHI » : le nom (celui choisi par l'utilisateur, sinon le nom complet), le type à droite.
        symbols: rows.map(([rowId, ticker, assetType, logoUrl, rowName, settingsLabel]) => ({
          id: rowId,
          ticker,
          name: rowName,
          category: "stocks" as const,
          source: assetType,
          ...(logoUrl ? { logoUrl } : {}),
          ...(settingsLabel ? { onInfo: () => rowSettingsRef.current.get(rowId)?.(), infoLabel: settingsLabel } : {}),
        })),
      })),
    [symbolListsSignature],
  );
  // Une seule fenêtre : aucun choix à faire, chaque script lui revient dès sa création. Sans cible, un
  // script n'est envoyé à aucune fenêtre — il ne tourne pas et n'apparaît pas dans « Mes scripts » de
  // la liste des indicateurs tant que personne n'a cliqué « Exécuter » (exigence : « quand je crée un
  // nouvel indicateur, il ne s'ajoute pas dans la liste des indicateurs »). Les scripts déjà gardés
  // sans cible (créés avant ce changement) sont rattachés de la même façon, une fois.
  const newScriptVisibility = scriptVisibility?.defaultVisibility === "private" && scriptVisibility.privateAllowed ? "private" : undefined;
  const addWorkspaceScript = (name?: string, code?: string) =>
    workspaceScripting.addScript(name, code, {
      ...(panels === 1 ? { targetPanelIndex: 0 } : {}),
      ...(newScriptVisibility ? { visibility: newScriptVisibility } : {}),
    });
  const editorScripts = useMemo(() => workspaceScripting.scripts.filter((s) => !s.community), [workspaceScripting.scripts]);
  const untargetedScripts = panels === 1 && workspaceScripting.scripts.some((s) => s.targetPanelIndex === undefined);
  useEffect(() => {
    if (!untargetedScripts) return;
    workspaceScripting.commitScripts(workspaceScripting.scripts.map((s) => (s.targetPanelIndex === undefined ? { ...s, targetPanelIndex: 0 } : s)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [untargetedScripts]);
  // Item 20: hold anywhere on the grid for LOCK_HOLD_MS to toggle the lock, in either direction.

  // The script editor torn off into a real browser window. Null means it is docked in the page.
  const [scriptEditorWindow, setScriptEditorWindow] = useState<Window | null>(null);

  /** Opened inside the click, never from an effect: a `window.open` that runs after the gesture
   *  has ended is treated as an unsolicited popup and blocked. When it is blocked anyway, nothing
   *  changes here and the editor stays docked, leaving the browser's own blocked-popup indicator
   *  as the explanation rather than a button that appears to do nothing. */
  function detachScriptEditor() {
    const child = window.open("", "", "width=1200,height=820");
    if (child === null) return;
    workspaceScripting.setEditorOpen(true);
    setScriptEditorWindow(child);
  }
  const lockHold = useWorkspaceLockHold();
  const [helpOpen, setHelpOpen] = useState(false);
  // Onglet de l'aide : « Fonctionnalités » depuis le bouton « ? », « Raccourcis » depuis le menu du clic droit
  // d'un graphique (« Voir les raccourcis… ») ou l'action de barre d'outils du même nom.
  const [helpTab, setHelpTab] = useState<WorkspaceHelpTab>("features");
  const openShortcutsHelp = useCallback(() => {
    setHelpTab("shortcuts");
    setHelpOpen(true);
  }, []);
  // « ? » du dessin à main levée d'un graphique de la grille : l'aide de l'espace de travail, onglet « Dessin à main levée ».
  const openSketchHelp = useCallback(() => {
    setHelpTab("sketch");
    setHelpOpen(true);
  }, []);
  /** The guided tour, open on a first visit and never again on its own.
   *
   *  "Never again" is the whole contract: a tour that came back would be a tour nobody could get
   *  rid of, and the one thing worse than not knowing where a feature is, is being told again
   *  every morning. The flag is written the moment the tour opens rather than when it closes —
   *  someone who shuts the tab mid-tour has still seen it, and should not meet it again.
   *
   *  Per browser, like every other viewer preference here. A storage that refuses (private mode,
   *  blocked site data) means the tour shows again next time, which is the harmless direction to
   *  fail in. */
  const [tourOpen, setTourOpen] = useState(() => {
    try {
      return window.localStorage.getItem(WORKSPACE_TOUR_SEEN_KEY) === null;
    } catch {
      return false;
    }
  });
  // Étapes de la visite dans la langue de l'interface, recalculées seulement quand elle change (la visite repart de
  // zéro à chaque nouvelle liste).
  const tourLanguage = getIndicatorLanguage();
  const tourSteps = useMemo(() => workspaceTourSteps(tourLanguage), [tourLanguage]);
  // Relance demandée par l'application : chaque nouvelle valeur rouvre la visite.
  const handledTourRequestRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (tourRequest === undefined || tourRequest === handledTourRequestRef.current) return;
    handledTourRequestRef.current = tourRequest;
    setTourOpen(true);
  }, [tourRequest]);
  useEffect(() => {
    if (!tourOpen) return;
    try {
      window.localStorage.setItem(WORKSPACE_TOUR_SEEN_KEY, "1");
    } catch {
      // A browser refusing storage is not a reason to withhold the tour — it only means it will be
      // offered again next time.
    }
  }, [tourOpen]);
  // Held here rather than inside a panel for the same reason `focusedPanelIndex` is: the button
  // that opens it lives on the workspace's own rail, so the workspace is what knows whether it is
  // open — and one shared value means two panels can never both show an assistant.
  const [assistantOpen, setAssistantOpen] = useState(false);
  /** Question posée sur une zone d'une fenêtre qui n'a pas l'assistant, en attente de celle qui l'a. */
  const [rangePrompt, setRangePrompt] = useState<{ id: number; text: string; display?: string } | null>(null);
  // focusRequest : l'assistant tout de suite, le script dès qu'il est dans la liste.
  const handledFocusSeqRef = useRef<number | null>(null);
  const pendingFocusScriptRef = useRef<string | null>(null);
  useEffect(() => {
    if (!focusRequest || focusRequest.seq === handledFocusSeqRef.current) return;
    handledFocusSeqRef.current = focusRequest.seq;
    if (focusRequest.assistant && ai) setAssistantOpen(true);
    pendingFocusScriptRef.current = focusRequest.scriptId ?? null;
    const id = pendingFocusScriptRef.current;
    if (id && workspaceScripting.scripts.some((s) => s.id === id)) {
      pendingFocusScriptRef.current = null;
      workspaceScripting.openScript(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.seq]);

  // One connection for the whole workspace, not one per panel: a broker is connected to an account,
  // and an account is not a chart. The hook owns the session, the accounts, the modes, the ceilings
  // and the journal; the credentials never land here at all — they go from the form straight to the
  // host's own adapter (see `BrokerAdapter`).
  const broker = useBrokerState({ adapters: brokers ?? EMPTY_BROKER_ADAPTERS, pnlToday: brokerPnlToday });
  const [brokerModalOpen, setBrokerModalOpen] = useState(false);
  const [brokerHelpOpen, setBrokerHelpOpen] = useState(false);
  // Reuses CandlestickChart's own generic wrapper-measuring hook (see its own doc — margin/options
  // both optional, and nothing about it assumes a canvas/candles) purely for `dims.width`, to
  // decide the same "too narrow to fit" question ToolsRail/MOBILE_LAYOUT_BREAKPOINT already answer
  // for a single chart's own drawing-tools rail, just at the whole-workspace level instead: below
  // this width, the side rail (watchlist/alerts/scripting/split-screen/fullscreen icons) is
  // replaced by a second, scrollable topbar — see isMobileWorkspace's own usages below.
  const [workspaceRef] = useChartDimensions();
  // The tour looks its targets up inside this workspace only (see WorkspaceTour's `scope`).
  const tourScope = useCallback(() => workspaceRef.current, [workspaceRef]);
  // The window's width, not the workspace's own box — the touch layout is a property of the
  // screen in hand (see MOBILE_LAYOUT_BREAKPOINT's own doc). The wrapper is still measured for its
  // ref alone; nothing here reads its size any more.
  const viewportWidth = useViewportWidth();
  const isMobileWorkspace =
    layout === "auto" ? viewportWidth > 0 && viewportWidth < MOBILE_LAYOUT_BREAKPOINT : layout === "mobile";
  const hasWatchlists = !!watchlists && watchlists.length > 0;
  const hasAlerts = alerts !== undefined;
  // Un panneau de droite à montrer : listes, alertes ou un panneau de l'application.
  const hasSidePanel = hasWatchlists || hasAlerts || (appPanels?.length ?? 0) > 0;
  // Passage en mise en page mobile (fenêtre rétrécie) : le panneau de droite (listes, alertes) se ferme, il couvrirait
  // le graphique ; revenu sur grand écran, il se rouvre s'il a été fermé ainsi. Ni l'un ni l'autre n'est enregistré
  // comme un choix de l'utilisateur.
  const wasMobileRef = useRef(isMobileWorkspace);
  const autoClosedRef = useRef(false);
  useEffect(() => {
    if (isMobileWorkspace === wasMobileRef.current) return;
    wasMobileRef.current = isMobileWorkspace;
    if (isMobileWorkspace && sidePanelState.open) {
      autoClosedRef.current = true;
      sidePanelState.setOpenTransient(false);
    } else if (!isMobileWorkspace && autoClosedRef.current) {
      autoClosedRef.current = false;
      sidePanelState.setOpenTransient(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobileWorkspace]);
  const {
    activeTab,
    activeWatchlistId,
    selectWatchlist,
    selectWatchlistTab,
    toggleTab,
    addSymbolRequestId,
    requestAddSymbol,
    mobileProfileTicker,
    setMobileProfileTicker,
    profileDrag,
    visibleColumnIds,
    changeVisibleColumns,
  } = useWorkspaceSidePanelState({
    watchlists,
    hasWatchlists,
    hasAlerts,
    defaultSidePanelTab,
    defaultActiveWatchlistId,
    defaultVisibleColumnIds,
    isMobileWorkspace,
    viewportWidth,
    mobileBreakpoint: MOBILE_LAYOUT_BREAKPOINT,
    panel: sidePanelState,
    onSidePanelTabChange,
    onActiveWatchlistChange,
    onVisibleColumnsChange,
  });
  // Changement d'onglet du panneau de droite (listes, alertes, discussion, symboles…) : le nouveau contenu arrive en
  // fondu en glissant légèrement, vers le haut pour un onglet placé plus bas dans la barre, vers le bas sinon. Pas à
  // l'ouverture du panneau (useDockedPanelMotion s'en charge), seulement quand il reste ouvert.
  const tabMotionRef = useRef<{ tab: string | null; open: boolean }>({ tab: null, open: false });
  useLayoutEffect(() => {
    const prev = tabMotionRef.current;
    const open = hasSidePanel && sidePanelState.open;
    tabMotionRef.current = { tab: String(activeTab), open };
    if (!open || !prev.open || prev.tab === null || prev.tab === String(activeTab)) return;
    const content = sidePanelState.panelRef.current?.querySelector<HTMLElement>(":scope > .lq-chart__side-panel-content");
    if (!content || typeof content.animate !== "function" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const order = ["watchlist", "alerts", ...(appPanels ?? []).map((p) => `app:${p.id}`)];
    const down = order.indexOf(String(activeTab)) >= order.indexOf(prev.tab);
    content.getAnimations().forEach((a) => a.cancel());
    content.animate(
      [
        { opacity: 0, transform: `translateY(${down ? 14 : -14}px)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
  }, [activeTab, hasSidePanel, sidePanelState.open, sidePanelState.panelRef, appPanels]);

  const [linkModalOpen, setLinkModalOpen] = useState(false);
  // A single template child (see panelElements below) means every clone starts from the very same
  // `timeframe`/`onTimeframeChange` pair — without this, calling the template's own (shared)
  // `onTimeframeChange` from one panel would update the one piece of state every other panel also
  // reads its `timeframe` from, changing all of them at once instead of just the one the user
  // actually touched. Forked here the same way hover/price already are: once a panel's picker is
  // used, that panel's own entry takes over for good, independent of whatever the template's own
  // `timeframe` prop does afterward; a panel never individually touched still tracks the template's
  // value, same as plain controlled behavior outside a workspace. The clone below still also calls
  // the template's own `onTimeframeChange` (if it passed one) after updating this — forking which
  // panel owns which timeframe is an internal *layout* concern, not a reason to also cut a caller
  // off from ever finding out a timeframe changed (the `defaultPanels={1}` case especially: a
  // caller that wants to resample its own `data` per timeframe has nowhere else to learn the
  // selection from, since there's no per-panel timeframe getting reported back out otherwise).
  const [timeframeByPanel, setTimeframeByPanel] = useState<Record<number, string | undefined>>({});
  // Which panel(s) the "Graphiques liés" modal's own checkboxes currently have checked — mirrored
  // out from LinkGroupsModal (which has no reach into the grid behind it) purely to drive each
  // matching panel's highlight className below. Cleared whenever the modal closes, same as the
  // modal's own staged selection is (see LinkGroupsModal's own reset-on-open effect). Also reused
  // by SymbolTargetModal below for the exact same purpose — the two are never open at once, so
  // sharing one piece of highlight state is simpler than keeping a second copy in sync.
  const [selectedPanels, setSelectedPanels] = useState<number[]>([]);
  function closeLinkModal() {
    setLinkModalOpen(false);
    setSelectedPanels([]);
  }

  // The panel whose symbol name was clicked, waiting for a symbol from the list: the next row
  // clicked goes there (no "which window" question), and every other panel fades meanwhile so it
  // reads at a glance which chart the pick is for. Only ever set with two panels or more — with one,
  // the name simply opens the list and a row already goes to that panel.
  const [symbolTargetPanel, setSymbolTargetPanel] = useState<number | null>(null);
  // The wait only holds while the list it is waiting on is on screen: closing the panel, switching it
  // to the alerts tab, or dropping that panel from the layout ends it. Derived here, so a render never
  // shows a stale wait; the effect below then forgets it, so reopening the list later does not
  // bring back a fade nobody asked for again.
  const activeSymbolTarget =
    symbolTargetPanel !== null && symbolTargetPanel < panels && hasWatchlists && sidePanelState.open && activeTab === "watchlist"
      ? symbolTargetPanel
      : null;
  useEffect(() => {
    if (symbolTargetPanel !== null && activeSymbolTarget === null) setSymbolTargetPanel(null);
  }, [symbolTargetPanel, activeSymbolTarget]);
  // Échap ends the wait too — the list stays open, only the fade and the routing go.
  useEffect(() => {
    if (activeSymbolTarget === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSymbolTargetPanel(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeSymbolTarget]);
  const clearSymbolTarget = useCallback(() => setSymbolTargetPanel(null), []);

  // La fenêtre active : la dernière sur laquelle on a cliqué. Un léger liseré l'entoure (dès deux fenêtres), et la
  // fenêtre « Ouvrir dans » la propose directement (« Fenêtre active (…) »).
  const [activePanel, setActivePanel] = useState(0);
  const effectiveActivePanel = activePanel < panels ? activePanel : 0;
  function panelIndexOfEvent(e: React.PointerEvent<HTMLDivElement>): number | null {
    let node = e.target as Element | null;
    while (node && node.parentElement !== e.currentTarget) node = node.parentElement;
    if (!node || !node.classList.contains("lq-chart")) return null;
    const index = Array.prototype.indexOf.call(e.currentTarget.children, node);
    return index >= 0 ? index : null;
  }

  /** Pressing anywhere in *another* panel ends the wait: that click is about working on that chart
   *  (zooming, drawing), and leaving the fade on over it would get in the way. Its symbol name is the
   *  exception, and needs nothing here: the click that follows makes it the new target. Presses in the
   *  waiting panel itself, in the list, or in anything portalled out of a panel (a menu, a modal —
   *  React still bubbles those through here, but their DOM target is not under the grid) change
   *  nothing. */
  function endSymbolTargetFromGrid(e: React.PointerEvent<HTMLDivElement>) {
    if (activeSymbolTarget === null) return;
    let node = e.target as Element | null;
    while (node && node.parentElement !== e.currentTarget) node = node.parentElement;
    if (!node || !node.classList.contains("lq-chart")) return;
    if (Array.prototype.indexOf.call(e.currentTarget.children, node) !== activeSymbolTarget) setSymbolTargetPanel(null);
  }

  // Éléments de chaque fenêtre (voir plus bas : un enfant unique est un modèle répété dans chaque fenêtre).
  const rawChildren = Children.toArray(children) as ReactElement<CandlestickChartProps>[];
  const panelElements = rawChildren.length === 1 ? Array.from({ length: panels }, () => rawChildren[0]) : rawChildren.slice(0, panels);
  const { resolvedSymbol, setPanelSymbol, pendingRow: pendingSymbolRow, handleRowClick: handleWatchlistRowClick, confirmTarget: confirmSymbolTarget, closeTargetModal: closeSymbolTargetModal } =
    useWorkspaceSymbolRouting({
      panels,
      isMobileWorkspace,
      showMobileProfile: setMobileProfileTicker,
      clearPanelHighlights: () => setSelectedPanels([]),
      onWatchlistRowClick,
      targetPanel: activeSymbolTarget,
      onTargetApplied: clearSymbolTarget,
      onPanelSymbolChange,
      // Symbole donné par l'application à chaque fenêtre : un changement de sa part (autre onglet) l'emporte.
      childSymbols: panelElements.map((child) => child?.props.symbol),
    });

  function handleGridLayoutChange(next: ChartWorkspaceGridLayout) {
    if (next.id === currentGridLayout.id) return;
    setOwnGridLayoutId(next.id);
    onGridLayoutChange?.(next.id);
    if (next.panels !== panels) onPanelsChange?.(next.panels);
  }

  // A single child is a *template*, repeated to fill every panel — each still becomes its own
  // independent component instance below (cloneElement gives each a distinct `key`, and React
  // mounts a fresh instance per distinct key regardless of them all starting from the same
  // element), it's only the initial props that are shared. Multiple children keep the older
  // "one config per panel" behavior unchanged.
  // Ticker → nom complet, d'après les listes de surveillance (`row.name`).
  const watchlistNames = useMemo(() => {
    const names = new Map<string, string>();
    for (const list of watchlists ?? []) {
      for (const row of [...list.rows, ...(list.sections ?? []).flatMap((section) => section.rows)]) if (row.name && !names.has(row.ticker)) names.set(row.ticker, row.name);
    }
    return names;
  }, [watchlists]);
  // Unité de temps changée par l'application elle-même, pas l'écho d'un choix fait dans le sélecteur d'une fenêtre (repli
  // vers une unité plus fine quand celle choisie n'a pas d'historique, par exemple) : les fenêtres qui affichent cet
  // élément reprennent la valeur de l'application au lieu de garder celle choisie auparavant dans leur sélecteur
  // (`timeframeByPanel`). Un écho (la valeur que vient d'annoncer une fenêtre) ne libère rien : les autres fenêtres
  // gardent leur propre unité, comme avant.
  const lastReportedTimeframeRef = useRef<string | undefined>(undefined);
  const childTimeframesRef = useRef<Map<number, string | undefined>>(new Map());
  useEffect(() => {
    const seen = childTimeframesRef.current;
    const released: number[] = [];
    panelElements.forEach((child, i) => {
      const tf = (child?.props as { timeframe?: string } | undefined)?.timeframe;
      if (seen.has(i) && seen.get(i) !== tf && tf !== undefined && tf !== lastReportedTimeframeRef.current) released.push(i);
      seen.set(i, tf);
    });
    if (released.length === 0) return;
    setTimeframeByPanel((prev) => {
      if (!released.some((i) => i in prev)) return prev;
      const next = { ...prev };
      for (const i of released) delete next[i];
      return next;
    });
  }, [panelElements]);
  // Indicateurs de chaque fenêtre : les derniers qu'elle a annoncés (`onIndicatorsChange`), sinon ses `defaultIndicators`.
  // Une fenêtre qui s'ouvre sans indicateurs fournis par l'hôte part de ceux de la fenêtre active (sans les séries
  // fournies avec leurs données, `customData` : calculées sur le symbole de l'autre fenêtre, elles n'auraient pas de sens
  // ici). Retenus aussi pour la fenêtre elle-même : remontée (changement de symbole), elle retrouve les siens.
  const panelIndicatorsRef = useRef<Record<number, Indicator[]>>({});
  const seededIndicatorsRef = useRef<Record<number, Indicator[]>>({});
  const indicatorsOfPanel = (i: number): Indicator[] => panelIndicatorsRef.current[i] ?? panelElements[i]?.props.defaultIndicators ?? [];
  const startingIndicators = (i: number): Indicator[] => {
    const own = panelIndicatorsRef.current[i];
    if (own) return own;
    const seeded = seededIndicatorsRef.current[i];
    if (seeded) return seeded;
    const source = effectiveActivePanel !== i ? effectiveActivePanel : 0;
    const next = source === i ? [] : indicatorsOfPanel(source).filter((ind) => !ind.customData);
    seededIndicatorsRef.current[i] = next;
    return next;
  };
  // Fenêtres fermées (moins de fenêtres) : rouvertes plus tard, elles repartiront de la fenêtre active.
  useEffect(() => {
    for (const store of [panelIndicatorsRef.current, seededIndicatorsRef.current])
      for (const key of Object.keys(store)) if (Number(key) >= panels) delete store[Number(key)];
  }, [panels]);
  // Nom de chaque fenêtre dans les fenêtres « Graphiques liés » et « Ouvrir dans » : le nom du symbole (« CAC 40 »),
  // donné par la fenêtre (`symbolName`, s'il est celui de son symbole) ou les listes de surveillance, sinon le ticker.
  const panelLabels = panelElements.map((child, i) => {
    const s = resolvedSymbol(i, child);
    if (!s) return s;
    return (child.props.symbol === s ? child.props.symbolName : undefined) ?? watchlistNames.get(s) ?? s;
  });
  const effectiveFocusedPanelIndex = focusedPanelIndex !== null && focusedPanelIndex < panels ? focusedPanelIndex : null;
  // Outils de l'assistant au niveau de l'espace de travail (comparer_cote_a_cote, creer_un_indice_ratio), donnés au
  // graphique au premier plan avec l'assistant et le pont des outils : les gestes du menu « Disposition des fenêtres »
  // et du clic sur le nom d'une fenêtre, appliqués à l'état le plus récent (un outil s'exécute hors de tout rendu).
  // Le contexte de l'assistant de chaque fenêtre (posé par chacune, `onAiContext`), et la fenêtre visée par les outils :
  // l'agrandie, sinon l'active (cadre mis en avant, choisie d'un clic ou par l'outil gerer_les_fenetres).
  const aiPanelContextsRef = useRef(new Map<number, () => import("./candlestick/ai/interfaces/AiChartContext.interface").AiChartContext>());
  const aiTargetRef = useRef<number | null>(null);
  const aiWorkspaceStateRef = useRef({ panels, panelElements, resolvedSymbol, timeframeByPanel, handleGridLayoutChange, setPanelSymbol, workspaceScripting, currentGridLayout, activePanel: effectiveActivePanel, focused: effectiveFocusedPanelIndex, groups: effectiveGroups, linkPanels, unlinkGroup });
  aiWorkspaceStateRef.current = { panels, panelElements, resolvedSymbol, timeframeByPanel, handleGridLayoutChange, setPanelSymbol, workspaceScripting, currentGridLayout, activePanel: effectiveActivePanel, focused: effectiveFocusedPanelIndex, groups: effectiveGroups, linkPanels, unlinkGroup };
  // Un clic de l'utilisateur sur une fenêtre la rend active pour les outils aussi.
  aiTargetRef.current = null;
  const aiWorkspace = useMemo<AiWorkspaceControls>(() => {
    type State = typeof aiWorkspaceStateRef.current;
    const timeframeOf = (s: State, i: number) => (i in s.timeframeByPanel ? s.timeframeByPanel[i] : s.panelElements[i]?.props.timeframe);
    // Les fenêtres suivent l'unité de temps de la fenêtre 1 : celle du modèle quand la fenêtre 1 n'a pas la sienne
    // (les autres reprennent alors celle du modèle, et la suivront), la sienne sinon.
    const alignTimeframes = (s: State, from: number, to: number) => {
      const own = 0 in s.timeframeByPanel;
      const timeframe = timeframeOf(s, 0);
      setTimeframeByPanel((prev) => {
        const next = { ...prev };
        for (let i = from; i < to; i++) {
          if (own) next[i] = timeframe;
          else delete next[i];
        }
        return next;
      });
      return timeframe;
    };
    return {
      maxPanels: 8,
      panels: () => {
        const s = aiWorkspaceStateRef.current;
        return Array.from({ length: s.panels }, (_, i) => ({ index: i, symbol: s.resolvedSymbol(i, s.panelElements[i]), timeframe: timeframeOf(s, i) }));
      },
      showSymbols: (symbols, arrangement) => {
        const s = aiWorkspaceStateRef.current;
        const count = Math.min(8, Math.max(1, symbols.length)) as ChartWorkspacePanelCount;
        const candidates = CHART_WORKSPACE_GRID_LAYOUTS.filter((l) => l.panels === count);
        const picked =
          arrangement === "cote_a_cote" ? candidates.find((l) => l.rows === 1) : arrangement === "empilees" ? candidates.find((l) => l.columns === 1) : undefined;
        const next = picked ?? resolveGridLayout(DEFAULT_GRID_LAYOUT_BY_PANELS[count], count);
        s.handleGridLayoutChange(next);
        symbols.slice(0, count).forEach((symbol, i) => s.setPanelSymbol(i, symbol));
        const timeframe = alignTimeframes(s, 1, count);
        return { layoutLabel: gridLayoutLabel(next), timeframe };
      },
      addPanel: (symbol) => {
        const s = aiWorkspaceStateRef.current;
        if (s.panels >= 8) return null;
        const count = (s.panels + 1) as ChartWorkspacePanelCount;
        s.handleGridLayoutChange(resolveGridLayout(DEFAULT_GRID_LAYOUT_BY_PANELS[count], count));
        s.setPanelSymbol(count - 1, symbol);
        alignTimeframes(s, count - 1, count);
        return count - 1;
      },
      // Toutes les fenêtres d'un coup, pour l'outil capturer_le_graphique (zone « espace_de_travail »).
      capture: async () => {
        const grid = gridRef.current;
        return grid ? captureChartCanvas(grid) : null;
      },
      // Scripts de l'assistant sur la liste commune, lue dans le même appel d'outil : une fenêtre ne connaît un script
      // créé par l'outil qu'au rendu suivant, et l'exécuter par elle ne faisait rien (le script restait hors du graphique).
      scripts: () => aiWorkspaceStateRef.current.workspaceScripting.currentScripts(),
      runScript: (id) => {
        const scripting = aiWorkspaceStateRef.current.workspaceScripting;
        const script = scripting.currentScripts().find((x) => x.id === id);
        if (script) scripting.runScript(id, script.code, script.files);
      },
      updateScript: (id, patch) => {
        const scripting = aiWorkspaceStateRef.current.workspaceScripting;
        scripting.updateScript(id, patch.name !== undefined ? { ...patch, named: true } : patch);
      },
      // Contrôle complet par l'IA : disposition, symbole et unité de temps de chaque fenêtre, fenêtre active, fenêtre
      // agrandie, groupes liés — les gestes du rail, de chaque en-tête et de la fenêtre « Graphiques liés ».
      layouts: () => CHART_WORKSPACE_GRID_LAYOUTS.map((l) => ({ id: l.id, panels: l.panels, label: l.label })),
      layoutId: () => aiWorkspaceStateRef.current.currentGridLayout.id,
      setLayout: (id) => {
        const layout = CHART_WORKSPACE_GRID_LAYOUTS.find((l) => l.id === id);
        if (!layout) return false;
        const s = aiWorkspaceStateRef.current;
        s.handleGridLayoutChange(layout);
        alignTimeframes(s, s.panels, layout.panels);
        return true;
      },
      setPanelSymbol: (i, symbol) => aiWorkspaceStateRef.current.setPanelSymbol(i, symbol),
      setPanelTimeframe: (i, timeframe) => {
        lastReportedTimeframeRef.current = timeframe;
        setTimeframeByPanel((prev) => ({ ...prev, [i]: timeframe }));
        aiWorkspaceStateRef.current.panelElements[i]?.props.onTimeframeChange?.(timeframe);
      },
      target: () => {
        const s = aiWorkspaceStateRef.current;
        const t = s.focused ?? aiTargetRef.current ?? s.activePanel;
        return t < s.panels ? t : 0;
      },
      setTarget: (i) => {
        if (i < 0 || i >= aiWorkspaceStateRef.current.panels) return false;
        aiTargetRef.current = i;
        setActivePanel(i);
        return true;
      },
      contextOf: (i) => aiPanelContextsRef.current.get(i)?.() ?? null,
      focused: () => aiWorkspaceStateRef.current.focused,
      setFocused: (i) => setFocusedPanelIndex(i),
      linkGroups: () => aiWorkspaceStateRef.current.groups.filter((g) => g.length >= 2),
      link: (indices) => aiWorkspaceStateRef.current.linkPanels(indices),
      unlink: (indices) => {
        const s = aiWorkspaceStateRef.current;
        // Du dernier au premier : retirer un groupe décale les suivants.
        for (let g = s.groups.length - 1; g >= 0; g--) if (!indices || s.groups[g].some((i) => indices.includes(i))) s.unlinkGroup(g);
      },
    };
  }, []);
  // Appareil photo du rail : le graphique au premier plan (celui mis en avant, sinon le premier), avec son symbole.
  const gridRef = useRef<HTMLDivElement>(null);
  const [captureToast, setCaptureToast] = useState<string | null>(null);
  useEffect(() => {
    if (captureToast === null) return;
    const t = setTimeout(() => setCaptureToast(null), 2600);
    return () => clearTimeout(t);
  }, [captureToast]);
  async function captureFrontPanel(action: ChartCaptureActionKind) {
    // Plusieurs fenêtres affichées (aucune en plein écran) : toutes, à leur place dans la grille, sur une seule image
    // (la même capture que l'outil de l'assistant pour l'espace de travail). La légende de l'image nomme chaque symbole.
    if (panels >= 2 && effectiveFocusedPanelIndex === null && gridRef.current) {
      const symbols = panelLabels.filter((label): label is string => Boolean(label)).join(" · ");
      setCaptureToast(await runChartCapture(gridRef.current, action, { symbol: symbols || undefined }));
      return;
    }
    const index = effectiveFocusedPanelIndex ?? 0;
    const roots = Array.from(gridRef.current?.querySelectorAll<HTMLElement>(".lq-chart__plot-column") ?? []);
    const root = roots[index] ?? roots[0];
    if (!root) return;
    const child = panelElements[index] as ReactElement<{ symbol?: string; timeframe?: string }> | undefined;
    const timeframe = index in timeframeByPanel ? timeframeByPanel[index] : child?.props.timeframe;
    setCaptureToast(await runChartCapture(root, action, { symbol: child?.props.symbol, timeframe }));
  }
  // Which panel currently has its chart-settings modal open, or null. Held here rather than inside
  // each chart for the same reason `focusedPanelIndex` above is: one shared piece of state means
  // two panels cannot both open the modal at once, and it gives the mobile toolbar's own
  // "Paramètres" button something to set — a phone has neither the double-click nor the
  // right-click the chart normally opens that modal from.
  const [settingsPanelIndex, setSettingsPanelIndex] = useState<number | null>(null);
  // One candidate target per panel for the shared editor's own "Exécuter" picker (exigence: "si
  // plusieurs charts sont ouvertes, on me demande sur laquelle exécuter") — a single-panel
  // workspace never shows this at all (ScriptEditorPanel's own needsTargetChoice only engages past
  // one choice), so this array existing unconditionally costs nothing in the common case.
  const scriptPanelChoices = Array.from({ length: panels }, (_, i) => {
    const symbol = resolvedSymbol(i, panelElements[i]);
    return { index: i, label: symbol ? uiText(`Panneau ${i + 1} (${symbol})`, `Panel ${i + 1} (${symbol})`, `Panel ${i + 1} (${symbol})`) : uiText(`Panneau ${i + 1}`, `Panel ${i + 1}`, `Panel ${i + 1}`) };
  });
  // « Demander à la documentation » : l'IA de l'application si elle en donne une ; sinon, avec une
  // clé Anthropic seulement, le même transport que l'assistant. Un `ai.send` quelconque ne sert pas
  // ici : il peut être un assistant scripté, ou une route comptée pour autre chose.
  const askScriptDocs = useMemo<AskScriptDocs | undefined>(() => {
    if (onAskScriptDocs !== undefined) return onAskScriptDocs ?? undefined;
    if (!ai?.apiKey) return undefined;
    return askScriptDocsWithSend(anthropicSend({ apiKey: ai.apiKey, model: ai.model, baseUrl: ai.baseUrl, workspaceId: ai.workspaceId, maxTokens: 2048 }));
  }, [onAskScriptDocs, ai?.apiKey, ai?.model, ai?.baseUrl, ai?.workspaceId]);
  // "Which symbol is currently being studied" for the docked panel's own company-info section —
  // see the helper for how the panel is picked and where the price comes from. À défaut d'une
  // fenêtre en plein écran ou visée par la liste, celle sur laquelle l'utilisateur a cliqué en
  // dernier : le panneau d'information suit la fenêtre active (et plus seulement la première).
  const {
    symbol: currentProfileSymbol,
    title: currentProfileTitle,
    profile: currentSymbolProfileEntry,
    data: profileData,
    price: currentProfilePrice,
    change: currentProfileChange,
    changePercent: currentProfileChangePercent,
    formatPrice: currentProfileFormatPrice,
  } = currentSymbolProfile(effectiveFocusedPanelIndex ?? activeSymbolTarget ?? effectiveActivePanel, panelElements, resolvedSymbol, symbolProfiles);
  const { columns, rows } = currentGridLayout;
  // Where each panel goes, as one custom property per panel on the grid (`--lq-workspace-area-1`
  // for the first, and so on) — read by the `:nth-child` rules in ChartWorkspace.css rather than
  // set on each panel: a panel is a `CandlestickChart`, which takes no `style`. Le téléphone garde
  // la même disposition que l'ordinateur : aucune règle ne la défait.
  const gridAreaProperties = Object.fromEntries(
    currentGridLayout.areas.map((area, i) => [`--lq-workspace-area-${i + 1}`, gridAreaValue(area)])
  );
  // Fills 100% of the viewport height whenever the caller hasn't opted into a fixed `panelHeight`
  // — always true once the layout has more than one row (stacking several rows' worth of a
  // single-row height would run well past the screen regardless of what the caller asked for, and
  // a panel spanning two rows must match the two beside it), and now also the default for a single
  // row since that's the more common case in practice: a workspace that's the main content of its
  // own page, same as any other layout.
  // Whole-workspace fullscreen too: the fixed `panelHeight` is meant for the page, not for a box that now covers the
  // viewport — keeping it left the panels at their page height in the top part of an otherwise empty fullscreen box.
  const fillHeight = workspaceFullscreen || panelHeight === undefined || rows > 1;
  const showTopBar = !isMobileWorkspace;
  const showStatusBar = !isMobileWorkspace;
  // Annuler / rétablir de la barre d'état : sur la fenêtre agrandie, sinon l'active.
  // Setups de la barre du haut : la liste de l'application, tenue à jour ici dès un changement (avant son retour).
  const setupsRef = useRef<ChartSetup[] | undefined>(topBar?.setups);
  const lastSetupsProp = useRef(topBar?.setups);
  if (lastSetupsProp.current !== topBar?.setups) {
    lastSetupsProp.current = topBar?.setups;
    setupsRef.current = topBar?.setups;
  }
  const commitSetups = (next: ChartSetup[]) => {
    setupsRef.current = next;
    topBar?.onSetupsChange?.(next);
  };
  // Dispositions enregistrées : l'espace de travail (fenêtres, symboles, setups) gardé par l'application, par modèle.
  const layoutStatesRef = useRef(topBar?.layoutStates);
  layoutStatesRef.current = topBar?.layoutStates;
  const windowSetup = (i: number): Omit<ChartSetup, "id" | "name"> | null => {
    const c = aiPanelContextsRef.current.get(i)?.()?.controls;
    return c ? { ...c.templateSnapshot(), displayMode: c.displayMode(), style: c.style() } : null;
  };
  const applyWindowSetup = (i: number, setup: Omit<ChartSetup, "id" | "name">) => {
    const c = aiPanelContextsRef.current.get(i)?.()?.controls;
    if (!c) return;
    const { displayMode, style, ...snapshot } = setup;
    c.applyTemplateSnapshot(snapshot);
    if (displayMode && displayMode !== c.displayMode()) c.setDisplayMode(displayMode);
    if (style) c.patchStyle(style);
  };
  const storeLayoutState = (id: string) => {
    if (!topBar?.onLayoutStatesChange) return;
    const windows = aiWorkspace.panels!().map((p) => ({ ...(p.symbol ? { symbol: p.symbol } : {}), ...(p.timeframe ? { timeframe: p.timeframe } : {}), setup: windowSetup(p.index) ?? { indicators: [], volumePaneOrder: 0, volumePaneState: "expanded" as const, paneHeightFractions: {} } }));
    const next = { ...(layoutStatesRef.current ?? {}), [id]: { layoutId: aiWorkspace.layoutId!(), windows, openedAt: Date.now() } };
    layoutStatesRef.current = next;
    topBar.onLayoutStatesChange(next);
  };
  const restoreLayoutState = (id: string) => {
    const state = layoutStatesRef.current?.[id];
    if (!state || state.windows.length === 0) return;
    if (topBar?.onLayoutStatesChange) {
      const next = { ...(layoutStatesRef.current ?? {}), [id]: { ...state, openedAt: Date.now() } };
      layoutStatesRef.current = next;
      topBar.onLayoutStatesChange(next);
    }
    aiWorkspace.setLayout!(state.layoutId);
    const current = aiWorkspace.panels!();
    state.windows.forEach((w, i) => {
      if (w.symbol && current[i]?.symbol !== w.symbol) aiWorkspace.setPanelSymbol!(i, w.symbol);
      if (w.timeframe && current[i]?.timeframe !== w.timeframe) aiWorkspace.setPanelTimeframe!(i, w.timeframe);
    });
    // Chaque fenêtre reçoit son setup une fois montée avec son symbole (une fenêtre est remontée quand son symbole
    // change) : appliqué deux fois, la seconde rattrape une fenêtre montée entre-temps.
    const applyAll = () => state.windows.forEach((w, i) => applyWindowSetup(i, w.setup));
    setTimeout(applyAll, 700);
    setTimeout(applyAll, 2000);
  };
  const activePanelContext = () => aiPanelContextsRef.current.get(effectiveFocusedPanelIndex ?? effectiveActivePanel ?? 0)?.();

  return (
    // A flex row of up to two children — `.lq-chart-workspace__grid` (the actual panel grid) and,
    // when `watchlists`/`alerts` is set, the docked panel itself plus its own rail — same split
    // CandlestickChart's own `.lq-chart`/`.lq-chart__main` uses and for the same reason (see
    // ChartSidePanel's own doc):
    // ordinary flexbox hands the grid whatever width the panel doesn't take, so every panel's own
    // ResizeObserver-based measurement (CandlestickChart's `useChartDimensions`) picks up the
    // narrower box for free, no per-panel math needed here. `height: 100vh` (fillHeight) moves to
    // *this* outer row rather than the grid itself so the side panel stretches to the exact same
    // height via the row's own default `align-items: stretch`, not just the grid.
    <div
      ref={workspaceRef}
      // Jamais le menu du navigateur dans l'espace de travail, ses modales et ses menus compris (voir chartContextMenu).
      onContextMenuCapture={claimChartContextMenu}
      className={[
        "lq-chart-workspace",
        workspaceFullscreen && "lq-chart-workspace--fullscreen",
        appearance === "clean" && "lq-chart-workspace--clean",
        isMobileWorkspace && "lq-chart-workspace--mobile",
        // Not while fullscreen: `.lq-chart-workspace--fullscreen`'s own `inset` already pins all
        // four edges, and an explicit height would only fight it.
        fillHeight && !workspaceFullscreen && "lq-chart-workspace--fill",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      // Same `height: 100vh` vs. `undefined` fork CandlestickChart's own fullscreen style uses
      // (see its own doc) — `.lq-chart-workspace--fullscreen`'s `inset` already pins all four
      // edges, so an explicit height here would just fight it instead of matching it.
      // The fill height is a class rather than an inline `height: 100vh` so it can carry two
      // declarations — see `.lq-chart-workspace--fill`: `100dvh`, with `100vh` as the fallback.
      // An inline style can only say one.
    >
      {/* Replaces the side rail's watchlist/alerts icons below a certain width (isMobileWorkspace)
          — every list's own full name instead of one icon + an in-panel dropdown to pick among
          them (not enough room to justify the extra step on a phone), plus the alert bell moved
          in from the rail. scripting/split-screen have no mobile equivalent (fullscreen moves to
          each panel's bottom tools row, see onToggleWorkspaceFullscreen) —
          they just don't render anywhere on this layout. Native horizontal scroll (not a custom
          drag handler) for when the list names don't all fit — same finger-drag-for-free pattern
          `.lq-chart__header` and ToolsRail's own `--horizontal` variant already use.
          Only while the list itself is the page being shown — not on the chart page (the bottom
          nav further down is what opens and closes the panel on this layout), and not over a
          symbol's details page either: these buttons pick *which* list, a question that only
          exists while you're looking at one. Anywhere else they're 40px of permanent overhead
          answering nothing, and the details page in particular already has a header of its own
          naming where you are and how to get back. */}
      {/* Téléphone : les onglets de la barre du haut (masquée), en rangée défilante au-dessus du graphique. */}
      {isMobileWorkspace && !sidePanelState.open && topBar?.tabs && topBar.tabs.length > 0 && (
        <div className="lq-chart-workspace__mobile-topbar lq-chart-workspace__mobile-tabs">
          <div className="lq-chart-workspace__mobile-tabs-scroll" role="tablist" aria-label={uiText("Graphiques ouverts", "Open charts", "Gráficos abiertos")}>
          {topBar.tabs.map((t) =>
            mobileTabEdit?.id === t.id ? (
              <input
                key={t.id}
                className="lq-chart-workspace__mobile-tab-input"
                autoFocus
                value={mobileTabEdit.value}
                aria-label={uiText("Nom de l'onglet", "Tab name", "Nombre de la pestaña")}
                onChange={(e) => setMobileTabEdit({ id: t.id, value: e.target.value })}
                onFocus={(e) => e.currentTarget.select()}
                onBlur={() => {
                  if (mobileTabEdit.value.trim()) topBar.onRenameTab?.(t.id, mobileTabEdit.value.trim());
                  setMobileTabEdit(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  else if (e.key === "Escape") setMobileTabEdit(null);
                }}
              />
            ) : (
              <Fragment key={t.id}>
              <button
                type="button"
                role="tab"
                aria-selected={t.id === topBar.activeTabId}
                className={["lq-chart__timeframe-trigger", "lq-chart-workspace__mobile-topbar-item", t.id === topBar.activeTabId && "lq-chart-workspace__mobile-topbar-item--active"].filter(Boolean).join(" ")}
                onClick={() => {
                  // Deux touchers rapprochés sur le même onglet : il passe en modification de son nom.
                  const now = Date.now();
                  const prev = mobileLastTap.current;
                  if (topBar.onRenameTab && prev && prev.id === t.id && now - prev.at < 400) {
                    mobileLastTap.current = null;
                    setMobileTabEdit({ id: t.id, value: t.label });
                    return;
                  }
                  mobileLastTap.current = { id: t.id, at: now };
                  topBar.onSelectTab?.(t.id);
                }}
              >
                <span className="lq-chart__timeframe-trigger-label">{t.label}</span>
              </button>
              {/* Fermer l'onglet actif (avec confirmation) : la barre du haut, et ses croix, n'existent pas sur téléphone. */}
              {t.id === topBar.activeTabId && topBar.onCloseTab && (topBar.tabs?.length ?? 0) > 1 && (
              <button
              type="button"
              className="lq-chart__icon-button lq-chart-workspace__mobile-tab-close"
              aria-haspopup="dialog"
              aria-label={uiText("Fermer l'onglet", "Close tab", "Cerrar pestaña")}
              title={uiText("Fermer l'onglet", "Close tab", "Cerrar pestaña")}
              onClick={(e) => {
                const trigger = e.currentTarget;
                const id = t.id;
                const anchor = (trigger.previousElementSibling as HTMLElement | null) ?? trigger;
                setMobileTabClosing((c) => (c ? null : { id, anchor, trigger }));
              }}
            >
              <CloseIcon size={14} />
            </button>
              )}
              </Fragment>
            ),
          )}
          {mobileTabClosing && topBar.onCloseTab && topBar.tabs.some((t) => t.id === mobileTabClosing.id) && (
            <TabCloseConfirm
              key={mobileTabClosing.id}
              anchor={mobileTabClosing.anchor}
              trigger={mobileTabClosing.trigger}
              label={topBar.tabs.find((t) => t.id === mobileTabClosing.id)!.label}
              onConfirm={() => {
                setMobileTabClosing(null);
                topBar.onCloseTab?.(mobileTabClosing.id);
              }}
              onCancel={() => setMobileTabClosing(null)}
            />
          )}
          {topBar.onNewTab && (
            <button type="button" className="lq-chart__icon-button" onClick={topBar.onNewTab} aria-label={uiText("Nouvel onglet", "New tab", "Nueva pestaña")} title={uiText("Nouvel onglet", "New tab", "Nueva pestaña")}>
              +
            </button>
          )}
          </div>
          {/* Ouverture, cours et variation du jour de la fenêtre active, fixes au bout de la rangée (posés par ChartHeader). */}
          <div className="lq-chart-workspace__mobile-quote" />
        </div>
      )}
      {isMobileWorkspace && sidePanelState.open && mobileProfileTicker === null && hasSidePanel && (
        <div className="lq-chart-workspace__mobile-topbar">
          {watchlists?.map((w) => (
            <button
              key={w.id}
              type="button"
              className={[
                "lq-chart__timeframe-trigger",
                "lq-chart-workspace__mobile-topbar-item",
                sidePanelState.open && activeTab === "watchlist" && activeWatchlistId === w.id && "lq-chart-workspace__mobile-topbar-item--active",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => selectWatchlistTab(w.id)}
            >
              <span className="lq-chart__timeframe-trigger-label">{w.name}</span>
            </button>
          ))}
          {/* WatchlistPanel's own "+", relocated: on this layout that panel renders no header of
              its own at all (see its `mobile` prop), so the one action worth keeping from it lands
              here instead. Only while that panel is actually the open tab — it owns the modal this
              opens, so with the panel unmounted (or showing alerts) there'd be nothing listening,
              and "add a symbol" has no meaning without a visible list to add it to. Sits with the
              bell rather than among the list-name buttons: those pick *which* list, these two act. */}
          {sidePanelState.open && activeTab === "watchlist" && hasWatchlists && (
            <button
              type="button"
              className="lq-chart__icon-button"
              onClick={requestAddSymbol}
              aria-label={uiText("Ajouter un symbole", "Add a symbol", "Añadir un símbolo")}
              title={uiText("Ajouter un symbole", "Add a symbol", "Añadir un símbolo")}
            >
              <PlusIcon size={16} />
            </button>
          )}
          {hasAlerts && (
            <button
              type="button"
              className={["lq-chart__icon-button", sidePanelState.open && activeTab === "alerts" && "lq-chart__icon-button--active"]
                .filter(Boolean)
                .join(" ")}
              onClick={() => toggleTab("alerts")}
              aria-label={uiText("Alertes", "Alerts", "Alertas")}
              title={uiText("Alertes", "Alerts", "Alertas")}
            >
              <AlarmClockIcon size={16} />
            </button>
          )}
          {appPanels?.map((p) => (
            <button
              key={p.id}
              type="button"
              className={["lq-chart__icon-button", sidePanelState.open && activeTab === `app:${p.id}` && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
              onClick={() => toggleTab(`app:${p.id}`)}
              aria-label={p.label}
              title={p.label}
            >
              {p.icon}
            </button>
          ))}
          {activeTab === "watchlist" && hasWatchlists && (
            <IconButton
              size="sm"
              className="lq-chart-workspace__app-panel-close"
              icon={<CloseIcon size={16} />}
              ariaLabel={uiText("Fermer le panneau", "Close the panel", "Cerrar el panel")}
              title={uiText("Fermer", "Close", "Cerrar")}
              onClick={() => sidePanelState.commitOpen(false)}
            />
          )}
        </div>
      )}
      <div ref={dockRowRef} className="lq-chart-workspace__row">
      {captureToast !== null && (
        <div className="lq-chart__capture-toast lq-chart-workspace__capture-toast" role="status">
          {captureToast}
        </div>
      )}
      <div className={["lq-chart-workspace__main", fillHeight && "lq-chart-workspace__main--fill"].filter(Boolean).join(" ")}>
      {showTopBar && topBar && (
        <WorkspaceTopBar
          {...topBar}
          // Synchro du menu de division : toutes les fenêtres liées (symbole, unité, réticule) ou aucune.
          {...(true
            ? {
                layoutSync: {
                  sync: { flags: syncFlags, onToggle: (key: WorkspaceSyncKey) => setSyncFlags((f) => ({ ...f, [key]: !f[key] })) },
                  appearance: { value: appearance, onChange: setAppearance },
                  onCopyIndicators: () => {
                    const src = indicatorsOfPanel(effectiveActivePanel).filter((ind) => !ind.customData);
                    for (let j = 0; j < panels; j++) if (j !== effectiveActivePanel) panelIndicatorsRef.current[j] = src.map((ind) => ({ ...ind }));
                    setIndicatorsRev((r) => r + 1);
                  },
                },
              }
            : {})}
          onSearch={topBar.onSearch ?? (topBar.search ? () => void activePanelContext()?.controls?.openSymbolSearch?.() : undefined)}
          {...(ai ? { onAssistant: () => setAssistantOpen(true) } : {})}
          {...(topBar.layoutsMenu !== false
            ? {
                layouts: {
                  templates: () => activePanelContext()?.controls?.templates() ?? [],
                  describe: (id: string) => {
                    const state = layoutStatesRef.current?.[id];
                    if (!state) return undefined;
                    const logos = new Map<string, string>();
                    for (const list of watchlists ?? []) for (const row of [...list.rows, ...(list.sections ?? []).flatMap((x) => x.rows)]) if (row.logoUrl && !logos.has(row.ticker)) logos.set(row.ticker, row.logoUrl);
                    return {
                      windows: state.windows.map((w) => ({ ...(w.symbol ? { symbol: w.symbol } : {}), ...(w.timeframe ? { timeframe: w.timeframe } : {}), ...(w.symbol && logos.get(w.symbol) ? { logoUrl: logos.get(w.symbol) } : {}) })),
                      ...(state.openedAt ? { openedAt: state.openedAt } : {}),
                    };
                  },
                  activeTemplateId: () => activePanelContext()?.controls?.activeTemplateId() ?? null,
                  load: (id: string) => {
                    activePanelContext()?.controls?.loadTemplate(id);
                    restoreLayoutState(id);
                  },
                  saveAs: (name: string) => {
                    const c = activePanelContext()?.controls;
                    if (!c) return;
                    c.saveTemplateAs(name);
                    // Le nouvel id n'est connu qu'au rendu suivant.
                    setTimeout(() => {
                      const id = activePanelContext()?.controls?.activeTemplateId();
                      if (id) storeLayoutState(id);
                    }, 60);
                  },
                  overwrite: (id: string) => {
                    activePanelContext()?.controls?.overwriteTemplate(id);
                    storeLayoutState(id);
                  },
                  remove: (id: string) => {
                    // Les fenêtres restent telles quelles : seul le modèle (et l'état enregistré de la disposition) part.
                    activePanelContext()?.controls?.deleteTemplate?.(id);
                    if (layoutStatesRef.current?.[id] && topBar.onLayoutStatesChange) {
                      const { [id]: _gone, ...rest } = layoutStatesRef.current;
                      layoutStatesRef.current = rest;
                      topBar.onLayoutStatesChange(rest);
                    }
                  },
                  rename: (id: string, name: string) => activePanelContext()?.controls?.renameTemplate?.(id, name),
                  ...(topBar.onShareLayout ? { onShare: topBar.onShareLayout } : {}),
                  ...(topBar.onExploreLayouts ? { onExplore: topBar.onExploreLayouts } : {}),
                  ...(topBar.onSetupsChange
                    ? {
                        setups: {
                          list: () => {
                            const modes = activePanelContext()?.controls?.displayModes() ?? [];
                            const scriptNames = new Map(workspaceScripting.scripts.map((x) => [x.id, x.name]));
                            return (setupsRef.current ?? []).map((t) => {
                              const indicators = t.indicators ?? [];
                              const items = [
                                ...indicators.map((ind) => (ind.customData ? ind.customData.label : indicatorCatalogEntry(ind).shortLabel)),
                                ...(t.scripts ?? []).map((x) => scriptNames.get(x.id)).filter((x): x is string => !!x),
                              ];
                              const ownPanes = indicators.filter((ind) => !ind.customData && indicatorCatalogEntry(ind).pane === "own").length;
                              const volumePane = t.volumePaneState !== "hidden" && !t.volumeOverlay ? 1 : 0;
                              const chartType = t.displayMode ? modes.find((m) => m.mode === t.displayMode)?.label : undefined;
                              return { id: t.id, name: t.name, items: [...new Set(items)], panes: 1 + ownPanes + volumePane, ...(chartType ? { chartType } : {}) };
                            });
                          },
                          apply: (id: string) => {
                            const setup = setupsRef.current?.find((t) => t.id === id);
                            const c = activePanelContext()?.controls;
                            if (!setup || !c) return;
                            const { id: _id, name: _name, displayMode, style, ...snapshot } = setup;
                            c.applyTemplateSnapshot(snapshot);
                            if (displayMode && displayMode !== c.displayMode()) c.setDisplayMode(displayMode);
                            if (style) c.patchStyle(style);
                          },
                          save: (name: string) => {
                            const c = activePanelContext()?.controls;
                            if (!c) return;
                            const list = setupsRef.current ?? [];
                            const prev = list.find((t) => t.name.trim().toLowerCase() === name.trim().toLowerCase());
                            const setup: ChartSetup = { ...c.templateSnapshot(), id: prev?.id ?? `setup-${Date.now().toString(36)}`, name, displayMode: c.displayMode(), style: c.style() };
                            commitSetups(prev ? list.map((t) => (t.id === prev.id ? setup : t)) : [...list, setup]);
                          },
                          rename: (id: string, name: string) => commitSetups((setupsRef.current ?? []).map((t) => (t.id === id ? { ...t, name } : t))),
                          remove: (id: string) => commitSetups((setupsRef.current ?? []).filter((t) => t.id !== id)),
                        },
                      }
                    : {}),
                },
              }
            : {})}
          watchlist={hasWatchlists ? { open: sidePanelState.open && activeTab === "watchlist", onToggle: () => toggleTab("watchlist"), label: uiText("Listes de symboles", "Symbol lists", "Listas de símbolos") } : undefined}
          alerts={hasAlerts ? { open: sidePanelState.open && activeTab === "alerts", onToggle: () => toggleTab("alerts") } : undefined}
          onCapture={(action) => void captureFrontPanel(action)}
          gridLayout={currentGridLayout}
          onGridLayoutChange={handleGridLayoutChange}
        />
      )}
      {showTopBar && topBar && panels >= 2 && !isMobileWorkspace && <div className="lq-chart-workspace__header-dock" />}
      <div className={["lq-chart-workspace__grid-row", showTopBar && topBar && panels >= 2 && !isMobileWorkspace && "lq-chart-workspace__grid-row--docked"].filter(Boolean).join(" ")}>
      {showTopBar && topBar && panels >= 2 && !isMobileWorkspace && <div className="lq-chart-workspace__rail-dock" />}
      <div
        ref={gridRef}
        className={["lq-chart-workspace__grid", fillHeight && "lq-chart-workspace__grid--fill", lockHold.locked && "lq-chart-workspace__grid--locked", loadingLabel && "lq-chart-workspace__grid--loading", effectiveFocusedPanelIndex !== null && "lq-chart-workspace__grid--focused"]
          .filter(Boolean)
          .join(" ")}
        data-grid-layout={currentGridLayout.id}
        onPointerDown={(e) => {
          endSymbolTargetFromGrid(e);
          const pressed = panelIndexOfEvent(e);
          if (pressed !== null && pressed !== activePanel) setActivePanel(pressed);
          // Le verrouillage par appui long est remplacé par « Verrouiller le graphique » du clic droit : l'appui long
          // dessine à main levée.
        }}
        onPointerMove={lockHold.track}
        onPointerUp={lockHold.end}
        onPointerCancel={lockHold.end}
        onPointerLeave={lockHold.end}
        style={{
          // How far through the hold we are, for the fade below — see LOCK_HOLD_MS. Zero (and so
          // no fade at all) whenever nothing is being held.
          ["--lq-lock-hold" as string]: lockHold.progress,
          // Custom properties read by ChartWorkspace.css (`grid-template-columns: repeat(var(--lq-workspace-columns),
          // 1fr)` and, under `--fill`, the matching rows), on phone as on desktop: the layout is never re-arranged.
          ["--lq-workspace-columns" as string]: columns,
          // `--fill` splits the row's own height evenly between the rows (a panel spanning two of
          // them gets both shares), and each panel below gets `fillHeight` (see CandlestickChart's
          // own useChartDimensions doc) so it measures and fills its own area's actual height via
          // ResizeObserver rather than a hardcoded pixel figure.
          ["--lq-workspace-rows" as string]: rows,
          ...gridAreaProperties,
        }}
      >
        {/* Chargement : au centre de la grille, visible alors qu'elle est masquée (voir loadingLabel). */}
        {loadingLabel && (
          <div className="lq-chart-workspace__loading" role="status" aria-live="polite">
            <Spinner size={22} label={loadingLabel} />
            <span>{loadingLabel}</span>
          </div>
        )}
        {panelElements.map((child, i) =>
          cloneElement(child, {
            contextMenuActions: [
              ...((child.props as { contextMenuActions?: import("./candlestick/interfaces/CandlestickChartProps.interface").ChartAppMenuAction[] }).contextMenuActions ?? []),
              {
                id: "workspace-lock",
                label: lockHold.locked ? uiText("Déverrouiller le graphique", "Unlock the chart", "Desbloquear el gráfico") : uiText("Verrouiller le graphique", "Lock the chart", "Bloquear el gráfico"),
                onSelect: () => lockHold.setLocked((l) => !l),
              },
            ],
            // Always the panel index, never `child.key` — panels don't reorder, so it's already a
            // stable, unique identity on its own, and in the single-child "repeat as a template"
            // case above every entry in `panelElements` is literally the *same* element (same key,
            // whatever `Children.toArray` assigned it), which would otherwise collide and collapse
            // every panel down to one shared React instance instead of `panels` independent ones.
            key: `${i}-${indicatorsRev}-${child.key ?? ""}`,
            // `height: undefined` alone can't express "fill your container" here — CandlestickChart
            // reads an explicitly-undefined `height` prop identically to an omitted one (both fall
            // through to its own 380 default via a plain JS default parameter), so passing it
            // through cloneElement this way silently lost the "fill instead of default to 380"
            // intent entirely, leaving every panel's own plot area pinned at ~340px inside a
            // correctly-stretched-but-otherwise-empty grid cell. `fillHeight` is a dedicated flag
            // for exactly this (see its own doc) that doesn't have that collision.
            height: panelHeight,
            fillHeight,
            // Indicateurs : ceux que l'hôte donne à la fenêtre, sinon ceux de la fenêtre active à son ouverture (voir
            // startingIndicators) ; chaque changement est retenu pour la fenêtre.
            ...(child.props.defaultIndicators === undefined ? { defaultIndicators: startingIndicators(i) } : {}),
            onIndicatorsChange: (list: Indicator[]) => {
              panelIndicatorsRef.current[i] = list;
              child.props.onIndicatorsChange?.(list);
            },
            // « Voir les raccourcis… » d'un graphique de la grille : l'aide de l'espace de travail, onglet « Raccourcis ».
            onOpenShortcuts: child.props.onOpenShortcuts ?? openShortcutsHelp,
            onOpenSketchHelp: child.props.onOpenSketchHelp ?? openSketchHelp,
            // Le nom complet du symbole de la fenêtre, pris dans les listes de surveillance (menu du clic droit).
            ...(child.props.symbolName === undefined && child.props.symbol && watchlistNames.get(child.props.symbol)
              ? { symbolName: watchlistNames.get(child.props.symbol) }
              : {}),
            // A pinned workspace layout pins every panel's too — without it, each chart still asked
            // the window and went to its touch layout (bottom rail, assistant as a full-screen
            // sheet) under 1500 px, inside a workspace drawn as a desktop. A panel's own `layout`
            // wins.
            layout: child.props.layout ?? (layout === "auto" ? undefined : layout),
            // Listes de l'utilisateur dans la recherche de symbole — celles de la fenêtre si elle en a.
            symbolLists: child.props.symbolLists ?? workspaceSymbolLists,
            // L'étoile de la recherche range le symbole dans une liste du panneau de droite.
            onAddToSymbolList: child.props.onAddToSymbolList ?? (onAddWatchlistSymbol ? (listId: string, result: SymbolSearchResult) => onAddWatchlistSymbol(listId, result) : undefined),
            // « Nouvelle liste » de la recherche : la même création que le bouton du panneau de droite (avec, depuis
            // l'étoile, le symbole à y ranger d'emblée).
            onCreateSymbolList: child.props.onCreateSymbolList ?? onCreateWatchlist,
            onRemoveFromSymbolList:
              child.props.onRemoveFromSymbolList ??
              (onRemoveWatchlistSymbol
                ? (listId: string, result: SymbolSearchResult) => {
                    const list = watchlists?.find((l) => l.id === listId);
                    const inSection = list?.sections?.find((sec) => sec.rows.some((r) => r.ticker === result.ticker));
                    const row = [...(list?.rows ?? []), ...(inSection?.rows ?? [])].find((r) => r.ticker === result.ticker);
                    if (row) onRemoveWatchlistSymbol(listId, row.id, inSection?.id ?? null);
                  }
                : undefined),
            className:
              [
                child.props.className,
                selectedPanels.includes(i) && "lq-chart-workspace__panel--selected",
                panels >= 2 && effectiveActivePanel === i && "lq-chart-workspace__panel--active",
                panels >= 2 && currentGridLayout.areas[i]?.row === 1 && "lq-chart-workspace__panel--first-row",
                panels >= 2 && currentGridLayout.areas[i]?.column === 1 && "lq-chart-workspace__panel--first-column",
                effectiveFocusedPanelIndex === i && "lq-chart-workspace__panel--focused",
                activeSymbolTarget !== null && activeSymbolTarget !== i && "lq-chart-workspace__panel--dimmed",
              ]
                .filter(Boolean)
                .join(" ") || undefined,
            // Workspace-level knowledge a template child can't have on its own — stripped/overridden
            // regardless of what it set, same as sidePanel below. Only shown once there's another
            // panel to focus *away* from (panels >= 2); isFullscreen/onFullscreenChange route every
            // panel's own toggle through the single focusedPanelIndex above instead of each panel
            // managing its own independent viewport-covering state (see useFullscreen's own doc).
            fullscreenToggle: panels >= 2,
            // Sur téléphone, la grille garde sa disposition : chaque fenêtre porte « Agrandir la fenêtre » sur son tracé.
            panelExpandButton: isMobileWorkspace && panels >= 2,
            // L'appareil photo est sur le rail de l'espace de travail, pas dans l'en-tête de chaque graphique.
            captureButton: false,
            isFullscreen: effectiveFocusedPanelIndex === i,
            onFullscreenChange: (value: boolean) => setFocusedPanelIndex(value ? i : null),
            // Same controlled-pair shape as the two lines above, for the chart-settings modal —
            // see settingsPanelIndex's own doc.
            settingsOpen: settingsPanelIndex === i,
            onSettingsOpenChange: (open: boolean) => setSettingsPanelIndex(open ? i : null),
            // Sur téléphone, le bouton « Quitter le graphique » en bas de cette fenêtre (voir `onExit`).
            menuExit: onExit ? { label: exitLabel ?? uiText("Quitter le graphique", "Leave the chart", "Salir del gráfico"), onExit } : undefined,
            settingsExit: isMobileWorkspace && onExit ? { label: exitLabel ?? uiText("Quitter le graphique", "Leave the chart", "Salir del gráfico"), onExit } : undefined,
            // The side rail (and its whole-workspace fullscreen button) is hidden on the mobile
            // layout: each panel's bottom tools row carries that same button instead.
            workspaceFullscreen,
            onToggleWorkspaceFullscreen: isMobileWorkspace ? toggleWorkspaceFullscreen : undefined,
            // The workspace's own shared script list, filtered down to whichever scripts target
            // *this* panel — see panelScriptingProps for the whole set and why each one is shaped
            // the way it is.
            ...(scripting || runScriptsWithoutEditor ? panelScriptingProps(i, workspaceScripting, onScriptAlert, scripting) : {}),
            // The assistant belongs to the workspace, and is rendered by whichever panel is in
            // front — the focused one, else the first. Every other panel is handed `ai: undefined`
            // so there is exactly one assistant on screen, pointed at the chart being looked at.
            // Le pont des outils, comme l'assistant : au seul graphique au premier plan.
            onToolBridge: onToolBridge && i === (effectiveFocusedPanelIndex ?? 0) ? onToolBridge : undefined,
            // Chaque fenêtre donne son contexte d'assistant : les outils agissent sur la fenêtre active.
            onAiContext: onToolBridge || ai || statusBar || topBar ? (get: (() => import("./candlestick/ai/interfaces/AiChartContext.interface").AiChartContext) | null) => {
              if (get) aiPanelContextsRef.current.set(i, get);
              else aiPanelContextsRef.current.delete(i);
            } : undefined,
            // Et ce que l'assistant comme le pont peuvent faire de l'espace de travail (fenêtres, symbole de chacune).
            aiWorkspace: (onToolBridge || ai) && i === (effectiveFocusedPanelIndex ?? 0) ? aiWorkspace : undefined,
            ...(ai && i === (effectiveFocusedPanelIndex ?? 0)
              ? {
                  ai,
                  aiOpen: assistantOpen,
                  onAiOpenChange: setAssistantOpen,
                  aiPortalTarget: isMobileWorkspace ? undefined : aiSlot,
                  // Questions posées sur une zone d'une autre fenêtre : c'est l'assistant de celle-ci qui y répond.
                  aiPrompt: rangePrompt,
                  onAiPromptHandled: () => setRangePrompt(null),
                }
              : {
                  ai: undefined,
                  // Outil « Interroger l'IA sur une zone » d'une fenêtre sans assistant : la question part vers
                  // l'assistant de l'espace de travail (la fenêtre au premier plan), ouvert pour la réponse.
                  ...(ai && child.props.rangeAsk && !child.props.onRangeAsk
                    ? {
                        onRangeAsk: (request: ChartRangeAskRequest) => {
                          setAssistantOpen(true);
                          setRangePrompt({ id: Date.now(), text: request.prompt, display: request.summary });
                        },
                      }
                    : {}),
                }),
            // Bougies futures partagées (voir `projectedCandles`) : chaque fenêtre lit et écrit l'état commun.
            projectedCandles: sharedProjectedCandles,
            onProjectedCandlesChange: (next: ProjectedCandlesBySymbol, symbol: string) => {
              setOwnProjectedCandles(next);
              onProjectedCandlesChange?.(next, symbol);
              child.props.onProjectedCandlesChange?.(next, symbol);
            },
            futureCandlesSettings: sharedFutureSettings,
            futureCandlesTool: futureCandlesTool ?? child.props.futureCandlesTool,
            sketchDrawing: sketchDrawing ?? child.props.sketchDrawing,
            onFutureCandlesSettingsChange: (next: FutureCandlesSettings) => {
              setOwnFutureSettings(next);
              onFutureCandlesSettingsChange?.(next);
              child.props.onFutureCandlesSettingsChange?.(next);
            },
            timeframe: i in timeframeByPanel ? timeframeByPanel[i] : child.props.timeframe,
            onTimeframeChange: (value: string) => {
              lastReportedTimeframeRef.current = value;
              setTimeframeByPanel((prev) => {
                if (!syncFlags.interval) return { ...prev, [i]: value };
                const next = { ...prev };
                for (let j = 0; j < panels; j++) next[j] = value;
                return next;
              });
              child.props.onTimeframeChange?.(value);
            },
            // Same fork as timeframe just above, for the symbol shown — driven either by a
            // watchlist row resolved to this panel (handleWatchlistRowClick/confirmSymbolTarget)
            // or this panel's own header symbol search, both landing in the same symbolByPanel
            // slot so the two stay consistent with each other.
            symbol: resolvedSymbol(i, child),
            onSymbolSelect: (result: SymbolSearchResult) => {
              if (syncFlags.symbol) for (let j = 0; j < panels; j++) setPanelSymbol(j, result.ticker);
              else setPanelSymbol(i, result.ticker);
              child.props.onSymbolSelect?.(result);
            },
            syncedHoverDate: syncedDateForPanel(i),
            onHoverDateChange: (date: Date | null) => reportHoverDate(i, date),
            syncedHoverPrice: syncedPriceForPanel(i),
            onHoverPriceChange: (price: number | null) => reportHoverPrice(i, price),
            // La fenêtre visible du groupe : un panneau lié suit les déplacements et zooms des autres
            // panneaux de son groupe. Le rappel n'est branché que pour un panneau lié (ou dont le
            // modèle écoute lui-même) : un panneau seul n'a personne à entraîner, et garde son
            // comportement de toujours. Celui du modèle est encore appelé, comme pour `timeframe`.
            syncedVisibleRange: syncedRangeForPanel(i),
            ...(syncFlags.priceScale && panels > 1
              ? { syncedPriceScaleMode: sharedScale, onPriceScaleModeChange: (m: PriceScaleMode) => { if (i === effectiveActivePanel) setSharedScale(m); child.props.onPriceScaleModeChange?.(m); } }
              : {}),
            onVisibleRangeChange:
              groupIndexIn(timeGroups)(i) !== null || child.props.onVisibleRangeChange
                ? (range: ChartVisibleRange) => {
                    reportVisibleRange(i, range);
                    child.props.onVisibleRangeChange?.(range);
                  }
                : undefined,
            // Linking only means anything once there's at least one *other* panel to link with —
            // shown regardless in a single-chart workspace, the button had nothing to actually do.
            linkable: panels >= 2,
            isLinked: effectiveGroupIndexOfPanel(i) !== null,
            onLinkClick: () => setLinkModalOpen(true),
            // The symbol name opens the workspace's own list on this panel (see `pickSymbolFor`) —
            // only once there is a list to open; without one the name keeps whatever the template
            // child asked for (`symbolSearch`'s double-click, or plain text). A template's own
            // `onSymbolClick` still hears the click.
            // Le nom du symbole (légende) ouvre la recherche de symbole de cette fenêtre : le symbole choisi s'applique
            // à cette fenêtre (voir `onSymbolSelect` ci-dessus). Sans `onSymbolClick` du modèle, le graphique le fait.
            onSymbolClick: child.props.onSymbolClick,
            // Replay : propre à chaque fenêtre (le lancer dans l'une ne le lance pas dans les autres). Le partage d'un
            // replay entre fenêtres (`syncedReplay`/`onReplaySync`) n'est plus branché ici.
            symbolClickActive: activeSymbolTarget === i || !!child.props.symbolClickActive,
            // `ChartWorkspace`'s own `watchlists`/`alerts` (above) are the single source of truth
            // once a chart is composed into a workspace — a docked panel is a "whole view" concept,
            // not a per-panel one, so a template child that also set its *own*
            // `CandlestickChart.sidePanel` would otherwise render once per panel instead of once
            // for the whole workspace (see `watchlists`' own doc for why). Stripped here
            // regardless of what the template set.
            sidePanel: undefined,
            defaultSidePanelOpen: undefined,
            onSidePanelOpenChange: undefined,
          })
        )}
        {/* Message de l'application, centré sur la zone des graphiques. */}
        {notice && <div className="lq-chart-workspace__notice">{notice}</div>}
        {/* Blocks every panel underneath from receiving pointer input at all while locked (the
            actual point of "locking") — the triple-click that lifts it still reaches
            handleGridClick above regardless, since blocking a *descendant* from being the click's
            own target doesn't stop the click from bubbling up through this element to its
            ancestor's listener. Last child so it paints above every panel, including a focused
            one (see .lq-chart-workspace__panel--focused's own z-index). */}
        {lockHold.locked && (
          <div className="lq-chart-workspace__lock-overlay">
            <button type="button" className="lq-chart-workspace__unlock" onClick={() => lockHold.setLocked(false)}>
              <LockIcon size={14} />
              {uiText("Graphique verrouillé · Déverrouiller", "Chart locked · Unlock", "Gráfico bloqueado · Desbloquear")}
            </button>
          </div>
        )}
        {/* Shown only once the hold has been sustained past LOCK_HOLD_REVEAL_MS, so a click or a
            tap never flashes it. The gauge reads the *whole* hold rather than just the visible
            part, so it appears already a third full — which is the truth: a third of the hold is
            already done by the time it shows up. The padlock names what is about to happen, and
            flips with the direction, since the same gesture does both. */}
        {lockHold.revealed && (
          <div className="lq-chart-workspace__lock-hold" aria-hidden="true">
            {/* One padlock either way — there is no open-padlock icon in this set, and inventing
                one for a two-second overlay would be more inconsistency than it buys. The verb
                below carries the direction instead. */}
            <LockIcon size={20} />
            <span className="lq-chart-workspace__lock-hold-label">{lockHold.locked ? uiText("Déverrouiller", "Unlock", "Desbloquear") : uiText("Verrouiller", "Lock", "Bloquear")}</span>
            <div className="lq-chart-workspace__lock-hold-track">
              <div className="lq-chart-workspace__lock-hold-fill" style={{ width: `${Math.round(lockHold.progress * 100)}%` }} />
            </div>
          </div>
        )}
      </div>
      </div>
      {showStatusBar && statusBar?.tradingPanel && tradingOpen && (
        <WorkspaceTradingPanel tabs={statusBar.tradingPanel.tabs} onClose={() => setTradingOpen(false)} />
      )}
      {showStatusBar && statusBar && (
        <WorkspaceStatusBar
          {...statusBar}
          tradingOpen={tradingOpen}
          // Panneaux de l'application (discussion…) : dans le pied de page plutôt que dans le rail de droite.
          {...(appPanels?.length
            ? {
                panels: appPanels.map((p) => ({
                  id: p.id,
                  label: p.label,
                  icon: p.icon,
                  open: sidePanelState.open && activeTab === `app:${p.id}`,
                  onToggle: () => toggleTab(`app:${p.id}`),
                  ...(p.badge !== undefined ? { badge: p.badge } : {}),
                  ...(p.live ? { live: true } : {}),
                  ...(p.attention ? { attention: true } : {}),
                  ...(p.typing ? { typing: true } : {}),
                })),
              }
            : {})}
          {...(scripting ? { scripts: { open: workspaceScripting.editorOpen, onToggle: () => workspaceScripting.setEditorOpen(!workspaceScripting.editorOpen) } } : {})}
          onHelp={() => {
            setHelpTab("features");
            setHelpOpen(true);
          }}
          onToggleTrading={() => setTradingOpen((o) => !o)}
          onUndo={() => activePanelContext()?.controls?.undo()}
          onRedo={() => activePanelContext()?.controls?.redo()}
          onVoicePrompt={
            ai && statusBar.voice !== false
              ? (text) => {
                  setAssistantOpen(true);
                  setRangePrompt({ id: Date.now(), text });
                }
              : undefined
          }
        />
      )}
      </div>

      {/* L'assistant, quand il est ancré : une colonne de toute la hauteur, à droite des fenêtres (voir
          `CandlestickChartProps.aiPortalTarget`), au lieu de la seule hauteur de la première fenêtre. */}
      {ai && !isMobileWorkspace && <div ref={setAiSlot} className="lq-chart-workspace__ai-slot" />}

      {hasSidePanel && sidePanelState.open && (
        <ChartSidePanel
          panelRef={sidePanelState.panelRef}
          widthPx={sidePanelState.widthPx}
          startResize={sidePanelState.startResize}
          fullscreen={isMobileWorkspace}
        >
          {(() => {
            const appPanel = appPanels?.find((p) => `app:${p.id}` === activeTab);
            const topContent = appPanel ? (
              <div className="lq-chart-workspace__app-panel">
                <div className="lq-chart-workspace__side-panel-header">
                  <span className="lq-chart-workspace__side-panel-title">{appPanel.label}</span>
                  {appPanel.headerInfo ? <span className="lq-chart-workspace__app-panel-info">{appPanel.headerInfo}</span> : null}
                  {/* Une croix tout à droite ferme le panneau (ordinateur et téléphone), même effet que le
                      bouton de la barre qui l'ouvre ; sur téléphone elle ramène sur le graphique. */}
                  <IconButton
                    size="sm"
                    className="lq-chart-workspace__app-panel-close"
                    icon={<CloseIcon size={16} />}
                    ariaLabel={appPanel.closeLabel ?? uiText(`Fermer ${appPanel.label}`, `Close ${appPanel.label}`, `Cerrar ${appPanel.label}`)}
                    title={uiText("Fermer", "Close", "Cerrar")}
                    onClick={() => {
                      setMobileProfileTicker(null);
                      sidePanelState.commitOpen(false);
                    }}
                  />
                </div>
                <div className="lq-chart-workspace__app-panel-body">{appPanel.content}</div>
              </div>
            ) :
              activeTab === "watchlist" && hasWatchlists ? (
                <WatchlistPanel
                  watchlists={watchlists!}
                  activeWatchlistId={activeWatchlistId}
                  onSelectWatchlist={selectWatchlist}
                  visibleColumnIds={visibleColumnIds}
                  onVisibleColumnIdsChange={changeVisibleColumns}
                  onRowClick={handleWatchlistRowClick}
                  symbolSearchResults={watchlistSymbolSearchResults}
                  onSymbolSearchChange={onWatchlistSymbolSearchChange}
                  onAddSymbol={onAddWatchlistSymbol}
                  onCreateWatchlist={onCreateWatchlist}
                  onCreateSection={onCreateWatchlistSection}
                  onRemoveRow={onRemoveWatchlistSymbol}
                  onRenameRow={onRenameWatchlistRow}
                  onMoveRow={onMoveWatchlistRow}
                  onRemoveSection={onRemoveWatchlistSection}
                  onReorderSections={onReorderWatchlistSections}
                  onClosePanel={isMobileWorkspace ? undefined : () => toggleTab("watchlist")}
                  earnings={watchlistEarnings}
                  dividends={watchlistDividends}
                  news={watchlistNews}
                  mobile={isMobileWorkspace}
                  addSymbolRequestId={addSymbolRequestId}
                />
              ) : (
                <>
                  {/* A minimal header of its own just for the tab's own title — unlike a single
                      CandlestickChart, the workspace has no shared header of its own to host this
                      in (each panel has its own independent one instead), so the panel carries it
                      directly. Open/close/switch itself lives in the rail below instead of a
                      button here. WatchlistPanel above renders this same header slot itself (it
                      needs its own name+caret dropdown plus the +/… actions there, not just a
                      plain title). */}
                  <div className="lq-chart-workspace__side-panel-header">
                    <span className="lq-chart-workspace__side-panel-title">Alertes</span>
                  </div>
                  {alerts}
                </>
              );
            // Mobile: one page at a time, never the split. The list is the whole panel, and a
            // tapped row pushes that symbol's own details over it with a back button to return —
            // the desktop split would leave the table roughly a third of a phone's screen, which
            // is the one thing this page exists to show. Each page carries its own scroll
            // container, the job the split's own two halves used to do.
            if (isMobileWorkspace) {
              // Price/change come from a *panel's* own candles (see currentProfilePrice above), so
              // they're only meaningful while that panel is actually on this ticker. It normally
              // is — the tap put it there — but a focused second panel, or a host that hasn't
              // supplied data for the new symbol yet, both break that; showing the previous
              // symbol's price under this one's name would be worse than showing none.
              const profileIsForTicker = currentProfileSymbol === mobileProfileTicker;
              return (
                <div className="lq-chart-workspace__side-pages">
                  {/* The list stays mounted underneath the details page rather than being swapped
                      out for it — that's what makes dragging the page down reveal the list itself
                      instead of an empty panel, and it keeps the list's own scroll position (and
                      any half-finished drag/collapse state in it) exactly where it was. */}
                  <div className="lq-chart-workspace__side-page">
                    <div className="lq-chart-workspace__side-page-body">{topContent}</div>
                  </div>
                  {mobileProfileTicker !== null && (
                    <div
                      className={[
                        "lq-chart-workspace__side-page",
                        "lq-chart-workspace__side-page--overlay",
                        // `--entered` is what the opening slide transitions *to*; dropping it (or
                        // never having added it yet) leaves the base rule's own translateY(100%),
                        // which is both the start of the entrance and the end of the exit. See
                        // useDragToDismiss' own doc for why these are classes and not keyframes.
                        profileDrag.entered && !profileDrag.closing && "lq-chart-workspace__side-page--entered",
                        profileDrag.dragging && "lq-chart-workspace__side-page--dragging",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      style={profileDrag.dragging ? { transform: `translateY(${profileDrag.offsetY}px)` } : undefined}
                      onTransitionEnd={profileDrag.onTransitionEnd}
                    >
                      {/* Replaces the back-button header this page used to carry: one bar, drag it
                          down to close. `touch-action: none` on it (see the CSS) is what stops the
                          browser claiming the same vertical gesture for scrolling the page body
                          underneath before the handler ever sees it. Still a real <button>, so the
                          page keeps a keyboard/screen-reader way out — a drag gesture is not one. */}
                      <button
                        type="button"
                        className="lq-chart-workspace__side-page-grabber"
                        onPointerDown={profileDrag.startDrag}
                        // Not a straight `setMobileProfileTicker(null)` — that would cut the page
                        // out mid-frame. `requestClose` plays the same downward slide a released
                        // drag does, and nulls the ticker only once it has finished.
                        onClick={profileDrag.onGrabberClick}
                        aria-label={uiText("Fermer les détails du symbole", "Close the symbol details", "Cerrar los detalles del símbolo")}
                        title={uiText("Glisser vers le bas pour fermer", "Drag down to close", "Deslizar hacia abajo para cerrar")}
                      >
                        <span className="lq-chart-workspace__side-page-grabber-bar" aria-hidden="true" />
                      </button>
                      <div className="lq-chart-workspace__side-page-body">
                        <SymbolProfilePanel
                          symbol={mobileProfileTicker}
                          price={profileIsForTicker ? currentProfilePrice : null}
                          change={profileIsForTicker ? currentProfileChange : null}
                          changePercent={profileIsForTicker ? currentProfileChangePercent : null}
                          formatPrice={profileIsForTicker ? currentProfileFormatPrice : undefined}
                          profile={symbolProfiles?.find((p) => p.ticker === mobileProfileTicker)}
                          // Same guard as the price above, and for the same reason: these are one
                          // panel's own candles, worth drawing only while that panel is on this
                          // ticker. The desktop split gets neither prop — the real chart is already
                          // on screen beside it there.
                          priceHistory={profileIsForTicker ? profileData : undefined}
                          onOpenInChart={() => {
                            setMobileProfileTicker(null);
                            sidePanelState.commitOpen(false);
                          }}
                          // A full page of its own, not a 260px column: it carries the financial
                          // tabs (Aperçu, Comptes, Statistiques…) inline rather than behind a
                          // "plus de détails" button, and drops the full-screen/detach buttons,
                          // which have nothing to offer a sheet already filling the screen.
                          layout="mobile"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            }
            // Split vertically whenever there's an actual symbol to show company info for — the
            // content above, unchanged, on top; SymbolProfilePanel below; a drag handle between
            // the two (see useSymbolProfileSplit's own doc). Falls back to the plain unsplit
            // layout when there's no resolvable symbol at all (e.g. every panel's own `symbol` is
            // unset) — a bottom half with nothing to show isn't worth the divider.
            if (!currentProfileSymbol || appPanel) return topContent;
            return (
              <div className="lq-chart-workspace__side-split">
                <div className="lq-chart-workspace__side-split-top">{topContent}</div>
                <div className="lq-chart-workspace__side-split-handle" onPointerDown={symbolProfileSplit.startResize} aria-hidden="true">
                  <span className="lq-chart__pane-resize-grip" aria-hidden="true" />
                </div>
                <div
                  ref={symbolProfileSplit.panelRef}
                  className="lq-chart-workspace__side-split-bottom"
                  style={{
                    flexBasis: symbolProfileSplit.heightPx !== null ? `${symbolProfileSplit.heightPx}px` : symbolProfileSplit.defaultHeightFraction,
                  }}
                >
                  <SymbolProfilePanel
                    symbol={currentProfileTitle ?? currentProfileSymbol}
                    price={currentProfilePrice}
                    change={currentProfileChange}
                    changePercent={currentProfileChangePercent}
                    formatPrice={currentProfileFormatPrice}
                    profile={currentSymbolProfileEntry}
                  />
                </div>
              </div>
            );
          })()}
        </ChartSidePanel>
      )}

      {brokers !== undefined && brokers.length > 0 && (
        <>
          {/* Two states behind one rail button, and which one shows follows from whether anything
              is connected rather than from a second piece of state saying which screen this is.
              Disconnected, the button is an invitation to connect; connected, it opens the
              connection itself — its account, its mode, its ceilings, what it has sent. */}
          {broker.session === null ? (
            <BrokerConnectModal
              open={brokerModalOpen}
              onClose={() => setBrokerModalOpen(false)}
              adapters={broker.adapters}
              connecting={broker.connecting}
              connectionError={broker.connectionError}
              // Deliberately left open. A successful connection flips `broker.session`, which swaps
              // this dialog for the connection's own panel — where the account still has to be
              // chosen. Closing on success would put that choice one rail click away from a user
              // who was in the middle of making it; a failure keeps the form and its error.
              connect={(id, values, environment) => void broker.connect(id, values, environment)}
              limits={broker.limits}
              onLimitsChange={broker.setLimits}
              onHelp={() => setBrokerHelpOpen(true)}
            />
          ) : (
            <Modal open={brokerModalOpen} onClose={() => setBrokerModalOpen(false)} title={uiText("Courtier", "Broker", "Bróker")} footer={null}>
              <BrokerPanel
                broker={broker}
                currency={broker.activeAccount?.currency ?? "EUR"}
                onConnect={() => setBrokerModalOpen(true)}
                onHelp={() => setBrokerHelpOpen(true)}
                onConfirmPending={() => void broker.confirmPending()}
              />
            </Modal>
          )}
          <BrokerHelpModal open={brokerHelpOpen} onClose={() => setBrokerHelpOpen(false)} />
        </>
      )}

      {/* Hidden entirely on the mobile layout — watchlist/alerts move into the topbar above
          instead (see its own doc), and scripting/split-screen/fullscreen simply have no mobile
          equivalent. */}
      {!isMobileWorkspace && (
        <WorkspaceSideRail
          hasWatchlists={hasWatchlists}
          hasAlerts={hasAlerts}
          panelOpen={sidePanelState.open}
          activeTab={activeTab}
          onToggleTab={toggleTab}
          // Éditeur de scripts dans le pied de page, assistant dans le champ de recherche de la barre du haut, quand ils
          // sont affichés ; sinon dans le rail, comme avant.
          scripting={scripting && !(showStatusBar && statusBar) ? { editorOpen: workspaceScripting.editorOpen, setEditorOpen: workspaceScripting.setEditorOpen } : undefined}
          assistant={ai && !(showTopBar && topBar) ? { open: assistantOpen, setOpen: setAssistantOpen } : undefined}
          broker={
            brokers !== undefined && brokers.length > 0
              ? { connected: broker.session === null ? 0 : 1, onOpen: () => setBrokerModalOpen(true) }
              : undefined
          }
          gridLayout={currentGridLayout}
          onGridLayoutChange={handleGridLayoutChange}
          workspaceFullscreen={workspaceFullscreen}
          onToggleWorkspaceFullscreen={toggleWorkspaceFullscreen}
          showFullscreenButton={fullscreenButton}
          onCapture={(action) => void captureFrontPanel(action)}
          actions={railActions}
          captureActions={railCaptureActions}
          appPanels={showStatusBar && statusBar ? undefined : appPanels?.map(({ id, label, icon, badge, live, attention, typing }) => ({ id, label, icon, ...(badge !== undefined ? { badge } : {}), ...(live ? { live } : {}), ...(attention ? { attention } : {}), ...(typing ? { typing } : {}) }))}
          bottomActions={railBottomActions}
          movedToTopBar={showTopBar && topBar !== undefined}
          onOpenHelp={() => {
            setHelpTab("features");
            setHelpOpen(true);
          }}
          // Avec la barre d'état, l'aide est dans le pied (entre l'heure UTC et la latence).
          helpInStatusBar={showStatusBar && statusBar !== undefined}
        />
      )}
      </div>

      {/* The mobile layout's own two pages, and the only way between them: the charts, or the
          docked panel (whichever of watchlist/alerts `activeTab` last named). Both stay mounted
          throughout — the panel covers the row rather than replacing it (see
          `.lq-chart__side-panel--fullscreen`), so switching pages never unmounts a chart and loses
          its zoom, its drawings or a running script.
          Reads and writes `sidePanelState.open` rather than owning a page enum of its own: on this
          layout "the panel is open" and "the panel is the page you're on" are already the same
          fact, and a second piece of state saying so could only ever disagree with the first.
          Last child of the workspace column, so it sits under the row and stays put while the row
          above it scrolls — no `position: fixed`, which would escape a workspace embedded in a
          taller page and pin itself to the viewport instead. */}
      {isMobileWorkspace && hasSidePanel && (
        <div className="lq-chart-workspace__mobile-bottomnav">
          <button
            type="button"
            className={["lq-chart-workspace__mobile-bottomnav-item", !sidePanelState.open && "lq-chart-workspace__mobile-bottomnav-item--active"]
              .filter(Boolean)
              .join(" ")}
            onClick={() => {
              // Leaving for the chart also drops any open details page, so coming back lands on
              // the list — the predictable place to return to, rather than wherever the last tap
              // happened to leave things.
              setMobileProfileTicker(null);
              sidePanelState.commitOpen(false);
            }}
            aria-current={sidePanelState.open ? undefined : "page"}
          >
            <CandleModeIcon size={18} />
            {uiText("Graphique", "Chart", "Gráfico")}
          </button>
          {/* Juste à droite de « Graphique » : le même menu que le bouton « Disposition des fenêtres »
              du rail, absent sur mobile — un téléphone n'avait aucun moyen d'afficher une ou
              plusieurs fenêtres. Choisir une disposition ramène sur les graphiques si la liste
              était ouverte, pour voir tout de suite le résultat. Sur ce gabarit les fenêtres
              s'empilent quelle que soit la disposition (voir ChartWorkspace.css) ; le choix exact
              reste celui que retrouvera le bureau. */}
          <WorkspaceLayoutMenu
            variant="bottomnav"
            layout={currentGridLayout}
            onLayoutChange={(next) => {
              setMobileProfileTicker(null);
              sidePanelState.commitOpen(false);
              handleGridLayoutChange(next);
            }}
          />
          <button
            type="button"
            className={["lq-chart-workspace__mobile-bottomnav-item", sidePanelState.open && !String(activeTab).startsWith("app:") && "lq-chart-workspace__mobile-bottomnav-item--active"]
              .filter(Boolean)
              .join(" ")}
            onClick={() => {
              // Depuis un panneau de l'application (discussion…) ouvert par la barre du bas : retour aux listes.
              if (String(activeTab).startsWith("app:")) {
                toggleTab(hasWatchlists ? "watchlist" : "alerts");
                return;
              }
              // With a symbol's details covering the list, "Listes" was a dead button: the panel
              // was already open, so `commitOpen(true)` changed nothing and the tap did nothing
              // visible. It means "take me back to the list" here, which is the details page's own
              // dismissal — same downward slide as the grab bar, not a cut.
              if (mobileProfileTicker !== null) profileDrag.requestClose();
              sidePanelState.commitOpen(true);
            }}
            aria-current={sidePanelState.open && !String(activeTab).startsWith("app:") ? "page" : undefined}
          >
            {/* The panel is whatever `activeTab` last named, and a workspace given alerts but no
                watchlists has only one thing it can ever be — naming it "Listes" there would
                promise a page that doesn't exist. */}
            {hasWatchlists ? <WatchlistIcon size={18} /> : <AlarmClockIcon size={18} />}
            {hasWatchlists ? uiText("Listes", "Lists", "Listas") : uiText("Alertes", "Alerts", "Alertas")}
          </button>
          {/* Third, as asked, and an action rather than a page in the same sense the settings
              button below is: it opens the assistant over whichever page you were on, as a sheet
              that slides up from the bottom edge — the same arrival the symbol details use — and
              closing it puts you back. Only when the caller actually configured an assistant;
              otherwise the bar would offer a tab with nothing behind it. */}
          {ai && (
            <button
              type="button"
              className={[
                "lq-chart-workspace__mobile-bottomnav-item",
                assistantOpen && "lq-chart-workspace__mobile-bottomnav-item--active",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => setAssistantOpen(!assistantOpen)}
              aria-pressed={assistantOpen}
            >
              <SparkleIcon size={18} animated />
              {uiText("IA", "AI", "IA")}
            </button>
          )}
          {/* An action, not a third page — hence no `aria-current` and no active state: it opens
              the focused chart's own settings modal over whichever page you were on, and closing it
              puts you back there. It exists on this layout alone because the two gestures that
              normally open that modal (double-clicking the symbol label, right-clicking the plot)
              are both desktop gestures a phone cannot perform. */}
          {/* Panneaux de l'application marqués `mobileBottomNav` (la discussion…) : leur onglet, juste à gauche de
              « Paramètres », ouvre le panneau sur cette page. */}
          {appPanels
            ?.filter((p) => p.mobileBottomNav)
            .map((p) => {
              const on = sidePanelState.open && activeTab === `app:${p.id}`;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={["lq-chart-workspace__mobile-bottomnav-item", on && "lq-chart-workspace__mobile-bottomnav-item--active"].filter(Boolean).join(" ")}
                  onClick={() => toggleTab(`app:${p.id}`)}
                  aria-current={on ? "page" : undefined}
                  aria-label={p.typing && !on ? `${p.label}, ${uiText("quelqu'un écrit", "someone is typing", "alguien está escribiendo")}` : p.label}
                >
                  <span className="lq-chart-workspace__mobile-bottomnav-icon">
                    {p.icon}
                    {p.typing && !on ? (
                      <TypingDots variant="badge" size={3} />
                    ) : p.badge ? (
                      <span className="lq-chart-workspace__mobile-bottomnav-badge">{p.badge > 99 ? "99+" : p.badge}</span>
                    ) : null}
                  </span>
                  {p.mobileLabel ?? p.label}
                </button>
              );
            })}
          {mobileNavActions?.map((a) => (
            <button
              key={a.id}
              type="button"
              className="lq-chart-workspace__mobile-bottomnav-item"
              onClick={a.onSelect}
              aria-label={a.label}
            >
              <span className="lq-chart-workspace__mobile-bottomnav-icon">{a.icon}</span>
              {a.mobileLabel ?? a.label}
            </button>
          ))}
          <button
            type="button"
            className="lq-chart-workspace__mobile-bottomnav-item"
            onClick={() => setSettingsPanelIndex(effectiveFocusedPanelIndex ?? 0)}
            aria-label={uiText("Paramètres du graphique", "Chart settings", "Ajustes del gráfico")}
          >
            <SettingsIcon size={18} />
            {uiText("Paramètres", "Settings", "Ajustes")}
          </button>
        </div>
      )}

      <WorkspaceHelpModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        tab={helpTab}
        onTabChange={setHelpTab}
        onStartTour={() => {
          setHelpOpen(false);
          setTourOpen(true);
        }}
      />
      <WorkspaceTour open={tourOpen} steps={tourSteps} onClose={() => setTourOpen(false)} scope={tourScope} />

      <LinkGroupsModal
        open={linkModalOpen}
        onClose={closeLinkModal}
        panelCount={panelElements.length}
        groups={effectiveGroups}
        onLink={linkPanels}
        onUnlink={unlinkGroup}
        panelSymbols={panelLabels}
        onSelectedPanelsChange={setSelectedPanels}
      />

      <SymbolTargetModal
        open={pendingSymbolRow !== null}
        onClose={closeSymbolTargetModal}
        panelCount={panelElements.length}
        panelSymbols={panelLabels}
        onConfirm={confirmSymbolTarget}
        onSelectedPanelsChange={setSelectedPanels}
        activePanel={effectiveActivePanel}
      />

      {scripting &&
        (() => {
          const panel = (
          <ScriptEditorPanel
            // The active script's own target panel's own candles — `.props.data` reads it straight
            // off that panel's original JSX element the same way `resolvedSymbol` already reads
            // `.props.symbol` above, since (unlike a panel's own *indicator* state, genuinely
            // internal and never reported upward) a panel's own `data` is just the plain prop this
            // workspace itself was given for it in the first place. `undefined` before a target is
            // chosen — the notebook cell-output preview simply has nothing to draw against yet.
            previewData={
              (() => {
                const targetIndex = workspaceScripting.scripts.find((s) => s.id === workspaceScripting.activeScriptId)?.targetPanelIndex;
                return targetIndex !== undefined ? panelElements[targetIndex]?.props.data : undefined;
              })()
            }
            open={workspaceScripting.editorOpen || scriptEditorWindow !== null}
            onRequestDetach={detachScriptEditor}
            detached={scriptEditorWindow !== null}
            onClose={() => workspaceScripting.setEditorOpen(false)}
            // Les copies de la communauté (lecture seule) ne s'ouvrent pas dans l'éditeur.
            scripts={editorScripts}
            scriptVisibility={scriptVisibility}
            activeScriptId={workspaceScripting.activeScriptId}
            setActiveScriptId={workspaceScripting.setActiveScriptId}
            addScript={addWorkspaceScript}
            updateScript={workspaceScripting.updateScript}
            openScriptIds={workspaceScripting.openScriptIds}
            openScript={workspaceScripting.openScript}
            closeScript={workspaceScripting.closeScript}
            drafts={workspaceScripting.drafts}
            setScriptDraft={workspaceScripting.setScriptDraft}
            setScriptParamValue={workspaceScripting.setScriptParamValue}
            resetScriptParamValues={workspaceScripting.resetScriptParamValues}
            saveQuantRun={workspaceScripting.saveQuantRun}
            removeQuantRun={workspaceScripting.removeQuantRun}
            toggleScriptEnabled={workspaceScripting.toggleScriptEnabled}
            runScript={workspaceScripting.runScript}
            stopScript={workspaceScripting.stopScript}
            runOutputs={workspaceScripting.runOutputs}
            panelChoices={scriptPanelChoices}
            onAskScriptDocs={askScriptDocs}
            askScriptDocsNotice={askScriptDocsNotice}
          />
          );
          // Docked in the page, or torn off into a real browser window — one or the other,
          // never both. The window is opened inside the click that asks for it (see
          // detachScriptEditor); from an effect it would land after the gesture and be
          // blocked as a popup.
          return scriptEditorWindow === null ? (
            panel
          ) : (
            <DetachedWindow
              target={scriptEditorWindow}
              title={uiText("Éditeur de script", "Script editor", "Editor de scripts")}
              themeSource={typeof document === "undefined" ? null : (document.querySelector(".lq-root") as HTMLElement | null)}
              onClose={() => setScriptEditorWindow(null)}
            >
              {panel}
            </DetachedWindow>
          );
        })()}
    </div>
  );
}
