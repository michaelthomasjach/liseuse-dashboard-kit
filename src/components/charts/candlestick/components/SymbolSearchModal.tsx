import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { symbolBadgeLetters } from "../symbolSearchCatalog";
import { Modal } from "../../../primitives/Modal";
import { Input } from "../../../forms/Input";
import { SearchIcon, CloseIcon, RefreshIcon, CheckIcon, PlusIcon, StarIcon, LayersIcon, SparkleIcon, ActivityIcon } from "../../../icons";
import { nextAutoTab, symbolsAnswerQuery, type IndicatorQueryMatch, type SymbolSearchTab } from "../symbolSearchTabs";
import type { SymbolSearchCategory } from "../interfaces/SymbolSearchCategory.interface";
import type { SymbolSearchResult } from "../interfaces/SymbolSearchResult.interface";
import type { SymbolSearchList } from "../interfaces/SymbolSearchList.interface";
import type { TrendLineDrawing, OverlayDataPoint } from "../interfaces/TrendLineDrawing.interface";
import { symbolSearchCategories, symbolSearchText, defaultSymbolLogoColor } from "../symbolSearchCatalog";
import { uiText } from "../uiText";
import { observeElementSize } from "../../../../internal/observeElementSize";
import { RotatingTitle } from "./RotatingTitle";
import { useInertialScrollRegion } from "../../../primitives/inertialScrollRegion";

export interface SymbolSearchModalProps {
  /** Default "Symbol search" (CandlestickChart's own usage) — override for a differently-purposed
   *  reuse of this same search+category+results shell (see ChartWorkspace's own "add a symbol to
   *  this watchlist" modal, which reuses this component with its own title and no favorites/
   *  overlay affordances at all). */
  title?: string;
  symbolSearchOpen: boolean;
  setSymbolSearchOpen: (open: boolean) => void;
  /** "add" : un clic sur un résultat l'ajoute au graphique (comparaison) au lieu de changer de symbole ;
   *  "replace" : il remplace le symbole comparé `replaceOverlay`. */
  symbolSearchMode?: "select" | "add" | "replace";
  /** Symbole comparé à remplacer (mode « replace »). */
  replaceOverlay?: TrendLineDrawing | null;
  handleReplaceSymbolOverlay?: (drawingId: string, result: SymbolSearchResult) => void;
  symbolSearchQuery: string;
  setSymbolSearchQuery: (query: string) => void;
  symbolSearchCategory: SymbolSearchCategory;
  setSymbolSearchCategory: (category: SymbolSearchCategory) => void;
  symbolSearchResults: SymbolSearchResult[] | undefined;
  /** Voir `CandlestickChartProps.symbolSearchPending` : recherche de l'hôte en cours (pas encore de réponse). */
  symbolSearchPending?: boolean;
  /** Listes de l'utilisateur, proposées sous les catégories (voir `CandlestickChartProps.symbolLists`). */
  symbolLists?: SymbolSearchList[];
  /** Voir `CandlestickChartProps.recentSymbols`. */
  recentSymbols?: SymbolSearchResult[];
  /** Voir `CandlestickChartProps.onAddToSymbolList` : l'étoile ouvre alors le choix de la liste. */
  onAddToSymbolList?: (listId: string, result: SymbolSearchResult) => void;
  onRemoveFromSymbolList?: (listId: string, result: SymbolSearchResult) => void;
  /** Voir `CandlestickChartProps.onCreateSymbolList` : « Nouvelle liste » sous « Mes listes » et dans le choix de la
   *  liste de l'étoile. */
  onCreateSymbolList?: (name: string, result?: SymbolSearchResult) => void;
  /** The hover-revealed (always-visible once favorited) star button — omitted entirely, on both
   *  props at once, for a reuse of this modal with no favorites concept of its own. */
  favoriteSymbolIds?: string[];
  toggleFavoriteSymbol?: (id: string) => void;
  onSymbolSelect: ((result: SymbolSearchResult) => void) | undefined;
  onAddSymbolOverlay: ((result: SymbolSearchResult) => OverlayDataPoint[] | Promise<OverlayDataPoint[]>) | undefined;
  symbolOverlays: TrendLineDrawing[];
  addingOverlaySymbols: Set<string>;
  handleAddSymbolOverlay: (result: SymbolSearchResult) => void;
  removeSymbolOverlay: (ticker: string) => void;
  /** Assistant IA dans la même fenêtre (onglet « Assistant IA ») : le champ de recherche sert aussi de demande (Entrée
   *  sur une phrase), et la conversation prend toute la largeur. */
  ai?: SymbolSearchAi;
  /** Onglet « Indicateurs » : le catalogue des indicateurs, filtré par le même champ. */
  indicatorTab?: SymbolSearchIndicators;
  /** Onglet affiché (« Symboles », « Indicateurs », « Assistant IA »), tenu par l'appelant : ses points d'entrée
   *  ouvrent la fenêtre directement sur l'un d'eux. */
  searchTab?: SymbolSearchTab;
  onSearchTabChange?: (tab: SymbolSearchTab) => void;
}

export interface SymbolSearchAi {
  /** La conversation (AiPanel intégré), avec nouvelle conversation et liste des conversations. */
  panel: ReactNode;
  /** Envoie une demande à l'assistant. */
  onAsk: (text: string) => void;
  busy?: boolean;
}

