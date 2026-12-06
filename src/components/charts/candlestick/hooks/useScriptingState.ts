import type { StrategySettings } from "../interfaces/StrategySettings.interface";
import type { ScriptParamValue } from "../interfaces/ScriptParam.interface";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_SCRIPT_CODE } from "../scripting/constants";
import { indicatorNameKey } from "../scripting/indicatorNameGuard";
import type { ScriptDef, ScriptFile } from "../interfaces/ScriptDef.interface";
import type { CommunityIndicatorEntry } from "../interfaces/CommunityIndicatorEntry.interface";

/** One script's unsaved editor buffer — its entry code plus its extra files, exactly the two
 *  fields `updateScript` commits on save. */
export interface ScriptDraft {
  code: string;
  files: ScriptFile[];
}
import type { ScriptRunOutput } from "../scripting/interfaces/ScriptRunOutput.interface";
import type { ScriptTableOutput } from "../scripting/interfaces/ScriptRunResult.interface";
import type { QuantSavedRun } from "../interfaces/ScriptDef.interface";
import type { QuantSymbolResult } from "../scripting/interfaces/ScriptRunResult.interface";
import { uiText } from "../uiText";

export interface UseScriptingStateControlledEditorOpen {
  editorOpen: boolean;
  onChange: (open: boolean) => void;
}

export interface UseScriptingStateControlledScripts {
  scripts: ScriptDef[];
  onChange: (scripts: ScriptDef[]) => void;
}

export interface UseScriptingStateArgs {
  defaultScripts: ScriptDef[] | undefined;
  onScriptsChange: ((scripts: ScriptDef[]) => void) | undefined;
  /** Lets an owner outside this hook decide the editor's own open/closed state instead of it
   *  managing its own — same `controlled?: {...} | undefined` shape and reasoning
   *  `useFullscreen`'s own `controlled` param already uses. Omitted (the common standalone-
   *  `CandlestickChart` case): this hook manages the state itself, exactly as before. */
  controlledEditorOpen?: UseScriptingStateControlledEditorOpen;
  /** Lets an owner outside this hook decide the *script list itself* instead of it managing its
   *  own — same shape/reasoning as `controlledEditorOpen` above. `ChartWorkspace` uses this to
   *  share one script list (and one editor) across every panel: it owns the real list and hands
   *  each panel only the subset targeting it (see `ChartWorkspace.tsx`'s own doc), so a panel's own
   *  `toggleScriptEnabled`/`removeScript`/`runScript`/etc. still work exactly as written here, but
   *  report back up to the workspace instead of mutating a panel-local list nothing else can see —
   *  crucially, this includes run/stop *triggering* too (see `ScriptDef.runRequestId`'s own doc for
   *  why that has to live on the script itself rather than a separate side channel). */
  controlledScripts?: UseScriptingStateControlledScripts;
}

/** Script CRUD (uncontrolled state, `defaultScripts`/`onScriptsChange` — same convention as
 *  `usePaneLayout`'s own `indicators`), the editor's own open/active-tab UI state, and the
 *  aggregated output every currently-running script contributes — one `ScriptRunner` per enabled
 *  script (see `ScriptRunnerHost.tsx`) reports its own output here via `reportRunOutput`, keyed by
 *  script id, and this hook just flattens all of them together for the render pipeline. Doesn't
 *  itself touch a Worker or `useScriptEngine` at all — that's each `ScriptRunner`'s own concern;
 *  this hook only ever manages the *list* of scripts and their already-computed output.
 *  `editorOpen` and `scripts` itself are each independently controllable (see
 *  `controlledEditorOpen`/`controlledScripts`'s own docs) the same way `useFullscreen`'s own
 *  `isFullscreen` is — everything else here stays internal.
 *
 *  `runScript`/`stopScript` write their own trigger directly onto the target `ScriptDef` (see
 *  `ScriptDef.runRequestId`/`stopRequestId`'s own doc) rather than into a separate
 *  `Record<scriptId, ...>` channel the way an earlier version of this engine did — that separate
 *  channel never actually reached a `ChartWorkspace`-routed script's own real `ScriptRunner` (it
 *  lived entirely inside whichever `useScriptingState` instance called `runScript`, not the panel
 *  that ends up owning the script), so a shared script's own "Exécuter" silently re-ran its last
 *  *saved* code instead of the fresh draft. Since every trigger now rides along with `scripts`
 *  itself, and `scripts` already correctly routes through `controlledScripts` end to end, this
 *  works correctly in both the standalone and workspace-shared cases with no separate plumbing. */
