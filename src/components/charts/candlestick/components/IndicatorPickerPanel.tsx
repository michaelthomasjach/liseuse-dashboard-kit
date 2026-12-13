import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import {
  TrashIcon, InfoIcon, OverlayBadgeIcon, PaneBadgeIcon, CheckIcon, CodeIcon,
  TrendLineIcon, StarIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon,
} from "../../../icons";
import { INDICATOR_CATALOG, COMMUNITY_CATEGORY, localizedIndicatorCatalog, type IndicatorCatalogEntry } from "../indicatorCatalog";
import { volumeLabel } from "../indicatorLanguage";
import { INDICATOR_SCRIPT_SOURCES } from "../indicatorScriptSources";
import { IndicatorHelpButton } from "./IndicatorHelp";
import { ATTACHABLE_KINDS } from "../attachedIndicators";
import { EQUITY_ONLY_NOTE, unavailableForSymbol } from "../equityOnly";
import { analyzeScriptKind } from "../scripting/scriptKind";
import type { IndicatorInfoTarget, IndicatorCodeTarget } from "../interfaces/IndicatorInfoTarget.interface";
import type { CommunityIndicatorEntry } from "../interfaces/CommunityIndicatorEntry.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorKind } from "../interfaces/IndicatorKind.interface";
import type { CustomIndicatorDef } from "../interfaces/CustomIndicatorDef.interface";
import type { ScriptDef } from "../interfaces/ScriptDef.interface";
import { observeElementSizes } from "../../../../internal/observeElementSize";
import { uiText } from "../uiText";
import { indicatorDescription } from "../indicatorDescriptions";
import { INDICATOR_DIAGRAMS } from "../diagrams/indicatorDiagramRegistry";
import { InfoText } from "./InfoText";
import { visibleRecentIndicators } from "../recentIndicators";

/** Indicateur montré dans le volet d'aperçu (colonne de droite) : celui survolé ou focalisé dans la liste. */
interface PickerPreview {
  key: string;
  label: string;
  category: string;
  pane: "price" | "own";
  descriptionKind?: IndicatorKind;
  hint?: string;
  author?: string;
  presentCount?: number;
  reserved?: boolean;
  busy?: boolean;
  scriptId?: string;
  /** Même effet qu'un clic sur la ligne (doublon → question, sinon ajout). */
  pick: () => void;
}

/** The picker's own grouping/filter label for `scripts` — the one category that isn't a
 *  `IndicatorCatalogEntry.category` or a `CustomIndicatorDef.section` but a fixed name this file
 *  itself owns, and the only one that stays listed while empty (see its own filter button below). */
const SCRIPTS_CATEGORY = "Mes indicateurs";

/** Not a category rows *belong* to — a filter across every other one. A favourite keeps its own
 *  section heading here, so "Favoris" reads as a view of the catalogue rather than a copy of it;
 *  duplicating rows into a category of their own would make the same indicator appear twice under
 *  "Toutes" and leave the two copies to disagree about which is selected. */
const FAVORITES_CATEGORY = "Favoris";

/** Where a `@strategy` script is listed instead (see scriptKind.ts). Its own category rather than a
 *  badge inside "Mes scripts": clicking a strategy is a different act — it opens a backtest with an
 *  account and a panel of its own, not one more line on the price scale — and burying that
 *  distinction in an icon is how someone ends up running a strategy thinking they added an
 *  indicator. */
const STRATEGIES_CATEGORY = "Mes stratégies";

/** Where a `@quant` script is listed. Its own category for the same reason strategies have one:
 *  it is a different act. A quant analysis draws nothing on the chart at all — it runs over a list
 *  of symbols and returns a table of findings — so listing it beside things you add to the price
 *  scale would promise something clicking it can never do. */
const QUANT_CATEGORY = "Mes analyses";

/** Where a `@report` script is listed. Its own category again: what it produces is a document, not
 *  anything you could put on a price scale. */
const REPORT_CATEGORY = "Mes rapports";

/** Libellé affiché d'une catégorie, dans la langue de l'interface. Les catégories restent des clés françaises (celles du
 *  catalogue et de ce fichier) ; une section propre à l'application (`CustomIndicatorDef.section`) s'affiche telle quelle. */
function pickerCategoryLabel(category: string): string {
  const labels: Record<string, [string, string]> = {
    [SCRIPTS_CATEGORY]: ["My indicators", "Mis indicadores"],
    [FAVORITES_CATEGORY]: ["Favorites", "Favoritos"],
    [STRATEGIES_CATEGORY]: ["My strategies", "Mis estrategias"],
    [QUANT_CATEGORY]: ["My analyses", "Mis análisis"],
    [REPORT_CATEGORY]: ["My reports", "Mis informes"],
    [COMMUNITY_CATEGORY]: ["Community", "Comunidad"],
    Fondamentaux: ["Fundamentals", "Fundamentales"],
    Momentum: ["Momentum", "Momentum"],
    "Moyennes mobiles": ["Moving averages", "Medias móviles"],
    Statistiques: ["Statistics", "Estadísticas"],
    "Stratégies": ["Strategies", "Estrategias"],
    Structure: ["Structure", "Estructura"],
    Tendance: ["Trend", "Tendencia"],
    "Volatilité": ["Volatility", "Volatilidad"],
  };
  const hit = labels[category];
  return hit ? uiText(category, hit[0], hit[1]) : category;
}

/** « Réservé aux actions », dans la langue de l'interface. */
function equityOnlyNote(): string {
  return uiText(EQUITY_ONLY_NOTE, "Stocks only", "Solo acciones");
}

/** Entrées propres à l'utilisateur, listées sous le titre « Mes indicateurs » après les catégories intégrées (comme
 *  « Mes listes » sous les catégories de l'onglet Symboles). */
const MY_CATEGORIES = [FAVORITES_CATEGORY, SCRIPTS_CATEGORY, STRATEGIES_CATEGORY, QUANT_CATEGORY, REPORT_CATEGORY];

/** Une bande de filtres de la colonne de gauche. On a phone (see `.lq-chart__symbol-search-split` in charts-shared.css)
 *  it stops being a column and becomes a row you drag sideways — deliberately, since the category count is open-ended.
 *  What it did not do was *say so*: with a dozen categories the last of them sat 268px past the edge with no scrollbar
 *  (hidden on purpose) and no other hint. Same chevron-where-there-is-more treatment `ScriptFileTabs` gives its strip. */