export interface SymbolSearchIndicators {
  /** Rend l'onglet : la colonne des catégories puis le corps (liste et aperçu), placés dans la séparation gauche /
   *  droite de la fenêtre. `onPicked` vide le champ et lui rend le focus après un choix. */
  render: (ctx: { query: string; onPicked: () => void }) => ReactNode;
  /** Le texte saisi désigne-t-il un indicateur (voir `indicatorQueryMatch`) ? Sert la bascule automatique. */
  match: (query: string) => IndicatorQueryMatch;
  /** Ouverte depuis le clic droit sur un panneau : seul l'onglet « Indicateurs », qui pose sur ce panneau. */
  targetPaneLabel?: string;
}

/** Une phrase plutôt qu'un symbole : plusieurs mots, ou une question. */
export function looksLikeAiRequest(text: string): boolean {
  const t = text.trim();
  return t.endsWith("?") || t.split(/\s+/).length >= 3;
}

/** The "Symbol search" modal (opened by clicking `symbol` when `symbolSearch` is on, or reused
 *  wholesale by ChartWorkspace's own "add a symbol to this watchlist" flow — see `title`): a
 *  search field, single-select category pills, and the results list — each row can be clicked to
 *  fire `onSymbolSelect` (its own meaning depends on the caller: change the main symbol, or add to
 *  a watchlist), starred as a favorite (only when both `favoriteSymbolIds`/`toggleFavoriteSymbol`
 *  are provided), or (when `onAddSymbolOverlay` is provided) added as a comparison overlay via its
 *  own hover-revealed "+" (a checkmark once active, a spinner while the caller's promise is in
 *  flight). */
