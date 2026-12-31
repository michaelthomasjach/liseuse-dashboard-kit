import { DecimalInput } from "../../../../forms/DecimalInput";
import { useEffect, useMemo, useState } from "react";
import { Modal } from "../../../../primitives/Modal";
import { AlertTriangleIcon } from "../../../../icons";
import { DEFAULT_BROKER_LIMITS, environmentLabel, type BrokerLimits } from "../brokerSafety";
import { uiText } from "../../uiText";
import type { BrokerAdapter, BrokerEnvironment } from "../interfaces/Broker.interface";
import "./Broker.css";

export interface BrokerConnectModalProps {
  open: boolean;
  onClose: () => void;
  /** Every broker the host offers. Empty is the normal state — this library ships none. */
  adapters: BrokerAdapter[];
  connecting: boolean;
  connectionError: string | null;
  connect: (adapterId: string, values: Record<string, string>, environment: BrokerEnvironment) => void;
  limits: BrokerLimits;
  onLimitsChange: (limits: BrokerLimits) => void;
  /** Opens the explanatory window. */
  onHelp: () => void;
}

/** One number the user sets before trading, with the sentence that says what it stops. */
function LimitField({
  label,
  value,
  min,
  step = 1,
  what,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  step?: number;
  what: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="lq-broker__limit">
      <span className="lq-broker__limit-label">
        {label}
        <abbr className="lq-broker__what" title={what}>
          ?
        </abbr>
      </span>
      <DecimalInput
        className="lq-broker__number"
        value={value}
        min={min}
        step={step}
        onValueChange={(next) => {
          if (next !== null) onChange(Math.max(min, next));
        }}
      />
      <span className="lq-broker__limit-what">{what}</span>
    </label>
  );
}

/** Connecting to a broker, and the ceilings that connection will be held to.
 *
 *  The limits are on this screen rather than in a settings panel somewhere, and that is deliberate:
 *  they are the terms of the connection, and asking for them afterwards would mean the first order
 *  is placed under no terms at all.
 *
 *  Nothing typed here is kept by this library. The values go straight to the adapter's own
 *  `connect` and the form's state dies with the modal — see `BrokerCredentialField`. */
