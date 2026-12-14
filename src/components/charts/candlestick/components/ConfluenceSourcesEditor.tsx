import type { ReactNode } from "react";
import { Checkbox } from "../../../forms/Checkbox";
import { InputNumber } from "../../../forms/InputNumber";
import { Select, type SelectOption } from "../../../forms/Select";
import { TrashIcon } from "../../../icons";
import {
  CONFLUENCE_SOURCE_TYPES,
  confluenceSourceName,
  confluenceTfLabel,
  confluenceTypeName,
  defaultConfluenceSource,
  type ConfluencePeriod,
  type ConfluenceSource,
  type ConfluenceSourceType,
  type ConfluenceTimeframe,
} from "../confluence";
import { TREND_CALC_TIMEFRAMES } from "../trendCalculator";
import { getIndicatorLanguage } from "../indicatorLanguage";
import { uiText } from "../uiText";
import "./ConfluenceSourcesEditor.css";

/**
 * « Confluence des niveaux » : la liste des sources de niveaux, chacune activable, avec ses réglages, son poids et un bouton pour
 * la retirer ; un menu en bas en ajoute une (plusieurs exemplaires d'un même type possibles : SMA 50 en 1 h et SMA 200
 * en 1 jour). Les éléments ont un fond arrondi, à distance des bords de la liste.
 */