export function SymbolSearchModal({
  title,
  symbolSearchOpen,
  setSymbolSearchOpen,
  symbolSearchMode = "select",
  symbolSearchQuery,
  setSymbolSearchQuery,
  symbolSearchCategory,
  setSymbolSearchCategory,
  symbolSearchResults,
  symbolSearchPending = false,
  symbolLists,
  recentSymbols,
  onAddToSymbolList,
  onRemoveFromSymbolList,
  onCreateSymbolList,
  favoriteSymbolIds,
  toggleFavoriteSymbol,
  onSymbolSelect,
  onAddSymbolOverlay,
  symbolOverlays,
  addingOverlaySymbols,
  handleAddSymbolOverlay,
  removeSymbolOverlay,
  replaceOverlay,
  handleReplaceSymbolOverlay,
  ai,
  indicatorTab: indicators,
  searchTab = "symbols",
  onSearchTabChange,
}: SymbolSearchModalProps) {
  // Mode « add » : la fenêtre reste ouverte pendant le chargement du symbole choisi (pastille de chargement sur sa
  // ligne), puis se ferme dès qu'il est sur le graphique ; en cas d'échec elle reste ouverte pour réessayer.
  const [pendingAdd, setPendingAdd] = useState<string | null>(null);
  useEffect(() => {
    if (!pendingAdd || addingOverlaySymbols.has(pendingAdd)) return;
    const added = symbolOverlays.some((d) => d.overlaySymbol === pendingAdd);
    setPendingAdd(null);
    if (added) setSymbolSearchOpen(false);
  }, [pendingAdd, addingOverlaySymbols, symbolOverlays, setSymbolSearchOpen]);
  // Liste de l'utilisateur choisie à gauche (null : les résultats de l'hôte, par catégorie).
  const [activeListId, setActiveListId] = useState<string | null>(null);
  // Résultat dont on choisit la liste (étoile), quand l'hôte fournit ses listes et leur ajout.
  const [listPickerFor, setListPickerFor] = useState<SymbolSearchResult | null>(null);
  useEffect(() => {
    if (!symbolSearchOpen) {
      setPendingAdd(null);
      setActiveListId(null);
      setListPickerFor(null);
    }
  }, [symbolSearchOpen]);
  // Onglets : « Symboles » (choix du symbole), « Indicateurs », « Assistant IA ». Les modes « add » / « replace »
  // (symbole comparé) n'ont que la liste ; ouverte depuis un panneau, la fenêtre n'a que les indicateurs.
  const selectMode = symbolSearchMode === "select";
  const tabs: SymbolSearchTab[] = !selectMode
    ? ["symbols"]
    : indicators?.targetPaneLabel !== undefined
      ? ["indicators"]
      : [...(onSymbolSelect || !indicators ? (["symbols"] as const) : []), ...(indicators ? (["indicators"] as const) : []), ...(ai ? (["ai"] as const) : [])];
  const tab: SymbolSearchTab = tabs.includes(searchTab) ? searchTab : tabs[0];
  const showTabs = tabs.length > 1;
  // Bascule automatique selon le texte saisi (voir `nextAutoTab`) : résultats de l'hôte seulement (pas une liste de
  // l'utilisateur). `auto` : l'onglet affiché vient de cette bascule ; `locked` : choix de l'utilisateur (onglet
  // cliqué, fenêtre ouverte sur un onglet précis), gardé jusqu'à ce qu'il efface le texte.
  const autoRef = useRef(false);
  const lockedRef = useRef(false);
  // Le texte va être vidé par la fenêtre elle-même (demande envoyée, indicateur ajouté) : ce n'est pas l'utilisateur
  // qui l'efface, son choix tient toujours.
  const keepLockRef = useRef(false);
  const requestedTabRef = useRef<SymbolSearchTab | null>(null);
  const prevQueryRef = useRef(symbolSearchQuery);
  const wasOpenRef = useRef(false);
  const setTab = (next: SymbolSearchTab) => {
    requestedTabRef.current = next;
    onSearchTabChange?.(next);
  };
  // Ouverture, ou onglet changé de l'extérieur (raccourci, menu…) : un onglet précis demandé, c'est un choix.
  useLayoutEffect(() => {
    if (!symbolSearchOpen) {
      wasOpenRef.current = false;
      autoRef.current = false;
      lockedRef.current = false;
      requestedTabRef.current = null;
      return;
    }
    if (!wasOpenRef.current || requestedTabRef.current !== tab) {
      lockedRef.current = !wasOpenRef.current ? tab !== "symbols" : true;
      autoRef.current = false;
    }
    wasOpenRef.current = true;
    requestedTabRef.current = tab;
  }, [symbolSearchOpen, tab]);
  const autoEnabled = symbolSearchOpen && showTabs && !activeListId;
  const indicatorMatch = indicators && autoEnabled ? indicators.match(symbolSearchQuery) : null;
  const symbolHit = autoEnabled && indicatorMatch === "prefix" ? symbolsAnswerQuery(symbolSearchQuery, symbolSearchResults) : false;
  const autoCount = symbolSearchResults?.length;
  // Avant l'affichage (useLayoutEffect) : l'onglet change dans la même image que le texte, sans clignoter.
  useLayoutEffect(() => {
    const q = symbolSearchQuery.trim();
    const wasTyped = prevQueryRef.current.trim() !== "";
    prevQueryRef.current = symbolSearchQuery;
    if (!q && wasTyped) {
      if (keepLockRef.current) keepLockRef.current = false;
      else lockedRef.current = false;
    }
    if (!autoEnabled || !onSearchTabChange) return;
    const next = nextAutoTab({ tabs, query: symbolSearchQuery, pending: symbolSearchPending, resultCount: autoCount, symbolHit, indicatorMatch, tab, auto: autoRef.current, locked: lockedRef.current });
    if (!next) return;
    autoRef.current = next.auto;
    setTab(next.tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoEnabled, symbolSearchQuery, symbolSearchPending, autoCount, symbolHit, indicatorMatch, tab]);
  /** Choix de l'utilisateur (onglet cliqué, Entrée) : la bascule automatique ne le défait plus tant que le texte reste. */
  const chooseTab = (next: SymbolSearchTab) => {
    autoRef.current = false;
    lockedRef.current = true;
    setTab(next);
  };
  const searchInputRef = useRef<HTMLInputElement>(null);
  /** Indicateur ajouté : champ vidé et refocalisé, l'onglet reste celui des indicateurs pour le suivant. */
  const onIndicatorPicked = () => {
    autoRef.current = false;
    if (symbolSearchQuery.trim()) keepLockRef.current = true;
    setSymbolSearchQuery("");
    searchInputRef.current?.focus();
  };
  // Fond de l'onglet actif qui glisse d'un onglet à l'autre (même mécanisme que l'indicateur de `Tabs`) : un seul
  // élément placé par transform / largeur sous l'onglet actif. Premier placement (ouverture) et redimensionnement sans
  // transition ; changement d'onglet, manuel ou automatique, en glissant.
  const modeBarRef = useRef<HTMLDivElement>(null);
  // Toutes les zones qui défilent dans la fenêtre (symboles et menu de gauche, indicateurs et leur aperçu, fil de
  // l'Assistant IA) : inertie de la molette et du glisser à la souris, comme le graphique.
  const splitRef = useRef<HTMLDivElement>(null);
  useInertialScrollRegion(splitRef);
  const modeThumbRef = useRef<HTMLSpanElement>(null);
  const modeThumbPlacedRef = useRef(false);
  const modeTabCount = symbolSearchOpen ? tabs.length : 0;
  useLayoutEffect(() => {
    const bar = modeBarRef.current;
    const thumb = modeThumbRef.current;
    if (!bar || !thumb) {
      modeThumbPlacedRef.current = false;
      return;
    }
    const place = (animate: boolean) => {
      const active = bar.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!active) {
        thumb.style.opacity = "0";
        return;
      }
      const transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
      const width = `${active.offsetWidth}px`;
      const height = `${active.offsetHeight}px`;
      // Rien n'a bougé (premier rappel du ResizeObserver, juste après un changement d'onglet) : ne pas couper la
      // transition en cours.
      if (thumb.style.transform === transform && thumb.style.width === width && thumb.style.height === height) return;
      thumb.dataset.animate = animate && modeThumbPlacedRef.current ? "true" : "false";
      thumb.style.transform = transform;
      thumb.style.width = width;
      thumb.style.height = height;
      thumb.style.opacity = "1";
      modeThumbPlacedRef.current = true;
    };
    place(true);
    return observeElementSize(bar, () => place(false));
  }, [tab, modeTabCount]);
  const listsEnabled = Boolean(symbolLists?.length && onAddToSymbolList);
  const listsOf = (ticker: string) => (symbolLists ?? []).filter((l) => l.symbols.some((s) => s.ticker === ticker));
  if (!symbolSearchOpen) return null;
  // Textes dans la langue de l'interface (`indicatorLanguage` / `locale` du graphique).
  const text = symbolSearchText();
  const activeList = activeListId ? (symbolLists?.find((l) => l.id === activeListId) ?? null) : null;
  const needle = symbolSearchQuery.trim().toLowerCase();
  const shownResults = activeList
    ? activeList.symbols.filter((r) => !needle || r.ticker.toLowerCase().includes(needle) || r.name.toLowerCase().includes(needle))
    : symbolSearchResults;
  // Sans texte saisi, catégorie « Toutes » : les derniers symboles consultés d'abord, puis tous les autres.
  const recent = !activeList && !needle && symbolSearchCategory === "all" ? (recentSymbols ?? []) : [];
  const recentIds = new Set(recent.map((r) => r.id));
  type Item = { header: string } | { result: SymbolSearchResult };
  const items: Item[] = recent.length
    ? [
        { header: text.recent },
        ...recent.map((result) => ({ result })),
        { header: text.allSymbols },
        ...(shownResults ?? []).filter((r) => !recentIds.has(r.id)).map((result) => ({ result })),
      ]
    : (shownResults ?? []).map((result) => ({ result }));
  const adding = symbolSearchMode === "add" && Boolean(onAddSymbolOverlay);
  const replacing = symbolSearchMode === "replace" && Boolean(onAddSymbolOverlay && replaceOverlay && handleReplaceSymbolOverlay);
  const aiEnabled = tabs.includes("ai");
  const showAi = aiEnabled && tab === "ai";
  const showIndicators = tab === "indicators" && Boolean(indicators);
  // Texte saisi sans aucun symbole trouvé (une phrase, une question) : le champ prend le halo de l'IA.
  const aiGlow = aiEnabled && (showAi ? Boolean(symbolSearchQuery.trim()) : tab === "symbols" && Boolean(needle) && items.length === 0 && shownResults !== undefined);
  // Le champ au-dessus des colonnes dès qu'il y a des onglets (ou hors de l'onglet « Symboles ») ; seul, dans la
  // colonne de gauche, pour une simple recherche de symbole.
  const inputOnTop = showTabs || tab !== "symbols";
  const searchInput = (
          <Input
            containerClassName={["lq-chart__symbol-search-field", aiEnabled && "lq-chart__symbol-search-field--ai-ready", aiGlow && "lq-chart__symbol-search-field--ai"].filter(Boolean).join(" ")}
            ref={searchInputRef}
            placeholder={
              showAi
                ? uiText("Posez une question à l'assistant…", "Ask the assistant…", "Pregunta al asistente…")
                : tab === "indicators"
                  ? aiEnabled
                    ? uiText("Rechercher un indicateur, ou poser une question (Entrée)", "Search an indicator, or ask a question (Enter)", "Buscar un indicador, o hacer una pregunta (Intro)")
                    : uiText("Rechercher un indicateur…", "Search for an indicator…", "Buscar un indicador…")
                  : aiEnabled
                    ? uiText("Rechercher un symbole, un indicateur, ou poser une question (Entrée)", "Search a symbol, an indicator, or ask a question (Enter)", "Buscar un símbolo, un indicador, o hacer una pregunta (Intro)")
                    : text.placeholder
            }
            value={symbolSearchQuery}
            onChange={(e) => setSymbolSearchQuery(e.target.value)}
            leadingIcon={<SearchIcon size={14} />}
            trailingIcon={
              symbolSearchQuery || aiEnabled ? (
                <span className="lq-chart__symbol-search-trailing">
                  {symbolSearchQuery && (
                    <button
                      type="button"
                      className="lq-chart__symbol-search-clear"
                      onClick={() => setSymbolSearchQuery("")}
                      aria-label={text.clear}
                    >
                      <CloseIcon size={12} />
                    </button>
                  )}
                  {aiEnabled && (
                    <span className="lq-chart__symbol-search-sparkle" aria-hidden="true">
                      <SparkleIcon size={14} animated={aiGlow} />
                    </span>
                  )}
                </span>
              ) : undefined
            }
            // Focus automatique sur ordinateur seulement : sur écran tactile, il ouvrirait le clavier d'office.
            autoFocus={typeof window === "undefined" || !window.matchMedia?.("(pointer: coarse)").matches}
            onKeyDown={(e) => {
              if (!ai || !aiEnabled || e.key !== "Enter" || e.nativeEvent.isComposing) return;
              const q = symbolSearchQuery.trim();
              if (!q || (!showAi && !looksLikeAiRequest(q))) return;
              e.preventDefault();
              ai.onAsk(q);
              chooseTab("ai");
              keepLockRef.current = true;
              setSymbolSearchQuery("");
            }}
          />
  );
  const replacedLabel = replaceOverlay ? [replaceOverlay.overlaySymbol, replaceOverlay.overlaySymbolName].filter(Boolean).join(" · ") : "";
  // Titre animé (plusieurs onglets, titre par défaut) : il fait défiler ce que la fenêtre sait faire, un libellé par
  // onglet. Sur l'onglet « Symboles » (celui par défaut) il tourne ; sur « Indicateurs » ou « Assistant IA », choisis à
  // la main ou par la bascule automatique, il se fixe sur le libellé de cet onglet, qui dit ce que fait le champ.
  const tabTitle = (t: SymbolSearchTab) =>
    t === "symbols"
      ? uiText("Rechercher un symbole", "Search a symbol", "Buscar un símbolo")
      : t === "indicators"
        ? uiText("Rechercher un indicateur", "Search an indicator", "Buscar un indicador")
        : uiText("Poser une question", "Ask a question", "Hacer una pregunta");
  const rotatingTitle = !replacing && !adding && title === undefined && showTabs && tabs.includes("symbols");
  return (
    <Modal
      open
      onClose={() => setSymbolSearchOpen(false)}
      title={
        rotatingTitle ? (
          <RotatingTitle labels={tabs.map(tabTitle)} pinned={tab === "symbols" ? null : tabTitle(tab)} accessibleLabel={tabTitle(tab)} />
        ) : replacing
          ? `${uiText("Remplacer", "Replace", "Reemplazar")} ${replacedLabel}`
          : adding
            ? uiText("Ajouter un symbole", "Add symbol", "Añadir un símbolo")
            : tab === "indicators"
              ? indicators?.targetPaneLabel !== undefined
                ? uiText(`Ajouter un indicateur sur ${indicators.targetPaneLabel}`, `Add an indicator on ${indicators.targetPaneLabel}`, `Añadir un indicador en ${indicators.targetPaneLabel}`)
                : uiText("Ajouter un indicateur", "Add an indicator", "Añadir un indicador")
              : tab === "ai"
                ? uiText("Assistant IA", "AI assistant", "Asistente IA")
                : (title ?? text.title)
      }
      footer={null}
      size="wide"
      // Avec le catalogue des indicateurs : la fenêtre élargie (liste et aperçu), la même taille sur chaque onglet.
      className={tabs.includes("indicators") ? "lq-chart__symbol-search-modal--large" : undefined}
    >
      {/* Left/right split (see .lq-chart__modal-split's own doc) — search + category filters on
          the left, results on the right, each scrolling on its own. */}
      {inputOnTop && <div className="lq-chart__symbol-search-top">{searchInput}</div>}
      {/* Onglets sur toute la largeur, sous le champ et au-dessus des colonnes : ils ne bougent pas quand la colonne de
          gauche change ou disparaît (Assistant IA). */}
      {showTabs && (
        <div ref={modeBarRef} className="lq-chart__symbol-search-mode lq-chart__symbol-search-mode--sliding" role="tablist" aria-label={uiText("Afficher", "Show", "Mostrar")}>
          <span ref={modeThumbRef} className="lq-chart__symbol-search-mode-thumb" aria-hidden="true" />
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === tab}
              className={["lq-chart__symbol-search-mode-btn", t === tab && "lq-chart__symbol-search-mode-btn--active"].filter(Boolean).join(" ")}
              onClick={() => chooseTab(t)}
            >
              {t === "symbols" ? (
                <>
                  <SearchIcon size={12} /> {uiText("Symboles", "Symbols", "Símbolos")}
                </>
              ) : t === "indicators" ? (
                <>
                  <ActivityIcon size={12} /> {uiText("Indicateurs", "Indicators", "Indicadores")}
                </>
              ) : (
                <>
                  <SparkleIcon size={11} /> {uiText("Assistant IA", "AI assistant", "Asistente IA")}
                  {ai?.busy && <span className="lq-chart__symbol-search-mode-busy" aria-hidden="true" />}
                </>
              )}
            </button>
          ))}
        </div>
      )}
      {/* Left/right split (see .lq-chart__modal-split's own doc) — filters on the left, results on the right, each
          scrolling on its own ; l'Assistant IA prend toute la largeur. */}
      <div ref={splitRef} className={["lq-chart__modal-split lq-chart__symbol-search-split", showAi && "lq-chart__symbol-search-split--ai"].filter(Boolean).join(" ")}>
        {showAi ? (
          <div className="lq-chart__modal-split-content lq-chart__symbol-search-results lq-chart__symbol-search-results--ai">
            <div className="lq-chart__symbol-search-ai">{ai!.panel}</div>
          </div>
        ) : showIndicators ? (
          indicators!.render({ query: symbolSearchQuery, onPicked: onIndicatorPicked })
        ) : (
          <>
        <div className="lq-chart__modal-split-sidebar">
          {!inputOnTop && searchInput}
          {/* Single-select pills, not checkboxes (CheckboxButton) — only one category filters
              the results at a time, same "active" visual convention as the timeframe/
              display-mode menus above. */}
          <div className="lq-chart__symbol-search-categories lq-chart__modal-filter-list--vertical">
            {/* Avec les listes de l'utilisateur, sa liste « Favoris » remplace la catégorie du même nom. */}
            {symbolSearchCategories().filter((cat) => !(symbolLists?.length && cat.value === "favorites")).map((cat) => (
              <button
                key={cat.value}
                type="button"
                className={[
                  "lq-chart__symbol-search-category",
                  !activeList && cat.value === symbolSearchCategory && "lq-chart__symbol-search-category--active",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => {
                  setActiveListId(null);
                  setSymbolSearchCategory(cat.value);
                }}
                aria-pressed={!activeList && cat.value === symbolSearchCategory}
              >
                {cat.label}
              </button>
            ))}
          </div>
          {/* Listes de l'utilisateur (favoris, surveillance…) : une liste choisie remplace les
              résultats par ses propres symboles, filtrés par le texte saisi. */}
          {((symbolLists && symbolLists.length > 0) || onCreateSymbolList) && (
            <div className="lq-chart__symbol-search-categories lq-chart__modal-filter-list--vertical lq-chart__symbol-search-lists" role="group" aria-label={text.myLists}>
              <span className="lq-chart__symbol-search-lists-title">{text.myLists}</span>
              {(symbolLists ?? []).map((list) => (
                <button
                  key={list.id}
                  type="button"
                  className={["lq-chart__symbol-search-category", list.id === activeListId && "lq-chart__symbol-search-category--active"].filter(Boolean).join(" ")}
                  onClick={() => setActiveListId(list.id)}
                  aria-pressed={list.id === activeListId}
                >
                  {list.name}
                  <span className="lq-chart__symbol-search-list-count">{list.symbols.length}</span>
                </button>
              ))}
              {onCreateSymbolList && <NewSymbolListForm onCreate={(name) => onCreateSymbolList(name)} />}
            </div>
          )}
        </div>
        <div className="lq-chart__modal-split-content lq-chart__symbol-search-results">
          {items.length === 0 ? (
            <p className="lq-chart__symbol-search-empty">{activeList ? (needle ? text.noMatchInList : text.emptyList) : text.noResults}</p>
          ) : (
            items.map((item, i) => {
              if ("header" in item) {
                return (
                  <p key={`h-${item.header}`} className="lq-chart__symbol-search-section">
                    {item.header}
                  </p>
                );
              }
              const result = item.result;
              const isFavorite = favoriteSymbolIds?.includes(result.id) ?? false;
              const isOverlayActive = symbolOverlays.some((d) => d.overlaySymbol === result.ticker);
              const isOverlayLoading = addingOverlaySymbols.has(result.ticker);
              return (
                <div className="lq-chart__symbol-search-row" key={result.id}>
                  <button
                    type="button"
                    className="lq-chart__symbol-search-row-main"
                    onClick={() => {
                      if (replacing && replaceOverlay && handleReplaceSymbolOverlay) {
                        if (isOverlayLoading) return;
                        // Le même symbole, ou un symbole déjà comparé : rien à remplacer.
                        if (isOverlayActive) {
                          setSymbolSearchOpen(false);
                          return;
                        }
                        setPendingAdd(result.ticker);
                        handleReplaceSymbolOverlay(replaceOverlay.id, result);
                        return;
                      }
                      if (adding) {
                        if (isOverlayLoading) return;
                        if (isOverlayActive) {
                          removeSymbolOverlay(result.ticker);
                          setSymbolSearchOpen(false);
                        } else {
                          setPendingAdd(result.ticker);
                          handleAddSymbolOverlay(result);
                        }
                        return;
                      }
                      onSymbolSelect?.(result);
                      setSymbolSearchOpen(false);
                    }}
                    title={
                      replacing
                        ? isOverlayActive
                          ? uiText(`${result.ticker} est déjà sur le graphique`, `${result.ticker} is already on the chart`, `${result.ticker} ya está en el gráfico`)
                          : uiText(`Remplacer ${replaceOverlay?.overlaySymbol ?? ""} par ${result.ticker}`, `Replace ${replaceOverlay?.overlaySymbol ?? ""} with ${result.ticker}`, `Reemplazar ${replaceOverlay?.overlaySymbol ?? ""} por ${result.ticker}`)
                        : adding
                          ? isOverlayActive
                            ? uiText(`Retirer ${result.ticker} du graphique`, `Remove ${result.ticker} from the chart`, `Quitar ${result.ticker} del gráfico`)
                            : uiText(`Ajouter ${result.ticker} au graphique`, `Add ${result.ticker} to the chart`, `Añadir ${result.ticker} al gráfico`)
                          : undefined
                    }
                  >
                    <SymbolSearchLogo result={result} fallbackColor={result.logoColor ?? defaultSymbolLogoColor(i)} />
                    {/* « CAC 40 - ^FCHI » : le nom d'abord, le ticker ensuite ; le ticker seul quand le nom n'apprend rien. */}
                    <SymbolSearchTicker text={result.name && result.name !== result.ticker ? `${result.name} - ${result.ticker}` : result.ticker} />
                    {result.onInfo && (
                      <span
                        role="button"
                        tabIndex={0}
                        className="lq-chart__symbol-search-info"
                        title={result.infoLabel ?? uiText("Détails", "Details", "Detalles")}
                        aria-label={result.infoLabel ?? uiText(`Détails de ${result.ticker}`, `${result.ticker} details`, `Detalles de ${result.ticker}`)}
                        onClick={(e) => {
                          e.stopPropagation();
                          result.onInfo?.();
                        }}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter" && e.key !== " ") return;
                          e.preventDefault();
                          e.stopPropagation();
                          result.onInfo?.();
                        }}
                      >
                        <LayersIcon size={13} />
                      </span>
                    )}
                    <span className="lq-chart__symbol-search-name" />
                    <span className="lq-chart__symbol-search-source">
                      {(adding || replacing) && isOverlayLoading ? <RefreshIcon size={14} className="lq-chart__symbol-search-overlay-spinner" aria-label={uiText("Chargement…", "Loading…", "Cargando…")} /> : result.source}
                    </span>
                  </button>
                  {/* Compare against the main symbol — hover-revealed like the favorite star,
                      but stays visible once active too, same reasoning. Turns into a checkmark
                      (click removes it) once that symbol is already an overlay, and a spinner
                      while onAddSymbolOverlay's own promise is in flight — a plain one-way "add"
                      button couldn't reflect either without the caller tracking that state
                      itself, which returning the data instead lets the chart do here. Only
                      rendered when the caller actually supports it (onAddSymbolOverlay set) —
                      a "+" that silently did nothing would be worse than no button at all. */}
                  {onAddSymbolOverlay && !replacing && (
                    <button
                      type="button"
                      className={[
                        "lq-chart__symbol-search-overlay",
                        isOverlayActive && "lq-chart__symbol-search-overlay--active",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      onClick={() => (isOverlayActive ? removeSymbolOverlay(result.ticker) : handleAddSymbolOverlay(result))}
                      disabled={isOverlayLoading}
                      aria-label={isOverlayActive
                          ? uiText(`Retirer ${result.ticker} de la comparaison`, `Remove ${result.ticker} from comparison`, `Quitar ${result.ticker} de la comparación`)
                          : uiText(`Comparer avec ${result.ticker}`, `Compare with ${result.ticker}`, `Comparar con ${result.ticker}`)}
                      title={isOverlayActive
                          ? uiText(`Retirer ${result.ticker} de la comparaison`, `Remove ${result.ticker} from comparison`, `Quitar ${result.ticker} de la comparación`)
                          : uiText(`Comparer avec ${result.ticker}`, `Compare with ${result.ticker}`, `Comparar con ${result.ticker}`)}
                    >
                      {isOverlayLoading ? (
                        <RefreshIcon size={14} className="lq-chart__symbol-search-overlay-spinner" />
                      ) : isOverlayActive ? (
                        <CheckIcon size={14} />
                      ) : (
                        <PlusIcon size={14} />
                      )}
                    </button>
                  )}
                  {/* Invisible until the row is hovered/focused (see charts-shared.css) — unless
                      already favorited, in which case it stays visible so favorited results
                      can actually be told apart from a glance, not just while hovering. Only
                      rendered when the caller actually supports favorites (both props set) — same
                      "no half-working button" reasoning as onAddSymbolOverlay's own "+" above. */}
                  {/* Listes de l'hôte : l'étoile ouvre le choix de la liste (pleine si le symbole est déjà rangé). */}
                  {listsEnabled && (
                    <button
                      type="button"
                      className={["lq-chart__symbol-search-favorite", listsOf(result.ticker).length > 0 && "lq-chart__symbol-search-favorite--active"].filter(Boolean).join(" ")}
                      onClick={() => setListPickerFor(result)}
                      aria-label={uiText(`Ajouter ${result.ticker} à une liste`, `Add ${result.ticker} to a list`, `Añadir ${result.ticker} a una lista`)}
                      title={listsOf(result.ticker).length > 0 ? `${uiText("Dans :", "In:", "En:")} ${listsOf(result.ticker).map((l) => l.name).join(", ")}` : uiText("Ajouter à une liste (favoris, surveillance…)", "Add to a list (favorites, watchlist…)", "Añadir a una lista (favoritos, seguimiento…)")}
                    >
                      <StarIcon size={14} fill={listsOf(result.ticker).length > 0 ? "currentColor" : "none"} />
                    </button>
                  )}
                  {!listsEnabled && favoriteSymbolIds && toggleFavoriteSymbol && (
                  <button
                    type="button"
                    className={[
                      "lq-chart__symbol-search-favorite",
                      isFavorite && "lq-chart__symbol-search-favorite--active",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => toggleFavoriteSymbol(result.id)}
                    aria-label={isFavorite
                        ? uiText(`Retirer ${result.ticker} des favoris`, `Remove ${result.ticker} from favorites`, `Quitar ${result.ticker} de favoritos`)
                        : uiText(`Ajouter ${result.ticker} aux favoris`, `Add ${result.ticker} to favorites`, `Añadir ${result.ticker} a favoritos`)}
                  >
                    <StarIcon size={14} fill={isFavorite ? "currentColor" : "none"} />
                  </button>
                  )}
                </div>
              );
            })
          )}
        </div>
          </>
        )}
      </div>
      {listPickerFor && (
        <Modal open onClose={() => setListPickerFor(null)} title={uiText(`Ajouter ${listPickerFor.ticker} à une liste`, `Add ${listPickerFor.ticker} to a list`, `Añadir ${listPickerFor.ticker} a una lista`)} footer={null}>
          <div className="lq-chart__symbol-list-picker" role="group" aria-label={uiText("Listes", "Lists", "Listas")}>
            {(symbolLists ?? []).map((list) => {
              const inList = list.symbols.some((s) => s.ticker === listPickerFor.ticker);
              return (
                <button
                  key={list.id}
                  type="button"
                  className={["lq-chart__symbol-list-picker-row", inList && "lq-chart__symbol-list-picker-row--in"].filter(Boolean).join(" ")}
                  aria-pressed={inList}
                  onClick={() => (inList ? onRemoveFromSymbolList?.(list.id, listPickerFor) : onAddToSymbolList?.(list.id, listPickerFor))}
                  disabled={inList && !onRemoveFromSymbolList}
                >
                  <span className="lq-chart__symbol-list-picker-check">{inList ? <CheckIcon size={14} /> : <PlusIcon size={14} />}</span>
                  <span className="lq-chart__symbol-list-picker-name">{list.name}</span>
                  <span className="lq-chart__symbol-search-list-count">{list.symbols.length}</span>
                </button>
              );
            })}
            {onCreateSymbolList && (
              <NewSymbolListForm
                hint={uiText(`${listPickerFor.ticker} y sera ajouté.`, `${listPickerFor.ticker} will be added to it.`, `${listPickerFor.ticker} se añadirá a ella.`)}
                onCreate={(name) => {
                  onCreateSymbolList(name, listPickerFor);
                  setListPickerFor(null);
                }}
              />
            )}
          </div>
        </Modal>
      )}
    </Modal>
  );
}

