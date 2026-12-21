import { isPriceOverlay } from "../attachedIndicators";
import { indicatorLegendKey, legendZoneKey, withHiddenPrefs, withLegendPrefs, type ChartLegendPrefs } from "../legendPrefs";
import type { IndicatorInfoTarget } from "../interfaces/IndicatorInfoTarget.interface";
import type { ChartPaneLayout } from "../interfaces/ChartTemplate.interface";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { CustomIndicatorDef } from "../interfaces/CustomIndicatorDef.interface";
import type { IndicatorCatalogEntry } from "../indicatorCatalog";
import { indicatorCatalogEntry } from "../indicatorCatalog";
import { dedupeIndicatorIds, newIndicatorId } from "../indicatorIds";
import { upgradeLegacyIndicators } from "../candleDetection";
import { EXPECTED_VOLATILITY_DEFAULTS } from "../expectedVolatility";
import { RANGE_DETECTION_DEFAULTS } from "../rangeDetection";
import { indicatorSettingsKey, type IndicatorSettingsByKind } from "../indicatorPresets";
import { useLastIndicatorSettings } from "./useIndicatorPresets";
import {
  DEFAULT_PANE_HEIGHT_FRACTION,
  MIN_PANE_HEIGHT_FRACTION,
  MAX_PANE_HEIGHT_FRACTION,
  MAX_SUB_PANES_TOTAL_FRACTION,
  SUB_PANE_COLLAPSED_HEIGHT,
  PRICE_PANE_COLLAPSED_HEIGHT,
} from "../constants";

// A script-produced "own"-pane indicator's own `plot.pane(name, { dock })` choice, carried on its
// `customData` (see CustomIndicatorDef.dock's own doc) — a built-in indicator (never has
// `customData`) is always "bottom", the original stacking-below-price behavior.
function indicatorDock(ind: Indicator): "bottom" | "left" | "right" {
  return ind.customData?.dock ?? "bottom";
}

// A `plot.pane(name, { dock: "left"|"right" })` script pane's own column has nothing else to
// absorb whatever height its panes *don't* claim — unlike the bottom stack, where price quietly
// eats whatever indicatorPanesTotalHeight leaves over (see priceHeight below), a side column is
// made *entirely* of these panes, so DEFAULT_PANE_HEIGHT_FRACTION's flat 22% (right for a bottom
// stack, where several panes sharing space alongside price is the common case) left a solo docked
// pane using barely a fifth of its own column, the rest just blank canvas. Normalizes every
// *expanded* pane's own fraction (still whatever startPaneResize's own drag wrote, or an even
// split by default — 1 / expandedCount, not the bottom stack's flat default) against their own
// sum, so together they always fill exactly `boundedHeight` — a lone pane always gets the whole
// column (dragging its own resize handle is then correctly a no-op, nothing to redistribute *to*),
// two even ones split it 50/50 by default, and so on. Collapsed panes take *no* vertical room here
// (height 0) — unlike the bottom stack, where collapsing shrinks a pane along the stack's own axis
// down to a SUB_PANE_COLLAPSED_HEIGHT band that stays in the stack. A docked pane instead folds
// sideways, out of the vertical stack entirely and into its own SIDE_DOCK_COLLAPSED_WIDTH band at
// the column's outer edge (see ChartSidePaneColumn.tsx), so the panes still expanded here share the
// column's *whole* height between them rather than the leftovers.
// Resolves `sidePaneCollapsed` (UI state, see its own doc) onto the indicator itself, so every
// consumer downstream — stackSidePanes here, the column's canvas draw, its axes, its headers —
// keeps reading the plain `ind.paneCollapsed` it already read, with no predicate threaded through
// four layers. Returns the indicator untouched while no override exists for it.
function withSideCollapsed(ind: Indicator, collapsed: Record<string, boolean>): Indicator {
  const override = collapsed[ind.id];
  return override === undefined || override === ind.paneCollapsed ? ind : { ...ind, paneCollapsed: override };
}

// Re-applies a settings-modal edit onto a freshly regenerated script indicator (see
// `scriptIndicatorOverrides`' own doc). `id`/`kind`/`customData` are deliberately restored from the
// script's own output afterwards: those describe what the indicator *is* — which series it draws,
// which side it docks to — and belong to the code, not to the settings modal, so a stale override
// can never pin them to what the script used to say.
function withScriptOverride(ind: Indicator, overrides: Record<string, Partial<Indicator>>, lastSettings?: IndicatorSettingsByKind): Indicator {
  // Sans réglage propre à cette sortie : les derniers réglages retenus pour ce script (voir `useLastIndicatorSettings`).
  const override = overrides[ind.id] ?? lastSettings?.[indicatorSettingsKey(ind)];
  if (!override) return ind;
  return withSeriesColors({ ...ind, ...override, id: ind.id, kind: ind.kind, customData: ind.customData });
}

/** Couleurs choisies dans l'onglet Style pour chaque série d'un indicateur à plusieurs séries
 *  (`Indicator.seriesColors`), reportées sur `customData.multiSeries` : tout ce qui dessine ou légende ces séries
 *  lit déjà leur couleur là, rien d'autre n'a à les connaître. */
export function withSeriesColors(ind: Indicator): Indicator {
  const colors = ind.seriesColors;
  const series = ind.customData?.multiSeries;
  if (!colors || !series || !ind.customData) return ind;
  if (!series.some((s) => colors[s.key] && colors[s.key] !== s.color)) return ind;
  return { ...ind, customData: { ...ind.customData, multiSeries: series.map((s) => (colors[s.key] ? { ...s, color: colors[s.key] } : s)) } };
}

/** Which box a docked pane belongs to. Two panes docked to the same side under the *same name*
 *  share one box and are drawn on top of each other — `plot.pane("Niveaux", { dock: "right" })` in
 *  two different scripts puts both profiles in the same column box, which is the only way to
 *  compare them against the same prices (exigence : « je n'arrive pas à superposer 2 panneaux
 *  dock »). Different names keep stacking vertically as before, so the choice stays the author's
 *  and needs no new option: name them alike to superimpose, differently to stack. Only a script
 *  pane can be docked at all (see `indicatorDock`), so `customData.label` — the name the script
 *  passed — is always there; the id fallback just gives anything else its own box. */
export function sidePaneBoxKey(ind: Indicator): string {
  return ind.customData?.label ?? ind.id;
}

/** Lays out one docked column: one row per *box* (see `sidePaneBoxKey`), not per indicator.
 *  Returns the indicators reordered so a box's own members are adjacent — every consumer walks
 *  these arrays in parallel and reads a box as a run of equal `tops`, which only holds if members
 *  never straddle another box. `stackOrder` is a member's rank *among the expanded members of its
 *  own box*, which is what lets the headers stack inside the box instead of landing on top of each
 *  other, and what marks the one row that owns the box's resize handle and value axis. */
export function stackSidePanes(
  owned: Indicator[],
  heightFractions: Record<string, number>,
  boundedHeight: number
): { ordered: Indicator[]; heights: number[]; tops: number[]; stackOrder: number[] } {
  const boxes: Indicator[][] = [];
  const byKey = new Map<string, Indicator[]>();
  for (const ind of owned) {
    const key = sidePaneBoxKey(ind);
    let box = byKey.get(key);
    if (!box) {
      box = [];
      byKey.set(key, box);
      boxes.push(box);
    }
    box.push(ind);
  }

  // A box is folded only when every pane in it is: one expanded member still needs its full box.
  const isFolded = (box: Indicator[]) => box.every((ind) => ind.paneCollapsed);
  const expandedCount = boxes.filter((box) => !isFolded(box)).length;
  // Keyed on the box's own first pane — that same id is what its resize handle passes to
  // `startPaneResize`, so a stored fraction keeps addressing the box it was dragged for.
  const rawFractions = boxes.map((box) => (isFolded(box) ? 0 : (heightFractions[box[0].id] ?? 1 / expandedCount)));
  const fractionSum = rawFractions.reduce((sum, f) => sum + f, 0) || 1;
  const boxHeights = boxes.map((box, i) => (isFolded(box) ? 0 : Math.round(boundedHeight * (rawFractions[i] / fractionSum))));

  const ordered: Indicator[] = [];
  const heights: number[] = [];
  const tops: number[] = [];
  const stackOrder: number[] = [];
  let cursor = 0;
  boxes.forEach((box, boxIndex) => {
    let expandedSoFar = 0;
    for (const ind of box) {
      ordered.push(ind);
      // A folded pane leaves the stack entirely (it renders in the collapsed strip beside the
      // column), so it takes no height of its own even when its box has some.
      heights.push(ind.paneCollapsed ? 0 : boxHeights[boxIndex]);
      tops.push(cursor);
      stackOrder.push(expandedSoFar);
      if (!ind.paneCollapsed) expandedSoFar += 1;
    }
    cursor += boxHeights[boxIndex];
  });
  return { ordered, heights, tops, stackOrder };
}

