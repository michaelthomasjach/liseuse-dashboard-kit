import { useState } from "react";
import { Modal } from "../../../primitives/Modal";
import { TrashIcon } from "../../../icons";
import { INDICATOR_CATALOG, indicatorLabel } from "../indicatorCatalog";
import {
  DEFAULT_MARKET_STATE_SETTINGS,
  DEFAULT_SOURCE_SETTING,
  isDefaultMarketStateSettings,
  sourceSetting,
  type MarketStateSettings,
  type MarketStateSourceSetting,
} from "../marketStateSettings";
import type { MarketStateAxis, MarketStateContribution } from "../marketState";
import type { Indicator } from "../interfaces/Indicator.interface";
import "./MarketStateSettingsModal.css";
import { uiText } from "../uiText";

export interface MarketStateSettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: MarketStateSettings;
  onChange: (settings: MarketStateSettings) => void;
  /** Every source currently feeding the readout, grouped by axis — the list of rows to offer, and
   *  what each one currently reads. Taken from the live state rather than from a static catalogue
   *  so the settings can only ever offer what is actually being counted. */
  sources: { axis: MarketStateAxis; axisLabel: string; contributions: MarketStateContribution[] }[];
}

/** The five value columns, and one sentence each. */
const columns = (): { label: string; what: string }[] => [
  { label: uiText("Lit", "Reads", "Lee"), what: uiText("Ce que cette source vaut actuellement, sur 100. Coloré du côté où ses seuils la placent.", "What this source is worth right now, out of 100. Colored on the side its thresholds put it.", "Lo que vale esta fuente ahora mismo, sobre 100. Coloreado del lado en el que la colocan sus umbrales.") },
  { label: uiText("Compte", "Counts", "Cuenta"), what: uiText("Décochée, la source quitte son axe : elle ne vote pas et ne pèse rien. Ce n'est pas la même chose qu'un vote neutre.", "Unchecked, the source leaves its axis: it does not vote and weighs nothing. That is not the same as a neutral vote.", "Desmarcada, la fuente sale de su eje: no vota y no pesa nada. No es lo mismo que un voto neutral.") },
  { label: uiText("Poids", "Weight", "Peso"), what: uiText("Multiplie l'influence de la source dans son axe. 0,5 la divise par deux, 2 la double.", "Multiplies the source's influence in its axis. 0.5 halves it, 2 doubles it.", "Multiplica la influencia de la fuente en su eje. 0,5 la divide por dos, 2 la duplica.") },
  { label: uiText("Long ≥", "Long ≥", "Long ≥"), what: uiText("À partir de ce score, la source vote long.", "From this score up, the source votes long.", "A partir de esta puntuación, la fuente vota long.") },
  { label: uiText("Short ≤", "Short ≤", "Short ≤"), what: uiText("À ce score ou en dessous, elle vote short. Entre les deux seuils, elle est neutre.", "At or below this score, it votes short. Between the two thresholds, it is neutral.", "Con esta puntuación o menos, vota short. Entre los dos umbrales, es neutral.") },
];

const axisLabels = (): { axis: MarketStateAxis; label: string; note: string }[] => [
  { axis: "trend", label: uiText("Tendance", "Trend", "Tendencia"), note: uiText("Dans quel sens, et avec quelle conviction.", "Which way, and with what conviction.", "En qué sentido, y con qué convicción.") },
  { axis: "momentum", label: uiText("Momentum", "Momentum", "Momentum"), note: uiText("La vitesse du mouvement en cours.", "The speed of the current move.", "La velocidad del movimiento en curso.") },
  { axis: "flow", label: uiText("Flux", "Flow", "Flujo"), note: uiText("Si les échanges accompagnent le mouvement.", "Whether trading volume backs the move.", "Si los intercambios acompañan el movimiento.") },
  { axis: "risk", label: uiText("Risque", "Risk", "Riesgo"), note: uiText("Compte à l'envers : un risque élevé pousse vers le short.", "Counts in reverse: high risk pushes towards short.", "Cuenta al revés: un riesgo alto empuja hacia el short.") },
  { axis: "volatility", label: uiText("Volatilité", "Volatility", "Volatilidad"), note: uiText("À 0 par défaut : elle amplifie autant un bon signal qu'un mauvais.", "0 by default: it amplifies a good signal as much as a bad one.", "A 0 por defecto: amplifica tanto una buena señal como una mala.") },
];