function CategoryStrip({ className, label, measureKey, children }: { className?: string; label?: string; measureKey: number; children: ReactNode }) {
  const stripRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState({ left: false, right: false });
  const measure = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    // 1px of slack, or a fractional scroll width leaves the right chevron permanently lit.
    setOverflow({ left: el.scrollLeft > 1, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 });
  }, []);
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    measure();
    // The strip and each of its items: its own box can stay put while its contents change
    // width. Through the element's own document — see observeElementSizes.
    return observeElementSizes([el, ...Array.from(el.children)], measure);
  }, [measure, measureKey]);
  function scroll(direction: -1 | 1) {
    stripRef.current?.scrollBy({ left: direction * stripRef.current.clientWidth * 0.66, behavior: "smooth" });
  }
  return (
    <div className="lq-chart__indicator-category-strip">
      <div
        className={["lq-chart__indicator-category-filters lq-chart__modal-filter-list--vertical", className].filter(Boolean).join(" ")}
        ref={stripRef}
        onScroll={measure}
        role={label ? "group" : undefined}
        aria-label={label}
      >
        {children}
      </div>
      {overflow.left && (
        <button
          type="button"
          className="lq-chart__indicator-category-more lq-chart__indicator-category-more--left"
          aria-label={uiText("Catégories précédentes", "Previous categories", "Categorías anteriores")}
          title={uiText("Catégories précédentes", "Previous categories", "Categorías anteriores")}
          onClick={() => scroll(-1)}
        >
          <ChevronLeftIcon size={12} />
        </button>
      )}
      {overflow.right && (
        <button
          type="button"
          className="lq-chart__indicator-category-more lq-chart__indicator-category-more--right"
          aria-label={uiText("Catégories suivantes", "Next categories", "Categorías siguientes")}
          title={uiText("Catégories suivantes", "Next categories", "Categorías siguientes")}
          onClick={() => scroll(1)}
        >
          <ChevronRightIcon size={12} />
        </button>
      )}
    </div>
  );
}

const SCRIPT_CATEGORY_BY_KIND: Record<ReturnType<typeof analyzeScriptKind>["kind"], string> = {
  indicator: SCRIPTS_CATEGORY,
  strategy: STRATEGIES_CATEGORY,
  quant: QUANT_CATEGORY,
  report: REPORT_CATEGORY,
};

export interface IndicatorPickerPanelProps {
  /** Ferme la fenêtre (après un ajout sur un panneau, qui n'a qu'un seul choix à faire). */
  onClose: () => void;
  /** Texte du champ de recherche de la fenêtre (le même que pour les symboles). */
  searchQuery: string;
  /** Un indicateur vient d'être choisi : la fenêtre vide son champ et lui rend le focus, prêt pour le suivant. */
  onPicked: () => void;
  /** Position de défilement de la liste, gardée par l'appelant d'un affichage à l'autre (changement d'onglet,
   *  fermeture puis réouverture) : le panneau, lui, est démonté entre-temps. */
  scrollTopRef?: MutableRefObject<number>;
  setInfoKind: (target: IndicatorInfoTarget | null) => void;
  /** Opens an indicator's (or a script's) source in the shared code viewer. */
  setCodeTarget: (target: IndicatorCodeTarget | null) => void;
  showVolume: boolean;
  setVolumePaneState: (state: "expanded" | "collapsed" | "hidden") => void;
  addIndicator: (entry: IndicatorCatalogEntry) => void;
  indicators: Indicator[];
  commitIndicators: (next: Indicator[]) => void;
  customIndicators: CustomIndicatorDef[] | undefined;
  /** Voir `CandlestickChartProps.symbolIsEquity` : false, les indicateurs réservés aux actions (fondamentaux,
   *  `CustomIndicatorDef.equityOnly`) restent listés, grisés avec la mention « Réservé aux actions », sans pouvoir être
   *  ajoutés — masqués, on les chercherait sans comprendre pourquoi ils ont disparu. */
  symbolIsEquity?: boolean;
  addCustomIndicator: (def: CustomIndicatorDef) => void;
  /** Onglet « Communauté » (voir `CandlestickChartProps.communityIndicators`) : absent, pas d'onglet. */
  communityIndicators?: CommunityIndicatorEntry[];
  /** Voir `CandlestickChartProps.hiddenIndicatorKinds` : absents du catalogue et de ses catégories. */
  hiddenIndicatorKinds?: IndicatorKind[];
  /** Ajoute le script d'un autre membre (copie en lecture seule). Absent : ses lignes ne sont pas proposées. */
  addCommunityScript?: (entry: CommunityIndicatorEntry) => void;
  scripts: ScriptDef[];
  /** Where each script's own output currently lands on the chart, by script id — see
   *  `PickerOption.placements`. Absent (or missing an entry) simply means "not known yet", which
   *  is the honest state for a script that has never run. */
  scriptPlacements?: Record<string, ("price" | "own")[]>;
  /** Scripts mid-run. Their row spins and stops accepting clicks until the run comes back — the
   *  first run of a script is slow enough that without this the row looks inert, and the reflex is
   *  to click it again, which starts a second copy of the very thing that is already busy. */
  runningScriptIds?: string[];
  toggleScriptEnabled: (id: string) => void;
  openCorrelationSetup: () => void;
  favoriteIndicatorIds: string[];
  toggleFavoriteIndicator: (key: string) => void;
  /** Clés des derniers indicateurs ajoutés depuis la fenêtre, le plus récent d'abord : section « Utilisés récemment »
   *  en tête de la liste (champ vide, catégorie « Toutes »). Voir `CandlestickChartProps.recentIndicatorIds`. */
  recentIndicatorIds?: string[];
  /** Un indicateur vient d'être ajouté depuis la liste (sa clé de ligne). */
  onIndicatorUsed?: (key: string) => void;
  onDeleteScript?: (scriptId: string) => void;
  onCreateStrategyFromIndicator?: (scriptId: string) => void;
  /** Raised instead of silently adding a second instance of an indicator already on the chart —
   *  the caller renders the "which did you mean" prompt on top of this modal. */
  onDuplicate: (prompt: { label: string; onAdd: () => void; onRemove: () => void }) => void;
  /** Raised by a script row's trash button — deleting a script is irreversible, so the caller
   *  puts a confirmation in front of it rather than acting on the click itself. */
  onRequestDeleteScript: (script: { id: string; name: string }) => void;
  /** Ouvert depuis le clic droit sur le panneau d'un indicateur (RSI, MACD…) : le catalogue se limite aux
   *  indicateurs calculables sur les valeurs de ce panneau, et chacun y est posé (pas sur les prix). */
  targetPane?: { id: string; label: string } | null;
  /** Pose un indicateur sur `targetPane`, calculé sur ses valeurs. */
  addOnPane?: (kind: IndicatorKind, paneId: string) => void;
}

/** Onglet « Indicateurs » de la fenêtre de recherche (SymbolSearchModal) : catégories à gauche, catalogue filtré par
 *  le champ de la fenêtre à droite, et aperçu de l'indicateur survolé quand la largeur le permet. Rend deux blocs, la
 *  colonne des catégories et le corps, que la fenêtre place dans sa propre séparation gauche / droite.
 *
 *  It owns the category filter, the sideways-scrolling category strip that has to say when there
 *  is more of it off-screen, and the list's scroll position (kept by the caller, see `scrollTopRef`).
 *  The two destructive paths it can start — adding a duplicate, deleting a script — are raised to
 *  the caller rather than handled here, so this component only ever *offers* things. */
