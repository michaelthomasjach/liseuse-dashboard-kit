import { useEffect, useMemo, useRef, useState } from "react";
import { symbolBadgeLetters } from "../candlestick/symbolSearchCatalog";
import { Popover } from "../../forms/Popover";
import { Checkbox } from "../../forms/Checkbox";
import { Input } from "../../forms/Input";
import { Modal } from "../../primitives/Modal";
import { SymbolSearchModal } from "../candlestick/components/SymbolSearchModal";
import { ChartContextMenu, type ChartContextMenuItem } from "../candlestick/components/ChartContextMenu";
import { WatchlistExposureModal } from "./WatchlistExposureModal";
import type { WatchlistEarningsRow, WatchlistDividendRow, WatchlistNewsItem } from "./WatchlistExposureModal";
import { useSymbolSearchState } from "../candlestick/hooks/useSymbolSearchState";
import { defaultSymbolLogoColor } from "../candlestick/symbolSearchCatalog";
import { useWatchlistRowDrag, watchlistDropZoneProps, watchlistRowProps } from "./useWatchlistRowDrag";
import { useWatchlistSectionDrag } from "./useWatchlistSectionDrag";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  PlusIcon,
  MoreHorizontalIcon,
  GripIcon,
  SettingsIcon,
  TrashIcon,
  PieChartIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  CloseIcon,
} from "../../icons";
import { uiLocale, uiText } from "../candlestick/uiText";
import type { SymbolSearchCategory } from "../candlestick/interfaces/SymbolSearchCategory.interface";
import type { SymbolSearchResult } from "../candlestick/interfaces/SymbolSearchResult.interface";
import type { ChartWorkspaceWatchlist, ChartWorkspaceWatchlistRow, ChartWorkspaceWatchlistSection } from "./ChartWorkspaceWatchlist.interface";
import { formatNumber } from "../../../theme/numberFormat";

// Matches the CSS default `.lq-chart-workspace__watchlist-cell` itself falls back to — the JS
// value is what actually drives width from here on (see startColumnResize below), the CSS one is
// only ever read before a caller's own render has passed anything through inline styles yet.
const DEFAULT_COLUMN_WIDTH = 68;
const MIN_COLUMN_WIDTH = 40;

export interface WatchlistPanelProps {
  watchlists: ChartWorkspaceWatchlist[];
  activeWatchlistId: string | undefined;
  onSelectWatchlist: (id: string) => void;
  visibleColumnIds: Set<string>;
  onVisibleColumnIdsChange: (ids: Set<string>) => void;
  /** Fires when a row is clicked — same "which symbol should the chart show now" role
   *  `CandlestickChart`'s own `onSymbolSelect` already plays for the main symbol search, just
   *  sourced from a watchlist row instead. What "opens in the candle chart" actually means (which
   *  panel, in a multi-panel workspace) is entirely up to whatever the caller does with this. */
  onRowClick: ((row: ChartWorkspaceWatchlistRow, watchlistId: string) => void) | undefined;
  symbolSearchResults: SymbolSearchResult[] | undefined;
  onSymbolSearchChange: ((query: string, category: SymbolSearchCategory) => void) | undefined;
  onAddSymbol: ((watchlistId: string, result: SymbolSearchResult) => void) | undefined;
  onCreateWatchlist: ((name: string) => void) | undefined;
  onCreateSection: ((watchlistId: string, name: string) => void) | undefined;
  onRemoveRow: ((watchlistId: string, rowId: string, sectionId: string | null) => void) | undefined;
  /** Voir `ChartWorkspaceProps.onRenameWatchlistRow` : double-clic sur le nom d'une ligne pour le renommer. */
  onRenameRow?: ((watchlistId: string, rowId: string, name: string) => void) | undefined;
  onMoveRow: ((watchlistId: string, rowId: string, fromSectionId: string | null, toSectionId: string | null, toIndex: number) => void) | undefined;
  onRemoveSection: ((watchlistId: string, sectionId: string) => void) | undefined;
  onReorderSections: ((watchlistId: string, orderedSectionIds: string[]) => void) | undefined;
  /** Ferme le panneau (entrée « Fermer le panneau » du clic droit). */
  onClosePanel?: () => void;
  /** Passed straight through to the "Répartition" modal's own "Résultats"/"Dividendes"/
   *  "Actualités" tabs — see WatchlistExposureModal's own doc, this panel never reads them
   *  itself. */
  earnings?: WatchlistEarningsRow[];
  dividends?: WatchlistDividendRow[];
  news?: WatchlistNewsItem[];
  /** Drops this panel's own header row — the name+caret dropdown, the "Répartition" button and
   *  the "+"/"…" pair. Set by `ChartWorkspace` on its narrow layout (see its own
   *  `isMobileWorkspace`), where the topbar already lists every watchlist by name as its own
   *  button: the dropdown would be a second way to do what those buttons already do, and a
   *  header of four controls costs more of a phone's width than it earns. The "+" doesn't
   *  disappear with it — it moves up into that topbar, and reaches back in through
   *  `addSymbolRequestId` below. */
  mobile?: boolean;
  /** Opens the add-symbol modal whenever this number changes — how the topbar's own "+" reaches
   *  the modal on the `mobile` layout, where this panel no longer renders a "+" of its own.
   *  A counter rather than a boolean deliberately: the modal's real open state stays inside
   *  `useSymbolSearchState` (which drives the `onSymbolSearchChange` reporting effect off it),
   *  and a second copy up in the parent would drift the moment the modal is closed from the
   *  inside — closing it can't write back to a value the parent owns. Ignored while the initial
   *  value stays untouched, so mounting with any starting number never pops the modal open. */
  addSymbolRequestId?: number;
}

/**
 * The docked panel's own "watchlist" tab body (see `ChartWorkspace.tsx`'s own `activeTab`) — the
 * name+caret header (opens a dropdown to switch among `watchlists`, or create a new one), the
 * "+"/"…" action pair (add a symbol via the same `SymbolSearchModal` shell `CandlestickChart`
 * uses, toggle which optional columns show), and the table itself: an ungrouped row list plus any
 * named `sections` (collapsible, drag-and-drop between them via each row's own grip handle — see
 * `useWatchlistRowDrag`). Kept as its own file/component rather than inlined in
 * `ChartWorkspace.tsx` — enough of its own state (three popovers/modals, the add-symbol modal's
 * search state, column widths, section collapse) to read as a distinct unit, same "extract when
 * there's real internal complexity" call this library already makes for `ChartHeader`/
 * `ChartSidePanel`/etc.
 * Under `mobile` that whole header row is dropped and the table stands alone — see `mobile`'s
 * own doc; the only one of those controls that survives, the "+", moves up into the workspace
 * topbar and drives this panel's add-symbol modal through `addSymbolRequestId`.
 */
