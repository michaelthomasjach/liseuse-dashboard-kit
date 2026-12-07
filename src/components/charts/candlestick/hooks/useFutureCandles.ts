import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type * as React from "react";
import type { ScaleLinear } from "d3";
import type { Candle } from "../interfaces/Candle.interface";
import {
  MAX_FUTURE_CANDLES_PER_SEGMENT,
  MAX_FUTURE_CANDLES_PER_SYMBOL,
  buildProjection,
  candleClock,
  futureCandleCount,
  generateFutureCandlePath,
  nextCandleTimes,
  nextFutureCandlesSeed,
  normalizeFutureCandlesSettings,
  recentCandleStats,
  regenerateFutureSegment,
  removeFutureSegment,
  segmentDisplayRange,
  segmentIndexAt,
  toFutureCandleTuple,
  type FutureCandlesSegment,
  type FutureCandlesSettings,
  type Projection,
  type ProjectedCandlesBySymbol,
} from "../futureCandles";

export interface UseFutureCandlesArgs {
  /** Les bougies de l'hôte (`data`), sans projection. */
  realData: Candle[];
  /** Clé de l'état (le symbole du graphique, `""` sans symbole) : jamais de bougies d'un symbole sur un autre. */
  symbolKey: string;
  timeframe?: string;
  /** Projection masquée et outil inopérant (replay armé ou en cours). */
  disabled: boolean;
  /** État contrôlé (voir `CandlestickChartProps.projectedCandles`) ; absent : état interne. */
  projectedCandles?: ProjectedCandlesBySymbol;
  defaultProjectedCandles?: ProjectedCandlesBySymbol;
  onProjectedCandlesChange?: (next: ProjectedCandlesBySymbol, symbol: string) => void;
  settings?: Partial<FutureCandlesSettings>;
  defaultSettings?: Partial<FutureCandlesSettings>;
  onSettingsChange?: (settings: FutureCandlesSettings) => void;
  /** Une étape d'annulation vient d'être créée (ajout, effacement) : l'ordre des étapes du graphique la retient. */
  onUndoStep?: () => void;
}

/** L'aperçu en cours : le nombre de bougies et le prix visé sous le pointeur, et la position du pointeur dans le
 *  tracé (pour l'étiquette). */
export interface FutureCandlesPointer {
  count: number;
  target: number;
  x: number;
  y: number;
}

export interface FutureCandlesPreviewInfo extends FutureCandlesPointer {
  reached: boolean;
  totalPct: number;
  stepPct: number;
  finalClose: number;
}

interface HistoryStep {
  symbol: string;
  before: FutureCandlesSegment[];
  after: FutureCandlesSegment[];
}

const EMPTY: FutureCandlesSegment[] = [];

/**
 * État et gestes de l'outil « Bougies futures » (voir futureCandles.ts) : les segments enregistrés de chaque symbole
 * (contrôlés ou non), l'aperçu qui suit le pointeur, les bougies affichées (réelles + projetées, dans l'unité du
 * graphique), les réglages et l'historique d'annulation.
 *
 * Les gestionnaires du pointeur prennent les échelles en argument à l'appel (comme ceux du replay) : ce hook est appelé
 * avant celui des échelles, qui a besoin des bougies qu'il produit.
 */
