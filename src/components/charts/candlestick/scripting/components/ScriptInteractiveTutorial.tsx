import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { CandlestickChart } from "../../../CandlestickChart";
import { ScriptTableOverlay } from "../../components/ScriptTableOverlay";
import { ScriptXYChart } from "./ScriptXYChart";
import { PlayIcon, PauseIcon, RefreshIcon, ChevronLeftIcon, ChevronRightIcon } from "../../../../icons";
import { useScriptEngine } from "../hooks/useScriptEngine";
import { scriptIndicatorToChartIndicator } from "../scriptIndicatorToChartIndicator";
import { getScriptTutorialTracks } from "../scriptTutorialSteps";
import { uiText } from "../../uiText";
import { SCRIPT_TUTORIAL_DATA } from "../scriptTutorialSampleData";
import { SCRIPT_DIAGRAM_REGISTRY } from "../scriptDiagramRegistry";
import { isCellInstrumentationLog } from "../scriptCellSentinels";
import { ScriptErrorPanel } from "./ScriptErrorPanel";
import type { ScriptEditorCodeMirrorHandle } from "./ScriptEditorCodeMirror";
import "./ScriptInteractiveTutorial.css";
import { withScriptParams } from "../prepareScriptCode";
import { DEFAULT_STRATEGY_SETTINGS } from "../../interfaces/StrategySettings.interface";

const LazyScriptEditorCodeMirror = lazy(() =>
  import("./ScriptEditorCodeMirror").then((m) => ({ default: m.ScriptEditorCodeMirror }))
);

/** The documentation's own "learn by doing" mode (exigence : « je veux un mode test live sur la
 *  documentation, comme un prof qui me dis fais ci fais ca, et je vois la chart qui se met à jour »,
 *  modelled on learngitbranching.js.org) — a step-by-step walkthrough where each step's code is
 *  editable and runnable right here, against a small fixed demo dataset, with a real chart reflecting
 *  the result live. Deliberately bypasses the public `CandlestickChart` `scripts`/`onScriptsChange`
 *  pathway (the one a real host app would use) in favor of a *direct* `useScriptEngine` call: that
 *  public pathway's own `defaultIndicators`/`defaultDrawings` are uncontrolled (seeded once, never
 *  resynced — confirmed in `usePaneLayout.ts`) and its only output channel is `onScriptAlert`, with no
 *  way at all to read back `result.error`/`result.logs` — both of which this tutorial needs constantly,
 *  since a learner *will* type typos. Calling the engine directly gives full access to that, at the
 *  cost of having to `key`-remount `<CandlestickChart>` on every successful run to push its own fresh
 *  `defaultIndicators`/`defaultDrawings` in (the only way to update an intentionally-uncontrolled prop
 *  from outside) — skipped on an *error* run so a typo never wipes the last good preview, mirroring
 *  `useScriptEngine`'s own "don't erase good output over a transient failure" stance. `plot.table`
 *  output (`engine.scriptTable`) doesn't have this problem at all — it was never a
 *  `CandlestickChart` prop to begin with (only ever reachable via the real `scripts` pathway this
 *  component already avoids), so `ScriptTableOverlay` is mounted directly here instead, a plain
 *  sibling of the preview chart fed straight from the same engine instance. `plot.xy(...)` output
 *  (`engine.result?.xyCharts`) is the same story one level further: it was never a `CandlestickChart`
 *  concept at all (see `ScriptXYChart.tsx`'s own doc — normally only ever shown inline as a
 *  notebook cell's own output), so it's rendered directly off the raw run result here too, stacked
 *  below the preview chart rather than overlaid on it (unlike the table, an X/Y chart has its own
 *  axes and doesn't read as "on top of price" the way a corner-anchored table does). */