export function WatchlistPanel({
  watchlists,
  activeWatchlistId,
  onSelectWatchlist,
  visibleColumnIds,
  onVisibleColumnIdsChange,
  onRowClick,
  symbolSearchResults,
  onSymbolSearchChange,
  onAddSymbol,
  onCreateWatchlist,
  onCreateSection,
  onRemoveRow,
  onRenameRow,
  onMoveRow,
  onRemoveSection,
  onReorderSections,
  onClosePanel,
  earnings,
  dividends,
  mobile,
  addSymbolRequestId,
  news,
}: WatchlistPanelProps) {
  // Ligne en cours de renommage (double-clic sur son nom) et texte saisi.
  const [renaming, setRenaming] = useState<{ rowId: string; draft: string } | null>(null);
  // Menu du clic droit (à la place de celui du navigateur) : sur un symbole, ou sur le reste du panneau.
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; rowId: string | null; sectionId: string | null } | null>(null);
  // Symbole dont la corbeille a été cliquée : retiré seulement après confirmation.
  const [confirmDeleteRow, setConfirmDeleteRow] = useState<{ row: ChartWorkspaceWatchlistRow; sectionId: string | null } | null>(null);
  const renameClickTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (renameClickTimer.current) clearTimeout(renameClickTimer.current);
  }, []);
  const activeWatchlist = watchlists.find((w) => w.id === activeWatchlistId) ?? watchlists[0];
  const [watchlistMenuOpen, setWatchlistMenuOpen] = useState(false);
  const watchlistTriggerRef = useRef<HTMLButtonElement>(null);
  const [columnsMenuOpen, setColumnsMenuOpen] = useState(false);
  const columnsTriggerRef = useRef<HTMLButtonElement>(null);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [collapsedSectionIds, setCollapsedSectionIds] = useState<Set<string>>(new Set());
  // Which of the two "enter a name" modals is open, if either — a single piece of state (not two
  // separate booleans) since they're mutually exclusive and share one <NameModal/> render below.
  const [nameModal, setNameModal] = useState<"list" | "section" | null>(null);
  // The section a delete was just requested for, while it still needs confirming — only set when
  // that section actually has rows in it (see confirmRemoveSection below); an empty section is
  // removed immediately with no modal, since there's nothing a confirmation would be protecting.
  const [confirmDeleteSection, setConfirmDeleteSection] = useState<ChartWorkspaceWatchlistSection | null>(null);
  const [exposureModalOpen, setExposureModalOpen] = useState(false);
  // Which column the table's own rows are sorted by, if any — "symbol" (the always-present
  // ticker column) or one of `activeWatchlist.columns`' own ids. Pure view state (like
  // collapsedSectionIds/columnWidths below): sorting only changes what's *rendered*, never
  // `activeWatchlist.rows`/`section.rows` themselves — see toggleSort's own doc for why a manual
  // drag clears it instead of fighting it.
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  /** Which way each *figure* last moved, and the figure it moved from — one entry per row per
   *  column, keyed `rowId/columnId`.
   *
   *  Per cell rather than per row, because the columns do not move together: a price can rise on a
   *  day whose variation is still negative, and a row-wide tint driven by the price alone would
   *  paint that "Variation −1.50 %" green. Each figure answers for itself.
   *
   *  What a figure is *compared* by is the column's own `sortValue` when it returns a number —
   *  the comparable value it already declares for sorting, which is the same question asked of the
   *  same number. A column that declares none falls back to `row.price`, which is the row-wide
   *  behaviour this replaced, kept for callers who supply only that.
   *
   *  A ref for the numbers — they are compared, never rendered — and state for the directions,
   *  which are. Keyed by id rather than by index: a list that gets reordered or filtered would
   *  otherwise compare a symbol against whatever used to sit in its place, and flash every row on
   *  a sort.
   *
   *  Only a figure that actually *changed* is recorded. There used to be a third value, "same",
   *  for an update that arrived and left the number where it was — a real distinction in a feed,
   *  and one this component cannot make: what it sees is a new `rows` array, and a caller whose
   *  symbols tick independently hands it one every time *any* symbol moves. Reading that as "an
   *  update arrived for every row" bounced all thirty rows each time one of them moved. */
  const previousValuesRef = useRef<Record<string, number>>({});
  /** Per figure: which way it went, and how many times it has gone anywhere.
   *
   *  The counter is per figure and not global, and that is the whole point. It becomes the `key` of
   *  the element the animation runs on, so a figure that moved gets a new element and replays,
   *  while every figure that did not keeps the one it had and stays perfectly still. A single
   *  shared counter — which is what this was — re-keyed all ninety cells on every update, so one
   *  symbol ticking re-created the entire table and the whole thing animated in lockstep. */
  const [valueMoves, setValueMoves] = useState<Record<string, { dir: "up" | "down"; seq: number }>>({});
  /** Pending "stop tinting" timers, one per batch of moves. Held so unmounting can drop them and
   *  nothing else can — see the effect below for why cancelling them on every re-run was wrong. */
  const fadeTimersRef = useRef<number[]>([]);
  const allRows = useMemo(
    () => [...activeWatchlist.rows, ...(activeWatchlist.sections?.flatMap((section) => section.rows) ?? [])],
    [activeWatchlist],
  );
  const columns = useMemo(() => activeWatchlist?.columns ?? [], [activeWatchlist]);
  useEffect(() => {
    const moved: Record<string, "up" | "down"> = {};

    for (const row of allRows) {
      for (const column of columns) {
        // The column's own comparable value, or the row's price for a column that declares none.
        // A `sortValue` returning a string is a label, not a quantity — nothing to compare.
        const sorted = column.sortValue?.(row);
        const now = typeof sorted === "number" ? sorted : typeof row.price === "number" ? row.price : undefined;
        if (now === undefined || !Number.isFinite(now)) continue;
        const key = `${row.id}/${column.id}`;
        const before = previousValuesRef.current[key];
        previousValuesRef.current[key] = now;
        // A first sighting stays silent: a figure appearing has not moved, it has arrived. So does
        // one that came back identical — see the note on `valueMoves` for why that cannot be told
        // apart from "this row was re-rendered because a different symbol moved".
        if (before === undefined || before === now) continue;
        moved[key] = now > before ? "up" : "down";
      }
    }
    if (Object.keys(moved).length === 0) return;
    setValueMoves((current) => {
      const next = { ...current };
      for (const [key, dir] of Object.entries(moved)) next[key] = { dir, seq: (current[key]?.seq ?? 0) + 1 };
      return next;
    });
    // Cleared after the tint has had time to be seen. Without this a figure stays green from a
    // rise that happened minutes ago, which says something false about the present.
    // Each batch gets its own expiry, and this effect deliberately does **not** cancel it on
    // cleanup. It used to, and that was the bug: the effect re-runs whenever `rows` changes, which
    // with symbols ticking independently is several times a second, so every run cancelled the
    // previous batch's expiry before it could fire. Nothing was ever cleared — measured on the live
    // table, 30 of 30 rows sat permanently tinted. The timers are tracked instead and dropped only
    // when the panel goes away.
    const id = window.setTimeout(() => {
      setValueMoves((current) => {
        const next = { ...current };
        // Only the entries this batch wrote, and only if nothing has overwritten them since — a
        // figure that moved again inside the window keeps its newer tint rather than losing it to
        // this timeout.
        for (const [key, dir] of Object.entries(moved)) if (next[key]?.dir === dir) delete next[key];
        return next;
      });
      fadeTimersRef.current = fadeTimersRef.current.filter((timer) => timer !== id);
    }, 1400);
    fadeTimersRef.current.push(id);
  }, [allRows, columns]);

  useEffect(() => () => fadeTimersRef.current.forEach((timer) => window.clearTimeout(timer)), []);

  /** The row dropped a moment ago — see the arrival animation in ChartWorkspace.css. */
  const [justDroppedId, setJustDroppedId] = useState<string | null>(null);

  const { pressedRowId, draggingRowId, dropIndicator, dragOffsetY, startDrag } = useWatchlistRowDrag({
    // A finger has to hold the row for a second before it can be dragged — see the hook's own
    // `holdMs` doc: on a touch layout the first pixel of movement is a scroll, and a drag that
    // starts on it hijacks the list. A mouse keeps the immediate desktop behaviour.
    holdMs: mobile ? 1000 : 0,
    onMove: activeWatchlist
      ? ({ rowId, fromSectionId, toSectionId, toIndex }) => {
          // `toIndex` was computed against whatever order was actually *rendered* (see
          // useWatchlistRowDrag's own doc) — with a sort active, that's sortedRows' own order,
          // not activeWatchlist.rows/section.rows' own (unsorted) order the caller's onMoveRow
          // expects an index into. Translate by finding which row sits at that sorted position
          // and using *that* row's own index in the raw array instead — a no-op whenever no sort
          // is active (sortedRows returns the same array unchanged then, so this just re-finds
          // the same index). A manually-placed row would otherwise land somewhere unrelated to
          // where it was actually dropped the moment the sort below clears and the view snaps
          // back to unsorted order.
          const rawRows = toSectionId === null ? activeWatchlist.rows : (activeWatchlist.sections?.find((s) => s.id === toSectionId)?.rows ?? []);
          const displayedRows = sortedRows(rawRows).filter((r) => r.id !== rowId);
          const targetRow = displayedRows[toIndex];
          const rawIndex = targetRow ? rawRows.findIndex((r) => r.id === targetRow.id) : rawRows.length;
          // A manually-placed row would just snap right back the moment the active sort
          // re-renders it — same "dragging overrides sorting" behavior most real tables already
          // have, rather than a drag that silently does nothing while a sort is active.
          setSortColumn(null);
          onMoveRow?.(activeWatchlist.id, rowId, fromSectionId, toSectionId, rawIndex);
          // Marks the row that just landed, so it can arrive rather than appear. Cleared on a
          // timer because there is nothing else to clear it: the row is not re-rendered again
          // after the list settles, and a class left on it would tint it for good.
          setJustDroppedId(rowId);
          window.setTimeout(() => setJustDroppedId((current) => (current === rowId ? null : current)), 520);
        }
      : undefined,
  });
  const { pressedSectionId, draggingSectionId, dropIndex: sectionDropIndex, startDrag: startSectionDrag } = useWatchlistSectionDrag({
    sectionOrder: activeWatchlist.sections?.map((s) => s.id) ?? [],
    onReorder: onReorderSections ? (order) => onReorderSections(activeWatchlist.id, order) : undefined,
  });
  // No favorites concept here (see SymbolSearchModal's own doc on reusing it without them) —
  // `useSymbolSearchState` still owns the open/query/category state either way.
  const addSymbolState = useSymbolSearchState({
    defaultFavoriteSymbolIds: undefined,
    onFavoriteSymbolIdsChange: undefined,
    onSymbolSearchChange,
  });

  // See `addSymbolRequestId`'s own doc for why the topbar signals through a counter rather than
  // owning the open flag itself. Seeded with the incoming value (not 0/undefined) so only a
  // *change* ever counts: a panel mounted while the counter already sits at 3 opens to the table,
  // not to the modal.
  const lastAddSymbolRequestId = useRef(addSymbolRequestId);
  const { setSymbolSearchOpen: openAddSymbolModal } = addSymbolState;
  useEffect(() => {
    if (addSymbolRequestId === undefined || addSymbolRequestId === lastAddSymbolRequestId.current) return;
    lastAddSymbolRequestId.current = addSymbolRequestId;
    openAddSymbolModal(true);
  }, [addSymbolRequestId, openAddSymbolModal]);

  function toggleColumn(id: string) {
    const next = new Set(visibleColumnIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onVisibleColumnIdsChange(next);
  }

  function columnWidth(id: string) {
    return columnWidths[id] ?? DEFAULT_COLUMN_WIDTH;
  }

  // A column the user hasn't dragged yet stays flexible (see .lq-chart-workspace__watchlist-cell's
  // own default `flex: 1 1 <width>`) so removing another column via the "…" checklist actually
  // frees up space for it (and the ticker) to grow into, not just a narrower row overall — no
  // inline style at all lets that CSS default win. Once dragged, it's pinned to an exact pixel
  // width (`flex: 0 0 <width>`) instead, same as a deliberately-resized column in any real
  // spreadsheet/table stays exactly that size regardless of what else changes around it.
  function columnFlexStyle(id: string): React.CSSProperties {
    const width = columnWidths[id];
    return width === undefined ? {} : { flex: `0 0 ${width}px` };
  }

  // Same window-pointermove-listener pattern useSidePanel's own startResize uses (see its own
  // comment) — a plain drag delta from the column's own width at drag-start.
  function startColumnResize(columnId: string, e: React.PointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    const startClientX = e.clientX;
    const startWidth = columnWidth(columnId);
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(MIN_COLUMN_WIDTH, startWidth + (ev.clientX - startClientX));
      setColumnWidths((prev) => ({ ...prev, [columnId]: next }));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function toggleSectionCollapsed(id: string) {
    setCollapsedSectionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (!activeWatchlist) return null;
  const visibleColumns = activeWatchlist.columns.filter((c) => visibleColumnIds.has(c.id));

  // "symbol" (the ticker) is always sortable, with no accessor needed — every other column's own
  // `sortValue` decides whether it's sortable at all (see that field's own doc: `values[id]` is a
  // ReactNode, not necessarily comparable on its own).
  function sortValueFor(row: ChartWorkspaceWatchlistRow, columnId: string): string | number | undefined {
    if (columnId === "symbol") return row.ticker;
    return activeWatchlist.columns.find((c) => c.id === columnId)?.sortValue?.(row);
  }

  function isSortable(columnId: string): boolean {
    return columnId === "symbol" || activeWatchlist.columns.find((c) => c.id === columnId)?.sortValue !== undefined;
  }

  // Clicking the already-active column flips direction; clicking a *different* one starts fresh
  // — ascending for a text column (A→Z, "Symbole"'s own convention), descending for a numeric one
  // (highest first, e.g. biggest gainer first on "Variation") — inferred from whichever direction
  // reads most useful for that value's own type rather than always defaulting to ascending.
  function toggleSort(columnId: string) {
    if (!isSortable(columnId)) return;
    if (sortColumn === columnId) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
      return;
    }
    setSortColumn(columnId);
    const allRows = [...activeWatchlist.rows, ...(activeWatchlist.sections?.flatMap((s) => s.rows) ?? [])];
    const sample = allRows.map((r) => sortValueFor(r, columnId)).find((v) => v !== undefined);
    setSortDirection(typeof sample === "number" ? "desc" : "asc");
  }

  // Independent per section (and for the root list) — see ChartWorkspaceWatchlistColumn's own
  // doc: an active sort reorders what each list *contains*, never the lists themselves.
  function sortedRows(rows: ChartWorkspaceWatchlistRow[]): ChartWorkspaceWatchlistRow[] {
    if (!sortColumn) return rows;
    const dir = sortDirection === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      const va = sortValueFor(a, sortColumn);
      const vb = sortValueFor(b, sortColumn);
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
      return String(va ?? "").localeCompare(String(vb ?? "")) * dir;
    });
  }

  function sortIcon(columnId: string) {
    if (sortColumn !== columnId) return null;
    return sortDirection === "asc" ? <ArrowUpIcon size={10} /> : <ArrowDownIcon size={10} />;
  }

  // Only asks for confirmation when deleting the section would also delete something — an empty
  // one is removed on the spot.
  function requestRemoveSection(section: ChartWorkspaceWatchlistSection) {
    if (section.rows.length > 0) setConfirmDeleteSection(section);
    else onRemoveSection?.(activeWatchlist.id, section.id);
  }

  function renderRow(row: ChartWorkspaceWatchlistRow, sectionId: string | null, index: number) {
    return (
      <div
        key={row.id}
        className={[
          "lq-chart-workspace__watchlist-row",
          pressedRowId === row.id && "lq-chart-workspace__watchlist-row--pressed",
          draggingRowId === row.id && "lq-chart-workspace__watchlist-row--dragging",
          justDroppedId === row.id && "lq-chart-workspace__watchlist-row--landed",
        ]
          .filter(Boolean)
          .join(" ")}
        // Follows the pointer. Only the row being dragged gets an offset; every other one is
        // untouched, so the list underneath stays exactly where the eye left it while the drop
        // line says where this one is going.
        style={draggingRowId === row.id ? { transform: `translateY(${dragOffsetY}px)` } : undefined}
        {...watchlistRowProps(row.id)}
      >
        {/* Pendant le renommage, la ligne n'est plus un bouton : un champ ne peut pas vivre dans un bouton (le clic
            n'y entre pas partout, Espace et Entrée y déclencheraient la ligne). */}
        <RowMain
          renaming={renaming?.rowId === row.id}
          onPointerDown={(e) => startDrag(row.id, sectionId, e)}
          onClick={(e) => {
            // Sur le nom, quand il se renomme : le symbole n'est choisi qu'après un court délai, pour qu'un double-clic
            // (renommer) ne change pas d'abord le graphique — ce qui reconstruirait la liste sous le second clic.
            const onName = Boolean(onRenameRow && document.elementFromPoint(e.clientX, e.clientY)?.closest(".lq-chart-workspace__watchlist-ticker"));
            if (renameClickTimer.current) clearTimeout(renameClickTimer.current);
            renameClickTimer.current = null;
            if (!onName) {
              onRowClick?.(row, activeWatchlist.id);
              return;
            }
            if (e.detail >= 2) {
              setRenaming({ rowId: row.id, draft: row.label ?? row.ticker });
              return;
            }
            renameClickTimer.current = setTimeout(() => {
              renameClickTimer.current = null;
              onRowClick?.(row, activeWatchlist.id);
            }, 250);
          }}
        >
          {/* Purely decorative — the button above already starts the same drag from anywhere on
              the row (see onPointerDown), same "grip has no handler of its own, the press just
              bubbles up" convention the section header's own grip already established. A
              *different* class from that one (not .lq-chart-workspace__watchlist-grip) since this
              one overlaps the logo's own position instead of reserving space beside it (see its
              own CSS doc for why: floating it into the panel's own padding instead would clip
              against `.lq-chart__side-panel`'s own `overflow: auto`) — the section header's own
              grip keeps its original reserved-space layout untouched. */}
          <span className="lq-chart-workspace__watchlist-row-grip" aria-hidden="true">
            <GripIcon size={12} />
          </span>
          <span
            className="lq-chart-workspace__watchlist-logo"
            style={row.logoUrl ? undefined : { backgroundColor: row.logoColor ?? defaultSymbolLogoColor(index) }}
          >
            {row.logoUrl ? <img src={row.logoUrl} alt="" /> : symbolBadgeLetters(row.ticker, row.name)}
          </span>
          <span
            className="lq-chart-workspace__watchlist-ticker"
            title={row.label ? row.ticker : onRenameRow ? uiText("Double-clic pour renommer", "Double-click to rename", "Doble clic para renombrar") : undefined}
          >
            {renaming?.rowId === row.id ? (
              <input
                className="lq-chart-workspace__watchlist-rename"
                value={renaming.draft}
                autoFocus
                maxLength={40}
                aria-label={uiText(`Nouveau nom de ${row.ticker}`, `New name for ${row.ticker}`, `Nuevo nombre de ${row.ticker}`)}
                onFocus={(e) => e.currentTarget.select()}
                // Les noms de symboles s'écrivent en majuscules, comme les tickers.
                onChange={(e) => setRenaming({ rowId: row.id, draft: e.target.value.toUpperCase() })}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") setRenaming(null);
                }}
                onBlur={() => {
                  const name = renaming.draft.trim();
                  setRenaming(null);
                  // Inchangé : rien à enregistrer ; le ticker lui-même (ou vide) : retour au ticker.
                  if (name === (row.label ?? row.ticker)) return;
                  onRenameRow?.(activeWatchlist.id, row.id, name === row.ticker ? "" : name);
                }}
              />
            ) : (
              <span className="lq-chart-workspace__watchlist-ticker-text">{row.label ?? row.ticker}</span>
            )}
            {/* Open or closed, beside the name. Absent when the caller does not track it — see
                `marketOpen`: stating "closed" for an unknown would be wrong every weekday. */}
            {row.marketOpen !== undefined && (
              <span
                className={`lq-chart-workspace__watchlist-session lq-chart-workspace__watchlist-session--${row.marketOpen ? "open" : "closed"}`}
                title={row.marketOpen ? uiText("Marché ouvert", "Market open", "Mercado abierto") : uiText("Marché fermé", "Market closed", "Mercado cerrado")}
                aria-label={row.marketOpen ? uiText("Marché ouvert", "Market open", "Mercado abierto") : uiText("Marché fermé", "Market closed", "Mercado cerrado")}
              />
            )}
            {/* Réglages propres à la ligne (ex. la composition d'un symbole personnalisé), quand l'application en a.
                Pas un <button> : la ligne en est déjà un. */}
            {row.onSettings && renaming?.rowId !== row.id && (
              <span
                role="button"
                tabIndex={0}
                className="lq-chart-workspace__watchlist-row-settings"
                title={row.settingsLabel ?? uiText("Réglages", "Settings", "Ajustes")}
                aria-label={row.settingsLabel ?? uiText(`Réglages de ${row.label ?? row.ticker}`, `Settings for ${row.label ?? row.ticker}`, `Ajustes de ${row.label ?? row.ticker}`)}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  row.onSettings?.();
                }}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  e.stopPropagation();
                  row.onSettings?.();
                }}
              >
                {row.settingsIcon ?? <SettingsIcon size={12} />}
              </span>
            )}
          </span>
          {/* Each figure reacts on its own, not the row behind it and not in step with its
              neighbours. A whole-row tint said "this row did something"; what the reader wants to
              know is which number moved and which way, and the columns do not move together.
              `key` carries the tick so an identical move replays instead of sitting still — a CSS
              animation restarts on a new element, not on the same class being set twice. */}
          {visibleColumns.map((c) => {
            const move = valueMoves[`${row.id}/${c.id}`];
            const dir = move?.dir;
            return (
              <span key={c.id} className="lq-chart-workspace__watchlist-cell" style={columnFlexStyle(c.id)}>
                {/* The tint rides on this span rather than on the cell around it, and the `key` is
                    what makes it run at all: a CSS animation starts when an element *gains* one,
                    and swapping a class on an element that is already there does not reliably do
                    that — measured on the live table, cells carried their up/down class for 1.4s at
                    a time while `document.getAnimations()` held zero tint animations. A new key is
                    a new element, and a new element always animates. The key counts *this* figure's
                    own moves, so only the figure that moved is replaced. */}
                <span
                  key={`${dir ?? "idle"}-${move?.seq ?? 0}`}
                  className={["lq-chart-workspace__watchlist-value", dir && `lq-chart-workspace__watchlist-value--${dir}`]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {row.values[c.id]}
                </span>
              </span>
            );
          })}
        </RowMain>
        {onRemoveRow && (
          <button
            type="button"
            className="lq-chart-workspace__watchlist-delete"
            onClick={() => setConfirmDeleteRow({ row, sectionId })}
            aria-label={uiText(`Supprimer ${row.ticker}`, `Remove ${row.ticker}`, `Eliminar ${row.ticker}`)}
            title={uiText("Supprimer", "Remove", "Eliminar")}
          >
            <TrashIcon size={12} />
          </button>
        )}
      </div>
    );
  }

  // Rows for one zone (root, or one section), interleaved with a drop-indicator line at
  // `dropIndicator`'s own position when it's currently pointing into *this* zone — rendered as a
  // sibling between rows rather than any kind of border on the rows themselves, so it reads as
  // "the row will land exactly here" instead of "this existing row is highlighted".
  function renderRowsWithIndicator(rows: ChartWorkspaceWatchlistRow[], sectionId: string | null) {
    const showIndicatorAt = (i: number) => dropIndicator && dropIndicator.sectionId === sectionId && dropIndicator.index === i;
    const nodes: React.ReactNode[] = [];
    rows.forEach((row, i) => {
      if (showIndicatorAt(i)) nodes.push(<div key={`drop-${i}`} className="lq-chart-workspace__watchlist-drop-line" />);
      nodes.push(renderRow(row, sectionId, i));
    });
    if (showIndicatorAt(rows.length)) nodes.push(<div key="drop-end" className="lq-chart-workspace__watchlist-drop-line" />);
    return nodes;
  }

  function renderSection(section: ChartWorkspaceWatchlistSection) {
    const collapsed = collapsedSectionIds.has(section.id);
    return (
      <div key={section.id}>
        <div
          className={[
            "lq-chart-workspace__watchlist-section-header",
            pressedSectionId === section.id && "lq-chart-workspace__watchlist-row--pressed",
            draggingSectionId === section.id && "lq-chart-workspace__watchlist-row--dragging",
          ]
            .filter(Boolean)
            .join(" ")}
          data-watchlist-section-id={section.id}
          onPointerDown={onReorderSections ? (e) => startSectionDrag(section.id, e) : undefined}
          {...watchlistDropZoneProps(section.id)}
        >
          {/* No onPointerDown of its own — sitting inside the header div above, its
              press already bubbles up to that div's own handler, which is exactly the
              same startSectionDrag call this would otherwise duplicate. */}
          {onReorderSections && (
            <span className="lq-chart-workspace__watchlist-grip" aria-hidden="true">
              <GripIcon size={12} />
            </span>
          )}
          <button type="button" className="lq-chart-workspace__watchlist-section-toggle" onClick={() => toggleSectionCollapsed(section.id)}>
            {collapsed ? <ChevronRightIcon size={12} /> : <ChevronDownIcon size={12} />}
            {section.name}
          </button>
          {/* Moyenne des variations du jour des symboles de la section (ceux qui en ont une), visible même repliée. */}
          {(() => {
            const changes = section.rows.map((r) => r.changePct).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
            if (changes.length === 0) return null;
            const avg = changes.reduce((a, b) => a + b, 0) / changes.length;
            return (
              <span
                className={[
                  "lq-chart-workspace__watchlist-section-avg",
                  avg > 0 && "lq-chart-workspace__watchlist-section-avg--up",
                  avg < 0 && "lq-chart-workspace__watchlist-section-avg--down",
                ]
                  .filter(Boolean)
                  .join(" ")}
                title={uiText(`Variation moyenne de ${changes.length} symbole${changes.length > 1 ? "s" : ""}`, `Average change of ${changes.length} symbol${changes.length > 1 ? "s" : ""}`, `Variación media de ${changes.length} símbolo${changes.length > 1 ? "s" : ""}`)}
              >
                {avg > 0 ? "+" : avg < 0 ? "−" : ""}
                {formatNumber(Math.abs(avg), uiLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{uiText(" %", "%", " %")}
              </span>
            );
          })()}
          {onRemoveSection && (
            <button
              type="button"
              className="lq-chart-workspace__watchlist-delete"
              onClick={() => requestRemoveSection(section)}
              aria-label={uiText(`Supprimer la section ${section.name}`, `Delete the ${section.name} section`, `Eliminar la sección ${section.name}`)}
              title={uiText("Supprimer la section", "Delete the section", "Eliminar la sección")}
            >
              <TrashIcon size={12} />
            </button>
          )}
        </div>
        {!collapsed && (
          <div className="lq-chart-workspace__watchlist-group" {...watchlistDropZoneProps(section.id)}>
            {renderRowsWithIndicator(sortedRows(section.rows), section.id)}
          </div>
        )}
      </div>
    );
  }

  // Same "interleave a drop-line sibling at the live target position" shape as
  // renderRowsWithIndicator above, just for the section list itself instead of one zone's rows —
  // see useWatchlistSectionDrag's own doc for why this now mirrors row-drag's gesture instead of
  // the live-splice-on-cross reordering it used to do.
  function renderSectionsWithIndicator() {
    const sections = activeWatchlist.sections ?? [];
    const nodes: React.ReactNode[] = [];
    sections.forEach((section, i) => {
      if (sectionDropIndex === i) nodes.push(<div key={`section-drop-${i}`} className="lq-chart-workspace__watchlist-drop-line" />);
      nodes.push(renderSection(section));
    });
    if (sectionDropIndex === sections.length) nodes.push(<div key="section-drop-end" className="lq-chart-workspace__watchlist-drop-line" />);
    return nodes;
  }

  // Clic droit : le menu du panneau plutôt que celui du navigateur.
  function openContextMenu(e: React.MouseEvent) {
    const target = e.target as Element | null;
    // Une modale ou un menu ouverts par la liste (portails) remontent ici par l'arbre React : pas le menu de la liste.
    if (!e.currentTarget.contains(target)) return;
    // Dans un champ (recherche, renommage) : le menu du navigateur (copier, coller).
    if (target?.closest("input, textarea, [contenteditable='true']")) return;
    e.preventDefault();
    const rowEl = target?.closest<HTMLElement>("[data-watchlist-row-id]");
    const rowId = rowEl?.dataset.watchlistRowId ?? null;
    const sectionEl = target?.closest<HTMLElement>("[data-watchlist-section-id]");
    const inSection = rowId ? (activeWatchlist.sections ?? []).find((s) => s.rows.some((r) => r.id === rowId)) : undefined;
    setContextMenu({ x: e.clientX, y: e.clientY, rowId, sectionId: inSection?.id ?? (rowId ? null : (sectionEl?.dataset.watchlistSectionId ?? null)) });
  }

  function contextMenuItems(): ChartContextMenuItem[] {
    if (!contextMenu) return [];
    const items: ChartContextMenuItem[] = [];
    const sections = activeWatchlist.sections ?? [];
    const row = contextMenu.rowId
      ? [...activeWatchlist.rows, ...sections.flatMap((s) => s.rows)].find((r) => r.id === contextMenu.rowId)
      : undefined;
    if (row) {
      const name = row.label ?? row.ticker;
      if (onRenameRow) items.push({ label: uiText("Renommer le symbole", "Rename the symbol", "Renombrar el símbolo"), onSelect: () => setRenaming({ rowId: row.id, draft: name }) });
      if (row.onSettings) items.push({ label: row.settingsLabel ?? uiText("Réglages du symbole", "Symbol settings", "Ajustes del símbolo"), onSelect: () => row.onSettings?.() });
      if (onMoveRow) {
        const targets = sections.filter((s) => s.id !== contextMenu.sectionId);
        if (targets.length > 0 || contextMenu.sectionId !== null) items.push({ separator: true });
        for (const s of targets) {
          items.push({ label: uiText(`Déplacer dans « ${s.name} »`, `Move to “${s.name}”`, `Mover a «${s.name}»`), onSelect: () => onMoveRow(activeWatchlist.id, row.id, contextMenu.sectionId, s.id, s.rows.length) });
        }
        if (contextMenu.sectionId !== null) {
          items.push({ label: uiText("Sortir de la sous-liste", "Move out of the sublist", "Sacar de la sublista"), onSelect: () => onMoveRow(activeWatchlist.id, row.id, contextMenu.sectionId, null, activeWatchlist.rows.length) });
        }
      }
      if (onRemoveRow) {
        items.push({ separator: true });
        items.push({ label: uiText("Supprimer le symbole de la liste", "Remove the symbol from the list", "Quitar el símbolo de la lista"), onSelect: () => setConfirmDeleteRow({ row, sectionId: contextMenu.sectionId }) });
      }
    } else if (contextMenu.sectionId) {
      const section = sections.find((s) => s.id === contextMenu.sectionId);
      if (section && onRemoveSection) items.push({ label: uiText(`Supprimer la sous-liste « ${section.name} »`, `Delete the “${section.name}” sublist`, `Eliminar la sublista «${section.name}»`), onSelect: () => requestRemoveSection(section) });
    }
    const creation: ChartContextMenuItem[] = [
      ...(onCreateSection ? [{ label: uiText("Créer une nouvelle sous-liste", "Create a new sublist", "Crear una nueva sublista"), onSelect: () => setNameModal("section") }] : []),
      ...(onCreateWatchlist ? [{ label: uiText("Créer une nouvelle liste", "Create a new list", "Crear una nueva lista"), onSelect: () => setNameModal("list") }] : []),
    ];
    if (creation.length) {
      if (items.length) items.push({ separator: true });
      items.push(...creation);
    }
    if (onClosePanel) {
      if (items.length) items.push({ separator: true });
      items.push({ label: uiText("Fermer le panneau", "Close the panel", "Cerrar el panel"), onSelect: onClosePanel });
    }
    return items;
  }

  return (
    <div className="lq-chart-workspace__watchlist-panel" onContextMenu={openContextMenu}>
      {contextMenu && (
        <div className="lq-chart-workspace__watchlist-menu-layer">
          <ChartContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            bounds={{ width: window.innerWidth, height: window.innerHeight }}
            items={contextMenuItems()}
            onClose={() => setContextMenu(null)}
          />
        </div>
      )}
      {!mobile && (
        <div className="lq-chart-workspace__side-panel-header">
          <button
            ref={watchlistTriggerRef}
            type="button"
            className="lq-chart__timeframe-trigger"
            onClick={() => setWatchlistMenuOpen((o) => !o)}
            aria-label={uiText(`Liste : ${activeWatchlist.name}`, `List: ${activeWatchlist.name}`, `Lista: ${activeWatchlist.name}`)}
          >
            <span className="lq-chart__timeframe-trigger-label">{activeWatchlist.name}</span>
            <ChevronDownIcon size={12} />
          </button>
          <Popover open={watchlistMenuOpen} onClose={() => setWatchlistMenuOpen(false)} anchorRef={watchlistTriggerRef} placement="bottom">
            <div className="lq-chart__tool-menu">
              {watchlists.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  className={["lq-chart__tool-menu-option", w.id === activeWatchlist.id && "lq-chart__tool-menu-option--selected"]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => {
                    onSelectWatchlist(w.id);
                    setWatchlistMenuOpen(false);
                  }}
                >
                  {w.name}
                </button>
              ))}
              {onCreateWatchlist && (
                <>
                  <div className="lq-chart__tool-menu-divider" />
                  <button
                    type="button"
                    className="lq-chart__tool-menu-option"
                    onClick={() => {
                      setWatchlistMenuOpen(false);
                      setNameModal("list");
                    }}
                  >
                    <PlusIcon size={12} />
                    {uiText("Nouvelle liste", "New list", "Nueva lista")}
                  </button>
                </>
              )}
            </div>
          </Popover>
  
          {/* Right next to the name, not grouped with the +/… actions further right (see that
              div's own `margin-left: auto`) — a concentration/exposure view is about *this list*
              itself, closer in spirit to the name than to those per-row/per-column actions. */}
          <button
            type="button"
            className="lq-chart__icon-button lq-chart-workspace__exposure-button"
            onClick={() => setExposureModalOpen(true)}
            aria-label={uiText("Répartition de la liste", "List breakdown", "Distribución de la lista")}
            title={uiText("Répartition de la liste", "List breakdown", "Distribución de la lista")}
          >
            <PieChartIcon size={14} />
          </button>
  
          <div className="lq-chart-workspace__watchlist-actions">
            <button
              type="button"
              className="lq-chart__icon-button"
              onClick={() => addSymbolState.setSymbolSearchOpen(true)}
              aria-label={uiText("Ajouter un symbole", "Add a symbol", "Añadir un símbolo")}
              title={uiText("Ajouter un symbole", "Add a symbol", "Añadir un símbolo")}
            >
              <PlusIcon size={14} />
            </button>
            <button
              ref={columnsTriggerRef}
              type="button"
              className="lq-chart__icon-button"
              onClick={() => setColumnsMenuOpen((o) => !o)}
              aria-label={uiText("Colonnes affichées", "Displayed columns", "Columnas visibles")}
              title={uiText("Colonnes affichées", "Displayed columns", "Columnas visibles")}
            >
              <MoreHorizontalIcon size={14} />
            </button>
            <Popover open={columnsMenuOpen} onClose={() => setColumnsMenuOpen(false)} anchorRef={columnsTriggerRef} placement="bottom">
              <div className="lq-chart__tool-menu">
                {activeWatchlist.columns.map((c) => (
                  <Checkbox key={c.id} checked={visibleColumnIds.has(c.id)} onChange={() => toggleColumn(c.id)} label={c.label} />
                ))}
              </div>
            </Popover>
            {onClosePanel && (
              <button
                type="button"
                className="lq-chart__icon-button"
                onClick={onClosePanel}
                aria-label={uiText("Fermer le panneau", "Close the panel", "Cerrar el panel")}
                title={uiText("Fermer", "Close", "Cerrar")}
              >
                <CloseIcon size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* No grip spacer anymore — a real row's own grip no longer reserves any layout space of
          its own (see .lq-chart-workspace__watchlist-grip's own CSS doc), so there's nothing left
          here to match. Delete-spacer stays: real rows still reserve that space on their own
          right edge. Each cell (including "Symbole") is its own clickable sort button now — see
          toggleSort — with an arrow icon appearing next to whichever one is currently active. No
          "Symbole" labels the *whole* identity column (logo + ticker together), so it reads flush
          with the logo's own left edge — the leftmost thing that column actually shows — rather
          than indented past it to line up with the ticker text alone. The spacer below still
          reserves the logo's width, and the label is pulled back over it in CSS; see
          `.lq-chart-workspace__watchlist-row--header .lq-chart-workspace__watchlist-ticker`. */}
      <div className="lq-chart-workspace__watchlist-row lq-chart-workspace__watchlist-row--header">
        <span className="lq-chart-workspace__watchlist-row-main">
          {/* Inert stand-in for the logo every real row carries, same reasoning (and same
              `visibility: hidden`) as the delete spacer at the end of this row. Not cosmetic: the
              header and the rows are separate flex containers sharing one width, so a row's logo
              reserving 18px + a gap that the header doesn't means the two hand out *different*
              widths to the very same columns — every numeric header then sits a growing few pixels
              off from the numbers it labels. */}
          <span className="lq-chart-workspace__watchlist-logo lq-chart-workspace__watchlist-logo--spacer" />
          <button
            type="button"
            className="lq-chart-workspace__watchlist-sort-header lq-chart-workspace__watchlist-ticker"
            onClick={() => toggleSort("symbol")}
          >
            {uiText("Symbole", "Symbol", "Símbolo")}
            {sortIcon("symbol")}
          </button>
          {visibleColumns.map((c) => (
            <button
              key={c.id}
              type="button"
              className={[
                "lq-chart-workspace__watchlist-sort-header lq-chart-workspace__watchlist-cell",
                !isSortable(c.id) && "lq-chart-workspace__watchlist-sort-header--disabled",
              ]
                .filter(Boolean)
                .join(" ")}
              style={columnFlexStyle(c.id)}
              onClick={() => toggleSort(c.id)}
              disabled={!isSortable(c.id)}
            >
              {c.label}
              {sortIcon(c.id)}
              <span
                className="lq-chart-workspace__watchlist-col-resize"
                onPointerDown={(e) => startColumnResize(c.id, e)}
                onClick={(e) => e.stopPropagation()}
                role="separator"
                aria-orientation="vertical"
                aria-label={uiText(`Redimensionner la colonne ${c.label}`, `Resize the ${c.label} column`, `Redimensionar la columna ${c.label}`)}
              />
            </button>
          ))}
        </span>
        <span className="lq-chart-workspace__watchlist-delete lq-chart-workspace__watchlist-delete--spacer" />
      </div>

      <div className="lq-chart-workspace__watchlist-group" {...watchlistDropZoneProps(null)}>
        {renderRowsWithIndicator(sortedRows(activeWatchlist.rows), null)}
      </div>

      {renderSectionsWithIndicator()}

      {onCreateSection && (
        <button type="button" className="lq-chart-workspace__watchlist-add-section" onClick={() => setNameModal("section")}>
          <PlusIcon size={12} />
          {uiText("Nouvelle section", "New section", "Nueva sección")}
        </button>
      )}

      <SymbolSearchModal
        title={uiText(`Ajouter un symbole — ${activeWatchlist.name}`, `Add a symbol — ${activeWatchlist.name}`, `Añadir un símbolo — ${activeWatchlist.name}`)}
        symbolSearchOpen={addSymbolState.symbolSearchOpen}
        setSymbolSearchOpen={addSymbolState.setSymbolSearchOpen}
        symbolSearchQuery={addSymbolState.symbolSearchQuery}
        setSymbolSearchQuery={addSymbolState.setSymbolSearchQuery}
        symbolSearchCategory={addSymbolState.symbolSearchCategory}
        setSymbolSearchCategory={addSymbolState.setSymbolSearchCategory}
        symbolSearchResults={symbolSearchResults}
        onSymbolSelect={(result) => onAddSymbol?.(activeWatchlist.id, result)}
        onAddSymbolOverlay={undefined}
        symbolOverlays={[]}
        addingOverlaySymbols={new Set()}
        handleAddSymbolOverlay={() => {}}
        removeSymbolOverlay={() => {}}
      />

      <WatchlistExposureModal
        open={exposureModalOpen}
        onClose={() => setExposureModalOpen(false)}
        watchlist={activeWatchlist}
        earnings={earnings}
        dividends={dividends}
        news={news}
      />

      {nameModal && (
        <NameModal
          title={nameModal === "list" ? uiText("Nouvelle liste", "New list", "Nueva lista") : uiText("Nouvelle section", "New section", "Nueva sección")}
          placeholder={nameModal === "list" ? uiText("Ma nouvelle liste", "My new list", "Mi nueva lista") : uiText("Ma nouvelle section", "My new section", "Mi nueva sección")}
          onClose={() => setNameModal(null)}
          onSubmit={(name) => (nameModal === "list" ? onCreateWatchlist?.(name) : onCreateSection?.(activeWatchlist.id, name))}
        />
      )}

      {confirmDeleteRow && (
        <Modal
          open
          onClose={() => setConfirmDeleteRow(null)}
          title={uiText("Retirer le symbole ?", "Remove the symbol?", "¿Quitar el símbolo?")}
          footer={
            <div className="lq-chart__edit-drawing-footer">
              <button type="button" className="lq-chart__reset-button" onClick={() => setConfirmDeleteRow(null)}>
                {uiText("Annuler", "Cancel", "Cancelar")}
              </button>
              <button
                type="button"
                className="lq-chart__confirm-button"
                onClick={() => {
                  onRemoveRow?.(activeWatchlist.id, confirmDeleteRow.row.id, confirmDeleteRow.sectionId);
                  setConfirmDeleteRow(null);
                }}
              >
                {uiText("Retirer", "Remove", "Quitar")}
              </button>
            </div>
          }
        >
          <p className="lq-chart__indicator-picker-empty">
            {uiText(
              `Retirer « ${confirmDeleteRow.row.label ?? confirmDeleteRow.row.ticker} » de la liste « ${activeWatchlist.name} » ?`,
              `Remove “${confirmDeleteRow.row.label ?? confirmDeleteRow.row.ticker}” from the “${activeWatchlist.name}” list?`,
              `¿Quitar «${confirmDeleteRow.row.label ?? confirmDeleteRow.row.ticker}» de la lista «${activeWatchlist.name}»?`,
            )}
          </p>
        </Modal>
      )}

      {confirmDeleteSection && (
        <Modal
          open
          onClose={() => setConfirmDeleteSection(null)}
          title={uiText("Supprimer la section ?", "Delete the section?", "¿Eliminar la sección?")}
          footer={
            <div className="lq-chart__edit-drawing-footer">
              <button type="button" className="lq-chart__reset-button" onClick={() => setConfirmDeleteSection(null)}>
                {uiText("Annuler", "Cancel", "Cancelar")}
              </button>
              <button
                type="button"
                className="lq-chart__confirm-button"
                onClick={() => {
                  onRemoveSection?.(activeWatchlist.id, confirmDeleteSection.id);
                  setConfirmDeleteSection(null);
                }}
              >
                {uiText("Supprimer", "Delete", "Eliminar")}
              </button>
            </div>
          }
        >
          <p className="lq-chart__indicator-picker-empty">
            {uiText(
              `La section « ${confirmDeleteSection.name} » contient ${confirmDeleteSection.rows.length} symbole${confirmDeleteSection.rows.length > 1 ? "s" : ""}. Les supprimer aussi ?`,
              `The “${confirmDeleteSection.name}” section contains ${confirmDeleteSection.rows.length} symbol${confirmDeleteSection.rows.length > 1 ? "s" : ""}. Delete ${confirmDeleteSection.rows.length > 1 ? "them" : "it"} too?`,
              `La sección «${confirmDeleteSection.name}» contiene ${confirmDeleteSection.rows.length} símbolo${confirmDeleteSection.rows.length > 1 ? "s" : ""}. ¿Eliminarlos también?`,
            )}
          </p>
        </Modal>
      )}
    </div>
  );
}

/** Shared "enter a name, Créer/Annuler" shell for both `onCreateWatchlist` and `onCreateSection`
 *  above — same `.lq-chart__edit-drawing-footer`/`.lq-chart__reset-button`/`.lq-chart__confirm-
 *  button` recipe `TemplateControls`' own "save as" modal already uses for the identical shape
 *  (enter a name, confirm or cancel). */
function NameModal({ title, placeholder, onSubmit, onClose }: { title: string; placeholder: string; onSubmit: (name: string) => void; onClose: () => void }) {
  const [value, setValue] = useState("");

  function submit() {
    const trimmed = value.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      footer={
        <div className="lq-chart__edit-drawing-footer">
          <button type="button" className="lq-chart__reset-button" onClick={onClose}>
            {uiText("Annuler", "Cancel", "Cancelar")}
          </button>
          <button type="button" className="lq-chart__confirm-button" onClick={submit} disabled={!value.trim()}>
            {uiText("Créer", "Create", "Crear")}
          </button>
        </div>
      }
    >
      <Input
        label={uiText("Nom", "Name", "Nombre")}
        placeholder={placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
        }}
      />
    </Modal>
  );
}

/** Partie cliquable d'une ligne : un bouton, ou un simple bloc pendant le renommage (le champ ne peut pas être dans un bouton). */
function RowMain({
  renaming,
  onPointerDown,
  onClick,
  children,
}: {
  renaming: boolean;
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  onClick: (e: React.MouseEvent<HTMLElement>) => void;
  children: React.ReactNode;
}) {
  if (renaming) return <div className="lq-chart-workspace__watchlist-row-main">{children}</div>;
  return (
    <button type="button" className="lq-chart-workspace__watchlist-row-main" onPointerDown={onPointerDown} onClick={onClick}>
      {children}
    </button>
  );
}
