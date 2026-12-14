import { useMemo, type CSSProperties, type ReactNode } from "react";
import { Tooltip } from "../../../primitives/Tooltip";
import type { Indicator } from "../interfaces/Indicator.interface";
import { getIndicatorLanguage } from "../indicatorLanguage";
import { fmtSigned, mtfInertiaTfColor, mtfPhaseTone, mtfPointPhaseLabel, mtfTfLabel, resolveMtfInertiaSettings, type IndicatorMtfInertiaPoint } from "../mtfInertia";
import { mtfInertiaTips } from "../mtfInertiaTips";
import { TrendTipCard, type TrendTip } from "./TrendCalculatorPane";
import "./TrendCalculatorPane.css";
import "./MtfInertiaLegend.css";

/**
 * Légende du panneau « Inertie multi-UT » : score, synchronisation, accélération, phase, puis l'inertie de chaque UT,
 * à la bougie survolée (sinon la dernière). Chaque valeur a sa bulle d'aide structurée (comme le tableau Tendance MTF).
 */
export function MtfInertiaLegend({ indicator, point }: { indicator: Indicator; point: IndicatorMtfInertiaPoint }) {
  const lang = getIndicatorLanguage();
  const cfg = useMemo(() => resolveMtfInertiaSettings(indicator.mtfInertia), [indicator.mtfInertia]);
  const tips = mtfInertiaTips(cfg, point, lang);
  const dir = point.score > 0 ? "up" : point.score < 0 ? "down" : "flat";
  const phaseTone =
    mtfPhaseTone(point.phase, point.dir);
  const item = (key: string, tip: TrendTip, value: string, children: ReactNode, className = "", style?: CSSProperties) => (
    <Tooltip key={key} content={<TrendTipCard tip={tip} value={value} />} placement="bottom" className="lq-tcalc__bubble">
      <span className={`lq-mtfi__item ${className}`} style={style} tabIndex={0}>
        {children}
      </span>
    </Tooltip>
  );
  const fr = lang === "fr";
  return (
    <span className="lq-chart__symbol-info-ohlc lq-mtfi">
      {item("score", tips.score, fmtSigned(point.score), <>Score <b className={`is-${dir}`}>{fmtSigned(point.score)}</b></>)}
      {item("sync", tips.sync, `${Math.round(point.sync)} %`, <>Sync <b>{Math.round(point.sync)} %</b></>)}
      {item("accel", tips.accel, fmtSigned(point.accel), <>{fr ? "Acc." : "Acc."} <b>{fmtSigned(point.accel)}</b></>)}
      {item("phase", tips.phase, mtfPointPhaseLabel(point, lang), mtfPointPhaseLabel(point, lang), `lq-mtfi__phase is-${phaseTone}`)}
      {point.uts.map((u) =>
        item(
          `ut-${u.tf}`,
          tips.ut(u.tf),
          `${fmtSigned(u.value)} (${fr ? "acc." : "acc."} ${fmtSigned(u.accel)})${u.parent ? (fr ? ` · tracée autour de ${mtfTfLabel(u.parent, lang)}` : ` · drawn around ${mtfTfLabel(u.parent, lang)}`) : ""}`,
          <>
            <i className="lq-mtfi__dot" style={{ background: mtfInertiaTfColor(cfg, u.tf, "var(--lq-color-text, currentColor)") }} aria-hidden="true" />
            {mtfTfLabel(u.tf, lang)} <b>{fmtSigned(u.value)}</b>
          </>
        )
      )}
    </span>
  );
}
