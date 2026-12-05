import { ColorPicker } from "../../../forms/ColorPicker";
import { DEFAULT_REGRESSION_LOWER_DEV, DEFAULT_REGRESSION_UPPER_DEV, REGRESSION_SOURCES, type RegressionSource } from "../regressionTrend";
import { CHANNEL_MARGIN_TYPES, DEFAULT_CHANNEL_MARGIN_PCT, MAX_CHANNEL_MARGIN_PCT, MIN_CHANNEL_MARGIN_PCT, clampChannelMarginPct } from "../channelMargin";
import { Modal } from "../../../primitives/Modal";
import { Tabs } from "../../../primitives/Tabs";
import { Input } from "../../../forms/Input";
import { InputNumber } from "../../../forms/InputNumber";
import { Checkbox } from "../../../forms/Checkbox";
import { PATTERN_LABEL_TYPES, PATTERN_TARGET_TYPES, targetProjectionOn } from "../patternTargets";
import { PATTERN_CONTEXT_TYPES } from "../patternContext";
import { Select } from "../../../forms/Select";
import { DatePicker } from "../../../forms/DatePicker";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import type { DataPoint } from "../interfaces/DataPoint.interface";
import type { DrawingToolType } from "../interfaces/DrawingToolType.interface";
import { drawingLabel, drawingNoun, MULTI_POINT_TOOLS } from "../drawingCatalog";
import { allPointsOf, round4, effectiveExtendOf } from "../drawingGeometry";
import { contrastingTextColor, toDateInputValue, fromDateInputValue } from "../formatting";
import { fillColorField, PALE_GREEN, PALE_NEUTRAL, PALE_RED } from "../drawingFills";
import { CHART_DISPLAY_MODES } from "../chartModes";
import { TABLE_DEFAULT_ROWS, TABLE_DEFAULT_COLS, EMOJI_DEFAULT_SIZE } from "../constants";
import { styleOf, toolKeyOf, withStyle, type DrawingStylesApi } from "../drawingStylePresets";
import { SaveStyleField } from "./DrawingStylesMenu";

// Same catalog the main chart's own display-mode menu offers (see ChartHeader).
const OVERLAY_DISPLAY_MODE_OPTIONS = CHART_DISPLAY_MODES.map((m) => ({ value: m.mode, label: m.label }));

/** Le jour choisi dans le calendrier, à l'heure du point d'origine (un dessin intrajournalier garde sa bougie). */
function keepTimeOf(picked: Date, original: Date): Date {
  const next = new Date(picked);
  next.setHours(original.getHours(), original.getMinutes(), original.getSeconds(), original.getMilliseconds());
  return next;
}

export interface DrawingEditModalProps {
  /** Nom affiché d'une unité de temps (« 1hour » → « 1 heure »). */
  timeframeLabelOf?: (timeframe: string) => string;
  draft: TrendLineDrawing | null;
  setDraft: (d: TrendLineDrawing) => void;
  editModalTab: "coords" | "text" | "style";
  setEditModalTab: (tab: "coords" | "text" | "style") => void;
  closeEditModal: () => void;
  saveEditModal: () => void;
  deleteEditingDrawing: () => void;
  duplicateEditingDrawing: () => void;
  valueAxisLabel: (valueAxis: string | undefined) => string;
  /** The same theme-accent color a drawing with no explicit `color` actually renders in on
   *  canvas (see useDefaultDrawingColor) — seeds the color pickers below so they show what's
   *  really drawn instead of a color that only matches one particular theme. */
  defaultColor: string;
  /** Couleurs de hausse et de baisse réellement tracées pour la série principale (sa couleur
   *  personnalisée, sinon celle du thème) : valeurs par défaut des bougies d'un symbole comparé. */
  defaultUpColor?: string;
  defaultDownColor?: string;
  /** Styles enregistrés (« types de lignes ») : choisir, appliquer au brouillon, enregistrer. */
  drawingStyles?: DrawingStylesApi;
}

/** The "Modifier la ligne" / "Paramètres — <symbol>" modal opened by double-clicking a drawing —
 *  three tabs (Coordonnées/Texte/Style, or Style alone for a symbolOverlay, which has no
 *  meaningful coordinates or text label of its own). Purely a `draft` editor: every field reads
 *  and writes `draft` directly, nothing here touches `drawings` itself until `saveEditModal`. */
/** Le dessin sans une de ses couleurs : il reprend celle par défaut (bouton « Réinitialiser » du sélecteur). */
function withoutKey<T extends object>(obj: T, key: keyof T): T {
  const out = { ...obj };
  delete out[key];
  return out;
}

