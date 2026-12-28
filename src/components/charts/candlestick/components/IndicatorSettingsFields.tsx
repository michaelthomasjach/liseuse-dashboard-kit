import { Fragment, useId, type ReactNode } from "react";
import { ColorPicker } from "../../../forms/ColorPicker";
import { Checkbox } from "../../../forms/Checkbox";
import { IndicatorStyleRulesEditor } from "./IndicatorStyleRulesEditor";
import { IndicatorAreaFillsEditor } from "./IndicatorAreaFillsEditor";
import { IndicatorWatermarkField } from "./IndicatorWatermarkField";
import { InputNumber } from "../../../forms/InputNumber";
import { Input } from "../../../forms/Input";
import { SUPERTREND_STRATEGY_DEFAULTS as STS } from "../supertrendStrategy";
import { LONG_SIGNAL_DEFAULTS as LSIG } from "../longSignal";
import { MA_RIBBON_DEFAULTS as RIB, maRibbonLengths, type MaRibbonType } from "../maRibbon";
import { EXPECTED_VOLATILITY_DEFAULTS as EV, EXPECTED_VOLATILITY_TIMEFRAMES } from "../expectedVolatility";
import { RANGE_DETECTION_DEFAULTS as RD } from "../rangeDetection";
import { TREND_CALC_DEFAULTS } from "../trendCalculator";
import { TREND_CALC_GROUPS } from "../trendCalculatorSettings";
import { CONFLUENCE_DEFAULTS as CFD, CONFLUENCE_DEFAULT_SOURCES, resolveConfluenceSettings, type ConfluenceSettings } from "../confluence";
import { ConfluenceSourcesEditor } from "./ConfluenceSourcesEditor";
import { MTF_INERTIA_DEFAULTS as MTI, MTF_INERTIA_TIMEFRAMES, mtfInertiaTfColor, mtfInertiaWeight, mtfTfLabel, resolveMtfInertiaSettings, type MtfInertiaSettings, type MtfInertiaTimeframe } from "../mtfInertia";
import { SR_BOUNCE_DEFAULTS as SRB } from "../srBounce";
import { CANDLE_DETECTION_DEFAULTS as CDL, CANDLE_DETECTION_PATTERNS, candleDetectionPatternEnabled } from "../candleDetection";
import { getIndicatorLanguage } from "../indicatorLanguage";
import { DONCHIAN_LINE_KEYS, DONCHIAN_LINE_LABELS, DONCHIAN_LINE_DEFAULTS, DONCHIAN_BACKGROUND_DEFAULT, resolveDonchianBackground, resolveDonchianLine } from "../donchian";
import type { DonchianLineKey, IndicatorLineStyle } from "../interfaces/IndicatorLineStyle.interface";
import { isRsiKind, resolveRsiZoneLine, rsiZonesActive, RSI_ZONE_LINE_DEFAULTS, RSI_ZONE_LINE_KEYS, RSI_ZONE_LINE_LABELS, RSI_ZONES_DEFAULT_PEAKS } from "../rsiZones";
import type { RsiZoneLineKey, RsiZoneLineStyle } from "../interfaces/RsiZoneLine.interface";
import { MACD_ZONE_LINE_DEFAULTS, MACD_ZONE_LINE_KEYS, MACD_ZONE_LINE_LABELS, MACD_ZONES_DEFAULT_PEAKS, macdZonesActive, resolveMacdZoneLine } from "../macdZones";
import type { MacdZoneLineKey } from "../interfaces/MacdZoneLine.interface";
import { DIVERGENCE_DEFAULTS as DIV, divergencesActive, supportsDivergences } from "../divergences";
import { Select, type SelectOption } from "../../../forms/Select";
import type { Indicator } from "../interfaces/Indicator.interface";
import { indicatorCatalogEntry, indicatorLabel, isFundamentalKind, defaultIndicatorColor } from "../indicatorCatalog";
import { CHOP_ZONE_TEXT_DEFAULTS, CHOP_ZONE_TEXT_SIZE_MAX, CHOP_ZONE_TEXT_SIZE_MIN, chopZonesEnabled, patchChopZoneText, resolveChopZoneText, type ChopZoneTextAlign, type ChopZoneTextStyle, type ChopZoneTextVAlign } from "../chopZones";
import { PANE_LEVEL_LINE_THEME_SWATCH, PANE_MIDLINE_THEME_SWATCH, isPaneMidline, paneLevelLines, patchPaneLevelLine, resolvePaneLevelLine } from "../paneLevelLines";
import { LineStylePicker, LineWidthPicker, type DrawingLineStyle } from "./LineStrokePickers";
import { toDateInputValue, fromDateInputValue, normalizeValueFormat, formatWithValueFormat } from "../formatting";
import type { ValueFormat } from "../interfaces/ValueFormat.interface";
import { supportsProjection, DEFAULT_PROJECTION, type IndicatorProjectionMethod } from "../indicatorProjection";
import { DefaultValue, SettingCheckRow, SettingRow, SettingsSection, indicatorDefaults } from "./IndicatorSettingsLayout";
import { uiText } from "../uiText";

export interface IndicatorSettingsFieldsProps {
  indicatorDraft: Indicator;
  setIndicatorDraft: (d: Indicator) => void;
  indicators: Indicator[];
  /** Rubrique « Zones remplies » (onglet Style). Faux : elle n'apparaît pas (fonctionnalité hors de l'offre, voir
   *  `CandlestickChartProps.showAreaFills`). Défaut vrai. */
  showAreaFills?: boolean;
  /** « Règles liées » du style conditionnel : réécrit les règles d'un autre indicateur (voir IndicatorStyleRulesEditor). */
  onChangeOwnerRules?: (ownerId: string, rules: NonNullable<Indicator["styleRules"]>) => void;
  /** Ouvre les paramètres d'un autre indicateur (lien « Ouvrir SMA(50) »). */
  onOpenIndicator?: (id: string) => void;
}

/** Couleurs « hausse / baisse » par défaut des indicateurs qui se colorent selon la tendance. */
const UP = "#26a69a";
const DOWN = "#ef5350";
/** Couleur affichée pour la ligne de signal du MACD tant qu'elle n'est pas réglée (le tracé prend alors la couleur
 *  atténuée du thème, du même gris). */
const MACD_SIGNAL_COLOR = "#787b86";

/** Un réglage numérique : libellé à gauche, champ compact à droite (unité dans le champ), et la valeur par défaut
 *  visible dès qu'on s'en écarte, qui la rétablit d'un clic. L'unité suit le champ. Un champ vidé ne change rien : c'est un état de saisie. */
function NumberSetting({
  label,
  value,
  def,
  min,
  max,
  step = 1,
  suffix,
  hint,
  onSet,
}: {
  label: string;
  value: number | undefined;
  def: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  hint?: ReactNode;
  onSet: (v: number) => void;
}) {
  const id = useId();
  const current = value ?? def;
  return (
    <SettingRow label={label} htmlFor={id} hint={hint} trailing={<DefaultValue value={current} defaultValue={def} onReset={() => onSet(def)} />}>
      <span className="lq-ind-settings__number">
        <InputNumber id={id} min={min} max={max} step={step} value={current} onChange={(v) => v !== "" && onSet(v)} />
      </span>
      {/* L'unité après le champ plutôt que dedans : tous les champs gardent leurs boutons + / − et la même largeur. */}
      {suffix && <span className="lq-ind-settings__unit">{suffix}</span>}
    </SettingRow>
  );
}

/** Un menu dans la grille : libellé à gauche, menu à droite. */
function SelectSetting<T extends string>({ label, value, options, onChange, hint, wide }: { label: string; value: T; options: SelectOption<T>[]; onChange: (v: T) => void; hint?: ReactNode; wide?: boolean }) {
  return (
    <SettingRow label={label} hint={hint} wide={wide}>
      <span className="lq-ind-settings__select">
        <Select<T> ariaLabel={label} value={value} options={options} onChange={onChange} />
      </span>
    </SettingRow>
  );
}

/** Fuseaux proposés sous le champ « Fuseau horaire » (« Vol. jour ATR ») ; tout autre nom IANA s'y tape aussi. */
const COMMON_TIME_ZONES = ["Europe/Paris", "Europe/London", "UTC", "America/New_York", "America/Chicago", "Asia/Tokyo", "Asia/Hong_Kong", "Australia/Sydney"];

/** Le fuseau de la journée de « Vol. jour ATR » : un nom IANA libre, comme l'entrée texte du script Pine. */
function TimeZoneSetting({ value, onSet }: { value: string | undefined; onSet: (v: string) => void }) {
  const id = useId();
  return (
    <SettingRow label={uiText("Fuseau horaire de la journée (00:00 → 23:59)", "Time zone of the day (00:00 → 23:59)", "Huso horario del día (00:00 → 23:59)")} htmlFor={id} hint={uiText("Nom IANA, par exemple Europe/Paris. Un nom inconnu compte en UTC.", "IANA name, for example Europe/Paris. An unknown name counts as UTC.", "Nombre IANA, por ejemplo Europe/Paris. Un nombre desconocido cuenta como UTC.")} wide>
      <Input id={id} size="small" list={`${id}-tz`} value={value ?? EV.timeZone} onChange={(e) => onSet(e.target.value)} />
      <datalist id={`${id}-tz`}>
        {COMMON_TIME_ZONES.map((tz) => (
          <option key={tz} value={tz} />
        ))}
      </datalist>
    </SettingRow>
  );
}

/** The settings modal's "Entrées" tab (see IndicatorModals.tsx) — period/stdDev plus every indicator's own bespoke
 *  inputs (MACD's three periods, ZigZag's deviation, Ichimoku's four periods, TPO's five settings, RSI/CHOP's own
 *  reference thresholds, ADX's trend threshold, correlation's own "strongly correlated" cutoff, a fundamental's
 *  value/YoY display mode…), each gated on `indicatorDraft.kind`. Rangés en sections courtes : « Calcul », « Seuils »,
 *  « Projection ». `leading` : ce qui passe avant (les paramètres d'un script). */
