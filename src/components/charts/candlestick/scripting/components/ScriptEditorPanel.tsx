import { analyzeScriptVariables } from "../scriptVariables";
import { NEW_SCRIPT_CODE } from "../constants";
import { indicatorNameKey } from "../indicatorNameGuard";
import { shortcutLabel } from "../../../internal/platformShortcut";
import type { ScriptParam, ScriptParamValue } from "../../interfaces/ScriptParam.interface";
import { ScriptParamsFields } from "./ScriptParamsFields";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ScriptEditorWindow } from "./ScriptEditorWindow";
import { DetachedWindow } from "../../components/DetachedWindow";
import { ScriptFileTabs } from "./ScriptFileTabs";
import { isScriptDirty as isDraftDirty, unsavedScripts } from "../scriptDirty";
import { Popover } from "../../../../forms/Popover";
import { Modal } from "../../../../primitives/Modal";
import { Input } from "../../../../forms/Input";
import {
  PlayIcon,
  PauseIcon,
  SaveIcon,
  SearchIcon,
  RefreshIcon,
  PlusIcon,
  CloseIcon,
  EyeIcon,
  EyeOffIcon,
  HelpIcon,
  FileIcon,
  ChevronDownIcon,
  CheckIcon,
  CodeIcon,
  LockIcon,
  UnlockIcon,
  GridIcon,
} from "../../../../icons";
import type { Candle } from "../../interfaces/Candle.interface";
import { loadScriptingPrompt } from "../loadScriptingPrompt";
import type { ScriptDef, ScriptFile } from "../../interfaces/ScriptDef.interface";
import type { ScriptVisibilityOptions } from "../../interfaces/ScriptVisibilityOptions.interface";
import type { ScriptDraft } from "../../hooks/useScriptingState";
import type { ScriptRunOutput } from "../interfaces/ScriptRunOutput.interface";
import { isCellInstrumentationLog } from "../scriptCellSentinels";
import { ScriptErrorPanel } from "./ScriptErrorPanel";
import { ScriptDocumentationModal } from "./ScriptDocumentationModal";
import type { ScriptEditorCodeMirrorHandle } from "./ScriptEditorCodeMirror";
import { ScriptGraphEditor } from "./ScriptGraphEditor";
import "./ScriptEditorPanel.css";
import { QuantResultsPanel } from "./QuantResultsPanel";
import { analyzeScriptKind, type ScriptKind } from "../scriptKind";
import type { QuantSymbolResult } from "../interfaces/ScriptRunResult.interface";
import { ReportPanel } from "./ReportPanel";
import { uiText } from "../../uiText";

const LazyScriptEditorCodeMirror = lazy(() =>
  import("./ScriptEditorCodeMirror").then((m) => ({ default: m.ScriptEditorCodeMirror }))
);

export interface ScriptEditorPanelProps {
  open: boolean;
  onClose: () => void;
  scripts: ScriptDef[];
  /** Offers a button to tear the editor out into a real browser window; absent means the host
   *  does not support it. */
  onRequestDetach?: () => void;
  /** Renders inside that detached window: no floating-window chrome (see ScriptEditorWindow). */
  detached?: boolean;
  /** Which scripts have a tab. Everything else lives behind the search field — see the tab strip. */
  openScriptIds: string[];
  openScript: (id: string) => void;
  /** Closes a tab. Never deletes: that is `removeScript`, reached from the picker instead. */
  closeScript: (id: string) => void;
  /** Unsaved buffers by script id, absent once saved (see `ScriptDraft`). */
  drafts: Record<string, ScriptDraft>;
  setScriptDraft: (id: string, draft: ScriptDraft | null) => void;
  activeScriptId: string | null;
  setActiveScriptId: (id: string | null) => void;
  addScript: (name?: string, code?: string) => string;
  updateScript: (id: string, patch: Partial<Omit<ScriptDef, "id">>) => void;
  toggleScriptEnabled: (id: string) => void;
  runScript: (id: string, code: string, files?: ScriptFile[]) => void;
  stopScript: (id: string) => void;
  /** Commits one `new Variable(...)` parameter's own value — which also re-runs the script, see
   *  useScriptingState's own doc. */
  setScriptParamValue: (id: string, name: string, value: ScriptParamValue) => void;
  resetScriptParamValues: (id: string) => void;
  /** Keeps / drops a `@quant` run on its own script — see `ScriptDef.quantRuns`. */
  saveQuantRun: (id: string, rows: QuantSymbolResult[], ranAt: number, label?: string) => void;
  removeQuantRun: (id: string, runId: string) => void;
  runOutputs: Record<string, ScriptRunOutput>;
  /** Present only when this editor is shared across more than one chart (`ChartWorkspace`) — one
   *  entry per candidate target panel for "Exécuter". `undefined`/a single entry for a standalone
   *  chart, where there's only ever one implicit target and no picker is ever shown — exigence
   *  "si plusieurs charts sont ouvertes, on me demande sur laquelle exécuter" only applies once
   *  there's an actual choice to make. */
  panelChoices?: { index: number; label: string }[];
  /** The candles a `plot.pane`/`plot.overlay` cell's own inline preview chart draws against (see
   *  `ScriptEditorCodeMirrorProps.previewData`'s own doc) — the *active* script's own target
   *  panel's data specifically, so the preview always matches whichever chart "Exécuter" would
   *  actually run against. `undefined` before a target is chosen (no panel to draw from yet); the
   *  rest of a cell's own output still renders normally either way. */
  previewData?: Candle[];
  /** « Demander à la documentation », dans la documentation ouverte depuis l'éditeur — voir
   *  `ScriptDocumentationModalProps.onAskDocs`. */
  onAskScriptDocs?: import("../docsSearch/scriptDocsAnswer").AskScriptDocs;
  /** Pourquoi la réponse de l'IA manque, quand `onAskScriptDocs` est absent. */
  askScriptDocsNotice?: import("react").ReactNode;
  /** Bascule « Public / Privé » du script ouvert — voir `ChartWorkspaceProps.scriptVisibility`. Absent : pas de bascule. */
  scriptVisibility?: ScriptVisibilityOptions;
}


/** The script editor's own host — a `ScriptEditorWindow` (a real floating/draggable/resizable/
 *  maximizable window, not a blocking modal — see that component's own doc for why) with a
 *  script-tab strip, a Run/Stop/Save/Reset/Format toolbar, the CodeMirror instance (lazy-loaded —
 *  see ScriptEditorCodeMirror.tsx's own doc), the "AVAILABLE INDICATORS" inspection list, and the
 *  last run's own error/console output. Being a non-blocking floating window (not fullscreen) is
 *  what lets the chart underneath stay visible while editing — clicking "Exécuter" shows the
 *  result on the live chart immediately, right beside the editor, not only after closing it.
 *
 *  Owns one piece of state CodeMirror itself can't: the *draft* buffer for whichever script tab is
 *  active, separate from that script's own committed `code` — "Run" executes the draft as-is
 *  (even unsaved), "Save" commits it into the `ScriptDef` (via `updateScript`, which reports back
 *  through `onScriptsChange`), "Reset" discards the draft back to whatever's currently saved. */
