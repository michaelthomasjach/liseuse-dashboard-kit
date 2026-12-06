import { ColorPicker } from "../../../forms/ColorPicker";
import { Checkbox } from "../../../forms/Checkbox";
import { Select, type SelectOption } from "../../../forms/Select";
import { withAlpha } from "../../../forms/colorUtils";
import { PlusIcon, TrashIcon } from "../../../icons";
import { SettingsSection } from "./IndicatorSettingsLayout";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { IndicatorAreaFill } from "../interfaces/IndicatorAreaFill.interface";
import type { StyleRuleOperand } from "../interfaces/IndicatorStyleRule.interface";
import { defaultIndicatorColor } from "../indicatorCatalog";
import {
  RULE_DOWN,
  RULE_UP,
  indicatorAreaFills,
  indicatorSeriesFields,
  newAreaFillId,
  seriesRefKey,
  stylePaneKind,
  styleSeriesOptions,
  supportsStyleRules,
  type StyleSeriesOption,
} from "../styleRules";
import { uiText } from "../uiText";

/** Valeur du menu « la base du panneau (0) ». */
const ZERO_KEY = "zero";
/** Opacité par défaut d'une zone : assez pâle pour lire les courbes au travers. */
const FILL_ALPHA = 0.25;

/** Clé d'un bord dans le menu : la base / un niveau, ou une courbe du panneau. */
function operandKey(operand: StyleRuleOperand, ownerId: string): string {
  if (operand.source === "value") return operand.value === 0 ? ZERO_KEY : `value:${operand.value}`;
  return seriesRefKey(operand, ownerId);
}

/** La clé de la ligne de l'indicateur qui borde la zone, comme dans `styleSeriesOptions`. */
function ownLineKey(field: string | undefined): string {
  return seriesRefKey({ source: "indicator", ...(field ? { field } : {}) }, "");
}

/**
 * Rubrique Style d'un indicateur, « Zones remplies » : remplir entre une ligne de l'indicateur et la base 0 du panneau,
 * ou entre elle et une autre courbe du même panneau (une autre moyenne, le volume, le RSI qui la porte…), d'une
 * couleur quand elle est au-dessus et d'une autre quand elle est en dessous — un « fill between ». Plusieurs zones, que
 * l'on ajoute, modifie et supprime ; chaque modification s'applique et s'enregistre aussitôt. Les couleurs portent
 * leur opacité (curseur du sélecteur de couleur). Voir `IndicatorAreaFill`.
 */