export function IndicatorSettingsInputs({ indicatorDraft: d, setIndicatorDraft, leading, emptyText }: IndicatorSettingsFieldsProps & { leading?: ReactNode; emptyText?: ReactNode }) {
  const set = (patch: Partial<Indicator>) => setIndicatorDraft({ ...d, ...patch });
  if (d.kind === "trendCalculator") return <TrendCalculatorSettings indicatorDraft={d} set={set} />;
  if (d.kind === "confluence") return <ConfluenceSettingsFields indicatorDraft={d} set={set} />;
  if (d.kind === "mtfInertia") return <MtfInertiaSettingsFields indicatorDraft={d} set={set} />;
  const entry = indicatorCatalogEntry(d);
  const defaults = indicatorDefaults(d);

  const calc: ReactNode[] = [];
  // Indicateur de zones : fenêtre de temps élargie (ou rétrécie) autour de celle que fournit l'application.
  if (d.customData?.draw === "zones") {
    calc.push(
      <NumberSetting key="zb" label={uiText("Marge avant", "Margin before", "Margen antes")} suffix="h" min={-168} max={168} value={d.zonePadBeforeHours} def={0} onSet={(v) => set({ zonePadBeforeHours: v === 0 ? undefined : v })} />,
      <NumberSetting key="za" label={uiText("Marge après", "Margin after", "Margen después")} suffix="h" min={-168} max={168} value={d.zonePadAfterHours} def={0} onSet={(v) => set({ zonePadAfterHours: v === 0 ? undefined : v })} />
    );
  }
  if (entry.hasPeriod) {
    calc.push(<NumberSetting key="period" label={d.kind === "supertrendStrategy" ? uiText("Période de l'ATR", "ATR period", "Período del ATR") : d.kind === "longSignal" ? uiText("Période du RSI", "RSI period", "Período del RSI") : uiText("Période", "Period", "Período")} suffix={uiText("bougies", "candles", "velas")} min={1} max={500} value={d.period} def={defaults.period} onSet={(v) => set({ period: v })} />);
  }
  if (d.kind === "donchian") {
    calc.push(
      <NumberSetting
        key="dco"
        label={uiText("Décalage", "Offset", "Desplazamiento")}
        suffix={uiText("bougies", "candles", "velas")}
        min={-500}
        max={500}
        value={d.donchianOffset}
        def={0}
        hint={uiText("Déplace les canaux vers la droite (positif) ou vers la gauche (négatif) par rapport aux bougies.", "Shifts the channels to the right (positive) or to the left (negative) relative to the candles.", "Desplaza los canales a la derecha (positivo) o a la izquierda (negativo) respecto a las velas.")}
        onSet={(v) => set({ donchianOffset: v === 0 ? undefined : v })}
      />
    );
  }
  // Lignes de zones (moyenne et extrême des derniers pics) : toujours sur « rsiZones », sur option pour le RSI.
  if (d.kind === "rsi") {
    calc.push(
      <SettingCheckRow key="rzon">
        <Checkbox
          label={uiText("Lignes de surachat et de survente calculées (moyenne et extrême des derniers pics)", "Computed overbought and oversold lines (average and extreme of the latest peaks)", "Líneas de sobrecompra y sobreventa calculadas (media y extremo de los últimos picos)")}
          checked={d.rsiZonesEnabled === true}
          onChange={(checked) => set({ rsiZonesEnabled: checked ? true : undefined })}
        />
      </SettingCheckRow>
    );
  }
  if (rsiZonesActive(d)) {
    calc.push(
      <NumberSetting
        key="rzl"
        label={uiText("Nombre de pics pris en compte", "Number of peaks used", "Número de picos considerados")}
        suffix="pics"
        min={1}
        max={500}
        value={d.rsiZonesPeaks}
        def={RSI_ZONES_DEFAULT_PEAKS}
        hint={uiText("Les derniers passages au-dessus du seuil de surachat (leur pic) et sous le seuil de survente (leur creux) dont on prend la moyenne et l'extrême.", "The latest moves above the overbought threshold (their peak) and below the oversold threshold (their trough) whose average and extreme are taken.", "Los últimos pasos por encima del umbral de sobrecompra (su pico) y por debajo del de sobreventa (su valle) de los que se toman la media y el extremo.")}
        onSet={(v) => set({ rsiZonesPeaks: v })}
      />
    );
  }
  if (entry.hasStdDev) {
    calc.push(<NumberSetting key="std" label={uiText("Écart-type", "Standard deviation", "Desviación típica")} suffix="σ" min={0.5} max={5} step={0.1} value={d.stdDev} def={2} onSet={(v) => set({ stdDev: v })} />);
  }
  if (d.kind === "macd") {
    calc.push(
      <NumberSetting key="fast" label={uiText("Moyenne rapide", "Fast average", "Media rápida")} suffix={uiText("bougies", "candles", "velas")} min={1} max={200} value={d.fastPeriod} def={12} onSet={(v) => set({ fastPeriod: v })} />,
      <NumberSetting key="slow" label={uiText("Moyenne lente", "Slow average", "Media lenta")} suffix={uiText("bougies", "candles", "velas")} min={1} max={400} value={d.slowPeriod} def={26} onSet={(v) => set({ slowPeriod: v })} />,
      <NumberSetting key="signal" label="Signal" suffix={uiText("bougies", "candles", "velas")} min={1} max={200} value={d.signalPeriod} def={9} onSet={(v) => set({ signalPeriod: v })} />,
      // Pendant des lignes de zones du RSI : moyenne et extrême des derniers pics (au-dessus de 0) et creux (en dessous).
      <SettingCheckRow key="mzon">
        <Checkbox
          label={uiText("Lignes des plus hauts, des plus bas et de leur moyenne (derniers pics au-dessus de 0 et creux en dessous)", "Lines of the highs, the lows and their average (latest peaks above 0 and troughs below)", "Líneas de los máximos, los mínimos y su media (últimos picos por encima de 0 y valles por debajo)")}
          checked={d.macdZonesEnabled === true}
          onChange={(checked) => set({ macdZonesEnabled: checked ? true : undefined })}
        />
      </SettingCheckRow>
    );
    if (d.macdZonesEnabled === true) {
      calc.push(
        <NumberSetting
          key="mzl"
          label={uiText("Nombre de pics pris en compte", "Number of peaks used", "Número de picos considerados")}
          suffix="pics"
          min={1}
          max={500}
          value={d.macdZonesPeaks}
          def={MACD_ZONES_DEFAULT_PEAKS}
          hint={uiText("Les derniers passages de la ligne MACD au-dessus de 0 (leur plus haut) et sous 0 (leur plus bas) dont on prend la moyenne et l'extrême.", "The latest moves of the MACD line above 0 (their high) and below 0 (their low) whose average and extreme are taken.", "Los últimos pasos de la línea MACD por encima de 0 (su máximo) y por debajo de 0 (su mínimo) de los que se toman la media y el extremo.")}
          onSet={(v) => set({ macdZonesPeaks: v })}
        />
      );
    }
  }
  if (d.kind === "zigzag") {
    calc.push(<NumberSetting key="zz" label={uiText("Déviation", "Deviation", "Desviación")} suffix="%" min={0.5} max={50} step={0.5} value={d.zigzagDeviation} def={5} onSet={(v) => set({ zigzagDeviation: v })} />);
  }
  if (d.kind === "maRibbon") {
    const lengths = maRibbonLengths(d.ribbonLengths);
    calc.push(
      <SelectSetting<MaRibbonType>
        key="ribt"
        label={uiText("Type de moyenne", "Average type", "Tipo de media")}
        value={d.ribbonMaType ?? RIB.maType}
        onChange={(v) => set({ ribbonMaType: v })}
        options={[
          { value: "ema", label: uiText("Exponentielle (EMA)", "Exponential (EMA)", "Exponencial (EMA)") },
          { value: "sma", label: uiText("Simple (SMA)", "Simple (SMA)", "Simple (SMA)") },
          { value: "wma", label: uiText("Pondérée (WMA)", "Weighted (WMA)", "Ponderada (WMA)") },
          { value: "hma", label: "Hull (HMA)" },
        ]}
      />,
      ...lengths.map((n, k) => (
        <NumberSetting
          key={`ribl${k}`}
          label={`${uiText("Longueur MM", "Length MA", "Longitud MM")}${k + 1}`}
          suffix={uiText("bougies", "candles", "velas")}
          min={1}
          max={1000}
          value={n}
          def={RIB.lengths[k]}
          onSet={(v) => {
            const next = [...lengths];
            next[k] = v;
            set({ ribbonLengths: next });
          }}
        />
      ))
    );
  }
  if (d.kind === "longSignal") {
    const c = uiText("bougies", "candles", "velas");
    calc.push(
      <NumberSetting key="lsf" label={uiText("SMA rapide du RSI", "Fast SMA of the RSI", "SMA rápida del RSI")} suffix={c} min={1} max={500} value={d.lsigSmaFast} def={LSIG.smaFast} onSet={(v) => set({ lsigSmaFast: v })} />,
      <NumberSetting key="lss" label={uiText("SMA lente du RSI", "Slow SMA of the RSI", "SMA lenta del RSI")} suffix={c} min={1} max={500} value={d.lsigSmaSlow} def={LSIG.smaSlow} onSet={(v) => set({ lsigSmaSlow: v })} />,
      <NumberSetting key="lmf" label={uiText("MACD : EMA rapide", "MACD: fast EMA", "MACD: EMA rápida")} suffix={c} min={1} max={500} value={d.lsigMacdFast} def={LSIG.macdFast} onSet={(v) => set({ lsigMacdFast: v })} />,
      <NumberSetting key="lms" label={uiText("MACD : EMA lente", "MACD: slow EMA", "MACD: EMA lenta")} suffix={c} min={1} max={500} value={d.lsigMacdSlow} def={LSIG.macdSlow} onSet={(v) => set({ lsigMacdSlow: v })} />,
      <NumberSetting key="lmg" label={uiText("MACD : signal", "MACD: signal", "MACD: señal")} suffix={c} min={1} max={500} value={d.lsigMacdSignal} def={LSIG.macdSignal} onSet={(v) => set({ lsigMacdSignal: v })} />,
      <NumberSetting key="llb" label={uiText("Lignes du Line Break", "Line Break lines", "Líneas del Line Break")} min={1} max={10} value={d.lsigLines} def={LSIG.lines} hint={uiText("Briques à dépasser pour retourner la tendance (Three Line Break : 3).", "Bricks to exceed to reverse the trend (Three Line Break: 3).", "Ladrillos que superar para invertir la tendencia (Three Line Break: 3).")} onSet={(v) => set({ lsigLines: v })} />,
      <NumberSetting key="llv" label={uiText("Seuil du RSI", "RSI threshold", "Umbral del RSI")} min={0} max={100} value={d.lsigLevel} def={LSIG.level} onSet={(v) => set({ lsigLevel: v })} />,
      <NumberSetting key="llk" label={uiText("RSI comparé à N bougies avant", "RSI compared with N candles earlier", "RSI comparado con N velas antes")} suffix={c} min={1} max={100} value={d.lsigLookback} def={LSIG.lookback} onSet={(v) => set({ lsigLookback: v })} />
    );
  }
  if (d.kind === "supertrendStrategy") {
    const tpHint = uiText("Multiple de la distance entre l'entrée et le stop (la ligne Supertrend à l'entrée).", "Multiple of the distance between the entry and the stop (the Supertrend line at entry).", "Múltiplo de la distancia entre la entrada y el stop (la línea Supertrend en la entrada).");
    calc.push(
      <NumberSetting key="stsf" label={uiText("Facteur (multiplicateur de l'ATR)", "Factor (ATR multiplier)", "Factor (multiplicador del ATR)")} suffix="× ATR" min={0.5} max={10} step={0.5} value={d.supertrendMultiplier} def={STS.multiplier} onSet={(v) => set({ supertrendMultiplier: v })} />,
      <NumberSetting key="sts1" label="TP1" suffix="× D" min={0.1} max={20} step={0.1} value={d.strategyTp1} def={STS.tp1} hint={tpHint} onSet={(v) => set({ strategyTp1: v })} />,
      <NumberSetting key="sts2" label="TP2" suffix="× D" min={0.1} max={20} step={0.1} value={d.strategyTp2} def={STS.tp2} onSet={(v) => set({ strategyTp2: v })} />,
      <NumberSetting key="sts3" label={uiText("TP3 (sortie)", "TP3 (exit)", "TP3 (salida)")} suffix="× D" min={0.1} max={20} step={0.1} value={d.strategyTp3} def={STS.tp3} onSet={(v) => set({ strategyTp3: v })} />
    );
  }
  if (d.kind === "supertrend") {
    calc.push(<NumberSetting key="st" label={uiText("Multiplicateur", "Multiplier", "Multiplicador")} suffix="× ATR" min={0.5} max={10} step={0.5} value={d.supertrendMultiplier} def={3} onSet={(v) => set({ supertrendMultiplier: v })} />);
  }
  if (d.kind === "chandelierExit") {
    calc.push(
      <NumberSetting key="ce" label={uiText("Multiplicateur", "Multiplier", "Multiplicador")} suffix="× ATR" min={0.5} max={10} step={0.1} value={d.chandelierMultiplier} def={3} onSet={(v) => set({ chandelierMultiplier: v })} />,
      <SettingCheckRow key="ceclose">
        <Checkbox label={uiText("Extrêmes sur les clôtures", "Extremes on closes", "Extremos sobre los cierres")} checked={d.chandelierUseClose ?? true} onChange={(checked) => set({ chandelierUseClose: checked })} />
      </SettingCheckRow>
    );
  }
  if (d.kind === "parabolicSar") {
    calc.push(
      <NumberSetting key="sarstep" label={uiText("Pas", "Step", "Paso")} min={0.01} max={1} step={0.01} value={d.sarStep} def={0.02} onSet={(v) => set({ sarStep: v })} />,
      <NumberSetting key="sarmax" label={uiText("Maximum", uiText("Maximum", "Maximum", "Máximo"), "Máximo")} min={0.05} max={1} step={0.05} value={d.sarMax} def={0.2} onSet={(v) => set({ sarMax: v })} />
    );
  }
  if (d.kind === "gaps") {
    calc.push(<NumberSetting key="gaps" label={uiText("Écart minimum", "Minimum gap", "Diferencia mínima")} suffix="%" min={0} max={20} step={0.1} value={d.gapsMinPercent} def={0.1} onSet={(v) => set({ gapsMinPercent: v })} />);
  }
  if (d.kind === "pivotPoints") {
    calc.push(
      <SelectSetting
        key="pivottype"
        label={uiText("Type", uiText("Type", "Type", "Tipo"), "Tipo")}
        value={d.pivotType ?? "classic"}
        onChange={(v) => set({ pivotType: v })}
        options={[
          { value: "classic", label: "Classic" },
          { value: "fibonacci", label: "Fibonacci" },
          { value: "woodie", label: "Woodie" },
          { value: "camarilla", label: "Camarilla" },
        ]}
      />,
      <SelectSetting
        key="pivotperiod"
        label={uiText("Période de référence", "Reference period", "Período de referencia")}
        value={d.pivotPeriod ?? "weekly"}
        onChange={(v) => set({ pivotPeriod: v })}
        options={[
          { value: "daily", label: uiText("Journalière", "Daily", "Diaria") },
          { value: "weekly", label: uiText("Hebdomadaire", "Weekly", "Semanal") },
          { value: "monthly", label: uiText("Mensuelle", "Monthly", "Mensual") },
        ]}
      />
    );
  }
  if (d.kind === "expectedVolatility") {
    calc.push(
      <NumberSetting key="evatr" label={uiText("Période de l'ATR", "ATR period", "Período del ATR")} suffix={uiText("bougies", "candles", "velas")} min={1} max={500} value={d.period} def={EV.atrPeriod} onSet={(v) => set({ period: v })} />,
      <NumberSetting key="evsma" label={uiText("Période de la SMA de l'ATR", "Period of the ATR's SMA", "Período de la SMA del ATR")} suffix={uiText("bougies", "candles", "velas")} min={1} max={500} value={d.expVolSmaPeriod} def={EV.smaPeriod} onSet={(v) => set({ expVolSmaPeriod: v })} />,
      <SelectSetting
        key="evtf"
        label={uiText("Échelle de temps de l'ATR (et durée des lignes)", "ATR timeframe (and line duration)", "Temporalidad del ATR (y duración de las líneas)")}
        value={d.expVolTimeframe ?? EV.timeframe}
        onChange={(v) => set({ expVolTimeframe: v })}
        options={EXPECTED_VOLATILITY_TIMEFRAMES}
        wide
      />,
      <TimeZoneSetting key="evtz" value={d.expVolTimeZone} onSet={(v) => set({ expVolTimeZone: v })} />,
      <NumberSetting key="evn" label={uiText("Nombre de séances affichées", "Number of sessions shown", "Número de sesiones mostradas")} min={1} max={60} value={d.expVolSessions} def={EV.sessions} onSet={(v) => set({ expVolSessions: v })} />
    );
  }
  if (d.kind === "rangeDetection") {
    calc.push(
      <NumberSetting key="rdchop" label={uiText("Période du CHOP", "CHOP period", "Período del CHOP")} suffix={uiText("bougies", "candles", "velas")} min={2} max={200} value={d.period} def={RD.chopPeriod} onSet={(v) => set({ period: v })} />,
      <NumberSetting key="rdatr" label={uiText("Période de l'ATR", "ATR period", "Período del ATR")} suffix={uiText("bougies", "candles", "velas")} min={1} max={200} value={d.rangeAtrPeriod} def={RD.atrPeriod} onSet={(v) => set({ rangeAtrPeriod: v })} />,
      <NumberSetting key="rdlb" label={uiText("Fenêtre de comparaison de la volatilité", "Volatility comparison window", "Ventana de comparación de la volatilidad")} suffix={uiText("bougies", "candles", "velas")} min={20} max={1000} value={d.rangeVolLookback} def={RD.volLookback} onSet={(v) => set({ rangeVolLookback: v })} />,
      <NumberSetting key="rdvf" label={uiText("Moyenne courte du volume", "Short volume average", "Media corta del volumen")} suffix={uiText("bougies", "candles", "velas")} min={1} max={200} value={d.rangeVolumeFast} def={RD.volumeFast} onSet={(v) => set({ rangeVolumeFast: v })} />,
      <NumberSetting key="rdvs" label={uiText("Moyenne longue du volume", "Long volume average", "Media larga del volumen")} suffix={uiText("bougies", "candles", "velas")} min={2} max={500} value={d.rangeVolumeSlow} def={RD.volumeSlow} onSet={(v) => set({ rangeVolumeSlow: v })} />,
      <NumberSetting key="rdsl" label={uiText("Écart des pentes (précocité)", "Slope gap (earliness)", "Diferencia de pendientes (precocidad)")} suffix={uiText("bougies", "candles", "velas")} min={1} max={20} value={d.rangeSlopeBars} def={RD.slopeBars} hint={uiText("Plus court : détection plus précoce, mais plus de fausses alertes.", "Shorter: earlier detection, but more false alerts.", "Más corto: detección más temprana, pero más falsas alertas.")} onSet={(v) => set({ rangeSlopeBars: v })} />
    );
  }
  if (d.kind === "srBounce") {
    calc.push(
      <NumberSetting key="srbp" label={uiText("Bougies analysées", "Candles analysed", "Velas analizadas")} suffix={uiText("bougies", "candles", "velas")} min={30} max={2000} value={d.period} def={SRB.lookback} hint={uiText("La fenêtre dans laquelle les zones sont cherchées et leurs contacts passés comptés.", "The window in which zones are searched for and their past touches counted.", "La ventana en la que se buscan las zonas y se cuentan sus contactos pasados.")} onSet={(v) => set({ period: v })} />,
      <NumberSetting key="srbz" label={uiText("Nombre de zones", "Number of zones", "Número de zonas")} min={1} max={20} value={d.srbMaxZones} def={SRB.maxZones} hint={uiText("Les zones les plus proches du prix sont gardées.", "The zones closest to the price are kept.", "Se conservan las zonas más cercanas al precio.")} onSet={(v) => set({ srbMaxZones: v })} />,
      <NumberSetting key="srbs" label={uiText("Largeur des pivots", "Pivot width", "Anchura de los pivotes")} suffix={uiText("bougies", "candles", "velas")} min={1} max={10} value={d.srbSwingSpan} def={SRB.swingSpan} hint={uiText("Un sommet (ou un creux) doit dépasser ce nombre de bougies de chaque côté.", "A high (or a low) must exceed this number of candles on each side.", "Un máximo (o un mínimo) debe superar este número de velas a cada lado.")} onSet={(v) => set({ srbSwingSpan: v })} />,
      <NumberSetting key="srbh" label={uiText("Horizon d'un contact", "Touch horizon", "Horizonte de un contacto")} suffix={uiText("bougies", "candles", "velas")} min={2} max={60} value={d.srbHorizon} def={SRB.horizon} hint={uiText("Délai laissé au prix, après un contact passé, pour rebondir d'1 ATR ou casser la zone.", "Time given to the price, after a past touch, to bounce by 1 ATR or break the zone.", "Plazo dado al precio, tras un contacto pasado, para rebotar 1 ATR o romper la zona.")} onSet={(v) => set({ srbHorizon: v })} />,
      <NumberSetting key="srba" label={uiText("Période de l'ATR", "ATR period", "Período del ATR")} suffix={uiText("bougies", "candles", "velas")} min={2} max={200} value={d.srbAtrPeriod} def={SRB.atrPeriod} onSet={(v) => set({ srbAtrPeriod: v })} />,
      <NumberSetting key="srbx" label={uiText("Période de l'ADX", "ADX period", "Período del ADX")} suffix={uiText("bougies", "candles", "velas")} min={2} max={200} value={d.srbAdxPeriod} def={SRB.adxPeriod} onSet={(v) => set({ srbAdxPeriod: v })} />,
      <NumberSetting key="srbe" label={uiText("Période de l'EMA", "EMA period", "Período de la EMA")} suffix={uiText("bougies", "candles", "velas")} min={2} max={500} value={d.srbEmaPeriod} def={SRB.emaPeriod} onSet={(v) => set({ srbEmaPeriod: v })} />,
      <NumberSetting key="srbm" label={uiText("Période de la SMA", "SMA period", "Período de la SMA")} suffix={uiText("bougies", "candles", "velas")} min={2} max={500} value={d.srbSmaPeriod} def={SRB.smaPeriod} onSet={(v) => set({ srbSmaPeriod: v })} />,
      <NumberSetting key="srbl" label={uiText("Période de la SMA longue", "Long SMA period", "Período de la SMA larga")} suffix={uiText("bougies", "candles", "velas")} min={2} max={1000} value={d.srbSmaLongPeriod} def={SRB.smaLongPeriod} onSet={(v) => set({ srbSmaLongPeriod: v })} />,
      <NumberSetting key="srbb" label={uiText("Période de Bollinger", "Bollinger period", "Período de Bollinger")} suffix={uiText("bougies", "candles", "velas")} min={2} max={500} value={d.srbBbPeriod} def={SRB.bbPeriod} onSet={(v) => set({ srbBbPeriod: v })} />,
      <NumberSetting key="srbd" label={uiText("Écart-type de Bollinger", "Bollinger standard deviation", "Desviación típica de Bollinger")} suffix="σ" min={0.5} max={5} step={0.1} value={d.srbBbStdDev} def={SRB.bbStdDev} onSet={(v) => set({ srbBbStdDev: v })} />
    );
  }
  if (d.kind === "supportResistance") {
    calc.push(<NumberSetting key="sr" label={uiText("Nombre de niveaux", "Number of levels", "Número de niveles")} min={1} max={20} value={d.srMaxLevels} def={6} onSet={(v) => set({ srMaxLevels: v })} />);
  }
  if (d.kind === "patternRecognition" || d.kind === "candleRecognition") {
    calc.push(<RecognitionDateRow key="date" indicatorDraft={d} set={set} />);
  }
  if (d.kind === "candleDetection") {
    const scope = d.cdlScope === "all" ? "all" : "last";
    calc.push(
      <SelectSetting<"last" | "all">
        key="cdlscope"
        label={uiText("Bougies analysées", "Candles analysed", "Velas analizadas")}
        value={scope}
        options={[
          { value: "last", label: uiText("Dernière bougie", "Last candle", "Última vela") },
          { value: "all", label: uiText("Tout l'historique", "Full history", "Todo el historial") },
        ]}
        hint={scope === "last" ? uiText("La figure formée par la bougie du moment, mise à jour à chaque nouvelle bougie.", "The pattern formed by the current candle, updated at each new candle.", "La figura formada por la vela actual, actualizada en cada nueva vela.") : uiText("Un tag sur chaque bougie passée qui achève une figure.", "A tag on each past candle that completes a pattern.", "Una etiqueta en cada vela pasada que completa una figura.")}
        onChange={(v) => set({ cdlScope: v })}
      />
    );
    if (scope === "last") calc.push(<RecognitionDateRow key="date" indicatorDraft={d} set={set} />);
  }
  if (d.kind === "ichimoku") {
    calc.push(
      <NumberSetting key="ic" label="Conversion" suffix={uiText("bougies", "candles", "velas")} min={1} max={100} value={d.ichimokuConversionPeriod} def={9} onSet={(v) => set({ ichimokuConversionPeriod: v })} />,
      <NumberSetting key="ib" label={uiText("Base", uiText("Base", "Base", "Base"), uiText("Base", "Base", "Base"))} suffix={uiText("bougies", "candles", "velas")} min={1} max={200} value={d.ichimokuBasePeriod} def={26} onSet={(v) => set({ ichimokuBasePeriod: v })} />,
      <NumberSetting key="is" label="Span B" suffix={uiText("bougies", "candles", "velas")} min={1} max={300} value={d.ichimokuSpanPeriod} def={52} onSet={(v) => set({ ichimokuSpanPeriod: v })} />,
      <NumberSetting key="id" label={uiText("Déplacement", "Displacement", "Desplazamiento")} suffix={uiText("bougies", "candles", "velas")} min={1} max={200} value={d.ichimokuDisplacement} def={26} onSet={(v) => set({ ichimokuDisplacement: v })} />
    );
  }
  if (d.kind === "tpo") {
    calc.push(
      <NumberSetting key="tb" label={uiText("Taille du bloc", "Block size", "Tamaño del bloque")} suffix="min" min={1} max={1440} step={5} value={d.tpoBlockMinutes} def={30} onSet={(v) => set({ tpoBlockMinutes: v })} />,
      <NumberSetting key="tr" label={uiText("Lignes de prix", "Price rows", "Filas de precio")} min={5} max={100} value={d.tpoRowCount} def={24} onSet={(v) => set({ tpoRowCount: v })} />,
      <NumberSetting key="tv" label={uiText("Zone de valeur", "Value area", "Área de valor")} suffix="%" min={1} max={100} value={d.tpoValueAreaPercent} def={70} onSet={(v) => set({ tpoValueAreaPercent: v })} />,
      <SelectSetting
        key="tl"
        label={uiText("Étiquettes", "Labels", "Etiquetas")}
        value={d.tpoLabelStyle ?? "letters"}
        onChange={(v) => set({ tpoLabelStyle: v })}
        options={[
          { value: "letters", label: uiText("Lettres", "Letters", "Letras") },
          { value: "numbers", label: uiText("Chiffres", "Numbers", "Números") },
        ]}
      />
    );
  }
  if (isFundamentalKind(d.kind)) {
    calc.push(
      <SelectSetting
        key="fund"
        label={uiText("Valeur affichée", "Value shown", "Valor mostrado")}
        value={d.fundamentalDisplayMode ?? "value"}
        onChange={(v) => set({ fundamentalDisplayMode: v })}
        options={[
          { value: "value", label: uiText("Valeur", "Value", "Valor") },
          { value: "yoyChange", label: uiText("Variation sur 1 an (%)", "1-year change (%)", "Variación a 1 año (%)") },
        ]}
      />
    );
  }

  const thresholds: ReactNode[] = [];
  if (isRsiKind(d.kind)) {
    thresholds.push(
      <NumberSetting key="ob" label={uiText("Surachat", "Overbought", "Sobrecompra")} min={50} max={99} value={d.rsiOverbought} def={70} onSet={(v) => set({ rsiOverbought: v })} />,
      <NumberSetting key="os" label={uiText("Survente", "Oversold", "Sobreventa")} min={1} max={50} value={d.rsiOversold} def={30} onSet={(v) => set({ rsiOversold: v })} />
    );
  }
  if (d.kind === "chop") {
    thresholds.push(
      // Zones de lecture : lignes aux deux seuils et texte de chaque zone (activées par défaut, voir chopZones.ts).
      <SettingCheckRow key="czon">
        <Checkbox
          label={uiText("Zones de lecture : lignes aux seuils et texte de chaque zone", "Reading zones: lines at the thresholds and a label in each zone", "Zonas de lectura: líneas en los umbrales y texto en cada zona")}
          checked={chopZonesEnabled(d)}
          onChange={(checked) => set({ chopZones: checked ? undefined : false })}
        />
      </SettingCheckRow>,
      <NumberSetting key="cu" label={uiText("Haut (marché indécis)", "High (choppy market)", "Alto (mercado indeciso)")} min={50} max={99} step={0.1} value={d.chopUpperThreshold} def={61.8} onSet={(v) => set({ chopUpperThreshold: v })} />,
      <NumberSetting key="cl" label={uiText("Bas (directionnel)", "Low (trending)", "Bajo (direccional)")} min={1} max={50} step={0.1} value={d.chopLowerThreshold} def={38.2} onSet={(v) => set({ chopLowerThreshold: v })} />
    );
  }
  if (d.kind === "rangeDetection") {
    thresholds.push(
      <NumberSetting key="rdce" label={uiText("CHOP : début de range (s'il monte)", "CHOP: range start (if rising)", "CHOP: inicio de rango (si sube)")} min={30} max={90} step={0.1} value={d.rangeChopEarly} def={RD.chopEarly} onSet={(v) => set({ rangeChopEarly: v })} />,
      <NumberSetting key="rdcc" label={uiText("CHOP : range établi", "CHOP: established range", "CHOP: rango establecido")} min={40} max={99} step={0.1} value={d.rangeChopConfirm} def={RD.chopConfirm} onSet={(v) => set({ rangeChopConfirm: v })} />,
      <NumberSetting key="rdct" label={uiText("CHOP : tendance franche (aucun range) sous", "CHOP: clear trend (no range) below", "CHOP: tendencia clara (sin rango) por debajo de")} min={1} max={50} step={0.1} value={d.rangeChopTrend} def={RD.chopTrend} onSet={(v) => set({ rangeChopTrend: v })} />,
      <NumberSetting key="rdvp" label={uiText("Volatilité contractée sous le centile", "Volatility contracted below percentile", "Volatilidad contraída por debajo del percentil")} suffix="%" min={5} max={60} value={d.rangeVolPercentile} def={RD.volPercentile} onSet={(v) => set({ rangeVolPercentile: v })} />,
      <NumberSetting key="rdbo" label={uiText("Cassure au-delà de", "Breakout beyond", "Ruptura más allá de")} suffix="× ATR" min={0} max={5} step={0.1} value={d.rangeBreakoutAtr} def={RD.breakoutAtr} onSet={(v) => set({ rangeBreakoutAtr: v })} />,
      <NumberSetting key="rdgr" label={uiText("Bougies sans signal tolérées", "Candles without signal tolerated", "Velas sin señal toleradas")} min={0} max={30} value={d.rangeGraceBars} def={RD.graceBars} onSet={(v) => set({ rangeGraceBars: v })} />,
      <NumberSetting key="rdmin" label={uiText("Durée minimale d'une zone terminée", "Minimum length of a finished zone", "Duración mínima de una zona terminada")} suffix={uiText("bougies", "candles", "velas")} min={1} max={100} value={d.rangeMinBars} def={RD.minBars} onSet={(v) => set({ rangeMinBars: v })} />
    );
  }
  if (d.kind === "candleDetection") {
    thresholds.push(
      <NumberSetting key="cdldoji" label={uiText("Corps du doji, au plus", "Doji body, at most", "Cuerpo del doji, como máximo")} suffix={uiText("% de l'amplitude", "% of the range", "% del rango")} min={1} max={30} value={d.cdlDojiBodyPercent} def={CDL.dojiBodyPercent} onSet={(v) => set({ cdlDojiBodyPercent: v })} />,
      <NumberSetting key="cdlwick" label={uiText("Longue mèche (marteau, pendu, étoile filante)", "Long wick (hammer, hanging man, shooting star)", "Mecha larga (martillo, hombre colgado, estrella fugaz)")} suffix={uiText("× le corps", "× the body", "× el cuerpo")} min={1} max={5} step={0.5} value={d.cdlWickRatio} def={CDL.wickRatio} onSet={(v) => set({ cdlWickRatio: v })} />,
      <NumberSetting key="cdllong" label={uiText("Corps d'une grande bougie, au moins", "Body of a long candle, at least", "Cuerpo de una vela grande, como mínimo")} suffix={uiText("% de l'amplitude", "% of the range", "% del rango")} min={20} max={90} step={5} value={d.cdlLongBodyPercent} def={CDL.longBodyPercent} hint={uiText("Première bougie d'un harami, d'une étoile, d'une pénétrante ; chaque soldat ou corbeau.", "First candle of a harami, a star, a piercing pattern; each soldier or crow.", "Primera vela de un harami, una estrella, una penetrante; cada soldado o cuervo.")} onSet={(v) => set({ cdlLongBodyPercent: v })} />,
      <NumberSetting key="cdltrend" label={uiText("Tendance lue avant la bougie", "Trend read before the candle", "Tendencia leída antes de la vela")} suffix={uiText("bougies", "candles", "velas")} min={2} max={50} value={d.cdlTrendLookback} def={CDL.trendLookback} hint={uiText("Départage le marteau du pendu, le marteau inversé de l'étoile filante.", "Tells the hammer from the hanging man, the inverted hammer from the shooting star.", "Distingue el martillo del hombre colgado, el martillo invertido de la estrella fugaz.")} onSet={(v) => set({ cdlTrendLookback: v })} />
    );
  }
  if (d.kind === "adx") {
    thresholds.push(<NumberSetting key="adx" label={uiText("Tendance forte", "Strong trend", "Tendencia fuerte")} min={5} max={60} value={d.adxThreshold} def={25} onSet={(v) => set({ adxThreshold: v })} />);
  }
  if (d.kind === "correlation") {
    thresholds.push(
      <NumberSetting key="corr" label={uiText("Corrélation forte", "Strong correlation", "Correlación fuerte")} min={0.1} max={1} step={0.05} value={d.correlationStrongThreshold} def={0.7} onSet={(v) => set({ correlationStrongThreshold: v })} />
    );
  }

  // Divergences (RSI, MACD) : la détection ; couleurs et affichage dans l'onglet Style.
  const divergence: ReactNode[] = [];
  if (supportsDivergences(d)) {
    divergence.push(
      <SettingCheckRow key="div">
        <Checkbox label={uiText("Afficher les divergences haussières et baissières", "Show bullish and bearish divergences", "Mostrar las divergencias alcistas y bajistas")} checked={d.divergences === true} onChange={(checked) => set({ divergences: checked ? true : undefined })} />
      </SettingCheckRow>
    );
    if (d.divergences === true) {
      divergence.push(
        <SettingCheckRow key="divh">
          <Checkbox
            label={uiText("Divergences cachées aussi (continuation de tendance)", "Hidden divergences too (trend continuation)", "También divergencias ocultas (continuación de tendencia)")}
            checked={d.divergenceHidden === true}
            onChange={(checked) => set({ divergenceHidden: checked ? true : undefined })}
          />
        </SettingCheckRow>,
        <NumberSetting
          key="divl"
          label={uiText("Pivot : bougies à gauche", "Pivot: candles on the left", "Pivote: velas a la izquierda")}
          suffix={uiText("bougies", "candles", "velas")}
          min={1}
          max={50}
          value={d.divergencePivotLeft}
          def={DIV.pivotLeft}
          hint={uiText("Un sommet de l'indicateur doit dépasser ce nombre de bougies avant lui (un creux, être sous elles).", "A high of the indicator must exceed this number of candles before it (a low, be below them).", "Un máximo del indicador debe superar este número de velas anteriores (un mínimo, quedar por debajo).")}
          onSet={(v) => set({ divergencePivotLeft: v })}
        />,
        <NumberSetting
          key="divr"
          label={uiText("Pivot : bougies à droite", "Pivot: candles on the right", "Pivote: velas a la derecha")}
          suffix={uiText("bougies", "candles", "velas")}
          min={1}
          max={50}
          value={d.divergencePivotRight}
          def={DIV.pivotRight}
          hint={uiText("Et ce nombre de bougies après lui : une divergence n'apparaît qu'une fois ces bougies passées, puis ne bouge plus.", "And this number of candles after it: a divergence only appears once these candles have passed, then no longer moves.", "Y este número de velas posteriores: una divergencia solo aparece una vez pasadas estas velas, y luego ya no se mueve.")}
          onSet={(v) => set({ divergencePivotRight: v })}
        />,
        <NumberSetting
          key="divmin"
          label={uiText("Écart minimal entre deux pivots", "Minimum gap between two pivots", "Distancia mínima entre dos pivotes")}
          suffix={uiText("bougies", "candles", "velas")}
          min={1}
          max={500}
          value={d.divergenceMinBars}
          def={DIV.minBars}
          onSet={(v) => set({ divergenceMinBars: v })}
        />,
        <NumberSetting
          key="divmax"
          label={uiText("Écart maximal entre deux pivots", "Maximum gap between two pivots", "Distancia máxima entre dos pivotes")}
          suffix={uiText("bougies", "candles", "velas")}
          min={2}
          max={500}
          value={d.divergenceMaxBars}
          def={DIV.maxBars}
          hint={uiText("Deux pivots plus éloignés ne sont pas comparés.", "Two pivots further apart are not compared.", "Dos pivotes más alejados no se comparan.")}
          onSet={(v) => set({ divergenceMaxBars: v })}
        />
      );
    }
  }

  const projection = supportsProjection(d);
  const patterns = d.kind === "candleDetection";
  if (calc.length === 0 && thresholds.length === 0 && divergence.length === 0 && !projection && !leading && !patterns) {
    return <p className="lq-ind-settings__empty">{uiText("Cet indicateur n'a pas de paramètres de calcul.", "This indicator has no calculation settings.", "Este indicador no tiene parámetros de cálculo.")}</p>;
  }

  return (
    <div className="lq-ind-settings">
      {leading}
      {emptyText && !leading && calc.length === 0 && thresholds.length === 0 && !projection && <p className="lq-ind-settings__empty">{emptyText}</p>}
      {patterns && <CandlePatternsSection indicatorDraft={d} set={set} />}
      {calc.length > 0 && <SettingsSection title={uiText("Calcul", "Calculation", "Cálculo")}>{calc}</SettingsSection>}
      {thresholds.length > 0 && <SettingsSection title={uiText("Seuils", "Thresholds", "Umbrales")}>{thresholds}</SettingsSection>}
      {divergence.length > 0 && (
        <SettingsSection
          title={uiText("Divergences", uiText("Divergences", "Divergences", "Divergencias"), "Divergencias")}
          help={uiText(
            `Baissière : le prix fait un plus haut plus haut quand ${d.kind === "macd" ? "la ligne MACD" : "le RSI"} fait un sommet plus bas ; haussière : le prix fait un plus bas plus bas quand ${d.kind === "macd" ? "elle" : "il"} fait un creux plus haut. Comparées entre deux pivots de l'indicateur, tracées dans le panneau et sur les prix.`,
            `Bearish: price makes a higher high while ${d.kind === "macd" ? "the MACD line" : "the RSI"} makes a lower high; bullish: price makes a lower low while it makes a higher low. Compared between two pivots of the indicator, drawn in the pane and on the price chart.`,
            `Bajista: el precio marca un máximo más alto mientras ${d.kind === "macd" ? "la línea MACD" : "el RSI"} marca un máximo más bajo; alcista: el precio marca un mínimo más bajo mientras marca un mínimo más alto. Comparadas entre dos pivotes del indicador, trazadas en el panel y en el gráfico de precios.`
          )}
        >
          {divergence}
        </SettingsSection>
      )}
      {/* Projection. Last on purpose: it does not describe the indicator, it describes a guess about where the
          indicator is going. Only for the kinds whose values are a level that continues — see `supportsProjection`. */}
      {projection && <ProjectionSection indicatorDraft={d} set={set} />}
    </div>
  );
}

