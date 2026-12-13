import { useEffect, useRef, useState, type ReactNode } from "react";
import { MicIcon, PlugIcon, RedoIcon, RobotIcon, UndoIcon, CodeIcon } from "../../icons";
import { Popover } from "../../forms/Popover";
import { speechRecognition } from "../../forms/Dictation";
import { uiText } from "../candlestick/uiText";
import { TypingDots } from "../../feedback/TypingDots";
import { formatCountdown, marketSessionStatus, sessionSegmentsUtc, utcHHMM, type MarketSession } from "./marketSessions";

/** Une connexion listée dans la fenêtre « Connexions » de la barre d'état. */
export interface WorkspaceConnection {
  id: string;
  label: string;
  icon?: ReactNode;
  /** connected : en service ; available : à brancher (avec `onClick`) ; soon : pas encore disponible. */
  status: "connected" | "available" | "soon";
  /** Une ligne d'explication sous le nom. */
  detail?: string;
  /** Texte de la pastille à la place de l'état (« Rejoindre »). */
  actionLabel?: string;
  onClick?: () => void;
}

/** Barre d'état en bas de l'espace de travail. Chaque partie n'apparaît que si elle est renseignée. */
export interface ChartWorkspaceStatusBar {
  /** Offre du compte (« Pro »), cliquable vers la page des offres. */
  plan?: { label: string; onClick?: () => void };
  /** Bouton « Agents » : brancher un agent (MCP) sur le graphique. */
  onAgents?: () => void;
  /** Fenêtre « Connexions » : ce qui est branché, ce qui peut l'être, ce qui arrive. */
  connections?: WorkspaceConnection[];
  /** Annuler / rétablir sur la fenêtre active. Défaut vrai. */
  history?: boolean;
  /** Micro : une phrase dictée part à l'assistant du graphique. Défaut vrai quand l'espace a un assistant. */
  voice?: boolean;
  /** Places boursières : la première est celle du symbole affiché, les autres sont listées au clic. */
  sessions?: MarketSession[];
  /** Latence mesurée par l'application (ms), null si inconnue. */
  latencyMs?: number | null;
  /** Horloge UTC. Défaut vrai. */
  clock?: boolean;
  /** Barre de trading au-dessus du pied de page (positions, ordres… du courtier relié), ouverte par un bouton du pied. */
  tradingPanel?: { tabs: WorkspaceTradingTab[]; defaultOpen?: boolean };
  /** Élément libre placé avant les places boursières (prochaines annonces importantes avec compte à rebours…). */
  events?: ReactNode;
  /** Élément libre placé à la fin du groupe de gauche, après les boutons (collaboration…). */
  start?: ReactNode;
}

/** Un onglet de la barre de trading. */
export interface WorkspaceTradingTab {
  id: string;
  label: string;
  /** Pastille de nombre à côté du libellé (ex. nombre de positions). */
  count?: number;
  content: ReactNode;
}

/** Barre de trading : onglets à gauche, fermeture à droite, contenu de l'onglet choisi dessous. */
export function WorkspaceTradingPanel({ tabs, onClose }: { tabs: WorkspaceTradingTab[]; onClose: () => void }) {
  const [active, setActive] = useState(tabs[0]?.id ?? "");
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  return (
    <div className="lq-ws-trading">
      <div className="lq-ws-trading__bar">
        <div className="lq-ws-trading__tabs" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={t.id === current?.id} className={["lq-ws-trading__tab", t.id === current?.id && "lq-ws-trading__tab--active"].filter(Boolean).join(" ")} onClick={() => setActive(t.id)}>
              {t.label}
              {t.count != null && t.count > 0 && <span className="lq-ws-trading__count">{t.count}</span>}
            </button>
          ))}
        </div>
        <button type="button" className="lq-ws-status__button" onClick={onClose} aria-label={uiText("Masquer la barre de trading", "Hide the trading bar", "Ocultar la barra de trading")} title={uiText("Masquer", "Hide", "Ocultar")}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <div className="lq-ws-trading__body" role="tabpanel">{current?.content}</div>
    </div>
  );
}

/** Icône du bouton qui affiche / masque la barre de trading : une fenêtre avec son bandeau du bas. */
function TradingPanelIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2.5" />
      <path d="M4 14.5h16" />
      <rect x="4" y="14.5" width="16" height="5.5" rx="1" fill="currentColor" stroke="none" opacity="0.55" />
    </svg>
  );
}