export function DrawingEditModal({
  draft,
  timeframeLabelOf,
  setDraft,
  editModalTab,
  setEditModalTab,
  closeEditModal,
  saveEditModal,
  deleteEditingDrawing,
  duplicateEditingDrawing,
  valueAxisLabel,
  defaultColor,
  drawingStyles,
  defaultUpColor,
  defaultDownColor,
}: DrawingEditModalProps) {
  if (!draft) return null;
  // Which field this tool's background actually lives in — null where it has none.
  const fillField = fillColorField(draft);
  const DEFAULT_FILL = PALE_NEUTRAL;
  // Every overlayDisplayMode besides "line" needs open/high/low on every point — a plain
  // close-only overlay (see OverlayDataPoint's own doc) has nothing a candle body or brick could
  // be drawn from, so the Style tab's own selector collapses to just "Ligne" then.
  const hasOverlayOHLC =
    (draft.overlayData?.length ?? 0) > 0 && draft.overlayData!.every((p) => p.open !== undefined && p.high !== undefined && p.low !== undefined);
  return (
    <Modal
      open
      onClose={closeEditModal}
      title={draft.lineType === "symbolOverlay" ? `Paramètres — ${drawingLabel(draft)}` : `Modifier ${drawingNoun(draft).the}`}
      footer={
        <div className="lq-chart__edit-drawing-footer">
          <button type="button" className="lq-chart__reset-button" onClick={deleteEditingDrawing}>
            Supprimer
          </button>
          {/* Touch's own reachable equivalent of Ctrl/Cmd+C→Ctrl/Cmd+V (see
              duplicateEditingDrawing's own doc) — there's no keyboard shortcut to reach from a
              touch device, and this modal already is one (opened via double-tap). */}
          <button type="button" className="lq-chart__reset-button" onClick={duplicateEditingDrawing}>
            Dupliquer
          </button>
          <button type="button" className="lq-chart__confirm-button" onClick={saveEditModal}>
            Enregistrer
          </button>
        </div>
      }
    >
      {/* Coordonnées/Texte don't apply to a symbolOverlay — x1/y1/x2/y2 aren't real
          coordinates for it (see the lineType's own doc comment) and there's no text label to
          speak of, only Style (thickness/color/line style, plus its own "Visible" toggle)
          does anything — so it skips the tab bar entirely rather than showing two tabs with
          nothing in them. */}
      {draft.lineType !== "symbolOverlay" && (
        <Tabs
          items={[
            { id: "coords", label: "Coordonnées" },
            { id: "text", label: "Texte" },
            { id: "style", label: "Style" },
          ]}
          value={editModalTab}
          onChange={(id) => setEditModalTab(id as "coords" | "text" | "style")}
          className="lq-chart__edit-drawing-tabs"
        />
      )}

      {editModalTab === "coords" && draft.lineType !== "symbolOverlay" && (
        <>
          {/* A horizontal/vertical line only has one degree of freedom (see the single drag
              handle above) — editing its two endpoints independently here would let them
              drift apart and break that invariant, so it gets one field instead of the usual
              two. */}
          {draft.lineType === "horizontal" && (
            <InputNumber
              label={valueAxisLabel(draft.valueAxis)}
              step={0.01}
              value={draft.y1}
              onChange={(v) => setDraft({ ...draft, y1: v === "" ? draft.y1 : round4(v), y2: v === "" ? draft.y2 : round4(v) })}
            />
          )}
          {draft.lineType === "vertical" && (
            <DatePicker label="Date" value={draft.x1} onChange={(picked: Date) => {
                  const next = keepTimeOf(picked, draft.x1);
                  setDraft({ ...draft, x1: next, x2: next });
                }} />
          )}
          {/* A ray keeps both its degrees of freedom (unlike horizontal/vertical), so it gets
              both fields — still just one of each, since x2/y2 always mirror x1/y1. Arrow
              markers share this same one-point editor (never a volume value — they're always
              price-anchored). */}
          {(draft.lineType === "ray" || draft.lineType === "arrowUp" || draft.lineType === "arrowDown" || draft.lineType === "emoji") && (
            <div className="lq-chart__edit-drawing-row">
              <DatePicker label="Date" value={draft.x1} onChange={(picked: Date) => {
                    const next = keepTimeOf(picked, draft.x1);
                    setDraft({ ...draft, x1: next, x2: next });
                  }} />
              <InputNumber
                label={valueAxisLabel(draft.valueAxis)}
                step={0.01}
                value={draft.y1}
                onChange={(v) => setDraft({ ...draft, y1: v === "" ? draft.y1 : round4(v), y2: v === "" ? draft.y2 : round4(v) })}
              />
            </div>
          )}
          {/* Regular trend line, "extended" (same two points, just drawn further — see the
              canvas draw effect), "channel" (line 1's own two points; its second, parallel
              line is set by the "Décalage" field below instead of its own coordinates),
              "fibonacci" (its retracement levels are all derived from these same two points,
              0% at "Prix début" and 100% at "Prix fin") and "rectangle"/"zones" (opposite
              corners) all share the same two-point editor. */}
          {(!draft.lineType ||
            draft.lineType === "extended" ||
            draft.lineType === "channel" ||
            draft.lineType === "fibonacci" ||
            draft.lineType === "rectangle" ||
            draft.lineType === "zones") && (
            <>
              <div className="lq-chart__edit-drawing-row">
                <DatePicker label="Début" value={draft.x1} onChange={(picked: Date) => setDraft({ ...draft, x1: keepTimeOf(picked, draft.x1) })} />
                <InputNumber
                  label="Prix début"
                  step={0.01}
                  value={draft.y1}
                  onChange={(v) => setDraft({ ...draft, y1: v === "" ? draft.y1 : round4(v) })}
                />
              </div>
              <div className="lq-chart__edit-drawing-row">
                <DatePicker label="Fin" value={draft.x2} onChange={(picked: Date) => setDraft({ ...draft, x2: keepTimeOf(picked, draft.x2) })} />
                <InputNumber
                  label="Prix fin"
                  step={0.01}
                  value={draft.y2}
                  onChange={(v) => setDraft({ ...draft, y2: v === "" ? draft.y2 : round4(v) })}
                />
              </div>
            </>
          )}
          {draft.lineType === "channel" && (
            <InputNumber
              label="Décalage (ligne 2)"
              step={0.01}
              value={draft.channelOffset ?? 0}
              onChange={(v) => setDraft({ ...draft, channelOffset: v === "" ? draft.channelOffset : round4(v) })}
            />
          )}
          {draft.timeframe && (
            <Checkbox
              checked={!draft.timeframeLabelHidden}
              onChange={(on) => setDraft({ ...draft, timeframeLabelHidden: !on })}
              label={`Étiquette d'unité de temps (tracé en ${timeframeLabelOf ? timeframeLabelOf(draft.timeframe) : draft.timeframe})`}
            />
          )}
          {draft.timeframe && !draft.timeframeLabelHidden && (
            <Checkbox
              checked={draft.timeframeLabelOnOwnTimeframe ?? false}
              onChange={(on) => setDraft({ ...draft, timeframeLabelOnOwnTimeframe: on })}
              label="Afficher aussi sur l'unité de temps du tracé"
            />
          )}
          {PATTERN_TARGET_TYPES.has(draft.lineType ?? "") && (
            <Checkbox
              checked={targetProjectionOn(draft)}
              onChange={(targetProjection) => setDraft({ ...draft, targetProjection })}
              label="Projection de l'objectif théorique"
            />
          )}
          {PATTERN_LABEL_TYPES.has(draft.lineType ?? "") && (
            <Checkbox
              checked={!draft.patternLabelsHidden}
              onChange={(on) => setDraft({ ...draft, patternLabelsHidden: !on })}
              label={draft.lineType === "headShoulders" ? "Étiquettes des points (Épaule gauche, Tête, Épaule droite)" : "Étiquettes des points (Creux, Sommet)"}
            />
          )}
          {PATTERN_CONTEXT_TYPES.has(draft.lineType ?? "") && (
            <Checkbox
              checked={!draft.initialMoveHidden}
              onChange={(on) => setDraft({ ...draft, initialMoveHidden: !on })}
              label={draft.lineType === "cupHandle" ? "Mouvement initial (tendance avant le point A)" : "Mouvement initial (tendance avant le point 1)"}
            />
          )}
          {/* Le point de départ déplacé à la main (poignée du pivot) remplace la détection automatique : cocher la
              rétablit. Déjà automatique : la case est cochée et grisée (on choisit le point en glissant sa poignée). */}
          {PATTERN_CONTEXT_TYPES.has(draft.lineType ?? "") && !draft.initialMoveHidden && (
            <Checkbox
              checked={!draft.initialMoveAnchor}
              disabled={!draft.initialMoveAnchor}
              onChange={(on) => on && setDraft(withoutKey(draft, "initialMoveAnchor"))}
              label={
                draft.initialMoveAnchor
                  ? "Mouvement initial : automatique (point de départ placé à la main)"
                  : "Mouvement initial : automatique (glisser sa poignée pour le placer à la main)"
              }
            />
          )}
          {PATTERN_CONTEXT_TYPES.has(draft.lineType ?? "") && (
            <Checkbox
              checked={!draft.exitOddsHidden}
              onChange={(on) => setDraft({ ...draft, exitOddsHidden: !on })}
              label="Probabilités de sortie (retournement / continuation)"
            />
          )}
          {(draft.lineType === "channel" || draft.lineType === "disjointChannel") && (
            <Checkbox
              checked={draft.channelMedian !== false}
              onChange={(on) => setDraft({ ...draft, channelMedian: on })}
              label="Ligne médiane"
            />
          )}
          {/* Marge d'erreur : une bande de tolérance de part et d'autre de chaque bord (± x % du prix du bord). */}
          {CHANNEL_MARGIN_TYPES.has(draft.lineType ?? "") && (
            <Checkbox
              checked={draft.channelMargin === true}
              onChange={(on) => setDraft({ ...draft, channelMargin: on, channelMarginPct: clampChannelMarginPct(draft.channelMarginPct) })}
              label="Marge d'erreur sur les bords"
            />
          )}
          {CHANNEL_MARGIN_TYPES.has(draft.lineType ?? "") && draft.channelMargin === true && (
            <InputNumber
              label="Marge d'erreur (% du prix)"
              min={MIN_CHANNEL_MARGIN_PCT}
              max={MAX_CHANNEL_MARGIN_PCT}
              step={0.1}
              suffix="%"
              value={draft.channelMarginPct ?? DEFAULT_CHANNEL_MARGIN_PCT}
              onChange={(v) => setDraft({ ...draft, channelMarginPct: v === "" ? draft.channelMarginPct : clampChannelMarginPct(v) })}
            />
          )}
          {/* Régression linéaire : prix pris, puis écart du canal haut et du canal bas (en écarts types), chacun activable. */}
          {draft.lineType === "regressionTrend" && (
            <>
              <Select
                label="Source"
                value={draft.regressionSource ?? "close"}
                options={REGRESSION_SOURCES}
                onChange={(v) => setDraft({ ...draft, regressionSource: v as RegressionSource })}
              />
              <div className="lq-chart__edit-drawing-row">
                <Checkbox
                  checked={draft.regressionUseUpper !== false}
                  onChange={(on) => setDraft({ ...draft, regressionUseUpper: on })}
                  label="Écart haut"
                />
                <InputNumber
                  label="Écart haut (écarts types)"
                  step={0.1}
                  min={0}
                  max={10}
                  value={draft.regressionUpperDev ?? DEFAULT_REGRESSION_UPPER_DEV}
                  onChange={(v) => setDraft({ ...draft, regressionUpperDev: v === "" ? DEFAULT_REGRESSION_UPPER_DEV : v })}
                />
              </div>
              <div className="lq-chart__edit-drawing-row">
                <Checkbox
                  checked={draft.regressionUseLower !== false}
                  onChange={(on) => setDraft({ ...draft, regressionUseLower: on })}
                  label="Écart bas"
                />
                <InputNumber
                  label="Écart bas (écarts types)"
                  step={0.1}
                  min={-10}
                  max={0}
                  value={draft.regressionLowerDev ?? DEFAULT_REGRESSION_LOWER_DEV}
                  onChange={(v) => setDraft({ ...draft, regressionLowerDev: v === "" ? DEFAULT_REGRESSION_LOWER_DEV : v })}
                />
              </div>
            </>
          )}
          {/* "disjointChannel"/"fibonacciExtension"/"elliottCorrection"/"elliottImpulse" — a
              date+price row per point (x1/y1, x2/y2, then extraPoints), generic over however
              many that tool needs instead of a fixed "Début"/"Fin" pair. */}
          {draft.lineType &&
            MULTI_POINT_TOOLS[draft.lineType as DrawingToolType]?.labels.map((label, i) => {
              const point = i === 0 ? { x: draft.x1, y: draft.y1 } : i === 1 ? { x: draft.x2, y: draft.y2 } : draft.extraPoints?.[i - 2];
              if (!point) return null;
              const setPointField = (next: Partial<DataPoint>) => {
                if (i === 0) {
                  setDraft({ ...draft, x1: next.x ?? draft.x1, y1: next.y ?? draft.y1 });
                } else if (i === 1) {
                  setDraft({ ...draft, x2: next.x ?? draft.x2, y2: next.y ?? draft.y2 });
                } else {
                  const extra = [...(draft.extraPoints ?? [])];
                  extra[i - 2] = { ...extra[i - 2], ...next };
                  setDraft({ ...draft, extraPoints: extra });
                }
              };
              return (
                <div className="lq-chart__edit-drawing-row" key={i}>
                  <div className="lq-field">
                    <label className="lq-field__label">{label}</label>
                    <input
                      type="date"
                      className="lq-chart__date-input"
                      value={toDateInputValue(point.x)}
                      onChange={(e) => setPointField({ x: fromDateInputValue(e.target.value, point.x) })}
                    />
                  </div>
                  <InputNumber
                    label={`Prix (${label})`}
                    step={0.01}
                    value={point.y}
                    onChange={(v) => v !== "" && setPointField({ y: round4(v) })}
                  />
                </div>
              );
            })}
          {/* "elbowArrow" — same date+price-row-per-point idea as the generic multi-point
              block above, but over allPointsOf directly (numbered "Point N") instead of
              MULTI_POINT_TOOLS' fixed labels array, since it can have any number of points
              depending on how many clicks it took before Escape finalized it. */}
          {draft.lineType === "elbowArrow" &&
            allPointsOf(draft).map((point, i) => {
              const setPointField = (next: Partial<DataPoint>) => {
                if (i === 0) {
                  setDraft({ ...draft, x1: next.x ?? draft.x1, y1: next.y ?? draft.y1 });
                } else if (i === 1) {
                  setDraft({ ...draft, x2: next.x ?? draft.x2, y2: next.y ?? draft.y2 });
                } else {
                  const extra = [...(draft.extraPoints ?? [])];
                  extra[i - 2] = { ...extra[i - 2], ...next };
                  setDraft({ ...draft, extraPoints: extra });
                }
              };
              const label = `Point ${i + 1}`;
              return (
                <div className="lq-chart__edit-drawing-row" key={i}>
                  <div className="lq-field">
                    <label className="lq-field__label">{label}</label>
                    <input
                      type="date"
                      className="lq-chart__date-input"
                      value={toDateInputValue(point.x)}
                      onChange={(e) => setPointField({ x: fromDateInputValue(e.target.value, point.x) })}
                    />
                  </div>
                  <InputNumber
                    label={`Prix (${label})`}
                    step={0.01}
                    value={point.y}
                    onChange={(v) => v !== "" && setPointField({ y: round4(v) })}
                  />
                </div>
              );
            })}
        </>
      )}

      {/* « Émojis » : l'émoji lui-même et sa taille, rien d'autre (ni couleur ni alignement : c'est un caractère en couleur). */}
      {editModalTab === "text" && draft.lineType === "emoji" && (
        <div className="lq-chart__edit-drawing-row">
          <Input
            label="Émoji"
            value={draft.text ?? ""}
            onChange={(e) => setDraft({ ...draft, text: e.target.value.trim() })}
          />
          <InputNumber
            label="Taille"
            min={12}
            max={128}
            step={2}
            value={draft.textSize ?? EMOJI_DEFAULT_SIZE}
            onChange={(v) => setDraft({ ...draft, textSize: v === "" ? EMOJI_DEFAULT_SIZE : Math.min(128, Math.max(12, v)) })}
          />
        </div>
      )}

      {editModalTab === "text" && draft.lineType !== "symbolOverlay" && draft.lineType !== "emoji" && (
        <>
          <Input
            label="Texte"
            placeholder="Étiquette (optionnel)"
            value={draft.text ?? ""}
            onChange={(e) => setDraft({ ...draft, text: e.target.value })}
          />
          {/* Seulement pour une ligne qui peut être inclinée : un rectangle, une ligne horizontale ou verticale sont toujours
              droits, le texte l'est déjà. */}
          {(draft.lineType === undefined ||
            draft.lineType === "extended" ||
            draft.lineType === "channel" ||
            draft.lineType === "disjointChannel") && (
            <Checkbox
              checked={draft.textAlignWithLine ?? false}
              onChange={(textAlignWithLine) => setDraft({ ...draft, textAlignWithLine })}
              label={`Aligner le texte avec ${drawingNoun(draft).the}`}
            />
          )}
          <div className="lq-chart__edit-drawing-row">
            <InputNumber
              label="Taille du texte"
              min={8}
              max={48}
              step={1}
              value={draft.textSize ?? 11}
              onChange={(v) => setDraft({ ...draft, textSize: v === "" ? 11 : v })}
            />
            <div className="lq-field">
              <label className="lq-field__label">Couleur du texte</label>
              <ColorPicker
                className="lq-chart__color-input"
                value={draft.textColor ?? draft.color ?? defaultColor}
                onChange={(color) => setDraft({ ...draft, textColor: color })} onReset={() => setDraft(withoutKey(draft, "textColor"))}
              />
            </div>
          </div>
          <div className="lq-field">
            <label className="lq-field__label">Couleur de fond</label>
            <ColorPicker
              className="lq-chart__color-input"
              value={draft.textBackgroundColor ?? "#000000"}
              // Auto-picks a contrasting text color every time the background changes, so the
              // label never accidentally lands on an unreadable pairing — still overridable by
              // hand afterward via "Couleur du texte" above, which this doesn't touch again
              // unless the background itself changes once more.
              onChange={(color) => setDraft({ ...draft, textBackgroundColor: color, textColor: contrastingTextColor(color) })}
            />
          </div>
          {draft.textBackgroundColor && (
            <button
              type="button"
              className="lq-chart__text-bg-clear"
              onClick={() => setDraft({ ...draft, textBackgroundColor: undefined })}
            >
              Retirer la couleur de fond
            </button>
          )}
          {/* The bubble is the "Étiquette de prix" look, offered to every tool that has a label —
              see TrendLineDrawing.textBubble. Placed right after the background colour because
              that colour is what fills it. */}
          <Checkbox
            checked={draft.textBubble ?? false}
            onChange={(textBubble) => setDraft({ ...draft, textBubble })}
            label="Encadrer le texte dans une bulle"
          />
          <div className="lq-chart__edit-drawing-row">
            <Checkbox checked={draft.textBold ?? true} onChange={(textBold) => setDraft({ ...draft, textBold })} label="Gras" />
            <Checkbox checked={draft.textItalic ?? false} onChange={(textItalic) => setDraft({ ...draft, textItalic })} label="Italique" />
          </div>
          <div className="lq-chart__edit-drawing-row">
            <Select
              label="Alignement vertical"
              value={draft.textVerticalAlign ?? "top"}
              onChange={(v) => setDraft({ ...draft, textVerticalAlign: v })}
              options={[
                { value: "top", label: "Haut" },
                { value: "center", label: "Centre" },
                { value: "bottom", label: "Bas" },
              ]}
            />
            <Select
              label="Alignement horizontal"
              value={draft.textHorizontalAlign ?? "center"}
              onChange={(v) => setDraft({ ...draft, textHorizontalAlign: v })}
              options={[
                { value: "left", label: "Gauche" },
                { value: "center", label: "Centre" },
                { value: "right", label: "Droite" },
              ]}
            />
          </div>
        </>
      )}

      {editModalTab === "style" && (
        <>
          {drawingStyles && draft && (
            <div className="lq-chart__edit-drawing-row">
              <Select
                label="Style enregistré"
                value={drawingStyles.activeFor(toolKeyOf(draft)) ?? ""}
                options={[{ value: "", label: "Défaut" }, ...drawingStyles.presetsFor(toolKeyOf(draft)).map((p) => ({ value: p.id, label: p.name }))]}
                onChange={(v) => setDraft(withStyle(draft, drawingStyles.select(toolKeyOf(draft), v || null)))}
              />
              <SaveStyleField
                placeholder={`Style ${drawingStyles.presetsFor(toolKeyOf(draft)).length + 1}`}
                onSave={(name) => drawingStyles.saveNew(toolKeyOf(draft), name, styleOf(draft))}
              />
            </div>
          )}
          <div className="lq-chart__edit-drawing-row">
            <InputNumber
              label="Épaisseur"
              min={1}
              max={8}
              step={0.5}
              value={draft.strokeWidth ?? 1.5}
              onChange={(v) => setDraft({ ...draft, strokeWidth: v === "" ? 1.5 : v })}
            />
            <div className="lq-field">
              <label className="lq-field__label">Couleur</label>
              <ColorPicker
                className="lq-chart__color-input"
                value={draft.color ?? defaultColor}
                onChange={(color) => setDraft({ ...draft, color })} onReset={() => setDraft(withoutKey(draft, "color"))}
                thickness={draft.strokeWidth ?? 1.5}
                onThicknessChange={(strokeWidth) => setDraft({ ...draft, strokeWidth })}
              />
            </div>
          </div>
          {/* Régression linéaire : couleurs du canal haut et du canal bas, prolongement à droite, R de Pearson. */}
          {draft.lineType === "regressionTrend" && (
            <>
              <div className="lq-chart__edit-drawing-row">
                <div className="lq-field">
                  <label className="lq-field__label">Canal haut</label>
                  <ColorPicker
                    className="lq-chart__color-input"
                    value={draft.regressionUpColor ?? draft.color ?? defaultColor}
                    onChange={(regressionUpColor) => setDraft({ ...draft, regressionUpColor })}
                    onReset={() => setDraft(withoutKey(draft, "regressionUpColor"))}
                  />
                </div>
                <div className="lq-field">
                  <label className="lq-field__label">Canal bas</label>
                  <ColorPicker
                    className="lq-chart__color-input"
                    value={draft.regressionDownColor ?? draft.color ?? defaultColor}
                    onChange={(regressionDownColor) => setDraft({ ...draft, regressionDownColor })}
                    onReset={() => setDraft(withoutKey(draft, "regressionDownColor"))}
                  />
                </div>
              </div>
              <Checkbox
                checked={draft.extend === "right" || draft.extend === "both"}
                onChange={(on) => setDraft(on ? { ...draft, extend: "right" } : withoutKey(draft, "extend"))}
                label="Prolonger les lignes à droite"
              />
              <Checkbox
                checked={draft.regressionPearson !== false}
                onChange={(on) => setDraft({ ...draft, regressionPearson: on })}
                label="R de Pearson"
              />
            </>
          )}
          {/* A compared symbol only strokes its own close line in "Ligne de clôture" mode (or when it
              has no OHLC to draw anything else) — in candles/bars/Heikin Ashi/Renko/Line Break the
              line style changes nothing (see drawPriceDrawings.ts's symbolOverlay branches), so the
              field isn't offered there. */}
          {(draft.lineType !== "symbolOverlay" || !hasOverlayOHLC || (draft.overlayDisplayMode ?? "line") === "line") && (
            <Select
              label="Style de trait"
              value={draft.lineStyle ?? (draft.dashed ? "dashed" : "solid")}
              onChange={(v) => setDraft({ ...draft, lineStyle: v, dashed: undefined })}
              options={[
                { value: "solid", label: "Continu" },
                { value: "dashed", label: "Tirets" },
                { value: "dotted", label: "Pointillés" },
                { value: "dashdot", label: "Tiret-point" },
              ]}
            />
          )}
          {/* "extend" only applies to a plain 2-point line — the other line types (channel,
              fibonacci, elliott, disjoint channel, horizontal/ray/vertical) each draw
              themselves with their own fixed geometry and don't read this field (see the
              canvas draw effect's per-lineType branches vs. its generic fallback). */}
          {(!draft.lineType || draft.lineType === "extended") && (
            <Select
              label="Extension"
              value={effectiveExtendOf(draft)}
              onChange={(v) => setDraft({ ...draft, extend: v, lineType: draft.lineType === "extended" ? undefined : draft.lineType })}
              options={[
                { value: "none", label: "Ne pas étendre" },
                { value: "right", label: "Étendre à droite" },
                { value: "left", label: "Étendre à gauche" },
                { value: "both", label: "Étendre des deux côtés" },
              ]}
            />
          )}
          {/* Arrowheads only make sense on a line that actually stops somewhere — offered
              only once "Extension" above is set to "Ne pas étendre" (an infinitely-extended
              end has nothing to put an arrowhead on). "Gauche"/"Droite" are screen positions
              (see arrowLeft/arrowRight's own doc), not tied to which point is x1 vs x2. */}
          {(!draft.lineType || draft.lineType === "extended") && effectiveExtendOf(draft) === "none" && (
            <div className="lq-chart__edit-drawing-row">
              <Checkbox checked={draft.arrowLeft ?? false} onChange={(arrowLeft) => setDraft({ ...draft, arrowLeft })} label="Flèche à gauche" />
              <Checkbox checked={draft.arrowRight ?? false} onChange={(arrowRight) => setDraft({ ...draft, arrowRight })} label="Flèche à droite" />
            </div>
          )}
          {/* One "Couleur de fond" control, writing whichever field actually carries this tool's
              background — `fillColor` for a shape (channel, pitchfork, rectangle, table, head &
              shoulders, pin, flag) and `textBackgroundColor` for the tools whose whole body is a
              label (comment, note, price note, signpost, price label). A tool with no background
              at all gets no control, rather than one that does nothing. */}
          {fillField !== null && (
            <div className="lq-chart__edit-drawing-row">
              <div className="lq-field">
                <label className="lq-field__label">Couleur de fond</label>
                <ColorPicker
                  className="lq-chart__color-input"
                  value={draft[fillField] ?? draft.color ?? DEFAULT_FILL}
                  onChange={(color) => setDraft({ ...draft, [fillField]: color })}
                />
              </div>
              {draft[fillField] !== undefined && (
                <button type="button" className="lq-chart__link-button" onClick={() => setDraft({ ...draft, [fillField]: undefined })}>
                  Réinitialiser
                </button>
              )}
            </div>
          )}
          {/* A risk/reward box has two backgrounds, and which is which is its entire meaning — so
              they get their own pair rather than sharing the single control above. */}
          {(draft.lineType === "longPosition" || draft.lineType === "shortPosition") && (
            <div className="lq-chart__edit-drawing-row">
              <div className="lq-field">
                <label className="lq-field__label">Fond objectif</label>
                <ColorPicker
                  className="lq-chart__color-input"
                  value={draft.targetFillColor ?? PALE_GREEN}
                  onChange={(color) => setDraft({ ...draft, targetFillColor: color })} onReset={() => setDraft(withoutKey(draft, "targetFillColor"))}
                />
              </div>
              <div className="lq-field">
                <label className="lq-field__label">Fond stop</label>
                <ColorPicker
                  className="lq-chart__color-input"
                  value={draft.stopFillColor ?? PALE_RED}
                  onChange={(color) => setDraft({ ...draft, stopFillColor: color })} onReset={() => setDraft(withoutKey(draft, "stopFillColor"))}
                />
              </div>
            </div>
          )}
          {draft.lineType === "zones" && (
            <>
              <Checkbox
                checked={draft.showZoneSides ?? false}
                onChange={(showZoneSides) => setDraft({ ...draft, showZoneSides })}
                label="Afficher les bords verticaux"
              />
              <div className="lq-chart__edit-drawing-row">
                <div className="lq-field">
                  <label className="lq-field__label">Zone positive</label>
                  <ColorPicker
                    className="lq-chart__color-input"
                    value={draft.positiveColor ?? PALE_GREEN}
                    onChange={(color) => setDraft({ ...draft, positiveColor: color })} onReset={() => setDraft(withoutKey(draft, "positiveColor"))}
                  />
                </div>
                <div className="lq-field">
                  <label className="lq-field__label">Zone neutre</label>
                  <ColorPicker
                    className="lq-chart__color-input"
                    value={draft.neutralColor ?? PALE_NEUTRAL}
                    onChange={(color) => setDraft({ ...draft, neutralColor: color })} onReset={() => setDraft(withoutKey(draft, "neutralColor"))}
                  />
                </div>
                <div className="lq-field">
                  <label className="lq-field__label">Zone négative</label>
                  <ColorPicker
                    className="lq-chart__color-input"
                    value={draft.negativeColor ?? PALE_RED}
                    onChange={(color) => setDraft({ ...draft, negativeColor: color })} onReset={() => setDraft(withoutKey(draft, "negativeColor"))}
                  />
                </div>
              </div>
            </>
          )}
          {/* Every pitchfork variant: independent show/hide for each of the 3 parallel lines
              (the dashed median plus its own two tines — see pitchforkGeometry.ts's own
              PitchforkLines), not the A-B/tine-anchor-pair construction segments alongside them,
              which always draw. */}
          {(draft.lineType === "pitchfork" ||
            draft.lineType === "schiffPitchfork" ||
            draft.lineType === "modifiedSchiffPitchfork" ||
            draft.lineType === "insidePitchfork") && (
            <div className="lq-chart__edit-drawing-row">
              <Checkbox
                checked={draft.pitchforkShowMedian ?? true}
                onChange={(pitchforkShowMedian) => setDraft({ ...draft, pitchforkShowMedian })}
                label="Médiane"
              />
              <Checkbox
                checked={draft.pitchforkShowTine1 ?? true}
                onChange={(pitchforkShowTine1) => setDraft({ ...draft, pitchforkShowTine1 })}
                label="Ligne 1"
              />
              <Checkbox
                checked={draft.pitchforkShowTine2 ?? true}
                onChange={(pitchforkShowTine2) => setDraft({ ...draft, pitchforkShowTine2 })}
                label="Ligne 2"
              />
            </div>
          )}
          {draft.lineType === "table" && (
            <div className="lq-chart__edit-drawing-row">
              <InputNumber
                label="Lignes"
                min={1}
                max={20}
                step={1}
                value={draft.tableRows ?? TABLE_DEFAULT_ROWS}
                onChange={(v) => setDraft({ ...draft, tableRows: v === "" ? TABLE_DEFAULT_ROWS : v })}
              />
              <InputNumber
                label="Colonnes"
                min={1}
                max={20}
                step={1}
                value={draft.tableCols ?? TABLE_DEFAULT_COLS}
                onChange={(v) => setDraft({ ...draft, tableCols: v === "" ? TABLE_DEFAULT_COLS : v })}
              />
            </div>
          )}
          {draft.lineType === "symbolOverlay" && (
            <>
              {hasOverlayOHLC && (
                <Select
                  label="Mode d'affichage"
                  value={draft.overlayDisplayMode ?? "line"}
                  onChange={(v) => setDraft({ ...draft, overlayDisplayMode: v })}
                  options={OVERLAY_DISPLAY_MODE_OPTIONS}
                />
              )}
              {/* Bougies, barres et briques : une couleur pour la hausse, une pour la baisse, comme la
                  série principale (par défaut, les siennes). */}
              {hasOverlayOHLC && (draft.overlayDisplayMode ?? "line") !== "line" && (
                <div className="lq-chart__edit-drawing-row">
                  <div className="lq-field">
                    <label className="lq-field__label">Bougies haussières</label>
                    <ColorPicker
                      className="lq-chart__color-input"
                      value={draft.overlayUpColor ?? defaultUpColor ?? "#26a69a"}
                      onChange={(color) => setDraft({ ...draft, overlayUpColor: color })} onReset={() => setDraft(withoutKey(draft, "overlayUpColor"))}
                    />
                  </div>
                  <div className="lq-field">
                    <label className="lq-field__label">Bougies baissières</label>
                    <ColorPicker
                      className="lq-chart__color-input"
                      value={draft.overlayDownColor ?? defaultDownColor ?? "#ef5350"}
                      onChange={(color) => setDraft({ ...draft, overlayDownColor: color })} onReset={() => setDraft(withoutKey(draft, "overlayDownColor"))}
                    />
                  </div>
                </div>
              )}
              <Checkbox
                checked={!draft.hidden}
                onChange={(visible) => setDraft({ ...draft, hidden: !visible })}
                label="Visible"
              />
            </>
          )}
        </>
      )}
    </Modal>
  );
}