export interface UsePaneLayoutArgs {
  defaultIndicators: Indicator[] | undefined;
  onIndicatorsChange: ((indicators: Indicator[]) => void) | undefined;
  showVolume: boolean;
  plotBoundedHeight: number;
  /** Script-produced indicators (see `scripting/scriptIndicatorToChartIndicator.ts`) that need
   *  pane space but aren't part of the CRUD-managed `indicators` state below — never passed to
   *  `onIndicatorsChange`, never touched by add/remove/settings, never included in a saved
   *  template. Folded into `owned` (and therefore `ownPaneIndicators`/the height/top arrays) only,
   *  exactly the "additive, not merged" split the approved scripting-engine plan calls for. */
  extraIndicators?: Indicator[];
  /** Whether a `plot.pane(name, { dock: "left"|"right" })` pane should open folded — `true` on the
   *  narrow/phone layout, `false` otherwise, and `null` while the wrapper hasn't been measured yet
   *  so nothing is decided off a width of 0. Only ever consulted the first time a given pane id
   *  appears (see the effect below), never as an ongoing constraint: this sets how a docked pane
   *  *opens*, and past that its fold state is the user's. */
  dockedPanesStartFolded?: boolean | null;
  /** Starting height of an expanded sub-pane, as a fraction of the plot's own bounded height (see
   *  `CandlestickChartProps.defaultPaneHeightFraction`). Clamped to the resize bounds; default
   *  DEFAULT_PANE_HEIGHT_FRACTION. */
  defaultPaneHeightFraction?: number;
  /** The chart's own `customIndicators` catalog. An added custom indicator whose `customData.id` matches a def here
   *  reads that def's *current* `data`/`profile` (its own style settings are kept), so an app streaming new candles
   *  can extend its custom series by updating this prop — no remount, no reset of zoom/pan. */
  liveCustomIndicators?: CustomIndicatorDef[];
  /** Called just before an indicator is removed, with its id, and returning every id that should
   *  go with it. The one seam through which "removing this also removes that" is expressed, so it
   *  holds for every path in this hook that removes an indicator — the legend, a pane header, a
   *  docked pane header, the indicator manager, the settings modal's own delete — rather than for
   *  whichever ones a caller remembered to wrap.
   *
   *  That distinction is the reason it exists rather than a wrapper at the call site: there *was*
   *  such a wrapper, and the docked pane column called straight past it — which is exactly the
   *  case (a script's own docked pane) where it mattered most.
   *
   *  Side effects are expected here, not merely tolerated: `CandlestickChart` also withholds the
   *  removed indicator's script's own drawings from this. Must be referentially stable. */
  beforeRemoveIndicator?: (id: string) => string[];
  /** Appelé avec les ids des indicateurs retirés (ceux posés sur eux compris), après le retrait : leurs dessins de
   *  panneau partent avec eux (voir paneDrawings.ts). */
  onIndicatorsRemoved?: (ids: string[]) => void;
  /** Unité de temps affichée : posée sur chaque nouvel indicateur (voir `Indicator.timeframe`). */
  timeframe?: string;
  /** Option « propres à l'unité de temps » : les indicateurs d'une autre unité sont écartés (ni
   *  tracés, ni panneau, ni légende) mais gardés dans la liste enregistrée. */
  timeframeScoped?: boolean;
  /** Voir `CandlestickChartProps.defaultVolumePaneState` / `onVolumePaneStateChange`. */
  defaultVolumePaneState?: "expanded" | "collapsed" | "hidden";
  onVolumePaneStateChange?: (state: "expanded" | "collapsed" | "hidden") => void;
  /** Voir `CandlestickChartProps.defaultPaneLayout` / `onPaneLayoutChange`. */
  defaultPaneLayout?: Partial<ChartPaneLayout>;
  onPaneLayoutChange?: (layout: ChartPaneLayout) => void;
  /** Voir `CandlestickChartProps.defaultLegendPrefs` / `onLegendPrefsChange`. */
  defaultLegendPrefs?: ChartLegendPrefs;
  onLegendPrefsChange?: (prefs: ChartLegendPrefs) => void;
  /** Voir `CandlestickChartProps.defaultIndicatorSettings` / `onIndicatorSettingsChange`. */
  defaultIndicatorSettings?: IndicatorSettingsByKind;
  onIndicatorSettingsChange?: (settings: IndicatorSettingsByKind) => void;
  /** Voir `CandlestickChartProps.indicatorPresets`. Défaut vrai. */
  rememberIndicatorSettings?: boolean;
}

/** Ordre des panneaux du bas, de haut en bas (« volume » compris).
 *
 *  Les indicateurs ajoutés gardent l'ordre de `indicators` et le volume sa place `volumeIndex` parmi eux (-1 : pas de
 *  volume) — ce que Ctrl+Z et les modèles restaurent. Les panneaux de scripts, absents de `indicators`, se placent
 *  d'après `paneOrder` (le dernier ordre laissé par un glisser) : chacun juste après le panneau qui le précédait
 *  dans cet ordre, en tête s'il n'y en avait aucun ; un panneau de script jamais déplacé va à la fin, comme avant. */
export function orderBottomPanes(crudIds: string[], scriptIds: string[], volumeIndex: number, paneOrder: string[]): string[] {
  const base = [...crudIds];
  if (volumeIndex >= 0) base.splice(Math.min(volumeIndex, base.length), 0, "volume");
  const baseSet = new Set(base);
  const scriptSet = new Set(scriptIds);
  const after = new Map<string | null, string[]>();
  const placed = new Set<string>();
  let anchor: string | null = null;
  for (const id of paneOrder) {
    if (baseSet.has(id)) anchor = id;
    else if (scriptSet.has(id) && !placed.has(id)) {
      placed.add(id);
      const list = after.get(anchor) ?? [];
      list.push(id);
      after.set(anchor, list);
    }
  }
  const out = [...(after.get(null) ?? [])];
  for (const id of base) out.push(id, ...(after.get(id) ?? []));
  for (const id of scriptIds) if (!placed.has(id)) out.push(id);
  return out;
}

/** Technical indicators (state + CRUD) and the sub-pane layout system they (and volume) share:
 *  which pane sits where, its height, its own manual Y-rescale, and drag-to-resize/drag-to-reorder
 *  between panes. Kept as one hook since a pane's own layout is fundamentally indexed by
 *  `indicators` (an "own"-pane indicator's id doubles as its pane key) — splitting the two apart
 *  would just mean threading `indicators` back and forth between two hooks that both need it on
 *  nearly every line. */