export function BrokerConnectModal({
  open,
  onClose,
  adapters,
  connecting,
  connectionError,
  connect,
  limits,
  onLimitsChange,
  onHelp,
}: BrokerConnectModalProps) {
  const [adapterId, setAdapterId] = useState<string>("");
  const [environment, setEnvironment] = useState<BrokerEnvironment>("demo");
  const [values, setValues] = useState<Record<string, string>>({});
  const [liveAcknowledged, setLiveAcknowledged] = useState(false);

  const adapter = useMemo(() => adapters.find((a) => a.id === adapterId) ?? null, [adapters, adapterId]);

  // Credentials are dropped whenever the broker changes, and whenever the modal closes: a field
  // named the same thing at two brokers is not the same secret, and a form that keeps one is a form
  // that will send it to the wrong place.
  useEffect(() => {
    setValues({});
    setLiveAcknowledged(false);
    // A broker with no practice account cannot default to one.
    if (adapter && !adapter.environments.includes("demo")) setEnvironment("live");
    else setEnvironment("demo");
  }, [adapter]);

  useEffect(() => {
    if (!open) {
      setValues({});
      setLiveAcknowledged(false);
    }
  }, [open]);

  if (!open) return null;

  const missing = (adapter?.credentialFields ?? []).filter((field) => field.required !== false && !(values[field.name] ?? "").trim());
  const needsAcknowledgement = environment === "live" && !liveAcknowledged;
  const canConnect = adapter !== null && missing.length === 0 && !needsAcknowledgement && !connecting;

  return (
    <Modal
      open
      onClose={onClose}
      title={uiText("Connexion au courtier", "Broker connection", "Conexión con el bróker")}
      size="wide"
      headerActions={
        <button type="button" className="lq-broker__header-help" onPointerDown={(e) => e.stopPropagation()} onClick={onHelp}>
          {uiText("Comment ça marche ?", "How does it work?", "¿Cómo funciona?")}
        </button>
      }
      footer={
        <div className="lq-chart__edit-drawing-footer">
          <button type="button" className="lq-chart__reset-button" onClick={onClose}>
            {uiText("Annuler", "Cancel", "Cancelar")}
          </button>
          <button
            type="button"
            className="lq-chart__confirm-button"
            disabled={!canConnect}
            onClick={() => adapter && connect(adapter.id, values, environment)}
          >
            {connecting ? uiText("Connexion…", "Connecting…", "Conectando…") : uiText("Se connecter", "Connect", "Conectar")}
          </button>
        </div>
      }
    >
      <div className="lq-broker">
        {adapters.length === 0 ? (
          // Not an error, and it must not look like one. A library that ships no broker is a
          // library that cannot place an order behind your back, which is the whole design.
          <div className="lq-broker__empty">
            <p>
              <strong>{uiText("Aucun courtier n'est disponible dans cette application.", "No broker is available in this application.", "No hay ningún bróker disponible en esta aplicación.")}</strong>
            </p>
            <p>
              {uiText(
                "Cette bibliothèque n'en fournit aucun et ne se connecte à rien elle-même : elle affiche les formulaires, assemble les ordres, applique vos plafonds et tient le journal. Les appels qui sortent du navigateur appartiennent à l'application qui l'utilise.",
                "This library ships none and connects to nothing on its own: it shows the forms, builds the orders, applies your limits and keeps the log. Calls that leave the browser belong to the application using it.",
                "Esta biblioteca no incluye ninguno y no se conecta a nada por sí misma: muestra los formularios, prepara las órdenes, aplica tus límites y lleva el registro. Las llamadas que salen del navegador pertenecen a la aplicación que la usa.",
              )}
            </p>
            <p className="lq-broker__note">
              {uiText("Pour en proposer un, fournissez un ", "To offer one, provide a ", "Para ofrecer uno, proporciona un ")}
              <code>BrokerAdapter</code>
              {uiText(
                " à l'espace de travail. Il décrit ce que son formulaire demande et porte les appels — connexion, instruments, ordres, positions.",
                " to the workspace. It describes what its form asks for and carries the calls — connection, instruments, orders, positions.",
                " al espacio de trabajo. Describe lo que pide su formulario y realiza las llamadas: conexión, instrumentos, órdenes, posiciones.",
              )}
            </p>
            <button type="button" className="lq-chart__reset-button" onClick={onHelp}>
              {uiText("Lire l'explication complète", "Read the full explanation", "Leer la explicación completa")}
            </button>
          </div>
        ) : (
          <>
            <section className="lq-broker__section">
              <h4 className="lq-broker__title">{uiText("Courtier", "Broker", "Bróker")}</h4>
              <select className="lq-broker__select" value={adapterId} onChange={(e) => setAdapterId(e.target.value)} aria-label={uiText("Courtier", "Broker", "Bróker")}>
                <option value="">{uiText("Choisir un courtier…", "Choose a broker…", "Elegir un bróker…")}</option>
                {adapters.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.label}
                  </option>
                ))}
              </select>
              {adapter?.notice && <p className="lq-broker__note">{adapter.notice}</p>}
            </section>

            {adapter && (
              <>
                <section className="lq-broker__section">
                  <h4 className="lq-broker__title">{uiText("Environnement", "Environment", "Entorno")}</h4>
                  <div className="lq-broker__environments">
                    {adapter.environments.map((value) => (
                      <label
                        key={value}
                        className={[
                          "lq-broker__environment",
                          environment === value && "lq-broker__environment--current",
                          value === "live" && "lq-broker__environment--live",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        <input
                          type="radio"
                          name="lq-broker-environment"
                          checked={environment === value}
                          onChange={() => setEnvironment(value)}
                        />
                        <span>{environmentLabel(value)}</span>
                      </label>
                    ))}
                  </div>
                  {environment === "live" && (
                    // The one screen where a wrong click costs money. Not a warning banner that can
                    // be read past: a checkbox that has to be ticked, worded as what it actually is.
                    <label className="lq-broker__acknowledge">
                      <input type="checkbox" checked={liveAcknowledged} onChange={(e) => setLiveAcknowledged(e.target.checked)} />
                      <span>
                        <AlertTriangleIcon size={13} />{" "}
                        {uiText(
                          "Je comprends que les ordres passés depuis cette connexion engagent de l'argent réel.",
                          "I understand that orders placed through this connection commit real money.",
                          "Entiendo que las órdenes enviadas desde esta conexión comprometen dinero real.",
                        )}
                      </span>
                    </label>
                  )}
                </section>

                <section className="lq-broker__section">
                  <h4 className="lq-broker__title">{uiText("Identifiants", "Credentials", "Credenciales")}</h4>
                  <p className="lq-broker__note">
                    {uiText(
                      "Ils sont transmis tels quels à l'adaptateur de votre application et ne sont conservés nulle part par cette bibliothèque — ni en mémoire au-delà de cette fenêtre, ni dans le navigateur.",
                      "They are passed as is to your application's adapter and are kept nowhere by this library — neither in memory beyond this window nor in the browser.",
                      "Se transmiten tal cual al adaptador de tu aplicación y esta biblioteca no los guarda en ningún sitio: ni en memoria más allá de esta ventana ni en el navegador.",
                    )}
                  </p>
                  <div className="lq-broker__fields">
                    {adapter.credentialFields.map((field) => (
                      <label key={field.name} className="lq-broker__field">
                        <span className="lq-broker__limit-label">
                          {field.label}
                          {field.hint && (
                            <abbr className="lq-broker__what" title={field.hint}>
                              ?
                            </abbr>
                          )}
                        </span>
                        <input
                          className="lq-broker__input"
                          type={field.type}
                          value={values[field.name] ?? ""}
                          placeholder={field.placeholder}
                          autoComplete="off"
                          onChange={(e) => setValues((current) => ({ ...current, [field.name]: e.target.value }))}
                        />
                        {field.hint && <span className="lq-broker__limit-what">{field.hint}</span>}
                      </label>
                    ))}
                  </div>
                </section>
              </>
            )}

            <section className="lq-broker__section">
              <h4 className="lq-broker__title">
                {uiText("Plafonds", "Limits", "Límites")}
                <abbr
                  className="lq-broker__what"
                  title={uiText(
                    "Les termes de cette connexion. Un ordre qui en dépasse un est refusé, et en mode automatique le dépassement désarme.",
                    "The terms of this connection. An order that exceeds one is rejected, and in automatic mode exceeding one disarms it.",
                    "Los términos de esta conexión. Una orden que supere uno se rechaza y, en modo automático, superarlo desarma.",
                  )}
                >
                  ?
                </abbr>
              </h4>
              <p className="lq-broker__note">
                {uiText(
                  "Ils s'appliquent à tout ce qui part d'ici, quel que soit le mode. Ils sont demandés maintenant parce que les demander plus tard voudrait dire passer le premier ordre sans aucun plafond.",
                  "They apply to everything sent from here, whatever the mode. They are asked for now because asking later would mean placing the first order with no limit at all.",
                  "Se aplican a todo lo que sale de aquí, sea cual sea el modo. Se piden ahora porque pedirlos más tarde significaría enviar la primera orden sin ningún límite.",
                )}
              </p>
              <div className="lq-broker__limits">
                <LimitField
                  label={uiText("Taille max. par ordre", "Max. size per order", "Tamaño máx. por orden")}
                  value={limits.maxOrderSize}
                  min={0}
                  step={0.1}
                  what={uiText("Un ordre plus gros que cela est refusé, d'où qu'il vienne.", "A larger order is rejected, wherever it comes from.", "Una orden mayor se rechaza, venga de donde venga.")}
                  onChange={(maxOrderSize) => onLimitsChange({ ...limits, maxOrderSize })}
                />
                <LimitField
                  label={uiText("Ordres par jour", "Orders per day", "Órdenes por día")}
                  value={limits.maxOrdersPerDay}
                  min={1}
                  what={uiText("Tentatives comprises : un ordre refusé par le courtier compte aussi.", "Attempts included: an order rejected by the broker counts too.", "Intentos incluidos: una orden rechazada por el bróker también cuenta.")}
                  onChange={(maxOrdersPerDay) => onLimitsChange({ ...limits, maxOrdersPerDay })}
                />
                <LimitField
                  label={uiText("Perte max. du jour", "Max. daily loss", "Pérdida máx. diaria")}
                  value={limits.maxDailyLoss}
                  min={0}
                  step={10}
                  what={uiText(
                    "Au-delà, plus aucun ordre ne part jusqu'au lendemain. Calculée sur le résultat que votre application rapporte.",
                    "Beyond it, no order goes out until the next day. Computed on the P&L your application reports.",
                    "Por encima, no sale ninguna orden hasta el día siguiente. Calculada sobre el resultado que informa tu aplicación.",
                  )}
                  onChange={(maxDailyLoss) => onLimitsChange({ ...limits, maxDailyLoss })}
                />
                <LimitField
                  label={uiText("Risque max. par ordre", "Max. risk per order", "Riesgo máx. por orden")}
                  value={limits.maxRiskPerOrder}
                  min={0}
                  step={10}
                  what={uiText("Taille × distance au stop. Un ordre dont le risque dépasse ce montant est refusé.", "Size × distance to the stop. An order whose risk exceeds this amount is rejected.", "Tamaño × distancia al stop. Una orden cuyo riesgo supere este importe se rechaza.")}
                  onChange={(maxRiskPerOrder) => onLimitsChange({ ...limits, maxRiskPerOrder })}
                />
              </div>
              <button type="button" className="lq-broker__reset-limits" onClick={() => onLimitsChange(DEFAULT_BROKER_LIMITS)}>
                {uiText("Revenir aux plafonds par défaut", "Reset to default limits", "Volver a los límites por defecto")}
              </button>
            </section>

            {connectionError && (
              <p className="lq-broker__error">
                <AlertTriangleIcon size={13} /> {connectionError}
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