/** « Calculateur tendance MTF » : tous les réglages du script, dans ses groupes, avec ses bulles d'aide. */
function TrendCalculatorSettings({ indicatorDraft: d, set }: { indicatorDraft: Indicator; set: (patch: Partial<Indicator>) => void }) {
  const cur = { ...TREND_CALC_DEFAULTS, ...(d.trendCalc ?? {}) } as Record<string, unknown>;
  const put = (key: string, v: unknown) => set({ trendCalc: { ...(d.trendCalc ?? {}), [key]: v } });
  return (
    <div className="lq-ind-settings">
      {TREND_CALC_GROUPS.map((g) => (
        <SettingsSection key={g.title} title={g.title}>
          {g.fields.map((f) => {
            const def = (TREND_CALC_DEFAULTS as unknown as Record<string, unknown>)[f.key];
            if (f.type === "number")
              return <NumberSetting key={f.key} label={f.label} min={f.min} max={f.max} step={f.step} value={cur[f.key] as number} def={def as number} hint={f.hint} onSet={(v) => put(f.key, v)} />;
            if (f.type === "select")
              return <SelectSetting key={f.key} label={f.label} hint={f.hint} wide value={cur[f.key] as string} options={f.options.map((o) => ({ value: o, label: o }))} onChange={(v) => put(f.key, v)} />;
            return (
              <SettingCheckRow key={f.key} hint={f.hint}>
                <Checkbox label={f.label} checked={Boolean(cur[f.key])} onChange={(checked) => put(f.key, checked)} />
              </SettingCheckRow>
            );
          })}
        </SettingsSection>
      ))}
    </div>
  );
}