export function ScriptInteractiveTutorial() {
  const tracks = getScriptTutorialTracks();
  const [trackIndex, setTrackIndex] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState(tracks[0].steps[0].code ?? "");
  const [runVersion, setRunVersion] = useState(0);
  const codeMirrorRef = useRef<ScriptEditorCodeMirrorHandle>(null);

  const track = tracks[trackIndex];
  const steps = track.steps;
  const step = steps[stepIndex];
  const isLastStep = stepIndex === steps.length - 1;
  const Diagram = step.diagramKey ? SCRIPT_DIAGRAM_REGISTRY[step.diagramKey] : undefined;
  // Most steps share the default daily-spaced dataset; the multi-timeframe steps override it with
  // real intraday bars (see ScriptTutorialStep.data's own doc) so market.resample(...) has
  // something meaningful to aggregate.
  const stepData = step.data ?? SCRIPT_TUTORIAL_DATA;
  // Strategy settings unconditionally: a tutorial step is edited live, so what the reader is about
  // to run is whatever they just typed — including a `@strategy` they were invited to write. The
  // engine only builds `strategy.*` when handed settings, and withholding them here would fail the
  // very step that teaches it.
  const engine = useScriptEngine("tutorial-preview", stepData, [], undefined, false, [], null, undefined, DEFAULT_STRATEGY_SETTINGS);

  function switchTrack(index: number) {
    setTrackIndex(index);
    setStepIndex(0);
  }

  // Loads the new step's own canonical code and runs it immediately — the reader sees the "expected"
  // result the instant they arrive on a step, before touching anything, exactly like clicking
  // "Exécuter" themselves. Keyed on `[trackIndex, stepIndex]` (not `engine`/`step` — see
  // `useScriptEngine.ts`'s own identical-shaped real-time effect for the same reasoning): a step's own
  // code never changes at runtime, so there's nothing else this should ever re-fire on. Both indices
  // are listed (not just `stepIndex`) because switching track can land back on step index 0 — the
  // same index as whichever step the reader left the previous track on — which wouldn't otherwise
  // register as a change. Fires on mount too (an effect always runs once for its own dependency's
  // initial value), which is exactly what seeds step 1's own first plot without a separate
  // mount-only effect.
  useEffect(() => {
    setDraft(step.code ?? "");
    if (step.code) engine.run(withScriptParams(step.code, undefined));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackIndex, stepIndex]);

  // Remounts the preview chart only on a *successful* run — its own `defaultIndicators`/
  // `defaultDrawings` are uncontrolled (see this component's own top doc), so a fresh `key` is the
  // only way to push new script output in. An error run intentionally does *not* bump this: the
  // engine itself keeps `scriptIndicators`/`scriptDrawings` at their last good value while broken, so
  // remounting here would only reset the preview's zoom/pan for a run that produced nothing new.
  useEffect(() => {
    if (engine.result && !engine.result.error) setRunVersion((v) => v + 1);
  }, [engine.result]);

  // Forwards this component's own "latest run result" into the editor's own notebook cell-output
  // feature — see ScriptEditorCodeMirrorHandle.applyRunResult's own doc for why this is a push from
  // the host rather than something onRunCell's own return value could carry (this host's own
  // engine.run does resolve with it directly, but ScriptEditorPanel.tsx's own onRunCell can't, so
  // both hosts push the same way rather than having two different wiring shapes). A no-op whenever
  // this component isn't actually waiting on a cell run (the auto-run on step arrival above, or the
  // toolbar's own full-script "Exécuter").
  useEffect(() => {
    if (engine.result) codeMirrorRef.current?.applyRunResult(engine.result);
  }, [engine.result]);

  const chartIndicators = useMemo(
    () => engine.scriptIndicators.map(scriptIndicatorToChartIndicator),
    [engine.scriptIndicators]
  );

  return (
    <div className="lq-script-tutorial">
      <div className="lq-script-tutorial__instructions">
        <div className="lq-script-tutorial__tracks-nav">
          {tracks.map((t, i) => (
            <button
              key={t.id}
              type="button"
              className={["lq-script-tutorial__track-tab", i === trackIndex && "lq-script-tutorial__track-tab--active"]
                .filter(Boolean)
                .join(" ")}
              onClick={() => switchTrack(i)}
            >
              {t.title}
            </button>
          ))}
        </div>
        <div className="lq-script-tutorial__steps-nav">
          {steps.map((s, i) => (
            <button
              key={s.id}
              type="button"
              className={["lq-script-tutorial__step-pill", i === stepIndex && "lq-script-tutorial__step-pill--active"]
                .filter(Boolean)
                .join(" ")}
              onClick={() => setStepIndex(i)}
              title={s.title}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <h4 className="lq-script-tutorial__step-title">{step.title}</h4>
        {step.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {Diagram && <Diagram />}
        {step.list && (
          <ul>
            {step.list.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        )}
        {isLastStep && (
          <button type="button" className="lq-script-tutorial__restart" onClick={() => setStepIndex(0)}>
            <RefreshIcon size={13} /> {uiText("Recommencer le tutoriel", "Restart the tutorial", "Reiniciar el tutorial")}
          </button>
        )}
        <div className="lq-script-tutorial__pager">
          <button type="button" onClick={() => setStepIndex((i) => Math.max(0, i - 1))} disabled={stepIndex === 0}>
            <ChevronLeftIcon size={13} /> {uiText("Précédent", "Previous", "Anterior")}
          </button>
          <span className="lq-script-tutorial__pager-count">
            {uiText("Étape", "Step", "Paso")} {stepIndex + 1} / {steps.length}
          </span>
          <button
            type="button"
            onClick={() => setStepIndex((i) => Math.min(steps.length - 1, i + 1))}
            disabled={isLastStep}
          >
            {uiText("Suivant", "Next", "Siguiente")} <ChevronRightIcon size={13} />
          </button>
        </div>
      </div>

      {step.code !== undefined && (
        <div className="lq-script-tutorial__workspace">
          <div className="lq-script-tutorial__editor">
            <div className="lq-script-tutorial__toolbar">
              <button type="button" className="lq-script-tutorial__toolbar-button" onClick={() => engine.run(withScriptParams(draft, undefined))}>
                <PlayIcon size={13} /> {uiText("Exécuter", "Run", "Ejecutar")}
              </button>
              <button
                type="button"
                className="lq-script-tutorial__toolbar-button"
                onClick={() => codeMirrorRef.current?.runCurrentCell()}
                title={uiText(
                  "Exécute depuis le début jusqu'à la fin de la cellule (@block) où se trouve le curseur (Maj+Entrée)",
                  "Runs from the start to the end of the cell (@block) the cursor is in (Shift+Enter)",
                  "Ejecuta desde el principio hasta el final de la celda (@block) donde está el cursor (Mayús+Intro)",
                )}
              >
                <PlayIcon size={13} /> {uiText("Exécuter la cellule", "Run cell", "Ejecutar la celda")}
              </button>
              <button
                type="button"
                className="lq-script-tutorial__toolbar-button"
                onClick={() => engine.stop()}
                disabled={!engine.running}
              >
                <PauseIcon size={13} /> {uiText("Arrêter", "Stop", "Detener")}
              </button>
              <button
                type="button"
                className="lq-script-tutorial__toolbar-button"
                onClick={() => setDraft(step.code ?? "")}
                disabled={draft === step.code}
              >
                <RefreshIcon size={13} /> {uiText("Réinitialiser", "Reset", "Restablecer")}
              </button>
              {engine.running && <span className="lq-script-tutorial__status">{uiText("Exécution…", "Running…", "Ejecutando…")}</span>}
            </div>
            <Suspense fallback={<div className="lq-script-tutorial__loading">{uiText("Chargement de l'éditeur…", "Loading the editor…", "Cargando el editor…")}</div>}>
              <LazyScriptEditorCodeMirror
                ref={codeMirrorRef}
                value={draft}
                onChange={setDraft}
                error={engine.result?.error ?? null}
                onRunCell={(code) => engine.run(withScriptParams(code, undefined))}
                previewData={stepData}
              />
            </Suspense>
            {engine.result?.error && <ScriptErrorPanel error={engine.result.error} />}
            {engine.result?.logs && engine.result.logs.some((line) => !isCellInstrumentationLog(line)) && (
              <div className="lq-script-tutorial__console">
                {engine.result.logs
                  .filter((line) => !isCellInstrumentationLog(line))
                  .map((line, i) => (
                    <div key={i} className="lq-script-tutorial__console-line">
                      {line}
                    </div>
                  ))}
              </div>
            )}
          </div>
          <div className="lq-script-tutorial__preview">
            <CandlestickChart
              key={runVersion}
              data={stepData}
              defaultIndicators={chartIndicators}
              defaultDrawings={engine.scriptDrawings}
              height={320}
              zoomable
              symbol={uiText("Démo", "Demo", "Demo")}
            />
            {engine.scriptTable && <ScriptTableOverlay tables={[engine.scriptTable]} />}
          </div>
          {engine.result?.xyCharts.map((chart) => (
            <div key={chart.name} className="lq-script-tutorial__xy-chart">
              <ScriptXYChart chart={chart} height={200} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