export function ConfluenceSourcesEditor({ sources, onChange }: { sources: ConfluenceSource[]; onChange: (next: ConfluenceSource[]) => void }) {
  const lang = getIndicatorLanguage();
  const patch = (id: string, p: Partial<ConfluenceSource>) => onChange(sources.map((s) => (s.id === id ? { ...s, ...p } : s)));
  const remove = (id: string) => onChange(sources.filter((s) => s.id !== id));
  const add = (type: ConfluenceSourceType) => onChange([...sources, defaultConfluenceSource(type)]);
  const tfOptions: SelectOption<ConfluenceTimeframe>[] = [
    { value: "chart", label: uiText("Graphique", "Chart", "Gráfico") },
    ...TREND_CALC_TIMEFRAMES.map((tf) => ({ value: tf as ConfluenceTimeframe, label: confluenceTfLabel(tf, lang) })),
  ];
  const periodOptions: SelectOption<ConfluencePeriod>[] = [
    { value: "day", label: uiText("Jour", "Day", "Día") },
    { value: "week", label: uiText("Semaine", "Week", "Semana") },
    { value: "month", label: uiText("Mois", "Month", "Mes") },
  ];
  const active = sources.filter((s) => s.enabled).length;
  return (
    <div className="lq-cf-sources">
      <p className="lq-cf-sources__count">
        {uiText(`${active} source${active > 1 ? "s" : ""} active${active > 1 ? "s" : ""} sur ${sources.length}`, `${active} of ${sources.length} sources active`, `${active} de ${sources.length} fuentes activas`)}
      </p>
      <ul className="lq-cf-sources__list">
        {sources.map((s) => {
          const fields: ReactNode[] = [];
          const checks: ReactNode[] = [];
          const num = (key: keyof ConfluenceSource, label: string, value: number, min: number, max: number, step = 1) =>
            fields.push(
              <label key={key} className="lq-cf-sources__field">
                <span className="lq-cf-sources__field-label">{label}</span>
                <span className="lq-cf-sources__num">
                  <InputNumber size="small" min={min} max={max} step={step} value={value} onChange={(v) => v !== "" && patch(s.id, { [key]: v })} aria-label={label} />
                </span>
              </label>
            );
          const sel = <T extends string>(key: keyof ConfluenceSource, label: string, value: T, options: SelectOption<T>[]) =>
            fields.push(
              <span key={key} className="lq-cf-sources__field">
                <span className="lq-cf-sources__field-label">{label}</span>
                <span className="lq-cf-sources__sel">
                  <Select<T> size="small" ariaLabel={label} value={value} options={options} onChange={(v) => patch(s.id, { [key]: v })} />
                </span>
              </span>
            );
          const check = (key: "extensions" | "withClose", label: string) =>
            checks.push(
              <span key={key} className="lq-cf-sources__field lq-cf-sources__field--check">
                <Checkbox label={label} checked={!!s[key]} onChange={(on) => patch(s.id, { [key]: on })} />
              </span>
            );
          const tfLabel = uiText("Unité", "Timeframe", "Unidad");
          switch (s.type) {
            case "ma":
              sel("maType", uiText("Type", "Type", "Tipo"), s.maType ?? "sma", [
                { value: "sma", label: "SMA" },
                { value: "ema", label: "EMA" },
              ]);
              num("period", uiText("Période", "Period", "Período"), s.period ?? 50, 1, 1000);
              sel("tf", tfLabel, s.tf ?? "chart", tfOptions);
              break;
            case "bollinger":
              num("period", uiText("Période", "Period", "Período"), s.period ?? 20, 2, 500);
              num("stdDev", uiText("Écarts-types", "Std. dev.", "Desviaciones"), s.stdDev ?? 2, 0.1, 5, 0.1);
              sel("tf", tfLabel, s.tf ?? "chart", tfOptions);
              break;
            case "fibo":
              num("lookback", uiText("Bougies", "Candles", "Velas"), s.lookback ?? 100, 5, 2000);
              sel("tf", tfLabel, s.tf ?? "chart", tfOptions);
              check("extensions", uiText("Extensions 127,2 % et 161,8 %", "Extensions 127.2 % and 161.8 %", "Extensiones 127,2 % y 161,8 %"));
              break;
            case "pivots":
              sel("period2", uiText("Période", "Period", "Período"), s.period2 ?? "day", periodOptions);
              sel("pivotType", uiText("Formule", "Formula", "Fórmula"), s.pivotType ?? "classic", [
                { value: "classic", label: uiText("Classique", "Classic", "Clásica") },
                { value: "fibonacci", label: "Fibonacci" },
                { value: "camarilla", label: "Camarilla" },
                { value: "woodie", label: "Woodie" },
              ]);
              break;
            case "prevHL":
              sel("period2", uiText("Période précédente", "Previous period", "Período anterior"), s.period2 ?? "day", periodOptions);
              check("withClose", uiText("Avec la clôture", "With the close", "Con el cierre"));
              break;
            case "vwap":
              sel("period2", uiText("Ancré sur", "Anchored on", "Anclado en"), s.period2 ?? "day", periodOptions);
              break;
            case "profile":
              sel("period2", uiText("Profil de la période précédente", "Previous period profile", "Perfil del período anterior"), s.period2 ?? "day", periodOptions);
              break;
            case "swings":
              num("lookback", uiText("Bougies", "Candles", "Velas"), s.lookback ?? 150, 10, 2000);
              num("maxLevels", uiText("Niveaux gardés", "Levels kept", "Niveles"), s.maxLevels ?? 6, 1, 30);
              sel("tf", tfLabel, s.tf ?? "chart", tfOptions);
              break;
            case "round":
              num("step", uiText("Pas (0 = auto)", "Step (0 = auto)", "Paso (0 = auto)"), s.step ?? 0, 0, 1_000_000, 0.5);
              break;
          }
          const name = confluenceSourceName(s, lang);
          return (
            <li key={s.id} className={["lq-cf-sources__item", !s.enabled && "lq-cf-sources__item--off"].filter(Boolean).join(" ")}>
              <div className="lq-cf-sources__head">
                <Checkbox label={name} checked={s.enabled} onChange={(on) => patch(s.id, { enabled: on })} />
                <button type="button" className="lq-cf-sources__remove" onClick={() => remove(s.id)} aria-label={uiText(`Retirer ${name}`, `Remove ${name}`, `Quitar ${name}`)} title={uiText("Retirer cette source", "Remove this source", "Quitar esta fuente")}>
                  <TrashIcon size={14} />
                </button>
              </div>
              {s.enabled && (
                <div className="lq-cf-sources__fields">
                  {fields}
                  <label className="lq-cf-sources__field">
                    <span className="lq-cf-sources__field-label">{uiText("Poids", "Weight", "Peso")}</span>
                    <span className="lq-cf-sources__num">
                      <InputNumber size="small" min={0} max={10} step={0.25} value={s.weight ?? 1} onChange={(v) => v !== "" && patch(s.id, { weight: v })} aria-label={uiText("Poids", "Weight", "Peso")} />
                    </span>
                  </label>
                  {checks}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="lq-cf-sources__add">
        <Select<ConfluenceSourceType>
          size="small"
          ariaLabel={uiText("Ajouter une source", "Add a source", "Añadir una fuente")}
          placeholder={uiText("+ Ajouter une source…", "+ Add a source…", "+ Añadir una fuente…")}
          value={null}
          options={CONFLUENCE_SOURCE_TYPES.map((t) => ({ value: t, label: confluenceTypeName(t, lang) }))}
          onChange={add}
        />
      </div>
    </div>
  );
}
