import type { ReactNode } from "react";
import { Slider } from "../../../forms/Slider";
import type { ChartStyleSettings } from "../chartStyle";
import { CHART_FONT_SCALE_MAX, CHART_FONT_SCALE_MIN, CHART_FONT_SCALE_STEP, effectiveFontScales, setFontScale, type ChartFontScales } from "../chartFontScales";
import { useChartFontDevice } from "../hooks/useChartFontDevice";
import { uiText } from "../uiText";

const rows = (): { key: keyof ChartFontScales; label: string; hint: string }[] => [
  { key: "all", label: uiText("Tout le texte", "All text", "Todo el texto"), hint: uiText("Agrandit tout d'un coup et remet les réglages ci-dessous à cette taille", "Enlarges everything at once and resets the settings below to this size", "Agranda todo de una vez y pone los ajustes de abajo a este tamaño") },
  { key: "axisY", label: uiText("Axe des prix", "Price axis", "Eje de precios"), hint: uiText("Prix et axes des panneaux (volume, indicateurs)", "Prices and pane axes (volume, indicators)", "Precios y ejes de los paneles (volumen, indicadores)") },
  { key: "axisX", label: uiText("Axe du temps", "Time axis", "Eje de tiempo"), hint: uiText("Dates sous le graphique", "Dates below the chart", "Fechas debajo del gráfico") },
  { key: "chartText", label: uiText("Textes dans le graphique", "Text in the chart", "Textos en el gráfico"), hint: uiText("Légende, étiquettes des lignes et des indicateurs, libellés des dessins, pastilles sur les axes", "Legend, line and indicator labels, drawing labels, axis labels", "Leyenda, etiquetas de las líneas y de los indicadores, textos de los dibujos, etiquetas de los ejes") },
];

function Row({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <div className="lq-chart-settings__row lq-chart-settings__row--font">
      <div className="lq-chart-settings__label">
        <span>{label}</span>
        <span className="lq-chart-settings__hint">{hint}</span>
      </div>
      <div className="lq-chart-settings__control">{children}</div>
    </div>
  );
}

/** Rubrique « Taille du texte » de la page Toile des paramètres système : un réglage global et trois réglages fins,
 *  en %, pour l'appareil courant seulement (téléphone ou ordinateur, voir `useChartFontDevice`). */
export function ChartFontSizeSettings({ chartStyle, set }: { chartStyle: ChartStyleSettings; set: (patch: Partial<ChartStyleSettings>) => void }) {
  const device = useChartFontDevice();
  const scales = chartStyle.fontScales?.[device];
  const values = effectiveFontScales(scales);
  const onPhone = uiText("sur téléphone", "on phone", "en el teléfono");
  const onComputer = uiText("sur ordinateur", "on computer", "en el ordenador");
  const where = device === "mobile" ? onPhone : onComputer;
  const other = device === "mobile" ? onComputer : onPhone;
  const change = (key: keyof ChartFontScales, value: number | undefined) => set({ fontScales: setFontScale(chartStyle.fontScales, device, key, value) });
  return (
    <section className="lq-chart-settings__section" id="lq-chart-settings-font-size">
      <h3 className="lq-chart-settings__section-title">{uiText(`Taille du texte ${where}`, `Text size ${where}`, `Tamaño del texto ${where}`)}</h3>
      <p className="lq-chart-settings__hint lq-chart-settings__font-note">
        {uiText(`Réglée ${where} seulement : rien ne change ${other}.`, `Set ${where} only: nothing changes ${other}.`, `Ajustado solo ${where}: nada cambia ${other}.`)}
      </p>
      {rows().map(({ key, label, hint }) => {
        const touched = key === "all" ? scales !== undefined && Object.keys(scales).length > 0 : scales?.[key] !== undefined;
        return (
          <Row key={key} label={label} hint={hint}>
            <span className="lq-chart-settings__slider">
              <Slider
                min={CHART_FONT_SCALE_MIN}
                max={CHART_FONT_SCALE_MAX}
                step={CHART_FONT_SCALE_STEP}
                value={values[key]}
                onChange={(v) => change(key, v)}
                aria-label={`${label} ${where}`}
                formatValue={(v) => `${v} %`}
              />
            </span>
            <span className="lq-chart-settings__slider-value">{values[key]} %</span>
            <button type="button" className="lq-chart-settings__link" onClick={() => change(key, undefined)} disabled={!touched}>
              {uiText("Par défaut", "Default", "Predeterminado")}
            </button>
          </Row>
        );
      })}
    </section>
  );
}
