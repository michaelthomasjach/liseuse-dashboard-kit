import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { symbolBadgeLetters } from "../symbolSearchCatalog";
import { Modal } from "../../../primitives/Modal";
import { Input } from "../../../forms/Input";
import { SearchIcon, CloseIcon, RefreshIcon, CheckIcon, PlusIcon, StarIcon, LayersIcon, SparkleIcon } from "../../../icons";
import type { SymbolSearchCategory } from "../interfaces/SymbolSearchCategory.interface";
import type { SymbolSearchResult } from "../interfaces/SymbolSearchResult.interface";
import type { SymbolSearchList } from "../interfaces/SymbolSearchList.interface";
import type { TrendLineDrawing, OverlayDataPoint } from "../interfaces/TrendLineDrawing.interface";
import { symbolSearchCategories, symbolSearchText, defaultSymbolLogoColor } from "../symbolSearchCatalog";
import { uiText } from "../uiText";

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
  /** Assistant IA dans la même fenêtre : le champ de recherche, sur toute la largeur, sert aussi de demande (Entrée sur
   *  une phrase), et une bascule « Symboles / Assistant IA » en haut des résultats montre la liste ou la conversation. */
  ai?: SymbolSearchAi;
}

export interface SymbolSearchAi {
  /** La conversation (AiPanel intégré), avec nouvelle conversation et liste des conversations. */
  panel: ReactNode;
  mode: "symbols" | "ai";
  onModeChange: (mode: "symbols" | "ai") => void;
  /** Envoie une demande à l'assistant. */
  onAsk: (text: string) => void;
  busy?: boolean;
}

/** Bascule automatique vers « Assistant IA » quand le texte saisi ne trouve aucun symbole (recherche terminée), et
 *  retour sur « Symboles » quand le texte est effacé ou retrouve des symboles, seulement si c'est cette bascule
 *  automatique qui avait ouvert l'IA (un choix manuel n'est jamais écrasé). Renvoie le nouvel état, ou null. */