/** « Nouvelle liste » : un bouton, puis un champ pour son nom (Entrée crée la liste, Échap annule). */
function NewSymbolListForm({ onCreate, hint }: { onCreate: (name: string) => void; hint?: string }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  if (!editing) {
    return (
      <button type="button" className="lq-chart__symbol-search-category lq-chart__symbol-list-new" onClick={() => setEditing(true)}>
        <PlusIcon size={12} />
        {uiText("Nouvelle liste", "New list", "Nueva lista")}
      </button>
    );
  }
  const submit = () => {
    const n = name.trim();
    if (!n) return;
    onCreate(n);
    setName("");
    setEditing(false);
  };
  return (
    <form
      className="lq-chart__symbol-list-new-form"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Input
        size="small"
        aria-label={uiText("Nom de la nouvelle liste", "New list name", "Nombre de la nueva lista")}
        placeholder={uiText("Nom de la liste", "List name", "Nombre de la lista")}
        value={name}
        maxLength={40}
        autoFocus
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            setEditing(false);
            setName("");
          }
        }}
      />
      {hint && <span className="lq-chart__symbol-list-new-hint">{hint}</span>}
      <span className="lq-chart__symbol-list-new-actions">
        <button type="button" className="lq-chart__symbol-search-category" onClick={() => { setEditing(false); setName(""); }}>
          {uiText("Annuler", "Cancel", "Cancelar")}
        </button>
        <button type="submit" className="lq-chart__symbol-search-category lq-chart__symbol-search-category--active" disabled={!name.trim()}>
          {uiText("Créer", "Create", "Crear")}
        </button>
      </span>
    </form>
  );
}