export function IndicatorPickerPanel({
  onClose,
  searchQuery: indicatorSearchQuery,
  onPicked,
  scrollTopRef,
  setInfoKind,
  setCodeTarget,
  showVolume,
  setVolumePaneState,
  addIndicator,
  indicators,
  commitIndicators,
  customIndicators,
  symbolIsEquity,
  addCustomIndicator,
  communityIndicators,
  hiddenIndicatorKinds,
  addCommunityScript,
  scripts,
  scriptPlacements,
  runningScriptIds,
  toggleScriptEnabled,
  openCorrelationSetup,
  favoriteIndicatorIds,
  toggleFavoriteIndicator,
  recentIndicatorIds,
  onIndicatorUsed,
  onDeleteScript,
  onCreateStrategyFromIndicator,
  onDuplicate,
  onRequestDeleteScript,
  targetPane,
  addOnPane,
}: IndicatorPickerPanelProps) {
  const onPane = targetPane && addOnPane ? { ...targetPane, add: addOnPane } : null;
  // A second, independent filter alongside the search box — `null` ("Toutes") shows every
  // category. Local state (unlike `indicatorSearchQuery`, lifted to the caller): nothing outside
  // this modal ever needs to read or reset it.
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  /** Aperçu : l'indicateur survolé (ou focalisé au clavier) ; à défaut, le premier de la liste. */
  const [preview, setPreview] = useState<PickerPreview | null>(null);
  const firstPreviewRef = useRef<PickerPreview | null>(null);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  // The list's own scroll position, restored when the panel mounts again (tab switch, close and
  // reopen) instead of resetting to the top — held by the caller (`scrollTopRef`), since this
  // panel is unmounted in between. useLayoutEffect so it is already in place at first paint.
  const pickerScrollRef = useRef<HTMLDivElement>(null);
  const ownScrollTopRef = useRef(0);
  const pickerScrollTopRef = scrollTopRef ?? ownScrollTopRef;
  useLayoutEffect(() => {
    if (pickerScrollRef.current) pickerScrollRef.current.scrollTop = pickerScrollTopRef.current;
  }, [pickerScrollTopRef]);

  return (
    <>
        <div className="lq-chart__modal-split-sidebar lq-chart__indicator-picker-sidebar">
          {/* Predefined, stable filters — every built-in category (in catalog order) plus
              whichever custom sections the caller's own `customIndicators` bring in, computed
              from the full catalog regardless of the current search text so the row itself
              doesn't reshuffle as the user types, only the results below it do. A second click
              on the already-selected one clears back to "Toutes", same toggle convention the
              category filter buttons elsewhere in this library already use. */}
          {(() => {
            const filterButton = (category: string | null, label: string, count?: number) => (
              <button
                key={category ?? ""}
                type="button"
                className={["lq-chart__indicator-category-filter", categoryFilter === category && "lq-chart__indicator-category-filter--selected"]
                  .filter(Boolean)
                  .join(" ")}
                aria-pressed={categoryFilter === category}
                onClick={() => setCategoryFilter((c) => (category === null || c === category ? null : category))}
              >
                {count === undefined ? label : (
                  <>
                    <span className="lq-chart__indicator-category-filter-name">{label}</span>
                    <span className="lq-chart__symbol-search-list-count">{count}</span>
                  </>
                )}
              </button>
            );
            // Catégories intégrées en haut ; les entrées propres à l'utilisateur (favoris, scripts) dessous, sous un titre
            // « Mes indicateurs », comme « Mes listes » dans l'onglet Symboles.
            const builtInCategories = Array.from(
              new Set([
                ...INDICATOR_CATALOG.filter((entry) => !entry.community && !hiddenIndicatorKinds?.includes(entry.kind)).map((entry) => entry.category),
                ...(communityIndicators === undefined ? INDICATOR_CATALOG.filter((entry) => entry.community && !hiddenIndicatorKinds?.includes(entry.kind)).map((entry) => entry.fallbackCategory ?? entry.category) : []),
                ...(customIndicators ?? []).map((def) => def.section),
                // L'onglet des indicateurs partagés, quand l'application en fournit un (même vide : on y découvre
                // qu'il existe). Les indicateurs « communauté » du catalogue n'ont pas d'autre catégorie alors.
                ...(communityIndicators !== undefined ? [COMMUNITY_CATEGORY] : []),
              ])
            ).filter((category) => !MY_CATEGORIES.includes(category));
            // Compteurs de la section « Mes indicateurs » : favoris qui existent encore, scripts de l'utilisateur par sorte.
            // Always present, even at zero — the entry is how someone finds out scripts *exist* as a thing this chart
            // does; selecting an empty one shows an explanatory empty state (see below).
            const knownKeys = new Set<string>([
              ...INDICATOR_CATALOG.filter((entry) => !hiddenIndicatorKinds?.includes(entry.kind)).map((entry) => entry.kind as string),
              ...(customIndicators ?? []).map((def) => def.id),
              ...scripts.filter((s) => !s.community).map((s) => s.id),
              ...scripts.filter((s) => s.community).map((s) => `community:${s.community!.entryId}`),
              ...(communityIndicators ?? []).map((entry) => `community:${entry.id}`),
            ]);
            const counts: Record<string, number> = {
              [FAVORITES_CATEGORY]: favoriteIndicatorIds.filter((key) => knownKeys.has(key)).length,
              [SCRIPTS_CATEGORY]: 0,
              [STRATEGIES_CATEGORY]: 0,
              [QUANT_CATEGORY]: 0,
              [REPORT_CATEGORY]: 0,
            };
            for (const s of scripts) if (!s.community) counts[SCRIPT_CATEGORY_BY_KIND[analyzeScriptKind(s.code).kind]]! += 1;
            const myTitle = uiText("Mes indicateurs", "My indicators", "Mis indicadores");
            return (
              <>
                <CategoryStrip measureKey={builtInCategories.length}>
                  {filterButton(null, uiText("Toutes", "All", "Todas"))}
                  {builtInCategories.map((category) => filterButton(category, pickerCategoryLabel(category)))}
                </CategoryStrip>
                <CategoryStrip measureKey={scripts.length} className="lq-chart__symbol-search-lists" label={myTitle}>
                  <span className="lq-chart__symbol-search-lists-title">{myTitle}</span>
                  {MY_CATEGORIES.map((category) => filterButton(category, pickerCategoryLabel(category), counts[category]))}
                </CategoryStrip>
              </>
            );
          })()}
        </div>
        <div className="lq-chart__indicator-picker-body">
        <div
          className="lq-chart__modal-split-content lq-chart__indicator-picker"
          ref={pickerScrollRef}
          onScroll={(e) => {
            pickerScrollTopRef.current = e.currentTarget.scrollTop;
          }}
        >
          {(() => {
            firstPreviewRef.current = null;
            const query = indicatorSearchQuery.trim().toLowerCase();
            // Volume has no category of its own (see its own doc below), so it only ever shows
            // up under "Toutes", not under any specific category filter.
            const showVolumeOption = !onPane && showVolume && categoryFilter === null && "volume".includes(query);
            // Built-in and custom entries merged into one tagged list before grouping, so a
            // custom indicator's own `section` slots it in alongside the built-in categories
            // exactly like any other — each entry keeps a reference to whichever of
            // IndicatorCatalogEntry/CustomIndicatorDef it actually came from, since only that
            // original shape knows what `onClick` needs to add it (addIndicator vs.
            // addCustomIndicator take different argument types).
            // `descriptionKind` is undefined for a custom indicator (no canned description this
            // library could show for one — see INDICATOR_DESCRIPTIONS' own doc) — its row gets
            // no info icon rather than one that opens to nothing.
            type PickerOption = {
              key: string;
              label: string;
              category: string;
              pane: "price" | "own";
              /** Where this row's output actually lands on the chart, when that is known and is
               *  more than one place. A script is not one or the other: the same run can open a
               *  pane *and* draw over the candles, and a row badged only "panneau séparé" then
               *  says half of what will happen. Falls back to `[pane]` — one badge, as before —
               *  for a built-in or a script that has not run yet. */
              placements?: ("price" | "own")[];
              onSelect: () => void;
              descriptionKind?: IndicatorKind;
              /** Script rows only — whether this script is currently enabled (running), shown
               *  as a dimmed row when it isn't. `undefined` for every other option kind, which
               *  never dims (they're always "add a new one", not an on/off toggle). */
              enabled?: boolean;
              /** Built-in/custom rows only — how many instances of this indicator are on the
               *  chart right now. Drives the row's own "already there" visual, the count the tag
               *  prints, and, on click, a confirm prompt instead of silently stacking another one
               *  (see `duplicatePrompt` state above).
               *
               *  A count rather than the boolean this used to be, because the tag has to say
               *  "Ajouté ×3" and a boolean cannot: deriving one from the other would have meant two
               *  fields that must agree, and fields that must agree eventually do not.
               *
               *  `undefined` for a script or Volume row, neither of which can be duplicated this
               *  way — a script click is always an enable/disable toggle, and Volume is a single
               *  unique pane. */
              presentCount?: number;
              /** Mid-run: the row spins and refuses clicks. */
              busy?: boolean;
              /** Réservé aux actions sur un symbole qui n'en est pas une : grisé, « Réservé aux actions », pas de clic. */
              reserved?: boolean;
              /** Built-in/custom rows only, paired with `presentCount` — what "add anyway"
               *  vs. "remove from chart" each mean for this specific row. */
              onRemoveExisting?: () => void;
              /** What this row's own "</>" button opens, if it has one: a built-in kind (whose
               *  script equivalent INDICATOR_SCRIPT_SOURCES carries) or a script (whose own
               *  code is the thing to show). `undefined` — no button at all, same convention
               *  `descriptionKind` already follows — for a custom indicator (a caller's own,
               *  this library never had its source) and for the built-in kinds with no faithful
               *  script version (see INDICATOR_SCRIPT_SOURCES' own doc for which, and why). */
              codeTarget?: IndicatorCodeTarget;
              /** Ligne de l'onglet « Communauté » : l'auteur, écrit après le nom. */
              author?: string;
              /** Infobulle de la ligne (description fournie par l'application). */
              hint?: string;
              /** Script rows only — the script this row stands for, which its own trash button
               *  deletes. `undefined` everywhere else: a built-in or custom indicator is removed
               *  from the chart by clicking its already-present row (see `alreadyPresent`), and
               *  there is nothing to permanently delete. */
              scriptId?: string;
              /** Indicator-script rows only — offers "make a strategy out of this". Not shown on
               *  a row that is already a strategy (there is nothing to convert) nor on a
               *  built-in (this library has no source for one to import). */
              canBecomeStrategy?: boolean;
            };
            // Depuis un panneau : seuls les moyennes et Bollinger se calculent sur ses valeurs ; « déjà affiché » ne compte que
            // celles posées sur ce panneau-là (une SMA sur les prix n'est pas la même chose qu'une SMA sur le RSI).
            // Indicateurs « communauté » du catalogue : seulement par l'onglet « Communauté » quand l'application en fournit
            // un (elle décide lesquels proposer) ; sinon dans leur catégorie de repli.
            // Noms dans la langue de l'interface ; la recherche trouve aussi le nom de référence (français) du catalogue.
            const referenceLabel = new Map(INDICATOR_CATALOG.map((entry) => [entry.kind, entry.label]));
            const catalog = localizedIndicatorCatalog().filter((entry) => entry.kind !== "tpo" /* TPO : type de graphique désormais, plus un indicateur à ajouter */ && !hiddenIndicatorKinds?.includes(entry.kind) && (!entry.community || communityIndicators === undefined)).map((entry) =>
              entry.community && entry.fallbackCategory ? { ...entry, category: entry.fallbackCategory } : entry
            );
            const builtinOptions: PickerOption[] = (onPane ? catalog.filter((entry) => ATTACHABLE_KINDS.some((k) => k.kind === entry.kind)) : catalog).filter(
              (entry) => entry.label.toLowerCase().includes(query) || entry.shortLabel.toLowerCase().includes(query) || (referenceLabel.get(entry.kind) ?? "").toLowerCase().includes(query)
            ).map((entry) =>
              onPane
                ? {
                    key: entry.kind,
                    label: entry.label,
                    category: entry.category,
                    pane: "own" as const,
                    onSelect: () => {
                      onPane.add(entry.kind, onPane.id);
                      onClose();
                    },
                    descriptionKind: entry.kind,
                    presentCount: indicators.filter((ind) => ind.kind === entry.kind && ind.sourceId === onPane.id).length,
                    onRemoveExisting: () => commitIndicators(indicators.filter((ind) => !(ind.kind === entry.kind && ind.sourceId === onPane.id))),
                  }
                : {
                    key: entry.kind,
                    label: entry.label,
                    category: entry.category,
                    pane: entry.pane as "price" | "own",
                    onSelect: () => (entry.kind === "correlation" ? openCorrelationSetup() : addIndicator(entry)),
                    descriptionKind: entry.kind,
                    codeTarget: INDICATOR_SCRIPT_SOURCES[entry.kind] ? entry.kind : undefined,
                    reserved: unavailableForSymbol(entry.kind, symbolIsEquity),
                    presentCount: indicators.filter((ind) => ind.kind === entry.kind && ind.sourceId === undefined).length,
                    onRemoveExisting: () => commitIndicators(indicators.filter((ind) => !(ind.kind === entry.kind && ind.sourceId === undefined))),
                  }
            );
            const customOptions: PickerOption[] = onPane ? [] : (customIndicators ?? [])
              .filter((def) => def.label.toLowerCase().includes(query) || (def.shortLabel ?? "").toLowerCase().includes(query))
              .map((def) => ({
                key: def.id,
                label: def.label,
                category: def.section,
                pane: def.type === "overlay" ? "price" : "own",
                onSelect: () => addCustomIndicator(def),
                reserved: unavailableForSymbol(def, symbolIsEquity),
                presentCount: indicators.filter((ind) => ind.customData?.id === def.id).length,
                onRemoveExisting: () => commitIndicators(indicators.filter((ind) => ind.customData?.id !== def.id)),
              }));
            // « Communauté » : indicateurs intégrés que l'application y range, scripts d'indicateur des autres membres
            // (ajoutés en copie lecture seule, puis activés / désactivés d'un clic comme « Mes indicateurs »), et les copies
            // dont l'indicateur n'est plus partagé (pour pouvoir les retirer).
            const listedIds = new Set((communityIndicators ?? []).map((e) => e.id));
            const communityOptions: PickerOption[] = onPane || communityIndicators === undefined ? [] : [
              ...communityIndicators.flatMap((entry): PickerOption[] => {
                const matches = (text: string) => text.toLowerCase().includes(query) || (entry.author ?? "").toLowerCase().includes(query);
                if (entry.kind) {
                  const catalogEntry = localizedIndicatorCatalog().find((e) => e.kind === entry.kind);
                  if (!catalogEntry || !matches(entry.label || catalogEntry.label)) return [];
                  return [{
                    key: `community:${entry.id}`,
                    label: entry.label || catalogEntry.label,
                    author: entry.author,
                    hint: entry.description,
                    category: COMMUNITY_CATEGORY,
                    pane: catalogEntry.pane === "own" ? "own" : "price",
                    onSelect: () => addIndicator(catalogEntry),
                    descriptionKind: catalogEntry.kind,
                    codeTarget: INDICATOR_SCRIPT_SOURCES[catalogEntry.kind] ? catalogEntry.kind : undefined,
                    reserved: unavailableForSymbol(catalogEntry.kind, symbolIsEquity),
                    presentCount: indicators.filter((ind) => ind.kind === catalogEntry.kind && ind.sourceId === undefined).length,
                    onRemoveExisting: () => commitIndicators(indicators.filter((ind) => !(ind.kind === catalogEntry.kind && ind.sourceId === undefined))),
                  }];
                }
                if (!entry.script || !addCommunityScript || analyzeScriptKind(entry.script.code).kind !== "indicator" || !matches(entry.label)) return [];
                const copy = scripts.find((s) => s.community?.entryId === entry.id);
                return [{
                  key: `community:${entry.id}`,
                  label: entry.label,
                  author: entry.author,
                  hint: entry.description,
                  category: COMMUNITY_CATEGORY,
                  pane: "own",
                  onSelect: () => (copy ? toggleScriptEnabled(copy.id) : addCommunityScript(entry)),
                  enabled: copy ? copy.enabled !== false : undefined,
                  codeTarget: copy ? { scriptId: copy.id } : { communityId: entry.id },
                  placements: copy ? scriptPlacements?.[copy.id] : undefined,
                  busy: copy ? runningScriptIds?.includes(copy.id) === true : false,
                }];
              }),
              ...scripts
                .filter((s) => s.community && !listedIds.has(s.community.entryId) && s.name.toLowerCase().includes(query))
                .map((s): PickerOption => ({
                  key: `community:${s.community!.entryId}`,
                  label: s.name,
                  author: s.community!.author,
                  hint: uiText("Cet indicateur n'est plus partagé par son auteur : la copie reste jusqu'à ce que vous la retiriez.", "This indicator is no longer shared by its author: the copy stays until you remove it.", "Este indicador ya no lo comparte su autor: la copia se queda hasta que la quites."),
                  category: COMMUNITY_CATEGORY,
                  pane: "own",
                  onSelect: () => toggleScriptEnabled(s.id),
                  enabled: s.enabled !== false,
                  codeTarget: { scriptId: s.id },
                  scriptId: s.id,
                  placements: scriptPlacements?.[s.id],
                })),
            ];
            const scriptOptions: PickerOption[] = onPane ? [] : scripts
              .filter((s) => !s.community && s.name.toLowerCase().includes(query))
              .map((s) => ({
                key: s.id,
                label: s.name,
                category: SCRIPT_CATEGORY_BY_KIND[analyzeScriptKind(s.code).kind],
                pane: "own",
                onSelect: () => toggleScriptEnabled(s.id),
                enabled: s.enabled !== false,
                codeTarget: { scriptId: s.id },
                scriptId: s.id,
                placements: scriptPlacements?.[s.id],
                canBecomeStrategy: analyzeScriptKind(s.code).kind !== "strategy",
                busy: runningScriptIds?.includes(s.id) === true,
              }));
            const allOptions = [...builtinOptions, ...customOptions, ...communityOptions, ...scriptOptions].filter((option) =>
              categoryFilter === null
                ? true
                : categoryFilter === FAVORITES_CATEGORY
                  ? favoriteIndicatorIds.includes(option.key)
                  : option.category === categoryFilter
            );
            const groups: { category: string; options: PickerOption[] }[] = [];
            for (const option of allOptions) {
              const group = groups.find((g) => g.category === option.category);
              if (group) group.options.push(option);
              else groups.push({ category: option.category, options: [option] });
            }
            if (!showVolumeOption && groups.length === 0) {
              // Two different "nothing here" cases, which want two different messages: an
              // empty "Mes scripts" is the normal state of a chart nobody has written a script
              // for yet (nothing is wrong, and the message should say what a script *is* for),
              // whereas an empty result anywhere else really is a search that matched nothing.
              if (categoryFilter === COMMUNITY_CATEGORY && !query) {
                return (
                  <p className="lq-chart__indicator-picker-empty">
                    {uiText("Aucun indicateur partagé pour l'instant. Les indicateurs publics des membres apparaîtront ici : un clic l'ajoute à votre graphique, en lecture seule.", "No shared indicator yet. Members' public indicators will appear here: one click adds it to your chart, read-only.", "Ningún indicador compartido por ahora. Los indicadores públicos de los miembros aparecerán aquí: un clic lo añade a tu gráfico, en solo lectura.")}
                  </p>
                );
              }
              if (categoryFilter === FAVORITES_CATEGORY) {
                return (
                  <p className="lq-chart__indicator-picker-empty">
                    {uiText("Aucun favori. L'étoile au bout de chaque ligne épingle un indicateur ici — de quoi retrouver les quelques-uns que vous utilisez vraiment sans reparcourir tout le catalogue.", "No favorites. The star at the end of each row pins an indicator here — a way to find the few you really use without browsing the whole catalog again.", "Ningún favorito. La estrella al final de cada fila fija un indicador aquí — para encontrar los pocos que usas de verdad sin recorrer todo el catálogo.")}
                  </p>
                );
              }
              if (categoryFilter === STRATEGIES_CATEGORY && !scripts.some((s) => analyzeScriptKind(s.code).kind === "strategy")) {
                return (
                  <p className="lq-chart__indicator-picker-empty">
                    {uiText(
                      "Aucune stratégie pour l'instant. Une stratégie est un script qui prend des positions : d'abord testées sur un compte simulé dans le panneau qui s'ouvre sous les bougies. Écrivez ",
                      "No strategy yet. A strategy is a script that takes positions: first tested on a simulated account in the panel that opens below the candles. Write ",
                      "Ninguna estrategia por ahora. Una estrategia es un script que toma posiciones: primero probadas en una cuenta simulada en el panel que se abre bajo las velas. Escribe "
                    )}
                    <code>@strategy</code>
                    {uiText(
                      " en haut d'un script pour en faire une, ou partez d'un indicateur existant via son bouton «\u00a0</>\u00a0».",
                      " at the top of a script to make one, or start from an existing indicator with its \"</>\" button.",
                      " al principio de un script para crear una, o parte de un indicador existente con su botón «</>»."
                    )}
                  </p>
                );
              }
              if (categoryFilter === QUANT_CATEGORY && !scripts.some((s) => analyzeScriptKind(s.code).kind === "quant")) {
                return <p className="lq-chart__indicator-picker-empty">{uiText("Aucune analyse @quant pour l'instant.", "No @quant analysis yet.", "Ningún análisis @quant por ahora.")}</p>;
              }
              if (categoryFilter === REPORT_CATEGORY && !scripts.some((s) => analyzeScriptKind(s.code).kind === "report")) {
                return <p className="lq-chart__indicator-picker-empty">{uiText("Aucun rapport @report pour l'instant.", "No @report report yet.", "Ningún informe @report por ahora.")}</p>;
              }
              if (categoryFilter === SCRIPTS_CATEGORY && !scripts.some((s) => analyzeScriptKind(s.code).kind === "indicator")) {
                return (
                  <p className="lq-chart__indicator-picker-empty">
                    {uiText(
                      "Aucun script pour l'instant. Un script est un indicateur que vous écrivez vous-même : ouvrez l'éditeur («\u00a0</>\u00a0» dans la barre d'outils) pour en créer un, ou partez du code d'un indicateur intégré via son propre bouton «\u00a0</>\u00a0» dans cette liste.",
                      "No script yet. A script is an indicator you write yourself: open the editor (\"</>\" in the toolbar) to create one, or start from the code of a built-in indicator with its own \"</>\" button in this list.",
                      "Ningún script por ahora. Un script es un indicador que escribes tú mismo: abre el editor («</>» en la barra de herramientas) para crear uno, o parte del código de un indicador integrado con su propio botón «</>» en esta lista."
                    )}
                  </p>
                );
              }
              return <p className="lq-chart__indicator-picker-empty">{uiText(`Aucun indicateur ne correspond à « ${indicatorSearchQuery} ».`, `No indicator matches "${indicatorSearchQuery}".`, `Ningún indicador coincide con «${indicatorSearchQuery}».`)}</p>;
            }
            // Ajout depuis la fenêtre : l'indicateur remonte en tête de « Utilisés récemment » (pas quand un clic éteint un
            // script déjà actif).
            const select = (option: PickerOption) => {
              option.onSelect();
              if (option.enabled !== true) onIndicatorUsed?.(option.key);
            };
            // « Utilisés récemment » : champ vide, catégorie « Toutes », hors ouverture depuis un panneau.
            const optionByKey = new Map(allOptions.map((o) => [o.key, o]));
            const recentOptions =
              !query && categoryFilter === null && !onPane
                ? visibleRecentIndicators(recentIndicatorIds ?? [], (key) => optionByKey.has(key), hiddenIndicatorKinds).map((key) => optionByKey.get(key)!)
                : [];
            // Une ligne du catalogue (rendue aussi dans « Utilisés récemment », d'où `rowKey`).
            const renderOption = (option: PickerOption, rowKey: string) => {
                      const data: PickerPreview = {
                        key: option.key,
                        label: option.label,
                        category: option.category,
                        pane: option.pane,
                        ...(option.descriptionKind ? { descriptionKind: option.descriptionKind } : {}),
                        ...(option.hint !== undefined ? { hint: option.hint } : {}),
                        ...(option.author ? { author: option.author } : {}),
                        ...(option.presentCount !== undefined ? { presentCount: option.presentCount } : {}),
                        ...(option.reserved ? { reserved: true } : {}),
                        ...(option.busy ? { busy: true } : {}),
                        ...(option.scriptId !== undefined ? { scriptId: option.scriptId } : {}),
                        pick: () => {
                          if ((option.presentCount ?? 0) > 0) onDuplicate({ label: option.label, onAdd: () => select(option), onRemove: option.onRemoveExisting! });
                          else select(option);
                        },
                      };
                      if (!firstPreviewRef.current) firstPreviewRef.current = data;
                      return (
                      <div
                        key={rowKey}
                        onMouseEnter={() => setPreview(data)}
                        onFocusCapture={() => setPreview(data)}
                        className={[
                          "lq-chart__indicator-picker-option",
                          (option.presentCount ?? 0) > 0 && "lq-chart__indicator-picker-option--active",
                          option.reserved && "lq-chart__indicator-picker-option--reserved",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        <button
                          type="button"
                          className="lq-chart__indicator-picker-select"
                          // Disabled rather than merely ignored: a row that still looks clickable
                          // and does nothing teaches the reader to click harder, which is exactly
                          // the double-add this exists to prevent.
                          disabled={option.busy === true || option.reserved === true}
                          onClick={() => {
                            if ((option.presentCount ?? 0) > 0) onDuplicate({ label: option.label, onAdd: () => select(option), onRemove: option.onRemoveExisting! });
                            else select(option);
                            // Indicateur choisi : la recherche se vide et le champ reprend le focus, prêt pour le
                            // suivant (la liste revient sur la catégorie sélectionnée).
                            onPicked();
                          }}
                          title={
                            option.hint !== undefined && option.busy !== true && !option.reserved
                              ? option.hint
                              : option.busy === true
                              ? uiText("Chargement du script…", "Loading the script…", "Cargando el script…")
                              : option.reserved
                                ? uiText(`${EQUITY_ONLY_NOTE} : indisponible pour ce symbole`, `${equityOnlyNote()}: unavailable for this symbol`, `${equityOnlyNote()}: no disponible para este símbolo`)
                                : option.enabled === undefined
                                ? undefined
                                : option.enabled
                                  ? uiText("Désactiver ce script", "Disable this script", "Desactivar este script")
                                  : uiText("Activer ce script", "Enable this script", "Activar este script")
                          }
                        >
                          {option.busy === true && (
                            <span className="lq-chart__indicator-picker-spinner" aria-label={uiText("Chargement du script", "Loading the script", "Cargando el script")} role="status" />
                          )}
                          <span className="lq-chart__indicator-picker-name">
                            {option.label}
                            {option.author && <span className="lq-chart__indicator-picker-author"> · {uiText("par", "by", "por")} {option.author}</span>}
                          </span>
                          {/* The trailing marks travel together, in one group the row's own
                              `space-between` pushes to the right edge. The "already added" mark used
                              to sit loose between the name and the badges, which put it in the
                              middle of the row with nothing either side of it. */}
                          <span className="lq-chart__indicator-picker-marks">
                            {option.reserved && <span className="lq-chart__indicator-picker-reserved">{equityOnlyNote()}</span>}
                            {(option.presentCount ?? 0) > 0 &&
                              (() => {
                                const count = option.presentCount ?? 0;
                                /* The count is only spelled out past one: "Ajouté ×1" says nothing
                                   "Ajouté" does not, and reads as though something were being
                                   counted for its own sake. The full sentence stays in the title,
                                   which is also where it survives the narrow layout below — the
                                   tick can carry a tooltip but not a number. */
                                const label =
                                  count > 1
                                    ? uiText(`Affiché ${count} fois sur ce graphique`, `Shown ${count} times on this chart`, `Mostrado ${count} veces en este gráfico`)
                                    : uiText("Déjà affiché sur ce graphique", "Already shown on this chart", "Ya mostrado en este gráfico");
                                return (
                                  <>
                                    {/* Both are rendered; the stylesheet picks. A container query on
                                        the row swaps the word for the tick once the row is too
                                        narrow to hold it, which is a question about *this row's*
                                        width — the picker is a side panel on one layout and a wide
                                        modal on another — and not about the viewport's. */}
                                    <span className="lq-chart__indicator-picker-added" title={label}>
                                      {uiText("Ajouté", "Added", "Añadido")}{count > 1 ? ` \u00d7${count}` : ""}
                                    </span>
                                    <span className="lq-chart__indicator-picker-check" title={label}>
                                      <CheckIcon size={13} />
                                    </span>
                                  </>
                                );
                              })()}
                            {/* One badge per place this row's output lands — "price" first, so a
                                row that does both always reads in the same order. */}
                            {(option.placements?.length ? option.placements : [option.pane])
                              .slice()
                              .sort((a, b) => (a === b ? 0 : a === "price" ? -1 : 1))
                              .map((placement) => (
                                <span
                                  key={placement}
                                  className="lq-chart__indicators-manager-badge"
                                  title={placement === "price" ? uiText("Superposé au prix", "Overlaid on price", "Superpuesto al precio") : uiText("Panneau séparé", "Separate pane", "Panel separado")}
                                >
                                  {placement === "price" ? <OverlayBadgeIcon size={13} /> : <PaneBadgeIcon size={13} />}
                                </span>
                              ))}
                          </span>
                        </button>
                        {option.codeTarget !== undefined && (
                          <button
                            type="button"
                            className="lq-chart__pane-header-action"
                            onClick={() => setCodeTarget(option.codeTarget!)}
                            aria-label={uiText(`Code de ${option.label}`, `Code of ${option.label}`, `Código de ${option.label}`)}
                            title={uiText("Voir le code", "View the code", "Ver el código")}
                          >
                            <CodeIcon size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          className={[
                            "lq-chart__pane-header-action",
                            favoriteIndicatorIds.includes(option.key) && "lq-chart__indicator-picker-star--on",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          onClick={() => toggleFavoriteIndicator(option.key)}
                          aria-label={
                            favoriteIndicatorIds.includes(option.key)
                              ? uiText(`Retirer ${option.label} des favoris`, `Remove ${option.label} from favorites`, `Quitar ${option.label} de favoritos`)
                              : uiText(`Ajouter ${option.label} aux favoris`, `Add ${option.label} to favorites`, `Añadir ${option.label} a favoritos`)
                          }
                          title={favoriteIndicatorIds.includes(option.key) ? uiText("Retirer des favoris", "Remove from favorites", "Quitar de favoritos") : uiText("Ajouter aux favoris", "Add to favorites", "Añadir a favoritos")}
                        >
                          <StarIcon size={13} />
                        </button>
                        {option.canBecomeStrategy && onCreateStrategyFromIndicator && (
                          <button
                            type="button"
                            className="lq-chart__pane-header-action"
                            onClick={() => onCreateStrategyFromIndicator(option.scriptId!)}
                            aria-label={uiText(`Créer une stratégie à partir de ${option.label}`, `Create a strategy from ${option.label}`, `Crear una estrategia a partir de ${option.label}`)}
                            title={uiText("Créer une stratégie à partir de cet indicateur", "Create a strategy from this indicator", "Crear una estrategia a partir de este indicador")}
                          >
                            <TrendLineIcon size={13} />
                          </button>
                        )}
                        {option.scriptId !== undefined && onDeleteScript && (
                          <button
                            type="button"
                            className="lq-chart__pane-header-action"
                            onClick={() => onRequestDeleteScript({ id: option.scriptId!, name: option.label })}
                            aria-label={uiText(`Supprimer ${option.label}`, `Delete ${option.label}`, `Eliminar ${option.label}`)}
                            title={uiText("Supprimer ce script", "Delete this script", "Eliminar este script")}
                          >
                            <TrashIcon size={13} />
                          </button>
                        )}
                        {option.descriptionKind && (
                          <button
                            type="button"
                            className="lq-chart__pane-header-action"
                            onClick={() => setInfoKind(option.descriptionKind!)}
                            aria-label={uiText(`À propos de ${option.label}`, `About ${option.label}`, `Acerca de ${option.label}`)}
                          >
                            <InfoIcon size={13} />
                          </button>
                        )}
                        {option.descriptionKind && <IndicatorHelpButton kind={option.descriptionKind} />}
                      </div>
                      );
            };
            return (
              <>
                {/* Comme « Recherches récentes » / « Tous les symboles » de l'onglet Symboles. */}
                {recentOptions.length > 0 && (
                  <>
                    <p className="lq-chart__symbol-search-section">{uiText("Utilisés récemment", "Recently used", "Usados recientemente")}</p>
                    <div className="lq-chart__indicator-picker-group">{recentOptions.map((option) => renderOption(option, `recent:${option.key}`))}</div>
                    <p className="lq-chart__symbol-search-section">{uiText("Tous les indicateurs", "All indicators", "Todos los indicadores")}</p>
                  </>
                )}
                {/* Volume isn't part of INDICATOR_CATALOG — it's the caller's own data (not
                    something computed), driven by `showVolume`/the volume pane's own header
                    rather than an `Indicator` entry — but it's still just as valid an "add a
                    pane" choice as RSI/CHOP/MACD, so it gets a slot here too, re-showing the
                    pane if it was previously collapsed or removed. */}
                {showVolumeOption && (
                  <div className="lq-chart__indicator-picker-group">
                    <div className="lq-chart__indicator-picker-group-label">{volumeLabel()}</div>
                    <div className="lq-chart__indicator-picker-option">
                      <button
                        type="button"
                        className="lq-chart__indicator-picker-select"
                        onClick={() => setVolumePaneState("expanded")}
                      >
                        <span className="lq-chart__indicator-picker-name">{volumeLabel()}</span>
                        <span className="lq-chart__indicators-manager-badge" title={uiText("Panneau séparé", "Separate pane", "Panel separado")}>
                          <PaneBadgeIcon size={13} />
                        </span>
                      </button>
                      <button
                        type="button"
                        className="lq-chart__pane-header-action"
                        onClick={() => setInfoKind("volume")}
                        aria-label={uiText(`À propos de ${volumeLabel()}`, `About ${volumeLabel()}`, `Acerca de ${volumeLabel()}`)}
                      >
                        <InfoIcon size={13} />
                      </button>
                    </div>
                  </div>
                )}
                {groups.map((group) => (
                  <div className="lq-chart__indicator-picker-group" key={group.category}>
                    <div className="lq-chart__indicator-picker-group-label">
                      {pickerCategoryLabel(group.category)}
                      {/* Toute la catégorie réservée aux actions (Fondamentaux sur un indice) : la mention dès son titre. */}
                      {group.options.every((o) => o.reserved) && <span className="lq-chart__indicator-picker-group-reserved"> · {equityOnlyNote()}</span>}
                    </div>
                    {group.options.map((option) => renderOption(option, option.key))}
                  </div>
                ))}
              </>
            );
          })()}
        </div>
        <PickerPreviewPane
          preview={preview ?? firstPreviewRef.current}
          expanded={previewExpanded}
          setExpanded={setPreviewExpanded}
          favorite={(k) => favoriteIndicatorIds.includes(k)}
          toggleFavorite={toggleFavoriteIndicator}
          setInfoKind={setInfoKind}
          onPicked={onPicked}
        />
        </div>
    </>
  );
}

/** Volet de droite : illustration, nom, bouton « Ajouter au graphique », description repliable et informations. */
function PickerPreviewPane({
  preview,
  expanded,
  setExpanded,
  favorite,
  toggleFavorite,
  setInfoKind,
  onPicked,
}: {
  preview: PickerPreview | null;
  expanded: boolean;
  setExpanded: (v: boolean) => void;
  favorite: (key: string) => boolean;
  toggleFavorite: (key: string) => void;
  setInfoKind: (target: IndicatorInfoTarget | null) => void;
  onPicked: () => void;
}) {
  const key = preview?.key;
  useEffect(() => setExpanded(false), [key, setExpanded]);
  if (!preview) return <aside className="lq-chart__indicator-preview lq-chart__indicator-preview--empty" aria-hidden="true" />;
  const Diagram = preview.descriptionKind ? INDICATOR_DIAGRAMS[preview.descriptionKind] : undefined;
  const description = preview.descriptionKind ? indicatorDescription(preview.descriptionKind) : preview.hint;
  const fav = favorite(preview.key);
  const count = preview.presentCount ?? 0;
  const disabled = preview.busy === true || preview.reserved === true;
  return (
    <aside className="lq-chart__indicator-preview" aria-label={uiText(`Aperçu : ${preview.label}`, `Preview: ${preview.label}`, `Vista previa: ${preview.label}`)}>
      <div className={["lq-chart__indicator-preview-shot", !Diagram && "lq-chart__indicator-preview-shot--empty"].filter(Boolean).join(" ")}>
        {Diagram ? <Diagram /> : preview.pane === "price" ? <OverlayBadgeIcon size={28} /> : <PaneBadgeIcon size={28} />}
      </div>
      <div className="lq-chart__indicator-preview-head">
        <h3 className="lq-chart__indicator-preview-title">{preview.label}</h3>
        <span className="lq-chart__indicator-preview-sub">
          {pickerCategoryLabel(preview.category)}
          {preview.author ? ` · ${uiText("par", "by", "por")} ${preview.author}` : ""}
        </span>
      </div>
      <div className="lq-chart__indicator-preview-actions">
        <button
          type="button"
          className="lq-chart__indicator-preview-add"
          disabled={disabled}
          onClick={() => {
            preview.pick();
            onPicked();
          }}
        >
          <PlusIcon size={13} />
          {preview.scriptId !== undefined ? uiText("Activer / désactiver", "Enable / disable", "Activar / desactivar") : uiText("Ajouter au graphique", "Add to chart", "Añadir al gráfico")}
        </button>
        <button
          type="button"
          className={["lq-chart__indicator-preview-icon", fav && "lq-chart__indicator-picker-star--on"].filter(Boolean).join(" ")}
          onClick={() => toggleFavorite(preview.key)}
          aria-pressed={fav}
          aria-label={fav ? uiText("Retirer des favoris", "Remove from favorites", "Quitar de favoritos") : uiText("Ajouter aux favoris", "Add to favorites", "Añadir a favoritos")}
          title={fav ? uiText("Retirer des favoris", "Remove from favorites", "Quitar de favoritos") : uiText("Ajouter aux favoris", "Add to favorites", "Añadir a favoritos")}
        >
          <StarIcon size={14} />
        </button>
        {preview.descriptionKind && (
          <button
            type="button"
            className="lq-chart__indicator-preview-icon"
            onClick={() => setInfoKind(preview.descriptionKind!)}
            aria-label={uiText("Fiche complète", "Full sheet", "Ficha completa")}
            title={uiText("Fiche complète", "Full sheet", "Ficha completa")}
          >
            <InfoIcon size={14} />
          </button>
        )}
      </div>
      {description && (
        <section className="lq-chart__indicator-preview-section">
          <h4>{uiText("Ce qu'il montre", "What it shows", "Lo que muestra")}</h4>
          <div className={["lq-chart__indicator-preview-text", !expanded && "lq-chart__indicator-preview-text--clamped"].filter(Boolean).join(" ")}>
            <InfoText>{description}</InfoText>
          </div>
          <button type="button" className="lq-chart__indicator-preview-more" onClick={() => setExpanded(!expanded)}>
            {expanded ? uiText("Moins", "Less", "Menos") : uiText("Plus", "More", "Más")}
          </button>
        </section>
      )}
      <section className="lq-chart__indicator-preview-section">
        <h4>{uiText("Informations", "Details", "Información")}</h4>
        <dl className="lq-chart__indicator-preview-info">
          <div>
            <dt>{uiText("Catégorie", "Category", "Categoría")}</dt>
            <dd>{pickerCategoryLabel(preview.category)}</dd>
          </div>
          <div>
            <dt>{uiText("Affichage", "Display", "Visualización")}</dt>
            <dd>{preview.pane === "price" ? uiText("Sur les prix", "On price", "Sobre el precio") : uiText("Panneau séparé", "Separate pane", "Panel separado")}</dd>
          </div>
          <div>
            <dt>{uiText("Sur ce graphique", "On this chart", "En este gráfico")}</dt>
            <dd>{count > 0 ? uiText(`Ajouté ×${count}`, `Added ×${count}`, `Añadido ×${count}`) : uiText("Non", "No", "No")}</dd>
          </div>
          {preview.reserved && (
            <div>
              <dt>{uiText("Disponibilité", "Availability", "Disponibilidad")}</dt>
              <dd>{equityOnlyNote()}</dd>
            </div>
          )}
        </dl>
      </section>
    </aside>
  );
}