export function useFutureCandles({
  realData,
  symbolKey,
  timeframe,
  disabled,
  projectedCandles,
  defaultProjectedCandles,
  onProjectedCandlesChange,
  settings: settingsProp,
  defaultSettings,
  onSettingsChange,
  onUndoStep,
}: UseFutureCandlesArgs) {
  const [ownBook, setOwnBook] = useState<ProjectedCandlesBySymbol>(() => defaultProjectedCandles ?? {});
  const book = projectedCandles ?? ownBook;
  const bookRef = useRef(book);
  bookRef.current = book;
  const segments = book[symbolKey] ?? EMPTY;

  const [ownSettings, setOwnSettings] = useState<FutureCandlesSettings>(() => normalizeFutureCandlesSettings(defaultSettings));
  const settings = useMemo(() => (settingsProp ? normalizeFutureCandlesSettings(settingsProp) : ownSettings), [settingsProp, ownSettings]);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const onSettingsChangeRef = useRef(onSettingsChange);
  onSettingsChangeRef.current = onSettingsChange;
  const setSettings = useCallback((patch: Partial<FutureCandlesSettings>) => {
    const next = normalizeFutureCandlesSettings({ ...settingsRef.current, ...patch });
    setOwnSettings(next);
    onSettingsChangeRef.current?.(next);
  }, []);

  const onChangeRef = useRef(onProjectedCandlesChange);
  onChangeRef.current = onProjectedCandlesChange;
  const onUndoStepRef = useRef(onUndoStep);
  onUndoStepRef.current = onUndoStep;
  const undoStack = useRef<HistoryStep[]>([]);
  const redoStack = useRef<HistoryStep[]>([]);

  /** Remplace les segments d'un symbole (sans toucher aux autres) et l'annonce à l'hôte. */
  const writeSymbol = useCallback((symbol: string, next: FutureCandlesSegment[]) => {
    const current = bookRef.current;
    const nextBook: ProjectedCandlesBySymbol = { ...current };
    if (next.length > 0) nextBook[symbol] = next;
    else delete nextBook[symbol];
    bookRef.current = nextBook;
    setOwnBook(nextBook);
    onChangeRef.current?.(nextBook, symbol);
  }, []);

  const record = useCallback(
    (symbol: string, before: FutureCandlesSegment[], after: FutureCandlesSegment[]) => {
      undoStack.current.push({ symbol, before, after });
      if (undoStack.current.length > 100) undoStack.current.shift();
      redoStack.current = [];
      writeSymbol(symbol, after);
      onUndoStepRef.current?.();
    },
    [writeSymbol],
  );

  // Un autre symbole : ses étapes d'annulation ne concernent plus ce qui est affiché.
  const historySymbol = useRef(symbolKey);
  useEffect(() => {
    if (historySymbol.current === symbolKey) return;
    historySymbol.current = symbolKey;
    undoStack.current = [];
    redoStack.current = [];
  }, [symbolKey]);

  const undo = useCallback((): boolean => {
    const step = undoStack.current.pop();
    if (!step) return false;
    redoStack.current.push(step);
    writeSymbol(step.symbol, step.before);
    return true;
  }, [writeSymbol]);
  const redo = useCallback((): boolean => {
    const step = redoStack.current.pop();
    if (!step) return false;
    undoStack.current.push(step);
    writeSymbol(step.symbol, step.after);
    return true;
  }, [writeSymbol]);

  // Horloge et statistiques des bougies réelles de l'unité affichée.
  const clock = useMemo(() => candleClock(realData), [realData]);
  const stats = useMemo(() => recentCandleStats(realData), [realData]);

  // Les bougies enregistrées, affichées dans l'unité du graphique (masquées pendant un replay).
  const committed: Projection = useMemo(
    () => (disabled ? buildProjection(realData, EMPTY, clock) : buildProjection(realData, segments, clock)),
    [realData, segments, clock, disabled],
  );

  // ---- Aperçu ----------------------------------------------------------------------------------------------------
  const [pointer, setPointer] = useState<FutureCandlesPointer | null>(null);
  const pendingPointer = useRef<FutureCandlesPointer | null>(null);
  const frame = useRef<number | null>(null);
  const pointerRef = useRef(pointer);
  pointerRef.current = pointer;
  // Une seule mise à jour par image, et seulement si le nombre de bougies ou le prix visé changent : chaque aperçu
  // recalcule les indicateurs sur toutes les bougies.
  const schedule = useCallback((next: FutureCandlesPointer | null) => {
    pendingPointer.current = next;
    if (frame.current !== null) return;
    const run = () => {
      frame.current = null;
      const p = pendingPointer.current;
      const cur = pointerRef.current;
      if (p === null ? cur === null : cur !== null && cur.count === p.count && cur.target === p.target && cur.x === p.x && cur.y === p.y) return;
      setPointer(p);
    };
    if (typeof requestAnimationFrame === "function") frame.current = requestAnimationFrame(run);
    else run();
  }, []);
  useEffect(
    () => () => {
      if (frame.current !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame.current);
    },
    [],
  );
  const clearPreview = useCallback(() => {
    pendingPointer.current = null;
    if (frame.current !== null && typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame.current);
    frame.current = null;
    setPointer(null);
  }, []);

  const committedCount = futureCandleCount(segments);
  /** Le segment de l'aperçu (bougies et dates), généré depuis la dernière bougie affichée. */
  const previewBuild = useMemo(() => {
    if (!pointer || disabled || !clock || committed.data.length === 0) return null;
    const room = MAX_FUTURE_CANDLES_PER_SYMBOL - committedCount;
    const count = Math.min(pointer.count, MAX_FUTURE_CANDLES_PER_SEGMENT, room);
    if (count < 1) return null;
    const last = committed.data[committed.data.length - 1];
    const path = generateFutureCandlePath({
      lastClose: last.close,
      target: pointer.target,
      count,
      settings,
      noiseOffset: committedCount,
      typicalRange: stats.typicalRange,
      baseVolume: stats.baseVolume,
    });
    const times = nextCandleTimes(clock, last.date.getTime(), count);
    const segment: FutureCandlesSegment = { unit: clock.unit, ...(timeframe ? { tf: timeframe } : {}), c: path.candles.map((c, i) => toFutureCandleTuple(times[i], c)), s: settings };
    return { segment, path, count };
  }, [pointer, disabled, clock, committed, committedCount, settings, stats, timeframe]);

  // Les bougies affichées : enregistrées + aperçu. L'aperçu est déjà dans l'unité affichée : il s'ajoute tel quel.
  const projection: Projection = useMemo(() => {
    if (!previewBuild) return committed;
    const data = committed.data.slice();
    for (const [t, open, high, low, close, volume] of previewBuild.segment.c) {
      const candle: Candle = { date: new Date(t), open, high, low, close };
      if (volume !== null) candle.volume = volume;
      data.push(candle);
    }
    return { ...committed, data, from: committed.from ?? committed.realLength, added: committed.added + previewBuild.segment.c.length };
  }, [committed, previewBuild]);

  const preview: FutureCandlesPreviewInfo | null =
    previewBuild && pointer
      ? { ...pointer, count: previewBuild.count, reached: previewBuild.path.reached, totalPct: previewBuild.path.totalPct, stepPct: previewBuild.path.stepPct, finalClose: previewBuild.path.finalClose }
      : null;

  /** Ajoute les bougies de l'aperçu. */
  const commit = useCallback((): boolean => {
    if (!previewBuild) return false;
    record(symbolKey, segments, [...segments, previewBuild.segment]);
    clearPreview();
    return true;
  }, [previewBuild, record, symbolKey, segments, clearPreview]);

  const clear = useCallback(() => {
    if (segments.length === 0) return;
    record(symbolKey, segments, EMPTY);
  }, [record, symbolKey, segments]);

  /** Retire le dernier ajout (le dernier segment). */
  const removeLast = useCallback(() => {
    if (segments.length === 0) return;
    record(symbolKey, segments, segments.slice(0, -1));
  }, [record, symbolKey, segments]);

  const reroll = useCallback(() => setSettings({ seed: nextFutureCandlesSeed(settingsRef.current.seed) }), [setSettings]);

  // ---- Sélection d'un segment (clic sur des bougies futures, outil désarmé) ------------------------------------------
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  // Un autre symbole, un segment disparu (annulation, effacement) ou l'outil masqué : plus rien de sélectionné.
  const selected = selectedIndex !== null && !disabled && selectedIndex < segments.length ? selectedIndex : null;
  useEffect(() => {
    if (selectedIndex !== null && selected === null) setSelectedIndex(null);
  }, [selectedIndex, selected]);
  useEffect(() => setSelectedIndex(null), [symbolKey]);

  /** Le segment sous un point du tracé (px) : sur une bougie projetée affichée, entre son plus haut et son plus bas
   *  (à quelques px près). null ailleurs. */
  const hitTest = useCallback(
    (x: number, y: number, xScale: ScaleLinear<number, number>, priceScale: ScaleLinear<number, number>, tolerance = 6): number | null => {
      if (disabled || committed.from === null || !clock) return null;
      const i = Math.floor(xScale.invert(x));
      if (i < committed.from || i >= committed.data.length) return null;
      const candle = committed.data[i];
      const top = Math.min(priceScale(candle.high), priceScale(candle.low)) - tolerance;
      const bottom = Math.max(priceScale(candle.high), priceScale(candle.low)) + tolerance;
      if (y < top || y > bottom) return null;
      // La dernière bougie réelle fusionnée : seule sa partie projetée (après sa date) compte.
      const start = i === committed.realLength - 1 ? candle.date.getTime() + 1 : candle.date.getTime();
      const end = i + 1 < committed.data.length ? committed.data[i + 1].date.getTime() : candle.date.getTime() + clock.unit;
      const k = segmentIndexAt(segments, start, end);
      return k < 0 ? null : k;
    },
    [disabled, committed, clock, segments],
  );

  /** Les bougies affichées du segment sélectionné (indices de `projection.data`), et ses chiffres. */
  const selection = useMemo(() => {
    if (selected === null || committed.from === null || !clock) return null;
    const seg = segments[selected];
    const range = segmentDisplayRange(committed.data, committed.from, segments, selected, clock.unit);
    if (!seg || !range) return null;
    const open = seg.c[0][1];
    const close = seg.c[seg.c.length - 1][4];
    let high = -Infinity;
    for (let i = range.start; i <= range.end; i++) high = Math.max(high, committed.data[i].high);
    return { index: selected, ...range, count: seg.c.length, open, close, high, totalPct: (close / open - 1) * 100 };
  }, [selected, committed, clock, segments]);

  const select = useCallback((index: number | null) => setSelectedIndex(index), []);

  /** Supprime le segment sélectionné ; ceux d'après prennent sa place. */
  const deleteSelected = useCallback(() => {
    if (selected === null) return;
    record(symbolKey, segments, removeFutureSegment(segments, selected, clock));
    setSelectedIndex(null);
  }, [selected, record, symbolKey, segments, clock]);

  // Modification en direct (fenêtre des paramètres d'un segment) : chaque réglage redessine le segment sans créer
  // d'étape d'annulation ; la fermeture en crée une seule, de l'état d'avant à celui d'après.
  const editSession = useRef<{ symbol: string; before: FutureCandlesSegment[] } | null>(null);
  const beginEdit = useCallback(() => {
    if (!editSession.current) editSession.current = { symbol: symbolKey, before: bookRef.current[symbolKey] ?? EMPTY };
  }, [symbolKey]);
  const endEdit = useCallback(() => {
    const session = editSession.current;
    editSession.current = null;
    if (!session) return;
    const after = bookRef.current[session.symbol] ?? EMPTY;
    if (after === session.before) return;
    undoStack.current.push({ symbol: session.symbol, before: session.before, after });
    if (undoStack.current.length > 100) undoStack.current.shift();
    redoStack.current = [];
    onUndoStepRef.current?.();
  }, []);

  /** Réglages d'un segment : les siens, sinon ceux de l'outil. */
  const segmentSettings = useCallback((index: number): FutureCandlesSettings => segments[index]?.s ?? settingsRef.current, [segments]);

  /** Recalcule le segment sélectionné : autre nombre de bougies, autre prix d'arrivée, autres réglages (les siens
   *  modifiés), ou un nouveau tirage (`newDraw`). Rend `reached` (prix atteint dans les bornes). */
  const regenerateSelected = useCallback(
    (change: { count?: number; target?: number; newDraw?: boolean; settings?: Partial<FutureCandlesSettings> }): { reached: boolean } | null => {
      if (selected === null) return null;
      const current = bookRef.current[symbolKey] ?? EMPTY;
      const base = normalizeFutureCandlesSettings({ ...(current[selected]?.s ?? settingsRef.current), ...change.settings });
      const draw = change.newDraw ? { ...base, seed: nextFutureCandlesSeed(base.seed + selected * 7919) } : base;
      const result = regenerateFutureSegment({
        segments: current,
        index: selected,
        count: change.count,
        target: change.target,
        settings: draw,
        clock,
        typicalRange: stats.typicalRange,
        baseVolume: stats.baseVolume,
      });
      if (!result) return null;
      if (editSession.current) writeSymbol(symbolKey, result.segments);
      else record(symbolKey, current, result.segments);
      return { reached: result.path.reached };
    },
    [selected, clock, stats, record, writeSymbol, symbolKey],
  );

  /** Supprime un segment par son rang (liste des dessins), sélectionné ou non. */
  const deleteAt = useCallback(
    (index: number) => {
      if (!segments[index]) return;
      record(symbolKey, segments, removeFutureSegment(segments, index, clock));
      setSelectedIndex(null);
    },
    [segments, record, symbolKey, clock],
  );

  // ---- Pointeur ---------------------------------------------------------------------------------------------------
  /** Le nombre de bougies et le prix visé sous le pointeur : une bougie par colonne à droite de la dernière bougie
   *  affichée (réelle ou projetée), et le prix à la hauteur du pointeur dans le panneau des prix. */
  /** Dernière position du pointeur dans le tracé (px), pour recalculer l'aperçu quand la vue bouge sous lui. */
  const lastPixel = useRef<{ x: number; y: number } | null>(null);
  const pointerAt = useCallback(
    (x: number, rawY: number, xScale: ScaleLinear<number, number>, priceScale: ScaleLinear<number, number>, priceHeight: number): FutureCandlesPointer | null => {
      const y = Math.min(Math.max(0, rawY), Math.max(0, priceHeight - 1));
      const lastIndex = committed.data.length - 1;
      if (lastIndex < 0) return null;
      const count = Math.floor(xScale.invert(x)) - lastIndex;
      if (count < 1) return null;
      const lastClose = committed.data[lastIndex].close;
      let target = priceScale.invert(y);
      if (!(target > 0)) target = lastClose * 0.01;
      // Au pixel près : un pixel de plus ou de moins ne doit pas relancer tout le calcul pour un écart invisible.
      return { count, target, x: Math.round(x), y: Math.round(y) };
    },
    [committed],
  );
  const pointerFromEvent = useCallback(
    (e: { currentTarget: Element; clientX: number; clientY: number }, xScale: ScaleLinear<number, number>, priceScale: ScaleLinear<number, number>, priceHeight: number): FutureCandlesPointer | null => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      lastPixel.current = { x, y };
      return pointerAt(x, y, xScale, priceScale, priceHeight);
    },
    [pointerAt],
  );
  /** La vue a bougé sous un pointeur immobile (défilement automatique, molette) : l'aperçu suit les nouvelles échelles.
   *  Rien sans aperçu en cours (juste après un ajout, il attend que le pointeur bouge). */
  const repoint = useCallback(
    (xScale: ScaleLinear<number, number>, priceScale: ScaleLinear<number, number>, priceHeight: number) => {
      const px = lastPixel.current;
      if (!px || (pointerRef.current === null && pendingPointer.current === null)) return;
      schedule(pointerAt(px.x, px.y, xScale, priceScale, priceHeight));
    },
    [pointerAt, schedule],
  );

  const touchDragging = useRef(false);
  const swallowClick = useRef(false);
  // Clic arrivé avant que l'aperçu de sa position ne soit calculé : validé au rendu suivant (voir l'effet plus bas).
  const commitOnNextRender = useRef(false);
  const handlers = useCallback(
    (xScale: ScaleLinear<number, number>, priceScale: ScaleLinear<number, number>, priceHeight: number) => ({
      onPointerDown: (e: React.PointerEvent<SVGRectElement>) => {
        if (disabled) return;
        if (e.pointerType === "touch" || e.pointerType === "pen") {
          touchDragging.current = true;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // capture refusée (pointeur déjà relâché) : le glisser suit quand même tant qu'il reste sur le tracé
          }
          schedule(pointerFromEvent(e, xScale, priceScale, priceHeight));
        }
      },
      onPointerMove: (e: React.PointerEvent<SVGRectElement>) => {
        if (disabled) return;
        if ((e.pointerType === "touch" || e.pointerType === "pen") && !touchDragging.current) return;
        schedule(pointerFromEvent(e, xScale, priceScale, priceHeight));
      },
      onPointerUp: (e: React.PointerEvent<SVGRectElement>) => {
        if (!touchDragging.current) return;
        touchDragging.current = false;
        // Au doigt, relâcher valide : le clic qui suit ne doit pas valider une seconde fois.
        swallowClick.current = true;
        const p = pointerFromEvent(e, xScale, priceScale, priceHeight);
        if (p && previewBuild && p.count === previewBuild.count) commit();
        else clearPreview();
      },
      onClick: (e: React.MouseEvent<SVGRectElement>) => {
        if (swallowClick.current) {
          swallowClick.current = false;
          return;
        }
        if (disabled) return;
        const p = pointerFromEvent(e, xScale, priceScale, priceHeight);
        if (!p) return;
        // Le clic valide ce qui est montré ; un clic arrivé avant l'image de l'aperçu valide la position du clic.
        if (previewBuild && pointer && p.count === pointer.count && Math.abs(p.y - pointer.y) <= 1) commit();
        else {
          pendingPointer.current = p;
          setPointer(p);
          commitOnNextRender.current = true;
        }
      },
      onPointerLeave: () => {
        if (!touchDragging.current) {
          lastPixel.current = null;
          schedule(null);
        }
      },
    }),
    [disabled, schedule, pointerFromEvent, previewBuild, pointer, commit, clearPreview],
  );
  useEffect(() => {
    if (!commitOnNextRender.current) return;
    commitOnNextRender.current = false;
    if (previewBuild) commit();
  }, [previewBuild, commit]);

  return {
    /** Bougies réelles + projetées (dans l'unité affichée), avec l'aperçu. */
    projection,
    /** Sans l'aperçu (ce que l'échelle des prix doit suivre : un aperçu qui l'élargirait déplacerait le pointeur). */
    committed,
    segments,
    committedCount,
    settings,
    setSettings,
    reroll,
    clear,
    removeLast,
    undo,
    redo,
    preview,
    clearPreview,
    handlers,
    repoint,
    /** Segment sélectionné (indice dans `segments`) et ses bougies affichées ; null sans sélection. */
    selection,
    select,
    hitTest,
    deleteSelected,
    deleteAt,
    regenerateSelected,
    segmentSettings,
    beginEdit,
    endEdit,
  };
}

export type FutureCandlesState = ReturnType<typeof useFutureCandles>;