/** Logo d'une ligne : l'image quand elle existe, sinon (absente ou introuvable) les initiales sur une pastille de
 *  couleur — jamais une image cassée. */
function SymbolSearchLogo({ result, fallbackColor }: { result: SymbolSearchResult; fallbackColor: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [result.logoUrl]);
  const showImage = !!result.logoUrl && !failed;
  return (
    <span className="lq-chart__symbol-search-logo" style={showImage ? undefined : { backgroundColor: fallbackColor }}>
      {showImage ? <img src={result.logoUrl} alt="" loading="lazy" onError={() => setFailed(true)} /> : symbolBadgeLetters(result.ticker, result.name)}
    </span>
  );
}

/** Vitesse du défilement d'un nom trop long, en pixels par seconde. */
const TICKER_SCROLL_PX_PER_S = 28;

/**
 * Nom d'une ligne, limité à une quinzaine de caractères pour ne jamais déborder sur la place de cotation et l'étoile des
 * listes. Un nom plus long défile d'un bout à l'autre, en marquant une pause à chaque extrémité, pour être lu en entier.
 */
function SymbolSearchTicker({ text }: { text: string }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const box = boxRef.current;
    const inner = textRef.current;
    if (!box || !inner) return;
    const measure = () => setShift(Math.max(0, Math.ceil(inner.scrollWidth - box.clientWidth)));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [text]);
  const scrolls = shift > 1;
  // Trajet + pauses (30 % de l'aller) : la durée suit la longueur du nom.
  const seconds = Math.max(3, (shift / TICKER_SCROLL_PX_PER_S) / 0.7);
  return (
    <span ref={boxRef} className={["lq-chart__symbol-search-ticker", scrolls && "lq-chart__symbol-search-ticker--scroll"].filter(Boolean).join(" ")} title={scrolls ? text : undefined}>
      <span
        ref={textRef}
        className="lq-chart__symbol-search-ticker-text"
        style={scrolls ? ({ "--lq-ticker-shift": `-${shift + 12}px`, "--lq-ticker-duration": `${seconds.toFixed(2)}s` } as CSSProperties) : undefined}
      >
        {text}
      </span>
    </span>
  );
}
