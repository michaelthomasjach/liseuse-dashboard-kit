import type { ChartTimeframeTone } from "../marketStateTone";
import type { BarRangeLabels } from "../hooks/useBarRangeSelection";
import type { DepthSnapshot, TapePrint } from "./MarketDepth.interface";
import type { SymbolSearchList } from "./SymbolSearchList.interface";
import type { ReactNode } from "react";
import type { IndicatorLanguage } from "../indicatorLanguage";
import type { ChartMargin } from "../../internal/useChartDimensions";
import type { Candle } from "./Candle.interface";
import type { TrendLineDrawing, OverlayDataPoint } from "./TrendLineDrawing.interface";
import type { Indicator } from "./Indicator.interface";
import type { IndicatorKind } from "./IndicatorKind.interface";
import type { CustomIndicatorDef } from "./CustomIndicatorDef.interface";
import type { ChartCustomWatermark } from "./ChartCustomWatermark.interface";
import type { CommunityIndicatorEntry } from "./CommunityIndicatorEntry.interface";
import type { ChartCustomTool } from "./ChartCustomTool.interface";
import type { ChartCustomToolbar } from "./ChartCustomToolbar.interface";
import type { OverlayDrawingInteraction } from "./OverlayDrawingInteraction.interface";
import type { ChartHeaderAction } from "./ChartHeaderAction.interface";
import type { ChartPaneLayout, ChartTemplate, ChartTemplateMenuSection } from "./ChartTemplate.interface";
import type { TimeframeEntry } from "./TimeframeEntry.interface";
import type { ChartDisplayMode } from "./ChartDisplayMode.interface";
import type { ChartEvent } from "./ChartEvent.interface";
import type { FundamentalDataPoint } from "./FundamentalDataPoint.interface";
import type { SymbolSearchResult } from "./SymbolSearchResult.interface";
import type { SymbolSearchCategory } from "./SymbolSearchCategory.interface";
import type { ChartAlertDraft, ChartAlert } from "./ChartAlertDraft.interface";
import type { ScriptDef } from "./ScriptDef.interface";
import type { ScriptAlertEvent } from "./ScriptAlertEvent.interface";
import type { ChartVisibleRange } from "./ChartVisibleRange.interface";
import type { FutureCandlesSettings, ProjectedCandlesBySymbol } from "../futureCandles";
import type { AiSend, AiServerTool } from "../ai/interfaces/AiMessage.interface";
import type { ChartRangeAskLength, ChartRangeAskRequest } from "./ChartRangeAsk.interface";
import type { ScriptRunOutput } from "../scripting/interfaces/ScriptRunOutput.interface";

/** Option « Notifier sur mon téléphone » de la fenêtre d'alerte (voir `CandlestickChartProps.alertPhoneNotification`). */
export interface AlertPhoneNotificationOption {
  /** Le téléphone est configuré : la case est utilisable. */
  available: boolean;
  /** Libellé de la case (défaut : « Notifier sur mon téléphone »). */
  label?: string;
  /** Message montré quand on clique sur la case grisée (défaut : renseigner d'abord son numéro dans les réglages). */
  unavailableMessage?: string;
  /** Ouvre les réglages où configurer le téléphone ; montre un bouton sous le message. */
  onConfigure?: () => void;
  /** Libellé de ce bouton (défaut : « Ouvrir les réglages »). */
  configureLabel?: string;
}

