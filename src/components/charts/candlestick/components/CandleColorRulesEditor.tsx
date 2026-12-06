import { ColorPicker } from "../../../forms/ColorPicker";
import { Checkbox } from "../../../forms/Checkbox";
import { InputNumber } from "../../../forms/InputNumber";
import { Select, type SelectOption } from "../../../forms/Select";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { RuleIcon } from "../interfaces/IndicatorStyleRule.interface";
import { RULE_ICON_SIZE } from "../styleRules";
import { RuleIconPicker, RuleIconSettings } from "./RuleIconPicker";
import { ActionMenu } from "./IndicatorSettingsLayout";
import type { CandleColorCondition, CandleColorMetric, CandleColorOperator, CandleColorRule } from "../interfaces/CandleColorRule.interface";
import {
  CANDLE_COLOR_METRICS,
  CANDLE_COLOR_RULE_TEMPLATES,
  applyCandleColorTemplate,
  candleSeriesKey,
  candleSeriesOptions,
  defaultCandleColorCondition,
  defaultCandleColorRule,
  isNumericMetric,
  metricUsesPeriod,
  metricUsesSeries,
  type CandleSeriesOption,
} from "../candleColorRules";
import { uiText } from "../uiText";

// Calculées à chaque appel : les libellés suivent la langue de l'interface (`uiText`).
const metricOptions = (): SelectOption<CandleColorMetric>[] => CANDLE_COLOR_METRICS.map((m) => ({ value: m.value, label: m.label }));

const operatorOptions = (): SelectOption<CandleColorOperator>[] => [
  { value: "gt", label: ">" },
  { value: "lt", label: "<" },
  { value: "between", label: uiText("Entre", "Between", "Entre") },
];

const combineOptions = (): SelectOption<"and" | "or">[] => [
  { value: "and", label: uiText("Et", "And", "Y") },
  { value: "or", label: uiText("Ou", "Or", "O") },
];

/** Le seuil le plus parlant quand on change de mesure (un seuil de variation ne veut rien dire pour le volume). */
function defaultsFor(metric: CandleColorMetric): Partial<CandleColorCondition> {
  switch (metric) {
    case "changeOpen":
    case "changePrev":
      return { operator: "gt", value: 0.3 };
    case "range":
      return { operator: "gt", value: 2 };
    case "body":
      return { operator: "lt", value: 10 };
    case "gap":
      return { operator: "gt", value: 0.5 };
    case "volume":
      return { operator: "gt", value: 2, period: 20 };
    case "highest":
    case "lowest":
      return { period: 20 };
    default:
      return {};
  }
}

/**
 * Paramètres du graphique → Bougies : le style conditionnel des bougies (voir `CandleColorRule`). Même facture
 * que l'éditeur des règles d'un indicateur (`IndicatorStyleRulesEditor`) : chaque règle se lit comme une phrase,
 * « Quand [mesure] [>, <, entre] [seuil] (et / ou …) → corps en [couleur], mèche en [couleur], bordure en [couleur] »,
 * et, si on le coche, « Ajouter une icône [icône] en [couleur] », avec sa taille et sa position (au-dessus ou en
 * dessous de la bougie) ; une règle à icône peut ne pas recolorer la bougie (« Colorer la bougie » décoché).
 * Les règles sont lues dans l'ordre : la première qui s'applique à une bougie la colore. « + Ajouter une règle » crée
 * une règle vide ; le menu « Partir d'un modèle » de chaque règle la préremplit (Forte hausse, Volume ×2, Doji…). Chaque
 * modification s'applique et s'enregistre aussitôt.
 */