export function nextAutoAiMode(s: {
  enabled: boolean;
  query: string;
  pending: boolean;
  /** Nombre de symboles montrés ; undefined : pas encore de résultats. */
  resultCount: number | undefined;
  mode: "symbols" | "ai";
  auto: boolean;
}): { mode: "symbols" | "ai"; auto: boolean } | null {
  if (!s.enabled) return null;
  const q = s.query.trim();
  const settled = !s.pending && s.resultCount !== undefined;
  if (s.mode === "symbols" && q && settled && s.resultCount === 0) return { mode: "ai", auto: true };
  if (s.mode === "ai" && s.auto && (!q || (settled && s.resultCount! > 0))) return { mode: "symbols", auto: false };
  return null;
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
  // Bascule automatique « Symboles » ⇄ « Assistant IA » (voir `nextAutoAiMode`) : résultats de l'hôte seulement (pas
  // une liste de l'utilisateur), fenêtre de choix du symbole avec l'IA disponible.
  const autoAiRef = useRef(false);
  // Texte pour lequel l'utilisateur a choisi lui-même l'onglet : pas de bascule automatique tant qu'il ne change pas.
  const manualQueryRef = useRef<string | null>(null);
  const autoEnabled = symbolSearchOpen && Boolean(ai) && symbolSearchMode === "select" && !activeListId;
  const autoMode = ai?.mode ?? "symbols";
  const autoCount = symbolSearchResults?.length;
  const onModeChange = ai?.onModeChange;
  useEffect(() => {
    if (!onModeChange) return;
    const next = nextAutoAiMode({ enabled: autoEnabled, query: symbolSearchQuery, pending: symbolSearchPending, resultCount: autoCount, mode: autoMode, auto: autoAiRef.current });
    if (!next || (next.mode === "ai" && manualQueryRef.current === symbolSearchQuery.trim())) return;
    manualQueryRef.current = null;
    autoAiRef.current = next.auto;
    onModeChange(next.mode);
  }, [autoEnabled, symbolSearchQuery, symbolSearchPending, autoCount, autoMode, onModeChange]);
  useEffect(() => {
    if (symbolSearchOpen) return;
    autoAiRef.current = false;
    manualQueryRef.current = null;
  }, [symbolSearchOpen]);
  /** Choix de l'utilisateur (bascule, Entrée) : la bascule automatique ne le défait plus. */
  const chooseMode = (mode: "symbols" | "ai") => {
    autoAiRef.current = false;
    manualQueryRef.current = symbolSearchQuery.trim();
    ai?.onModeChange(mode);
  };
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
  const aiEnabled = Boolean(ai) && symbolSearchMode === "select";
  const showAi = aiEnabled && ai!.mode === "ai";
  // Texte saisi sans aucun symbole trouvé (une phrase, une question) : le champ prend le halo de l'IA.
  const aiGlow = aiEnabled && (showAi ? Boolean(symbolSearchQuery.trim()) : Boolean(needle) && items.length === 0 && shownResults !== undefined);
  const searchInput = (
          <Input
            containerClassName={["lq-chart__symbol-search-field", aiEnabled && "lq-chart__symbol-search-field--ai-ready", aiGlow && "lq-chart__symbol-search-field--ai"].filter(Boolean).join(" ")}
            placeholder={ai ? (ai.mode === "ai" ? uiText("Posez une question à l'assistant…", "Ask the assistant…", "Pregunta al asistente…") : uiText("Rechercher un symbole, ou poser une question (Entrée)", "Search a symbol, or ask a question (Enter)", "Buscar un símbolo, o hacer una pregunta (Intro)")) : text.placeholder}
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
              if (!ai || e.key !== "Enter" || e.nativeEvent.isComposing) return;
              const q = symbolSearchQuery.trim();
              if (!q || (ai.mode !== "ai" && !looksLikeAiRequest(q))) return;
              e.preventDefault();
              ai.onAsk(q);
              chooseMode("ai");
              setSymbolSearchQuery("");
            }}
          />
  );
  const replacedLabel = replaceOverlay ? [replaceOverlay.overlaySymbol, replaceOverlay.overlaySymbolName].filter(Boolean).join(" · ") : "";
  return (
    <Modal
      open
      onClose={() => setSymbolSearchOpen(false)}
      title={replacing ? `${uiText("Remplacer", "Replace", "Reemplazar")} ${replacedLabel}` : adding ? uiText("Ajouter un symbole", "Add symbol", "Añadir un símbolo") : (title ?? text.title)}
      footer={null}
      size="wide"
    >
      {/* Left/right split (see .lq-chart__modal-split's own doc) — search + category filters on
          the left, results on the right, each scrolling on its own. */}
      {aiEnabled && <div className="lq-chart__symbol-search-top">{searchInput}</div>}
      <div className="lq-chart__modal-split lq-chart__symbol-search-split">
        <div className="lq-chart__modal-split-sidebar">
          {!aiEnabled && searchInput}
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
        <div className={["lq-chart__modal-split-content lq-chart__symbol-search-results", showAi && "lq-chart__symbol-search-results--ai"].filter(Boolean).join(" ")}>
          {aiEnabled && (
            <div className="lq-chart__symbol-search-mode" role="tablist" aria-label={uiText("Afficher", "Show", "Mostrar")}>
              <button type="button" role="tab" aria-selected={!showAi} className={["lq-chart__symbol-search-mode-btn", !showAi && "lq-chart__symbol-search-mode-btn--active"].filter(Boolean).join(" ")} onClick={() => chooseMode("symbols")}>
                <SearchIcon size={12} /> {uiText("Symboles", "Symbols", "Símbolos")}
              </button>
              <button type="button" role="tab" aria-selected={showAi} className={["lq-chart__symbol-search-mode-btn", showAi && "lq-chart__symbol-search-mode-btn--active"].filter(Boolean).join(" ")} onClick={() => chooseMode("ai")}>
                <SparkleIcon size={11} /> {uiText("Assistant IA", "AI assistant", "Asistente IA")}
                {ai!.busy && <span className="lq-chart__symbol-search-mode-busy" aria-hidden="true" />}
              </button>
            </div>
          )}
          {showAi ? (
            <div className="lq-chart__symbol-search-ai">{ai!.panel}</div>
          ) : items.length === 0 ? (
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
