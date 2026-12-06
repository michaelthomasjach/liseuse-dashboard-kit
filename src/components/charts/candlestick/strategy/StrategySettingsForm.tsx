import { InputNumber } from "../../../forms/InputNumber";
import { Select } from "../../../forms/Select";
import type { StrategySettings } from "../interfaces/StrategySettings.interface";
import { uiText } from "../uiText";

export interface StrategySettingsFormProps {
  settings: StrategySettings;
  onChange: (next: StrategySettings) => void;
}

/** Currencies offered by the account selector. Display-only (this engine converts nothing, see
 *  `StrategySettings.currency`), so the list is about covering what someone is likely to keep an
 *  account in rather than being exhaustive — anything missing is a one-line addition. */
const CURRENCIES = ["EUR", "USD", "GBP", "CHF", "JPY", "CAD", "AUD"];

/** The strategy's own settings, in the two groups a trading platform separates them into — and for
 *  a reason worth keeping: the top group describes *your account*, the bottom one describes *the
 *  broker you are pretending to trade through*. Mixing them makes it far too easy to read a
 *  backtest as a property of the strategy when half of what shaped it was the friction model. */
export function StrategySettingsForm({ settings, onChange }: StrategySettingsFormProps) {
  const set = <K extends keyof StrategySettings>(key: K, value: StrategySettings[K]) => onChange({ ...settings, [key]: value });
  const num = (key: keyof StrategySettings) => (value: number | "") => {
    if (value !== "") set(key, value as never);
  };

  return (
    <div className="lq-strategy__settings">
      <section className="lq-strategy__settings-group">
        <h4 className="lq-strategy__settings-title">{uiText("Général", "General", "General")}</h4>
        <div className="lq-strategy__settings-grid">
          <InputNumber label={uiText("Capital initial", "Initial capital", "Capital inicial")} value={settings.initialCapital} min={0} step={100} onChange={num("initialCapital")} />
          <Select
            label={uiText("Devise du compte", "Account currency", "Divisa de la cuenta")}
            value={settings.currency}
            options={CURRENCIES.map((c) => ({ value: c, label: c }))}
            onChange={(v) => set("currency", v)}
          />
          <InputNumber label={uiText("Taille d'ordre", "Order size", "Tamaño de orden")} value={settings.orderSize} min={0} step={1} onChange={num("orderSize")} />
          <Select
            label={uiText("Unité de taille", "Size unit", "Unidad de tamaño")}
            value={settings.orderSizeUnit}
            options={[
              { value: "contracts", label: uiText("Contrats", "Contracts", "Contratos") },
              { value: "currency", label: settings.currency },
              { value: "equityPercent", label: uiText("% de l'équité", "% of equity", "% del capital") },
            ]}
            onChange={(v) => set("orderSizeUnit", v as StrategySettings["orderSizeUnit"])}
            helperText={uiText("En contrats, dans la devise du compte, ou en pourcentage de l'équité courante — la seule des trois qui compose.", "In contracts, in the account currency, or as a percentage of current equity — the only one of the three that compounds.", "En contratos, en la divisa de la cuenta o en porcentaje del capital actual: la única de las tres que se capitaliza.")}
          />
          <InputNumber
            label="Pyramiding"
            value={settings.pyramiding}
            min={1}
            step={1}
            onChange={num("pyramiding")}
            helperText={uiText("Nombre d'entrées ouvertes simultanément. 1 = une position à la fois.", "Number of entries open at the same time. 1 = one position at a time.", "Número de entradas abiertas a la vez. 1 = una posición a la vez.")}
          />
          <Select
            label={uiText("Exécution", "Execution", "Ejecución")}
            value={settings.fillTiming}
            options={[
              { value: "barClose", label: uiText("À la clôture de la bougie", "On the candle close", "Al cierre de la vela") },
              { value: "barOpen", label: uiText("À l'ouverture suivante", "On the next open", "En la siguiente apertura") },
              { value: "historyTick", label: uiText("À chaque tick historique", "On every historical tick", "En cada tick histórico") },
              { value: "realtimeTick", label: uiText("À chaque tick en direct", "On every live tick", "En cada tick en directo") },
            ]}
            onChange={(v) => set("fillTiming", v as StrategySettings["fillTiming"])}
            helperText={uiText("Ce moteur rejoue des bougies, pas des ticks : les deux modes tick se comportent aujourd'hui comme « à la clôture ».", "This engine replays candles, not ticks: both tick modes currently behave like “on the close”.", "Este motor reproduce velas, no ticks: los dos modos tick se comportan hoy como «al cierre».")}
          />
        </div>
      </section>

      <section className="lq-strategy__settings-group">
        <h4 className="lq-strategy__settings-title">{uiText("Émulateur de broker", "Broker emulator", "Emulador de bróker")}</h4>
        <div className="lq-strategy__settings-grid">
          <Select
            label={uiText("Type de commission", "Commission type", "Tipo de comisión")}
            value={settings.commissionKind}
            options={[
              { value: "percent", label: uiText("Pourcentage", "Percentage", "Porcentaje") },
              { value: "fixed", label: uiText("Montant fixe", "Fixed amount", "Importe fijo") },
            ]}
            onChange={(v) => set("commissionKind", v as StrategySettings["commissionKind"])}
          />
          <InputNumber
            label={`${uiText("Commission", "Commission", "Comisión")} (${settings.commissionKind === "percent" ? "%" : settings.currency})`}
            value={settings.commissionValue}
            min={0}
            step={0.01}
            onChange={num("commissionValue")}
          />
          <InputNumber label={uiText("Levier long", "Long leverage", "Apalancamiento largo")} value={settings.leverageLong} min={1} step={1} onChange={num("leverageLong")} />
          <InputNumber label={uiText("Levier short", "Short leverage", "Apalancamiento corto")} value={settings.leverageShort} min={1} step={1} onChange={num("leverageShort")} />
          <InputNumber
            label="Slippage (ticks)"
            value={settings.slippageTicks}
            min={0}
            step={1}
            onChange={num("slippageTicks")}
            helperText={uiText("Toujours défavorable : un achat est rempli au-dessus du prix vu, une vente en dessous.", "Always unfavorable: a buy fills above the price seen, a sell below.", "Siempre desfavorable: una compra se ejecuta por encima del precio visto, una venta por debajo.")}
          />
          <InputNumber
            label={uiText("Taille du tick", "Tick size", "Tamaño del tick")}
            value={settings.tickSize}
            min={0}
            step={0.01}
            onChange={num("tickSize")}
            helperText={uiText("Ce que vaut un tick en unités de prix — propriété de l'instrument, pas déductible de ses bougies.", "What a tick is worth in price units — a property of the instrument, not deducible from its candles.", "Lo que vale un tick en unidades de precio: propiedad del instrumento, no deducible de sus velas.")}
          />
        </div>
      </section>
    </div>
  );
}