export function usePaneLayout({
  defaultIndicators,
  onIndicatorsChange,
  showVolume,
  plotBoundedHeight,
  extraIndicators: rawExtraIndicators = [],
  dockedPanesStartFolded = null,
  beforeRemoveIndicator,
  onIndicatorsRemoved,
  defaultPaneHeightFraction,
  liveCustomIndicators,
  timeframe,
  timeframeScoped = false,
  defaultVolumePaneState = "expanded",
  onVolumePaneStateChange,
  defaultPaneLayout,
  onPaneLayoutChange,
  defaultLegendPrefs,
  onLegendPrefsChange,
  defaultIndicatorSettings,
  onIndicatorSettingsChange,
  rememberIndicatorSettings = true,
}: UsePaneLayoutArgs) {
  // Derniers réglages par type d'indicateur : retenus à chaque réglage fait dans ses paramètres, repris à chaque ajout.
  const lastIndicatorSettings = useLastIndicatorSettings({ defaultIndicatorSettings, onIndicatorSettingsChange, enabled: rememberIndicatorSettings });
  const defaultFraction =
    defaultPaneHeightFraction !== undefined && Number.isFinite(defaultPaneHeightFraction)
      ? Math.min(MAX_PANE_HEIGHT_FRACTION, Math.max(MIN_PANE_HEIGHT_FRACTION, defaultPaneHeightFraction))
      : DEFAULT_PANE_HEIGHT_FRACTION;
  // Ids rendus uniques à la lecture : une liste enregistrée avec l'ancien compteur (`indicator-0`…, repartant de 0 à
  // chaque montage) peut contenir deux indicateurs au même id, que toute suppression emportait ensemble.
  const [storedIndicators, setIndicators] = useState<Indicator[]>(() => dedupeIndicatorIds(upgradeLegacyIndicators(defaultIndicators ?? [])));
  // Séries personnalisées en direct : données (et profil) relues dans le catalogue `customIndicators` courant ; le
  // style choisi par l'utilisateur (couleur, épaisseur…) reste celui de l'indicateur ajouté.
  const allIndicators = useMemo(() => {
    if (!liveCustomIndicators?.length) return storedIndicators;
    const byId = new Map(liveCustomIndicators.map((d) => [d.id, d]));
    let changed = false;
    const out = storedIndicators.map((ind) => {
      const live = ind.customData ? byId.get(ind.customData.id) : undefined;
      if (!live || !ind.customData || (live.data === ind.customData.data && live.profile === ind.customData.profile && live.zones === ind.customData.zones && live.boxes === ind.customData.boxes)) return ind;
      changed = true;
      return { ...ind, customData: { ...ind.customData, data: live.data, profile: live.profile, zones: live.zones, boxes: live.boxes } };
    });
    return changed ? out : storedIndicators;
  }, [storedIndicators, liveCustomIndicators]);
  // Option « propres à l'unité de temps » : tout ce qui suit (tracé, panneaux, légende, fenêtres)
  // ne voit que les indicateurs de l'unité affichée ; les autres attendent leur unité (voir
  // `commitIndicators`, qui les remet dans la liste à chaque enregistrement).
  // Les panneaux (indicateurs dans leur propre panneau, en bas ou sur le côté, et les moyennes posées dessus) restent
  // toujours affichés : seuls les indicateurs posés sur les prix suivent l'unité de temps.
  const outOfScope = (list: Indicator[], tf: string | undefined, scoped: boolean) =>
    scoped && tf
      ? list.filter((ind) => ind.timeframe !== undefined && ind.timeframe !== tf && !ind.sourceId && indicatorCatalogEntry(ind).pane === "price")
      : [];
  // Préférences des légendes retenues par l'hôte sur le compte (voir `ChartLegendPrefs`) : actives dès qu'il écoute
  // leurs changements. Elles passent devant l'état replié de la disposition et le `legendHidden` des indicateurs.
  const legendPrefsMode = onLegendPrefsChange !== undefined;
  const [legendPrefs, setLegendPrefsState] = useState<ChartLegendPrefs>(defaultLegendPrefs ?? {});
  const legendPrefsRef = useRef(legendPrefs);
  legendPrefsRef.current = legendPrefs;
  const onLegendPrefsChangeRef = useRef(onLegendPrefsChange);
  onLegendPrefsChangeRef.current = onLegendPrefsChange;
  // Préférences arrivées après le montage (réglages du compte chargés plus tard) ou changées ailleurs : reprises dès
  // qu'elles diffèrent de celles du graphique — jamais écrasées par une valeur par défaut.
  const defaultLegendPrefsKey = JSON.stringify(defaultLegendPrefs ?? {});
  useEffect(() => {
    if (defaultLegendPrefsKey === JSON.stringify(legendPrefsRef.current)) return;
    const next = JSON.parse(defaultLegendPrefsKey) as ChartLegendPrefs;
    legendPrefsRef.current = next;
    setLegendPrefsState(next);
  }, [defaultLegendPrefsKey]);
  const updateLegendPrefs = useCallback((part: "collapsed" | "hidden" | "indicatorHidden", key: string, on: boolean) => {
    const current = legendPrefsRef.current;
    const map = { ...current[part] };
    // Replié : « faux » est noté aussi (liste dépliée à la main, à garder dépliée même quand elle se replierait d'elle-même,
    // voir legendCollapsedView). Masqué : « faux » défait un `legendHidden` enregistré avec l'indicateur.
    map[key] = on;
    const next: ChartLegendPrefs = { ...current, [part]: map };
    legendPrefsRef.current = next;
    setLegendPrefsState(next);
    onLegendPrefsChangeRef.current?.(next);
  }, []);
  const indicators = useMemo(() => {
    const hidden = outOfScope(allIndicators, timeframe, timeframeScoped);
    const shown = hidden.length ? allIndicators.filter((ind) => !hidden.includes(ind)) : allIndicators;
    const colored = shown.some((ind) => ind.seriesColors) ? shown.map(withSeriesColors) : shown;
    return legendPrefsMode ? withLegendPrefs(colored, [...allIndicators, ...rawExtraIndicators], legendPrefs.hidden) : colored;
  }, [allIndicators, timeframe, timeframeScoped, legendPrefsMode, legendPrefs.hidden, rawExtraIndicators]);
  const scopeRef = useRef({ all: storedIndicators, timeframe, timeframeScoped });
  scopeRef.current = { all: storedIndicators, timeframe, timeframeScoped };
  // Which indicator's own "how this works" info modal is open (see INDICATOR_DESCRIPTIONS) — "volume"
  // included since it gets the same info affordance despite not being an Indicator entry itself
  // (see IndicatorModals.tsx's own onOpenIndicatorInfo doc). Lives here (not a local useState in
  // CandlestickChart.tsx, which is why it moved) since it's squarely part of this hook's own
  // indicator-related state cluster, not a reason of its own.
  const [infoKind, setInfoKind] = useState<IndicatorInfoTarget | null>(null);
  const [editingIndicatorId, setEditingIndicatorId] = useState<string | null>(null);
  const [indicatorDraft, setIndicatorDraft] = useState<Indicator | null>(null);
  const [hoveredIndicatorId, setHoveredIndicatorId] = useState<string | null>(null);
  // The tools-rail "manage indicators" modal (a flat list grouped by overlay/own-pane, not tied
  // to hovering any one legend/pane entry) — separate from editingIndicatorId above, which is
  // "which indicator's settings modal is open" and can be triggered *from* a row in this list.
  const [indicatorsManagerOpen, setIndicatorsManagerOpen] = useState(false);
  // Ctrl/Cmd+C over a legend item copies it here (a ref, not state — it's never read during
  // render, so there's no reason to pay for a re-render just to remember it); Ctrl/Cmd+V pastes
  // a fresh copy (new id) appended to `indicators` from wherever this last got set. Deliberately
  // chart-local (not the real OS clipboard) — copying between two *different* chart instances on
  // the same page isn't a scenario this was built for.
  const copiedIndicatorRef = useRef<Indicator | null>(null);
  const indicatorIdRef = useRef(0);
  // Which "own"-pane indicator is currently being dragged by its header's grip handle, for
  // reordering — also doubles as the dragged pane's own "currently dragging" visual cue, since
  // without any feedback at all a drag that hasn't yet crossed into a neighboring pane's own
  // midpoint looks and feels completely inert.
  const [draggingPaneId, setDraggingPaneId] = useState<string | null>(null);
  // Where Volume sits among the "own"-pane indicators — an index into that filtered sequence
  // (0 = before all of them, the historical fixed position; indicators.length = after all of
  // them), not a stored id-based position, so it never goes stale as indicators are themselves
  // added/removed/reordered around it. Volume used to be pinned here permanently; now it's just
  // this array's own starting position, changed by dragging its header's grip handle same as any
  // indicator's.
  const [volumePaneOrder, setVolumePaneOrder] = useState(defaultPaneLayout?.volumePaneOrder ?? 0);
  // Local view state for the volume pane's own header (name/collapse/remove), layered on top of
  // the `showVolume` prop rather than replacing it: `showVolume` is the caller's own on/off
  // switch, this is the user's in-session view preference once it's on. Not lifted to a prop —
  // no request for the app to control or persist it, same as the other UI-only toggles here.
  const [volumePaneState, setVolumePaneStateRaw] = useState<"expanded" | "collapsed" | "hidden">(defaultVolumePaneState);
  // Chaque changement annoncé à l'hôte (qui retient le choix), quel que soit le chemin qui l'a fait.
  const onVolumePaneStateChangeRef = useRef(onVolumePaneStateChange);
  onVolumePaneStateChangeRef.current = onVolumePaneStateChange;
  const setVolumePaneState = useCallback((next: "expanded" | "collapsed" | "hidden" | ((prev: "expanded" | "collapsed" | "hidden") => "expanded" | "collapsed" | "hidden")) => {
    setVolumePaneStateRaw((prev) => {
      const value = typeof next === "function" ? next(prev) : next;
      if (value !== prev) queueMicrotask(() => onVolumePaneStateChangeRef.current?.(value));
      return value;
    });
  }, []);
  // Manually-resized sub-pane heights (volume, or an "own"-pane indicator, keyed by "volume" or
  // the indicator's own id), as a fraction of the plot's own bounded height — set by dragging a
  // pane's own top divider (see startPaneResize). Missing entries fall back to
  // DEFAULT_PANE_HEIGHT_FRACTION, same as before per-pane resize existed at all.
  const [paneHeightFractions, setPaneHeightFractions] = useState<Record<string, number>>(defaultPaneLayout?.paneHeightFractions ?? {});
  // Ordre voulu de tous les panneaux du bas (volume, indicateurs ajoutés, panneaux de scripts), tel que laissé par le
  // dernier glisser. Les panneaux d'un script (`extraIndicators`) ne sont pas dans `indicators` : sans cet ordre, ils
  // restaient collés après tous les autres et leur poignée ne déplaçait rien. Il ne place que les panneaux de scripts,
  // chacun juste après le panneau qui le précède dans cet ordre : les indicateurs ajoutés et le volume gardent leurs
  // propres sources (`indicators`, `volumePaneOrder`), que Ctrl+Z et les modèles restaurent.
  const [paneOrder, setPaneOrder] = useState<string[]>(defaultPaneLayout?.paneOrder ?? []);
  // Volume sur le graphique des prix (paramètres du panneau Volume → « Afficher sur le graphique des prix ») : son
  // panneau disparaît, ses barres se dessinent en bas de la zone des prix. Gardé avec la disposition des panneaux.
  const [volumeOverlay, setVolumeOverlay] = useState<boolean>(defaultPaneLayout?.volumeOverlay === true);
  // Listes d'indicateurs repliées dans les légendes (chevron), par zone : « price » (légende en haut à gauche),
  // « volume », ou l'id de l'indicateur d'un panneau. Gardé avec la disposition des panneaux.
  // `true` replié, `false` déplié par l'utilisateur ; absent : l'état par défaut (voir legendCollapsedView).
  const [legendCollapsed, setLegendCollapsed] = useState<Record<string, boolean>>(defaultPaneLayout?.legendCollapsed ?? {});
  // Panneau des prix replié / prix masqués (menu « … » de la ligne du symbole), gardés avec la disposition.
  const [priceCollapsedState, setPriceCollapsed] = useState<boolean>(defaultPaneLayout?.priceCollapsed === true);
  const [priceHidden, setPriceHidden] = useState<boolean>(defaultPaneLayout?.priceHidden === true);
  const setLegendCollapsedLocal = useCallback((paneId: string, collapsed: boolean) => {
    setLegendCollapsed((prev) => ({ ...prev, [paneId]: collapsed }));
  }, []);
  // Ordre et hauteurs des panneaux annoncés à l'hôte à chaque changement (pas au montage), pour qu'il retrouve la
  // disposition au rechargement — quel que soit le chemin qui l'a changée (glisser, modèle, Ctrl+Z).
  const onPaneLayoutChangeRef = useRef(onPaneLayoutChange);
  onPaneLayoutChangeRef.current = onPaneLayoutChange;
  const paneLayoutReportedRef = useRef<string | null>(null);
  useEffect(() => {
    const key = JSON.stringify([volumePaneOrder, paneHeightFractions, paneOrder, volumeOverlay, legendCollapsed, priceCollapsedState, priceHidden]);
    if (paneLayoutReportedRef.current === null || paneLayoutReportedRef.current === key) {
      paneLayoutReportedRef.current = key;
      return;
    }
    paneLayoutReportedRef.current = key;
    onPaneLayoutChangeRef.current?.({ volumePaneOrder, paneHeightFractions, ...(paneOrder.length ? { paneOrder } : {}), ...(volumeOverlay ? { volumeOverlay } : {}), ...(Object.keys(legendCollapsed).length ? { legendCollapsed } : {}), ...(priceCollapsedState ? { priceCollapsed: true } : {}), ...(priceHidden ? { priceHidden: true } : {}) });
  }, [volumePaneOrder, paneHeightFractions, paneOrder, volumeOverlay, legendCollapsed, priceCollapsedState, priceHidden]);
  // Whether each *docked* pane is folded, keyed by pane id — deliberately its own UI state rather
  // than the `Indicator.paneCollapsed` field the bottom stack toggles through `commitIndicators`.
  // A docked pane is very often script-produced (`plot.pane(name, { dock })`), and those live in
  // `extraIndicators`, never in the CRUD `indicators` list — so `commitIndicators` has nothing to
  // write the flag onto and folding one was silently a no-op. Same per-pane-id, UI-only shape as
  // `paneHeightFractions` right above, which already covers script panes for the same reason.
  // Falls back to the indicator's own `paneCollapsed` while unset, so a saved template that starts
  // a pane folded still opens folded.
  const [sidePaneCollapsed, setSidePaneCollapsed] = useState<Record<string, boolean>>({});
  // Script-produced indicators the user has deleted from the chart, by id. Same reason
  // `sidePaneCollapsed` above exists: these live in `extraIndicators`, never in the CRUD
  // `indicators` list, so `removeIndicator`'s own filter had nothing to remove and its trash button
  // was silently inert. Deleting one hides that single output — the script itself keeps running and
  // stays in the saved-scripts list (its other outputs, signals and drawings included, are
  // untouched); removing the *script* is the editor panel's own job, see ScriptEditorPanel.
  const [dismissedScriptIndicators, setDismissedScriptIndicators] = useState<Record<string, boolean>>({});
  // Fermer le panneau d'un script retire le script du graphique (voir `CandlestickChart`'s own beforeRemoveIndicator) :
  // ses sorties disparaissent alors d'elles-mêmes, et l'effacement est oublié — remis sur le graphique plus tard, le
  // script revient en entier au lieu de rester caché par un ancien effacement.
  const rawExtraIdsKey = rawExtraIndicators.map((ind) => ind.id).join("|");
  useEffect(() => {
    const present = new Set(rawExtraIdsKey ? rawExtraIdsKey.split("|") : []);
    setDismissedScriptIndicators((prev) => {
      const stale = Object.keys(prev).filter((id) => !present.has(id));
      if (stale.length === 0) return prev;
      const next = { ...prev };
      for (const id of stale) delete next[id];
      return next;
    });
  }, [rawExtraIdsKey]);
  // Settings-modal edits made to a script-produced indicator, by id. A script indicator is rebuilt
  // from scratch on every run (see `scriptIndicatorToChartIndicator` — `{id, kind, period,
  // customData}`, nothing carried over), so an edit written onto the indicator itself would be
  // discarded by the very next run; and since committing a parameter value *is* a re-run, that
  // would be almost immediately. Held beside the indicator and re-applied after each run instead.
  // Only presentation fields (color, sideAxesVisible, hidden…) ever land here — `id`/`kind`/
  // `customData` stay the script's own, see `withScriptOverride`.
  const [scriptIndicatorOverrides, setScriptIndicatorOverrides] = useState<Record<string, Partial<Indicator>>>({});
  // What every consumer below (and the caller, which rebuilds its own combined list from this) uses
  // in place of the raw prop, so a deleted script output disappears from the pane stacks, the
  // docked columns and the legend in one move rather than each filtering separately.
  const extraIndicators = useMemo(() => {
    const list = rawExtraIndicators
      .filter((ind) => !dismissedScriptIndicators[ind.id])
      .map((ind) => withScriptOverride(ind, scriptIndicatorOverrides, lastIndicatorSettings.all));
    if (!legendPrefsMode) return list;
    // Œil d'une sortie de script : retenu sur le compte par sa clé stable (« script:Nom »), il survit au rechargement.
    const all = [...allIndicators, ...rawExtraIndicators];
    return withLegendPrefs(withHiddenPrefs(list, all, legendPrefs.indicatorHidden), all, legendPrefs.hidden);
  }, [rawExtraIndicators, dismissedScriptIndicators, scriptIndicatorOverrides, lastIndicatorSettings.all, legendPrefsMode, legendPrefs.hidden, legendPrefs.indicatorHidden, allIndicators]);
  // Every docked pane id this chart has ever laid eyes on, so the fold-on-open rule below fires
  // exactly once per pane and never re-folds one the user has since opened by hand.
  const seenDockedPaneIdsRef = useRef<Set<string>>(new Set());
  // A left/right docked pane opens folded on a phone: expanded, its column claims
  // SIDE_DOCK_PANE_DEFAULT_WIDTH (220px) of a ~360px viewport and the candles it exists to
  // annotate are left with almost nothing. Folded, it's a SIDE_DOCK_COLLAPSED_WIDTH strip at the
  // edge that one tap opens — the pane is still there, just not in the way on first sight.
  // Keyed off each pane's own first appearance rather than the chart's own mount: a docked pane is
  // script-produced, and the worker's first run lands well after mount, so a one-shot mount effect
  // would always run before there was anything to fold. Marking a pane seen even when the layout
  // *isn't* narrow is the other half of that: it means later dragging a desktop window down to
  // phone width can't retroactively fold panes the user has been working with, which is the same
  // "this sets a default, it doesn't police the user" line ChartWorkspace draws for its own mobile
  // side-panel default.
  useEffect(() => {
    if (dockedPanesStartFolded === null) return;
    const unseen = [...indicators, ...extraIndicators].filter(
      (ind) => indicatorCatalogEntry(ind).pane === "own" && indicatorDock(ind) !== "bottom" && !seenDockedPaneIdsRef.current.has(ind.id)
    );
    if (unseen.length === 0) return;
    for (const ind of unseen) seenDockedPaneIdsRef.current.add(ind.id);
    if (!dockedPanesStartFolded) return;
    setSidePaneCollapsed((prev) => {
      const next = { ...prev };
      for (const ind of unseen) next[ind.id] = true;
      return next;
    });
  }, [dockedPanesStartFolded, indicators, extraIndicators]);
  // Manual vertical rescale for a sub-pane's own value axis (volume, or an "own"-pane
  // indicator's, keyed the same way as paneHeightFractions above) — dragging that pane's own Y
  // axis strip (see handlePaneYAxisPointerDown) sets a d3.ZoomTransform here, the same
  // scale+translate representation `yTransform` already uses for the price axis, applied via the
  // same `.rescaleY(baseScale)` call. Missing entries mean "not manually adjusted" (d3.zoomIdentity).
  const [paneYTransform, setPaneYTransform] = useState<Record<string, d3.ZoomTransform>>({});
  const paneYAxisDragRef = useRef<{ paneId: string; startPos: number; startTransform: d3.ZoomTransform; size: number } | null>(null);

  function getPaneYTransform(paneId: string): d3.ZoomTransform {
    return paneYTransform[paneId] ?? d3.zoomIdentity;
  }

  // Same drag-to-rescale math as useAxisDragRescale (dragging up zooms in, scales around the
  // strip's own midpoint) — reimplemented rather than reused because that hook calls useRef
  // itself, and the number of sub-panes needing this varies at runtime (one per indicator plus
  // volume), which the rules of hooks don't allow calling a hook a variable number of times for.
  function handlePaneYAxisPointerDown(paneId: string, size: number) {
    return (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      paneYAxisDragRef.current = { paneId, startPos: e.clientY, startTransform: getPaneYTransform(paneId), size };
    };
  }

  function handlePaneYAxisPointerMove(e: React.PointerEvent) {
    const drag = paneYAxisDragRef.current;
    if (!drag) return;
    const delta = e.clientY - drag.startPos;
    const factor = Math.exp(-delta * 0.008);
    const k0 = drag.startTransform.k;
    // No natural ceiling for a sub-pane's own Y axis either — same reasoning as the price axis's
    // own DEFAULT_Y_SCALE_EXTENT in useAxisDragRescale.ts, a generous finite stand-in for
    // "unbounded" rather than a deliberate limit. The floor mirrors the ceiling (0.0001 = 1/10000)
    // rather than 1 — flooring at 1 (the base/identity scale) made dragging to zoom *out* from a
    // fresh, never-adjusted pane a no-op: k0 starts at 1, so any factor < 1 was immediately clamped
    // straight back up to 1 by Math.max, and there was no way to ever get below it from there.
    const k1 = Math.min(10000, Math.max(0.0001, k0 * factor));
    const center = drag.size / 2;
    const t0 = drag.startTransform.y;
    const t1 = center - (center - t0) * (k1 / k0);
    setPaneYTransform((prev) => ({ ...prev, [drag.paneId]: d3.zoomIdentity.scale(k1).translate(0, t1 / k1) }));
  }

  function handlePaneYAxisPointerUp(e: React.PointerEvent) {
    paneYAxisDragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  }

  /** Slides a sub-pane's own value axis by `dy` screen pixels, from the transform it had when the
   *  drag started.
   *
   *  The axis strip next to a pane *rescales* it (see handlePaneYAxisPointerMove); dragging inside
   *  the pane's own body moves it, which is a different gesture and needs its own maths — the same
   *  translate the price body drag already does, in the pane's own transform instead of the
   *  price's. Without this, a vertical drag anywhere in a sub-pane fell through to the price scale,
   *  so the pane never moved and the candles above it did. */
  function panPaneY(paneId: string, startTransform: d3.ZoomTransform, dy: number) {
    setPaneYTransform((prev) => ({
      ...prev,
      [paneId]: d3.zoomIdentity.scale(startTransform.k).translate(0, startTransform.y / startTransform.k + dy / startTransform.k),
    }));
  }

  function resetPaneYAxis(paneId: string) {
    setPaneYTransform((prev) => {
      if (!(paneId in prev)) return prev;
      const next = { ...prev };
      delete next[paneId];
      return next;
    });
  }

  /** `resetPaneYAxis` pour tous les sous-panneaux à la fois : chacun revient sur son échelle
   *  automatique. Appelé quand le graphique suit la plage d'un graphique lié (voir useZoomAndScales),
   *  à chaque image d'un glisser : l'état n'est remplacé que s'il y avait un réglage à défaire. */
  function resetAllPaneYAxes() {
    setPaneYTransform((prev) => (Object.keys(prev).length === 0 ? prev : {}));
  }

  // useCallback (not a plain function like most of this file's own helpers) specifically because
  // it's a dependency of the copy/paste keydown effect below — without a stable identity, that
  // effect would tear down and re-add its own `window` listener on every render of this hook
  // (crosshair hover, zoom/pan… none of which this function's own behavior actually depends on),
  // not just when `onIndicatorsChange` itself changes.
  /** The committed list, always current *within the tick*.
   *
   *  `indicators` is state, so it only changes at the next render — which is fine for a person,
   *  who cannot click twice inside one tick, and wrong for anything that acts in a batch. The
   *  assistant does exactly that: "affiche le volume, une SMA 20 et une EMA 50" runs three tool
   *  calls in one pass, and with each of them reading the same render's `indicators`, the last one
   *  silently threw away the other two. Mirrored here rather than resolved with a `setState`
   *  updater because the caller's own `onIndicatorsChange` has to be told the new list too, and
   *  reaching outside is not something an updater may do. */
  const indicatorsRef = useRef(indicators);
  indicatorsRef.current = indicators;

  const commitIndicators = useCallback(
    (proposed: Indicator[]) => {
      // Jamais deux indicateurs au même id (un modèle ou une étape Ctrl+Z enregistrés avant l'id unique) : chaque
      // suppression, réglage ou masquage cible un id et ne doit toucher que cet indicateur.
      // « Bougies » (candleRecognition) d'un modèle ou d'un ajout ancien : converti en « Détection de bougies ».
      const next = dedupeIndicatorIds(upgradeLegacyIndicators(proposed));
      const { all, timeframe: tf, timeframeScoped: scoped } = scopeRef.current;
      // Nouvel indicateur : il retient l'unité de temps sur laquelle il a été ajouté.
      const known = new Set(all.map((ind) => ind.id));
      const stamped = tf ? next.map((ind) => (known.has(ind.id) || ind.timeframe ? ind : { ...ind, timeframe: tf })) : next;
      // Ceux des autres unités (écartés de `next`, qui ne montre que l'unité affichée) restent enregistrés.
      const ids = new Set(stamped.map((ind) => ind.id));
      const kept = outOfScope(all, tf, scoped).filter((ind) => !ids.has(ind.id));
      const full = kept.length ? [...stamped, ...kept] : stamped;
      indicatorsRef.current = stamped;
      scopeRef.current = { ...scopeRef.current, all: full };
      setIndicators(full);
      onIndicatorsChange?.(full);
    },
    [onIndicatorsChange]
  );

  // Writes both channels. The `sidePaneCollapsed` record is the one every docked pane actually
  // reads (see its own doc — it's the only channel a script-produced pane has at all), but a pane
  // that *is* in the CRUD list also gets the flag written onto the indicator itself, so folding a
  // docked pane still survives being saved into a template exactly as it did before that record
  // existed. Defined here rather than beside its own useState so it can reach `commitIndicators`.
  const toggleSidePaneCollapsed = useCallback(
    (paneId: string, collapsed: boolean) => {
      setSidePaneCollapsed((prev) => ({ ...prev, [paneId]: collapsed }));
      setIndicators((prev) => {
        if (!prev.some((ind) => ind.id === paneId)) return prev;
        const next = prev.map((ind) => (ind.id === paneId ? { ...ind, paneCollapsed: collapsed } : ind));
        onIndicatorsChange?.(next);
        return next;
      });
    },
    [onIndicatorsChange]
  );

  // Replaces every piece of state a saved template snapshot covers, wholesale rather than
  // merging — loading a template means the pane layout ends up looking *exactly* like it did
  // when saved, including dropping any manual pane-height resize the current (not the template's
  // own) layout happened to have. Used by useChartTemplates' own loadTemplate; not exposed as a
  // prop since nothing about "which template is active" is meant to be controlled by the caller,
  // same as `draggingPaneId`/`volumePaneState` above.
  function loadIndicatorLayout(snapshot: {
    indicators: Indicator[];
    volumePaneOrder: number;
    volumePaneState: "expanded" | "collapsed" | "hidden";
    paneHeightFractions: Record<string, number>;
    paneOrder?: string[];
    volumeOverlay?: boolean;
  }) {
    commitIndicators(snapshot.indicators);
    if (snapshot.volumeOverlay !== undefined) setVolumeOverlay(snapshot.volumeOverlay);
    if (snapshot.paneOrder) setPaneOrder(snapshot.paneOrder);
    setVolumePaneOrder(snapshot.volumePaneOrder);
    setVolumePaneState(snapshot.volumePaneState);
    setPaneHeightFractions(snapshot.paneHeightFractions);
    // A template snapshot carries no fullscreen state of its own — clearing it here (rather than
    // leaving the stale-pane effect above to catch it a tick later) avoids a one-frame flash of
    // the old fullscreened pane rendered against the *new* layout's indicators.
    setFullscreenPaneId(null);
  }

  /** Un nouvel indicateur habillé des derniers réglages retenus pour son type (voir `useLastIndicatorSettings`) ;
   *  `explicit` (une période demandée à l'assistant…) passe devant. */
  function withLastSettings(ind: Indicator, explicit?: Partial<Indicator>): Indicator {
    const saved = lastIndicatorSettings.settingsFor(indicatorSettingsKey(ind));
    if (!saved && !explicit) return ind;
    return { ...ind, ...(saved as Partial<Indicator> | null), ...explicit, id: ind.id, kind: ind.kind };
  }

  function addIndicator(entry: IndicatorCatalogEntry, explicit?: Partial<Indicator>) {
    const added = withLastSettings({
        id: newIndicatorId(entry.kind, entry.hasPeriod ? entry.defaultPeriod : undefined, scopeRef.current.all.map((ind) => ind.id)),
        kind: entry.kind,
        period: entry.defaultPeriod,
        stdDev: entry.hasStdDev ? 2 : undefined,
        ...(entry.kind === "macd" ? { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 } : {}),
        // « Vol. jour ATR » : l'ATR en orange, comme le script Pine d'origine (légende comprise).
        ...(entry.kind === "expectedVolatility" ? { color: EXPECTED_VOLATILITY_DEFAULTS.atrColor } : {}),
        // « Range précoce » : la couleur de l'indicateur est celle des zones confirmées.
        ...(entry.kind === "rangeDetection" ? { color: RANGE_DETECTION_DEFAULTS.confirmedColor } : {}),
      }, explicit);
    // « Calculateur tendance MTF » : un tableau de 14 rangées, il lui faut un panneau haut dès l'ajout.
    if (entry.kind === "trendCalculator") setPaneHeightFractions((prev) => (prev[added.id] ? prev : { ...prev, [added.id]: 0.55 }));
    // « Inertie multi-UT » : cinq courbes, un score et une étiquette, il lui faut un peu plus de hauteur qu'un RSI.
    if (entry.kind === "mtfInertia") setPaneHeightFractions((prev) => (prev[added.id] ? prev : { ...prev, [added.id]: 0.32 }));
    commitIndicators([...indicatorsRef.current, added]);
  }

  // A caller-supplied CustomIndicatorDef (see CandlestickChartProps.customIndicators) instead of
  // one of the built-in catalog's own entries — carries a full copy of `def` on `customData`
  // rather than just its id (see that field's own doc), with "custom" as `kind` purely to satisfy
  // the type (never actually read for these — computeIndicatorValues/indicatorCatalogEntry both
  // check `customData` first).
  function addCustomIndicator(def: CustomIndicatorDef) {
    commitIndicators([
      ...indicatorsRef.current,
      withLastSettings({
        id: newIndicatorId("custom", undefined, scopeRef.current.all.map((ind) => ind.id)),
        kind: "custom",
        period: 0,
        customData: def,
        // Zones : la couleur de la définition devient celle de l'indicateur (légende et bandes d'accord, réglable).
        ...((def.draw === "zones" || def.draw === "boxes") && def.color ? { color: def.color } : {}),
      }),
    ]);
  }

  // A lower-level primitive addIndicator/addCustomIndicator above don't need themselves (both
  // already know their own full shape up front) — for a kind like "correlation" that only knows
  // what it's adding *after* an async step elsewhere (see useCorrelationSetup), this is the one
  // piece of "give it a fresh id and commit it" logic worth sharing rather than duplicating.
  // Les derniers réglages du type s'appliquent ici aussi (moyenne posée sur un panneau, corrélation, assistant) ;
  // `explicit` passe devant.
  function appendIndicator(partial: Omit<Indicator, "id">, explicit?: Partial<Indicator>) {
    const ind = withLastSettings({ id: newIndicatorId(partial.kind, partial.period, scopeRef.current.all.map((i) => i.id)), ...partial }, explicit);
    commitIndicators([...indicatorsRef.current, ind]);
  }

  function openIndicatorSettings(id: string) {
    // Script-produced indicators are not in the CRUD list — looking only there is why the gear on a
    // docked pane's own header used to do nothing at all. `extraIndicators` (not the raw prop) so
    // the modal opens on the values actually on screen, overrides and all.
    const indicator = indicators.find((i) => i.id === id) ?? extraIndicators.find((i) => i.id === id);
    if (!indicator) return;
    setEditingIndicatorId(id);
    appliedDraftRef.current = indicator;
    setIndicatorDraft(indicator);
  }

  // Paramètres appliqués au fil de l'eau : chaque changement de la fenêtre est enregistré aussitôt (plus de bouton
  // « Enregistrer »). La version ouverte telle quelle n'est pas réécrite.
  const appliedDraftRef = useRef<Indicator | null>(null);
  useEffect(() => {
    if (!editingIndicatorId || !indicatorDraft || indicatorDraft === appliedDraftRef.current) return;
    appliedDraftRef.current = indicatorDraft;
    applyIndicatorDraft(editingIndicatorId, indicatorDraft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indicatorDraft, editingIndicatorId]);

  function closeIndicatorSettings() {
    setEditingIndicatorId(null);
    setIndicatorDraft(null);
  }

  function saveIndicatorSettings() {
    if (!editingIndicatorId || !indicatorDraft) return;
    applyIndicatorDraft(editingIndicatorId, indicatorDraft);
    closeIndicatorSettings();
  }

  function applyIndicatorDraft(editingIndicatorId: string, indicatorDraft: Indicator) {
    // Réglé à la main dans ses paramètres : ces réglages deviennent ceux des prochains indicateurs du même type.
    lastIndicatorSettings.remember(indicatorDraft);
    if (indicators.some((i) => i.id === editingIndicatorId)) {
      commitIndicators(indicators.map((i) => (i.id === editingIndicatorId ? indicatorDraft : i)));
    } else {
      // Script-produced: park the edit beside the indicator rather than on it (see
      // `scriptIndicatorOverrides`' own doc). Everything the script itself owns is stripped, so the
      // override survives the script changing its own output.
      const presentation: Partial<Indicator> = { ...indicatorDraft };
      delete presentation.id;
      delete presentation.kind;
      delete presentation.customData;
      setScriptIndicatorOverrides((prev) => ({ ...prev, [editingIndicatorId]: presentation }));
    }
  }

  /** Réécrit les règles de style conditionnel d'un indicateur qui n'est pas forcément celui dont la fenêtre est ouverte
   *  (« Règles liées » : la règle de la SMA(50) modifiée depuis les paramètres de la SMA(20)). Enregistrée avec lui,
   *  comme toute modification de ses paramètres ; un indicateur de script garde la sienne à côté (voir
   *  `scriptIndicatorOverrides`). */
  function updateIndicatorStyleRules(id: string, styleRules: NonNullable<Indicator["styleRules"]>) {
    const target = indicators.find((i) => i.id === id) ?? extraIndicators.find((i) => i.id === id);
    if (target) lastIndicatorSettings.remember({ ...target, styleRules, fills: undefined });
    if (indicators.some((i) => i.id === id)) {
      commitIndicators(indicators.map((i) => (i.id === id ? { ...i, styleRules, fills: undefined } : i)));
    } else if (extraIndicators.some((i) => i.id === id)) {
      setScriptIndicatorOverrides((prev) => ({ ...prev, [id]: { ...prev[id], styleRules, fills: undefined } }));
    }
  }

  function deleteEditingIndicator() {
    if (!editingIndicatorId) return;
    // Through removeIndicator rather than filtering `indicators` here: that one already knows a
    // script-produced indicator isn't in the CRUD list and dismisses it instead (see its own doc).
    // It also clears `fullscreenPaneId` synchronously — same "don't wait for the guard effect a
    // render later" reasoning as loadIndicatorLayout's own doc: deleting the very pane that's
    // currently fullscreened is reachable from its own header, and a render's delay would briefly
    // force every other pane to zero height first.
    removeIndicator(editingIndicatorId);
    closeIndicatorSettings();
  }

  function toggleIndicatorHidden(id: string) {
    if (indicators.some((i) => i.id === id)) {
      commitIndicators(indicators.map((i) => (i.id === id ? { ...i, hidden: !i.hidden } : i)));
      return;
    }
    // Script-produced: `hidden` is a presentation field like any other the settings modal writes,
    // so it goes in the same override channel and survives the next run (see
    // `scriptIndicatorOverrides`' own doc).
    const current = extraIndicators.find((i) => i.id === id);
    if (!current) return;
    // Préférences retenues par l'application (compte) : l'état masqué y est noté par la clé stable de la sortie, recréée
    // avec un autre id à chaque chargement ; sinon il reste dans les réglages gardés à côté, le temps de la session.
    if (legendPrefsMode) {
      updateLegendPrefs("indicatorHidden", indicatorLegendKey(current, [...allIndicators, ...rawExtraIndicators]), !current.hidden);
      return;
    }
    setScriptIndicatorOverrides((prev) => ({ ...prev, [id]: { ...prev[id], hidden: !current.hidden } }));
  }

  /** Change quelques champs de présentation d'un indicateur (légende masquée, filigrane…) : dans la liste enregistrée
   *  pour un indicateur ajouté, dans les réglages gardés à côté pour la sortie d'un script (voir
   *  `scriptIndicatorOverrides`). */
  function patchIndicator(id: string, patch: Partial<Indicator>) {
    if (indicators.some((i) => i.id === id)) {
      commitIndicators(indicators.map((i) => (i.id === id ? { ...i, ...patch } : i)));
      return;
    }
    if (!extraIndicators.some((i) => i.id === id)) return;
    setScriptIndicatorOverrides((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  /** Removes several indicators at once. Not a loop over `removeIndicator` at the call site: the
   *  CRUD branch below commits a list derived from `indicators`, which doesn't change until the
   *  next render, so a second call in the same tick would compute its filter from the stale list
   *  and put the first one back. One call, one commit. */
  function removeIndicators(ids: string[]) {
    if (ids.length === 0) return;
    // Les indicateurs posés sur un panneau retiré partent avec lui (ils n'ont plus de série sur quoi se calculer).
    const idSet = new Set([...ids, ...indicators.filter((i) => i.sourceId !== undefined && ids.includes(i.sourceId)).map((i) => i.id)]);
    // A script-produced indicator isn't in the CRUD list at all, so filtering that list would be a
    // no-op (which is exactly what the trash button used to be for those). Record it as dismissed
    // instead — see `dismissedScriptIndicators`' own doc: the pane goes, the script stays.
    if (indicators.some((i) => idSet.has(i.id))) commitIndicators(indicators.filter((i) => !idSet.has(i.id)));
    const scriptIds = ids.filter((id) => !indicators.some((i) => i.id === id));
    if (scriptIds.length > 0) {
      setDismissedScriptIndicators((prev) => {
        const next = { ...prev };
        for (const id of scriptIds) next[id] = true;
        return next;
      });
    }
    if (fullscreenPaneId !== null && idSet.has(fullscreenPaneId)) setFullscreenPaneId(null);
    onIndicatorsRemoved?.([...idSet]);
  }

  function removeIndicator(id: string) {
    removeIndicators(beforeRemoveIndicator ? beforeRemoveIndicator(id) : [id]);
  }

  // Ctrl/Cmd+C over a hovered legend item copies that indicator (copiedIndicatorRef); Ctrl/Cmd+V
  // pastes a duplicate of whatever was last copied (new id, everything else — kind/period/
  // color/etc. — unchanged) appended to the list. Mirrors the browser's own shortcuts rather than
  // inventing new ones, so it's skipped while a text input has focus for the same reason the
  // drawing-delete effect (see useDrawingState) is.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key !== "c" && key !== "v") return;
      const active = document.activeElement;
      const isEditableFocused = active instanceof HTMLElement && (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.isContentEditable);
      if (isEditableFocused) return;
      if (key === "c") {
        if (!hoveredIndicatorId) return;
        const indicator = indicators.find((i) => i.id === hoveredIndicatorId);
        if (indicator) copiedIndicatorRef.current = indicator;
        return;
      }
      if (!copiedIndicatorRef.current) return;
      e.preventDefault();
      const copied = copiedIndicatorRef.current;
      const next = [...indicators, { ...copied, id: newIndicatorId(copied.kind, copied.period, scopeRef.current.all.map((ind) => ind.id)) }];
      commitIndicators(next);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hoveredIndicatorId, indicators, commitIndicators, copiedIndicatorRef, indicatorIdRef]);

  // Le panneau Volume n'existe que hors overlay ; en overlay, le volume est dessiné sur les prix (`volumeOnPrice`).
  const volumeOnPrice = showVolume && volumePaneState !== "hidden" && volumeOverlay;
  const volumeVisible = showVolume && volumePaneState !== "hidden" && !volumeOverlay;
  const volumeCollapsed = volumeVisible && volumePaneState === "collapsed";

  // Which sub-pane (volume, or an "own"-pane indicator's own id) currently owns the *entire*
  // plot — price included, not just the other sub-panes — via its own header's maximize button
  // (see togglePaneFullscreen below). null the rest of the time, the ordinary shared-layout
  // behavior every height/top computation below already had before this existed.
  const [fullscreenPaneId, setFullscreenPaneId] = useState<string | null>(null);

  // Guards every way `fullscreenPaneId` could otherwise end up pointing at a pane that no
  // longer exists — the indicator itself got removed (one at a time, "tout supprimer", or a
  // freshly-loaded template wholesale-replacing `indicators`), or volume got hidden — rather
  // than scattering the same check across every one of those call sites individually. Left
  // stale, the chart would be stuck with price/volume/every other indicator forced to zero
  // height (see the height computations below) and no visible header left to un-stick it from,
  // since the one button that could exit fullscreen no longer renders either.
  useEffect(() => {
    if (fullscreenPaneId === null || fullscreenPaneId === "price") return;
    if (fullscreenPaneId === "volume") {
      if (!volumeVisible) setFullscreenPaneId(null);
      return;
    }
    if (!indicators.some((ind) => ind.id === fullscreenPaneId) && !extraIndicators.some((ind) => ind.id === fullscreenPaneId)) {
      setFullscreenPaneId(null);
    }
  }, [fullscreenPaneId, indicators, extraIndicators, volumeVisible]);

  // The button that calls this only ever renders on an already-expanded pane's header (collapsed,
  // a pane shows just its own re-expand chevron — see PaneHeaders), so there's no "entering
  // fullscreen on a collapsed pane" case to handle here.
  // « price » : le panneau des prix seul, sans les panneaux du bas (déplié s'il était replié).
  function togglePaneFullscreen(paneId: string) {
    if (paneId === "price" && priceCollapsedState) setPriceCollapsed(false);
    setFullscreenPaneId((current) => (current === paneId ? null : paneId));
  }

  // Dernier appui sur une séparation (heure, hauteur) : de quoi reconnaître un double-clic (voir startPaneResize).
  const lastResizeDownRef = useRef<{ t: number; y: number } | null>(null);

  function paneHeightFraction(key: string): number {
    return paneHeightFractions[key] ?? defaultFraction;
  }

  // Drag-to-resize a sub-pane via its own top divider: grow/shrink that one pane's height
  // fraction directly, same window-pointermove-listener pattern the plot's own 2D-pan-Y drag
  // uses rather than a second setPointerCapture on top of whatever's already attached to this
  // element.
  function startPaneResize(paneKey: string, e: React.PointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (plotBoundedHeight <= 0) return;
    const H = plotBoundedHeight;
    // Double-clic (ou double-tap) sur une séparation : l'espace sous les prix est réparti à parts égales entre les
    // panneaux du bas dépliés ; le graphique des prix garde sa hauteur. Repéré par deux appuis rapprochés au même
    // endroit, le premier ayant été un simple clic (sans déplacement, la hauteur n'a pas changé).
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    const prevDown = lastResizeDownRef.current;
    lastResizeDownRef.current = { t: now, y: e.clientY };
    if (
      prevDown &&
      now - prevDown.t < PANE_RESIZE_DOUBLE_CLICK_MS &&
      Math.abs(e.clientY - prevDown.y) < PANE_RESIZE_DOUBLE_CLICK_PX &&
      allPanesOrder.includes(paneKey)
    ) {
      lastResizeDownRef.current = null;
      const collapsed = (key: string) =>
        key === "volume" ? volumeCollapsed : Boolean([...indicators, ...extraIndicators].find((ind) => ind.id === key)?.paneCollapsed);
      const shown: Record<string, number> = {};
      for (const key of allPanesOrder) if (!collapsed(key)) shown[key] = paneHeightFraction(key) * subPanesSqueeze;
      setPaneHeightFractions((prev) => ({ ...prev, ...equalPaneHeightFractions(shown, MIN_PANE_HEIGHT_FRACTION) }));
      return;
    }
    // La poignée est la séparation entre ce panneau et celui juste au-dessus : seuls ces deux-là changent de taille.
    // Avant, seule la hauteur du panneau tiré changeait, et le facteur commun qui rétrécit les panneaux du bas quand
    // ils dépassent leur part du graphique faisait grandir ou rétrécir les autres (le MACD sous le RSI) en même temps.
    const collapsedOf = (key: string) =>
      key === "volume" ? volumeCollapsed : Boolean([...indicators, ...extraIndicators].find((ind) => ind.id === key)?.paneCollapsed);
    const order = allPanesOrder;
    const idx = order.indexOf(paneKey);
    let above: string | null = null;
    for (let i = idx - 1; i >= 0; i--) {
      if (!collapsedOf(order[i]!)) {
        above = order[i]!;
        break;
      }
    }
    // Les hauteurs affichées deviennent les hauteurs enregistrées (le facteur commun vaut alors 1) : rien ne saute.
    const eff: Record<string, number> = {};
    let fixedPx = 0;
    for (const key of order) {
      if (collapsedOf(key)) fixedPx += SUB_PANE_COLLAPSED_HEIGHT;
      else eff[key] = paneHeightFraction(key) * subPanesSqueeze;
    }
    setPaneHeightFractions((prev) => ({ ...prev, ...eff }));
    const startB = eff[paneKey] ?? paneHeightFraction(paneKey);
    const startA = above ? (eff[above] ?? paneHeightFraction(above)) : 0;
    const othersTotal = Object.entries(eff).reduce((sum, [k, v]) => (k === paneKey || k === above ? sum : sum + v), 0);
    const room = Math.max(MIN_PANE_HEIGHT_FRACTION, MAX_SUB_PANES_TOTAL_FRACTION - fixedPx / H - othersTotal);
    const startClientY = e.clientY;
    // Pendant le glisser, rien ne bouge : une ligne guide montre où sera la séparation, et la nouvelle hauteur
    // n'est appliquée qu'au relâchement (Échap annule).
    const handle = e.currentTarget as HTMLElement | null;
    const guide = createPaneResizeGuide(handle, startClientY);
    const nextHeight = (clientY: number) => {
      const delta = (clientY - startClientY) / H;
      if (above) {
        const total = startA + startB;
        return Math.min(total - MIN_PANE_HEIGHT_FRACTION, Math.max(MIN_PANE_HEIGHT_FRACTION, startB - delta));
      }
      // Juste sous les prix : le panneau grandit en prenant sur les prix, sans toucher aux autres.
      return Math.min(room, Math.max(MIN_PANE_HEIGHT_FRACTION, startB - delta));
    };
    let lastClientY = startClientY;
    const onMove = (ev: PointerEvent) => {
      lastClientY = ev.clientY;
      // Un vrai glisser n'est pas le premier appui d'un double-clic.
      if (Math.abs(ev.clientY - startClientY) >= PANE_RESIZE_DOUBLE_CLICK_PX) lastResizeDownRef.current = null;
      guide?.move((startB - nextHeight(ev.clientY)) * H);
    };
    const cleanup = () => {
      guide?.remove();
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onCancel, true);
      window.removeEventListener("keydown", onKey, true);
    };
    const onUp = (ev: PointerEvent) => {
      cleanup();
      const b = nextHeight(Number.isFinite(ev.clientY) ? ev.clientY : lastClientY);
      if (above) setPaneHeightFractions((prev) => ({ ...prev, [paneKey]: b, [above!]: startA + startB - b }));
      else setPaneHeightFractions((prev) => ({ ...prev, [paneKey]: b }));
    };
    const onCancel = () => cleanup();
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.preventDefault();
      ev.stopPropagation();
      cleanup();
    };
    // En phase de capture : une zone qui défile au glisser (le tableau « Tendance MTF », useDragPan) arrête la
    // propagation des mouvements du pointeur qui la survolent. Écoutés en remontée, ils n'arrivaient plus ici dès que
    // la ligne guide passait sur le tableau : impossible de réduire ce panneau en tirant sa séparation vers le bas.
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onCancel, true);
    window.addEventListener("keydown", onKey, true);
  }

  // Reorders the "own"-pane indicators (RSI/CHOP/MACD) among themselves, leaving every
  // price-overlay indicator (SMA/EMA/…) exactly where it already sat in `indicators` — dragging a
  // pane never needs a separate order field of its own since ownPaneIndicators' displayed order
  // already *is* just indicators.filter(pane === "own"), so reordering the panes means splicing
  // that subsequence back into the full array in its new order. Volume isn't part of `indicators`
  // at all (see `volumePaneOrder`/`reorderPanes` below for how it still participates in the same
  // drag). Defensive against `newOwnOrder` being built from a snapshot that's gone slightly stale
  // by the time this runs (pointermove can fire faster than React re-renders during a fast drag,
  // so a queued call can still be working off the *previous* render's ownPaneIndicators) —
  // rather than a bare `.find()!` that would throw and corrupt `indicators` with an `undefined`
  // entry the moment an id doesn't resolve, unmatched ids are just dropped and any own-pane
  // indicator this pass doesn't have a replacement for keeps its current spot.
  function reorderOwnPaneIndicators(newOwnOrder: string[]) {
    const byId = new Map(indicators.map((ind) => [ind.id, ind]));
    const reordered = newOwnOrder.map((id) => byId.get(id)).filter((ind): ind is Indicator => ind !== undefined);
    // Seuls les emplacements des panneaux réordonnés changent de main : un indicateur « own » absent de l'ordre (affiché
    // sur les prix, ou dans un panneau latéral) garde le sien — sinon il était remplacé par un doublon d'un autre.
    const moving = new Set(reordered.map((ind) => ind.id));
    let cursor = 0;
    const next = indicators.map((ind) => (indicatorCatalogEntry(ind).pane === "own" && moving.has(ind.id) ? (reordered[cursor++] ?? ind) : ind));
    commitIndicators(next);
  }
  // The pane-drag-reorder effect (see usePaneDragReorder) works over one unified order ("volume"
  // plus every own-pane indicator's id, interleaved) since either kind of pane can now be dragged
  // anywhere among the rest — this splits that unified order back into the two separate
  // mechanisms actually driving it: `volumePaneOrder` (a plain index) for volume,
  // `reorderOwnPaneIndicators` (above) for the indicators' own relative order.
  // `newOrder.indexOf("volume")` already equals "how many indicators precede it", exactly
  // `volumePaneOrder`'s own definition, since nothing else but volume and indicator ids ever
  // appears in this array.
  function reorderPanes(newOrder: string[]) {
    // `volumePaneOrder` compte les panneaux hors scripts placés avant le volume (voir le calcul de l'ordre plus bas).
    const scriptIds = new Set(extraIndicators.map((ind) => ind.id));
    const volumeIndex = newOrder.filter((id) => !scriptIds.has(id)).indexOf("volume");
    if (volumeIndex !== -1) setVolumePaneOrder(volumeIndex);
    setPaneOrder(newOrder);
    const crudOrder = newOrder.filter((id) => id !== "volume" && !scriptIds.has(id));
    const current = indicators.filter((ind) => indicatorCatalogEntry(ind).pane === "own" && indicatorDock(ind) === "bottom").map((ind) => ind.id);
    // Seul un panneau de script a bougé : la liste des indicateurs ne change pas (pas d'étape Ctrl+Z vide).
    if (crudOrder.join("|") !== current.join("|")) reorderOwnPaneIndicators(crudOrder);
  }
  // A plain (non-memoized) function closing over `indicators`, so the pane-reorder effect
  // shouldn't resubscribe its window listeners on literally every render just because this
  // particular closure is a new reference each time — reads it through a ref kept in sync during
  // render instead of depending on the function value itself.
  const reorderPanesRef = useRef(reorderPanes);
  reorderPanesRef.current = reorderPanes;

  // No breathing room between the price section and the volume section below it: the divider
  // line itself is the only separation, flush against both (same "the border delimits the
  // content" rule applied to the tools rail and the header above). Collapsed reduces the pane to
  // its own fixed-height header strip instead of the usual proportional split. Fullscreened onto
  // some *other* pane, volume drops to zero regardless of its own collapsed/expanded state —
  // fullscreened onto itself, it claims the entire plot instead.
  // Shared shrink factor of the expanded bottom panes (volume included): 1 while they fit within
  // MAX_SUB_PANES_TOTAL_FRACTION of the plot, less once they don't, so price keeps at least the
  // rest. Collapsed panes keep their fixed header strip; a fullscreened pane is never shrunk.
  // Panneau des prix replié : seulement s'il reste un panneau du bas déplié pour prendre sa place (sinon replier ne
  // laisserait que du vide), et jamais en plein écran.
  const { subPanesSqueeze, priceCollapsed } = useMemo(() => {
    if (fullscreenPaneId !== null || plotBoundedHeight <= 0) return { subPanesSqueeze: 1, priceCollapsed: false };
    let expanded = 0;
    let fixed = 0;
    for (const ind of [...indicators, ...extraIndicators]) {
      if (indicatorCatalogEntry(ind).pane !== "own" || indicatorDock(ind) !== "bottom" || isPriceOverlay(ind)) continue;
      if (ind.paneCollapsed) fixed += SUB_PANE_COLLAPSED_HEIGHT;
      else expanded += plotBoundedHeight * (paneHeightFractions[ind.id] ?? defaultFraction);
    }
    if (volumeVisible) {
      if (volumeCollapsed) fixed += SUB_PANE_COLLAPSED_HEIGHT;
      else expanded += plotBoundedHeight * (paneHeightFractions.volume ?? defaultFraction);
    }
    // Prix repliés : les panneaux du bas dépliés s'étirent pour occuper toute la place sous sa ligne de titre.
    if (priceCollapsedState && expanded > 0) return { subPanesSqueeze: Math.max(0, plotBoundedHeight - PRICE_PANE_COLLAPSED_HEIGHT - fixed) / expanded, priceCollapsed: true };
    const room = plotBoundedHeight * MAX_SUB_PANES_TOTAL_FRACTION - fixed;
    return { subPanesSqueeze: expanded > room && expanded > 0 ? Math.max(0, room) / expanded : 1, priceCollapsed: false };
  }, [indicators, extraIndicators, paneHeightFractions, defaultFraction, plotBoundedHeight, volumeVisible, volumeCollapsed, fullscreenPaneId, priceCollapsedState]);

  const volumeHeight = !volumeVisible
    ? 0
    : fullscreenPaneId !== null
      ? fullscreenPaneId === "volume"
        ? plotBoundedHeight
        : 0
      : volumeCollapsed
        ? SUB_PANE_COLLAPSED_HEIGHT
        : Math.round(plotBoundedHeight * paneHeightFraction("volume") * subPanesSqueeze);

  // "own"-pane indicators (RSI/CHOP/MACD) stack below price, in the order they were added,
  // interleaved with volume wherever `volumePaneOrder` currently places it — each sized/collapsed
  // the same way, just keyed by the indicator's own id instead of the fixed "volume" key.
  // `indicatorPaneTops` already reserves room for volume's own height wherever it falls (so every
  // other call site just adds `priceHeight`, never `priceHeight + volumeHeight` — that extra term
  // is now folded in here, at the one place that actually knows where volume sits), `volumeTop`
  // is the mirror image for volume's own top, and `allPanesOrder` is every pane's id (volume
  // included) in on-screen order top to bottom, the shape the drag-reorder effect needs.
  // Memoized (not just plain derived consts) so the canvas draw effect can depend on these
  // directly instead of their own wider, less-stable sources (indicators, paneHeightFractions) —
  // without this they'd be a fresh array/reference every render, which would make an "only these
  // deps" dependency array pointless (always "changed").
  // `bottomPanesSequence` : tous les panneaux du bas dans l'ordre affiché, même quand l'un d'eux est en plein écran
  // (`allPanesOrder` n'a alors que lui) — pour l'arborescence des objets (ObjectTreeModal).
  const { ownPaneIndicators, indicatorPaneHeights, indicatorPaneTops, volumeTop, allPanesOrder, bottomPanesSequence } = useMemo(() => {
    // Un indicateur affiché sur le graphique des prix (`priceOverlay`) n'a plus de panneau.
    const isBottomPane = (ind: Indicator) => indicatorCatalogEntry(ind).pane === "own" && indicatorDock(ind) === "bottom" && !isPriceOverlay(ind);
    const crudPanes = indicators.filter(isBottomPane);
    const scriptPanes = extraIndicators.filter(isBottomPane);
    const byId = new Map([...crudPanes, ...scriptPanes].map((ind) => [ind.id, ind]));
    const sequence = orderBottomPanes(
      crudPanes.map((ind) => ind.id),
      scriptPanes.map((ind) => ind.id),
      volumeVisible ? volumePaneOrder : -1,
      paneOrder
    );
    const owned = sequence.filter((id) => id !== "volume").map((id) => byId.get(id) as Indicator);
    // A fullscreened *indicator* pane (volume's own case is handled entirely by volumeHeight
    // above — it never needs to touch this array) is filtered down to just itself rather than
    // merely zeroed in place: every one of PaneHeaders/drawVolumeAndPanes/useIndicatorPaneScales
    // renders exactly one row per entry in `ownPaneIndicators`, so anything else left in here
    // would still get its own header/scale rendered at zero height instead of disappearing
    // outright, which is what "this pane owns the whole plot now" actually means.
    if (fullscreenPaneId !== null && fullscreenPaneId !== "volume") {
      const target = owned.filter((ind) => ind.id === fullscreenPaneId);
      return {
        ownPaneIndicators: target,
        indicatorPaneHeights: target.map(() => plotBoundedHeight),
        indicatorPaneTops: target.map(() => 0),
        volumeTop: 0,
        allPanesOrder: target.map((ind) => ind.id),
        bottomPanesSequence: sequence,
      };
    }
    if (fullscreenPaneId === "volume") {
      return { ownPaneIndicators: [], indicatorPaneHeights: [], indicatorPaneTops: [], volumeTop: 0, allPanesOrder: ["volume"], bottomPanesSequence: sequence };
    }
    const heights = owned.map((ind) =>
      ind.paneCollapsed ? SUB_PANE_COLLAPSED_HEIGHT : Math.round(plotBoundedHeight * (paneHeightFractions[ind.id] ?? defaultFraction) * subPanesSqueeze)
    );
    let cursor = 0; // relative to right after price
    let vTop = 0;
    const tops: number[] = [];
    let i = 0;
    for (const id of sequence) {
      if (id === "volume") {
        vTop = cursor;
        cursor += volumeHeight;
        continue;
      }
      tops.push(cursor);
      cursor += heights[i++];
    }
    const order = sequence;
    return { ownPaneIndicators: owned, indicatorPaneHeights: heights, indicatorPaneTops: tops, volumeTop: vTop, allPanesOrder: order, bottomPanesSequence: sequence };
  }, [indicators, extraIndicators, paneHeightFractions, defaultFraction, plotBoundedHeight, volumeVisible, volumeHeight, volumePaneOrder, paneOrder, fullscreenPaneId, subPanesSqueeze]);
  const indicatorPanesTotalHeight = indicatorPaneHeights.reduce((sum, h) => sum + h, 0);
  // Légendes repliées vues par le graphique, par zone (« price », « volume », id d'un indicateur) : celles des
  // préférences du compte (clés stables) quand l'hôte les tient, sinon celles de la disposition. Sans choix de
  // l'utilisateur, la liste des indicateurs posés sur un panneau (volume ou panneau d'indicateur) se replie d'elle-même
  // dès qu'il y en a plus d'un : l'en-tête montre alors leur nombre au lieu d'une longue ligne.
  const legendCollapsedView = useMemo(() => {
    const all = [...allIndicators, ...rawExtraIndicators];
    const explicit: Record<string, boolean> = {};
    if (!legendPrefsMode) Object.assign(explicit, legendCollapsed);
    else
      for (const zone of ["price", "volume", ...all.map((i) => i.id)]) {
        const key = legendZoneKey(zone, all);
        const value = key ? legendPrefs.collapsed?.[key] : undefined;
        if (value !== undefined) explicit[zone] = value;
      }
    const attachedCount = new Map<string, number>();
    for (const ind of all) if (ind.sourceId) attachedCount.set(ind.sourceId, (attachedCount.get(ind.sourceId) ?? 0) + 1);
    const view: Record<string, boolean> = {};
    for (const [zone, count] of attachedCount) if (zone !== "price" && count > 1) view[zone] = true;
    for (const [zone, value] of Object.entries(explicit)) {
      if (value) view[zone] = true;
      else delete view[zone];
    }
    return view;
  }, [legendPrefsMode, legendCollapsed, legendPrefs.collapsed, allIndicators, rawExtraIndicators]);
  function toggleLegendCollapsed(paneId: string) {
    const collapse = !legendCollapsedView[paneId];
    if (!legendPrefsMode) return setLegendCollapsedLocal(paneId, collapse);
    const key = legendZoneKey(paneId, [...allIndicators, ...rawExtraIndicators]);
    if (key) updateLegendPrefs("collapsed", key, collapse);
  }
  /** Légende masquée ou non (« volume », ou l'id d'un indicateur), retenue dans les préférences du compte. */
  function setLegendHiddenPref(id: string, hidden: boolean) {
    const key = legendZoneKey(id, [...allIndicators, ...rawExtraIndicators]);
    if (key) updateLegendPrefs("hidden", key, hidden);
  }
  // Séries de panneau affichées sur le graphique des prix (`Indicator.priceOverlay`), dans l'ordre de la liste.
  const priceOverlayIndicators = useMemo(
    () => [...indicators, ...extraIndicators].filter((ind) => isPriceOverlay(ind) && indicatorCatalogEntry(ind).pane === "own" && indicatorDock(ind) === "bottom"),
    [indicators, extraIndicators]
  );

  const priceHeight = priceCollapsed ? PRICE_PANE_COLLAPSED_HEIGHT : Math.max(0, plotBoundedHeight - volumeHeight - indicatorPanesTotalHeight);

  // A `plot.pane(name, { dock: "left"|"right" })` script pane's own column — stacked vertically
  // over the *whole* plot height (price+volume+bottom panes together), not just the price
  // section, since it's a sibling region beside the entire chart, not just beside price (see
  // ChartSidePaneColumn's own doc). Empty (and therefore invisible — CandlestickChart only
  // mounts the column at all once it has something to show) the moment some *other* pane is
  // fullscreened: "this pane claims the entire plot" should mean entire, not "entire minus the
  // side columns" — there's no fullscreen button on a docked pane's own header to reach the
  // opposite case (a docked pane claiming the whole plot itself), so that direction never arises.
  const { leftPaneIndicators, leftPaneHeights, leftPaneTops, leftPaneStackOrder } = useMemo(() => {
    if (fullscreenPaneId !== null)
      return {
        leftPaneIndicators: [] as Indicator[],
        leftPaneHeights: [] as number[],
        leftPaneTops: [] as number[],
        leftPaneStackOrder: [] as number[],
      };
    const owned = [...indicators, ...extraIndicators]
      .filter((ind) => indicatorCatalogEntry(ind).pane === "own" && indicatorDock(ind) === "left")
      .map((ind) => withSideCollapsed(ind, sidePaneCollapsed));
    const { ordered, heights, tops, stackOrder } = stackSidePanes(owned, paneHeightFractions, plotBoundedHeight);
    return { leftPaneIndicators: ordered, leftPaneHeights: heights, leftPaneTops: tops, leftPaneStackOrder: stackOrder };
  }, [indicators, extraIndicators, paneHeightFractions, plotBoundedHeight, fullscreenPaneId, sidePaneCollapsed]);
  const { rightPaneIndicators, rightPaneHeights, rightPaneTops, rightPaneStackOrder } = useMemo(() => {
    if (fullscreenPaneId !== null)
      return {
        rightPaneIndicators: [] as Indicator[],
        rightPaneHeights: [] as number[],
        rightPaneTops: [] as number[],
        rightPaneStackOrder: [] as number[],
      };
    const owned = [...indicators, ...extraIndicators]
      .filter((ind) => indicatorCatalogEntry(ind).pane === "own" && indicatorDock(ind) === "right")
      .map((ind) => withSideCollapsed(ind, sidePaneCollapsed));
    const { ordered, heights, tops, stackOrder } = stackSidePanes(owned, paneHeightFractions, plotBoundedHeight);
    return { rightPaneIndicators: ordered, rightPaneHeights: heights, rightPaneTops: tops, rightPaneStackOrder: stackOrder };
  }, [indicators, extraIndicators, paneHeightFractions, plotBoundedHeight, fullscreenPaneId, sidePaneCollapsed]);

  return {
    indicators,
    setIndicators,
    infoKind,
    setInfoKind,
    editingIndicatorId,
    setEditingIndicatorId,
    indicatorDraft,
    setIndicatorDraft,
    updateIndicatorStyleRules,
    hoveredIndicatorId,
    setHoveredIndicatorId,
    indicatorsManagerOpen,
    setIndicatorsManagerOpen,
    copiedIndicatorRef,
    indicatorIdRef,
    draggingPaneId,
    setDraggingPaneId,
    volumePaneOrder,
    paneOrder,
    volumePaneState,
    setVolumePaneState,
    paneHeightFractions,
    paneYTransform,
    getPaneYTransform,
    panPaneY,
    handlePaneYAxisPointerDown,
    handlePaneYAxisPointerMove,
    handlePaneYAxisPointerUp,
    resetPaneYAxis,
    resetAllPaneYAxes,
    commitIndicators,
    loadIndicatorLayout,
    addIndicator,
    addCustomIndicator,
    appendIndicator,
    openIndicatorSettings,
    closeIndicatorSettings,
    saveIndicatorSettings,
    deleteEditingIndicator,
    toggleIndicatorHidden,
    removeIndicator,
    removeIndicators,
    volumeVisible,
    volumeCollapsed,
    volumeOverlay,
    setVolumeOverlay,
    volumeOnPrice,
    legendCollapsed: legendCollapsedView,
    toggleLegendCollapsed,
    legendPrefsMode,
    legendPrefs,
    setLegendHiddenPref,
    priceOverlayIndicators,
    paneHeightFraction,
    startPaneResize,
    reorderPanes,
    reorderPanesRef,
    patchIndicator,
    ownPaneIndicators,
    indicatorPaneHeights,
    indicatorPaneTops,
    volumeTop,
    allPanesOrder,
    bottomPanesSequence,
    volumeHeight,
    priceHeight,
    /** Panneau des prix replié pour de bon (voir `priceCollapsedState` : il faut un panneau du bas déplié). */
    priceCollapsed,
    /** Repli demandé : de quoi proposer « Déplier » dans le menu même quand le repli n'a pas d'effet. */
    priceCollapsedRequested: priceCollapsedState,
    setPriceCollapsed,
    priceHidden,
    setPriceHidden,
    fullscreenPaneId,
    togglePaneFullscreen,
    leftPaneIndicators,
    leftPaneHeights,
    leftPaneTops,
    leftPaneStackOrder,
    rightPaneIndicators,
    rightPaneHeights,
    rightPaneTops,
    rightPaneStackOrder,
    toggleSidePaneCollapsed,
    extraIndicators,
  };
}