/** « Confluence des niveaux » : la liste des sources (activer, régler, ajouter, retirer), la tolérance du regroupement, le score
 *  et l'affichage. */
function ConfluenceSettingsFields({ indicatorDraft: d, set }: { indicatorDraft: Indicator; set: (patch: Partial<Indicator>) => void }) {
  const cfg = resolveConfluenceSettings(d.confluence);
  const put = (patch: Partial<ConfluenceSettings>) => set({ confluence: { ...(d.confluence ?? {}), ...patch } });
  const check = (key: "tfWeighting" | "showLevels" | "showLabels", label: string, hint?: string) => (
    <SettingCheckRow key={key} hint={hint}>
      <Checkbox label={label} checked={cfg[key]} onChange={(checked) => put({ [key]: checked })} />
    </SettingCheckRow>
  );
  return (
    <div className="lq-ind-settings">
      <SettingsSection
        title={uiText("Sources des niveaux", "Level sources", "Fuentes de niveles")}
        help={uiText(
          "Chaque source donne ses niveaux actuels (une moyenne mobile, les retracements d'un swing, les pivots du jour…). Une zone de confluence réunit des niveaux de sources différentes à moins d'une tolérance les uns des autres. Décochez une source pour l'ignorer, ajoutez-en autant que vous voulez (par exemple SMA 50 en 1 h et SMA 200 en 1 jour).",
          "Each source gives its current levels (a moving average, a swing's retracements, today's pivots…). A confluence zone gathers levels from different sources within one tolerance of each other. Untick a source to ignore it, add as many as you like (for example SMA 50 on 1H and SMA 200 on 1D).",
          "Cada fuente da sus niveles actuales. Una zona de confluencia reúne niveles de fuentes distintas a menos de una tolerancia."
        )}
        aside={
          <button type="button" className="lq-ind-settings__link" disabled={!d.confluence?.sources} onClick={() => put({ sources: CONFLUENCE_DEFAULT_SOURCES.map((x) => ({ ...x })) })}>
            {uiText("Par défaut", "Default", "Por defecto")}
          </button>
        }
      >
        <ConfluenceSourcesEditor sources={cfg.sources} onChange={(sources) => put({ sources })} />
      </SettingsSection>
      <SettingsSection
        title={uiText("Regroupement", "Clustering", "Agrupación")}
        help={uiText(
          "Les niveaux sont triés par prix ; une zone prend tous ceux qui tiennent dans la tolérance à partir du plus bas. Avec l'ATR, la tolérance suit la volatilité de l'unité affichée.",
          "Levels are sorted by price; a zone takes every level that fits within the tolerance from the lowest one. With ATR, the tolerance follows the volatility of the displayed timeframe.",
          "Los niveles se ordenan por precio; una zona toma los que caben en la tolerancia."
        )}
      >
        <SelectSetting<ConfluenceSettings["toleranceMode"]>
          label={uiText("Tolérance en", "Tolerance as", "Tolerancia en")}
          value={cfg.toleranceMode}
          options={[
            { value: "atr", label: uiText("Fraction d'ATR", "Fraction of ATR", "Fracción de ATR") },
            { value: "percent", label: uiText("% du cours", "% of price", "% del precio") },
          ]}
          onChange={(v) => put({ toleranceMode: v })}
        />
        {cfg.toleranceMode === "atr" ? (
          <>
            <NumberSetting label={uiText("Tolérance", "Tolerance", "Tolerancia")} suffix="× ATR" min={0.01} max={5} step={0.05} value={cfg.toleranceAtr} def={CFD.toleranceAtr} onSet={(v) => put({ toleranceAtr: v })} />
            <NumberSetting label={uiText("Période de l'ATR", "ATR period", "Período del ATR")} min={2} max={200} value={cfg.atrPeriod} def={CFD.atrPeriod} onSet={(v) => put({ atrPeriod: v })} />
          </>
        ) : (
          <NumberSetting label={uiText("Tolérance", "Tolerance", "Tolerancia")} suffix="%" min={0.001} max={10} step={0.05} value={cfg.tolerancePct} def={CFD.tolerancePct} onSet={(v) => put({ tolerancePct: v })} />
        )}
      </SettingsSection>
      <SettingsSection
        title={uiText("Score", "Score", "Puntuación")}
        help={uiText(
          "Score d'une zone = somme, pour chaque source distincte, de son poids × le poids de son unité de temps (moins de 1 h : 0,75 ; 1 h : 1 ; 4 h : 1,25 ; 1 jour : 1,5 ; 1 semaine : 2 ; 1 mois : 2,5). Deux niveaux d'une même source ne comptent qu'une fois.",
          "Zone score = sum, over each distinct source, of its weight × its timeframe weight (under 1H: 0.75; 1H: 1; 4H: 1.25; 1D: 1.5; 1W: 2; 1M: 2.5). Two levels of the same source count once.",
          "Puntuación = suma del peso de cada fuente distinta × peso de su unidad."
        )}
      >
        {check("tfWeighting", uiText("Les grandes unités de temps pèsent plus", "Higher timeframes weigh more", "Las unidades grandes pesan más"))}
        <NumberSetting label={uiText("Sources minimum par zone", "Minimum sources per zone", "Fuentes mínimas por zona")} min={1} max={20} value={cfg.minSources} def={CFD.minSources} onSet={(v) => put({ minSources: v })} />
        <NumberSetting label={uiText("Score minimum", "Minimum score", "Puntuación mínima")} min={0} max={100} step={0.25} value={cfg.minScore} def={CFD.minScore} onSet={(v) => put({ minScore: v })} />
        <NumberSetting label={uiText("Zones au-dessus du cours", "Zones above price", "Zonas sobre el precio")} min={0} max={20} value={cfg.maxAbove} def={CFD.maxAbove} hint={uiText("Les plus proches du cours (résistances).", "The nearest to price (resistances).", "Las más cercanas (resistencias).")} onSet={(v) => put({ maxAbove: v })} />
        <NumberSetting label={uiText("Zones sous le cours", "Zones below price", "Zonas bajo el precio")} min={0} max={20} value={cfg.maxBelow} def={CFD.maxBelow} hint={uiText("Les plus proches du cours (supports).", "The nearest to price (supports).", "Las más cercanas (soportes).")} onSet={(v) => put({ maxBelow: v })} />
      </SettingsSection>
      <SettingsSection title={uiText("Affichage", "Display", "Visualización")}>
        {check("showLabels", uiText("Étiquette de chaque zone à droite", "Label of each zone on the right", "Etiqueta de cada zona a la derecha"))}
        {check("showLevels", uiText("Tracer aussi chaque niveau des sources (trait fin)", "Also draw every source level (thin line)", "Trazar también cada nivel (línea fina)"))}
        <NumberSetting label={uiText("Opacité de la zone la plus forte", "Opacity of the strongest zone", "Opacidad de la zona más fuerte")} suffix="%" min={5} max={100} step={5} value={cfg.opacity} def={CFD.opacity} onSet={(v) => put({ opacity: v })} />
        <TraceRow
          name={uiText("Zones", "Zones", "Zonas")}
          colors={[
            { label: uiText("Support", "Support", "Soporte"), value: cfg.supportColor ?? UP, onChange: (c) => put({ supportColor: c }) },
            { label: uiText("Résistance", "Resistance", "Resistencia"), value: cfg.resistanceColor ?? DOWN, onChange: (c) => put({ resistanceColor: c }) },
          ]}
        />
      </SettingsSection>
    </div>
  );
}

/** Couleur du texte du thème en hexadécimal (couleur neutre de la 1J dans le sélecteur de couleur). */
function themeTextHex(): string {
  if (typeof document === "undefined") return "#131722";
  const el = document.querySelector("[data-lq-surface]") ?? document.documentElement;
  const v = getComputedStyle(el).getPropertyValue("--lq-color-text").trim();
  return /^#[0-9a-f]{3,8}$/i.test(v) ? v : document.querySelector('[data-lq-surface="dark"]') ? "#e7e9ee" : "#131722";
}

