import { memo, useState } from "react";
import { InfoIcon } from "../../../icons";
import { Modal } from "../../../primitives/Modal";
import type { StrategyMetrics } from "../interfaces/StrategyResult.interface";
import { uiLocale, uiTable, uiText } from "../uiText";
import { formatNumber } from "../../../../theme/numberFormat";

export interface StrategyMetricsGridProps {
  metrics: StrategyMetrics;
  currency: string;
}

function money(value: number, currency: string): string {
  return `${value >= 0 ? "" : "−"}${formatNumber(Math.abs(value), uiLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function percent(value: number): string {
  return `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(2)} %`;
}

/** The backtest's headline figures. Ordered by what a reader actually decides on: what it made,
 *  what it cost them to hold through, how reliable that was, and only then the accounting.
 *
 *  Every "not enough data" case shows an em dash rather than 0. A profit factor of 0 and a profit
 *  factor that doesn't exist yet are completely different claims, and a grid that renders them
 *  identically is a grid that lies on the first run of every strategy. */
/** The explanations behind the "i" buttons. Kept as data next to the cells rather than as tooltips:
 *  a ratio nobody can define is a number people either ignore or over-trust, and the definition is
 *  several sentences long — more than a `title` attribute can carry, and more than a reader should
 *  have to hover to keep on screen while they compare two figures. */
const EXPLANATIONS: Record<string, { title: string; body: string }> = {
  sharpe: {
    title: "Ratio de Sharpe",
    body: "Le rendement annualisé divisé par sa volatilité : combien la stratégie rapporte par unité de risque pris.\n\nIl est calculé sur la courbe d'équité barre par barre, pas sur les trades — un compte est tout aussi exposé entre deux trades que pendant l'un d'eux. L'annualisation est mesurée sur vos propres données (combien de bougies tombent réellement dans une année), pas supposée à 252 ou 365, donc elle est juste aussi bien sur du quotidien que sur du 15 minutes. Un taux sans risque de 0 est supposé.\n\nÀ titre indicatif : au-dessus de 1 le rendement paie le risque, au-dessus de 2 c'est très bon, en dessous de 0 la stratégie perd de l'argent. Attention toutefois : Sharpe pénalise autant les bonnes surprises que les mauvaises, l'écart-type ne sachant pas les distinguer.",
  },
  sortino: {
    title: "Ratio de Sortino",
    body: "Le même rapport que Sharpe, mais divisé par la seule volatilité des pertes.\n\nC'est la correction du défaut de Sharpe : une stratégie qui monte par à-coups est punie par l'écart-type alors que ces à-coups-là ne coûtent rien. Sortino ne compte que la volatilité qui fait mal.\n\nConséquence à connaître : sur une stratégie rentable, Sortino est presque toujours SUPÉRIEUR à Sharpe — avec un rendement moyen positif, une barre perdante est plus loin de la moyenne qu'elle ne l'est de zéro. Ce qu'il faut lire, c'est l'écart entre les deux. Large, la volatilité était surtout haussière et n'a rien coûté. Étroit, les à-coups étaient des pertes, et le Sharpe est bas pour la raison qui compte.",
  },
  drawdown: {
    title: "Drawdown maximum",
    body: "La plus forte baisse du compte entre un sommet et le creux qui l'a suivi, avant qu'un nouveau sommet ne soit atteint.\n\nC'est le chiffre de risque le plus utile d'un backtest, et le plus souvent ignoré : deux stratégies au même profit ne sont pas la même stratégie si l'une a divisé le compte par deux en chemin. C'est aussi ce qu'il faut avoir été capable de traverser sans arrêter la stratégie — la plupart des abandons se font là.",
  },
  profitFactor: {
    title: "Facteur de profit",
    body: "Le profit brut divisé par la perte brute. Au-dessus de 1, la stratégie gagne plus qu'elle ne perd.\n\nLe ratio seul cache l'échelle : 1,2 sur une poignée de trades et 1,2 sur un millier ne sont pas la même preuve. C'est pourquoi le profit brut et la perte brute sont affichés à côté plutôt que résumés à leur seul rapport.",
  },
};

/** Explications en anglais (l'espagnol les reprend). */
const EXPLANATIONS_EN: Record<string, { title: string; body: string }> = {
  sharpe: {
    title: "Sharpe ratio",
    body: "The annualized return divided by its volatility: how much the strategy earns per unit of risk taken.\n\nIt is computed on the equity curve bar by bar, not on the trades — an account is just as exposed between two trades as during one. The annualization is measured on your own data (how many candles actually fall in a year), not assumed to be 252 or 365, so it is just as right on daily data as on 15 minutes. A risk-free rate of 0 is assumed.\n\nAs a guide: above 1 the return pays for the risk, above 2 it is very good, below 0 the strategy loses money. Beware though: Sharpe penalizes good surprises as much as bad ones, since the standard deviation cannot tell them apart.",
  },
  sortino: {
    title: "Sortino ratio",
    body: "The same ratio as Sharpe, but divided by the volatility of the losses only.\n\nIt fixes Sharpe's flaw: a strategy that rises in jumps is punished by the standard deviation although those jumps cost nothing. Sortino only counts the volatility that hurts.\n\nWorth knowing: on a profitable strategy, Sortino is almost always HIGHER than Sharpe — with a positive average return, a losing bar is further from the mean than it is from zero. What to read is the gap between the two. Wide, the volatility was mostly upward and cost nothing. Narrow, the jumps were losses, and Sharpe is low for the reason that matters.",
  },
  drawdown: {
    title: "Maximum drawdown",
    body: "The largest fall of the account between a peak and the trough that followed it, before a new peak was reached.\n\nIt is the most useful risk figure of a backtest, and the most often ignored: two strategies with the same profit are not the same strategy if one halved the account along the way. It is also what you must have been able to sit through without stopping the strategy — that is where most people give up.",
  },
  profitFactor: {
    title: "Profit factor",
    body: "Gross profit divided by gross loss. Above 1, the strategy wins more than it loses.\n\nThe ratio alone hides the scale: 1.2 over a handful of trades and 1.2 over a thousand are not the same evidence. That is why gross profit and gross loss are shown beside it rather than summed up by their ratio alone.",
  },
};

function StrategyMetricsGridImpl({ metrics, currency }: StrategyMetricsGridProps) {
  const explanations = uiTable({ fr: EXPLANATIONS, en: EXPLANATIONS_EN });
  const [explaining, setExplaining] = useState<string | null>(null);
  const cells: { label: string; value: string; hint?: string; tone?: "up" | "down"; info?: string }[] = [
    {
      label: uiText("P&L total", "Total P&L", "P&L total"),
      value: money(metrics.totalPnl, currency),
      hint: percent(metrics.totalPnlPercent),
      tone: metrics.totalPnl >= 0 ? "up" : "down",
    },
    {
      label: uiText("Drawdown max", "Max drawdown", "Drawdown máx."),
      value: money(-metrics.maxDrawdown, currency),
      hint: `${metrics.maxDrawdownPercent.toFixed(2)} ${uiText("% du pic", "% from peak", "% desde el máximo")}`,
      info: "drawdown",
      tone: metrics.maxDrawdown > 0 ? "down" : undefined,
    },
    {
      label: uiText("Facteur de profit", "Profit factor", "Factor de beneficio"),
      info: "profitFactor",
      value: metrics.profitFactor === null ? "—" : metrics.profitFactor.toFixed(3),
      hint: metrics.profitFactor === null ? uiText("aucune perte à diviser", "no loss to divide by", "ninguna pérdida que dividir") : uiText("profit brut / perte brute", "gross profit / gross loss", "beneficio bruto / pérdida bruta"),
      tone: metrics.profitFactor === null ? undefined : metrics.profitFactor >= 1 ? "up" : "down",
    },
    {
      label: uiText("Trades gagnants", "Winning trades", "Operaciones ganadoras"),
      value: metrics.tradeCount === 0 ? "—" : `${metrics.winningTrades} / ${metrics.tradeCount}`,
      hint: metrics.winRate === null ? uiText("aucun trade clôturé", "no closed trade", "ninguna operación cerrada") : `${(metrics.winRate * 100).toFixed(1)} %`,
    },
    {
      label: uiText("Ratio de Sharpe", "Sharpe ratio", "Ratio de Sharpe"),
      info: "sharpe",
      value: metrics.sharpeRatio === null ? "—" : metrics.sharpeRatio.toFixed(2),
      hint: uiText("rendement annualisé / volatilité", "annualized return / volatility", "rendimiento anualizado / volatilidad"),
      tone: metrics.sharpeRatio === null ? undefined : metrics.sharpeRatio >= 1 ? "up" : metrics.sharpeRatio >= 0 ? undefined : "down",
    },
    {
      label: uiText("Ratio de Sortino", "Sortino ratio", "Ratio de Sortino"),
      info: "sortino",
      value: metrics.sortinoRatio === null ? "—" : metrics.sortinoRatio.toFixed(2),
      hint: uiText("idem, volatilité des pertes seules", "same, volatility of losses only", "ídem, volatilidad de las pérdidas solamente"),
      tone: metrics.sortinoRatio === null ? undefined : metrics.sortinoRatio >= 1 ? "up" : metrics.sortinoRatio >= 0 ? undefined : "down",
    },
    { label: uiText("Profit brut", "Gross profit", "Beneficio bruto"), value: money(metrics.grossProfit, currency), tone: "up" },
    { label: uiText("Perte brute", "Gross loss", "Pérdida bruta"), value: money(-metrics.grossLoss, currency), tone: "down" },
    {
      label: uiText("Gain moyen / trade", "Average gain / trade", "Ganancia media / operación"),
      value: metrics.expectedPayoff === null ? "—" : money(metrics.expectedPayoff, currency),
      hint: uiText("espérance par trade", "expectancy per trade", "esperanza por operación"),
      tone: metrics.expectedPayoff === null ? undefined : metrics.expectedPayoff >= 0 ? "up" : "down",
    },
    {
      label: uiText("Commissions", "Commissions", "Comisiones"),
      value: money(metrics.totalCommission, currency),
      hint: `${metrics.commissionLoadPercent.toFixed(2)} ${uiText("% du profit brut", "% of gross profit", "% del beneficio bruto")}`,
    },
    {
      label: uiText("Meilleur trade", "Best trade", "Mejor operación"),
      value: metrics.bestTrade === null ? "—" : money(metrics.bestTrade, currency),
      tone: "up",
    },
    {
      label: uiText("Pire trade", "Worst trade", "Peor operación"),
      value: metrics.worstTrade === null ? "—" : money(metrics.worstTrade, currency),
      tone: "down",
    },
    {
      label: "MAE max",
      value: metrics.worstAdverseExcursion === null ? "—" : money(-metrics.worstAdverseExcursion, currency),
      hint: uiText("pire excursion contre un trade", "worst excursion against a trade", "peor excursión en contra de una operación"),
      tone: "down",
    },
    {
      label: "MFE max",
      value: metrics.bestFavorableExcursion === null ? "—" : money(metrics.bestFavorableExcursion, currency),
      hint: uiText("meilleure excursion en faveur", "best excursion in favor", "mejor excursión a favor"),
      tone: "up",
    },
    { label: uiText("Équité finale", "Final equity", "Capital final"), value: money(metrics.finalEquity, currency) },
    ...(metrics.rejectedOrders > 0
      ? [
          {
            label: uiText("Ordres refusés", "Rejected orders", "Órdenes rechazadas"),
            value: String(metrics.rejectedOrders),
            hint: uiText("marge insuffisante au capital et au levier courants", "insufficient margin at the current capital and leverage", "margen insuficiente con el capital y el apalancamiento actuales"),
            tone: "down" as const,
          },
        ]
      : []),
  ];

  return (
    <div className="lq-strategy__metrics">
      {cells.map((cell) => (
        <div className="lq-strategy__metric" key={cell.label}>
          <span className="lq-strategy__metric-label">
            {cell.label}
            {cell.info && (
              <button
                type="button"
                className="lq-strategy__metric-info"
                onClick={() => setExplaining(cell.info!)}
                aria-label={uiText(`Que représente « ${cell.label} » ?`, `What does “${cell.label}” mean?`, `¿Qué representa «${cell.label}»?`)}
                title={uiText(`Que représente « ${cell.label} » ?`, `What does “${cell.label}” mean?`, `¿Qué representa «${cell.label}»?`)}
              >
                <InfoIcon size={11} />
              </button>
            )}
          </span>
          <span className={["lq-strategy__metric-value", cell.tone && `lq-strategy__metric-value--${cell.tone}`].filter(Boolean).join(" ")}>
            {cell.value}
          </span>
          {cell.hint && <span className="lq-strategy__metric-hint">{cell.hint}</span>}
        </div>
      ))}
      {explaining && explanations[explaining] && (
        <Modal open onClose={() => setExplaining(null)} title={explanations[explaining].title}>
          <p className="lq-chart__indicator-info-text">{explanations[explaining].body}</p>
        </Modal>
      )}
    </div>
  );
}

/** Nothing in here depends on the cursor: it is the run's own summary. Memoized so moving the pointer over the candles stops re-formatting two dozen figures sixty times a second.
 *
 *  A shallow prop comparison is enough: every prop here is either a primitive or an array/object
 *  the panel already holds stable across renders (it comes from the run result, which only changes
 *  when the script re-runs). */
export const StrategyMetricsGrid = memo(StrategyMetricsGridImpl);