export function ScriptEditorPanel({
  open,
  onClose,
  scripts,
  onRequestDetach,
  detached,
  openScriptIds,
  openScript,
  closeScript,
  drafts,
  setScriptDraft,
  activeScriptId,
  setActiveScriptId,
  addScript,
  updateScript,
  toggleScriptEnabled,
  runScript,
  stopScript,
  setScriptParamValue,
  resetScriptParamValues,
  saveQuantRun,
  removeQuantRun,
  runOutputs,
  panelChoices,
  previewData,
  onAskScriptDocs,
  askScriptDocsNotice,
  scriptVisibility,
}: ScriptEditorPanelProps) {
  const activeScript = scripts.find((s) => s.id === activeScriptId) ?? null;
  // Which of the two views of the same script is showing. A *view*, not a mode the script is in:
  // both edit the same text (see `scriptGraph.ts`), so this never needs saving, never travels with
  // the script, and switching it can never lose anything.
  const [graphMode, setGraphMode] = useState(false);
  // The edit buffer for whichever tab is active, read from the per-script drafts the scripting
  // state holds and falling back to what is committed. Per-script rather than one buffer for the
  // active tab, which is what this used to be: switching tabs reseeded that single buffer from the
  // newly-active script, so edits on the tab being left were silently discarded — and no tab could
  // report itself unsaved, because nothing remembered that it was.
  const activeDraft = activeScriptId === null ? undefined : drafts[activeScriptId];
  const draft = activeDraft?.code ?? activeScript?.code ?? "";
  // A script's extra files, drafted the same way the entry is: edited here, committed to the
  // ScriptDef only on save. `activeFile` is the *name* of the file being edited, or `null` for the
  // entry — a name rather than an index so adding or removing a file can't silently move the
  // selection onto a different one.
  // Memoized because the `?? []` fallback would otherwise be a fresh array every render, which is
  // enough on its own to invalidate every useMemo downstream that reads it.
  const draftFiles = useMemo(() => activeDraft?.files ?? activeScript?.files ?? [], [activeDraft?.files, activeScript?.files]);

  function setDraft(next: string) {
    if (activeScript) setScriptDraft(activeScript.id, { code: next, files: draftFiles });
  }
  // Same call shape the useState setter had, so every existing call site reads unchanged.
  function setDraftFiles(update: ScriptFile[] | ((files: ScriptFile[]) => ScriptFile[])) {
    if (activeScript) setScriptDraft(activeScript.id, { code: draft, files: typeof update === "function" ? update(draftFiles) : update });
  }

  /** Unsaved edits on this script — see `scriptDirty.ts`. */
  function isScriptDirty(s: ScriptDef): boolean {
    return isDraftDirty(s, drafts[s.id]);
  }
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [fileModal, setFileModal] = useState<{ mode: "add" | "rename"; target: string | null } | null>(null);
  const [fileNameValue, setFileNameValue] = useState("");
  const editedFile = activeFile === null ? null : draftFiles.find((f) => f.name === activeFile) ?? null;
  // What CodeMirror actually shows. Falls back to the entry whenever the selected file has gone
  // (deleted, or the script was switched) rather than rendering an empty editor with no explanation.
  const editorValue = editedFile ? editedFile.code : draft;

  function setEditorValue(next: string) {
    if (editedFile === null) setDraft(next);
    else setDraftFiles((files) => files.map((f) => (f.name === editedFile.name ? { ...f, code: next } : f)));
  }

  /** A file name that can be typed after `import … from "./"` — no extension, no path, no spaces,
   *  which is also exactly what keeps the worker's own resolution (`./x`, `x`, `x.js` all meaning
   *  the same file) unambiguous. */
  function normalizeFileName(raw: string): string {
    return raw.trim().replace(/^\.\//, "").replace(/\.js$/i, "").replace(/[^A-Za-z0-9_-]/g, "-").replace(/^-+|-+$/g, "");
  }

  const normalizedFileName = normalizeFileName(fileNameValue);
  const fileNameCollision =
    normalizedFileName !== "" && draftFiles.some((f) => f.name === normalizedFileName && f.name !== fileModal?.target);

  function submitFileName() {
    if (!fileModal || normalizedFileName === "" || fileNameCollision) return;
    if (fileModal.mode === "add") {
      // Seeded with an export rather than an empty buffer — the one thing a new file always needs
      // is something for the entry to import, and an empty file gives no hint that it should.
      setDraftFiles((files) => [
        ...files,
        { name: normalizedFileName, code: `// ${normalizedFileName}.js

export function hello() {
  return "${normalizedFileName}";
}
` },
      ]);
      setActiveFile(normalizedFileName);
    } else if (fileModal.target !== null) {
      const previous = fileModal.target;
      setDraftFiles((files) => files.map((f) => (f.name === previous ? { ...f, name: normalizedFileName } : f)));
      setActiveFile((current) => (current === previous ? normalizedFileName : current));
    }
    setFileModal(null);
  }

  function removeFile(name: string) {
    setDraftFiles((files) => files.filter((f) => f.name !== name));
    setActiveFile((current) => (current === name ? null : current));
  }

  // Only the declarations are needed here; the editor draws the diagnostics itself off the same
  // analysis (see ScriptEditorCodeMirror), so a parameter with a bad default still gets a field —
  // the error sits on the offending line rather than the panel silently going empty.
  // Across every file, not just the entry: a parameter declared in a module still needs its own
  // field, and `withParams` substitutes it there too (see ScriptRunner's own `filesWithParams`).
  // First declaration wins on a duplicate name, matching how the substitution itself behaves.
  const scriptParams = useMemo(() => {
    const seen = new Set<string>();
    const all: ScriptParam[] = [];
    for (const source of [draft, ...draftFiles.map((f) => f.code)]) {
      for (const param of analyzeScriptVariables(source).params) {
        if (seen.has(param.name)) continue;
        seen.add(param.name);
        all.push(param);
      }
    }
    return all;
  }, [draft, draftFiles]);
  const [formatRequestId, setFormatRequestId] = useState(0);
  const [docsOpen, setDocsOpen] = useState(false);
  // The documentation torn off into a browser window of its own — a reference is for reading
  // *beside* the thing it documents, which a fullscreen modal over the editor cannot do.
  const [docsWindow, setDocsWindow] = useState<Window | null>(null);

  /** Opened inside the click, never from an effect: a popup that opens later is not attributed to
   *  the gesture and every browser blocks it. */
  function detachDocs() {
    const child = window.open("", "", "width=1000,height=820");
    if (child === null) return;
    setDocsOpen(false);
    setDocsWindow(child);
  }
  const [targetPickerOpen, setTargetPickerOpen] = useState(false);
  const runButtonRef = useRef<HTMLButtonElement>(null);
  // « Public / Privé » : bascule du script ouvert ; verrouillée (et expliquée dans une bulle) sans l'offre qui le permet.
  const visibilityButtonRef = useRef<HTMLButtonElement>(null);
  const [visibilityLockOpen, setVisibilityLockOpen] = useState(false);
  const codeMirrorRef = useRef<ScriptEditorCodeMirrorHandle>(null);
  // Set only while the target picker is open because of a "Exécuter la cellule" click (Shift+Enter
  // or the toolbar button) rather than a plain "Exécuter" — `chooseTarget` below needs to know
  // which code to actually run once a target is picked, since by then `draft` alone would run the
  // *whole* script instead of just the cell that was asked for.
  const pendingRunCodeRef = useRef<string | null>(null);
  const needsTargetChoice = (panelChoices?.length ?? 0) > 1;
  // "name": the toolbar Save button's own first-ever-save prompt. "nameSaveAs": the dedicated
  // "Enregistrer sous" button's own prompt. Both render the exact same modal shell (just a
  // different title) and both funnel into the same handleNameSubmit below — unlike templates'
  // own save/save-as (a fresh template vs. overwriting the active one are genuinely different
  // outcomes), a script only ever has one identity to rename/save, so there's nothing for the two
  // triggers to actually do differently once the modal is open.
  const [modal, setModal] = useState<"name" | "nameSaveAs" | null>(null);
  // The tab whose close is waiting on an answer, when closing it would drop unsaved edits.
  const [closingScriptId, setClosingScriptId] = useState<string | null>(null);
  const closingScript = scripts.find((s) => s.id === closingScriptId) ?? null;
  // The whole window's close waiting on an answer, because some script still holds unsaved edits.
  const [closingWindow, setClosingWindow] = useState(false);
  const windowUnsaved = closingWindow ? unsavedScripts(scripts, drafts) : [];
  // Finds a script that is not currently open, so one written earlier can be brought back without
  // scrolling a tab strip that only ever shows what is being worked on.
  const [search, setSearch] = useState("");
  // Whether the results list is showing. Focusing the field opens it on the *whole* list, so it
  // reads as "here is everything, narrow it down" rather than a box that stays empty until you
  // guess a name that exists.
  const [searchOpen, setSearchOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matching = q === "" ? scripts : scripts.filter((s) => s.name.toLowerCase().includes(q));
    return matching.slice(0, 12);
  }, [search, scripts]);

  // Closed by a press anywhere else. `pointerdown` rather than `click` so the list is gone before
  // the next gesture lands, and captured so it still fires over a child that stops propagation —
  // but not for a press *inside* the box, which would close the list before its own button could
  // be clicked.
  useEffect(() => {
    if (!searchOpen) return;
    function onPointerDown(e: PointerEvent) {
      if (!searchBoxRef.current?.contains(e.target as Node)) setSearchOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown, true);
    return () => window.removeEventListener("pointerdown", onPointerDown, true);
  }, [searchOpen]);

  // Opening the editor onto no tabs at all would be a blank window with a search field, which is
  // the wrong first impression when scripts exist. Seeded once per opening — guarded by the ref so
  // closing the last tab on purpose is not immediately undone, the same trap the strategy panel's
  // own auto-open fell into.
  const seededTabsRef = useRef(false);
  useEffect(() => {
    if (!open) {
      seededTabsRef.current = false;
      return;
    }
    if (seededTabsRef.current) return;
    seededTabsRef.current = true;
    if (openScriptIds.length > 0 || scripts.length === 0) return;
    const preferred = activeScriptId !== null && scripts.some((s) => s.id === activeScriptId) ? activeScriptId : scripts[scripts.length - 1].id;
    openScript(preferred);
    // Runs on the open/close transition only; everything else it reads is deliberately a snapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /** Closing a tab discards its buffer, so a dirty one asks first. A clean one just closes —
   *  there is nothing to lose and nothing to warn about. */
  function requestCloseTab(s: ScriptDef) {
    if (isScriptDirty(s)) setClosingScriptId(s.id);
    else closeScript(s.id);
  }

  /** The window's own close (its ×, or Escape) asks first when any script still holds unsaved
   *  edits, and "Fermer sans enregistrer" then really discards them — the warning says they will
   *  be lost, so they must not quietly reappear the next time the editor opens. Ignored while one
   *  of this window's dialogs is up: Escape there closes the dialog, not the window behind it. */
  function requestCloseWindow() {
    if (closingWindow || closingScriptId !== null || modal !== null || fileModal !== null || docsOpen) return;
    if (unsavedScripts(scripts, drafts).length > 0) setClosingWindow(true);
    else onClose();
  }

  function discardAndCloseWindow() {
    for (const s of unsavedScripts(scripts, drafts)) setScriptDraft(s.id, null);
    setClosingWindow(false);
    onClose();
  }
  const [nameValue, setNameValue] = useState("");
  // Briefly swaps the Save button's own icon to a checkmark — same silent-action feedback
  // TemplateControls' own Save button gives (see its own `justSaved` doc).
  const [justSaved, setJustSaved] = useState(false);

  function flashSaved() {
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1200);
  }

  // Comparé sans casse, sans accents ni espaces (« Mon  INDICATEUR » = « mon indicateur ») — la même règle que les
  // outils de l'assistant : deux scripts qu'on ne distingue pas à l'œil ne peuvent pas coexister.
  const collidingScript =
    activeScript !== null && nameValue.trim() !== "" ? scripts.find((s) => s.id !== activeScript.id && indicatorNameKey(s.name) === indicatorNameKey(nameValue)) : undefined;
  const nameCollision = collidingScript !== undefined;

  function handleSaveAsClick() {
    if (!activeScript) return;
    setNameValue(activeScript.name);
    setModal("nameSaveAs");
  }

  function handleNameSubmit() {
    if (!activeScript) return;
    const trimmed = nameValue.trim();
    if (!trimmed || nameCollision) return;
    updateScript(activeScript.id, { name: trimmed, code: draft, files: draftFiles, named: true });
    setScriptDraft(activeScript.id, null);
    setModal(null);
    flashSaved();
  }

  // Ctrl/Cmd+S goes through this same function — see the effect below. A script that's never been
  // through the naming flow prompts for a name first (same "Untitled document" convention a text
  // editor's first save follows, see ScriptDef.named's own doc) instead of silently committing
  // under its auto-generated "Script N" name; every save after that just commits `code` in place.
  function handleSaveClick() {
    if (!activeScript) return;
    if (!activeScript.named) {
      setNameValue(activeScript.name);
      setModal("name");
      return;
    }
    updateScript(activeScript.id, { code: draft, files: draftFiles });
    setScriptDraft(activeScript.id, null);
    flashSaved();
  }

  // Same ref-indirection reasoning as TemplateControls' own identical shortcut (see its own doc) —
  // handleSaveClick/handleNameSubmit are fresh closures every render, so reading the latest one
  // through a ref lets this listener itself mount exactly once instead of re-attaching constantly.
  const saveShortcutRef = useRef(() => {});
  saveShortcutRef.current = () => {
    if (modal === "name" || modal === "nameSaveAs") handleNameSubmit();
    else handleSaveClick();
  };
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s") return;
      // Scoped to focus actually being inside this floating window — unlike TemplateControls' own
      // identical shortcut (always global, no gating needed there since only one thing in this
      // library ever claims Ctrl+S at a time), this window can be open *alongside* a chart header
      // that also owns Ctrl+S for its own templates (`showTemplates`); without this check, one
      // keypress would pop both "Enregistrer le script" and "Enregistrer le modèle" at once.
      if (!(document.activeElement instanceof Element) || !document.activeElement.closest(".lq-script-window")) return;
      e.preventDefault();
      saveShortcutRef.current();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // "Exécuter" runs immediately once a target is known (a workspace script that's already been
  // assigned one) — a workspace script that's *never* been run before either pauses for the picker
  // first, when there's an actual choice to make (exigence: "si plusieurs charts sont ouvertes, on
  // me demande sur laquelle exécuter"), or — a single-panel workspace, where `panelChoices` never
  // grows past one entry and the picker's own popover would never even open — is assigned that
  // one implicit target automatically instead, via the same single `updateScript` call `chooseTarget`
  // above uses (not a separate updateScript-then-runScript pair — same stale-closure hazard noted
  // on that function's own doc). Without this, a single-panel workspace's own script would stay
  // permanently unrouted: `targetPanelIndex` never gets set by anything else, so it can never reach
  // any panel's own `scripts` prop — "Exécuter" would look like it does nothing, and the script
  // would never appear in that panel's own "Mes scripts" either.
  // `codeOverride` lets "Exécuter la cellule" (see ScriptEditorCodeMirror.tsx's own doc on `@block`
  // cells) reuse this exact function — same target-picker flow, just a different code string —
  // instead of duplicating the targetPanelIndex/needsTargetChoice logic for a second trigger.
  function handleRunClick(codeOverride?: string) {
    if (!activeScript) return;
    const code = codeOverride ?? draft;
    if (activeScript.targetPanelIndex === undefined) {
      if (needsTargetChoice) {
        pendingRunCodeRef.current = codeOverride ?? null;
        setTargetPickerOpen(true);
        return;
      }
      updateScript(activeScript.id, {
        targetPanelIndex: panelChoices?.[0]?.index ?? 0,
        // Same reason as `runScript`'s own: a disabled script has no Worker to hear this.
        enabled: true,
        runRequestId: (activeScript.runRequestId ?? 0) + 1,
        runDraftCode: code,
        runDraftFiles: draftFiles,
      });
      return;
    }
    runScript(activeScript.id, code, draftFiles);
  }

  // One single updateScript call, not updateScript-then-runScript — each of those independently
  // reads the *same* stale `scripts` closure captured at this render, so calling them back to back
  // would have the second one's own `scripts.map(...)` silently discard the first one's own
  // targetPanelIndex change (confirmed as a real bug via Playwright — the target picker kept
  // reopening on every run because the choice never actually stuck). Setting the run trigger
  // fields directly here, inline, sidesteps needing a second commit entirely.
  function chooseTarget(index: number) {
    if (!activeScript) return;
    updateScript(activeScript.id, {
      targetPanelIndex: index,
      enabled: true,
      runRequestId: (activeScript.runRequestId ?? 0) + 1,
      runDraftCode: pendingRunCodeRef.current ?? draft,
      runDraftFiles: draftFiles,
    });
    pendingRunCodeRef.current = null;
    setTargetPickerOpen(false);
  }

  // Only the file selection resets when the tab changes; the buffer itself is per-script now and
  // survives being switched away from. `activeFile` is a name within one script, so carrying it to
  // the next tab would point at a file that script may not have.
  useEffect(() => {
    setActiveFile(null);
  }, [activeScriptId]);

  // Forwards this script's own "latest run result" into the editor's own notebook cell-output
  // feature — see ScriptEditorCodeMirrorHandle.applyRunResult's own doc for why this is a push from
  // the host rather than something onRunCell's own return value could carry: runScript here only
  // ever writes a trigger onto the ScriptDef itself (see this file's own handleRunClick), a
  // completely separate ScriptRunner picks it up and reports back through runOutputs — there's no
  // return value anywhere in that chain to await instead. A no-op whenever this component isn't
  // actually waiting on a cell run (a plain "Exécuter" run, or another script's own output changing).
  const activeOutputResult = activeScriptId ? runOutputs[activeScriptId]?.result : undefined;
  useEffect(() => {
    if (activeOutputResult) codeMirrorRef.current?.applyRunResult(activeOutputResult);
  }, [activeOutputResult]);

  if (!open) return null;

  const output = activeScriptId ? runOutputs[activeScriptId] : undefined;
  // Read off the editor's own draft, so the results panel appears as soon as `@quant` is typed —
  // the same immediacy the parameters list already has.
  const editorKind = analyzeScriptKind(editorValue).kind;
  const isQuant = editorKind === "quant";
  const isReport = editorKind === "report";
  const isDirty = activeScript !== null && isScriptDirty(activeScript);

  return (
    <ScriptEditorWindow
      onRequestDetach={onRequestDetach}
      detached={detached}
      open={open}
      onClose={requestCloseWindow}
      title={uiText("Éditeur de script", "Script editor", "Editor de scripts")}
      headerActions={
        <>
          <button
            type="button"
            className="lq-script-window__header-button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setDocsOpen(true)}
            aria-label={uiText("Documentation", "Documentation", "Documentación")}
            title={uiText("Documentation", "Documentation", "Documentación")}
          >
            <HelpIcon size={14} />
          </button>
          {/* Le manuel complet du langage, en texte : à relire hors du graphique ou à donner à une IA. */}
          <button
            type="button"
            className="lq-script-window__header-button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => void exportScriptingDocs()}
            aria-label={uiText("Exporter la documentation (texte)", "Export the documentation (text)", "Exportar la documentación (texto)")}
            title={uiText("Exporter la documentation du langage de script (fichier texte)", "Export the script language documentation (text file)", "Exportar la documentación del lenguaje de script (archivo de texto)")}
          >
            <FileIcon size={14} />
          </button>
        </>
      }
      toolbar={
        <>
          <div className="lq-script-editor-panel__tabs">
            {/* Open tabs only — a chart with twenty saved scripts is not twenty tabs. The rest are
                reached through the search field at the end of this strip. */}
            {openScriptIds.map((id) => scripts.find((s) => s.id === id)).map((s) =>
              s === undefined ? null : (
              <div
                key={s.id}
                className={[
                  "lq-script-editor-panel__tab",
                  s.id === activeScriptId && "lq-script-editor-panel__tab--active",
                  isScriptDirty(s) && "lq-script-editor-panel__tab--dirty",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => setActiveScriptId(s.id)}
              >
                <span className="lq-script-editor-panel__tab-name">{s.name}</span>
                {/* Unsaved edits, said twice over: a dot for the glance, and the accessible name
                    for anyone the dot never reaches. */}
                {isScriptDirty(s) && (
                  <span className="lq-script-editor-panel__tab-dirty" title={uiText("Modifications non enregistrées", "Unsaved changes", "Cambios sin guardar")}>
                    <span className="lq-visually-hidden">{uiText("Modifications non enregistrées", "Unsaved changes", "Cambios sin guardar")}</span>
                  </span>
                )}
                <button
                  type="button"
                  className="lq-script-editor-panel__tab-action"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleScriptEnabled(s.id);
                  }}
                  aria-label={s.enabled === false ? uiText("Activer ce script", "Enable this script", "Activar este script") : uiText("Désactiver ce script", "Disable this script", "Desactivar este script")}
                  title={s.enabled === false ? uiText("Activer ce script", "Enable this script", "Activar este script") : uiText("Désactiver ce script", "Disable this script", "Desactivar este script")}
                >
                  {s.enabled === false ? <EyeOffIcon size={12} /> : <EyeIcon size={12} />}
                </button>
                {/* Closes the tab, not the script. Deleting is a different, heavier action and
                    lives in the indicator picker, where what is being deleted is visible. */}
                <button
                  type="button"
                  className="lq-script-editor-panel__tab-action"
                  onClick={(e) => {
                    e.stopPropagation();
                    requestCloseTab(s);
                  }}
                  aria-label={uiText(`Fermer l'onglet ${s.name}`, `Close tab ${s.name}`, `Cerrar la pestaña ${s.name}`)}
                  title={uiText("Fermer l'onglet", "Close tab", "Cerrar la pestaña")}
                >
                  <CloseIcon size={11} />
                </button>
              </div>
              ),
            )}
            <button
              type="button"
              className="lq-script-editor-panel__add-tab"
              onClick={() => addScript(`Script ${scripts.length + 1}`, NEW_SCRIPT_CODE)}
              aria-label={uiText("Nouveau script", "New script", "Nuevo script")}
              title={uiText("Nouveau script", "New script", "Nuevo script")}
            >
              <PlusIcon size={14} />
            </button>
            <div className="lq-script-editor-panel__tab-search" ref={searchBoxRef}>
              <SearchIcon size={12} />
              <input
                type="search"
                value={search}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder={uiText("Rechercher un script…", "Search for a script…", "Buscar un script…")}
                aria-label={uiText("Rechercher un indicateur ou une stratégie déjà écrit", "Search for an indicator or strategy already written", "Buscar un indicador o una estrategia ya escritos")}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    // First Escape closes the list, a second clears the field — so dismissing the
                    // list never also throws away what was typed.
                    if (searchOpen) setSearchOpen(false);
                    else setSearch("");
                  }
                  // Enter opens the first match, so a search can be finished without the mouse.
                  if (e.key === "Enter" && searchResults[0]) {
                    openScript(searchResults[0].id);
                    setSearch("");
                    setSearchOpen(false);
                  }
                }}
              />
              {searchOpen && searchResults.length > 0 && (
                <ul className="lq-script-editor-panel__tab-search-results">
                  {searchResults.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => {
                          openScript(s.id);
                          setSearch("");
                          setSearchOpen(false);
                        }}
                      >
                        <span className="lq-script-editor-panel__tab-search-name">{s.name}</span>
                        {/* Says what will happen: an already-open script is focused, not duplicated. */}
                        {openScriptIds.includes(s.id) && <span className="lq-script-editor-panel__tab-search-hint">{uiText("ouvert", "open", "abierto")}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {searchOpen && searchResults.length === 0 && (
                <p className="lq-script-editor-panel__tab-search-empty">
                  {search.trim() === "" ? uiText("Aucun script enregistré.", "No saved script.", "Ningún script guardado.") : uiText("Aucun script à ce nom.", "No script with this name.", "Ningún script con este nombre.")}
                </p>
              )}
            </div>
          </div>

          {activeScript && (
            <div className="lq-script-editor-panel__toolbar">
              {/* The same script, two ways of looking at it — never two documents. Both views read
                  and write the one draft buffer, so this switch is safe to hit at any moment, mid
                  edit included; see `scriptGraph.ts` for the syntax that makes that true. */}
              <div className="lq-script-editor-panel__view-switch" role="group" aria-label={uiText("Mode d'édition", "Editing mode", "Modo de edición")}>
                <button
                  type="button"
                  className={["lq-script-editor-panel__view-option", !graphMode && "lq-script-editor-panel__view-option--active"]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => setGraphMode(false)}
                  aria-pressed={!graphMode}
                  title={uiText("Écrire le script en code", "Write the script as code", "Escribir el script en código")}
                >
                  <CodeIcon size={12} /> Code
                </button>
                <button
                  type="button"
                  className={["lq-script-editor-panel__view-option", graphMode && "lq-script-editor-panel__view-option--active"]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => setGraphMode(true)}
                  aria-pressed={graphMode}
                  title={uiText("Composer le script en blocs reliés entre eux", "Build the script from connected blocks", "Componer el script con bloques conectados")}
                >
                  <GridIcon size={12} /> No-code
                </button>
              </div>
              {/* Each button carries a modifier naming its action, so a theme can single one out —
                  the main action filled, say, or the toolbar reordered — without counting
                  children, which shift as soon as No-code hides two of them. No style of the kit
                  reads them. */}
              <button
                ref={runButtonRef}
                type="button"
                className="lq-script-editor-panel__toolbar-button lq-script-editor-panel__toolbar-button--run"
                onClick={() => handleRunClick()}
              >
                <PlayIcon size={13} /> {uiText("Exécuter", "Run", "Ejecutar")}
              </button>
              {!graphMode && (
                <button
                  type="button"
                  className="lq-script-editor-panel__toolbar-button lq-script-editor-panel__toolbar-button--run-cell"
                  onClick={() => codeMirrorRef.current?.runCurrentCell()}
                  title={uiText("Exécute le code depuis le début jusqu'à la fin de la cellule (@block) où se trouve le curseur (Maj+Entrée)", "Runs the code from the start to the end of the cell (@block) holding the cursor (Shift+Enter)", "Ejecuta el código desde el principio hasta el final de la celda (@block) donde está el cursor (Mayús+Intro)")}
                >
                  <PlayIcon size={13} /> {uiText("Exécuter la cellule", "Run cell", "Ejecutar la celda")}
                </button>
              )}
              {/* Ctrl+F opens the same panel, but a shortcut is not discoverable — and on the touch
                  layout there is no keyboard to press it on at all. */}
              {!graphMode && (
                <button
                  type="button"
                  className="lq-script-editor-panel__toolbar-button lq-script-editor-panel__toolbar-button--search"
                  onClick={() => codeMirrorRef.current?.openSearch()}
                  title={`${uiText("Rechercher et remplacer dans le script", "Find and replace in the script", "Buscar y reemplazar en el script")} (${shortcutLabel("F")})`}
                >
                  <SearchIcon size={13} /> {uiText("Rechercher", "Search", "Buscar")}
                </button>
              )}
              {needsTargetChoice && (
                <button
                  type="button"
                  className="lq-script-editor-panel__target-indicator"
                  onClick={() => setTargetPickerOpen(true)}
                  title={uiText("Changer la chart cible de ce script", "Change this script's target chart", "Cambiar el gráfico de destino de este script")}
                >
                  {uiText("Cible : ", "Target: ", "Destino: ")}{panelChoices?.find((c) => c.index === activeScript.targetPanelIndex)?.label ?? uiText("à choisir", "to choose", "por elegir")}
                  <ChevronDownIcon size={11} />
                </button>
              )}
              <Popover open={targetPickerOpen} onClose={() => setTargetPickerOpen(false)} anchorRef={runButtonRef} placement="bottom">
                <div className="lq-script-editor-panel__target-menu">
                  <div className="lq-script-editor-panel__target-menu-title">{uiText("Exécuter sur…", "Run on…", "Ejecutar en…")}</div>
                  {panelChoices?.map((choice) => (
                    <button
                      key={choice.index}
                      type="button"
                      className={[
                        "lq-script-editor-panel__target-option",
                        choice.index === activeScript.targetPanelIndex && "lq-script-editor-panel__target-option--selected",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                      onClick={() => chooseTarget(choice.index)}
                    >
                      {choice.label}
                    </button>
                  ))}
                </div>
              </Popover>
              <button
                type="button"
                className="lq-script-editor-panel__toolbar-button lq-script-editor-panel__toolbar-button--stop"
                onClick={() => stopScript(activeScript.id)}
                disabled={!output?.running}
              >
                <PauseIcon size={13} /> {uiText("Arrêter", "Stop", "Detener")}
              </button>
              <button
                type="button"
                className="lq-script-editor-panel__toolbar-button lq-script-editor-panel__toolbar-button--save"
                onClick={handleSaveClick}
                disabled={activeScript.named && !isDirty}
                title={`${uiText("Enregistrer", "Save", "Guardar")} (${shortcutLabel("S")})`}
              >
                {justSaved ? <CheckIcon size={13} /> : <SaveIcon size={13} />} {uiText("Enregistrer", "Save", "Guardar")}
              </button>
              {/* Always available, regardless of `named` — renames the script and saves the
                  current draft under that new name, distinct from the toolbar Save button above
                  (which only ever prompts once, on a script's very first save). */}
              <button
                type="button"
                className="lq-script-editor-panel__toolbar-button lq-script-editor-panel__toolbar-button--save-as"
                onClick={handleSaveAsClick}
                title={uiText("Enregistrer sous", "Save as", "Guardar como")}
              >
                {uiText("Enregistrer sous", "Save as", "Guardar como")}
              </button>
              <button
                type="button"
                className="lq-script-editor-panel__toolbar-button lq-script-editor-panel__toolbar-button--reset"
                onClick={() => setScriptDraft(activeScript.id, null)}
                disabled={!isDirty}
              >
                <RefreshIcon size={13} /> {uiText("Réinitialiser", "Reset", "Restablecer")}
              </button>
              <button
                type="button"
                className="lq-script-editor-panel__toolbar-button lq-script-editor-panel__toolbar-button--format"
                onClick={() => setFormatRequestId((n) => n + 1)}
              >
                {uiText("Format", "Format", "Formatear")}
              </button>
              {scriptVisibility &&
                (() => {
                  // Absent : public (voir `ScriptDef.visibility`) ; un « privé » gardé sans l'offre se lit « public ».
                  const isPrivate = activeScript.visibility === "private" && scriptVisibility.privateAllowed;
                  return (
                    <>
                      <button
                        ref={visibilityButtonRef}
                        type="button"
                        className={[
                          "lq-script-editor-panel__toolbar-button",
                          "lq-script-editor-panel__toolbar-button--visibility",
                          !scriptVisibility.privateAllowed && "lq-script-editor-panel__toolbar-button--locked",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        aria-pressed={isPrivate}
                        title={
                          isPrivate
                            ? uiText("Privé : visible par vous seul. Cliquer pour le rendre public.", "Private: visible to you only. Click to make it public.", "Privado: solo visible para ti. Haz clic para hacerlo público.")
                            : scriptVisibility.privateAllowed
                              ? uiText("Public : partagé avec les autres membres. Cliquer pour le rendre privé.", "Public: shared with the other members. Click to make it private.", "Público: compartido con los demás miembros. Haz clic para hacerlo privado.")
                              : uiText("Public : partagé avec les autres membres. Les scripts privés ne sont pas compris dans votre offre.", "Public: shared with the other members. Private scripts are not included in your plan.", "Público: compartido con los demás miembros. Los scripts privados no están incluidos en tu plan.")
                        }
                        onClick={() => {
                          if (!scriptVisibility.privateAllowed) {
                            setVisibilityLockOpen(true);
                            return;
                          }
                          updateScript(activeScript.id, { visibility: isPrivate ? "public" : "private" });
                        }}
                      >
                        {isPrivate ? <LockIcon size={13} /> : <UnlockIcon size={13} />} {isPrivate ? uiText("Privé", "Private", "Privado") : uiText("Public", "Public", "Público")}
                      </button>
                      <Popover open={visibilityLockOpen} onClose={() => setVisibilityLockOpen(false)} anchorRef={visibilityButtonRef} placement="bottom">
                        <div className="lq-script-editor-panel__target-menu lq-script-editor-panel__visibility-lock" role="dialog" aria-label={uiText("Scripts privés", "Private scripts", "Scripts privados")}>
                          <div className="lq-script-editor-panel__target-menu-title">
                            <LockIcon size={12} />{" "}
                            {uiText(
                              "Les scripts privés ne sont pas compris dans votre offre : vos scripts sont publics, visibles par les autres membres dans l'onglet « Communauté ».",
                              "Private scripts are not included in your plan: your scripts are public, visible to the other members in the “Community” tab.",
                              "Los scripts privados no están incluidos en tu plan: tus scripts son públicos, visibles para los demás miembros en la pestaña «Comunidad».",
                            )}
                          </div>
                          {(scriptVisibility.upgradeHref || scriptVisibility.onUpgrade) && (
                            <a
                              className="lq-script-editor-panel__target-option"
                              href={scriptVisibility.upgradeHref ?? "#"}
                              onClick={(e) => {
                                if (scriptVisibility.onUpgrade) {
                                  e.preventDefault();
                                  scriptVisibility.onUpgrade();
                                }
                                setVisibilityLockOpen(false);
                              }}
                            >
                              {uiText("Voir les offres", "See the plans", "Ver los planes")}
                            </a>
                          )}
                        </div>
                      </Popover>
                    </>
                  );
                })()}
              {output?.running && <span className="lq-script-editor-panel__status">{uiText("Exécution…", "Running…", "Ejecutando…")}</span>}
            </div>
          )}
        </>
      }
    >
      {activeScript ? (
        <div className="lq-script-editor-panel__body">
          <div className="lq-script-editor-panel__main">
            <ScriptFileTabs
              files={draftFiles}
              activeFile={activeFile}
              onSelect={setActiveFile}
              onRename={(name) => {
                setFileNameValue(name);
                setFileModal({ mode: "rename", target: name });
              }}
              onRemove={removeFile}
              onAdd={() => {
                setFileNameValue("");
                setFileModal({ mode: "add", target: null });
              }}
            />
            <Suspense fallback={<div className="lq-script-editor-panel__loading">{uiText("Chargement de l'éditeur…", "Loading the editor…", "Cargando el editor…")}</div>}>
              {graphMode ? (
                <ScriptGraphEditor
                  code={editorValue}
                  onChange={setEditorValue}
                  onRunBlock={(code) => handleRunClick(code)}
                  running={output?.running}
                  // The block editor is the very same component the code view uses — same
                  // highlighting, same completions over the script API — just pointed at one
                  // block's body instead of the whole file. Keyed by block so switching selection
                  // doesn't carry one block's undo history into another's code.
                  renderBodyEditor={(value, onChange, blockId) => (
                    <LazyScriptEditorCodeMirror
                      key={`${activeFile ?? "__entry__"}:${blockId}`}
                      value={value}
                      onChange={onChange}
                      error={null}
                      formatRequestId={formatRequestId}
                      previewData={previewData}
                    />
                  )}
                />
              ) : (
                <LazyScriptEditorCodeMirror
                  ref={codeMirrorRef}
                  key={activeFile ?? "__entry__"}
                  value={editorValue}
                  onChange={setEditorValue}
                  error={output?.result?.error ?? null}
                  formatRequestId={formatRequestId}
                  onRunCell={(code) => handleRunClick(code)}
                  previewData={previewData}
                />
              )}
            </Suspense>
            {output?.result?.error && <ScriptErrorPanel error={output.result.error} />}
            {output?.result?.logs && output.result.logs.some((line) => !isCellInstrumentationLog(line)) && (
              <div className="lq-script-editor-panel__console">
                {output.result.logs
                  .filter((line) => !isCellInstrumentationLog(line))
                  .map((line, i) => (
                    <div key={i} className="lq-script-editor-panel__console-line">
                      {line}
                    </div>
                  ))}
              </div>
            )}
          </div>
          <div className="lq-script-editor-panel__side">
            {/* A `@quant` analysis has no pane and no overlay to show its findings in — this is
                where they land instead, beside the code that produced them. Rendered on the
                decorator alone, not on there being a result: an analysis that has never been run
                still says so here rather than leaving the author wondering where its output goes. */}
            {isReport && <ReportPanel report={output?.result?.report ?? null} />}
            {isQuant && activeScript && (
              <QuantResultsPanel
                result={output?.result?.quant ?? null}
                savedRuns={activeScript.quantRuns ?? []}
                onSave={(rows, ranAt) => saveQuantRun(activeScript.id, rows, ranAt)}
                onRemoveSaved={(runId) => removeQuantRun(activeScript.id, runId)}
              />
            )}
            {/* Read off the *draft*, not the saved `code` — a parameter appears in this list as
                soon as its declaration is typed, without needing a save or a run first. */}
            <section className="lq-script-editor-panel__params">
              <div className="lq-script-editor-panel__params-header">
                <h3 className="lq-script-editor-panel__params-title">{uiText("Paramètres", "Parameters", "Parámetros")}</h3>
                {scriptParams.length > 0 && (
                  <button
                    type="button"
                    className="lq-script-editor-panel__params-reset"
                    onClick={() => resetScriptParamValues(activeScript.id)}
                    title={uiText("Revenir aux valeurs par défaut écrites dans le code", "Go back to the default values written in the code", "Volver a los valores por defecto escritos en el código")}
                  >
                    {uiText("Réinitialiser", "Reset", "Restablecer")}
                  </button>
                )}
              </div>
              <ScriptParamsFields
                params={scriptParams}
                values={activeScript.paramValues}
                onChange={(name, value) => setScriptParamValue(activeScript.id, name, value)}
              />
            </section>
          </div>
        </div>
      ) : (
        <div className="lq-script-editor-panel__empty">{uiText("Aucun script — cliquez sur « + » pour en créer un.", "No script — click “+” to create one.", "Ningún script: haz clic en «+» para crear uno.")}</div>
      )}
      {/* The script's kind is the entry's, not that of whichever module file is open. */}
      {activeScript && <ScriptEditorStatusBar kind={analyzeScriptKind(draft).kind} output={output} />}
      <ScriptDocumentationModal
        open={docsOpen && docsWindow === null}
        onClose={() => setDocsOpen(false)}
        onRequestDetach={detachDocs}
        onAskDocs={onAskScriptDocs}
        askDocsNotice={askScriptDocsNotice}
      />

      {docsWindow !== null && (
        <DetachedWindow
          target={docsWindow}
          title={uiText("Documentation de l'éditeur de script", "Script editor documentation", "Documentación del editor de scripts")}
          // The editor is portaled to document.body, so it has no `.lq-root` ancestor to inherit a
          // theme from — the app's own scope is looked up directly instead.
          themeSource={document.querySelector(".lq-root") as HTMLElement | null}
          onClose={() => setDocsWindow(null)}
        >
          <ScriptDocumentationModal open onClose={() => setDocsWindow(null)} detached onAskDocs={onAskScriptDocs} askDocsNotice={askScriptDocsNotice} />
        </DetachedWindow>
      )}

      {fileModal && (
        <Modal
          open
          onClose={() => setFileModal(null)}
          title={fileModal.mode === "add" ? uiText("Nouveau fichier", "New file", "Nuevo archivo") : uiText("Renommer le fichier", "Rename the file", "Renombrar el archivo")}
          footer={
            <div className="lq-chart__edit-drawing-footer">
              <button type="button" className="lq-chart__reset-button" onClick={() => setFileModal(null)}>
                {uiText("Annuler", "Cancel", "Cancelar")}
              </button>
              <button
                type="button"
                className="lq-chart__confirm-button"
                onClick={submitFileName}
                disabled={normalizedFileName === "" || fileNameCollision}
              >
                {fileModal.mode === "add" ? uiText("Créer", "Create", "Crear") : uiText("Renommer", "Rename", "Renombrar")}
              </button>
            </div>
          }
        >
          <Input
            label={uiText("Nom du fichier", "File name", "Nombre del archivo")}
            value={fileNameValue}
            onChange={(e) => setFileNameValue(e.target.value)}
            placeholder={uiText("Ex. niveaux", "E.g. levels", "Ej. niveles")}
            autoFocus
            error={fileNameCollision ? uiText("Un fichier porte déjà ce nom.", "A file already has this name.", "Ya existe un archivo con este nombre.") : undefined}
            onKeyDown={(e) => {
              if (e.key === "Enter") submitFileName();
            }}
          />
          {/* The exact line to paste into the entry file — the name typed here is only useful
              once it is the string in an import, so it is shown as one. */}
          {normalizedFileName !== "" && !fileNameCollision && (
            <p className="lq-script-editor-panel__file-hint">
              <code>{`import { … } from "./${normalizedFileName}";`}</code>
            </p>
          )}
        </Modal>
      )}

      {closingScript !== null && (
        <Modal
          open
          onClose={() => setClosingScriptId(null)}
          title={uiText("Script non enregistré", "Unsaved script", "Script sin guardar")}
          footer={
            <div className="lq-chart__edit-drawing-footer">
              <button type="button" className="lq-chart__reset-button" onClick={() => setClosingScriptId(null)}>
                {uiText("Annuler", "Cancel", "Cancelar")}
              </button>
              {/* Only for a script that already has a name: a first save has to ask for one, which
                  is a prompt of its own and not something to run from inside this one. */}
              {closingScript.named && (
                <button
                  type="button"
                  className="lq-chart__reset-button"
                  onClick={() => {
                    const d = drafts[closingScript.id];
                    if (d) updateScript(closingScript.id, { code: d.code, files: d.files });
                    closeScript(closingScript.id);
                    setClosingScriptId(null);
                  }}
                >
                  {uiText("Enregistrer et fermer", "Save and close", "Guardar y cerrar")}
                </button>
              )}
              <button
                type="button"
                className="lq-chart__confirm-button"
                onClick={() => {
                  closeScript(closingScript.id);
                  setClosingScriptId(null);
                }}
              >
                {uiText("Fermer sans enregistrer", "Close without saving", "Cerrar sin guardar")}
              </button>
            </div>
          }
        >
          <p className="lq-script-editor-panel__confirm-text">
            {uiText(
              `« ${closingScript.name} » a des modifications qui n'ont pas été enregistrées. Voulez-vous vraiment le fermer ? Les modifications seront perdues.`,
              `“${closingScript.name}” has unsaved changes. Do you really want to close it? The changes will be lost.`,
              `«${closingScript.name}» tiene cambios sin guardar. ¿Seguro que quieres cerrarlo? Los cambios se perderán.`,
            )}
          </p>
        </Modal>
      )}

      {closingWindow && windowUnsaved.length > 0 && (
        <Modal
          open
          onClose={() => setClosingWindow(false)}
          title={uiText("Fermer l'éditeur ?", "Close the editor?", "¿Cerrar el editor?")}
          footer={
            <div className="lq-chart__edit-drawing-footer">
              <button type="button" className="lq-chart__reset-button" onClick={() => setClosingWindow(false)}>
                {uiText("Annuler", "Cancel", "Cancelar")}
              </button>
              <button type="button" className="lq-chart__confirm-button" onClick={discardAndCloseWindow}>
                {uiText("Fermer sans enregistrer", "Close without saving", "Cerrar sin guardar")}
              </button>
            </div>
          }
        >
          <p className="lq-script-editor-panel__confirm-text">
            {windowUnsaved.length === 1
              ? uiText(
                  `« ${windowUnsaved[0].name} » a des modifications qui n'ont pas été enregistrées.`,
                  `“${windowUnsaved[0].name}” has unsaved changes.`,
                  `«${windowUnsaved[0].name}» tiene cambios sin guardar.`,
                )
              : uiText(
                  `${windowUnsaved.length} scripts ont des modifications qui n'ont pas été enregistrées : ${windowUnsaved.map((s) => `« ${s.name} »`).join(", ")}.`,
                  `${windowUnsaved.length} scripts have unsaved changes: ${windowUnsaved.map((s) => `“${s.name}”`).join(", ")}.`,
                  `${windowUnsaved.length} scripts tienen cambios sin guardar: ${windowUnsaved.map((s) => `«${s.name}»`).join(", ")}.`,
                )}{" "}
            {uiText(
              "Voulez-vous vraiment fermer l'éditeur ? Les modifications seront perdues.",
              "Do you really want to close the editor? The changes will be lost.",
              "¿Seguro que quieres cerrar el editor? Los cambios se perderán.",
            )}
          </p>
        </Modal>
      )}

      {(modal === "name" || modal === "nameSaveAs") && (
        <Modal
          open
          onClose={() => setModal(null)}
          title={modal === "nameSaveAs" ? uiText("Enregistrer sous", "Save as", "Guardar como") : uiText("Enregistrer le script", "Save the script", "Guardar el script")}
          footer={
            <div className="lq-chart__edit-drawing-footer">
              <button type="button" className="lq-chart__reset-button" onClick={() => setModal(null)}>
                {uiText("Annuler", "Cancel", "Cancelar")}
              </button>
              <button type="button" className="lq-chart__confirm-button" onClick={handleNameSubmit} disabled={!nameValue.trim() || nameCollision}>
                {uiText("Enregistrer", "Save", "Guardar")}
              </button>
            </div>
          }
        >
          <Input
            label={uiText("Nom du script", "Script name", "Nombre del script")}
            value={nameValue}
            onChange={(e) => setNameValue(e.target.value)}
            placeholder={uiText("Ex. Momentum Score", "E.g. Momentum Score", "Ej. Momentum Score")}
            autoFocus
            error={
              collidingScript
                ? uiText(
                    `Un script nommé « ${collidingScript.name} » existe déjà : ouvrez-le pour le modifier, ou choisissez un autre nom.`,
                    `A script named “${collidingScript.name}” already exists: open it to edit it, or choose another name.`,
                    `Ya existe un script llamado «${collidingScript.name}»: ábrelo para modificarlo o elige otro nombre.`,
                  )
                : undefined
            }
            onKeyDown={(e) => {
              if (e.key === "Enter" && !nameCollision) handleNameSubmit();
            }}
          />
        </Modal>
      )}
    </ScriptEditorWindow>
  );
}

/** « 1 courbe », « 3 courbes » — le singulier vaut aussi pour zéro, comme on l'écrit en français. */
function countLabel(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? "s" : ""}`;
}

/** Même compte en anglais : le pluriel commence à zéro (« 0 curves »). */
function countLabelEn(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/** Ce que la barre d'état dit de la dernière exécution du script ouvert. */
function describeLastRun(output: ScriptRunOutput | undefined, kind: ScriptKind): { tone: "idle" | "running" | "ok" | "error"; text: string } {
  if (output?.running) return { tone: "running", text: uiText("Exécution…", "Running…", "Ejecutando…") };
  const result = output?.result;
  if (!result) return { tone: "idle", text: uiText("Pas encore exécuté", "Not run yet", "Aún no ejecutado") };
  if (result.error) {
    return { tone: "error", text: result.error.line !== undefined ? uiText(`Erreur ligne ${result.error.line}`, `Error on line ${result.error.line}`, `Error en la línea ${result.error.line}`) : uiText("Erreur à l'exécution", "Runtime error", "Error de ejecución") };
  }
  // Ce que l'exécution a produit, dans l'unité de ce genre de script : des courbes pour ce qui
  // dessine, des symboles pour une analyse `@quant` ; un `@report` n'a qu'un document, rien à compter.
  const count = kind === "quant" ? (result.quant?.rows.length ?? 0) : result.panes.reduce((total, pane) => total + pane.series.length, 0);
  const produced =
    kind === "report"
      ? null
      : uiText(
          countLabel(count, kind === "quant" ? "symbole" : "courbe"),
          countLabelEn(count, kind === "quant" ? "symbol" : "curve"),
          countLabelEn(count, kind === "quant" ? "símbolo" : "curva"),
        );
  const done = uiText("Exécuté sans erreur", "Ran without errors", "Ejecutado sin errores");
  return { tone: "ok", text: produced === null ? done : `${done} · ${produced}` };
}

/** La ligne d'état sous l'éditeur : le genre du script à gauche (`@indicator · JavaScript`), l'issue
 *  de sa dernière exécution à droite (« Exécuté sans erreur · 3 courbes », « Erreur ligne 12 »).
 *
 *  Rendue toujours, montrée seulement si le thème la demande : `display` lit
 *  `--lq-script-statusbar-display`, qui vaut `none` faute d'être posée. Le thème e-ink garde ainsi
 *  exactement la mise en page qu'il avait — l'exécution en cours s'y lit déjà dans la barre d'outils,
 *  l'erreur dans son propre panneau — et un thème qui veut cette ligne la pose d'une variable, sans
 *  composant à envelopper. */
function ScriptEditorStatusBar({ kind, output }: { kind: ScriptKind; output: ScriptRunOutput | undefined }) {
  const run = describeLastRun(output, kind);
  return (
    <div className="lq-script-editor-panel__statusbar">
      <span className="lq-script-editor-panel__statusbar-kind">@{kind} · JavaScript</span>
      <span
        className={`lq-script-editor-panel__statusbar-run lq-script-editor-panel__statusbar-run--${run.tone}`}
        role="status"
      >
        {run.tone === "ok" && <CheckIcon size={12} />}
        {run.tone === "error" && <CloseIcon size={11} />}
        {run.text}
      </span>
    </div>
  );
}

/** Télécharge le manuel du langage de script (le même texte que celui donné à l'assistant) en fichier texte. */
async function exportScriptingDocs(): Promise<void> {
  const text = await loadScriptingPrompt().catch(() => null);
  if (!text) return;
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "documentation-langage-de-script.txt";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