/** « Inertie multi-UT » : unités de temps et leurs poids, calcul, seuils de la phase, affichage et couleurs. */
function MtfInertiaSettingsFields({ indicatorDraft: d, set }: { indicatorDraft: Indicator; set: (patch: Partial<Indicator>) => void }) {
  const cfg = resolveMtfInertiaSettings(d.mtfInertia);
  const put = (patch: Partial<MtfInertiaSettings>) => set({ mtfInertia: { ...(d.mtfInertia ?? {}), ...patch } });
  const lang = getIndicatorLanguage();
  const toggleTf = (tf: MtfInertiaTimeframe, on: boolean) => {
    const next = on ? [...cfg.timeframes, tf] : cfg.timeframes.filter((x) => x !== tf);
    if (next.length) put({ timeframes: MTF_INERTIA_TIMEFRAMES.filter((x) => next.includes(x)) });
  };
  const check = (key: "closedOnly" | "showUts" | "showBadges" | "showScoreBadge" | "showScore" | "showSyncBand" | "showPriceSlopes" | "showPriceAtrBand" | "showPhaseMarkers" | "showPriceSyncTint", label: string, hint?: string) => (
    <SettingCheckRow key={key} hint={hint}>
      <Checkbox label={label} checked={cfg[key]} onChange={(checked) => put({ [key]: checked })} />
    </SettingCheckRow>
  );
  return (
    <div className="lq-ind-settings">
      <SettingsSection
        title={uiText("Unités de temps", "Timeframes", "Unidades de tiempo")}
        help={uiText(
          "Chaque unité est calculée sur ses propres bougies, quelle que soit l'échelle du graphique. Le poids règle sa part dans le score et la synchronisation.",
          "Each timeframe is computed on its own candles, whatever the chart's timeframe. The weight sets its share in the score and the sync.",
          "Cada unidad se calcula con sus propias velas, sea cual sea la escala del gráfico. El peso fija su parte en la puntuación y la sincronización."
        )}
        aside={
          <button type="button" className="lq-ind-settings__link" disabled={!d.mtfInertia?.timeframes && !d.mtfInertia?.weights} onClick={() => put({ timeframes: [...MTI.timeframes], weights: {} })}>
            {uiText("Par défaut", "Default", "Por defecto")}
          </button>
        }
      >
        <div className="lq-ind-settings__check-grid">
          {MTF_INERTIA_TIMEFRAMES.map((tf) => (
            <Checkbox key={tf} label={mtfTfLabel(tf, lang)} checked={cfg.timeframes.includes(tf)} onChange={(on) => toggleTf(tf, on)} />
          ))}
        </div>
        {cfg.timeframes.map((tf) => (
          <NumberSetting
            key={`w-${tf}`}
            label={uiText(`Poids ${mtfTfLabel(tf, "fr")}`, `${mtfTfLabel(tf, "en")} weight`, `Peso ${mtfTfLabel(tf, "es")}`)}
            min={0}
            max={10}
            step={0.25}
            value={mtfInertiaWeight(cfg, tf)}
            def={mtfInertiaWeight({ ...cfg, weights: {} }, tf)}
            onSet={(v) => put({ weights: { ...cfg.weights, [tf]: v } })}
          />
        ))}
      </SettingsSection>
      <SettingsSection title={uiText("Calcul", "Calculation", "Cálculo")}>
        <NumberSetting label={uiText("Bougies (N)", "Candles (N)", "Velas (N)")} min={3} max={200} value={cfg.length} def={MTI.length} hint={uiText("Nombre de bougies de chaque unité pour la pente et l'ATR.", "Candles of each timeframe for the slope and the ATR.", "Velas de cada unidad para la pendiente y el ATR.")} onSet={(v) => put({ length: v })} />
        <SelectSetting<MtfInertiaSettings["method"]>
          label={uiText("Mesure du mouvement", "Move measure", "Medida del movimiento")}
          value={cfg.method}
          options={[
            { value: "regression", label: uiText("Pente de régression", "Regression slope", "Pendiente de regresión") },
            { value: "roc", label: uiText("ROC par bougie", "ROC per candle", "ROC por vela") },
          ]}
          onChange={(v) => put({ method: v })}
        />
        <SelectSetting<MtfInertiaSettings["normalization"]>
          label={uiText("Normalisation", "Normalization", "Normalización")}
          value={cfg.normalization}
          hint={uiText("L'ATR rend le score comparable entre symboles et unités de temps.", "ATR makes the score comparable across symbols and timeframes.", "El ATR hace la puntuación comparable entre símbolos y unidades.")}
          options={[
            { value: "atr", label: uiText("ATR de l'unité", "Timeframe ATR", "ATR de la unidad") },
            { value: "stdev", label: uiText("Écart-type des variations", "Std. dev. of changes", "Desviación de las variaciones") },
            { value: "percent", label: uiText("1 % du prix", "1 % of price", "1 % del precio") },
          ]}
          onChange={(v) => put({ normalization: v })}
        />
        <NumberSetting label={uiText("Sensibilité", "Sensitivity", "Sensibilidad")} min={0.01} max={5} step={0.05} value={cfg.sensitivity} def={MTI.sensitivity} hint={uiText("Pente normalisée (par bougie) qui donne une inertie de 76. Plus petite : scores plus vite saturés.", "Normalized slope (per candle) giving an inertia of 76. Smaller: scores saturate sooner.", "Pendiente normalizada (por vela) que da una inercia de 76.")} onSet={(v) => put({ sensitivity: v })} />
        <NumberSetting label={uiText("Accélération sur", "Acceleration over", "Aceleración sobre")} suffix={uiText("bougies", "candles", "velas")} min={1} max={50} value={cfg.accelLength} def={MTI.accelLength} onSet={(v) => put({ accelLength: v })} />
        {check("closedOnly", uiText("Bougies clôturées seulement (anti-repaint)", "Closed candles only (no repaint)", "Solo velas cerradas (sin repintado)"), uiText("Sur chaque bougie du graphique, seule la dernière bougie clôturée de chaque unité compte.", "On each chart candle, only the last closed candle of each timeframe counts.", "En cada vela del gráfico, solo cuenta la última vela cerrada de cada unidad."))}
      </SettingsSection>
      <SettingsSection title={uiText("Seuils", "Thresholds", "Umbrales")}>
        <NumberSetting label={uiText("Force d'une unité", "Timeframe strength", "Fuerza de una unidad")} min={0} max={100} value={cfg.strength} def={MTI.strength} hint={uiText("|Inertie| minimale pour compter dans la synchronisation et l'opposition petites / grandes unités.", "Minimum |inertia| to count in the sync and the small / large opposition.", "|Inercia| mínima para contar en la sincronización.")} onSet={(v) => put({ strength: v })} />
        <NumberSetting label={uiText("Stagnation sous", "Stagnation below", "Estancamiento bajo")} min={0} max={100} value={cfg.stagnation} def={MTI.stagnation} onSet={(v) => put({ stagnation: v })} />
        <NumberSetting label={uiText("Synchronisation", "Sync", "Sincronización")} suffix="%" min={0} max={100} value={cfg.sync} def={MTI.sync} hint={uiText("Seuil de la continuation et du bandeau de fond.", "Threshold for continuation and the background band.", "Umbral de la continuación y de la banda de fondo.")} onSet={(v) => put({ sync: v })} />
        <NumberSetting label={uiText("Accélération opposée", "Opposite acceleration", "Aceleración opuesta")} min={1} max={200} value={cfg.reversalAccel} def={MTI.reversalAccel} hint={uiText("Freinage au-delà duquel un retournement est possible.", "Braking beyond which a reversal is possible.", "Frenada a partir de la cual es posible un giro.")} onSet={(v) => put({ reversalAccel: v })} />
      </SettingsSection>
      <SettingsSection title={uiText("Affichage", "Display", "Visualización")}>
        <SelectSetting<MtfInertiaSettings["display"]>
          label={uiText("Affichage", "Display", "Visualización")}
          value={cfg.display}
          hint={uiText(
            "Imbriqué : la plus longue unité est tracée sur −100 … +100, chaque unité plus courte oscille autour de la courbe de l'unité juste au-dessus (amplitude réduite à chaque niveau). Le score, la synchronisation, la phase et la légende gardent les inerties brutes.",
            "Nested: the longest timeframe is drawn on −100 … +100, each shorter one oscillates around the curve of the timeframe just above (smaller amplitude at each level). Score, sync, phase and legend keep the raw inertias.",
            "Anidado: la unidad más larga en −100 … +100, cada unidad más corta oscila alrededor de la curva de la unidad superior."
          )}
          options={[
            { value: "nested", label: uiText("Imbriqué (autour de l'UT supérieure)", "Nested (around the higher timeframe)", "Anidado (alrededor de la unidad superior)") },
            { value: "absolute", label: uiText("Absolu (autour de 0)", "Absolute (around 0)", "Absoluto (alrededor de 0)") },
          ]}
          onChange={(v) => put({ display: v })}
        />
        <SettingCheckRow
          hint={uiText(
            "Courbes et droites sur les prix de plus en plus épaisses avec l'unité : la plus courte la plus fine, la plus longue la plus épaisse (de 1 à 3,5 px, réparties selon les unités choisies).",
            "Curves and price lines get thicker with the timeframe: the shortest thinnest, the longest thickest (1 to 3.5 px, spread over the chosen timeframes).",
            "Curvas más gruesas con la unidad: la más corta la más fina, la más larga la más gruesa."
          )}
        >
          <Checkbox label={uiText("Épaisseur automatique selon l'UT", "Automatic width by timeframe", "Grosor automático según la unidad")} checked={cfg.autoWidth} onChange={(checked) => put({ autoWidth: checked })} />
        </SettingCheckRow>
        {cfg.display === "nested" && (
          <NumberSetting
            label={uiText("Amplitude des oscillations", "Oscillation amplitude", "Amplitud de las oscilaciones")}
            min={0.05}
            max={2}
            step={0.05}
            value={cfg.nestAmplitude}
            def={MTI.nestAmplitude}
            hint={uiText(
              "Part de l'écart entre une unité et l'unité supérieure reportée autour de la courbe supérieure (× 0,7 à chaque niveau plus bas). Plus petite : les courbes restent serrées ; plus grande : les écarts ressortent.",
              "Share of the gap between a timeframe and the higher one drawn around the higher curve (× 0.7 at each lower level). Smaller: curves stay close; larger: gaps stand out.",
              "Parte de la diferencia con la unidad superior trazada alrededor de su curva."
            )}
            onSet={(v) => put({ nestAmplitude: v })}
          />
        )}
        {!cfg.autoWidth && (
          <NumberSetting label={uiText("Épaisseur des courbes des unités", "Timeframe curve width", "Grosor de las curvas")} suffix="px" min={0.5} max={8} step={0.25} value={cfg.utLineWidth} def={MTI.utLineWidth} onSet={(v) => put({ utLineWidth: v })} />
        )}
        <SelectSetting<MtfInertiaSettings["utStyle"]>
          label={uiText("Unités de temps en", "Timeframes as", "Unidades como")}
          value={cfg.utStyle}
          options={[
            { value: "line", label: uiText("Lignes", "Lines", "Líneas") },
            { value: "histogram", label: uiText("Histogrammes", "Histograms", "Histogramas") },
          ]}
          onChange={(v) => put({ utStyle: v })}
        />
        {check("showUts", uiText("Une courbe par unité de temps", "One curve per timeframe", "Una curva por unidad"))}
        {check("showScore", uiText("Courbe du score global", "Overall score curve", "Curva de la puntuación global"))}
        {check("showBadges", uiText("Afficher les badges des courbes", "Show curve badges", "Mostrar las etiquetas de las curvas"), uiText("Petites pastilles « 5m », « 1H », « 1J »… posées le long de chaque courbe, dans sa couleur, pour la reconnaître.", "Small \"5m\", \"1H\", \"1D\"… pills along each curve, in its color, to tell them apart.", "Pequeñas etiquetas a lo largo de cada curva."))}
        {cfg.showBadges && cfg.showScore && check("showScoreBadge", uiText("Badge sur la courbe du score", "Badge on the score curve", "Etiqueta en la curva de la puntuación"))}
        {check("showSyncBand", uiText("Bandeau de synchronisation en fond", "Sync band in the background", "Banda de sincronización de fondo"))}
      </SettingsSection>
      <SettingsSection
        title={uiText("Calque sur les prix", "Price overlay", "Capa sobre el precio")}
        help={uiText(
          "Ce que mesure chaque courbe, posé sur les bougies : la droite de régression de chaque unité (dans la couleur de sa courbe), la bande ± 1 ATR qui sert à la normaliser, les changements de phase et les bougies où tout est aligné. Chaque élément a sa bulle au survol.",
          "What each curve measures, laid on the candles: each timeframe's regression line (in its curve's color), the ± 1 ATR band used to normalize it, phase changes and the candles where everything is aligned. Each element has a hover bubble.",
          "Lo que mide cada curva, sobre las velas: la recta de regresión de cada unidad, la banda ± 1 ATR, los cambios de fase y las velas alineadas."
        )}
      >
        {check("showPriceSlopes", uiText("Afficher les pentes sur les prix", "Show slopes on price", "Mostrar las pendientes en el precio"), uiText("La droite de régression de chaque unité sur sa fenêtre de N bougies, pour la bougie la plus à droite.", "Each timeframe's regression line over its N-candle window, for the rightmost candle.", "La recta de regresión de cada unidad sobre su ventana de N velas."))}
        {check("showPriceAtrBand", uiText("Afficher la bande ± 1 ATR autour des pentes", "Show the ± 1 ATR band around slopes", "Mostrar la banda ± 1 ATR"), uiText("Le dénominateur de la normalisation : une pente qui sort vite de sa bande donne une inertie forte.", "The normalization denominator: a slope that quickly leaves its band gives strong inertia.", "El denominador de la normalización."))}
        {check("showPhaseMarkers", uiText("Afficher les changements de phase", "Show phase changes", "Mostrar los cambios de fase"), uiText("Une étiquette sur la bougie où la phase change, si la nouvelle phase tient au moins deux bougies.", "A label on the candle where the phase changes, if the new phase holds at least two candles.", "Una etiqueta en la vela donde cambia la fase."))}
        {check("showPriceSyncTint", uiText("Teinter les prix quand toutes les unités sont synchronisées", "Tint price when all timeframes are synchronized", "Teñir el precio cuando todo está sincronizado"))}
      </SettingsSection>
      <SettingsSection title={uiText("Couleurs", "Colors", "Colores")}>
        {cfg.timeframes.map((tf) => (
          <TraceRow
            key={`c-${tf}`}
            name={mtfTfLabel(tf, lang)}
            colors={[{ value: mtfInertiaTfColor(cfg, tf, themeTextHex()), onChange: (c) => put({ colors: { ...cfg.colors, [tf]: c } }) }]}
          />
        ))}
        <TraceRow name={uiText("Score", "Score", "Puntuación")} colors={[{ value: cfg.scoreColor ?? d.color ?? "#787b86", onChange: (c) => put({ scoreColor: c }) }]} />
        <TraceRow
          name={uiText("Bandeau et phase", "Band and phase", "Banda y fase")}
          colors={[
            { label: uiText("Hausse", "Up", "Subida"), value: cfg.upColor ?? UP, onChange: (c) => put({ upColor: c }) },
            { label: uiText("Baisse", "Down", "Bajada"), value: cfg.downColor ?? DOWN, onChange: (c) => put({ downColor: c }) },
          ]}
        />
      </SettingsSection>
    </div>
  );
}

/** « Détection de bougies » : une case par figure (affichée ou masquée), en deux colonnes, et de quoi tout cocher ou
 *  tout décocher. Le nom de chaque figure suit la langue de l'interface, comme ses tags sur le graphique. */
function CandlePatternsSection({ indicatorDraft: d, set }: { indicatorDraft: Indicator; set: (patch: Partial<Indicator>) => void }) {
  const language = getIndicatorLanguage();
  const all = (on: boolean) => set({ cdlPatterns: Object.fromEntries(CANDLE_DETECTION_PATTERNS.map((x) => [x.id, on])) });
  return (
    <SettingsSection
      title={uiText("Figures affichées", "Patterns shown", "Figuras mostradas")}
      help={uiText("Haussières sous la bougie, baissières et doji au-dessus. Le doji simple est masqué par défaut : très fréquent et sans direction, il noierait les autres figures.", "Bullish below the candle, bearish and doji above. The plain doji is hidden by default: very frequent and directionless, it would drown out the other patterns.", "Alcistas bajo la vela, bajistas y doji encima. El doji simple está oculto por defecto: muy frecuente y sin dirección, ahogaría las demás figuras.")}
      aside={
        <>
          <button type="button" className="lq-ind-settings__link" onClick={() => all(true)}>
            {uiText("Tout cocher", "Check all", "Marcar todo")}
          </button>
          {" · "}
          <button type="button" className="lq-ind-settings__link" onClick={() => all(false)}>
            {uiText("Tout décocher", "Uncheck all", "Desmarcar todo")}
          </button>
          {" · "}
          <button type="button" className="lq-ind-settings__link" disabled={!d.cdlPatterns} onClick={() => set({ cdlPatterns: undefined })}>
            {uiText("Par défaut", "Default", "Por defecto")}
          </button>
        </>
      }
    >
      <div className="lq-ind-settings__check-grid">
        {CANDLE_DETECTION_PATTERNS.map((x) => (
          <Checkbox
            key={x.id}
            label={x.names[language]}
            checked={candleDetectionPatternEnabled(d, x.id)}
            onChange={(checked) => set({ cdlPatterns: { ...d.cdlPatterns, [x.id]: checked } })}
          />
        ))}
      </div>
    </SettingsSection>
  );
}

function RecognitionDateRow({ indicatorDraft: d, set }: { indicatorDraft: Indicator; set: (patch: Partial<Indicator>) => void }) {
  const id = useId();
  return (
    <SettingRow
      label={uiText("Date limite", "End date", "Fecha límite")}
      htmlFor={id}
      hint={d.recognitionDateLimit ? undefined : uiText("Par défaut : la dernière bougie, actualisée chaque jour.", "Default: the last candle, updated every day.", "Por defecto: la última vela, actualizada cada día.")}
      trailing={
        d.recognitionDateLimit && (
          <button type="button" className="lq-ind-settings__default" onClick={() => set({ recognitionDateLimit: undefined })}>
            {uiText("dernière bougie", "last candle", "última vela")}
          </button>
        )
      }
    >
      <input
        id={id}
        type="date"
        className="lq-chart__date-input lq-ind-settings__date"
        value={d.recognitionDateLimit ? toDateInputValue(d.recognitionDateLimit) : ""}
        onChange={(e) => set({ recognitionDateLimit: e.target.value ? fromDateInputValue(e.target.value, new Date()) : undefined })}
      />
    </SettingRow>
  );
}

function ProjectionSection({ indicatorDraft: d, set }: { indicatorDraft: Indicator; set: (patch: Partial<Indicator>) => void }) {
  const method = d.projectionMethod ?? DEFAULT_PROJECTION.method;
  return (
    <SettingsSection
      title="Projection"
      help={uiText("Prolonge les lignes de l'indicateur au-delà de la dernière bougie, en pointillés. C'est une extrapolation de ses propres valeurs passées, pas une prévision de marché.", "Extends the indicator's lines beyond the last candle, dotted. It is an extrapolation of its own past values, not a market forecast.", "Prolonga las líneas del indicador más allá de la última vela, en puntos. Es una extrapolación de sus propios valores pasados, no una previsión de mercado.")}
    >
      <SettingCheckRow>
        <Checkbox checked={d.projection === true} onChange={(checked) => set({ projection: checked })} label={uiText("Prolonger l'indicateur en pointillés", "Extend the indicator with a dotted line", "Prolongar el indicador en puntos")} />
      </SettingCheckRow>
      {d.projection === true && (
        <>
          <SelectSetting<IndicatorProjectionMethod>
            label={uiText("Méthode", "Method", "Método")}
            value={method}
            onChange={(v) => set({ projectionMethod: v })}
            hint={methodNote(method)}
            wide
            options={[
              { value: "linear", label: uiText("Régression linéaire", "Linear regression", "Regresión lineal") },
              { value: "drift", label: uiText("Dérive (pas moyen)", "Drift (average step)", "Deriva (paso medio)") },
              { value: "holt", label: uiText("Lissage de Holt (tendance)", "Holt smoothing (trend)", "Suavizado de Holt (tendencia)") },
              { value: "flat", label: uiText("Dernière valeur tenue", "Last value held", "Último valor mantenido") },
            ]}
          />
          <NumberSetting label={uiText("Bougies projetées", "Projected candles", "Velas proyectadas")} min={1} max={200} value={d.projectionBars} def={DEFAULT_PROJECTION.bars} onSet={(v) => set({ projectionBars: v })} />
          <NumberSetting label={uiText("Historique utilisé", "History used", "Historial usado")} suffix={uiText("bougies", "candles", "velas")} min={2} max={500} value={d.projectionLookback} def={DEFAULT_PROJECTION.lookback} onSet={(v) => set({ projectionLookback: v })} />
          {method !== "flat" && (
            <NumberSetting
              label={uiText("Amortissement", "Damping", "Amortiguación")}
              min={0}
              max={1}
              step={0.05}
              value={d.projectionDamping}
              def={DEFAULT_PROJECTION.damping}
              onSet={(v) => set({ projectionDamping: v })}
              hint={uiText("1 garde toute la pente, 0 l'abandonne tout de suite ; entre les deux, la projection s'aplatit peu à peu.", "1 keeps the full slope, 0 drops it right away; in between, the projection gradually flattens.", "1 mantiene toda la pendiente, 0 la abandona enseguida; entre ambos, la proyección se aplana poco a poco.")}
            />
          )}
        </>
      )}
    </SettingsSection>
  );
}