export interface WorkspaceStatusBarProps extends ChartWorkspaceStatusBar {
  onUndo?: () => void;
  onRedo?: () => void;
  /** Envoie une phrase dictée à l'assistant ; absent : pas de micro. */
  onVoicePrompt?: (text: string) => void;
  tradingOpen?: boolean;
  onToggleTrading?: () => void;
  /** Bouton d'aide, entre l'heure UTC et la latence. */
  onHelp?: () => void;
  /** Éditeur de scripts : bouton « <> » du groupe de gauche. */
  scripts?: { open: boolean; onToggle: () => void };
  /** Panneaux de l'application (discussion…) : un bouton chacun à la fin du groupe de gauche, qui ouvre le panneau de droite. */
  panels?: { id: string; label: string; icon: ReactNode; open: boolean; onToggle: () => void; live?: boolean; attention?: boolean; badge?: number; typing?: boolean }[];
}

function useNow(periodMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), periodMs);
    return () => clearInterval(t);
  }, [periodMs]);
  return now;
}

function SessionLine({ session, now }: { session: MarketSession; now: Date }) {
  const s = marketSessionStatus(session, now);
  const text = session.alwaysOpen
    ? uiText("Ouvert en continu", "Always open", "Abierto siempre")
    : s.msUntilChange === null
      ? uiText("Fermé", "Closed", "Cerrado")
      : s.open
        ? uiText(`Ferme dans ${formatCountdown(s.msUntilChange)}`, `Closes in ${formatCountdown(s.msUntilChange)}`, `Cierra en ${formatCountdown(s.msUntilChange)}`)
        : uiText(`Ouvre dans ${formatCountdown(s.msUntilChange)}`, `Opens in ${formatCountdown(s.msUntilChange)}`, `Abre en ${formatCountdown(s.msUntilChange)}`);
  return (
    <>
      <span className={["lq-ws-status__dot", s.open && "lq-ws-status__dot--open"].filter(Boolean).join(" ")} aria-hidden="true" />
      <span className="lq-ws-status__session-name">{session.name}</span>
      <span className="lq-ws-status__muted">{text}</span>
    </>
  );
}

function VoiceButton({ onPrompt }: { onPrompt: (text: string) => void }) {
  const [listening, setListening] = useState(false);
  const recRef = useRef<{ stop(): void; abort(): void } | null>(null);
  const Ctor = speechRecognition();
  useEffect(() => () => recRef.current?.abort(), []);
  if (!Ctor) return null;
  const toggle = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new Ctor();
    rec.lang = typeof document !== "undefined" && document.documentElement.lang ? document.documentElement.lang : "fr-FR";
    rec.continuous = false;
    rec.interimResults = false;
    let said = "";
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i]!.isFinal) said += e.results[i]![0].transcript;
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (said.trim()) onPrompt(said.trim());
    };
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };
  const label = listening ? uiText("J'écoute… (cliquer pour arrêter)", "Listening… (click to stop)", "Escuchando… (clic para parar)") : uiText("Commande vocale à l'assistant", "Voice command to the assistant", "Orden de voz al asistente");
  return (
    <button type="button" className={["lq-ws-status__button", listening && "lq-ws-status__button--live"].filter(Boolean).join(" ")} onClick={toggle} aria-label={label} title={label} aria-pressed={listening}>
      <MicIcon size={14} />
      {listening && <span>{uiText("J'écoute…", "Listening…", "Escuchando…")}</span>}
    </button>
  );
}

