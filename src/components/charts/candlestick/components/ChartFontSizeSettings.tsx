import type { ReactNode } from "react";
import { Slider } from "../../../forms/Slider";
import type { ChartStyleSettings } from "../chartStyle";
import { CHART_FONT_SCALE_MAX, CHART_FONT_SCALE_MIN, CHART_FONT_SCALE_STEP, effectiveFontScales, setFontScale, type ChartFontScales } from "../chartFontScales";
import { useChartFontDevice } from "../hooks/useChartFontDevice";

const ROWS: { key: keyof ChartFontScales; label: string; hint: string }[] = [
  { key: "all", label: "Tout le texte", hint: "Agrandit tout d'un coup et remet les réglages ci-dessous à cette taille" },
  { key: "axisY", label: "Axe des prix", hint: "Prix et axes des panneaux (volume, indicateurs)" },
  { key: "axisX", label: "Axe du temps", hint: "Dates sous le graphique" },
  { key: "chartText", label: "Textes dans le graphique", hint: "Légende, étiquettes des lignes et des indicateurs, libellés des dessins, pastilles sur les axes" },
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
  const where = device === "mobile" ? "sur téléphone" : "sur ordinateur";
  const other = device === "mobile" ? "sur ordinateur" : "sur téléphone";
  const change = (key: keyof ChartFontScales, value: number | undefined) => set({ fontScales: setFontScale(chartStyle.fontScales, device, key, value) });
  return (
    <section className="lq-chart-settings__section" id="lq-chart-settings-font-size">
      <h3 className="lq-chart-settings__section-title">Taille du texte {where}</h3>
      <p className="lq-chart-settings__hint lq-chart-settings__font-note">
        Réglée {where} seulement : rien ne change {other}.
      </p>
      {ROWS.map(({ key, label, hint }) => {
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
              Par défaut
            </button>
          </Row>
        );
      })}
    </section>
  );
}