export function IndicatorAreaFillsEditor({
  indicator,
  indicators,
  onChange,
}: {
  indicator: Indicator;
  indicators: Indicator[];
  onChange: (fills: IndicatorAreaFill[]) => void;
}) {
  if (!supportsStyleRules(indicator)) return null;
  const fills = indicatorAreaFills(indicator);
  const series = styleSeriesOptions(indicator, indicators);
  const ownFields = indicatorSeriesFields(indicator);
  // La base 0 n'a de sens que dans un panneau séparé (volume, RSI, MACD…) : sur les prix, 0 est hors de l'échelle.
  const zeroAllowed = stylePaneKind(indicator) !== "price";
  const lineColor = indicator.color ?? defaultIndicatorColor(Math.max(0, indicators.findIndex((i) => i.id === indicator.id)));
  const firstField = ownFields[0]?.field;
  const firstKey = ownLineKey(firstField);
  // L'autre courbe la plus naturelle : celle d'un autre indicateur du panneau, à défaut une autre ligne du même.
  const otherCurve =
    series.find((s) => s.key !== firstKey && s.ref.source === "indicator" && s.ref.indicatorId) ?? series.find((s) => s.key !== firstKey);

  const update = (id: string, patch: Partial<IndicatorAreaFill>) => onChange(fills.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  const addZero = () =>
    onChange([
      ...fills,
      { id: newAreaFillId(), ...(firstField ? { field: firstField } : {}), to: { source: "value", value: 0 }, aboveColor: withAlpha(lineColor, FILL_ALPHA), belowColor: withAlpha(lineColor, FILL_ALPHA) },
    ]);
  const addBetween = () => {
    if (!otherCurve) return;
    onChange([
      ...fills,
      { id: newAreaFillId(), ...(firstField ? { field: firstField } : {}), to: otherCurve.ref, aboveColor: withAlpha(RULE_UP, FILL_ALPHA), belowColor: withAlpha(RULE_DOWN, FILL_ALPHA) },
    ]);
  };

  const addButtons = (primary: boolean) => (
    <div className="lq-ind-settings__actions">
      {zeroAllowed && (
        <button type="button" className={["lq-ind-settings__button", primary && "lq-ind-settings__button--primary"].filter(Boolean).join(" ")} onClick={addZero}>
          <PlusIcon size={14} />
          {uiText("Zone jusqu'à 0", "Zone down to 0", "Zona hasta 0")}
        </button>
      )}
      {otherCurve && (
        <button type="button" className={["lq-ind-settings__button", primary && !zeroAllowed && "lq-ind-settings__button--primary"].filter(Boolean).join(" ")} onClick={addBetween}>
          <PlusIcon size={14} />
          {uiText("Zone entre deux courbes", "Zone between two curves", "Zona entre dos curvas")}
        </button>
      )}
    </div>
  );

  // Rien à remplir : ni base 0 (sur les prix) ni autre courbe dans le panneau.
  if (!zeroAllowed && !otherCurve && fills.length === 0) return null;

  return (
    <SettingsSection
      title={uiText("Zones remplies", "Filled zones", "Zonas rellenas")}
      help={uiText(
        "Colorez l'espace entre cette courbe et la base 0 du panneau, ou entre elle et une autre courbe du panneau : une couleur quand elle est au-dessus, une autre quand elle est en dessous. Les zones se dessinent derrière les lignes ; l'opacité se règle dans le sélecteur de couleur.",
        "Color the space between this curve and the pane's 0 baseline, or between it and another curve of the pane: one color when it is above, another when it is below. Zones are drawn behind the lines; opacity is set in the color picker.",
        "Colorea el espacio entre esta curva y la base 0 del panel, o entre ella y otra curva del panel: un color cuando está por encima, otro cuando está por debajo. Las zonas se dibujan detrás de las líneas; la opacidad se ajusta en el selector de color."
      )}
    >
      {fills.length === 0 && (
        <div className="lq-ind-settings__empty-state">
          <p className="lq-ind-settings__empty">{uiText("Aucune zone. Remplissez sous la courbe, ou entre elle et une autre courbe du panneau.", "No zone. Fill below the curve, or between it and another curve of the pane.", "Ninguna zona. Rellena bajo la curva, o entre ella y otra curva del panel.")}</p>
          {addButtons(true)}
        </div>
      )}
      {fills.map((fill, k) => (
        <AreaFillRow
          key={fill.id}
          fill={fill}
          index={k}
          ownerId={indicator.id}
          ownFields={ownFields}
          series={series}
          zeroAllowed={zeroAllowed}
          onPatch={(patch) => update(fill.id, patch)}
          onRemove={() => onChange(fills.filter((f) => f.id !== fill.id))}
        />
      ))}
      {fills.length > 0 && addButtons(false)}
    </SettingsSection>
  );
}

function AreaFillRow({
  fill,
  index,
  ownerId,
  ownFields,
  series,
  zeroAllowed,
  onPatch,
  onRemove,
}: {
  fill: IndicatorAreaFill;
  index: number;
  ownerId: string;
  ownFields: { field?: string; label: string }[];
  series: StyleSeriesOption[];
  zeroAllowed: boolean;
  onPatch: (patch: Partial<IndicatorAreaFill>) => void;
  onRemove: () => void;
}) {
  const n = index + 1;
  const enabled = fill.enabled !== false;
  const aKey = ownLineKey(fill.field);
  const aLabel = series.find((s) => s.key === aKey)?.label ?? ownFields.find((f) => f.field === fill.field)?.label ?? uiText("la courbe", "the curve", "la curva");
  const bKey = operandKey(fill.to, ownerId);
  const bOption = series.find((s) => s.key === bKey);
  const isLevel = fill.to.source === "value";
  const levelText = fill.to.source === "value" ? (fill.to.value === 0 ? "0" : String(fill.to.value)) : "";
  const bLabel = isLevel ? levelText : (bOption?.label ?? uiText("l'autre courbe", "the other curve", "la otra curva"));

  const aOptions: SelectOption[] = ownFields.map((f) => ({ value: f.field ?? "", label: f.label }));
  const bOptions: SelectOption[] = [
    ...(zeroAllowed || bKey === ZERO_KEY ? [{ value: ZERO_KEY, label: uiText("0 (base du panneau)", "0 (pane baseline)", "0 (base del panel)") }] : []),
    ...(isLevel && bKey !== ZERO_KEY ? [{ value: bKey, label: uiText(`Niveau ${levelText}`, `Level ${levelText}`, `Nivel ${levelText}`) }] : []),
    ...series.filter((s) => s.key !== aKey).map((s) => ({ value: s.key, label: s.label })),
    ...(!isLevel && !bOption ? [{ value: bKey, label: uiText("(courbe retirée)", "(curve removed)", "(curva eliminada)") }] : []),
  ];
  const aboveText = isLevel ? uiText(`Au-dessus de ${levelText}`, `Above ${levelText}`, `Por encima de ${levelText}`) : `${aLabel} > ${bLabel}`;
  const belowText = isLevel ? uiText(`En dessous de ${levelText}`, `Below ${levelText}`, `Por debajo de ${levelText}`) : `${aLabel} < ${bLabel}`;

  const side = (key: "aboveColor" | "belowColor", text: string, fallback: string) => {
    const color = fill[key];
    return (
      <span className="lq-chart__rule-else">
        <Checkbox label={text} checked={!!color} onChange={(checked) => onPatch({ [key]: checked ? fallback : null })} ariaLabel={uiText(`${text} (zone ${n})`, `${text} (zone ${n})`, `${text} (zona ${n})`)} />
        {color && <ColorPicker className="lq-chart__color-input" value={color} onChange={(c) => onPatch({ [key]: c })} aria-label={uiText(`Couleur « ${text} » de la zone ${n}`, `"${text}" color of zone ${n}`, `Color «${text}» de la zona ${n}`)} />}
      </span>
    );
  };

  return (
    <div className={["lq-chart__rule", !enabled && "lq-chart__rule--disabled"].filter(Boolean).join(" ")} data-area-fill={fill.id}>
      <div className="lq-chart__rule-head">
        <Checkbox label={uiText(`Zone ${n}`, `Zone ${n}`, `Zona ${n}`)} checked={enabled} onChange={(checked) => onPatch({ enabled: checked ? undefined : false })} ariaLabel={uiText(`Activer la zone ${n}`, `Enable zone ${n}`, `Activar la zona ${n}`)} />
        <span className="lq-chart__rule-tools">
          <button type="button" className="lq-ind-settings__icon-button" onClick={onRemove} aria-label={uiText(`Supprimer la zone ${n}`, `Delete zone ${n}`, `Eliminar la zona ${n}`)} title={uiText("Supprimer", "Delete", "Eliminar")}>
            <TrashIcon size={14} />
          </button>
        </span>
      </div>
      <div className="lq-chart__rule-sentence">
        <span className="lq-chart__rule-word">{uiText("Entre", "Between", "Entre")}</span>
        {aOptions.length > 1 ? (
          <span className="lq-chart__rule-pick lq-chart__rule-pick--series">
            <Select size="small" ariaLabel={uiText(`Courbe de la zone ${n}`, `Curve of zone ${n}`, `Curva de la zona ${n}`)} value={fill.field ?? ""} options={aOptions} onChange={(field) => onPatch({ field: field || undefined })} />
          </span>
        ) : (
          <span className="lq-chart__rule-word lq-chart__rule-word--strong">{aLabel}</span>
        )}
        <span className="lq-chart__rule-group">
          <span className="lq-chart__rule-word">{uiText("et", "and", "y")}</span>
          <span className="lq-chart__rule-pick lq-chart__rule-pick--series">
            <Select
              size="small"
              ariaLabel={uiText(`Autre bord de la zone ${n}`, `Other edge of zone ${n}`, `Otro borde de la zona ${n}`)}
              value={bKey}
              options={bOptions}
              onChange={(key) => {
                if (key === ZERO_KEY) return onPatch({ to: { source: "value", value: 0 } });
                const ref = series.find((s) => s.key === key)?.ref;
                if (ref) onPatch({ to: ref });
              }}
            />
          </span>
        </span>
      </div>
      <div className="lq-chart__rule-sentence">
        {side("aboveColor", aboveText, withAlpha(RULE_UP, FILL_ALPHA))}
        {side("belowColor", belowText, withAlpha(RULE_DOWN, FILL_ALPHA))}
      </div>
    </div>
  );
}