/** What each method actually reads, and where each one is wrong. Shown under the picker rather than behind a
 *  tooltip: choosing between four extrapolations is not a choice anyone can make from four names. */
function methodNote(method: IndicatorProjectionMethod): string {
  const notes: Record<IndicatorProjectionMethod, string> = {
    linear: uiText(
      "Droite des moindres carrés sur l'historique retenu, prolongée. Suit bien une pente régulière, dépasse une courbe qui s'aplatit déjà.",
      "Least-squares line over the chosen history, extended. Follows a steady slope well, overshoots a curve that is already flattening.",
      "Recta de mínimos cuadrados sobre el historial elegido, prolongada. Sigue bien una pendiente regular, se pasa en una curva que ya se aplana."
    ),
    drift: uiText(
      "Dernière valeur, plus le pas moyen de l'historique. Plus calme que la régression : ancrée sur le dernier point plutôt que sur une droite ajustée.",
      "Last value, plus the average step of the history. Calmer than the regression: anchored on the last point rather than on a fitted line.",
      "Último valor, más el paso medio del historial. Más tranquila que la regresión: anclada en el último punto en lugar de en una recta ajustada."
    ),
    holt: uiText(
      "Un niveau et une tendance remis à jour bougie après bougie : le passé récent pèse plus. À prendre quand la série a changé de régime.",
      "A level and a trend updated candle after candle: the recent past weighs more. Use it when the series has changed regime.",
      "Un nivel y una tendencia actualizados vela tras vela: el pasado reciente pesa más. Úsalo cuando la serie ha cambiado de régimen."
    ),
    flat: uiText(
      "Tient la dernière valeur. Sur une série bornée qui revient vers sa moyenne (RSI, CHOP, ADX), c'est souvent la meilleure référence.",
      "Holds the last value. On a bounded series that reverts to its mean (RSI, CHOP, ADX), it is often the best reference.",
      "Mantiene el último valor. En una serie acotada que vuelve a su media (RSI, CHOP, ADX), suele ser la mejor referencia."
    ),
  };
  return notes[method];
}

/** Une ligne du tableau « Tracé » : case de visibilité (si l'élément peut se masquer), nom, pastille(s) de couleur. */
interface TraceRowProps {
  name: ReactNode;
  visible?: { checked: boolean; onChange: (checked: boolean) => void };
  colors: { label?: string; value: string; onChange: (color: string) => void; onReset?: () => void; thickness?: number; onThicknessChange?: (width: number) => void }[];
  /** Une ligne secondaire, en retrait (un réglage propre à cet élément : croisement…). */
  sub?: boolean;
  /** Épaisseur et style du trait (lignes de niveau) : deux boutons à menu avant la couleur, comme la barre d'un dessin. */
  stroke?: { width: number; onWidthChange: (width: number) => void; lineStyle: DrawingLineStyle; onLineStyleChange: (style: DrawingLineStyle) => void };
  children?: ReactNode;
}

function TraceRow({ name, visible, colors, sub = false, stroke, children }: TraceRowProps) {
  const text = typeof name === "string" ? name : uiText("l'élément", "the item", "el elemento");
  return (
    <div className={["lq-ind-settings__trace-row", sub && "lq-ind-settings__trace-row--sub"].filter(Boolean).join(" ")} role="row">
      <span className="lq-ind-settings__trace-check" role="cell">
        {visible && <Checkbox checked={visible.checked} onChange={visible.onChange} ariaLabel={uiText(`Afficher ${text}`, `Show ${text}`, `Mostrar ${text}`)} />}
      </span>
      <span className="lq-ind-settings__trace-name" role="cell">
        {name}
      </span>
      <span className="lq-ind-settings__trace-colors" role="cell">
        {children}
        {stroke && (
          <span className="lq-ind-settings__stroke">
            <LineWidthPicker value={stroke.width} onChange={stroke.onWidthChange} ariaLabel={uiText(`Épaisseur de ${text}`, `Width of ${text}`, `Grosor de ${text}`)} />
            <LineStylePicker value={stroke.lineStyle} onChange={stroke.onLineStyleChange} ariaLabel={uiText(`Style du trait de ${text}`, `Line style of ${text}`, `Estilo de línea de ${text}`)} />
          </span>
        )}
        {colors.map((c, i) => (
          <span className="lq-ind-settings__swatch" key={i}>
            {c.label && <span className="lq-ind-settings__swatch-label">{c.label}</span>}
            <ColorPicker
              className="lq-chart__color-input"
              value={c.value}
              onChange={c.onChange}
              {...(c.onReset ? { onReset: c.onReset } : {})}
              thickness={c.thickness}
              onThicknessChange={c.onThicknessChange}
              aria-label={uiText(`Couleur ${c.label ? `${c.label.toLowerCase()} ` : ""}de ${text}`, `${c.label ? `${c.label} ` : ""}color of ${text}`, `Color ${c.label ? `${c.label.toLowerCase()} ` : ""}de ${text}`)} />
          </span>
        ))}
      </span>
    </div>
  );
}

/** The settings modal's "Style" tab (see IndicatorModals.tsx) : « Tracé » (une ligne par élément tracé), « Valeurs »
 *  (format des nombres), « Affichage » (légende, libellés, filigrane), puis les couleurs conditionnelles, repliables. */