export function CandleColorRulesEditor({
  rules,
  indicators,
  onChange,
}: {
  rules: CandleColorRule[];
  /** Les indicateurs du graphique : leurs courbes tracées sur les prix sont proposées à « clôture au-dessus de ». */
  indicators: Indicator[];
  onChange: (rules: CandleColorRule[]) => void;
}) {
  const series = candleSeriesOptions(indicators);
  const update = (id: string, patch: Partial<CandleColorRule>) => onChange(rules.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const move = (index: number, delta: number) => {
    const next = [...rules];
    const [rule] = next.splice(index, 1);
    next.splice(index + delta, 0, rule!);
    onChange(next);
  };

  return (
    <section className="lq-chart__rules lq-chart__candle-rules" aria-label={uiText("Style conditionnel des bougies", "Conditional candle style", "Estilo condicional de las velas")}>
      <div className="lq-chart__rules-head">
        <span className="lq-field__label">{uiText("Style conditionnel", "Conditional style", "Estilo condicional")}</span>
        <span className="lq-chart__rules-hint">
          {uiText(
            "Colorez certaines bougies, ou posez une icône au-dessus ou en dessous, selon une condition (variation, amplitude, volume, position face à une moyenne…). Les règles sont lues dans l'ordre : la première qui s'applique colore la bougie ; chaque règle à icône pose la sienne. Elles passent devant les couleurs posées par un script (plot.candleColor).",
            "Color some candles, or place an icon above or below them, based on a condition (change, range, volume, position relative to an average…). Rules are read in order: the first one that applies colors the candle; each icon rule places its own. They take precedence over colors set by a script (plot.candleColor).",
            "Colorea algunas velas, o pon un icono encima o debajo, según una condición (variación, amplitud, volumen, posición respecto a una media…). Las reglas se leen en orden: la primera que se aplica colorea la vela; cada regla con icono pone el suyo. Tienen prioridad sobre los colores puestos por un script (plot.candleColor).",
          )}
        </span>
      </div>
      {rules.map((rule, k) => (
        <CandleRuleRow
          key={rule.id}
          rule={rule}
          index={k}
          count={rules.length}
          series={series}
          onPatch={(patch) => update(rule.id, patch)}
          onMove={(delta) => move(k, delta)}
          onRemove={() => onChange(rules.filter((r) => r.id !== rule.id))}
        />
      ))}
      <div className="lq-chart__rules-actions">
        <button type="button" className="lq-chart__rule-button lq-chart__rule-button--add" onClick={() => onChange([...rules, defaultCandleColorRule()])}>
          {uiText("+ Ajouter une règle", "+ Add a rule", "+ Añadir una regla")}
        </button>
      </div>
    </section>
  );
}

function CandleRuleRow({
  rule,
  index,
  count,
  series,
  onPatch,
  onMove,
  onRemove,
}: {
  rule: CandleColorRule;
  index: number;
  count: number;
  series: CandleSeriesOption[];
  onPatch: (patch: Partial<CandleColorRule>) => void;
  onMove: (delta: number) => void;
  onRemove: () => void;
}) {
  const n = index + 1;
  const enabled = rule.enabled !== false;
  const conditions = rule.conditions;
  const setCondition = (k: number, patch: Partial<CandleColorCondition>) =>
    onPatch({ conditions: conditions.map((c, j) => (j === k ? { ...c, ...patch } : c)) });
  const icon = rule.icon ?? null;
  const recolor = rule.recolor !== false || !icon;
  const patchIcon = (patch: Partial<RuleIcon>) => onPatch({ icon: { name: "arrow-up", size: RULE_ICON_SIZE, position: "above", ...icon, ...patch } });

  return (
    <div className={["lq-chart__rule", !enabled && "lq-chart__rule--disabled"].filter(Boolean).join(" ")}>
      <div className="lq-chart__rule-head">
        <Checkbox
          label={rule.name ? uiText(`Règle ${n} · ${rule.name}`, `Rule ${n} · ${rule.name}`, `Regla ${n} · ${rule.name}`) : uiText(`Règle ${n}`, `Rule ${n}`, `Regla ${n}`)}
          checked={enabled}
          onChange={(checked) => onPatch({ enabled: checked })}
          ariaLabel={uiText(`Activer la règle de bougies ${n}`, `Enable candle rule ${n}`, `Activar la regla de velas ${n}`)}
        />
        <span className="lq-chart__rule-tools">
          {/* Modèle : remplit la condition et les couleurs de CETTE règle. */}
          <ActionMenu
            label={uiText("Partir d'un modèle", "Start from a template", "Partir de una plantilla")}
            items={CANDLE_COLOR_RULE_TEMPLATES.map((t) => ({ id: t.id, label: t.label, onSelect: () => onPatch(applyCandleColorTemplate(rule, t)) }))}
          />
          <button type="button" className="lq-chart__rule-icon" onClick={() => onMove(-1)} disabled={index === 0} aria-label={uiText(`Monter la règle de bougies ${n}`, `Move candle rule ${n} up`, `Subir la regla de velas ${n}`)} title={uiText("Monter (priorité plus haute)", "Move up (higher priority)", "Subir (prioridad más alta)")}>
            ↑
          </button>
          <button type="button" className="lq-chart__rule-icon" onClick={() => onMove(1)} disabled={index === count - 1} aria-label={uiText(`Descendre la règle de bougies ${n}`, `Move candle rule ${n} down`, `Bajar la regla de velas ${n}`)} title={uiText("Descendre (priorité plus basse)", "Move down (lower priority)", "Bajar (prioridad más baja)")}>
            ↓
          </button>
          <button type="button" className="lq-chart__rule-button" onClick={onRemove} aria-label={uiText(`Supprimer la règle de bougies ${n}`, `Delete candle rule ${n}`, `Eliminar la regla de velas ${n}`)}>
            {uiText("Supprimer", "Delete", "Eliminar")}
          </button>
        </span>
      </div>
      {conditions.length === 0 && (
        <p className="lq-chart__rules-hint">{uiText("Règle vide : partez d'un modèle (menu de la règle) ou ajoutez une condition.", "Empty rule: start from a template (rule menu) or add a condition.", "Regla vacía: parte de una plantilla (menú de la regla) o añade una condición.")}</p>
      )}
      {conditions.map((cond, k) => (
        <ConditionSentence
          key={k}
          cond={cond}
          ruleNumber={n}
          index={k}
          combine={rule.combine ?? "and"}
          removable={conditions.length > 1}
          series={series}
          onCombine={(combine) => onPatch({ combine })}
          onPatch={(patch) => setCondition(k, patch)}
          onRemove={() => onPatch({ conditions: conditions.filter((_, j) => j !== k) })}
        />
      ))}
      <div className="lq-chart__rule-sentence">
        <button
          type="button"
          className="lq-chart__rule-button"
          onClick={() => onPatch({ conditions: [...conditions, defaultCandleColorCondition()] })}
          aria-label={uiText(`Ajouter une condition à la règle de bougies ${n}`, `Add a condition to candle rule ${n}`, `Añadir una condición a la regla de velas ${n}`)}
        >
          + Condition
        </button>
      </div>
      <div className={["lq-chart__rule-sentence", !recolor && "lq-chart__rule-sentence--off"].filter(Boolean).join(" ")}>
        <span className="lq-chart__rule-word" aria-hidden="true">
          →
        </span>
        {icon && (
          <Checkbox
            label={uiText("Colorer la bougie", "Color the candle", "Colorear la vela")}
            checked={recolor}
            onChange={(checked) => onPatch({ recolor: checked ? undefined : false })}
            ariaLabel={uiText(`Recolorer les bougies, règle de bougies ${n}`, `Recolor the candles, candle rule ${n}`, `Recolorear las velas, regla de velas ${n}`)}
          />
        )}
        <span className="lq-chart__rule-group">
          <span className="lq-chart__rule-word">{uiText("corps", "body", "cuerpo")}</span>
          <ColorPicker
            className="lq-chart__color-input"
            value={rule.color}
            onChange={(color) => onPatch({ color })}
            aria-label={uiText(`Couleur du corps, règle de bougies ${n}`, `Body color, candle rule ${n}`, `Color del cuerpo, regla de velas ${n}`)}
          />
        </span>
        <span className="lq-chart__rule-group">
          <span className="lq-chart__rule-word">{uiText("mèche", "wick", "mecha")}</span>
          <ColorPicker
            className="lq-chart__color-input"
            value={rule.wickColor || rule.color}
            onChange={(color) => onPatch({ wickColor: color })}
            aria-label={uiText(`Couleur de la mèche, règle de bougies ${n}`, `Wick color, candle rule ${n}`, `Color de la mecha, regla de velas ${n}`)}
          />
        </span>
        <span className="lq-chart__rule-group">
          <span className="lq-chart__rule-word">{uiText("bordure", "border", "borde")}</span>
          <ColorPicker
            className="lq-chart__color-input"
            value={rule.borderColor || rule.color}
            onChange={(color) => onPatch({ borderColor: color })}
            aria-label={uiText(`Couleur de la bordure, règle de bougies ${n}`, `Border color, candle rule ${n}`, `Color del borde, regla de velas ${n}`)}
          />
        </span>
        {(rule.wickColor || rule.borderColor) && (
          <button type="button" className="lq-chart__rule-button" onClick={() => onPatch({ wickColor: null, borderColor: null })}>
            {uiText("Comme le corps", "Same as body", "Como el cuerpo")}
          </button>
        )}
      </div>
      <div className="lq-chart__rule-sentence">
        <span className="lq-chart__rule-word" aria-hidden="true">
          →
        </span>
        <Checkbox
          label={uiText("Ajouter une icône", "Add an icon", "Añadir un icono")}
          checked={!!icon}
          onChange={(checked) => onPatch(checked ? { icon: { name: "arrow-up", size: RULE_ICON_SIZE, position: "above", color: rule.color } } : { icon: null, recolor: undefined })}
          ariaLabel={uiText(`Ajouter une icône, règle de bougies ${n}`, `Add an icon, candle rule ${n}`, `Añadir un icono, regla de velas ${n}`)}
        />
        {icon && (
          <>
            <RuleIconPicker value={icon.name} color={icon.color ?? rule.color} ariaLabel={uiText(`Icône de la règle de bougies ${n}`, `Icon of candle rule ${n}`, `Icono de la regla de velas ${n}`)} onChange={(name) => patchIcon({ name })} />
            <span className="lq-chart__rule-word">{uiText("en", "in", "en")}</span>
            <ColorPicker
              className="lq-chart__color-input"
              value={icon.color ?? rule.color}
              onChange={(color) => patchIcon({ color })}
              aria-label={uiText(`Couleur de l'icône, règle de bougies ${n}`, `Icon color, candle rule ${n}`, `Color del icono, regla de velas ${n}`)}
            />
          </>
        )}
      </div>
      {icon && <RuleIconSettings icon={icon} onCurve={false} ariaPrefix={uiText(`règle de bougies ${n}`, `candle rule ${n}`, `regla de velas ${n}`)} onChange={patchIcon} />}
    </div>
  );
}

function ConditionSentence({
  cond,
  ruleNumber,
  index,
  combine,
  removable,
  series,
  onCombine,
  onPatch,
  onRemove,
}: {
  cond: CandleColorCondition;
  ruleNumber: number;
  index: number;
  combine: "and" | "or";
  removable: boolean;
  series: CandleSeriesOption[];
  onCombine: (combine: "and" | "or") => void;
  onPatch: (patch: Partial<CandleColorCondition>) => void;
  onRemove: () => void;
}) {
  const label = uiText(`condition ${index + 1} de la règle de bougies ${ruleNumber}`, `condition ${index + 1} of candle rule ${ruleNumber}`, `condición ${index + 1} de la regla de velas ${ruleNumber}`);
  const numeric = isNumericMetric(cond.metric);
  const unit = CANDLE_COLOR_METRICS.find((m) => m.value === cond.metric)?.unit;
  const seriesKey = candleSeriesKey(cond.series);
  const seriesOptions: SelectOption[] = [
    ...(seriesKey && !series.some((s) => s.key === seriesKey) ? [{ value: seriesKey, label: uiText("(Courbe retirée)", "(Curve removed)", "(Curva eliminada)") }] : []),
    ...(series.length === 0 && !seriesKey ? [{ value: "", label: uiText("(Aucune courbe sur les prix)", "(No curve on the prices)", "(Ninguna curva sobre los precios)") }] : []),
    ...series.map((s) => ({ value: s.key, label: s.label.charAt(0).toUpperCase() + s.label.slice(1) })),
  ];

  const setMetric = (metric: CandleColorMetric) => {
    const patch: Partial<CandleColorCondition> = { metric, ...defaultsFor(metric) };
    if (metricUsesSeries(metric) && !cond.series && series[0]) patch.series = series[0].ref;
    onPatch(patch);
  };

  return (
    <div className="lq-chart__rule-sentence">
      {index === 0 ? (
        <span className="lq-chart__rule-word">{uiText("Quand", "When", "Cuando")}</span>
      ) : (
        <span className="lq-chart__rule-pick lq-chart__rule-pick--combine">
          <Select size="small" ariaLabel={uiText(`Liaison de la ${label}`, `Link of ${label}`, `Enlace de la ${label}`)} value={combine} options={combineOptions()} onChange={onCombine} />
        </span>
      )}
      <span className="lq-chart__rule-pick lq-chart__rule-pick--series">
        <Select size="small" ariaLabel={uiText(`Mesure de la ${label}`, `Measure of ${label}`, `Medida de la ${label}`)} value={cond.metric} options={metricOptions()} onChange={setMetric} />
      </span>
      {numeric && (
        <span className="lq-chart__rule-group">
          <span className="lq-chart__rule-pick lq-chart__rule-pick--operator">
            <Select size="small" ariaLabel={uiText(`Opérateur de la ${label}`, `Operator of ${label}`, `Operador de la ${label}`)} value={cond.operator ?? "gt"} options={operatorOptions()} onChange={(operator) => onPatch({ operator, ...(operator === "between" && cond.value2 === undefined ? { value2: (cond.value ?? 0) + 1 } : {}) })} />
          </span>
          <span className="lq-chart__rule-pick lq-chart__rule-pick--number">
            <InputNumber size="small" step={cond.metric === "volume" ? 0.5 : 0.1} value={cond.value ?? 0} aria-label={uiText(`Seuil de la ${label}`, `Threshold of ${label}`, `Umbral de la ${label}`)} onChange={(v) => onPatch({ value: v === "" ? 0 : v })} />
          </span>
          {cond.operator === "between" && (
            <>
              <span className="lq-chart__rule-word">{uiText("et", "and", "y")}</span>
              <span className="lq-chart__rule-pick lq-chart__rule-pick--number">
                <InputNumber size="small" step={cond.metric === "volume" ? 0.5 : 0.1} value={cond.value2 ?? 0} aria-label={uiText(`Seconde borne de la ${label}`, `Second bound of ${label}`, `Segundo límite de la ${label}`)} onChange={(v) => onPatch({ value2: v === "" ? 0 : v })} />
              </span>
            </>
          )}
          {unit && <span className="lq-chart__rule-word">{unit}</span>}
        </span>
      )}
      {metricUsesPeriod(cond.metric) && (
        <span className="lq-chart__rule-group">
          <span className="lq-chart__rule-word">{cond.metric === "volume" ? uiText("moyenne sur", "average over", "media sobre") : uiText("sur", "over", "sobre")}</span>
          <span className="lq-chart__rule-pick lq-chart__rule-pick--number">
            <InputNumber size="small" step={1} min={1} value={cond.period ?? 20} aria-label={uiText(`Nombre de bougies de la ${label}`, `Number of candles of ${label}`, `Número de velas de la ${label}`)} onChange={(v) => onPatch({ period: v === "" ? 20 : Math.max(1, Math.round(v)) })} />
          </span>
          <span className="lq-chart__rule-word">{uiText("bougies", "candles", "velas")}</span>
        </span>
      )}
      {metricUsesSeries(cond.metric) && (
        <span className="lq-chart__rule-pick lq-chart__rule-pick--series">
          <Select
            size="small"
            ariaLabel={uiText(`Courbe de la ${label}`, `Curve of ${label}`, `Curva de la ${label}`)}
            value={seriesKey}
            options={seriesOptions}
            onChange={(key) => {
              const ref = series.find((s) => s.key === key)?.ref;
              if (ref) onPatch({ series: ref });
            }}
          />
        </span>
      )}
      {removable && (
        <button type="button" className="lq-chart__rule-icon" onClick={onRemove} aria-label={uiText(`Retirer la ${label}`, `Remove ${label}`, `Quitar la ${label}`)} title={uiText("Retirer la condition", "Remove the condition", "Quitar la condición")}>
          ×
        </button>
      )}
    </div>
  );
}