export interface CandlestickChartProps {
  /** The candles to draw, oldest first. This library has no data source of its own — the app fetches them
   *  and keeps them up to date; every other data prop here (`events`, `fundamentals`,
   *  `symbolSearchResults`) takes the same stance. */
  data: Candle[];
  /** Fixed pixel width. Omitted (default): fills 100% of the parent container's width, like
   *  every other chart in this library — pass a number only to opt out of that. Ignored while
   *  in fullscreen (the toggle always fills the viewport). */
  width?: number;
  /** Fixed pixel height. Default 380. Ignored while in fullscreen (the toggle always fills the
   *  viewport) or when `fillHeight` is set. */
  height?: number;
  /** Measures and fills whatever height the wrapper's own container actually has instead of
   *  `height`'s fixed-pixel default — the same mechanism `fullscreenToggle` already switches to
   *  while active, just driven by this flag instead of that state. `height` alone can't express
   *  "fill the container" itself: passing `height={undefined}` reads identically to omitting the
   *  prop entirely (both fall through to its own 380 default), which is exactly right for a
   *  standalone chart wanting a predictable default size, but wrong for e.g. `ChartWorkspace`,
   *  which needs every panel to actually stretch to fill its own grid cell — hence this separate
   *  flag, which `ChartWorkspace` sets internally rather than relying on `height` to do double
   *  duty. Only meaningful when the wrapper's own parent actually gives it a definite height to
   *  fill (a CSS grid/flex cell, for instance) — otherwise this falls back to the chart's usual
   *  320px measurement floor, same as `fullscreenToggle`'s own mechanism would in that situation.
   *  Default false. */
  fillHeight?: boolean;
  /** Which layout to use, when the screen is not the right thing to ask. `"auto"` (default) takes
   *  the touch layout below a 1500 px window or a 640 px box; `"desktop"` and `"mobile"` pin one or
   *  the other whatever the window — for a chart shown inside a mock-up or a documentation frame.
   *  `ChartWorkspace` passes its own `layout` down to every panel. The settings modal's
   *  "Mise en page" toggle still wins once used. */
  layout?: "auto" | "desktop" | "mobile";
  /** Enables wheel zoom, horizontal drag-to-pan and the zoom shortcuts on the plot. Default false — a
   *  thumbnail or a demo chart usually has nothing to explore. */
  zoomable?: boolean;
  /** Inertie au relâchement d'un glisser rapide du tracé : la plage de dates (et l'axe des prix ou d'un sous-panneau
   *  quand le glisser vertical le déplace) continue un peu sur sa lancée puis ralentit en ~0,5 s. Les graphiques liés
   *  et l'axe des prix automatique suivent comme pendant le glisser ; un nouvel appui, la molette, un pincement, une
   *  touche (réinitialisation du zoom…) ou le bord de la zone de déplacement l'arrêtent net. Rien après un glisser lent
   *  ou un pointeur immobilisé avant de lâcher, ni pour un dessin, une mesure, une sélection ou le choix du départ du
   *  replay ; jamais sous `prefers-reduced-motion`. Défaut true ; false : la vue s'arrête au relâchement. */
  panInertia?: boolean;
  /** Shows the volume pane under the candles. Default false. */
  showVolume?: boolean;
  /** Avec `showVolume` : l'état du panneau de volume à l'ouverture — affiché (défaut), replié, ou masqué (le volume
   *  reste disponible : « Ajouter un indicateur » le remet). `onVolumePaneStateChange` annonce chaque changement
   *  (indicateurs, en-tête du panneau, assistant), pour que l'hôte retienne le choix de l'utilisateur. */
  defaultVolumePaneState?: "expanded" | "collapsed" | "hidden";
  onVolumePaneStateChange?: (state: "expanded" | "collapsed" | "hidden") => void;
  /** Formats a date everywhere a human reads one: the date axis, the hover badge, a drawing's own labels.
   *  Defaults to day, short month and year in `locale` ("01 juin 2026"). */
  formatDate?: (d: Date) => string;
  /** BCP 47 locale of the default date format (when `formatDate` is not given). Default `"fr-FR"`. */
  locale?: string;
  /** Langue des noms d'indicateurs (liste des indicateurs, légende, panneaux, réglages, figures de « Détection de
   *  bougies ») : `"fr"`, `"en"` ou `"es"`. Les noms techniques (MACD, RSI, ATR, VWAP, Ichimoku…) restent tels quels.
   *  Absente : la langue de `locale`, sinon le français. Une seule langue par page : tous les graphiques la partagent. */
  indicatorLanguage?: IndicatorLanguage;
  /** Formats a price everywhere one is read: the price axis, the header, drawing labels. Defaults to two
   *  decimals. */
  formatPrice?: (v: number) => string;
  /** Formats a volume: the volume pane's own axis and the header. Defaults to compact notation (12k, 3.4M). */
  formatVolume?: (v: number) => string;
  /** Shows a fullscreen toggle button in the header ("Focus fenêtre active"). Default true. */
  fullscreenToggle?: boolean;
  /** Bouton appareil photo dans l'en-tête (capture du graphique). Défaut true ; `ChartWorkspace` le retire, son rail
   *  de droite en porte un pour tout l'espace de travail. */
  captureButton?: boolean;
  /** Nom du symbole en filigrane au fond du graphique, et son opacité (0–1). Réglable dans les paramètres du
   *  graphique ; `onWatermarkChange` pour l'enregistrer. Défaut : masqué, opacité 0,08, taille 100 (% de la taille par défaut). */
  defaultWatermark?: { visible: boolean; opacity: number; size?: number };
  onWatermarkChange?: (watermark: { visible: boolean; opacity: number; size?: number }) => void;
  /** Filigrane personnalisé : un texte (contenu, taille, couleur, opacité, gras) et / ou une image (réduite à 800 px et
   *  ~150 ko), placés à la souris sur le panneau des prix (positions en fraction du panneau). Réglé dans Paramètres
   *  système → Filigrane ; `onCustomWatermarkChange` pour l'enregistrer. Distinct de `defaultWatermark` (le symbole) :
   *  les deux s'affichent ensemble. */
  defaultCustomWatermark?: ChartCustomWatermark;
  onCustomWatermarkChange?: (watermark: ChartCustomWatermark) => void;
  /** Page « Filigrane » des paramètres système (filigrane personnalisé). Défaut vrai ; faux : ni la page ni le
   *  filigrane personnalisé enregistré. */
  customWatermarkSettings?: boolean;
  /** Ligne d'informations en haut à gauche (symbole, type de bougies, OHLC) masquée — clic droit « Masquer ces
   *  informations », réglage aussi dans les paramètres. `onSymbolInfoHiddenChange` pour l'enregistrer. */
  defaultSymbolInfoHidden?: boolean;
  /** Séparateurs de jours (outil du rail de gauche) et leurs réglages ; `onDaySeparatorsChange` pour les garder. */
  /** Alertes de prix tenues par l'application (ex. surveillées par un serveur) : lignes pointillées avec leur libellé,
   *  distinctes des dessins et sans poignée. */
  priceAlertLines?: import("../render/drawPriceAlertLines").PriceAlertLine[];
  defaultDaySeparators?: Partial<import("../daySeparators").DaySeparatorSettings>;
  onDaySeparatorsChange?: (settings: import("../daySeparators").DaySeparatorSettings) => void;
  onSymbolInfoHiddenChange?: (hidden: boolean) => void;
  /** Légende du panneau Volume (nom, valeur) masquée — clic droit sur le volume « Masquer la légende du volume » ;
   *  masquée, l'en-tête se réduit à une poignée qui la réaffiche. `onVolumeLegendHiddenChange` pour l'enregistrer. La
   *  légende d'un indicateur, elle, est gardée avec l'indicateur (`Indicator.legendHidden`, via `onIndicatorsChange`). */
  defaultVolumeLegendHidden?: boolean;
  onVolumeLegendHiddenChange?: (hidden: boolean) => void;
  /** Reçoit le pont des outils de l'assistant de ce graphique (définitions + exécution), pour un autre pilote que
   *  l'assistant intégré — un serveur MCP par exemple —, puis `null` au démontage. Voir `ChartToolBridge`. Dans un
   *  `ChartWorkspace`, passez-le à l'espace de travail : il le donne au graphique au premier plan. */
  onToolBridge?: (bridge: import("../ai/chartToolBridge").ChartToolBridge | null) => void;
  /** Les bougies d'un autre symbole, pour les outils de comparaison de l'assistant (et du pont `onToolBridge`) :
   *  `mesurer_la_performance` et `creer_un_indice_ratio`. Appelée avec le ticker demandé et l'unité de temps de ce
   *  graphique ; rend les bougies, les plus anciennes d'abord (ou une promesse). La bibliothèque n'a pas de source de
   *  données : sans cette prop, ces outils se rabattent sur `onAddSymbolOverlay` (clôtures et, s'il les fournit,
   *  ouvertures, plus hauts et plus bas), et sans l'une ni l'autre ils ne sont pas proposés. */
  loadSymbolCandles?: (symbol: string, timeframe: string | undefined) => Candle[] | Promise<Candle[]>;
  /** Le symbole qui, chez l'application, affiche « numérateur / dénominateur » — un symbole personnalisé calculé par
   *  elle, par exemple `(a, b) => \`${a}/${b}\``. Rend null quand elle ne sait pas le faire. Permet à l'outil
   *  `creer_un_indice_ratio` d'ouvrir l'indice comme un vrai symbole (sur ce graphique via `onSymbolSelect`, ou dans
   *  une fenêtre de plus d'un `ChartWorkspace`) ; sans elle, l'indice ne peut qu'être calculé ici et superposé
   *  (comparaison de symboles, avec `loadSymbolCandles` ou `onAddSymbolOverlay`). */
  ratioSymbol?: (numerator: string, denominator: string) => string | null;
  /** Posé par `ChartWorkspace` sur son graphique au premier plan : ce que l'assistant (et le pont `onToolBridge`)
   *  peut faire de l'espace de travail — le découper en fenêtres et donner un symbole à chacune (outils
   *  `comparer_cote_a_cote` et `creer_un_indice_ratio`). Inutile de le passer soi-même. */
  aiWorkspace?: import("../ai/interfaces/AiWorkspaceControls.interface").AiWorkspaceControls;
  /** Posé par `ChartWorkspace` sur chacune de ses fenêtres (usage interne) : reçoit de quoi lire le contexte de
   *  l'assistant de cette fenêtre, puis `null` au démontage — les outils de l'assistant et du pont agissent ainsi sur
   *  la fenêtre active, pas seulement sur celle au premier plan. */
  onAiContext?: (get: (() => import("../ai/interfaces/AiChartContext.interface").AiChartContext) | null) => void;
  /** Controls the fullscreen toggle from outside instead of it managing its own state — pairs with
   *  `onFullscreenChange` below. `ChartWorkspace` sets both so only one panel can be "focused" at a
   *  time (all its panels share one piece of state, so focusing a new one supersedes whichever had
   *  it before); a standalone chart has no reason to and keeps its self-contained internal state
   *  instead (see `useFullscreen`). */
  isFullscreen?: boolean;
  /** Fired on every entry into and exit from fullscreen, including one triggered by Escape rather than by
   *  the toggle — so a caller mirroring this in its own state never drifts out of sync with it. */
  onFullscreenChange?: (value: boolean) => void;
  /** Controls the chart-settings modal from outside instead of it managing its own state — pairs
   *  with `onSettingsOpenChange` below, exactly as `isFullscreen`/`onFullscreenChange` do just
   *  above, and only takes effect when that callback is given. Normally the modal opens from
   *  inside the chart (double-click the symbol/chart-type label, or the plot's own right-click
   *  menu); a caller needs this when neither gesture is available, which is the mobile layout's
   *  case — `ChartWorkspace` opens the focused panel's settings from a button in its own bottom
   *  toolbar there, since a phone has no double-click and no right-click. */
  settingsOpen?: boolean;
  /** Fired whenever the chart-settings modal opens or closes, from any of the ways it can. */
  onSettingsOpenChange?: (open: boolean) => void;
  /** Bouton rouge fixé en bas de la fenêtre des paramètres du graphique (sur écran étroit) : `label` et l'action, appelée
   *  après la fermeture de la fenêtre. `ChartWorkspace` le pose sur téléphone quand l'application lui donne `onExit`. */
  settingsExit?: { label: string; onExit: () => void };
  /** « Quitter le graphique » en dernière entrée du menu du clic droit ; absente sans elle. */
  menuExit?: { label: string; onExit: () => void };
  /** Whether the enclosing workspace currently covers the viewport — pairs with
   *  `onToggleWorkspaceFullscreen` below. */
  workspaceFullscreen?: boolean;
  /** Given by `ChartWorkspace` on its mobile layout only: the side rail that holds the workspace's
   *  own fullscreen button is hidden there, so the bottom tools row carries the same button (same
   *  action, same state) instead. A standalone chart leaves it unset and the row shows no such
   *  button. */
  onToggleWorkspaceFullscreen?: () => void;
  /** Bouton « Agrandir la fenêtre » / « Revenir aux fenêtres » en haut à droite du tracé. `ChartWorkspace` le pose sur
   *  téléphone quand la grille a plusieurs fenêtres (elle y garde la même disposition que sur ordinateur) ; sur
   *  ordinateur, le bouton vient de l'en-tête unique. Un graphique seul le laisse non défini. */
  panelExpandButton?: boolean;
  /** Shows a header button that swaps the whole chart body for `SeasonalityView` — the average
   *  cumulative return through a reference year, aggregated across `data`'s own historical years
   *  (see `computeSeasonality` in `internal/seasonality.ts`, kept independent of this component on
   *  purpose). A dedicated small header (symbol name + a "back" button) replaces the normal one
   *  while active, for a clear, unambiguous way back to the regular chart — rather than trying to
   *  keep the regular header's own timeframe/display-mode/indicator controls both visible and
   *  meaningful over a view none of them actually apply to. Default false. */
  seasonality?: boolean;
  /** Historique utilisé par la vue Saisonnalité à la place des bougies affichées, chargé à chaque ouverture de la vue
   *  (« Chargement de l'historique… » en attendant). La saisonnalité se calcule sur des séances journalières et des
   *  années entières : en 5 minutes ou en 1 heure, les bougies du graphique ne couvrent que quelques semaines ; le
   *  site y charge l'historique journalier complet du symbole. Sans lui, la vue prend `data`, regroupée par jour.
   *  Un échec revient à `data`. */
  loadSeasonalityData?: () => Promise<Candle[]>;
  /** Pays du symbole pour la vue Saisonnalité (code ISO à deux lettres, « EU » pour la zone euro, « WORLD » ou rien
   *  pour un actif mondial) : le filtre d'années y propose les élections de ce pays et de sa région en plus de celles
   *  des États-Unis (CAC 40 → France, Union européenne, États-Unis), et les cycles de la BCE pour la zone euro. */
  seasonalityCountry?: string | null;
  /** Shows a header button that arms "bar replay": moving the pointer over the chart dims
   *  everything to its right, a click freezes that point as a cutoff — hiding everything past it
   *  (candles, volume, indicators) without moving anything still visible — and swaps the button
   *  for Lecture/Pause/Vitesse/Quitter le replay controls to step through the hidden history one
   *  candle at a time. See `useReplayState.ts`'s own doc for why this is a pure visual cover
   *  rather than a `data` truncation. Only what derives from the candles (candles, volume, indicators) is hidden
   *  past the cutoff: drawings — the user's own and `overlayDrawings` — stay visible over it, and can be drawn there.
   *  The « Replay » button opens two options: pick the start point on the chart, or « Au hasard », which starts the replay at a random past instant
   *  (enough history before it for indicators, enough after it to replay) — no cutoff picked by hand, so no
   *  anchoring bias. Default false. */
  replay?: boolean;
  /** Marque d'un instant passé, comme la lecture d'une idée sur TradingView : une ligne verticale au bord droit de la
   *  dernière bougie à cette date (ou avant), et un fond teinté de la ligne jusqu'à l'axe des prix, sur toute la
   *  hauteur du graphique. Sert à montrer « ce qui s'est passé depuis » (scénario posté, puis séances suivantes).
   *  `color` : couleur CSS de la ligne et du fond (teinté à 12 %), par défaut l'accent du thème. Absent : rien. */
  timeMarker?: { date: Date; color?: string } | null;
  /** Called whenever the replay cutoff changes — on the click that sets it, on every step (arrow keys, Lecture) and
   *  with `null` when the replay ends — with the date of the last candle still visible. Lets the app recompute
   *  everything it derives from the candles (signals, statistics, panels outside the chart) as of that instant,
   *  while `data` itself stays complete (the replay is a visual cover over the chart). */
  onReplayChange?: (cutoff: Date | null) => void;
  /** Replay driven by another chart (ChartWorkspace: all open charts replay together). Each new `seq` moves this
   *  chart's replay to the last candle at or before `time` (ms), or ends it when `time` is null. */
  syncedReplay?: { time: number | null; seq: number };
  /** Fires when the user moves this chart's replay (start, step, play, date, exit) — never for a move that only
   *  mirrored `syncedReplay`. `time` is the last revealed candle's date in ms, or null once the replay ends. */
  onReplaySync?: (time: number | null) => void;
  /** Shows a left-docked toolbar for drawing annotations directly on the chart (currently: trend line). Default false. */
  drawingTools?: boolean;
  /** Uncontrolled initial set of trend-line drawings. */
  defaultDrawings?: TrendLineDrawing[];
  /** Fires whenever a drawing is added, moved, or edited. */
  onDrawingsChange?: (drawings: TrendLineDrawing[]) => void;
  /** Outil « Bougies futures » de la barre de gauche (catégorie Projections) : bougies ajoutées après la dernière,
   *  par symbole, pour voir réagir les indicateurs. État contrôlé : l'objet complet, une liste de segments par symbole
   *  (clé : `symbol`, `""` sans symbole) ; chaque segment (`FutureCandlesSegment`) est un ajout, dans l'unité où il a
   *  été dessiné : `{ unit, tf?, c: [[date ms, ouverture, haut, bas, clôture, volume | null], …] }`. Sérialisable en JSON
   *  tel quel ; `sanitizeProjectedCandles` relit prudemment un état venu d'une base. Affichées dans toute unité de temps
   *  (regroupées en unité plus grande — la part tombant dans la bougie en cours y est fusionnée —, découpées en unité plus
   *  petite), selon les séances apprises sur `data`. Absent : état interne (voir `defaultProjectedCandles`). */
  projectedCandles?: ProjectedCandlesBySymbol;
  /** État de départ des bougies futures en mode non contrôlé, gardé ensuite en mémoire (changements d'unité de temps et
   *  de symbole compris). */
  defaultProjectedCandles?: ProjectedCandlesBySymbol;
  /** Appelé à chaque ajout, retrait ou effacement de bougies futures (Ctrl+Z / Ctrl+Y compris) avec l'objet complet de
   *  tous les symboles et le symbole concerné : de quoi l'enregistrer (par compte) et le rendre via `projectedCandles`. */
  onProjectedCandlesChange?: (next: ProjectedCandlesBySymbol, symbol: string) => void;
  /** Réglages de l'outil « Bougies futures », contrôlés : aléa (`randomness`, 0–100 %), plus forte baisse et hausse par
   *  bougie (`minChangePct` −50…−0,01, `maxChangePct` 0,01…50), mèches (`wickPct`, 0–300 % de l'amplitude moyenne des
   *  20 dernières bougies réelles), variation du volume (`volumeVariationPct`, 0–100 %) et graine de l'aléa (`seed`).
   *  Toute valeur est bornée. Absent : réglages internes (voir `defaultFutureCandlesSettings`). */
  futureCandlesSettings?: Partial<FutureCandlesSettings>;
  /** Réglages de départ de l'outil « Bougies futures » en mode non contrôlé. */
  defaultFutureCandlesSettings?: Partial<FutureCandlesSettings>;
  /** Appelé à chaque changement des réglages de l'outil (fenêtre des réglages, « Nouveau tirage ») avec les réglages
   *  complets et bornés, à enregistrer et à rendre via `futureCandlesSettings` ou `defaultFutureCandlesSettings`. */
  onFutureCandlesSettingsChange?: (settings: FutureCandlesSettings) => void;
  /** Hides every user drawing (same as the eye button of the tools rail) without deleting any — controlled from
   *  outside when set: a product can tie it to its own "show my drawings" switch. The eye button still works and
   *  reports through `onDrawingsHiddenChange`. Overlay drawings (`overlayDrawings`) are not affected. */
  drawingsHidden?: boolean;
  onDrawingsHiddenChange?: (hidden: boolean) => void;
  /** Option de la barre d'outils de gauche « Dessins et indicateurs propres à l'unité de temps » :
   *  active, un dessin ou un indicateur ajouté sur une unité de temps n'apparaît que sur celle-ci
   *  (chacun retient la sienne à sa création, voir `TrendLineDrawing.timeframe` et
   *  `Indicator.timeframe`) ; ceux sans unité (plus anciens, ou posés par l'hôte) restent partout.
   *  Rien n'est supprimé : revenir sur l'unité les remontre. Valeur de départ (défaut false) ;
   *  `onTimeframeScopedChange` annonce chaque bascule, pour que l'hôte la retienne. */
  defaultTimeframeScoped?: boolean;
  onTimeframeScopedChange?: (scoped: boolean) => void;
  /** « Masquer les libellés » (bouton de la barre de gauche, au-dessus de l'affichage par unité de temps) : les
   *  étiquettes des indicateurs (sommets, stops, niveaux, zones, divergences…) et les libellés des dessins (unité de
   *  temps, étiquettes de figures, texte posé sur une ligne) ne sont plus dessinés ; courbes et dessins restent. Les
   *  dessins faits de texte (texte, note, bulle…) gardent le leur. Valeur de départ (défaut false) ;
   *  `onLabelsHiddenChange` annonce chaque bascule, pour que l'hôte la retienne ; le bouton n'apparaît que s'il est passé. */
  defaultLabelsHidden?: boolean;
  onLabelsHiddenChange?: (hidden: boolean) => void;
  /** Every alert attached to a drawing (via `drawingId`) or an indicator directly (`drawingId`
   *  null, `conditionIndicatorId` set — see `ChartAlertDraft`'s own doc) — entirely caller-owned,
   *  same stance as `drawings`/`indicators`, this library never stores, evaluates, or fires one
   *  itself. Drives the bell icon's active state on the floating drawing toolbar and each
   *  indicator's own legend row, and which alerts `AlertListModal` shows for a given target.
   *  Omit (or pass an empty array) to show every bell in its plain, no-alert state. */
  alerts?: ChartAlert[];
  /** Fires when "Créer" is clicked in the alert-creation modal (opened from the floating drawing
   *  toolbar's own bell button, itself shown while a drawing tool is active or an existing
   *  drawing is selected, or an indicator's own legend-row bell). The library only ever collects
   *  the form into a `ChartAlertDraft` and hands it here — same "caller owns the data" stance as
   *  `drawings`/`indicators` — it never stores, evaluates, or fires an alert itself. */
  onCreateAlert?: (alert: ChartAlertDraft) => void;
  /** Fires when "Enregistrer" is clicked while editing an existing alert (see `alerts`) — same
   *  "caller owns the data" stance as `onCreateAlert`, this only reports the intent; applying the
   *  patch to the caller's own `alerts` array is up to whatever this does. */
  onUpdateAlert?: (id: string, alert: ChartAlertDraft) => void;
  /** Fires when an alert is deleted, from either `AlertListModal`'s own trash button or the
   *  edit-alert form's own "Supprimer" — same "caller owns the data" stance as `onCreateAlert`. */
  onDeleteAlert?: (id: string) => void;
  /** Options for the alert modal's own "Son" (sound) picker — this library ships no audio assets,
   *  so it's purely a label picker, never actually played. Defaults to a small built-in list. */
  alertSoundOptions?: { value: string; label: string; group?: string }[];
  /** Plays the given sound option's own value — the create-alert modal's "Son" field shows a
   *  play button next to it only while this is provided (the library ships no audio assets of
   *  its own, see AlertCreateModal's own doc, so there's nothing to play without it). */
  onPlaySound?: (value: string) => void;
  /** Case « Notifier sur mon téléphone » de la fenêtre d'alerte (création et modification) ; absente sans cette prop.
   *  `available` : le téléphone de l'utilisateur est configuré chez l'hôte. Sinon la case est grisée et un clic dessus
   *  affiche `unavailableMessage` (par défaut : renseigner d'abord son numéro dans les réglages du compte), avec un
   *  bouton `configureLabel` quand `onConfigure` est fourni (ouvrir ces réglages). La case cochée donne
   *  `notifyPhone: true` dans l'alerte remise à `onCreateAlert` / `onUpdateAlert` : l'envoi revient à l'hôte. */
  alertPhoneNotification?: AlertPhoneNotificationOption;
  /** Shows a header button that opens the technical-indicator picker (SMA, EMA, WMA…) and the
   *  active-indicator legend in the plot's top-left corner. Default false. */
  showIndicators?: boolean;
  /** Uncontrolled initial set of technical indicators. */
  defaultIndicators?: Indicator[];
  /** Fires whenever an indicator is added, edited, or removed. */
  onIndicatorsChange?: (indicators: Indicator[]) => void;
  /** The library's own built-in catalog (moving averages, oscillators, the eight fundamentals…)
   *  covers a fixed, closed set — this is the open-ended escape hatch for anything else: a
   *  fundamentals metric beyond those eight (gross margin, dividend yield, income tax…), a
   *  proprietary score, any other "one number per reporting date" series. Each entry shows up in
   *  the "Ajouter un indicateur" picker exactly like a built-in one, grouped by its own `section`
   *  — see `CustomIndicatorDef`'s own doc for the full shape (`{ id, label, section, type: "overlay"
   *  | "own", draw: "line" | "area" | "histogram", data: [{ date, value }] }`). */
  customIndicators?: CustomIndicatorDef[];
  /** Onglet « Communauté » de « Ajouter un indicateur » : les indicateurs partagés que l'application propose (voir
   *  `CommunityIndicatorEntry`) — des indicateurs intégrés (`kind`, ex. « rangeDetection ») et les scripts d'indicateur
   *  des autres membres (`script`, ajoutés en lecture seule ; il faut alors que le graphique reçoive `scripts`, ce que
   *  fait `ChartWorkspace`). Fournie (même vide), l'onglet apparaît, et les indicateurs intégrés marqués « communauté »
   *  (`IndicatorCatalogEntry.community`) ne sont proposés que s'ils y figurent ; absente, pas d'onglet, et ces
   *  indicateurs sont rangés dans leur catégorie de repli. */
  communityIndicators?: CommunityIndicatorEntry[];
  /** Types d'indicateurs intégrés à ne pas proposer (onglet « Indicateurs » de la recherche, bascule automatique,
   *  assistant) : un indicateur pas encore ouvert à tous, ou retiré d'une offre. Ceux déjà sur le graphique restent
   *  affichés. */
  hiddenIndicatorKinds?: IndicatorKind[];
  /** App-defined tools appended to the tools rail (see `ChartCustomTool`): one click arms a tool, the next click on
   *  the chart reports its price/date to that tool's `onPlace`. Requires `drawingTools`. */
  customTools?: ChartCustomTool[];
  /** Barres d'outils personnalisées (voir `ChartCustomToolbar`) : clic droit sur les prix → « Ajouter une toolbar
   *  personnalisée ». Son « + » y pose des outils de dessin du rail et d'autres actions (aimant, masquer les dessins,
   *  zoom, mesure, capture, replay, unités de temps, indicateurs — favoris d'abord…) ; clic droit sur un outil pour le
   *  déplacer ou le retirer. Elle se déplace par sa poignée ou son fond et s'aimante aux bords du tracé (horizontale
   *  en haut et en bas, verticale à gauche et à droite). Fermée par sa croix, elle reste enregistrée et se rouvre par
   *  le sous-menu « Toolbars personnalisées » du clic droit (Afficher / Masquer, Renommer, Supprimer). Faux : ni barres
   *  ni entrées de menu (fonction hors de l'offre du compte, par exemple). Défaut vrai. */
  showCustomToolbars?: boolean;
  /** Barres d'outils personnalisées de départ, lues au montage (non contrôlé). */
  defaultCustomToolbars?: ChartCustomToolbar[];
  /** Appelé à chaque changement des barres personnalisées (création, outils, placement en fin de glisser, nom,
   *  affichage, suppression), avec la liste à jour : de quoi l'enregistrer et la rendre via `defaultCustomToolbars`. */
  onCustomToolbarsChange?: (toolbars: ChartCustomToolbar[]) => void;
  /** App-owned drawings, render-only and always in sync with this prop (no remount needed when they change): never
   *  part of the user's own drawings, never reported by `onDrawingsChange`, and invisible to the pointer. For levels
   *  the app computes (a stop, a target, a zone…) that must follow live data without resetting zoom/pan. */
  overlayDrawings?: TrendLineDrawing[];
  /** Overlay drawings the user may drag vertically and/or delete (see `OverlayDrawingInteraction`): the chart reports
   *  the move or the delete, the app updates `overlayDrawings`. Unlisted overlay drawings stay invisible to the
   *  pointer. */
  overlayInteractions?: OverlayDrawingInteraction[];
  /** App-defined buttons in the top bar (see `ChartHeaderAction`), after the built-in pickers — e.g. one per
   *  forecasting model the app can run on this chart. */
  headerActions?: ChartHeaderAction[];
  /** Empty candle slots kept to the right of the last candle, as part of the plot (not somewhere to pan to) —
   *  room for an app's own projection into the future (e.g. `overlayDrawings` extending past the last date, which
   *  are positioned by extrapolating the average candle spacing). Combined with any projecting indicator's own
   *  room (the larger wins). Default 0. */
  futureBars?: number;
  /** Shows a Save button plus a templates dropdown at the right edge of the header — captures
   *  the *indicator/pane* layout (which indicators, their own settings, pane order, pane
   *  height, the Volume pane's own position/collapse state, and the scripts shown on the chart with their inputs —
   *  applying one replaces exactly that state, removing whatever it does not hold), not drawings or display/timeframe
   *  settings, as a named, reloadable `ChartTemplate`. The Save button opens a "name this
   *  template" modal only the first time (no template active yet); every save after that
   *  overwrites the active one directly, no modal. La fenêtre du nom liste les modèles existants : en choisir un (ou
   *  retaper son nom, casse et espaces autour ignorés) fait passer le bouton de « Enregistrer sous » à « Enregistrer »,
   *  qui demande confirmation puis écrase ce modèle (même id, même place, statut actif ou de démarrage gardé ; le
   *  changement passe par `onTemplatesChange` comme les autres). Loading a different template while the
   *  current layout has unsaved changes (including never having saved at all) offers to save
   *  first rather than silently discarding it. Default false. */
  showTemplates?: boolean;
  /** Entrées de l'application dans la liste du bouton « Modèles enregistrés » (le dossier de l'en-tête), sous les
   *  modèles enregistrés : une rubrique titrée chacune (ex. des réglages prédéfinis du graphique). Chaque entrée a un
   *  libellé, une coche quand elle est le choix en cours (`active`), peut être grisée avec un motif au survol
   *  (`disabled`, `disabledReason`), et appelle `onSelect` au clic. Données sans `showTemplates`, seul le dossier
   *  s'affiche, avec ces rubriques (ni bouton Enregistrer, ni modèles). Absent ou vide : rien de plus. */
  templateMenuSections?: ChartTemplateMenuSection[];
  /** The resting order book over time, and the executions that printed against it.
   *
   *  **This library ships neither and cannot invent either.** A depth feed is a subscription a host
   *  has or does not have, and deriving one from candles would produce a picture that looks exactly
   *  like a real liquidity map while being a drawing of the volume bar it came from. Absent, every
   *  script asking for them is told they are unavailable and simply draws nothing.
   *
   *  Both are bound to this chart's own bars before any script sees them (see `bindDepthToBars`),
   *  so the heat map's time resolution is the chart's bar resolution — a feed publishing ten
   *  snapshots inside one bar contributes ten observations to that bar's column, not ten columns. */
  depth?: DepthSnapshot[];
  tape?: TapePrint[];
  /** Uncontrolled initial list of saved templates. */
  defaultTemplates?: ChartTemplate[];
  /** Fires whenever a template is saved (new or overwritten) or deleted. */
  onTemplatesChange?: (templates: ChartTemplate[]) => void;
  /** Le modèle que le graphique reflétait (rendu par `onActiveTemplateChange`), repris au chargement : l'icône
   *  « Enregistrer » sait alors si l'état affiché diffère encore de ce modèle, et « Enregistrer » le réécrit sans
   *  redemander de nom. Ignoré s'il n'est plus dans `defaultTemplates`. */
  defaultActiveTemplateId?: string | null;
  /** Appelé quand le modèle actif change (enregistré, appliqué, supprimé : `null`). */
  onActiveTemplateChange?: (id: string | null) => void;
  /** « Modèle au démarrage », choisi dans la liste des modèles : appliqué à l'ouverture du graphique quand
   *  `applyStartupTemplate` le permet. Ignoré s'il n'est plus dans `defaultTemplates`. */
  defaultStartupTemplateId?: string | null;
  /** Appelé quand le modèle au démarrage est choisi ou retiré (`null`), ou quand ce modèle est supprimé. */
  onStartupTemplateChange?: (id: string | null) => void;
  /** Applique le modèle au démarrage au montage du graphique. Défaut `true`. Un hôte qui garde le dernier état du
   *  graphique (indicateurs, scripts, volume, panneaux) passe `false` quand il a un état gardé pour ce graphique : ce
   *  dernier état prime alors, et le modèle au démarrage ne sert qu'à un graphique jamais modifié. */
  applyStartupTemplate?: boolean;
  /** Ordre et hauteurs des panneaux à l'ouverture (rendus par `onPaneLayoutChange`) : le dernier état retrouvé au
   *  rechargement, avec `defaultIndicators` et `defaultVolumePaneState`. */
  defaultPaneLayout?: Partial<ChartPaneLayout>;
  /** Appelé quand l'ordre ou la hauteur d'un panneau change (glisser, modèle, annulation). */
  onPaneLayoutChange?: (layout: ChartPaneLayout) => void;
  /** How many of the most recent candles are visible when the chart first mounts (applied once,
   *  as an initial zoom/pan — the user can still zoom/pan freely afterward). `undefined`/0/a
   *  value ≥ `data.length` shows the whole dataset, same as before this prop existed. Default 500. */
  initialVisibleCandles?: number;
  /** Plage de dates à montrer à l'ouverture, à la place de `initialVisibleCandles` : pour un hôte qui
   *  retrouve la vue où l'utilisateur avait laissé le graphique (enregistrée depuis
   *  `onVisibleRangeChange`, par exemple après un rechargement de la page). Lue au moment où la vue
   *  initiale s'applique — au montage, et de nouveau à chaque changement de `viewResetKey` (passer
   *  alors la plage enregistrée pour le nouveau symbole ou la nouvelle unité de temps). Calée par date
   *  sur les bougies, comme `syncedVisibleRange` ; une plage hors des données (ou absente) laisse
   *  `initialVisibleCandles` s'appliquer. */
  initialVisibleRange?: ChartVisibleRange | null;
  /** Re-applies the initial view (`initialVisibleCandles`, Y axis back to auto-fit) whenever this value
   *  changes — for a host that swaps `data` in place (timeframe or symbol switch) instead of remounting
   *  the chart, which would also drop fullscreen, drawings, indicators and panel sizes. Pass a value
   *  that changes together with the new `data` (e.g. `${symbol}|${timeframe}` once it has loaded).
   *  Undefined: the initial view is applied only once, at mount, as before this prop existed. */
  viewResetKey?: string | number;
  /** Starting height of every expanded sub-pane (volume, and each "own"-pane indicator such as
   *  RSI/MACD), as a fraction of the plot's own bounded height — before any manual resize, which
   *  still works as usual. Clamped to the drag-to-resize bounds (0.08–0.6). Default 0.22. Lower it
   *  to give the price pane more room when several sub-panes are shown at once. */
  defaultPaneHeightFraction?: number;
  /** When true, the price axis continuously auto-fits to the min/max of whatever candles are
   *  currently visible on the X axis (recalculated on every pan/zoom), instead of a single
   *  static domain sized to the whole dataset — until the user manually zooms/pans the Y axis
   *  themselves (wheel or drag on the axis, or dragging the plot vertically), at which point
   *  auto-fit stops so their adjustment isn't immediately overwritten. Clicking "Réinitialiser
   *  le zoom" re-engages it. Default true. Also toggleable live from the chart-settings modal
   *  (double-click the symbol/chart-type label, top-left of the price plot) — that toggle owns
   *  an internal copy seeded from this prop, same uncontrolled pattern as `drawings`/
   *  `indicators`, reported back via `onYAutoScalingChange`. */
  YAutoScaling?: boolean;
  /** Fired when price auto-scaling turns on or off. It also turns off implicitly the moment the axis is
   *  dragged by hand, which this reports too. */
  onYAutoScalingChange?: (value: boolean) => void;
  /** Horaires étendus (true) ou séance régulière (false) du symbole : bouton « ETH » / « RTH » du coin des axes, à gauche
   *  de « A ». Contrôlé : le graphique n'en fait rien lui-même, l'application recharge ses bougies et son cours selon le
   *  choix. Le bouton n'apparaît qu'avec `onExtendedHoursChange`. */
  extendedHours?: boolean;
  /** Choix de l'utilisateur au bouton « ETH » / « RTH » du coin des axes (absent : pas de bouton). */
  onExtendedHoursChange?: (extended: boolean) => void;
  /** Séance de cotation du symbole, heures locales de sa place dans son fuseau (une `MarketSession` convient) : le
   *  type de graphique TPO et l'indicateur TPO font un profil par séance (séance régulière d'une action ; 24 h,
   *  `alwaysOpen`, pour une cryptomonnaie ; 17:00 → 17:00 New York pour une devise, `open` ≥ `close` voulant dire que
   *  la séance commence la veille), avec la première lettre à l'ouverture et l'Initial Balance sur la première heure.
   *  Les bougies hors séance n'entrent dans aucun profil. Absent : un profil par jour calendaire (heure du navigateur). */
  tradingSession?: import("../chartModes").TpoTradingSession;
  /** Couleurs des bougies et du volume, onde du dernier cours, zones rayées : réglages de départ
   *  (lus au montage), et chaque changement fait dans les paramètres du graphique, pour les
   *  enregistrer (par compte, par exemple). */
  defaultAppearance?: import("../hooks/useChartAppearance").ChartAppearanceSettings;
  /** Valeurs par défaut des réglages de l'application (toile, couleurs…) : « Réinitialiser » d'un sélecteur de couleur
   *  des paramètres y revient. Absent : la couleur du thème. */
  chartStyleDefaults?: Partial<import("../chartStyle").ChartStyleSettings>;
  onAppearanceChange?: (settings: import("../hooks/useChartAppearance").ChartAppearanceSettings) => void;
  /** Derniers styles des dessins, par outil (clé : `lineType` du dessin, « trendline » pour une ligne libre) : quand
   *  l'utilisateur change la couleur, l'épaisseur, le trait, le remplissage… d'un dessin, le prochain dessin du même
   *  outil reprend ces réglages (comme TradingView). Valeur de départ, lue au montage ; sans elle, la mémoire dure le
   *  temps du composant. */
  defaultDrawingStyles?: import("../hooks/useLastDrawingStyles").DrawingStylesByTool;
  /** Appelé à chaque changement de ces derniers styles, avec l'ensemble à jour : de quoi les enregistrer (par compte,
   *  par exemple) et les rendre via `defaultDrawingStyles`. */
  onDrawingStylesChange?: (styles: import("../hooks/useLastDrawingStyles").DrawingStylesByTool) => void;
  /** Outil « Émojis » de la barre de dessin : émojis récemment choisis (le plus récent en tête, 24 au plus), pour la
   *  rangée « Récemment utilisés » du sélecteur. Repris quand leur contenu change (réglages chargés après coup). Le
   *  kit ne les enregistre nulle part : sans `onRecentEmojisChange`, ils durent le temps du composant. */
  recentEmojis?: readonly string[];
  /** Bouton « Émojis » de la barre de dessin (sous « Texte et notes »). Défaut : `true` ; `false` le retire (offre qui
   *  ne l'inclut pas, par exemple). Les émojis déjà posés restent dessinés. */
  emojiTool?: boolean;
  /** Outil « Bougies futures » de la barre de dessin (catégorie Projections). Défaut : `true` ; `false` le retire
   *  (offre qui ne l'inclut pas, par exemple) : ni dans la barre de gauche, ni dans les barres personnalisées, ni au
   *  clic droit, et les bougies futures déjà enregistrées (`projectedCandles`) ne sont ni affichées ni prises dans les
   *  indicateurs — elles restent dans l'état, et reviennent si l'outil est rendu. */
  futureCandlesTool?: boolean;
  /** « Dessiner à main levée » (avec `drawingTools`) : sans outil armé, un appui maintenu ~1/3 s presque immobile sur
   *  la zone des prix (souris ou doigt) arme un tracé libre ; au relâchement, le tracé est reconnu et remplacé par le
   *  dessin qu'il évoque — ligne de tendance, horizontale (accrochée à la mèche proche), verticale, demi-droite (trait
   *  qui finit sur l'axe des prix), rectangle, ellipse, triangle, retracement de Fibonacci (baisse-hausse-baisse),
   *  flèche coudée (ligne brisée), ligne fléchée (petit crochet au bout). Un gribouillis serré sur un dessin l'efface.
   *  Tab (ou un toucher sur l'étiquette) passe à l'interprétation suivante, Échap supprime le dessin créé ; tout passe
   *  par l'annulation habituelle. Un appui bref garde le défilement. Coupé pendant le replay, avec un outil armé
   *  (« Bougies futures » compris) ou un outil personnalisé armé. Aide : bas du menu « Lignes ». Défaut : `true`. */
  sketchDrawing?: boolean;
  /** « Reporter sur une autre unité de temps » : la liste des unités du bouton d'unité de la barre d'un dessin, et le
   *  sous-menu du clic droit d'un dessin ou d'un indicateur. Défaut : `true` ; `false` les retire (le bouton d'unité
   *  bascule alors seulement l'étiquette). */
  timeframeMove?: boolean;
  /** Appelé à chaque émoji choisi, avec la liste à jour : de quoi la garder (par compte, par exemple) et la rendre
   *  via `recentEmojis`. */
  onRecentEmojisChange?: (emojis: string[]) => void;
  /** Styles de dessin enregistrés (menu « Style » de la barre flottante d'un dessin, paramètres du dessin) : chaque
   *  style a un nom et un outil (`tool` : le `lineType` du dessin, « trendline » pour une ligne libre), et `active`
   *  donne le style actif de chaque outil (celui des prochains dessins). Repris à chaque changement de contenu (des
   *  réglages chargés après coup, un style enregistré depuis un autre graphique). Sans `onDrawingStylePresetsChange`,
   *  le kit garde les styles dans le `localStorage` du navigateur. */
  defaultDrawingStylePresets?: import("../drawingStylePresets").DrawingStylePresetsState;
  /** Appelé à chaque style enregistré, remplacé, renommé, supprimé ou choisi, avec l'ensemble à jour : de quoi le garder
   *  (par compte, par exemple) et le rendre via `defaultDrawingStylePresets`. Avec cette prop, le `localStorage` du kit
   *  n'est plus écrit ; tant que `defaultDrawingStylePresets` est absent (l'hôte n'a encore rien), les styles déjà
   *  présents dans ce `localStorage` sont repris une fois et remis ici. */
  onDrawingStylePresetsChange?: (state: import("../drawingStylePresets").DrawingStylePresetsState) => void;
  /** Derniers réglages des indicateurs, par type (clé : `kind` — « rsi », « macd »… —, `"<kind>@pane"` pour une
   *  moyenne posée sur un panneau, `"script:<nom du panneau>"` pour un script, `"custom:<id>"` pour un indicateur de
   *  `customIndicators`) : quand l'utilisateur règle un indicateur dans ses paramètres (périodes, seuils, couleurs,
   *  opacités, épaisseurs, lignes affichées, style conditionnel…), le prochain indicateur du même type, sur n'importe
   *  quel graphique, part de ces réglages. Jamais ce qui est propre à un exemplaire (panneau d'attache, unité de temps,
   *  symbole corrélé, visibilité). Lue au montage, puis reprise quand elle change (un autre graphique de la page l'a
   *  modifiée) ; sans elle, la mémoire dure le temps du composant. */
  defaultIndicatorSettings?: import("../indicatorPresets").IndicatorSettingsByKind;
  /** Appelé à chaque changement de ces derniers réglages, avec l'ensemble à jour : de quoi les enregistrer (par compte,
   *  par exemple) et les rendre via `defaultIndicatorSettings`. */
  onIndicatorSettingsChange?: (settings: import("../indicatorPresets").IndicatorSettingsByKind) => void;
  /** Modèles de configuration d'indicateur (menu « Modèles » des paramètres d'un indicateur : « Enregistrer comme
   *  modèle… », appliquer, supprimer) : nom, type (même clé que `defaultIndicatorSettings`) et réglages. Lue au montage,
   *  puis reprise quand elle change ; sans elle, les modèles durent le temps du composant. */
  defaultIndicatorTemplates?: import("../indicatorPresets").IndicatorTemplate[];
  /** Appelé à chaque modèle enregistré, remplacé ou supprimé, avec la liste à jour. */
  onIndicatorTemplatesChange?: (templates: import("../indicatorPresets").IndicatorTemplate[]) => void;
  /** Mémoire des derniers réglages par type d'indicateur et menu « Modèles » de ses paramètres. Faux : rien n'est
   *  retenu ni repris, et le pied des paramètres garde le seul lien « Réinitialiser les valeurs par défaut ». Défaut
   *  vrai. */
  indicatorPresets?: boolean;
  /** Mémoire des sélecteurs de couleur du graphique (indicateurs, dessins, bougies, scripts…) : `recentColors` (les
   *  12 dernières couleurs choisies, la plus récente d'abord), `colorSets` (jeux de couleurs nommés de l'utilisateur)
   *  et `activeColorSetId` (jeu appliqué, affiché en tête de chaque sélecteur). Relue quand elle change ; absente, le
   *  graphique garde cette mémoire le temps de la page. Dans un `ChartWorkspace` qui la reçoit, celle de l'espace de
   *  travail prime et ses graphiques la partagent. */
  colorPreferences?: Partial<import("../../../forms/ColorPreferences").ColorPreferences> | null;
  /** Appelé à chaque changement de cette mémoire (couleur choisie, jeu créé, renommé, complété, supprimé ou
   *  appliqué), avec l'ensemble à jour : de quoi l'enregistrer sur le compte et la rendre par `colorPreferences`. */
  onColorPreferencesChange?: (preferences: import("../../../forms/ColorPreferences").ColorPreferences) => void;
  /** Style conditionnel des bougies, tenues par l'application (contrôlé) : la liste remplace
   *  `defaultAppearance.candleColorRules`, et chaque modification faite dans les paramètres du
   *  graphique passe par `onCandleColorRulesChange`. Absent : le graphique les tient lui-même (lues
   *  dans `defaultAppearance`, remontées par `onAppearanceChange`). La première règle qui s'applique
   *  à une bougie la colore ; une règle passe devant `plot.candleColor` d'un script. */
  candleColorRules?: import("./CandleColorRule.interface").CandleColorRule[];
  onCandleColorRulesChange?: (rules: import("./CandleColorRule.interface").CandleColorRule[]) => void;
  /** Section « Style conditionnel » de l'onglet Bougies (paramètres du graphique), et
   *  application des règles enregistrées. Faux : la section n'apparaît pas et les règles ne colorent
   *  rien (une fonctionnalité hors de l'offre du compte, par exemple) ; les couleurs posées par un
   *  script (`plot.candleColor`) restent. Défaut vrai. */
  showCandleColorRules?: boolean;
  /** Rubrique « Zones remplies » des paramètres d'un indicateur (onglet Style, et onglets des paramètres d'un
   *  panneau) : remplir entre une courbe et la base 0 du panneau, ou entre deux courbes du même panneau. Faux : la
   *  rubrique n'apparaît pas (fonctionnalité hors de l'offre du compte, par exemple) ; les zones déjà enregistrées
   *  restent dessinées. Défaut vrai. */
  showAreaFills?: boolean;
  /** Option « Afficher sur le graphique des prix (overlay) » des paramètres d'un panneau (Volume, RSI, MACD, script…).
   *  Faux : l'option n'apparaît pas (fonctionnalité hors de l'offre du compte, par exemple) ; une série déjà en overlay
   *  y reste, et se renvoie dans son panneau en la retirant puis en la rajoutant. Défaut vrai. */
  showPaneOverlay?: boolean;
  /** Préférences d'affichage des légendes, retenues par l'hôte (sur le compte) pour tous les symboles : listes
   *  d'indicateurs repliées (légende des prix, chaque panneau) et légendes masquées (volume, chaque indicateur), par clé
   *  stable — « price », « volume », sinon le libellé de l'indicateur (« RSI(14) », « MACD(12,26,9) », « script:Nom »),
   *  voir `ChartLegendPrefs` / `indicatorLegendKey`. Lues au montage, et reprises quand elles changent (réglages du compte chargés après coup). Avec `onLegendPrefsChange`, elles remplacent
   *  l'état replié de `defaultPaneLayout.legendCollapsed` et le `legendHidden` des indicateurs, et suivent les
   *  indicateurs de module, de setup ou de script dont l'id change d'un chargement à l'autre. */
  defaultLegendPrefs?: import("../legendPrefs").ChartLegendPrefs;
  /** Appelé à chaque repli / dépli ou masquage d'une légende, avec les préférences à jour (à enregistrer et rendre par
   *  `defaultLegendPrefs`). Fourni : les préférences sont actives. */
  onLegendPrefsChange?: (prefs: import("../legendPrefs").ChartLegendPrefs) => void;
  /** Personnalisation avancée de l'apparence (paramètres du graphique) : section « Toile » (fond, grilles,
   *  séparateurs, réticule, texte et lignes des échelles, marges) et menu « Modèle » (modèles d'apparence). Faux : la
   *  section et le menu n'apparaissent pas, et les réglages de la Toile enregistrés ne s'appliquent pas (rendu du
   *  thème) — une fonctionnalité hors de l'offre du compte, par exemple. Les autres sections restent. Défaut vrai. */
  advancedAppearance?: boolean;
  /** Taille du texte (paramètres système, Toile → « Taille du texte ») : axe des prix, axe du temps et textes dans le
   *  graphique, en %, réglés à part sur téléphone et sur ordinateur (`ChartStyleSettings.fontScales`). Faux : la
   *  rubrique n'apparaît pas et les tailles enregistrées ne s'appliquent pas. Défaut vrai. */
  fontSizeSettings?: boolean;
  /** Thème jour / nuit du site qui affiche le graphique. Le choix « Comme le site » des paramètres système
   *  (section Toile, « Mode ») le suit (Jour, Nuit et Auto passent devant), et les couleurs choisies sont enregistrées à part pour le jour et pour la nuit.
   *  Absent : la surface du thème du kit (`data-lq-surface` de LqThemeProvider). */
  hostColorScheme?: "light" | "dark";
  /** Bouton « ? » d'un indicateur intégré (sélecteur d'indicateurs, légende, en-tête de panneau,
   *  fenêtre de paramètres) : ouvre sa page d'aide (définition, formule, paramètres, lecture,
   *  limites, script équivalent). Fourni : l'application décide de la navigation (sa propre page,
   *  un nouvel onglet) ; absent : la page s'ouvre dans une fenêtre du graphique. */
  onOpenIndicatorHelp?: (kind: IndicatorKind) => void;
  /** Timeframe/interval options shown as a dropdown in the header — flat, or grouped (e.g. one
   *  group per "Minutes"/"Heures"/"Jours"), matching a typical trading-platform interval menu.
   *  This only renders the picker and reports the choice via `onTimeframeChange`; resampling
   *  `data` into the new interval is left to the caller. */
  timeframes?: TimeframeEntry[];
  /** Currently selected timeframe's `value`, to highlight it in the menu. */
  timeframe?: string;
  /** Fired when another timeframe is picked. The library recomputes nothing: supplying the matching candles
   *  is the app's own job, same stance `timeframes` itself takes. */
  onTimeframeChange?: (value: string) => void;
  /** Unités de temps favorites (contrôlé) : un bouton chacune dans l'en-tête, plus une flèche qui ouvre la liste
   *  complète, où une étoile ajoute ou retire une favorite. L'unité affichée a toujours son bouton. */
  /** Couleur du texte de chaque unité de temps favorite (clé : valeur de l'unité), d'après l'état du marché sur
   *  cette unité (voir `marketStateTone`) : vert haussier, rouge baissier, inchangé neutre. */
  timeframeTones?: Record<string, ChartTimeframeTone>;
  favoriteTimeframes?: string[];
  /** Favorites de départ (non contrôlé). Défaut : aucune, seule l'unité affichée a son bouton. */
  defaultFavoriteTimeframes?: string[];
  onFavoriteTimeframesChange?: (values: string[]) => void;
  /** How the price series itself is drawn — bougies japonaises (défaut), ligne de clôture,
   *  Heikin Ashi, Renko, Line Break, ou Time Price Opportunities (bougies + histogramme de
   *  distribution des prix avec VAH/POC/VAL). Shown as a header button (icône du mode courant)
   *  juste à côté du sélecteur de timeframe, ouvrant un menu des six modes. Uncontrolled, like
   *  `drawings`/`indicators` — see `defaultChartDisplayMode`/`onChartDisplayModeChange`. */
  defaultChartDisplayMode?: ChartDisplayMode;
  /** Mode tenu par l'application (un par graphique, par exemple par onglet ou fenêtre) : le graphique le suit à
   *  chaque changement. Les choix de l'utilisateur passent toujours par `onChartDisplayModeChange`. */
  chartDisplayMode?: ChartDisplayMode;
  /** Interrupteurs du type de graphique (bougie creuse, aire sous la courbe…) tenus par l'application, un jeu par
   *  graphique : ils l'emportent sur ceux de l'apparence commune, et chaque changement passe par
   *  `onChartTypeStyleChange` au lieu de `onAppearanceChange`. Absent : ils restent dans l'apparence. */
  chartTypeStyle?: import("../chartStyle").ChartTypeStyle;
  onChartTypeStyleChange?: (style: import("../chartStyle").ChartTypeStyle) => void;
  /** Fired when the display mode changes (candles, Heikin-Ashi, Renko, line…), from the header popover or
   *  the settings modal alike. */
  onChartDisplayModeChange?: (mode: ChartDisplayMode) => void;
  /** ATR period used to size Renko bricks (a new brick forms every time the close moves this
   *  many candles' worth of average true range past the last one) — recomputed from the whole
   *  dataset, not just what's visible. Default 14. */
  renkoAtrPeriod?: number;
  /** Fort dézoom, comme TradingView : sous cet espace par bougie (en pixels CSS, ramené à des pixels physiques
   *  entiers selon le devicePixelRatio), chaque bougie — ou barre, ou bougie Heikin Ashi — n'est plus qu'un trait
   *  vertical net du plus bas au plus haut, de sa couleur (couleurs conditionnelles comprises), et le volume des
   *  colonnes jointives. Entre une et deux fois ce seuil, un palier intermédiaire dessine des corps pleins sans
   *  bordure. 0 : toujours le rendu complet. Défaut 3. */
  denseCandleThreshold?: number;
  /** Instrument name shown top-left of the price plot, followed by the current chart-type label
   *  (e.g. "AAPL · Bougies") — double-clicking that label opens the chart-settings modal (up/down
   *  bar colors, auto-rescale, event visibility). Omit to show just the chart-type label on its
   *  own (the settings modal is still reachable by double-clicking it). */
  symbol?: string;
  /** Nom complet du symbole (« QUALCOMM Incorporated »), cité par le menu du clic droit : « Ajouter un indicateur sur
   *  (QUALCOMM Incorporated)… ». Absent : celui trouvé dans `symbolSearchResults` (ou la liste de surveillance d'un
   *  `ChartWorkspace`), sinon le ticker. */
  symbolName?: string;
  /** Markers shown as small badges along the bottom of the price plot (earnings, dividends,
   *  product updates…) — each `kind` groups related events and can be shown/hidden independently
   *  from the chart-settings modal (double-click the symbol/chart-type label). Purely
   *  presentational: positions are derived from `date` via the same index-based X scale
   *  everything else uses, so they pan/zoom with the candles. */
  events?: ChartEvent[];
  /** Extra content shown inside an event card of the marker popover while the pointer is over it
   *  (the opening lines of a news article, say). Called only for the hovered card and unmounted
   *  as soon as the pointer leaves it, so the app can load it lazily. Return null for nothing. */
  renderEventPreview?: (event: ChartEvent) => ReactNode;
  /** Click on an event card of the marker popover. Return `true` when the app handled it (opened
   *  its own reader, say): the popover closes and the chart's own events modal does not open.
   *  Anything else keeps the default behaviour (the modal listing every event of the marker). */
  onEventOpen?: (event: ChartEvent, events: ChartEvent[]) => boolean | void;
  /** Reported-period fundamentals (free cash flow, net income, margins, P/E…) — see
   *  `FundamentalDataPoint`. Each metric present here shows up as its own entry (category
   *  "Fondamentaux") in the "Ajouter un indicateur" picker, rendering in its own pane exactly
   *  like RSI/CHOP/MACD once added. The library doesn't fetch or compute any of this itself
   *  (same stance as `timeframes`/`symbolSearchResults`) — it's the app's own data, just plotted. */
  fundamentals?: FundamentalDataPoint[];
  /** Bougies journalières du symbole affiché, plus anciennes d'abord, facultatives. Sur un graphique intraday,
   *  l'indicateur « Vol. jour ATR » en échelle « 1 jour » ou « 1 semaine » forme ses jours à partir des bougies du
   *  graphique : en 5 minutes ou moins, elles couvrent trop peu de jours pour son ATR (il en faut 10 pour un ATR 9). Les
   *  jours antérieurs à la première bougie du graphique sont alors pris ici. La bibliothèque ne les charge pas
   *  elle-même (même principe que `data`). */
  dailyCandles?: Candle[];
  /** Bougies d'autres unités de temps que celle du graphique (« 15m », « 30m », « 1h », « 4h », « 1d », « 1w »), plus
   *  anciennes d'abord : l'indicateur « Vol. jour ATR » calcule son ATR sur celles de l'échelle choisie, quelle que soit
   *  l'unité du graphique (comme `request.security` de Pine). La bibliothèque demande celles dont elle a besoin par
   *  `onTimeframeCandlesNeeded` ; l'application les charge et les passe ici. */
  timeframeCandles?: Partial<Record<"1m" | "2m" | "3m" | "5m" | "10m" | "15m" | "30m" | "45m" | "1h" | "2h" | "3h" | "4h" | "1d" | "1w", Candle[]>>;
  /** Échelles dont les indicateurs affichés ont besoin (voir `timeframeCandles`), rappelé quand la liste change. */
  onTimeframeCandlesNeeded?: (timeframes: ("1m" | "2m" | "3m" | "5m" | "10m" | "15m" | "30m" | "45m" | "1h" | "2h" | "3h" | "4h" | "1d" | "1w")[]) => void;
  /** Le symbole affiché est une action (une entreprise). `false` (indice, ETF, devise, crypto, symbole personnalisé…) :
   *  les fondamentaux et les indicateurs `CustomIndicatorDef.equityOnly` sont grisés dans le catalogue (« Réservé aux
   *  actions ») et ne peuvent pas être ajoutés, l'assistant refuse de les ajouter, et un exemplaire déjà présent (layout,
   *  modèle) ne trace rien et dit « Indisponible pour ce symbole ». Non fourni : rien n'est bloqué. */
  symbolIsEquity?: boolean;
  /** Clôture de la veille du symbole (la clôture précédente de sa cotation) : la variation de la ligne sous le symbole
   *  pour la bougie en cours se calcule depuis ce prix, quel que soit l'intervalle. Non fourni : la clôture de la
   *  dernière bougie d'un jour antérieur parmi les bougies chargées. Ignorée pendant un replay (valeur du jour réel). */
  previousDayClose?: number | null;
  /** Ouverture de la bougie journalière en cours (séance du jour), fournie par l'hôte : la valeur « O » en haut à droite
   *  et la couleur du cours « C » (vert au-dessus, rouge en dessous) s'en servent, quel que soit l'intervalle. Non
   *  fourni : l'ouverture de la première bougie chargée du jour civil de la dernière bougie. Ignorée pendant un replay. */
  dayOpen?: number | null;
  /** Libellés de la liste « Zone visible » (plages, titre, « Custom ») propres à l'application, par-dessus ceux de la
   *  langue du graphique (`indicatorLanguage` : français, anglais, espagnol). Une langue que le kit ne connaît pas :
   *  l'application fournit ici tous ses libellés. */
  rangeLabels?: Partial<BarRangeLabels>;
  /** Makes `symbol` its own hoverable/clickable zone (background on hover, separate from the
   *  chart-type label right next to it) — clicking it opens a "Symbol search" modal (search
   *  field + category filter pills + a results list you provide). Default false — with
   *  `symbol` set but this left off, the label still renders, just as inert text. Ignored
   *  entirely if `symbol` itself is omitted (nothing to click). */
  symbolSearch?: boolean;
  /** « Voir les raccourcis… » (menu du clic droit, action `action:shortcuts` des barres d'outils personnalisées).
   *  Sans elle, le graphique ouvre sa propre fenêtre des raccourcis ; dans un `ChartWorkspace`, l'espace de travail
   *  la fournit et ouvre son aide sur l'onglet « Raccourcis ». */
  onOpenShortcuts?: () => void;
  /** Aide du dessin à main levée (« ? » de la barre après un tracé, entrée des outils de lignes). Sans elle, le graphique
   *  ouvre sa propre fenêtre ; dans un `ChartWorkspace`, l'aide de l'espace de travail s'ouvre sur l'onglet « Dessin à
   *  main levée ». */
  onOpenSketchHelp?: () => void;
  /** Results currently shown in the symbol-search modal. Searching/filtering — including for
   *  the "Favoris" pill, see `defaultFavoriteSymbolIds` — is entirely the caller's job: this is
   *  only what actually renders, driven by `onSymbolSearchChange`. */
  symbolSearchResults?: SymbolSearchResult[];
  /** Vrai tant que la recherche de l'hôte lancée par `onSymbolSearchChange` n'a pas répondu (pause de frappe
   *  comprise). Avec l'assistant dans la recherche, un texte sans aucun symbole bascule sur « Assistant IA » une fois
   *  la recherche terminée seulement, sans clignoter pendant qu'elle tourne. */
  symbolSearchPending?: boolean;
  /** Listes de l'utilisateur proposées dans la recherche de symbole, sous les catégories (« Favoris »,
   *  « Symboles surveillés »…) : en choisir une montre ses symboles. `ChartWorkspace` passe les siennes
   *  (ses `watchlists`) à chaque fenêtre qui n'en a pas. */
  symbolLists?: SymbolSearchList[];
  /** Derniers symboles consultés, du plus récent au plus ancien : section « Recherches récentes » en tête de la
   *  recherche de symbole tant que rien n'est saisi (catégorie « Toutes »). */
  recentSymbols?: SymbolSearchResult[];
  /** Derniers indicateurs ajoutés depuis l'onglet « Indicateurs » de la recherche, le plus récent d'abord, par la clé
   *  de leur ligne (`IndicatorKind` d'un intégré, id d'un indicateur de l'application ou d'un script, `community:<id>`
   *  d'un indicateur partagé) : section « Utilisés récemment » en tête de la liste tant que rien n'est saisi (catégorie
   *  « Toutes »), sans les indicateurs masqués. Absent : liste tenue par le graphique, perdue au rechargement. */
  recentIndicatorIds?: string[];
  /** La liste mise à jour après un ajout (en tête, sans doublon, 8 au plus — voir `pushRecentIndicator`), à
   *  enregistrer par l'application. */
  onRecentIndicatorIdsChange?: (ids: string[]) => void;
  /** Indicateurs mis en favori (étoile d'une ligne de l'onglet « Indicateurs », section « Favoris »), par la même clé
   *  de ligne que `recentIndicatorIds`. Fourni par l'application : une seule liste pour tout le compte, partagée par
   *  toutes les fenêtres et tous les symboles. Absent : liste tenue par ce graphique seul, perdue au rechargement. */
  favoriteIndicatorIds?: string[];
  /** La liste mise à jour après un clic sur une étoile, à enregistrer par l'application. */
  onFavoriteIndicatorIdsChange?: (ids: string[]) => void;
  /** Ajout et retrait d'un symbole dans une des `symbolLists`, depuis la recherche : l'étoile d'un résultat ouvre
   *  alors « Ajouter à une liste » (chaque liste, cochée si elle contient déjà le symbole) au lieu des favoris propres
   *  au graphique. `ChartWorkspace` les relie à ses `onAddWatchlistSymbol` / `onRemoveWatchlistSymbol`. */
  onAddToSymbolList?: (listId: string, result: SymbolSearchResult) => void;
  onRemoveFromSymbolList?: (listId: string, result: SymbolSearchResult) => void;
  /** Crée une liste depuis la recherche de symbole (« Nouvelle liste » sous « Mes listes », et dans le choix de la
   *  liste de l'étoile, où `result` est le symbole à y ranger). Absent : pas de bouton de création. */
  onCreateSymbolList?: (name: string, result?: SymbolSearchResult) => void;
  /** Fires whenever the search modal's query text or category pill changes (including once,
   *  right when the modal opens, with the query/category at their defaults) so the caller can
   *  fetch/filter and update `symbolSearchResults` accordingly. `category: "favorites"` asks
   *  for whichever results the caller currently considers favorited — `query` is meaningless in
   *  that case and should be ignored. */
  onSymbolSearchChange?: (query: string, category: SymbolSearchCategory) => void;
  /** Fires when a result row is clicked — the modal closes automatically right after. */
  onSymbolSelect?: (result: SymbolSearchResult) => void;
  /** Fires when a result row's "+" is clicked (hover-revealed, next to its name — the modal stays
   *  open, unlike `onSymbolSelect`) to compare that instrument against the main one. Returns (or
   *  resolves to) the comparison series itself — the library has no data source of its own, same
   *  stance as `data`/`fundamentals`/`symbolSearchResults`. Once it resolves, the chart appends a
   *  `symbolOverlay` drawing itself (`drawings` stays uncontrolled, like everywhere else in this
   *  file — there's no way for the caller to inject one directly, since fetching is inherently
   *  async and `drawings` has no controlled counterpart to `defaultDrawings`) — reported back via
   *  `onDrawingsChange` same as any other new drawing. The "+" shows a small spinner while the
   *  promise is pending, and turns into a checkmark (click to remove) once that symbol is already
   *  an active overlay — a plain fire-and-forget callback couldn't support either without the
   *  library tracking pending/active state itself, which returning the data instead sidesteps.
   *  Each point's `value` (its close) is all a plain line comparison needs; include `open`/
   *  `high`/`low` too (see OverlayDataPoint) if the source data has them and the comparison
   *  should also be selectable as candles (`overlayDisplayMode` in the edit modal's Style tab). */
  onAddSymbolOverlay?: (result: SymbolSearchResult) => OverlayDataPoint[] | Promise<OverlayDataPoint[]>;
  /** Uncontrolled set of favorited result ids — the star toggle at the far right of each result
   *  row (visible on hover, or always once favorited). Persisted the same way as `drawings`/
   *  `indicators`: seeds initial state, changes reported back via `onFavoriteSymbolIdsChange`. */
  defaultFavoriteSymbolIds?: string[];
  /** Fired when a symbol is starred or unstarred in the search modal. */
  onFavoriteSymbolIdsChange?: (ids: string[]) => void;
  /** A dashed line across the price plot at the last candle's close, its price on the Y axis
   *  (colored up/down against the previous close), and — right below that badge — a MM:SS
   *  countdown to the next candle, ticking down every second. The countdown's interval is
   *  inferred from the gap between the last two candles (so a 5-minute series counts down from
   *  05:00), not a separate prop — pass data with at least 2 candles for it to show at all.
   *  Meant for genuinely live-updating `data` (see the "Marché ouvert (simulation)" story); on
   *  static historical data the countdown will just sit at 00:00 once it reaches it, since
   *  nothing here fetches new candles on its own. Default false. */
  livePrice?: boolean;
  /** Message shown at the center of the price plot while `data` is empty (« Pas d'historique pour
   *  ANT »). Given, an empty chart keeps all of its chrome — header (symbol button, timeframe
   *  picker, indicators, templates…), the drawing-tools rail on the left, the empty plot and its
   *  axes — so the reader can still switch symbol or timeframe instead of facing a dead box.
   *  Omitted (default): the former behavior, a bare « Aucune donnée » box without any toolbar.
   *  Plain text or any node; it sits above the plot without catching pointer events. */
  emptyLabel?: ReactNode;
  /** A short message pinned at the top center of the price plot, over the candles (« Pas d'historique
   *  en 1 jour pour ANT : affiché en 1 heure »). The chart only places it: the app owns its content,
   *  its styling and its dismissal (render a close button inside, then stop passing it). The plot
   *  stays usable around it — only the message itself catches the pointer. */
  notice?: ReactNode;
  /** An externally-driven hover date — e.g. from `ChartWorkspace` syncing the crosshair across a
   *  group of linked charts. While set, this chart draws its own crosshair (vertical line, date
   *  badge, OHLC readout) at whichever of its own candles is nearest that date, exactly as if the
   *  cursor were there — *unless* the cursor is actually, physically over this chart right now,
   *  which always wins. The volume/indicator-pane value badges stay tied to the real cursor's own
   *  Y position regardless (see `syncedHoverPrice` below for the main price line's own Y-axis
   *  counterpart to this prop). Pass `null`/omit for a chart that isn't part of any sync group. */
  syncedHoverDate?: Date | null;
  /** Fires whenever *this* chart's own real (not synced-in) hover changes — the date of whichever
   *  candle the cursor is over, or `null` once it leaves. This is what a `ChartWorkspace` reads to
   *  compute `syncedHoverDate` for every other chart in the same link group. */
  onHoverDateChange?: (date: Date | null) => void;
  /** The horizontal-axis counterpart to `syncedHoverDate` — an externally-driven hover *price*
   *  (not a raw pixel: a pixel Y from another chart's own price scale would be meaningless here,
   *  given each panel can have a different symbol, zoom level, or Y-auto-scaling state). While
   *  set, this chart draws its own horizontal price line/badge at wherever that price falls on
   *  ITS OWN current scale — clamped to stay within the visible pane (same as the live-price/
   *  indicator-value badges already do for an off-scale value) rather than drawn off-canvas when
   *  a linked panel's price is out of this one's own visible range. Same real-cursor-always-wins
   *  rule as `syncedHoverDate`; independent of it, so a caller can sync one axis without the
   *  other. Pass `null`/omit for a chart that isn't part of any sync group, or is but shouldn't
   *  sync its Y axis. */
  syncedHoverPrice?: number | null;
  /** Fires whenever *this* chart's own real (not synced-in) price-pane hover changes — the price
   *  at the cursor's Y position, or `null` once it leaves. This is what a `ChartWorkspace` reads
   *  to compute `syncedHoverPrice` for every other chart in the same link group. */
  onHoverPriceChange?: (price: number | null) => void;
  /** Une plage de dates imposée de l'extérieur — par exemple par `ChartWorkspace`, quand un autre
   *  graphique du même groupe lié vient d'être déplacé ou zoomé. À chaque nouvelle valeur, ce
   *  graphique montre la même plage : ses propres bougies les plus proches de `start` au bord gauche
   *  et de `end` au bord droit, calées par date et non par index (symboles, unités de temps et
   *  historiques peuvent différer). Il ne sort pas pour autant des limites de ses propres gestes :
   *  une plage plus large que tout son historique le montre en entier, une plage hors de ses données
   *  l'arrête au bord le plus proche, ses dernières (ou premières) bougies restant à l'écran. Son axe
   *  des prix s'ajuste alors aux bougies visibles, même réglé à la main et même `YAutoScaling`
   *  coupé, et ses sous-panneaux (volume, indicateurs) reviennent sur leur échelle automatique : le
   *  prix reste toujours visible. Ce réglage tient jusqu'au prochain geste de l'utilisateur sur ce
   *  graphique-ci. Une plage reçue ainsi n'est jamais renvoyée par `onVisibleRangeChange`. Seul le
   *  changement de valeur compte (les dates, pas l'objet) ; `null`/absent ne déplace rien — pour un
   *  graphique hors de tout groupe, ou celui avec lequel l'utilisateur interagit. */
  syncedVisibleRange?: ChartVisibleRange | null;
  /** Échelle des prix imposée par l'espace de travail (synchro « Échelle des prix »). */
  syncedPriceScaleMode?: import("./PriceScaleMode.interface").PriceScaleMode;
  /** Appelé quand l'échelle des prix de ce graphique change. */
  onPriceScaleModeChange?: (mode: import("./PriceScaleMode.interface").PriceScaleMode) => void;
  /** Appelée à chaque changement de la plage de dates visible venu d'un geste de l'utilisateur sur
   *  ce graphique : glisser ou molette dans le tracé, glisser ou molette sur l'axe des dates,
   *  remise à zéro du zoom (bouton, Espace, double-clic, menu contextuel), plage choisie dans
   *  l'en-tête (1D… All), zoom sur une zone, replay au hasard — à chaque image pendant un glisser ou une
   *  animation, sans attendre la fin du geste. `range` donne les instants aux bords gauche et droit
   *  du tracé (interpolés entre deux bougies, voir `ChartVisibleRange`). Jamais appelée pour ce que
   *  le graphique fait de lui-même (vue initiale, redimensionnement, données remplacées, avance du
   *  replay) ni pour une plage reçue par `syncedVisibleRange`. C'est ce que lit `ChartWorkspace`
   *  pour calculer `syncedVisibleRange` des autres graphiques du même groupe lié. */
  onVisibleRangeChange?: (range: ChartVisibleRange) => void;
  /** Shows a chain-link button in the header (top right, alongside Save/templates if those are
   *  also on) — click reports back via `onLinkClick` rather than doing anything on its own, since
   *  linking charts together is inherently a multi-chart concept this component has no way to
   *  know about by itself (see `ChartWorkspace`, which sets this — a standalone chart has no
   *  reason to set it). Default false. */
  linkable?: boolean;
  /** Highlights the link button to show this chart is currently part of a link group. Purely
   *  cosmetic — `ChartWorkspace` is what actually knows the group membership. Default false. */
  isLinked?: boolean;
  /** Called by the link button. The library synchronizes nothing by itself — it reports the intent and the
   *  app decides what \"linked\" means, the same way `isLinked` is the app's own answer rather than
   *  internal state. */
  onLinkClick?: () => void;
  /** Rend le nom du symbole, en haut à gauche du tracé, cliquable pour un hôte qui choisit le
   *  symbole lui-même : fond au survol (comme le libellé du mode d'affichage à côté), petite icône de
   *  curseur, vrai bouton (« Changer le symbole de cette fenêtre (AAPL) ») activable au clavier.
   *  Appelée à chaque clic ; un double-clic, fait de deux clics, l'appelle donc deux fois — une
   *  action idempotente (ouvrir une liste, viser ce graphique) s'en accommode. `ChartWorkspace` s'en
   *  sert pour ouvrir sa liste de symboles sur cette fenêtre-là. Prend le pas sur le double-clic de
   *  `symbolSearch`. Absent (défaut) : le nom garde son comportement habituel, texte simple sans
   *  `symbolSearch`. Sans effet si `symbol` est absent. */
  onSymbolClick?: () => void;
  /** Montre le nom du symbole enfoncé (voir `onSymbolClick`) — tant que l'hôte attend un symbole
   *  pour ce graphique-ci, par exemple. Purement visuel. Défaut false. */
  symbolClickActive?: boolean;
  /** Content for a collapsible, resizable panel docked to the chart's own right edge, sharing the
   *  same outer bordered widget rather than floating separately — a watchlist, an order ticket,
   *  notes, anything the caller wants alongside the chart (same "structure only, bring your own
   *  content" shape as `ChartWorkspace.children`). Defaults to 1/5 of the chart's own total
   *  width, draggable narrower/wider from a handle on its own left edge. Omit entirely for no
   *  panel at all (default). */
  sidePanel?: ReactNode;
  /** Uncontrolled initial open/collapsed state for `sidePanel` — collapsing gives the chart back
   *  its full width; a header button (shown whenever `sidePanel` is set) toggles it either way.
   *  Default true (open). */
  defaultSidePanelOpen?: boolean;
  /** Fired whenever the side panel opens or closes, whatever caused it. */
  onSidePanelOpenChange?: (open: boolean) => void;
  /** Scripts this chart runs — always supplied from outside (this chart never owns its own script
   *  list, never shows a script editor, and has no header button for one). `ChartWorkspace` is the
   *  only real source of these: it owns one shared script list and one shared editor for the whole
   *  workspace, and routes each panel only the subset of it that targets that panel (see
   *  `ScriptDef.targetPanelIndex`'s own doc) — see its own `scripting`/`defaultScripts` props.
   *  Scripting is deliberately not a standalone-`CandlestickChart` feature at all: omit this
   *  (the common case outside a workspace) for a chart that simply never runs any script. */
  scripts?: ScriptDef[];
  /** Reports a script's own `enabled`/other field changes back (e.g. toggling one off from this
   *  chart's own "Mes scripts" indicator-picker row) — required alongside `scripts` for those
   *  changes to actually take effect, since this chart never manages the list itself; `ChartWorkspace`
   *  splices the change back into its own shared list. */
  onScriptsChange?: (scripts: ScriptDef[]) => void;
  /** Reports this chart's own scripts' run output (result/error/logs/produced indicators…) back to
   *  the caller — this chart already consumes its own copy internally (to render the indicators a
   *  script produces), this is purely a *second* recipient for a caller that also wants to read it,
   *  same "controlled prop, not the only consumer" shape `onScriptsChange` has for the list itself.
   *  `ChartWorkspace` wires this to its own shared `useScriptingState`'s `reportRunOutput` so its
   *  one shared `ScriptEditorPanel` — which has no `ScriptRunner` of its own, every panel's own
   *  scripts actually execute inside that panel, not the editor — can show a script's own
   *  error/console output/notebook cell results despite never running it itself. */
  onScriptRunOutput?: (id: string, output: ScriptRunOutput) => void;
  /** Fires for every `alert(message)` call a running script makes — this library only ever
   *  produces the event (see `ScriptAlertEvent`'s own doc); how it actually reaches the user
   *  (toast, sound, the app's own notification system) is entirely up to this callback. */
  onScriptAlert?: (event: ScriptAlertEvent) => void;
  /** Candles for the symbols a `@quant` analysis names, beyond this chart's own.
   *
   *  A quant script declares the symbols it covers (`@quant(AAPL, MSFT, NVDA)`) and is run once
   *  against each of them. This library owns no data source — the same stance `data` and `events`
   *  already take — so the host is the one that says what "MSFT" means here. This chart's own
   *  `symbol`/`data` pair is added automatically and needs no entry; a symbol the analysis names
   *  but that is absent here comes back as that symbol's own "aucune donnée" row rather than being
   *  invented or silently skipped. */
  quantData?: Record<string, Candle[]>;
  /** The AI assistant: a button in the tools rail, and a panel that can read this chart and act on
   *  it — add indicators, draw, write and run scripts, read a backtest.
   *
   *  Omitted, none of it renders. Present, it needs exactly one way to reach a model:
   *
   *  - `send` — your own function. **The shape to prefer**: the key stays on your server, you
   *    choose the provider, and you decide what the model may see. This library only needs a
   *    request turned into a stream of events (see `AiSend`).
   *  - `apiKey` — Anthropic, straight from this browser. Simple, and worth being clear-eyed about:
   *    a key in a browser is a key your users can read out of it. Fine for a desktop app, a
   *    prototype or an internal tool where the key is the user's own; not for a public web page
   *    where it is yours.
   *
   *  `serverTools` lets the model use the provider's own hosted tools — `"web_search"` and
   *  `"web_fetch"` — which is what a question like "what happened to this company last quarter"
   *  needs and no amount of chart data can answer. Off unless you ask for them.
   *
   *  Every action the assistant takes goes through the very functions this chart's own buttons
   *  call, so nothing it does is reachable that a person could not do, and everything it does is
   *  undone the same way. */
  /** Outil « Interroger l'IA sur une zone » dans la barre d'outils de gauche : deux clics bornent une zone (début puis
   *  fin), affichée en bandeau avec une poignée sur chacune de ses deux lignes pour la déplacer, et une infobulle
   *  propose « Expliquer ce mouvement de prix », « Trouver les évènements derrière ce mouvement », « Analyser la
   *  technique de cette zone » ou une question libre. La question part, avec les chiffres et les bougies de la zone,
   *  vers `onRangeAsk` s'il est fourni, sinon vers l'assistant du graphique (`ai`), qui s'ouvre. Désactivé par défaut ;
   *  sans `onRangeAsk` ni transport d'assistant, le bouton n'apparaît pas. */
  rangeAsk?: boolean;
  /** Boutons de l'application dans la barre d'outils de gauche, juste sous l'outil Texte : une bascule chacun (allumée :
   *  `active`). Ex. masquer une ligne posée par l'application. */
  railToggles?: ChartRailToggle[];
  /** Boutons de l'application en bas de la barre d'outils de gauche, juste au-dessus de la cloche des évènements (ex.
   *  « Historique » des versions du graphique) : une bascule chacun (allumée : `active`). */
  railBottomToggles?: ChartRailToggle[];
  /** Entrées de l'application dans le menu du clic droit, sur la zone des prix (sous « Ajouter un indicateur… »). */
  contextMenuActions?: ChartAppMenuAction[];
  /** Reçoit la question posée sur une zone (voir `rangeAsk`) à la place de l'assistant du graphique. */
  onRangeAsk?: (request: ChartRangeAskRequest) => void;
  /** Longueur de réponse proposée par l'infobulle d'une zone (« Courte », « Normale », « Longue ») au montage — le
   *  dernier choix de l'utilisateur, gardé par l'application. Défaut : « normale ». */
  defaultRangeAskLength?: ChartRangeAskLength;
  /** Appelé quand l'utilisateur change la longueur dans l'infobulle : l'application l'enregistre (et la rend dans
   *  `defaultRangeAskLength` au prochain montage). Le choix part avec chaque question de zone. */
  onRangeAskLengthChange?: (length: ChartRangeAskLength) => void;
  /** Question à poser à l'assistant du graphique dès qu'elle arrive (un nouvel `id` la pose) : `ChartWorkspace` y fait
   *  passer les questions de zone des fenêtres qui n'ont pas l'assistant. `onAiPromptHandled` est appelé une fois posée. */
  aiPrompt?: { id: number; text: string; display?: string } | null;
  onAiPromptHandled?: () => void;
  ai?: {
    send?: AiSend;
    /** Conversations gardées par l'application (historique, nouvelle conversation, choix dans l'en-tête) — voir
     *  `AiConversationStore`. Sans elles, une seule conversation, perdue au démontage du graphique. */
    conversations?: import("../ai/useAiAssistant").AiConversationStore;
    apiKey?: string;
    model?: string;
    /** For a gateway or proxy speaking the Anthropic protocol. `apiKey` only. */
    baseUrl?: string;
    /** `apiKey` only, and required when that key belongs to an *organisation* rather than to a
     *  workspace: the API refuses such a request and names this header. Console → Settings →
     *  Workspaces; it looks like `wrkspc_…`. A workspace-scoped key needs none. */
    workspaceId?: string;
    serverTools?: AiServerTool[];
    /** Le modèle lit les images : la capture d'écran (`capturer_le_graphique`) lui est alors jointe au résultat de
     *  l'outil (`tool_result.image`), pour qu'il vérifie ce qu'il vient de tracer. Par défaut oui avec `apiKey` (le
     *  transport intégré les envoie à Claude), non avec un `send` personnalisé : mettre true si votre transport et votre
     *  modèle les acceptent. Sans images, le modèle reçoit seulement la description texte de la capture. */
    images?: boolean;
    /** Extra symbols the `/` menu offers, beyond this chart's own — a watchlist, typically. */
    symbols?: string[];
  };
  /** Whether the assistant's panel is open, when something outside this chart owns that.
   *
   *  `ChartWorkspace` does: the assistant's button belongs on the workspace's own right-hand rail,
   *  beside the watchlist and the script editor, because it is a whole-view concept rather than a
   *  per-panel one — so the workspace holds the state and this chart just renders the panel.
   *
   *  Left undefined (a standalone chart, with no workspace around it), the chart owns it itself and
   *  puts the button on its own tools rail — the only rail it has. */
  aiOpen?: boolean;
  onAiOpenChange?: (open: boolean) => void;
  /** Element the docked assistant is rendered into instead of beside the chart (ChartWorkspace: a full-height
   *  column of the workspace, so the assistant spans every panel rather than the first one's height). */
  aiPortalTarget?: HTMLElement | null;
  /** Fires when the user clicks the "</>" shortcut on a script-produced indicator's own pane
   *  header (see `PaneHeaders.tsx`) — this chart has no editor of its own to open (see `scripts`'s
   *  own doc), so jumping to that script's own tab is entirely up to whichever caller does own the
   *  editor; `ChartWorkspace` wires this to focus the right tab in its shared one. Omitted, the
   *  button itself never renders — there'd be nothing for a click on it to do. */
  onEditScript?: (scriptId: string) => void;
  /** Fires when the user clicks "Ouvrir dans l'éditeur" in the code view of a *built-in* indicator
   *  (the "</>" button next to a row in "Ajouter un indicateur"), which shows that indicator's own
   *  script equivalent — "fork this built-in as a script of my own". Same reasoning as
   *  `onEditScript` above: this chart owns no editor, so creating the script and focusing it is the
   *  caller's job, and omitting this hides the button rather than offering a dead one. `code` is
   *  the snippet as displayed; `name` is the indicator's own catalog label. */
  onCreateScript?: (name: string, code: string) => string | void;
  /** Fires when the user confirms deleting a script from the "Mes scripts" section of "Ajouter un
   *  indicateur". Same reasoning as `onEditScript`/`onCreateScript` above — the script list belongs
   *  to whoever owns the editor, not to this chart, so deleting one is that caller's job and
   *  omitting this hides the button. `ChartWorkspace` wires it to the same `removeScript` its own
   *  editor uses, so a script deleted here also leaves the editor's tab strip. */
  onDeleteScript?: (scriptId: string) => void;
  /** Fires when the user asks to build a strategy out of one of their indicator scripts (the
   *  picker's own action on a "Mes scripts" row). Same reasoning as the three callbacks above: the
   *  script list and the editor belong to the caller, so creating the new script and focusing it is
   *  its job, and omitting this hides the button. */
  onCreateStrategyFromIndicator?: (scriptId: string) => void;
  /** Whether `data`'s own last candle is still actively forming rather than closed — read by a
   *  running script's own `bar.isClosed()`/`bar.isRealtime()` (see the scripting engine's own
   *  `ScriptEngineSnapshot.lastCandleOpen` doc for the full reasoning). This library has no way to
   *  know the market's own session state on its own, so it defaults to `false` (every bar reported
   *  closed) — the conservative choice, so a script gating on "closed" never fires early just
   *  because this wasn't set. */
  lastCandleOpen?: boolean;
  /** Plot margins in pixels — the room reserved around the candles for the axes. Only the keys given are
   *  replaced; the rest keep their defaults. */
  margin?: Partial<ChartMargin>;
  /** Extra CSS class on the root element, so the host app can style the chart without patching the library. */
  className?: string;
}

/** Entrée de l'application dans le menu du clic droit (voir `contextMenuActions`). */
export interface ChartAppMenuAction {
  id: string;
  label: string;
  onSelect: () => void;
  /** Texte discret à droite de l'entrée. */
  hint?: string;
}

/** Bouton bascule de l'application dans la barre d'outils (voir `railToggles`). */
export interface ChartRailToggle {
  id: string;
  label: string;
  icon: import("react").ReactNode;
  active: boolean;
  onToggle: () => void;
}