export function IndicatorSettingsStyle({ indicatorDraft: d, setIndicatorDraft, indicators, showAreaFills = true, onChangeOwnerRules, onOpenIndicator }: IndicatorSettingsFieldsProps) {
  const set = (patch: Partial<Indicator>) => setIndicatorDraft({ ...d, ...patch });
  const entry = indicatorCatalogEntry(d);
  const ownPane = entry.pane !== "price";
  const label = indicatorLabel(d);
  const shown = { checked: d.hidden !== true, onChange: (checked: boolean) => set({ hidden: checked ? undefined : true }) };
  const mainColor = d.color ?? defaultIndicatorColor(indicators.findIndex((i) => i.id === d.id));
  const pair = (upKey: keyof Indicator, downKey: keyof Indicator) => [
    { label: uiText("Hausse", "Up", "Subida"), value: (d[upKey] as string | undefined) ?? UP, onChange: (c: string) => set({ [upKey]: c } as Partial<Indicator>) },
    { label: uiText("Baisse", "Down", "Bajada"), value: (d[downKey] as string | undefined) ?? DOWN, onChange: (c: string) => set({ [downKey]: c } as Partial<Indicator>) },
  ];
  const multi = d.customData?.draw === "multi" ? (d.customData.multiSeries ?? []) : [];

  // --- Tracé ---------------------------------------------------------------------------------------------------
  const trace: ReactNode[] = [];
  if (multi.length > 0) {
    // Plusieurs éléments tracés dans le même panneau (lignes, barres, bandes, points d'un script) : une couleur par
    // élément, sous le nom que le code lui donne ; une ligne peut changer de couleur quand elle croise une autre série.
    multi.forEach((series, i) => {
      const others = multi.filter((o) => o.key !== series.key && o.draw !== "band");
      const cross = d.seriesCross?.[series.key];
      const setCross = (next: { versus: string; above: string; below: string } | null) => {
        const all = { ...d.seriesCross };
        if (next) all[series.key] = next;
        else delete all[series.key];
        set({ seriesCross: all });
      };
      const name = series.label || uiText(`Série ${i + 1}`, `Series ${i + 1}`, `Serie ${i + 1}`);
      trace.push(
        <TraceRow
          key={series.key}
          name={name}
          visible={i === 0 ? shown : undefined}
          colors={[{ value: d.seriesColors?.[series.key] ?? series.color ?? defaultIndicatorColor(i), onChange: (c) => set({ seriesColors: { ...d.seriesColors, [series.key]: c } }) }]}
        />
      );
      if (series.draw === "line" && others.length > 0) {
        trace.push(
          <TraceRow
            key={`${series.key}-cross`}
            sub
            name={
              <Checkbox
                label={uiText("Couleur au croisement", "Color on cross", "Color al cruce")}
                checked={cross !== undefined}
                onChange={(checked) => setCross(checked ? { versus: others[0]!.key, above: UP, below: DOWN } : null)}
              />
            }
            colors={
              cross
                ? [
                    { label: uiText("Au-dessus", "Above", "Por encima"), value: cross.above, onChange: (c) => setCross({ ...cross, above: c }) },
                    { label: uiText("En dessous", "Below", "Por debajo"), value: cross.below, onChange: (c) => setCross({ ...cross, below: c }) },
                  ]
                : []
            }
          >
            {cross && (
              <span className="lq-ind-settings__trace-select">
                <Select
                  size="small"
                  ariaLabel={uiText(`Série croisée par ${name}`, `Series crossed by ${name}`, `Serie cruzada por ${name}`)}
                  value={cross.versus}
                  onChange={(v) => setCross({ ...cross, versus: v })}
                  options={others.map((o) => ({ value: o.key, label: o.label || o.key }))}
                />
              </span>
            )}
          </TraceRow>
        );
      }
    });
  } else if (d.kind === "maRibbon") {
    const names = [uiText("rouge", "red", "rojo"), uiText("orange", "orange", "naranja"), uiText("jaune", "yellow", "amarillo"), uiText("vert", "green", "verde"), uiText("bleu", "blue", "azul"), uiText("violet", "purple", "violeta")];
    const lengths = maRibbonLengths(d.ribbonLengths);
    const setColor = (k: number, c: string | undefined) => {
      const next = Array.from({ length: 6 }, (_, j) => d.ribbonColors?.[j]);
      next[k] = c;
      set({ ribbonColors: next.some((x) => x !== undefined) ? next : undefined });
    };
    lengths.forEach((n, k) =>
      trace.push(
        <TraceRow
          key={`rib${k}`}
          name={`MM${k + 1} (${n}) · ${uiText("bande", "band", "banda")} ${names[k]}`}
          visible={k === 0 ? shown : undefined}
          colors={[{ value: d.ribbonColors?.[k] ?? RIB.colorsLight[k], onChange: (c: string) => setColor(k, c), onReset: () => setColor(k, undefined) }]}
        />
      )
    );
  } else if (d.kind === "longSignal") {
    trace.push(
      <TraceRow key="lsig" name={uiText("Pastille L", "L badge", "Pastilla L")} visible={shown} colors={[{ value: d.lsigColor ?? LSIG.color, onChange: (c: string) => set({ lsigColor: c }), onReset: () => set({ lsigColor: undefined }) }]} />
    );
  } else if (d.kind === "supertrendStrategy") {
    const one = (key: keyof Indicator, fallback: string) => [{ value: (d[key] as string | undefined) ?? fallback, onChange: (c: string) => set({ [key]: c } as Partial<Indicator>), onReset: () => set({ [key]: undefined } as Partial<Indicator>) }];
    trace.push(
      <TraceRow key="sts" name={uiText("Ligne Supertrend", "Supertrend line", "Línea Supertrend")} visible={shown} colors={pair("supertrendUpColor", "supertrendDownColor")} />,
      <TraceRow key="stssl" name={uiText("Stop loss et zone de risque", "Stop loss and risk zone", "Stop loss y zona de riesgo")} colors={one("strategyStopColor", DOWN)} />,
      <TraceRow key="ststp" name={uiText("Objectifs TP1-3 et zone d'objectif", "Targets TP1-3 and target zone", "Objetivos TP1-3 y zona de objetivo")} colors={one("strategyTargetColor", UP)} />,
      <TraceRow key="stsen" name={uiText("Prix d'entrée", "Entry price", "Precio de entrada")} colors={one("strategyEntryColor", "#8a8f98")} />
    );
  } else if (d.kind === "supertrend") {
    trace.push(<TraceRow key="st" name={uiText("Tendance", "Trend", "Tendencia")} visible={shown} colors={pair("supertrendUpColor", "supertrendDownColor")} />);
  } else if (d.kind === "parabolicSar") {
    trace.push(<TraceRow key="sar" name={uiText("Points", uiText("Points", "Points", "Puntos"), "Puntos")} visible={shown} colors={pair("sarUpColor", "sarDownColor")} />);
  } else if (d.kind === "chandelierExit") {
    trace.push(<TraceRow key="ce" name="Stop" visible={shown} colors={pair("chandelierUpColor", "chandelierDownColor")} />);
  } else if (d.kind === "srBounce") {
    trace.push(
      <TraceRow key="srbs" name={uiText("Supports (zones sous le prix)", "Supports (zones below the price)", "Soportes (zonas bajo el precio)")} visible={shown} colors={[{ value: d.srbSupportColor ?? SRB.supportColor, onChange: (c) => set({ srbSupportColor: c }), onReset: () => set({ srbSupportColor: undefined }) }]} />,
      <TraceRow key="srbr" name={uiText("Résistances (zones au-dessus du prix)", "Resistances (zones above the price)", "Resistencias (zonas por encima del precio)")} colors={[{ value: d.srbResistanceColor ?? SRB.resistanceColor, onChange: (c) => set({ srbResistanceColor: c }), onReset: () => set({ srbResistanceColor: undefined }) }]} />
    );
  } else if (d.kind === "rangeDetection") {
    trace.push(
      <TraceRow key="rdc" name={uiText("Zones de range confirmé", "Confirmed range zones", "Zonas de rango confirmado")} visible={shown} colors={[{ value: mainColor, onChange: (c) => set({ color: c }), onReset: () => set({ color: undefined }) }]} />,
      <TraceRow
        key="rdp"
        name={uiText("Zones de range probable (détection précoce)", "Probable range zones (early detection)", "Zonas de rango probable (detección temprana)")}
        visible={{ checked: d.rangeShowProbable ?? RD.showProbable, onChange: (checked) => set({ rangeShowProbable: checked }) }}
        colors={[{ value: d.rangeProbableColor ?? RD.probableColor, onChange: (c) => set({ rangeProbableColor: c }), onReset: () => set({ rangeProbableColor: undefined }) }]}
      />
    );
  } else if (d.kind === "expectedVolatility") {
    trace.push(
      <TraceRow key="evatr" name={uiText("ATR (ouverture ± ATR)", "ATR (open ± ATR)", "ATR (apertura ± ATR)")} visible={shown} colors={[{ value: mainColor, onChange: (c) => set({ color: c }), onReset: () => set({ color: undefined }) }]} />,
      <TraceRow
        key="evsma"
        name={uiText("SMA de l'ATR", "SMA of the ATR", "SMA del ATR")}
        visible={{ checked: d.expVolShowSma ?? EV.showSma, onChange: (checked) => set({ expVolShowSma: checked }) }}
        colors={[{ value: d.expVolSmaColor ?? EV.smaColor, onChange: (c) => set({ expVolSmaColor: c }), onReset: () => set({ expVolSmaColor: undefined }) }]}
      />,
      <TraceRow
        key="evmed"
        name={uiText("Ligne médiane (ouverture de la période)", "Midline (open of the period)", "Línea media (apertura del período)")}
        visible={{ checked: d.expVolShowMedian ?? EV.showMedian, onChange: (checked) => set({ expVolShowMedian: checked }) }}
        colors={[{ value: d.expVolMedianColor ?? EV.medianColor, onChange: (c) => set({ expVolMedianColor: c }), onReset: () => set({ expVolMedianColor: undefined }) }]}
      />
    );
  } else if (d.kind === "donchian") {
    const patchLine = (key: DonchianLineKey, p: IndicatorLineStyle) => set({ donchianLines: { ...d.donchianLines, [key]: { ...d.donchianLines?.[key], ...p } } });
    for (const key of DONCHIAN_LINE_KEYS) {
      const line = resolveDonchianLine(d, key);
      trace.push(
        <TraceRow
          key={`dc-${key}`}
          name={DONCHIAN_LINE_LABELS[key]}
          visible={{ checked: line.show, onChange: (checked) => patchLine(key, { show: checked }) }}
          colors={[{ value: line.color, onChange: (c) => patchLine(key, { color: c }), thickness: line.width, onThicknessChange: (w) => patchLine(key, { width: w }) }]}
        />
      );
    }
    const bg = resolveDonchianBackground(d);
    trace.push(
      <TraceRow
        key="dc-bg"
        name={uiText("Fond entre les bandes", "Background between the bands", "Fondo entre las bandas")}
        visible={{ checked: bg.show, onChange: (checked) => set({ donchianBackground: { ...d.donchianBackground, show: checked } }) }}
        colors={[{ value: bg.color, onChange: (c) => set({ donchianBackground: { ...d.donchianBackground, color: c } }) }]}
      />
    );
  } else if (d.kind === "supportResistance" || d.kind === "tpo" || d.kind === "confluence") {
    trace.push(
      <TraceRow key="own" name={label} visible={shown} colors={[]}>
        <span className="lq-ind-settings__muted">{uiText("Couleurs propres à l'indicateur", "Indicator's own colors", "Colores propios del indicador")}</span>
      </TraceRow>
    );
  } else {
    // Une couleur pour tout l'indicateur. ADX la lit pour sa propre ligne (+DI/-DI ont leur paire ci-dessous).
    trace.push(<TraceRow key="main" name={d.kind === "macd" ? "MACD" : d.kind === "adx" ? "ADX" : label} visible={shown} colors={[{ value: mainColor, onChange: (c) => set({ color: c }), onReset: () => set({ color: undefined }), thickness: d.lineWidth, onThicknessChange: (w) => set({ lineWidth: w }) }]} />);
  }
  if (d.kind === "macd") {
    trace.push(
      // Ligne de signal : couleur (opacité comprise) et épaisseur.
      <TraceRow
        key="signal"
        name={`Signal (${d.signalPeriod ?? 9})`}
        colors={[
          {
            value: d.macdSignalColor ?? MACD_SIGNAL_COLOR,
            onChange: (c) => set({ macdSignalColor: c }), onReset: () => set({ macdSignalColor: undefined }),
            thickness: d.macdSignalWidth ?? 1,
            onThicknessChange: (w) => set({ macdSignalWidth: w }),
          },
        ]}
      />,
      <TraceRow
        key="hist"
        name={uiText("Histogramme", "Histogram", "Histograma")}
        visible={{ checked: d.macdShowHistogram ?? true, onChange: (checked) => set({ macdShowHistogram: checked }) }}
        colors={pair("macdHistogramUpColor", "macdHistogramDownColor")}
      />,
      // MACD : couleur de la ligne selon sa position face au signal (change à chaque croisement).
      <TraceRow
        key="cross"
        sub
        name={<Checkbox label={uiText("MACD selon le signal", "MACD by signal", "MACD según la señal")} checked={d.macdCrossColors ?? false} onChange={(checked) => set({ macdCrossColors: checked })} />}
        colors={
          d.macdCrossColors
            ? [
                { label: uiText("Au-dessus", "Above", "Por encima"), value: d.macdLineAboveColor ?? UP, onChange: (c) => set({ macdLineAboveColor: c }), onReset: () => set({ macdLineAboveColor: undefined }) },
                { label: uiText("En dessous", "Below", "Por debajo"), value: d.macdLineBelowColor ?? DOWN, onChange: (c) => set({ macdLineBelowColor: c }), onReset: () => set({ macdLineBelowColor: undefined }) },
              ]
            : []
        }
      />
    );
  }
  // Lignes de niveau fixes du panneau (seuils et médiane du RSI, seuils du CHOP et de l'ADX, ligne neutre du MACD et de
  // la corrélation) : affichée, épaisseur, style, couleur (opacité comprise). Voir paneLevelLines.ts.
  for (const { key, name } of paneLevelLines(d)) {
    const line = resolvePaneLevelLine(d, key);
    const patch = (p: IndicatorLineStyle) => set(patchPaneLevelLine(d, key, p));
    trace.push(
      <TraceRow
        key={`lvl-${key}`}
        name={name}
        visible={{ checked: line.show, onChange: (checked) => patch({ show: checked ? undefined : false }) }}
        stroke={{ width: line.width, onWidthChange: (w) => patch({ width: w }), lineStyle: line.lineStyle, onLineStyleChange: (v) => patch({ lineStyle: v }) }}
        colors={[{ value: line.color ?? (isPaneMidline(key) ? PANE_MIDLINE_THEME_SWATCH : PANE_LEVEL_LINE_THEME_SWATCH), onChange: (c) => patch({ color: c }), onReset: () => patch({ color: undefined }) }]}
      />
    );
  }
  if (divergencesActive(d)) {
    // Divergences : une couleur par sens (opacité comprise), une épaisseur commune.
    const thickness = { thickness: d.divergenceLineWidth ?? DIV.lineWidth, onThicknessChange: (w: number) => set({ divergenceLineWidth: w }) };
    trace.push(
      <TraceRow
        key="div"
        name={uiText("Divergences", uiText("Divergences", "Divergences", "Divergencias"), "Divergencias")}
        colors={[
          { label: uiText("Haussière", "Bullish", "Alcista"), value: d.divergenceBullColor ?? DIV.bullColor, onChange: (c) => set({ divergenceBullColor: c }), onReset: () => set({ divergenceBullColor: undefined }), ...thickness },
          { label: uiText("Baissière", "Bearish", "Bajista"), value: d.divergenceBearColor ?? DIV.bearColor, onChange: (c) => set({ divergenceBearColor: c }), onReset: () => set({ divergenceBearColor: undefined }), ...thickness },
        ]}
      />
    );
  }
  if (d.kind === "adx") {
    trace.push(
      <TraceRow
        key="di"
        name="+DI / −DI"
        colors={[
          { label: "+DI", value: d.adxPlusColor ?? UP, onChange: (c) => set({ adxPlusColor: c }), onReset: () => set({ adxPlusColor: undefined }) },
          { label: "−DI", value: d.adxMinusColor ?? DOWN, onChange: (c) => set({ adxMinusColor: c }), onReset: () => set({ adxMinusColor: undefined }) },
        ]}
      />
    );
  }

  const traceSettings: ReactNode[] = [];
  if (isFundamentalKind(d.kind)) {
    traceSettings.push(
      <SelectSetting
        key="fstyle"
        label={uiText("Type de tracé", "Plot type", "Tipo de trazado")}
        value={d.fundamentalChartStyle ?? "line"}
        onChange={(v) => set({ fundamentalChartStyle: v })}
        options={[
          { value: "line", label: uiText("Ligne", "Line", "Línea") },
          { value: "step", label: uiText("Palier", "Step", "Escalón") },
          { value: "area", label: uiText("Aire", "Area", "Área") },
        ]}
      />
    );
  }
  if (d.kind === "srBounce") {
    traceSettings.push(<NumberSetting key="srbop" label={uiText("Opacité du fond", "Background opacity", "Opacidad del fondo")} suffix="%" min={0} max={100} value={d.srbOpacity} def={SRB.opacity} hint={uiText("Modulée par la probabilité : une zone solide est plus marquée.", "Modulated by the probability: a solid zone is more marked.", "Modulada por la probabilidad: una zona sólida está más marcada.")} onSet={(v) => set({ srbOpacity: v })} />);
  }
  if (d.kind === "rangeDetection") {
    traceSettings.push(<NumberSetting key="rdop" label={uiText("Opacité du fond", "Background opacity", "Opacidad del fondo")} suffix="%" min={0} max={100} value={d.rangeOpacity} def={RD.opacity} onSet={(v) => set({ rangeOpacity: v })} />);
  }
  if (d.kind === "maRibbon") {
    traceSettings.push(<NumberSetting key="ribop" label={uiText("Opacité des bandes", "Band opacity", "Opacidad de las bandas")} suffix="%" min={0} max={100} value={d.ribbonOpacity} def={RIB.opacity} onSet={(v) => set({ ribbonOpacity: v })} />);
  }
  if (d.kind === "supertrendStrategy") {
    traceSettings.push(<NumberSetting key="stsop" label={uiText("Opacité des zones", "Zone opacity", "Opacidad de las zonas")} suffix="%" min={0} max={100} value={d.strategyOpacity} def={12} onSet={(v) => set({ strategyOpacity: v })} />);
    traceSettings.push(<NumberSetting key="stsfop" label={uiText("Opacité du remplissage clôture / Supertrend", "Close / Supertrend fill opacity", "Opacidad del relleno cierre / Supertrend")} suffix="%" min={0} max={100} value={d.strategyTradeFillOpacity} def={18} onSet={(v) => set({ strategyTradeFillOpacity: v })} />);
  }
  if (d.kind === "expectedVolatility") {
    traceSettings.push(<NumberSetting key="evw" label={uiText("Épaisseur des lignes", "Line width", "Grosor de las líneas")} suffix="px" min={1} max={5} value={d.lineWidth} def={EV.lineWidth} onSet={(v) => set({ lineWidth: v })} />);
  }
  if (d.kind === "tpo") {
    traceSettings.push(<NumberSetting key="tpoop" label={uiText("Opacité", "Opacity", "Opacidad")} suffix="%" min={10} max={100} step={5} value={d.tpoOpacity} def={100} onSet={(v) => set({ tpoOpacity: v })} />);
  }
  // Indicateur de zones ou de rectangles : opacité du fond (la couleur est dans le tableau).
  if (d.customData?.draw === "zones" || d.customData?.draw === "boxes") {
    traceSettings.push(<NumberSetting key="zop" label={uiText("Opacité du fond", "Background opacity", "Opacidad del fondo")} suffix="%" min={0} max={100} value={d.zoneOpacity} def={12} onSet={(v) => set({ zoneOpacity: v })} />);
  }

  // --- Affichage -----------------------------------------------------------------------------------------------
  const display: ReactNode[] = [
    <SettingCheckRow key="legend">
      <Checkbox label={uiText("Afficher dans la légende", "Show in the legend", "Mostrar en la leyenda")} checked={d.legendHidden !== true} onChange={(checked) => set({ legendHidden: checked ? undefined : true })} />
    </SettingCheckRow>,
  ];
  const check = (key: string, text: string, checked: boolean, onChange: (checked: boolean) => void) =>
    display.push(
      <SettingCheckRow key={key}>
        <Checkbox label={text} checked={checked} onChange={onChange} />
      </SettingCheckRow>
    );
  if (d.kind === "zigzag") check("zz", uiText("Libellés HH / HL / LH / LL", "HH / HL / LH / LL labels", "Etiquetas HH / HL / LH / LL"), d.zigzagShowLabels ?? true, (c) => set({ zigzagShowLabels: c }));
  if (d.kind === "supertrend") check("stl", uiText("Afficher les étiquettes Achat / Vente", "Show Buy / Sell labels", "Mostrar las etiquetas Compra / Venta"), d.supertrendShowLabels ?? true, (c) => set({ supertrendShowLabels: c }));
  if (d.kind === "supertrendStrategy") {
    check("stsl", uiText("Étiquettes Achat / Vente (▲B / ▼S)", "Buy / Sell labels (▲B / ▼S)", "Etiquetas Compra / Venta (▲B / ▼S)"), d.supertrendShowLabels ?? true, (c) => set({ supertrendShowLabels: c }));
    check("stsp", uiText("Étiquettes SL / TP1-3 du dernier trade", "SL / TP1-3 labels of the last trade", "Etiquetas SL / TP1-3 de la última operación"), d.strategyShowLabels ?? true, (c) => set({ strategyShowLabels: c }));
    check("stsf", uiText("Remplir entre clôture et Supertrend pendant le trade", "Fill between close and Supertrend during the trade", "Rellenar entre cierre y Supertrend durante la operación"), d.strategyTradeFill ?? true, (c) => set({ strategyTradeFill: c }));
  }
  if (d.kind === "longSignal") check("lsev", uiText("Pastille sur chaque bougie valide", "Badge on every valid candle", "Pastilla en cada vela válida"), d.lsigEveryBar ?? LSIG.everyBar, (c) => set({ lsigEveryBar: c }));
  if (d.kind === "maRibbon") {
    check("ribtc", uiText("Couleurs selon la tendance (verts alignés en hausse, rouges en baisse)", "Colors by trend (greens when aligned up, reds when aligned down)", "Colores según la tendencia (verdes alineados al alza, rojos a la baja)"), d.ribbonTrendColors ?? RIB.trendColors, (c) => set({ ribbonTrendColors: c }));
    check("ribsig", uiText("Triangles ▲ / ▼ aux alignements complets", "▲ / ▼ triangles on full alignments", "Triángulos ▲ / ▼ en las alineaciones completas"), d.ribbonShowSignals ?? RIB.showSignals, (c) => set({ ribbonShowSignals: c }));
  }
  if (d.kind === "chandelierExit") {
    check("cel", uiText("Libellés Achat / Vente", "Buy / Sell labels", "Etiquetas Compra / Venta"), d.chandelierShowLabels ?? true, (c) => set({ chandelierShowLabels: c }));
    check("ceh", uiText("Surligner l'état (remplissage)", "Highlight the state (fill)", "Resaltar el estado (relleno)"), d.chandelierHighlightState ?? true, (c) => set({ chandelierHighlightState: c }));
  }
  if (d.kind === "expectedVolatility") {
    check("evlow", uiText("Afficher aussi le bas attendu (ouverture − ATR)", "Also show the expected low (open − ATR)", "Mostrar también el mínimo esperado (apertura − ATR)"), d.expVolShowLow ?? EV.showLow, (c) => set({ expVolShowLow: c }));
    check("evlbl", uiText("Afficher les étiquettes de valeur", "Show value labels", "Mostrar las etiquetas de valor"), d.expVolShowLabels ?? EV.showLabels, (c) => set({ expVolShowLabels: c }));
  }
  if (d.kind === "srBounce") {
    check("srblbl", uiText("Libellés des zones (rôle, prix, probabilité)", "Zone labels (role, price, probability)", "Etiquetas de las zonas (rol, precio, probabilidad)"), d.srbShowLabels ?? SRB.showLabels, (c) => set({ srbShowLabels: c }));
    check("srbfac", uiText("Détail du calcul (les trois facteurs qui pèsent le plus)", "Calculation detail (the three factors that weigh the most)", "Detalle del cálculo (los tres factores que más pesan)"), d.srbShowFactors ?? false, (c) => set({ srbShowFactors: c }));
  }
  if (d.kind === "rangeDetection") {
    check("rdlbl", uiText("Libellés des zones (état, score, cassure)", "Zone labels (state, score, breakout)", "Etiquetas de las zonas (estado, puntuación, ruptura)"), d.rangeShowLabels ?? RD.showLabels, (c) => set({ rangeShowLabels: c }));
    check("rdmid", uiText("Ligne médiane des zones", "Zone midline", "Línea media de las zonas"), d.rangeShowMidline ?? RD.showMidline, (c) => set({ rangeShowMidline: c }));
  }
  if (divergencesActive(d)) {
    check("divp", uiText("Divergences aussi sur le graphique des prix", "Divergences on the price chart too", "Divergencias también en el gráfico de precios"), d.divergenceOnPrice ?? DIV.onPrice, (c) => set({ divergenceOnPrice: c }));
    check("divlbl", uiText("Étiquettes des divergences (H haussière, B baissière)", "Divergence labels (H bullish, B bearish)", "Etiquetas de las divergencias (H alcista, B bajista)"), d.divergenceShowLabels ?? DIV.showLabels, (c) => set({ divergenceShowLabels: c }));
  }
  if (d.kind === "pivotPoints") check("piv", uiText("Dernier pivot seulement", "Last pivot only", "Solo el último pivote"), d.pivotShowLastOnly ?? false, (c) => set({ pivotShowLastOnly: c }));
  if (d.kind === "tpo") check("tpos", uiText("Séparer les blocs", "Split the blocks", "Separar los bloques"), d.tpoSplitByBlocks ?? true, (c) => set({ tpoSplitByBlocks: c }));
  if (d.customData?.draw === "boxes") check("zl", uiText("Libellé des rectangles", "Rectangle labels", "Etiqueta de los rectángulos"), d.zoneShowLabels ?? true, (c) => set({ zoneShowLabels: c }));
  if (d.customData?.draw === "zones") {
    check("zl", uiText("Libellé des zones", "Zone labels", "Etiqueta de las zonas"), d.zoneShowLabels ?? true, (c) => set({ zoneShowLabels: c }));
    check("zm", uiText("Repères (ligne et date)", "Markers (line and date)", "Marcas (línea y fecha)"), d.zoneShowMarkers ?? true, (c) => set({ zoneShowMarkers: c }));
  }
  // Only ever set on a script-produced pane docked beside the chart (see CustomIndicatorDef.dock).
  if (d.customData?.dock === "left" || d.customData?.dock === "right") {
    check("axes", uiText("Axes (prix et dates)", "Axes (prices and dates)", "Ejes (precios y fechas)"), d.sideAxesVisible ?? true, (c) => set({ sideAxesVisible: c }));
  }
  // Survol d'un autre panneau (ou du graphique des prix) : lignes horizontales et étiquettes de valeur synchronisées
  // dans ce panneau, à couper ici. Son propre réticule, quand on le survole lui, reste.
  if (ownPane && !d.sourceId)
    check("hoversync", uiText("Lignes et étiquettes de survol venant des autres panneaux", "Hover lines and labels from the other panes", "Líneas y etiquetas de desplazamiento procedentes de los otros paneles"), d.hoverSync === true, (c) => set({ hoverSync: c ? true : undefined }));
  // Filigrane du panneau (pas sur les prix, dont le filigrane est le symbole) ni sur une moyenne posée sur un panneau.
  if (ownPane && !d.sourceId) display.push(<IndicatorWatermarkField key="wm" indicatorDraft={d} setIndicatorDraft={setIndicatorDraft} />);

  return (
    <div className="lq-ind-settings">
      <SettingsSection title={uiText("Tracé", "Plot", "Trazado")}>
        <div className="lq-ind-settings__trace" role="table" aria-label={uiText("Éléments tracés", "Plotted items", "Elementos trazados")}>
          {trace}
        </div>
        {traceSettings}
      </SettingsSection>
      {rsiZonesActive(d) && <RsiZoneLinesSection indicatorDraft={d} set={set} />}
      {macdZonesActive(d) && <MacdZoneLinesSection indicatorDraft={d} set={set} />}
      {chopZonesEnabled(d) && <ChopZoneTextSection indicatorDraft={d} set={set} />}
      {d.kind === "donchian" && <DonchianStyleSection indicatorDraft={d} set={set} />}
      {(ownPane || d.kind === "atr") && (
        <SettingsSection title={uiText("Valeurs", "Values", "Valores")}>
          {ownPane && <ValueFormatField indicatorDraft={d} setIndicatorDraft={setIndicatorDraft} />}
          {d.kind === "atr" && (
            <SettingCheckRow>
              <Checkbox label={uiText("En % du prix", "As % of price", "En % del precio")} checked={d.atrAsPercent ?? false} onChange={(checked) => set({ atrAsPercent: checked })} />
            </SettingCheckRow>
          )}
        </SettingsSection>
      )}
      <SettingsSection title={uiText("Affichage", "Display", "Visualización")}>{display}</SettingsSection>
      {/* Zones remplies : entre la courbe et la base 0, ou une autre courbe du panneau (un « fill between »). */}
      {/* Les couleurs conditionnelles font déjà tout (« remplir entre les deux », « remplir sous la courbe »…) : la rubrique
          « Zones remplies » n’apparaît plus que pour retirer des zones enregistrées avant, qui restent dessinées. */}
      {showAreaFills && (d.areaFills?.length ?? 0) > 0 && d.customData?.draw !== "zones" && d.customData?.draw !== "boxes" && (
        <IndicatorAreaFillsEditor indicator={d} indicators={indicators} onChange={(areaFills) => setIndicatorDraft({ ...d, areaFills })} />
      )}
      {/* Style conditionnel : écrites au nouveau format, l'ancien (`fills`, converti à la lecture) est retiré. */}
      {d.customData?.draw !== "zones" && d.customData?.draw !== "boxes" && (
        <IndicatorStyleRulesEditor
          indicator={d}
          indicators={indicators}
          onChange={(styleRules) => setIndicatorDraft({ ...d, styleRules, fills: undefined })}
          onChangeOwnerRules={onChangeOwnerRules}
          onOpenIndicator={onOpenIndicator}
        />
      )}
    </div>
  );
}

