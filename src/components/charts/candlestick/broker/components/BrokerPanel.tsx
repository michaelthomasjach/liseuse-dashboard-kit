import { useEffect, useState } from "react";
import { AlertTriangleIcon, HelpIcon, LockIcon, RefreshIcon, SettingsIcon } from "../../../../icons";
import { environmentLabel, type BrokerMode } from "../brokerSafety";
import { uiLocale, uiText } from "../../uiText";
import type { BrokerAccount, BrokerEnvironment } from "../interfaces/Broker.interface";
import type { BrokerState } from "../useBrokerState";
import "./Broker.css";
import { formatNumber } from "../../../../../theme/numberFormat";

export interface BrokerPanelProps {
  broker: BrokerState;
  /** Opens the connection modal. */
  onConnect: () => void;
  onHelp: () => void;
  /** Opens a blank ticket. Optional: a host that has not wired an order ticket to this connection
   *  yet simply gets no button, rather than one that does nothing. */
  onNewOrder?: () => void;
  /** Confirms the order a strategy raised in `confirm` mode. */
  onConfirmPending: () => void;
  currency: string;
}

/** What an account reads as in the chooser: the product first, since that is what distinguishes
 *  two accounts at the same broker, then whether real money is involved.
 *
 *  `kind` only when the account says so itself. Repeating the session's own environment on every
 *  line would be noise at the brokers whose demo and live books are separate logins — which is most
 *  of them — and the panel already states the environment right above. */
function accountOptionLabel(account: BrokerAccount, environment: BrokerEnvironment): string {
  const nature = account.kind === undefined ? null : account.kind === "real" ? uiText("réel", "live", "real") : uiText("démo", "demo", "demo");
  // Deliberately unused beyond the guard above: named so the signature says what decides the
  // fallback, and so a future panel that wants to state it has the value in hand.
  void environment;
  return [account.type, account.label, nature].filter(Boolean).join(" · ");
}

/** The active account's own line: what it is, and what is free to trade with. */
function accountLine(account: BrokerAccount, fmt: (value: number) => string): string {
  const money = account.available === undefined ? null : uiText(`${fmt(account.available)} ${account.currency} disponibles`, `${fmt(account.available)} ${account.currency} available`, `${fmt(account.available)} ${account.currency} disponibles`);
  return [account.type, account.label, money].filter(Boolean).join(" · ");
}

/** Les trois modes, libellés dans la langue de l'interface. */
const modes = (): { mode: BrokerMode; label: string; what: string }[] => [
  {
    mode: "manual",
    label: uiText("Manuel", "Manual", "Manual"),
    what: uiText(
      "Un signal prépare un ticket. Rien ne part sans un clic de votre part.",
      "A signal prepares a ticket. Nothing goes out without a click from you.",
      "Una señal prepara un ticket. Nada sale sin un clic tuyo.",
    ),
  },
  {
    mode: "confirm",
    label: uiText("Confirmation", "Confirmation", "Confirmación"),
    what: uiText(
      "Un signal ouvre un ordre en attente avec un compte à rebours. Non confirmé à temps, il est abandonné — jamais envoyé en retard.",
      "A signal opens a pending order with a countdown. Not confirmed in time, it is dropped — never sent late.",
      "Una señal abre una orden pendiente con cuenta atrás. Si no se confirma a tiempo, se abandona: nunca se envía tarde.",
    ),
  },
  {
    mode: "auto",
    label: uiText("Automatique", "Automatic", "Automático"),
    what: uiText(
      "Un signal envoie l'ordre, tant que l'automatisation est armée. Le seul mode qui peut engager de l'argent sans personne devant l'écran.",
      "A signal sends the order, as long as automation is armed. The only mode that can commit money with nobody in front of the screen.",
      "Una señal envía la orden mientras la automatización esté armada. El único modo que puede comprometer dinero sin nadie delante de la pantalla.",
    ),
  },
];

/** The countdown on an order waiting for a decision. Its own component so the rest of the panel is
 *  not re-rendered every second. */
function PendingCountdown({ expiresAt, onExpire }: { expiresAt: number; onExpire: () => void }) {
  const [left, setLeft] = useState(() => Math.max(0, expiresAt - Date.now()));
  useEffect(() => {
    const id = window.setInterval(() => {
      const remaining = Math.max(0, expiresAt - Date.now());
      setLeft(remaining);
      // Dropped rather than sent. The market it was computed on is gone, and a late order is a
      // different trade wearing the same numbers.
      if (remaining === 0) onExpire();
    }, 200);
    return () => window.clearInterval(id);
  }, [expiresAt, onExpire]);
  return <span className="lq-broker__countdown">{Math.ceil(left / 1000)} s</span>;
}

/** The trading side of the workspace, in one column: which connection is live, how signals reach
 *  it, what is open, and what has been sent.
 *
 *  The armed banner is the loudest thing in the component on purpose. Automation stays armed across
 *  reloads here (a deliberate choice), which means the only thing standing between a page being
 *  opened and orders being placed is that the reader notices it is on. */