export function WorkspaceStatusBar({ plan, onAgents, connections, history = true, sessions, latencyMs, clock = true, events, start, onUndo, onRedo, onVoicePrompt, tradingPanel, tradingOpen, onToggleTrading, onHelp, scripts, panels }: WorkspaceStatusBarProps) {
  const now = useNow(1000);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const sessionsRef = useRef<HTMLButtonElement>(null);
  const connectionsRef = useRef<HTMLButtonElement>(null);
  const main = sessions?.[0];
  const utc = `${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}:${String(now.getUTCSeconds()).padStart(2, "0")} UTC`;
  const statusLabel = (c: WorkspaceConnection) =>
    c.status === "connected" ? uiText("Connecté", "Connected", "Conectado") : c.status === "soon" ? uiText("Bientôt", "Soon", "Pronto") : uiText("Connecter", "Connect", "Conectar");

  return (
    <div className="lq-ws-status" role="toolbar" aria-label={uiText("Barre d'état", "Status bar", "Barra de estado")}>
      <div className="lq-ws-status__group">
        {plan && (
          <button type="button" className="lq-ws-status__plan" onClick={plan.onClick} disabled={!plan.onClick}>
            {plan.label}
          </button>
        )}
        {onAgents && (
          <button type="button" className="lq-ws-status__button" onClick={onAgents} title={uiText("Connecter un agent", "Connect an agent", "Conectar un agente")}>
            <RobotIcon size={14} />
            <span>{uiText("Agents", "Agents", "Agentes")}</span>
          </button>
        )}
        {connections && connections.length > 0 && (
          <>
            <button ref={connectionsRef} type="button" className="lq-ws-status__button" onClick={() => setConnectionsOpen((o) => !o)} aria-expanded={connectionsOpen} title={uiText("Connexions", "Connections", "Conexiones")}>
              <PlugIcon size={14} />
              <span>{uiText("Connexions", "Connections", "Conexiones")}</span>
            </button>
            <Popover open={connectionsOpen} onClose={() => setConnectionsOpen(false)} anchorRef={connectionsRef} placement="top">
              <div className="lq-ws-status__menu">
                <div className="lq-ws-status__menu-title">{uiText("Connexions", "Connections", "Conexiones")}</div>
                {connections.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="lq-ws-status__menu-item"
                    disabled={c.status === "soon" || !c.onClick}
                    onClick={() => {
                      setConnectionsOpen(false);
                      c.onClick?.();
                    }}
                  >
                    {c.icon && <span className="lq-ws-status__menu-icon">{c.icon}</span>}
                    <span className="lq-ws-status__menu-text">
                      <span>{c.label}</span>
                      {c.detail && <span className="lq-ws-status__muted">{c.detail}</span>}
                    </span>
                    <span className={`lq-ws-status__pill lq-ws-status__pill--${c.status}`}>{c.actionLabel ?? statusLabel(c)}</span>
                  </button>
                ))}
              </div>
            </Popover>
          </>
        )}
        {history && onUndo && (
          <button type="button" className="lq-ws-status__button" onClick={onUndo} aria-label={uiText("Annuler", "Undo", "Deshacer")} title={uiText("Annuler (Ctrl+Z)", "Undo (Ctrl+Z)", "Deshacer (Ctrl+Z)")}>
            <UndoIcon size={14} />
          </button>
        )}
        {history && onRedo && (
          <button type="button" className="lq-ws-status__button" onClick={onRedo} aria-label={uiText("Rétablir", "Redo", "Rehacer")} title={uiText("Rétablir (Ctrl+Y)", "Redo (Ctrl+Y)", "Rehacer (Ctrl+Y)")}>
            <RedoIcon size={14} />
          </button>
        )}
        {onVoicePrompt && <VoiceButton onPrompt={onVoicePrompt} />}
        {tradingPanel && onToggleTrading && (
          <button
            type="button"
            className={["lq-ws-status__button", tradingOpen && "lq-ws-status__button--on"].filter(Boolean).join(" ")}
            onClick={onToggleTrading}
            aria-pressed={!!tradingOpen}
            aria-label={uiText("Barre de trading (positions)", "Trading bar (positions)", "Barra de trading (posiciones)")}
            title={tradingOpen ? uiText("Masquer les positions", "Hide positions", "Ocultar posiciones") : uiText("Afficher les positions", "Show positions", "Mostrar posiciones")}
          >
            <TradingPanelIcon />
          </button>
        )}
        {scripts && (
          <button
            type="button"
            className={["lq-ws-status__button", scripts.open && "lq-ws-status__button--on"].filter(Boolean).join(" ")}
            onClick={scripts.onToggle}
            aria-pressed={scripts.open}
            aria-label={uiText("Éditeur de scripts", "Script editor", "Editor de scripts")}
            title={uiText("Éditeur de scripts", "Script editor", "Editor de scripts")}
          >
            <CodeIcon size={14} />
          </button>
        )}
        {start}
        {panels?.map((p) => (
          <button
            key={p.id}
            type="button"
            className={["lq-ws-status__button", "lq-ws-status__panel-button", p.open && "lq-ws-status__button--on", p.attention && !p.open && "lq-chart-workspace__app-panel-button--attention"].filter(Boolean).join(" ")}
            onClick={p.onToggle}
            aria-pressed={p.open}
            aria-label={[p.badge ? `${p.label} (${p.badge})` : p.label, p.typing && !p.open ? uiText("quelqu'un écrit", "someone is typing", "alguien está escribiendo") : null].filter(Boolean).join(", ")}
            title={p.label}
          >
            {p.icon}
            {/* Quelqu'un écrit (panneau fermé) : trois points qui ondulent, à la place de la pastille « en ligne ». */}
            {p.typing && !p.open ? (
              <TypingDots variant="badge" size={3} />
            ) : (
              <>
                {p.badge ? <span className="lq-chart-workspace__rail-badge" aria-hidden="true">{p.badge > 99 ? "99+" : p.badge}</span> : null}
                {p.live ? <span className="lq-chart-workspace__rail-live" aria-hidden="true" /> : null}
              </>
            )}
          </button>
        ))}
      </div>
      <div className="lq-ws-status__group lq-ws-status__group--end">
        {events}
        {main && (
          <>
            <button ref={sessionsRef} type="button" className="lq-ws-status__button" onClick={() => setSessionsOpen((o) => !o)} aria-expanded={sessionsOpen} title={uiText("Horaires des places boursières", "Market hours", "Horarios de los mercados")}>
              <SessionLine session={main} now={now} />
            </button>
            <Popover open={sessionsOpen} onClose={() => setSessionsOpen(false)} anchorRef={sessionsRef} placement="top">
              <div className="lq-ws-status__menu lq-ws-status__sessions">
                <div className="lq-ws-status__timeline-head">
                  <span />
                  <span className="lq-ws-status__timeline-scale">
                    {[0, 6, 12, 18].map((h) => (
                      <span key={h} style={{ left: `${(h / 24) * 100}%` }}>
                        {String(h).padStart(2, "0")}:00
                      </span>
                    ))}
                  </span>
                  <span className="lq-ws-status__muted">UTC</span>
                </div>
                {sessions!.map((s) => {
                  const st = marketSessionStatus(s, now);
                  const segs = sessionSegmentsUtc(s, now);
                  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
                  return (
                    <div key={s.id} className="lq-ws-status__timeline-row" title={st.msUntilChange !== null ? (st.open ? uiText(`Ferme dans ${formatCountdown(st.msUntilChange)}`, `Closes in ${formatCountdown(st.msUntilChange)}`, `Cierra en ${formatCountdown(st.msUntilChange)}`) : uiText(`Ouvre dans ${formatCountdown(st.msUntilChange)}`, `Opens in ${formatCountdown(st.msUntilChange)}`, `Abre en ${formatCountdown(st.msUntilChange)}`)) : undefined}>
                      <span className="lq-ws-status__timeline-name">
                        <span className={["lq-ws-status__dot", st.open && "lq-ws-status__dot--open"].filter(Boolean).join(" ")} aria-hidden="true" />
                        {s.name}
                      </span>
                      <span className="lq-ws-status__timeline-track" aria-hidden="true">
                        {segs.map(([a, b], i) => (
                          <span key={i} className={["lq-ws-status__timeline-seg", st.open && "lq-ws-status__timeline-seg--open"].filter(Boolean).join(" ")} style={{ left: `${(a / 1440) * 100}%`, width: `${((b - a) / 1440) * 100}%` }} />
                        ))}
                        <span className="lq-ws-status__timeline-now" style={{ left: `${(nowMin / 1440) * 100}%` }} />
                      </span>
                      <span className="lq-ws-status__muted lq-ws-status__hours">
                        {s.alwaysOpen ? "24 h / 24" : segs.length === 2 ? `${utcHHMM(segs[0]![0])} – ${utcHHMM(segs[1]![1])}` : `${utcHHMM(segs[0]![0])} – ${utcHHMM(segs[0]![1])}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Popover>
          </>
        )}
        {clock && <span className="lq-ws-status__clock">{utc}</span>}
        {/* Latence tout à droite, séparée de l'heure par un trait. */}
        {onHelp && (
          <>
            <span className="lq-ws-status__sep" aria-hidden="true" />
            <button type="button" className="lq-ws-status__button" onClick={onHelp} aria-label={uiText("Aide", "Help", "Ayuda")} title={uiText("Aide", "Help", "Ayuda")}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></svg>
            </button>
          </>
        )}
        {(clock || onHelp) && latencyMs != null && <span className="lq-ws-status__sep" aria-hidden="true" />}
        {latencyMs != null && (
          <span className="lq-ws-status__muted" title={uiText("Latence", "Latency", "Latencia")}>
            {Math.round(latencyMs)} ms
          </span>
        )}
      </div>
    </div>
  );
}