/** How many kept runs one analysis holds. Twenty is a couple of months of daily keeping — past
 *  that, what someone wants is an export, not a longer list in a dropdown. */
const MAX_SAVED_QUANT_RUNS = 20;

export function useScriptingState({ defaultScripts, onScriptsChange, controlledEditorOpen, controlledScripts }: UseScriptingStateArgs) {
  // Scripts gardés avant la numérotation des noms en double : numérotés dès le chargement.
  // Et les onglets jamais exécutés restés « sur le graphique » par l'ancien comportement : retirés (voir `withoutPhantomScripts`).
  const [internalScripts, setInternalScripts] = useState<ScriptDef[]>(() => withoutPhantomScripts(withUniqueNames(defaultScripts ?? [])));
  const scripts = controlledScripts?.scripts ?? internalScripts;
  const [internalEditorOpen, setInternalEditorOpen] = useState(false);
  const editorOpen = controlledEditorOpen?.editorOpen ?? internalEditorOpen;
  const setEditorOpen = controlledEditorOpen?.onChange ?? setInternalEditorOpen;
  const [activeScriptId, setActiveScriptId] = useState<string | null>(null);
  // Which scripts have a tab in the editor. Deliberately *not* "every script": a chart that has
  // accumulated twenty saved indicators should not open onto twenty tabs, any more than an IDE
  // opens every file in a project. The rest are reached through the editor's own search field.
  const [rawOpenScriptIds, setRawOpenScriptIds] = useState<string[]>([]);
  // Unsaved buffers, one per script, keyed by id and absent once saved — so "is this script
  // dirty" is exactly "does it have an entry here that differs from what is committed".
  //
  // Held here rather than inside the editor panel, which unmounts whenever the window closes:
  // a draft that evaporates on closing the window would make the unsaved marker on its tab a
  // promise the app does not keep.
  const [drafts, setDrafts] = useState<Record<string, ScriptDraft>>({});
  const [runOutputs, setRunOutputs] = useState<Record<string, ScriptRunOutput>>({});
  const scriptIdRef = useRef(0);

  /** The committed list, current *within the tick*.
   *
   *  `scripts` is state (or a controlled prop), so it only changes at the next render — fine for a
   *  person, who cannot click twice inside one tick, and wrong for anything that acts in a batch.
   *  The assistant does exactly that: `ecrire_un_script` adds a script and runs it in one
   *  synchronous call, and `runScript` rebuilt the list from the render's own `scripts` — which did
   *  not contain the script that had just been added, so creating it and running it in one breath
   *  *deleted* it. The same shape reverted an edit: update-then-run put the pre-edit code back.
   *
   *  Mirrored here rather than resolved with a `setState` updater because the caller's own
   *  `onScriptsChange` has to be told the new list too, and reaching outside is not something an
   *  updater may do. Same fix as `indicatorsRef` in usePaneLayout and `drawingsRef` in
   *  useDrawingState. */
  const scriptsRef = useRef(scripts);
  scriptsRef.current = scripts;

  function commitScripts(next: ScriptDef[]) {
    scriptsRef.current = next;
    if (controlledScripts) {
      controlledScripts.onChange(next);
      return;
    }
    setInternalScripts(next);
    onScriptsChange?.(next);
  }

  /** The scripts as they stand right now — what anything building `next` from the current list
   *  must read instead of the `scripts` its own render closed over. */
  const currentScripts = useCallback(() => scriptsRef.current, []);

  // `code` is a plain parameter (not a separate follow-up updateScript call) deliberately — a
  // caller adding a script and setting its initial content in the same synchronous handler would
  // otherwise read `scripts` from a still-stale closure (React batches the state update from this
  // call, so a same-tick `updateScript` wouldn't see the just-added entry yet). `rest` exists for
  // exactly the same reason, for every *other* field a caller needs set at creation time — notably
  // `targetPanelIndex`, without which a `ChartWorkspace`-owned script is routed to no panel at all
  // (see that file's own per-panel `scripts` filter) and so never runs.
  //
  // Créé **hors du graphique** (`enabled: false`) : ouvrir un onglet, recevoir un script de l'assistant ou forker un
  // indicateur n'affiche rien. Un script n'est posé sur le graphique que par un geste explicite — « Exécuter »
  // (`runScript`, qui l'active), l'œil de son onglet ou sa ligne de « Mes scripts » (`toggleScriptEnabled`). Avant, il
  // naissait actif : le « + » de l'éditeur posait le panneau d'exemple « Ma série » sur le graphique, gardé sur le
  // compte et rouvert à chaque chargement sans que personne l'ait demandé. `rest.enabled` reste possible pour un
  // appelant qui veut vraiment l'afficher d'emblée.
  function addScript(name = uiText("Nouveau script", "New script", "Nuevo script"), code = "", rest?: Partial<Omit<ScriptDef, "id" | "name" | "code">>): string {
    const id = nextFreeId("script", scriptIdRef, scriptsRef.current);
    commitScripts([...scriptsRef.current, { id, name: uniqueScriptName(name, scriptsRef.current), code, enabled: false, ...rest }]);
    setRawOpenScriptIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setActiveScriptId(id);
    setEditorOpen(true);
    return id;
  }

  function updateScript(id: string, rawPatch: Partial<Omit<ScriptDef, "id">>) {
    // Copie de l'indicateur d'un autre membre (`ScriptDef.community`) : son code, son nom et ses fichiers ne changent pas
    // ici (l'éditeur, l'assistant) — seulement par `syncCommunityScripts`, depuis la liste de l'application.
    const target = scriptsRef.current.find((s) => s.id === id);
    const patch = target?.community ? withoutSourceFields(rawPatch) : rawPatch;
    // Renommé (« Enregistrer sous », premier enregistrement) : un nom déjà pris reçoit son numéro.
    const named = patch.name !== undefined ? { ...patch, name: uniqueScriptName(patch.name, scriptsRef.current, id) } : patch;
    commitScripts(
      scriptsRef.current.map((s) => (s.id === id ? { ...s, ...named } : s)));
  }

  /** Keeps a `@quant` run on its own script, newest first — see `ScriptDef.quantRuns`.
   *
   *  Saved rather than recomputed because that is the point: a quant analysis covers a list of
   *  symbols, each a full pass over its own history, and its answer is a fact about a moment
   *  rather than a live reading. Capped so a script that is run and kept every day does not grow
   *  without bound in whatever the caller persists these to. */
  function saveQuantRun(id: string, rows: QuantSymbolResult[], ranAt: number, label?: string) {
    const script = scriptsRef.current.find((s) => s.id === id);
    if (!script) return;
    const run: QuantSavedRun = { id: `quant-${ranAt}-${Math.random().toString(36).slice(2, 8)}`, ranAt, label, rows };
    updateScript(id, { quantRuns: [run, ...(script.quantRuns ?? [])].slice(0, MAX_SAVED_QUANT_RUNS) });
  }

  /** Drops one kept run. */
  function removeQuantRun(id: string, runId: string) {
    const script = scriptsRef.current.find((s) => s.id === id);
    if (!script) return;
    updateScript(id, { quantRuns: (script.quantRuns ?? []).filter((r) => r.id !== runId) });
  }

  /** Ajoute au graphique l'indicateur d'un autre membre (onglet « Communauté ») : une copie en lecture seule
   *  (`ScriptDef.community`), active d'emblée, sans ouvrir l'éditeur. Déjà copiée, elle est simplement réactivée.
   *  `rest` : comme pour `addScript` (la fenêtre cible d'un espace de travail). Renvoie l'id de la copie. */
  function addCommunityScript(entry: CommunityIndicatorEntry, rest?: Partial<Omit<ScriptDef, "id" | "name" | "code">>): string | null {
    if (!entry.script) return null;
    const existing = scriptsRef.current.find((s) => s.community?.entryId === entry.id);
    if (existing) {
      if (existing.enabled === false) commitScripts(scriptsRef.current.map((s) => (s.id === existing.id ? { ...s, enabled: true } : s)));
      return existing.id;
    }
    const id = nextFreeId("script", scriptIdRef, scriptsRef.current);
    commitScripts([
      ...scriptsRef.current,
      {
        id,
        name: uniqueScriptName(entry.label, scriptsRef.current),
        code: entry.script.code,
        ...(entry.script.files?.length ? { files: entry.script.files } : {}),
        named: true,
        enabled: true,
        community: { entryId: entry.id, ...(entry.author ? { author: entry.author } : {}) },
        ...rest,
      },
    ]);
    return id;
  }

  /** Remet le code des copies de la communauté à jour (l'auteur a modifié son indicateur) : une copie active est
   *  relancée. Les copies dont la ligne n'est plus fournie (indicateur retiré ou passé en privé) sont laissées telles
   *  quelles : l'onglet « Communauté » les montre pour qu'on puisse les retirer. */
  function syncCommunityScripts(entries: CommunityIndicatorEntry[]) {
    const byId = new Map(entries.filter((e) => e.script).map((e) => [e.id, e]));
    let changed = false;
    const next = scriptsRef.current.map((s) => {
      const entry = s.community ? byId.get(s.community.entryId) : undefined;
      if (!entry?.script) return s;
      const files = entry.script.files?.length ? entry.script.files : undefined;
      if (entry.script.code === s.code && JSON.stringify(files ?? null) === JSON.stringify(s.files ?? null)) return s;
      changed = true;
      return {
        ...s,
        code: entry.script.code,
        files,
        runDraftCode: undefined,
        runDraftFiles: undefined,
        ...(s.enabled !== false ? { runRequestId: (s.runRequestId ?? 0) + 1 } : {}),
      };
    });
    if (changed) commitScripts(next);
  }

  /** Opens a script's tab (and focuses it), adding it if it was not already open. A community copy
   *  (`ScriptDef.community`) is read-only and never opens in the editor. */
  const openScript = useCallback((id: string) => {
    if (scriptsRef.current.find((s) => s.id === id)?.community) return;
    setRawOpenScriptIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setActiveScriptId(id);
    setEditorOpen(true);
    // `setEditorOpen` is either local state or the caller's own setter; neither changes identity in
    // a way that should re-create this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Closes a tab without touching the script itself — the editor's own close button, as distinct
   *  from `removeScript`, which deletes. Focus moves to the neighbouring tab so closing the active
   *  one does not leave the editor blank while other tabs are still open. */
  const closeScript = useCallback((id: string) => {
    setRawOpenScriptIds((prev) => {
      const i = prev.indexOf(id);
      if (i === -1) return prev;
      const next = prev.filter((x) => x !== id);
      setActiveScriptId((current) => (current === id ? next[Math.min(i, next.length - 1)] ?? null : current));
      return next;
    });
    setDrafts((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  /** Records (or, with `null`, discards) a script's unsaved buffer. */
  const setScriptDraft = useCallback((id: string, draft: ScriptDraft | null) => {
    setDrafts((prev) => {
      if (draft === null) {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: draft };
    });
  }, []);

  function removeScript(id: string) {
    commitScripts(scriptsRef.current.filter((s) => s.id !== id));
    setRawOpenScriptIds((prev) => prev.filter((x) => x !== id));
    setDrafts((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setRunOutputs((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (activeScriptId === id) setActiveScriptId(null);
  }

  /** Commits one strategy setting change (see `ScriptDef.strategySettings`). Like a `Variable`
   *  value, it applies immediately and the script re-runs on its own: the backtest is computed
   *  *inside* the run (see buildStrategyApi), so there is no separate simulation to refresh — a
   *  changed commission is a different run, not a different view of the same one. */
  function setStrategySettings(id: string, settings: StrategySettings) {
    commitScripts(
      scriptsRef.current.map((s) => (s.id === id ? { ...s, strategySettings: settings } : s)));
  }

  /** Pose sur le graphique exactement les scripts d'un modèle (avec leurs entrées) et retire tous les autres — voir
   *  `ChartTemplateSnapshot.scripts`. Un script déjà actif dont les entrées changent est relancé ; un script qui
   *  n'existe plus est ignoré. */
  function applyActiveScripts(entries: { id: string; paramValues?: Record<string, ScriptParamValue> }[]) {
    const byId = new Map(entries.map((e) => [e.id, e]));
    let changed = false;
    const next = scriptsRef.current.map((s) => {
      const entry = byId.get(s.id);
      const wasOn = s.enabled !== false;
      if (!entry) {
        if (!wasOn) return s;
        changed = true;
        return { ...s, enabled: false };
      }
      const paramsChanged = entry.paramValues !== undefined && JSON.stringify(entry.paramValues) !== JSON.stringify(s.paramValues ?? {});
      if (wasOn && !paramsChanged) return s;
      changed = true;
      return {
        ...s,
        enabled: true,
        ...(paramsChanged ? { paramValues: entry.paramValues } : {}),
        ...(wasOn && paramsChanged ? { runRequestId: (s.runRequestId ?? 0) + 1 } : {}),
      };
    });
    if (changed) commitScripts(next);
  }

  /** Retire un script du graphique (sans le supprimer) : fermer son panneau. */
  function disableScript(id: string) {
    if (!scriptsRef.current.some((s) => s.id === id && s.enabled !== false)) return;
    commitScripts(scriptsRef.current.map((s) => (s.id === id ? { ...s, enabled: false } : s)));
  }

  function toggleScriptEnabled(id: string) {
    commitScripts(
      scriptsRef.current.map((s) => (s.id === id ? { ...s, enabled: s.enabled === false } : s)));
  }

  // The editor's own Run button — executes `code` (the editor's current draft buffer, which may
  // not be saved into the ScriptDef yet) rather than only ever being able to re-run whatever's
  // already committed. See this hook's own doc for why the trigger lives on the ScriptDef itself.
  // `enabled: true` alongside the trigger, not as a separate call: only *enabled* scripts get a
  // ScriptRunner (and therefore a Worker) mounted at all — see ScriptRunnerHost's own filter — so a
  // run request on a disabled script would be heard by nobody and the button would silently do
  // nothing at all. "Exécuter" means run it; a script the user asks to run is by definition one
  // they want running.
  function runScript(id: string, code: string, files?: ScriptFile[]) {
    commitScripts(
      scriptsRef.current.map((s) =>
        s.id === id
          ? // Copie de la communauté : relancée avec son propre code, jamais avec un brouillon.
            s.community
            ? { ...s, enabled: true, runRequestId: (s.runRequestId ?? 0) + 1 }
            : { ...s, enabled: true, runRequestId: (s.runRequestId ?? 0) + 1, runDraftCode: code, runDraftFiles: files }
          : s
      )
    );
  }

  // Committing a parameter value re-runs the script, deliberately: a settings panel whose changes
  // only show up after a separate "Exécuter" click reads as broken. Bumps `runRequestId` without
  // touching `runDraftCode`, so the re-run uses whatever code was last run rather than resetting to
  // the saved `code` — changing a parameter while a draft is open keeps testing that draft.
  // Debouncing lives in the field UI (see ScriptParamsFields' own RERUN_DEBOUNCE_MS), so by the time
  // a call reaches here the edit has already settled.
  function setScriptParamValue(id: string, name: string, value: ScriptParamValue) {
    commitScripts(
      scriptsRef.current.map((s) =>
        s.id === id ? { ...s, paramValues: { ...(s.paramValues ?? {}), [name]: value }, runRequestId: (s.runRequestId ?? 0) + 1 } : s
      )
    );
  }

  // Drops every stored value for one script, so each parameter falls back to the default written in
  // its own declaration (see ScriptDef.paramValues' own doc) — same re-run on the way out.
  function resetScriptParamValues(id: string) {
    commitScripts(
      scriptsRef.current.map((s) => (s.id === id ? { ...s, paramValues: {}, runRequestId: (s.runRequestId ?? 0) + 1 } : s)));
  }

  // The editor's own Stop button — terminates that script's own in-flight Worker (via
  // useScriptEngine's own stop(), see ScriptRunner.tsx) rather than trying to "run" it into
  // stopping, which wouldn't preempt an actual infinite loop: a Worker only starts processing a
  // *new* postMessage once whatever it's currently running finishes on its own.
  function stopScript(id: string) {
    commitScripts(
      scriptsRef.current.map((s) => (s.id === id ? { ...s, stopRequestId: (s.stopRequestId ?? 0) + 1 } : s)));
  }

  const reportRunOutput = useCallback((id: string, output: ScriptRunOutput) => {
    setRunOutputs((prev) => ({ ...prev, [id]: output }));
  }, []);

  // Every active script's own already-converted output, flattened — each entry only ever carries
  // its own script's own ids (see useScriptEngine's own upsert-by-scriptId design), so a plain
  // concat here can never collide or duplicate across scripts.
  const scriptIndicators = useMemo(() => Object.values(runOutputs).flatMap((o) => o.indicators), [runOutputs]);
  // Scripts whose contribution to the price plot is currently withheld, because the pane that
  // produced it was closed. Closing a pane and leaving its markers scattered over the candles
  // leaves the chart asserting things nothing on screen explains any more.
  //
  // Withheld rather than deleted: the script is still enabled and still running, so its next bar
  // would put them straight back. Reopening the pane restores them, which is also what makes this
  // safe — nothing is lost, it is just not shown.
  const [withheldScriptIds, setWithheldScriptIds] = useState<string[]>([]);
  // Un script retiré du graphique (désactivé) n'a plus rien de retenu : réactivé plus tard, il revient en entier.
  const disabledIdsKey = scripts.filter((s) => s.enabled === false).map((s) => s.id).join("|");
  useEffect(() => {
    if (!disabledIdsKey) return;
    const disabled = new Set(disabledIdsKey.split("|"));
    setWithheldScriptIds((prev) => (prev.some((id) => disabled.has(id)) ? prev.filter((id) => !disabled.has(id)) : prev));
  }, [disabledIdsKey]);
  const withholdScriptOutput = useCallback((id: string) => {
    setWithheldScriptIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);
  const restoreScriptOutput = useCallback((id: string) => {
    setWithheldScriptIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev));
  }, []);

  /** The run outputs that may currently be drawn on the price plot.
   *
   *  **Every** plot decoration a script contributes is derived from this, never from `runOutputs`
   *  directly. That is the entire point of it existing as its own value: the withholding used to be
   *  applied inside each aggregation, under the name `drawingsWithheldScriptIds`, and the name was
   *  true — it filtered the drawings and nothing else. So `plot.table` and `plot.label` were added
   *  later and quietly escaped it, and closing a script's pane left its table sitting on the chart
   *  with nothing on screen accounting for it. Filtering once, here, is what makes the next output
   *  kind inherit the rule instead of having to remember it.
   *
   *  `scriptIndicators` is deliberately *not* filtered through this — see `scriptPaneRemoval`,
   *  which removes the panes it means to remove by id. Withholding is for what a pane *brought to
   *  the price plot*, not for the panes themselves. */
  const plottableRunOutputs = useMemo(
    () => Object.entries(runOutputs).filter(([id]) => !withheldScriptIds.includes(id)).map(([, o]) => o),
    [runOutputs, withheldScriptIds]
  );

  const scriptDrawings = useMemo(() => plottableRunOutputs.flatMap((o) => o.drawings), [plottableRunOutputs]);
  // At most one table per active script (not a flatMap like the two above — plot.table's own
  // "latest call wins" semantics mean each script contributes zero or one, never several).
  const scriptTables = useMemo(
    () => plottableRunOutputs.reduce<ScriptTableOutput[]>((acc, o) => (o.table ? [...acc, o.table] : acc), []),
    [plottableRunOutputs]
  );
  // Same "each script contributes its own, a plain concat can't collide" reasoning as
  // scriptIndicators/scriptDrawings above — a label's own paneName is only unique *within* the
  // script that created it, but ScriptLabelOverlay.tsx only ever needs it alongside that same
  // label's already-resolved paneId, never across scripts.
  const scriptLabels = useMemo(() => plottableRunOutputs.flatMap((o) => o.labels), [plottableRunOutputs]);
  // Withheld with everything else a script draws, which is the whole point of `plottableRunOutputs`
  // — closing a script has to take its liquidity field with it, the same way it takes its lines and
  // its tables. A heat field left behind would be the most visible orphan of the lot.
  const scriptHeatmaps = useMemo(() => plottableRunOutputs.flatMap((o) => o.heatmaps), [plottableRunOutputs]);
  // Couleurs de bougies (`plot.candleColor`) : retirées avec le reste quand le panneau du script est fermé. Mises bout à
  // bout dans l'ordre des scripts : appliquées dans cet ordre, le dernier script ajouté l'emporte sur une même bougie.
  const scriptCandleColors = useMemo(() => plottableRunOutputs.flatMap((o) => o.candleColors ?? []), [plottableRunOutputs]);
  /** Which scripts are mid-run right now, by id.
   *
   *  Read off the raw outputs rather than the filtered ones: a script whose output is withheld is
   *  still running, and the picker has to say so — the whole point of surfacing this is that the
   *  first run of a script is slow enough to look like nothing happened. */
  const runningScriptIds = useMemo(
    () => Object.entries(runOutputs).filter(([, output]) => output.running).map(([id]) => id),
    [runOutputs]
  );

  // Pruned rather than kept in sync by an effect: a script can disappear from under this hook at
  // any time (deleted here, or dropped by a caller that owns `scripts`), and deriving the open set
  // means a stale id can never outlive the script it points at, even for one render.
  const openScriptIds = useMemo(() => rawOpenScriptIds.filter((id) => scripts.some((s) => s.id === id)), [rawOpenScriptIds, scripts]);

  return {
    scripts,
    openScriptIds,
    openScript,
    closeScript,
    drafts,
    setScriptDraft,
    commitScripts,
    addScript,
    addCommunityScript,
    syncCommunityScripts,
    updateScript,
    removeScript,
    toggleScriptEnabled,
    applyActiveScripts,
    disableScript,
    setStrategySettings,
    currentScripts,
    saveQuantRun,
    removeQuantRun,
    editorOpen,
    setEditorOpen,
    activeScriptId,
    setActiveScriptId,
    runOutputs,
    runScript,
    setScriptParamValue,
    resetScriptParamValues,
    stopScript,
    reportRunOutput,
    scriptIndicators,
    scriptDrawings,
    withheldScriptIds,
    withholdScriptOutput,
    restoreScriptOutput,
    scriptTables,
    scriptLabels,
    scriptHeatmaps,
    scriptCandleColors,
    runningScriptIds,
  };
}

/**
 * Un nom de script qui n'est pas déjà pris : « RSI », puis « RSI (2) », « RSI (3) »… — plusieurs scripts du même nom
 * seraient impossibles à distinguer dans les onglets, la recherche et « Mes scripts ». Un nom qui porte déjà un numéro
 * (« RSI (2) ») repart de sa base. `exceptId` : le script renommé lui-même, qui peut garder son propre nom.
 */
export function uniqueScriptName(name: string, scripts: { id: string; name: string }[], exceptId?: string): string {
  const wanted = name.trim() || uiText("Nouveau script", "New script", "Nuevo script");
  // Sans casse, sans accents ni espaces : la règle des outils de l'assistant et de « Enregistrer sous ».
  const taken = new Set(scripts.filter((s) => s.id !== exceptId).map((s) => indicatorNameKey(s.name)));
  if (!taken.has(indicatorNameKey(wanted))) return wanted;
  const base = wanted.replace(/\s*\(\d+\)$/, "");
  for (let n = 2; ; n++) {
    const candidate = `${base} (${n})`;
    if (!taken.has(indicatorNameKey(candidate))) return candidate;
  }
}

/** Ce qu'une modification peut changer d'une copie de la communauté : tout sauf sa source (code, fichiers, nom). */
function withoutSourceFields<T extends Partial<ScriptDef>>(patch: T): T {
  const rest = { ...patch };
  delete rest.code;
  delete rest.files;
  delete rest.name;
  delete rest.runDraftCode;
  delete rest.runDraftFiles;
  return rest;
}

/** Les scripts, chacun avec un nom distinct (les doublons numérotés dans l'ordre de la liste). */
function withUniqueNames(scripts: ScriptDef[]): ScriptDef[] {
  const out: ScriptDef[] = [];
  let changed = false;
  for (const s of scripts) {
    const name = uniqueScriptName(s.name, out);
    if (name !== s.name) changed = true;
    out.push(name === s.name ? s : { ...s, name });
  }
  return changed ? out : scripts;
}

/**
 * Un identifiant `<préfixe>-<n>` libre. Le compteur repart de 0 à chaque chargement alors que les scripts (ou modèles)
 * gardés portent déjà `script-0`, `script-1`… : sans ce saut, un script créé après un rechargement pouvait reprendre
 * l'identifiant d'un script existant.
 */
export function nextFreeId(prefix: string, counter: { current: number }, existing: { id: string }[]): string {
  const taken = new Set(existing.map((e) => e.id));
  let id = `${prefix}-${counter.current++}`;
  while (taken.has(id)) id = `${prefix}-${counter.current++}`;
  return id;
}

/**
 * Les onglets d'exemple restés « sur le graphique » par l'ancien comportement, remis hors du graphique au chargement.
 *
 * Avant, un nouvel onglet de l'éditeur naissait actif : son code d'exemple (`DEFAULT_SCRIPT_CODE`, le panneau « Ma
 * série ») tournait aussitôt, était gardé tel quel sur le compte et réapparaissait à chaque chargement. Seuls sont
 * visés les scripts jamais nommés, jamais exécutés (`runRequestId` absent) et dont le code est encore l'exemple tel
 * quel (ou vide) : un script que l'utilisateur a écrit, nommé ou exécuté garde son état.
 */
export function withoutPhantomScripts(scripts: ScriptDef[]): ScriptDef[] {
  const isPhantom = (s: ScriptDef) =>
    s.enabled !== false && !s.named && s.runRequestId === undefined && (s.code === DEFAULT_SCRIPT_CODE || s.code.trim() === "");
  return scripts.some(isPhantom) ? scripts.map((s) => (isPhantom(s) ? { ...s, enabled: false } : s)) : scripts;
}