export function BrokerPanel({ broker, onConnect, onHelp, onNewOrder, onConfirmPending, currency }: BrokerPanelProps) {
  const { session, adapter, accounts, activeAccount, selectAccount, mode, setMode, armed, setArmed, limits, day, dailyLossUnknown, journal, positions, pending } = broker;
  const live = session?.environment === "live";
  const MODES = modes();
  const fmt = (value: number) => formatNumber(value, uiLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <section className="lq-broker-panel" aria-label={uiText("Courtier", "Broker", "Bróker")}>
      <header className="lq-broker-panel__head">
        <span className="lq-broker-panel__title">{uiText("COURTIER", "BROKER", "BRÓKER")}</span>
        <button type="button" onClick={onHelp} aria-label={uiText("Comprendre le passage d'ordres", "Understand order placement", "Entender el envío de órdenes")} title={uiText("Comprendre le passage d'ordres", "Understand order placement", "Entender el envío de órdenes")}>
          <HelpIcon size={11} />
        </button>
        <button type="button" onClick={onConnect} aria-label={uiText("Connexion au courtier", "Broker connection", "Conexión con el bróker")} title={uiText("Connexion au courtier", "Broker connection", "Conexión con el bróker")}>
          <SettingsIcon size={11} />
        </button>
      </header>

      {/* Armed is a state of the application, not of this panel, so it is said first and said
          plainly — including which book it is armed against. */}
      {armed && mode === "auto" && (
        <div className={["lq-broker-panel__armed", live && "lq-broker-panel__armed--live"].filter(Boolean).join(" ")} role="status">
          <AlertTriangleIcon size={14} animated />
          <span>
            {uiText("Automatisation", "Automation", "Automatización")} <strong>{uiText("armée", "armed", "armada")}</strong> — {environmentLabel(session?.environment ?? "demo")}
          </span>
          <button type="button" className="lq-broker-panel__kill" onClick={broker.killSwitch}>
            <LockIcon size={12} /> {uiText("Tout couper", "Kill switch", "Cortar todo")}
          </button>
        </div>
      )}

      {session === null ? (
        <div className="lq-broker-panel__disconnected">
          <p>{uiText("Aucun courtier connecté.", "No broker connected.", "Ningún bróker conectado.")}</p>
          <button type="button" className="lq-chart__confirm-button" onClick={onConnect}>
            {uiText("Se connecter", "Connect", "Conectar")}
          </button>
        </div>
      ) : (
        <>
          <div className="lq-broker-panel__session">
            <span className="lq-broker-panel__broker">{adapter?.label}</span>
            <span className={["lq-broker-panel__env", live && "lq-broker-panel__env--live"].filter(Boolean).join(" ")}>
              {environmentLabel(session.environment)}
            </span>
            <button type="button" className="lq-broker-panel__disconnect" onClick={() => void broker.disconnect()}>
              {uiText("Déconnecter", "Disconnect", "Desconectar")}
            </button>
          </div>

          {/* Which account an order would reach. A line when the broker offers one and a chooser
              when it offers several — the same block either way, so the reader never has to learn
              two layouts, and a second account appearing does not move anything. */}
          {accounts.length > 0 && (
            <div className="lq-broker-panel__accounts">
              {accounts.length === 1 ? (
                <div className="lq-broker-panel__account">{accountLine(accounts[0], fmt)}</div>
              ) : (
                <>
                  <label className="lq-broker-panel__account-label" htmlFor="lq-broker-account">
                    {uiText("Compte", "Account", "Cuenta")}
                  </label>
                  <select
                    id="lq-broker-account"
                    className="lq-broker__select"
                    value={activeAccount?.id ?? ""}
                    onChange={(e) => selectAccount(e.target.value)}
                  >
                    {accounts.map((account) => (
                      // Disabled rather than hidden: an account the broker refuses is a fact about
                      // the connection, and one silently missing from the list reads as the
                      // library having lost it.
                      <option key={account.id} value={account.id} disabled={account.disabled === true}>
                        {accountOptionLabel(account, session.environment)}
                        {account.disabled === true && account.disabledReason ? ` — ${account.disabledReason}` : ""}
                      </option>
                    ))}
                  </select>
                  {activeAccount !== null && <div className="lq-broker-panel__account">{accountLine(activeAccount, fmt)}</div>}
                </>
              )}
            </div>
          )}

          <div className="lq-broker-panel__modes" role="group" aria-label={uiText("Mode de passage d'ordres", "Order placement mode", "Modo de envío de órdenes")}>
            {MODES.map((entry) => (
              <button
                key={entry.mode}
                type="button"
                className={["lq-broker-panel__mode", mode === entry.mode && "lq-broker-panel__mode--current"].filter(Boolean).join(" ")}
                onClick={() => {
                  setMode(entry.mode);
                  // Changing mode always disarms. Arming is a decision about the mode you are in,
                  // and carrying it across would make it a decision about a mode you have left.
                  setArmed(false);
                }}
                title={entry.what}
                aria-pressed={mode === entry.mode}
              >
                {entry.label}
              </button>
            ))}
          </div>
          <p className="lq-broker-panel__mode-what">{MODES.find((entry) => entry.mode === mode)?.what}</p>

          {mode === "auto" && !armed && (
            <button type="button" className="lq-broker-panel__arm" onClick={() => setArmed(true)}>
              {uiText("Armer l'automatisation", "Arm automation", "Armar la automatización")}
            </button>
          )}

          {pending && (
            <div className="lq-broker-panel__pending">
              <span>
                {pending.order.side === "buy" ? uiText("Achat", "Buy", "Compra") : uiText("Vente", "Sell", "Venta")} {pending.order.size} {pending.market.label}
              </span>
              <PendingCountdown expiresAt={pending.expiresAt} onExpire={() => broker.setPending(null)} />
              <button type="button" className="lq-chart__confirm-button" onClick={onConfirmPending}>
                {uiText("Confirmer", "Confirm", "Confirmar")}
              </button>
              <button type="button" className="lq-chart__reset-button" onClick={() => broker.setPending(null)}>
                {uiText("Abandonner", "Discard", "Descartar")}
              </button>
            </div>
          )}

          <div className="lq-broker-panel__counters">
            <span>
              {day.ordersToday}/{limits.maxOrdersPerDay} {uiText("ordres aujourd'hui", "orders today", "órdenes hoy")}
            </span>
            <span>
              {dailyLossUnknown ? (
                <abbr
                  className="lq-broker__missing"
                  title={uiText(
                    "Votre application ne transmet pas le résultat du jour, donc ce plafond ne peut pas se déclencher.",
                    "Your application does not report the day's P&L, so this limit cannot trigger.",
                    "Tu aplicación no transmite el resultado del día, así que este límite no puede activarse.",
                  )}
                >
                  {uiText("perte du jour inconnue", "daily loss unknown", "pérdida diaria desconocida")}
                </abbr>
              ) : (
                `${fmt(day.pnlToday)} ${currency} ${uiText("aujourd'hui", "today", "hoy")}`
              )}
            </span>
          </div>

          <div className="lq-broker-panel__actions">
            {onNewOrder && (
              <button type="button" className="lq-chart__reset-button" onClick={onNewOrder}>
                {uiText("Nouvel ordre", "New order", "Nueva orden")}
              </button>
            )}
            <button type="button" className="lq-chart__reset-button" onClick={() => void broker.refreshPositions()}>
              <RefreshIcon size={12} /> {uiText("Positions", "Positions", "Posiciones")}
            </button>
          </div>

          {positions.length > 0 && (
            <ul className="lq-broker-panel__positions">
              {positions.map((position) => (
                <li key={position.id}>
                  <span className={position.side === "buy" ? "lq-broker__buy" : "lq-broker__sell"}>
                    {position.side === "buy" ? "▲" : "▼"} {position.size}
                  </span>
                  <span className="lq-broker-panel__position-label">{position.label}</span>
                  <span>{fmt(position.openPrice)}</span>
                  {position.profit !== undefined && (
                    <span className={position.profit >= 0 ? "lq-broker__buy" : "lq-broker__sell"}>{fmt(position.profit)}</span>
                  )}
                  <button type="button" onClick={() => void broker.closePosition(position.id)}>
                    {uiText("Fermer", "Close", "Cerrar")}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {journal.length > 0 && (
        <details className="lq-broker-panel__journal">
          <summary>
            {uiText("Journal", "Log", "Registro")} · {journal.length}
          </summary>
          <ul>
            {journal.slice(0, 40).map((entry) => (
              <li key={entry.id} className={entry.blocked ? "lq-broker-panel__journal-blocked" : undefined}>
                <span className="lq-broker-panel__journal-time">
                  {new Date(entry.at).toLocaleTimeString(uiLocale(), { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                </span>
                <span>
                  {entry.order.side === "buy" ? uiText("Achat", "Buy", "Compra") : uiText("Vente", "Sell", "Venta")} {entry.order.size} {entry.order.epic}
                </span>
                {entry.blocked ? (
                  <span className="lq-broker__missing">
                    {uiText("refusé ici", "rejected here", "rechazada aquí")} — {entry.blocked[0]}
                  </span>
                ) : entry.result ? (
                  <span className={entry.result.status === "accepted" ? "lq-broker__buy" : "lq-broker__sell"}>
                    {entry.result.status === "accepted"
                      ? uiText("accepté", "accepted", "aceptada")
                      : `${uiText("rejeté", "rejected", "rechazada")} — ${entry.result.reason ?? uiText("sans motif", "no reason given", "sin motivo")}`}
                  </span>
                ) : (
                  <span className="lq-broker__missing">{uiText("en cours…", "pending…", "en curso…")}</span>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