function InputNumber({
  label,
  value,
  min,
  max,
  step = 1,
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  hint?: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="lq-ms-settings__field">
      <span className="lq-ms-settings__field-label">{label}</span>
      <input
        type="number"
        className="lq-ms-settings__number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)));
        }}
      />
      {hint && <span className="lq-ms-settings__field-hint">{hint}</span>}
    </label>
  );
}

/** Everything the Market State readout can be tuned by, in one place: how far it looks back, how
 *  much each axis counts, and — the part that makes it an analysis tool rather than a gauge — what
 *  each individual source is worth and where its own long / neutral / short thresholds sit.
 *
 *  The source list is built from the live reading, not from a catalogue of everything that could
 *  ever contribute. That is the same rule the panel itself follows: you tune what is being counted,
 *  and adding an indicator to the chart is what makes a row appear. The one exception is the last
 *  section, which adds indicators the readout reads without the chart drawing them — stated as an
 *  exception, in its own block, rather than blurring the rule. */
export function MarketStateSettingsModal({ open, onClose, settings, onChange, sources }: MarketStateSettingsModalProps) {
  const [kindToAdd, setKindToAdd] = useState<string>("");

  function setSource(label: string, patch: Partial<MarketStateSourceSetting>) {
    const current = sourceSetting(settings, label);
    const next = { ...current, ...patch };
    // Stored only while it differs from the defaults, so "réinitialiser" has something honest to
    // compare against and a settings object does not fill up with rows that say nothing.
    const differs =
      next.enabled !== DEFAULT_SOURCE_SETTING.enabled ||
      next.weight !== DEFAULT_SOURCE_SETTING.weight ||
      next.longAbove !== DEFAULT_SOURCE_SETTING.longAbove ||
      next.shortBelow !== DEFAULT_SOURCE_SETTING.shortBelow;
    const entries = { ...settings.sources };
    if (differs) entries[label] = next;
    else delete entries[label];
    onChange({ ...settings, sources: entries });
  }

  function addIndicator() {
    const entry = INDICATOR_CATALOG.find((candidate) => candidate.kind === kindToAdd);
    if (!entry) return;
    const indicator: Indicator = {
      id: `market-state-${entry.kind}-${settings.extraIndicators.length + 1}`,
      kind: entry.kind,
      period: entry.defaultPeriod,
    };
    onChange({ ...settings, extraIndicators: [...settings.extraIndicators, indicator] });
    setKindToAdd("");
  }

  if (!open) return null;

  return (
    <Modal
      open
      onClose={onClose}
      title={uiText("Réglages de l'état du marché", "Market state settings", "Ajustes del estado del mercado")}
      size="wide"
      footer={
        <div className="lq-chart__edit-drawing-footer">
          <button
            type="button"
            className="lq-chart__reset-button"
            disabled={isDefaultMarketStateSettings(settings)}
            onClick={() => onChange(DEFAULT_MARKET_STATE_SETTINGS)}
          >
            {uiText("Tout réinitialiser", "Reset all", "Restablecer todo")}
          </button>
          <button type="button" className="lq-chart__confirm-button" onClick={onClose}>
            {uiText("Fermer", "Close", "Cerrar")}
          </button>
        </div>
      }
    >
      <div className="lq-ms-settings">
        <section className="lq-ms-settings__section">
          <h4 className="lq-ms-settings__title">{uiText("Lecture", "Reading", "Lectura")}</h4>
          <div className="lq-ms-settings__fields">
            <InputNumber
              label={uiText("Fenêtre", "Window", "Ventana")}
              value={settings.lookback}
              min={20}
              max={1000}
              step={10}
              hint={uiText("Barres sur lesquelles « haut pour cet instrument » est jugé.", "Bars over which “high for this instrument” is judged.", "Barras sobre las que se juzga «alto para este instrumento».")}
              onChange={(lookback) => onChange({ ...settings, lookback })}
            />
            <InputNumber
              label={uiText("Bande neutre", "Neutral band", "Banda neutral")}
              value={settings.neutralBand}
              min={0}
              max={40}
              hint={uiText("Écart au milieu en deçà duquel le signal n'a pas de camp.", "Distance from the middle below which the signal takes no side.", "Distancia al centro por debajo de la cual la señal no tiene lado.")}
              onChange={(neutralBand) => onChange({ ...settings, neutralBand })}
            />
            <InputNumber
              label={uiText("Lissage des zones", "Zone smoothing", "Suavizado de las zonas")}
              value={settings.bandSmoothing}
              min={1}
              max={50}
              hint={uiText("1 = les zones colorées disent exactement ce que dit le panneau, barre par barre.", "1 = the colored zones say exactly what the panel says, bar by bar.", "1 = las zonas coloreadas dicen exactamente lo que dice el panel, barra a barra.")}
              onChange={(bandSmoothing) => onChange({ ...settings, bandSmoothing })}
            />
          </div>
        </section>

        <section className="lq-ms-settings__section">
          <h4 className="lq-ms-settings__title">{uiText("Poids des axes dans le signal", "Axis weights in the signal", "Peso de los ejes en la señal")}</h4>
          <p className="lq-ms-settings__note">
            {uiText(
              "Ce que chaque axe pèse dans le mélange. Un axe à 0 ne compte pas, et ses sources ne votent pas non plus dans la répartition long / neutre / short.",
              "What each axis weighs in the mix. An axis at 0 does not count, and its sources do not vote in the long / neutral / short split either.",
              "Lo que pesa cada eje en la mezcla. Un eje a 0 no cuenta, y sus fuentes tampoco votan en el reparto long / neutral / short.",
            )}
          </p>
          <div className="lq-ms-settings__fields">
            {axisLabels().map(({ axis, label, note }) => (
              <InputNumber
                key={axis}
                label={label}
                value={settings.axisWeights[axis] ?? 0}
                min={0}
                max={2}
                step={0.05}
                hint={note}
                onChange={(weight) => onChange({ ...settings, axisWeights: { ...settings.axisWeights, [axis]: weight } })}
              />
            ))}
          </div>
        </section>

        <section className="lq-ms-settings__section">
          <h4 className="lq-ms-settings__title">{uiText("Sources", "Sources", "Fuentes")}</h4>
          <p className="lq-ms-settings__note">
            {uiText(
              "Pour chaque source : si elle compte, combien elle pèse, et à partir de quel score sur 100 elle lit long ou short. Entre les deux seuils, elle est neutre — c'est ce vote-là qui alimente la répartition en haut du panneau.",
              "For each source: whether it counts, how much it weighs, and from which score out of 100 it reads long or short. Between the two thresholds it is neutral — that vote is what feeds the split at the top of the panel.",
              "Para cada fuente: si cuenta, cuánto pesa, y a partir de qué puntuación sobre 100 lee long o short. Entre los dos umbrales es neutral — ese voto es el que alimenta el reparto de la parte superior del panel.",
            )}
          </p>
          {sources.map(({ axis, axisLabel, contributions }) =>
            contributions.length === 0 ? null : (
              <div key={axis} className="lq-ms-settings__group">
                <div className="lq-ms-settings__group-label">{axisLabel}</div>
                <table className="lq-ms-settings__table">
                  <thead>
                    <tr>
                      <th>{uiText("Source", "Source", "Fuente")}</th>
                      {columns().map((column) => (
                        <th key={column.label}>
                          {column.label}
                          {/* The column names are four words carrying four different ideas, and a
                              table of coefficients is exactly where a reader stops to wonder which
                              is which. `title` rather than a modal: the answer is one sentence. */}
                          <abbr className="lq-ms-settings__what" title={column.what}>
                            ?
                          </abbr>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {contributions.map((contribution) => {
                      const setting = sourceSetting(settings, contribution.label);
                      return (
                        <tr key={contribution.label}>
                          <td>
                            {contribution.label}
                            {contribution.offChart && <span className="lq-ms-settings__off-chart">{uiText("hors graphique", "off chart", "fuera del gráfico")}</span>}
                          </td>
                          <td className={`lq-ms-settings__reads lq-ms-settings__reads--${contribution.direction}`}>
                            {/* Rounded: this is a 0-100 score, and the raw float printed
                                `89.4444444444444` across half the row. */}
                            {Math.round(contribution.score)}
                          </td>
                          <td>
                            <input
                              type="checkbox"
                              checked={setting.enabled}
                              onChange={(e) => setSource(contribution.label, { enabled: e.target.checked })}
                              aria-label={uiText(`Compter ${contribution.label}`, `Count ${contribution.label}`, `Contar ${contribution.label}`)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              className="lq-ms-settings__number lq-ms-settings__number--tight"
                              value={setting.weight}
                              min={0}
                              max={5}
                              step={0.25}
                              onChange={(e) => setSource(contribution.label, { weight: Math.max(0, Number(e.target.value) || 0) })}
                              aria-label={uiText(`Poids de ${contribution.label}`, `Weight of ${contribution.label}`, `Peso de ${contribution.label}`)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              className="lq-ms-settings__number lq-ms-settings__number--tight"
                              value={setting.longAbove}
                              min={0}
                              max={100}
                              onChange={(e) => setSource(contribution.label, { longAbove: Number(e.target.value) || 0 })}
                              aria-label={uiText(`Seuil long de ${contribution.label}`, `Long threshold of ${contribution.label}`, `Umbral long de ${contribution.label}`)}
                            />
                          </td>
                          <td>
                            <input
                              type="number"
                              className="lq-ms-settings__number lq-ms-settings__number--tight"
                              value={setting.shortBelow}
                              min={0}
                              max={100}
                              onChange={(e) => setSource(contribution.label, { shortBelow: Number(e.target.value) || 0 })}
                              aria-label={uiText(`Seuil short de ${contribution.label}`, `Short threshold of ${contribution.label}`, `Umbral short de ${contribution.label}`)}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )
          )}
        </section>

        <section className="lq-ms-settings__section">
          <h4 className="lq-ms-settings__title">{uiText("Indicateurs hors graphique", "Off-chart indicators", "Indicadores fuera del gráfico")}</h4>
          <p className="lq-ms-settings__note">
            {uiText(
              "Lus par l'état du marché sans être dessinés sur le graphique. Le panneau ne montre normalement que ce qui est à l'écran ; ceux-ci sont l'exception, et ils sont marqués comme tels partout où ils apparaissent.",
              "Read by the market state without being drawn on the chart. The panel normally only shows what is on screen; these are the exception, and they are marked as such wherever they appear.",
              "Leídos por el estado del mercado sin dibujarse en el gráfico. El panel normalmente solo muestra lo que está en pantalla; estos son la excepción, y están marcados como tales allí donde aparecen.",
            )}
          </p>
          <div className="lq-ms-settings__add">
            <select
              className="lq-ms-settings__select"
              value={kindToAdd}
              onChange={(e) => setKindToAdd(e.target.value)}
              aria-label={uiText("Indicateur à ajouter", "Indicator to add", "Indicador a añadir")}
            >
              <option value="">{uiText("Choisir un indicateur…", "Choose an indicator…", "Elegir un indicador…")}</option>
              {INDICATOR_CATALOG.map((entry) => (
                <option key={entry.kind} value={entry.kind}>
                  {entry.label}
                </option>
              ))}
            </select>
            <button type="button" className="lq-chart__confirm-button" disabled={kindToAdd === ""} onClick={addIndicator}>
              {uiText("Ajouter", "Add", "Añadir")}
            </button>
          </div>
          {settings.extraIndicators.length > 0 && (
            <>
            <ul className="lq-ms-settings__extras">
              {settings.extraIndicators.map((indicator) => {
                const entry = INDICATOR_CATALOG.find((candidate) => candidate.kind === indicator.kind);
                return (
                  <li key={indicator.id} className="lq-ms-settings__extra">
                    <span className="lq-ms-settings__extra-name">{indicatorLabel(indicator)}</span>
                    {/* Its own settings, here rather than nowhere: an indicator added with its
                        default period is an indicator someone will want at another period, and it
                        is not on the chart to be opened from there. Its long / neutral / short
                        thresholds are not repeated — they live in the table above, in the axis it
                        feeds, beside every other source's. */}
                    {entry?.hasPeriod && (
                      <label className="lq-ms-settings__extra-field">
                        {uiText("Période", "Period", "Periodo")}
                        <input
                          type="number"
                          className="lq-ms-settings__number lq-ms-settings__number--tight"
                          value={indicator.period}
                          min={1}
                          max={500}
                          onChange={(e) => {
                            const period = Math.max(1, Math.min(500, Math.round(Number(e.target.value) || 1)));
                            onChange({
                              ...settings,
                              extraIndicators: settings.extraIndicators.map((other) =>
                                other.id === indicator.id ? { ...other, period } : other
                              ),
                            });
                          }}
                          aria-label={uiText(`Période de ${indicatorLabel(indicator)}`, `Period of ${indicatorLabel(indicator)}`, `Periodo de ${indicatorLabel(indicator)}`)}
                        />
                      </label>
                    )}
                    {entry?.hasStdDev && (
                      <label className="lq-ms-settings__extra-field">
                        {uiText("Écarts-types", "Standard deviations", "Desviaciones típicas")}
                        <input
                          type="number"
                          className="lq-ms-settings__number lq-ms-settings__number--tight"
                          value={indicator.stdDev ?? 2}
                          min={0.5}
                          max={5}
                          step={0.5}
                          onChange={(e) => {
                            const stdDev = Math.max(0.5, Math.min(5, Number(e.target.value) || 2));
                            onChange({
                              ...settings,
                              extraIndicators: settings.extraIndicators.map((other) =>
                                other.id === indicator.id ? { ...other, stdDev } : other
                              ),
                            });
                          }}
                          aria-label={uiText(`Écarts-types de ${indicatorLabel(indicator)}`, `Standard deviations of ${indicatorLabel(indicator)}`, `Desviaciones típicas de ${indicatorLabel(indicator)}`)}
                        />
                      </label>
                    )}
                    <button
                      type="button"
                      className="lq-chart__pane-header-action"
                      aria-label={uiText(`Retirer ${indicatorLabel(indicator)}`, `Remove ${indicatorLabel(indicator)}`, `Quitar ${indicatorLabel(indicator)}`)}
                      onClick={() =>
                        onChange({ ...settings, extraIndicators: settings.extraIndicators.filter((e) => e.id !== indicator.id) })
                      }
                    >
                      <TrashIcon size={13} />
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="lq-ms-settings__note">
              {uiText(
                "Les seuils long / neutre / short d'un indicateur ajouté se règlent dans le tableau ci-dessus, dans l'axe qu'il alimente — au même endroit que ceux de toutes les autres sources.",
                "The long / neutral / short thresholds of an added indicator are set in the table above, in the axis it feeds — in the same place as those of every other source.",
                "Los umbrales long / neutral / short de un indicador añadido se ajustan en la tabla de arriba, en el eje que alimenta — en el mismo lugar que los de todas las demás fuentes.",
              )}
            </p>
            </>
          )}
        </section>
      </div>
    </Modal>
  );
}