function lineStyleOptions(): SelectOption<"solid" | "dashed" | "dotted">[] {
  return [
    { value: "solid", label: uiText("Continue", "Solid", "Continua") },
    { value: "dashed", label: uiText("Tirets", "Dashed", "Guiones") },
    { value: "dotted", label: uiText("Pointillés", "Dotted", "Puntos") },
  ];
}

/** « Lignes des zones » d'un « rsiZones » : pour chacune des quatre lignes (moyenne et maximum de la survente et du
 *  surachat), affichée ou non, couleur et épaisseur, style et opacité. Enregistré avec l'indicateur. */
function RsiZoneLinesSection({ indicatorDraft: d, set }: { indicatorDraft: Indicator; set: (patch: Partial<Indicator>) => void }) {
  return (
    <LevelLinesSection
      title={uiText("Lignes des zones", "Zone lines", "Líneas de las zonas")}
      keys={RSI_ZONE_LINE_KEYS}
      resolve={(key) => resolveRsiZoneLine(d, key)}
      name={(key) => RSI_ZONE_LINE_LABELS[key].name}
      defaultOpacity={(key) => RSI_ZONE_LINE_DEFAULTS[key].opacity}
      patch={(key: RsiZoneLineKey, p: RsiZoneLineStyle) => set({ rsiZoneLines: { ...d.rsiZoneLines, [key]: { ...d.rsiZoneLines?.[key], ...p } } })}
    />
  );
}

/** « Textes des zones » du CHOP (option `chopZones`) : affichés, couleur (opacité comprise), taille, position et
 *  graisse. Les lignes des seuils se règlent dans « Tracé ». Enregistré avec l'indicateur (`chopZoneText`). */
function ChopZoneTextSection({ indicatorDraft: d, set }: { indicatorDraft: Indicator; set: (patch: Partial<Indicator>) => void }) {
  const cfg = resolveChopZoneText(d);
  const patch = (p: ChopZoneTextStyle) => set(patchChopZoneText(d, p));
  const name = uiText("Textes des zones", "Zone labels", "Textos de las zonas");
  return (
    <SettingsSection title={name}>
      <div className="lq-ind-settings__trace" role="table" aria-label={name}>
        <TraceRow
          name={name}
          visible={{ checked: cfg.show, onChange: (checked) => patch({ show: checked ? undefined : false }) }}
          colors={[{ value: cfg.color ?? themeMutedHex(), onChange: (c) => patch({ color: c }), onReset: () => patch({ color: undefined }) }]}
        />
      </div>
      {cfg.show && (
        <>
          <NumberSetting label={uiText("Taille du texte", "Text size", "Tamaño del texto")} suffix="px" min={CHOP_ZONE_TEXT_SIZE_MIN} max={CHOP_ZONE_TEXT_SIZE_MAX} value={d.chopZoneText?.size} def={CHOP_ZONE_TEXT_DEFAULTS.size} onSet={(v) => patch({ size: v === CHOP_ZONE_TEXT_DEFAULTS.size ? undefined : v })} />
          <SelectSetting<ChopZoneTextAlign>
            label={uiText("Position horizontale", "Horizontal position", "Posición horizontal")}
            value={cfg.align}
            options={[
              { value: "left", label: uiText("À gauche", "Left", "A la izquierda") },
              { value: "center", label: uiText("Au centre", "Center", "En el centro") },
              { value: "right", label: uiText("À droite", "Right", "A la derecha") },
            ]}
            onChange={(v) => patch({ align: v === CHOP_ZONE_TEXT_DEFAULTS.align ? undefined : v })}
          />
          <SelectSetting<ChopZoneTextVAlign>
            label={uiText("Position dans la zone", "Position in the zone", "Posición en la zona")}
            value={cfg.vAlign}
            options={[
              { value: "top", label: uiText("En haut", "Top", "Arriba") },
              { value: "middle", label: uiText("Au milieu", "Middle", "En el medio") },
              { value: "bottom", label: uiText("En bas", "Bottom", "Abajo") },
            ]}
            onChange={(v) => patch({ vAlign: v === CHOP_ZONE_TEXT_DEFAULTS.vAlign ? undefined : v })}
          />
          <SettingCheckRow>
            <Checkbox label={uiText("Texte en gras", "Bold text", "Texto en negrita")} checked={cfg.bold} onChange={(checked) => patch({ bold: checked ? true : undefined })} />
          </SettingCheckRow>
        </>
      )}
    </SettingsSection>
  );
}

/** Couleur atténuée du thème en hexadécimal : celle des textes des zones du CHOP tant qu'elle n'est pas réglée. */
function themeMutedHex(): string {
  if (typeof document === "undefined") return "#787b86";
  const el = document.querySelector("[data-lq-surface]") ?? document.documentElement;
  const v = getComputedStyle(el).getPropertyValue("--lq-color-text-muted").trim();
  return /^#[0-9a-f]{3,8}$/i.test(v) ? v : "#787b86";
}

/** « Lignes des pics et des creux » d'un MACD (option `macdZonesEnabled`) : mêmes réglages que celles du RSI. */
function MacdZoneLinesSection({ indicatorDraft: d, set }: { indicatorDraft: Indicator; set: (patch: Partial<Indicator>) => void }) {
  return (
    <LevelLinesSection
      title={uiText("Lignes des pics et des creux", "Peak and trough lines", "Líneas de los picos y los valles")}
      keys={MACD_ZONE_LINE_KEYS}
      resolve={(key) => resolveMacdZoneLine(d, key)}
      name={(key) => MACD_ZONE_LINE_LABELS[key].name}
      defaultOpacity={(key) => MACD_ZONE_LINE_DEFAULTS[key].opacity}
      patch={(key: MacdZoneLineKey, p: IndicatorLineStyle) => set({ macdZoneLines: { ...d.macdZoneLines, [key]: { ...d.macdZoneLines?.[key], ...p } } })}
    />
  );
}

/** Une série de lignes de niveau : pour chacune, affichée ou non, couleur et épaisseur, style et opacité. */
function LevelLinesSection<K extends string>({
  title,
  keys,
  resolve,
  name: nameOf,
  defaultOpacity,
  patch,
}: {
  title: string;
  keys: readonly K[];
  resolve: (key: K) => Required<IndicatorLineStyle>;
  name: (key: K) => string;
  defaultOpacity: (key: K) => number;
  patch: (key: K, p: IndicatorLineStyle) => void;
}) {
  return (
    <SettingsSection title={title}>
      {keys.map((key) => {
        const line = resolve(key);
        const name = nameOf(key);
        return (
          <Fragment key={key}>
            <div className="lq-ind-settings__trace" role="table" aria-label={name}>
              <TraceRow
                name={name}
                visible={{ checked: line.show, onChange: (checked) => patch(key, { show: checked }) }}
                stroke={{ width: line.width, onWidthChange: (w) => patch(key, { width: w }), lineStyle: line.lineStyle, onLineStyleChange: (v) => patch(key, { lineStyle: v }) }}
                colors={[{ value: line.color, onChange: (c) => patch(key, { color: c }) }]}
              />
            </div>
            <NumberSetting label={uiText("Opacité de la ligne", "Line opacity", "Opacidad de la línea")} suffix="%" min={0} max={100} value={line.opacity} def={defaultOpacity(key)} onSet={(v) => patch(key, { opacity: v })} />
          </Fragment>
        );
      })}
    </SettingsSection>
  );
}

/** Canaux de Donchian : style et opacité de chaque ligne, opacité du fond (couleurs et épaisseurs : « Tracé »). */
function DonchianStyleSection({ indicatorDraft: d, set }: { indicatorDraft: Indicator; set: (patch: Partial<Indicator>) => void }) {
  const patchLine = (key: DonchianLineKey, p: IndicatorLineStyle) => set({ donchianLines: { ...d.donchianLines, [key]: { ...d.donchianLines?.[key], ...p } } });
  const bg = resolveDonchianBackground(d);
  return (
    <SettingsSection title={uiText("Lignes et fond", "Lines and background", "Líneas y fondo")}>
      {DONCHIAN_LINE_KEYS.map((key) => {
        const line = resolveDonchianLine(d, key);
        return (
          <Fragment key={key}>
            <SelectSetting label={uiText(`${DONCHIAN_LINE_LABELS[key]} : style`, `${DONCHIAN_LINE_LABELS[key]}: style`, `${DONCHIAN_LINE_LABELS[key]}: estilo`)} value={line.lineStyle} options={lineStyleOptions()} onChange={(v) => patchLine(key, { lineStyle: v })} />
            <NumberSetting label={uiText(`${DONCHIAN_LINE_LABELS[key]} : opacité`, `${DONCHIAN_LINE_LABELS[key]}: opacity`, `${DONCHIAN_LINE_LABELS[key]}: opacidad`)} suffix="%" min={0} max={100} value={line.opacity} def={DONCHIAN_LINE_DEFAULTS[key].opacity} onSet={(v) => patchLine(key, { opacity: v })} />
          </Fragment>
        );
      })}
      <NumberSetting label={uiText("Fond : opacité", "Background: opacity", "Fondo: opacidad")} suffix="%" min={0} max={100} value={bg.opacity} def={DONCHIAN_BACKGROUND_DEFAULT.opacity} onSet={(v) => set({ donchianBackground: { ...d.donchianBackground, opacity: v } })} />
    </SettingsSection>
  );
}

type ValueFormatChoice = "auto" | "integer" | "decimals" | "percent" | "raw";

/** « Format des valeurs » : comment l'axe du panneau, les badges de survol et la légende écrivent les valeurs de cet
 *  indicateur (voir `ValueFormat`), avec un aperçu à droite. Enregistré avec l'indicateur, donc sur le compte. */
function ValueFormatField({ indicatorDraft, setIndicatorDraft }: Pick<IndicatorSettingsFieldsProps, "indicatorDraft" | "setIndicatorDraft">) {
  const current = normalizeValueFormat(indicatorDraft.valueFormat);
  const choice: ValueFormatChoice = typeof current === "object" ? "decimals" : current;
  const decimals = typeof current === "object" ? (current.decimals ?? 2) : 2;
  const set = (valueFormat: ValueFormat) => setIndicatorDraft({ ...indicatorDraft, valueFormat: valueFormat === "auto" ? undefined : valueFormat });
  const sample = choice === "percent" ? 21.5 : choice === "integer" || choice === "decimals" ? 1234.5678 : 12_345_678.9;
  return (
    <>
      <SettingRow label="Format" trailing={<output className="lq-ind-settings__preview" aria-label={uiText("Aperçu", "Preview", "Vista previa")}>{formatWithValueFormat(sample, current)}</output>}>
        <span className="lq-ind-settings__select">
          <Select<ValueFormatChoice>
            ariaLabel={uiText("Format des valeurs", "Value format", "Formato de los valores")}
            value={choice}
            onChange={(v) => set(v === "decimals" ? { decimals } : v)}
            options={[
              { value: "auto", label: uiText("Automatique (k / M / B)", "Automatic (k / M / B)", "Automático (k / M / B)") },
              { value: "integer", label: uiText("Nombre entier", "Integer", "Número entero") },
              { value: "decimals", label: uiText("Décimales fixes", "Fixed decimals", "Decimales fijos") },
              { value: "percent", label: uiText("Pourcentage", "Percentage", "Porcentaje") },
              { value: "raw", label: uiText("Brut", "Raw", "Bruto") },
            ]}
          />
        </span>
      </SettingRow>
      {choice === "decimals" && <NumberSetting label={uiText("Précision", "Precision", "Precisión")} suffix={uiText("déc.", "dec.", "dec.")} min={0} max={10} value={decimals} def={2} onSet={(v) => set({ decimals: v })} />}
    </>
  );
}