/** Double-clic sur une séparation : délai et écart maximum entre les deux appuis. */
const PANE_RESIZE_DOUBLE_CLICK_MS = 400;
const PANE_RESIZE_DOUBLE_CLICK_PX = 12;

/** Répartit à parts égales la hauteur totale des panneaux donnés (fractions affichées, panneaux repliés exclus),
 *  sans descendre sous `minFraction`. Le total ne change pas (sauf minimum) : le graphique des prix garde sa hauteur. */
export function equalPaneHeightFractions(shown: Record<string, number>, minFraction: number): Record<string, number> {
  const keys = Object.keys(shown);
  if (!keys.length) return {};
  const total = keys.reduce((sum, k) => sum + shown[k]!, 0);
  const each = Math.max(minFraction, total / keys.length);
  return Object.fromEntries(keys.map((k) => [k, each]));
}

/** Ligne guide du redimensionnement d'un panneau : posée dans le graphique (ou, à défaut, l'en-tête du panneau) sur
 *  toute sa largeur, axe des prix compris, à la hauteur de la séparation ; `move` la décale de `offsetPx`. Une zone
 *  ombrée couvre l'espace entre la séparation de départ et la ligne guide : la place prise à un panneau ou rendue. */
export function createPaneResizeGuide(handle: HTMLElement | null, startClientY: number) {
  if (!handle || typeof document === "undefined") return null;
  const host = (handle.closest(".lq-chart__plot") as HTMLElement | null) ?? handle.parentElement;
  if (!host) return null;
  const top0 = startClientY - host.getBoundingClientRect().top;
  const shade = document.createElement("div");
  shade.className = "lq-chart__pane-resize-shade";
  shade.setAttribute("aria-hidden", "true");
  shade.style.top = `${top0}px`;
  shade.style.height = "0px";
  host.appendChild(shade);
  const line = document.createElement("div");
  line.className = "lq-chart__pane-resize-guide";
  line.setAttribute("aria-hidden", "true");
  line.style.top = `${top0}px`;
  host.appendChild(line);
  const root = document.documentElement;
  root.classList.add("lq-pane-resizing");
  return {
    move(offsetPx: number) {
      line.style.top = `${top0 + offsetPx}px`;
      shade.style.top = `${top0 + Math.min(0, offsetPx)}px`;
      shade.style.height = `${Math.abs(offsetPx)}px`;
    },
    remove() {
      shade.remove();
      line.remove();
      root.classList.remove("lq-pane-resizing");
    },
  };
}
