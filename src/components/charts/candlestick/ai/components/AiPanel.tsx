import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpIcon, CheckIcon, PlayIcon, ChevronDownIcon, CloseIcon, DetachWindowIcon, MaximizeIcon, PlusIcon, SparkleIcon, TrashIcon } from "../../../../icons";
import { toolStep, type AiTranscriptEntry } from "../useAiAssistant";
import type { AiChartContext } from "../interfaces/AiChartContext.interface";
import type { AiSend } from "../interfaces/AiMessage.interface";
import type { AiAssistant } from "../useAiAssistant";
import { filterSlashCommands, slashCommandsFor, slashQueryAt, type SlashCommand } from "../slashCommands";
import { filterMentions, mentionQueryAt, mentionSegments, type Mentionable } from "../mentions";
import { DictationButton } from "../../../../forms/Dictation";
import "./AiPanel.css";
import { AiMarkdown } from "./AiMarkdown";
import type { ScriptReport } from "../../scripting/interfaces/ScriptReport.interface";
import { ReportPrintWindow } from "../../scripting/components/ReportPrintWindow";
import { ReportView } from "../../scripting/components/ReportView";
import { Modal } from "../../../../primitives/Modal";
import { DropdownPanel } from "../../../../primitives/DropdownPanel";
import { uiText } from "../../uiText";

export interface AiPanelProps {
  open: boolean;
  onClose: () => void;
  chart: AiChartContext;
  /** Null when the caller configured no transport — the panel then explains that rather than
   *  offering a box that could never answer. Only read to decide *that*: running the conversation
   *  is the host's job now (see `assistant`). */
  send: AiSend | null;
  /** Extra symbols to offer in the `/` menu, beyond the chart's own — a watchlist, typically. */
  symbols: string[];
  /** The conversation, owned above this panel. It has to be: this same panel is unmounted and
   *  remounted as it moves between the dock, a floating window and a torn-off browser window, and
   *  a transcript held here would be thrown away on each move — exigence : « l'historique des
   *  conversations doit être affiché dans la discussion ». */
  assistant: AiAssistant;
  /** The composer's text, owned above for the same reason as `assistant`: a half-typed question
   *  should survive being popped out, not be the price of popping out. */
  draft: string;
  onDraftChange: (draft: string) => void;
  /** Opens the assistant in a floating window that can be dragged around the screen. Absent means
   *  the host does not offer it and no button appears — the same convention the strategy tester's
   *  own header follows. */
  onRequestWindow?: () => void;
  /** Tears it off into a real second browser window. */
  onRequestDetach?: () => void;
  /** "bare" drops the header's own window controls — for the floating window and the detached one,
   *  each of which supplies its own way out and its own frame. The docked pane is "full". */
  chrome?: "full" | "bare";
  /** Rendu dans la fenêtre « Rechercher un symbole » : sans zone de saisie (le champ de recherche en tient lieu) ni
   *  titre ; nouvelle conversation et liste des conversations gardées. */
  embedded?: boolean;
}

/** Texte d'invite de la zone de saisie, dans la langue de l'interface. */
const placeholder = () =>
  uiText("Posez une question, ou tapez / pour une commande", "Ask a question, or type / for a command", "Haz una pregunta o escribe / para un comando");

/** The assistant, docked to the right of the chart.
 *
 *  A panel rather than a modal: everything it is asked about is on the chart behind it, and a
 *  dialog that covers the very thing being discussed would have to be dismissed to check its own
 *  answers. */
export function AiPanel({
  open,
  onClose,
  chart,
  send,
  symbols,
  assistant,
  draft,
  onDraftChange,
  onRequestWindow,
  onRequestDetach,
  chrome = "full",
  embedded = false,
}: AiPanelProps) {
  const { transcript, busy, ask, stop, reset, conversations, activeConversationId, newConversation, selectConversation, deleteConversation } = assistant;
  /** Liste des conversations (menu déroulant du kit sous le titre) et conversation dont la suppression attend confirmation. */
  const [conversationsOpen, setConversationsOpen] = useState(false);
  const conversationsAnchorRef = useRef<HTMLButtonElement | null>(null);
  const [conversationToDelete, setConversationToDelete] = useState<{ id: string; title: string } | null>(null);
  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? null;
  const setDraft = onDraftChange;
  const [menuIndex, setMenuIndex] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  /** Whether new text should pull the view down with it. True until the reader scrolls away from
   *  the bottom, true again as soon as they come back — and forced back on when they send a
   *  question, since their own message arriving off-screen would read as nothing having happened.
   *  A ref, not state: it changes on every scroll event and nothing renders from it. */
  const stickToBottomRef = useRef(true);
  const [caret, setCaret] = useState(0);
  /** The `/` the menu is currently dismissed for. Escape closes the menu without touching the text
   *  — the slash the user typed is theirs to keep — so "closed" cannot be expressed by moving the
   *  caret, which the very next keystroke would undo. Cleared as soon as the query changes, so
   *  typing on carries the menu back. */
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const [mentionDismissed, setMentionDismissed] = useState<string | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);

  const commands = useMemo(() => slashCommandsFor(chart, symbols), [chart, symbols]);
  /** What an `@` can name: the strategies the chart holds, and every symbol it knows about — its
   *  own plus whatever the host passes in, a watchlist typically. Nothing else: a mention that
   *  resolves has to resolve against something real, or the green pill is a lie. */
  const mentionables = useMemo<Mentionable[]>(() => {
    const scripts = chart.scripts.map((script) => ({ kind: "strategy" as const, label: script.name, hint: uiText("Stratégie", "Strategy", "Estrategia") }));
    const tickers = [...new Set([chart.symbol, ...symbols].filter((s): s is string => typeof s === "string" && s !== ""))];
    return [...scripts, ...tickers.map((ticker) => ({ kind: "symbol" as const, label: ticker, hint: uiText("Symbole", "Symbol", "Símbolo") }))];
  }, [chart.scripts, chart.symbol, symbols]);
  /** Every script whose last run produced a document. Read from the run outputs rather than kept
   *  here, so a report regenerated by a second run replaces the first instead of stacking. */
  const reports = useMemo(
    () =>
      chart.scripts
        .map((script) => ({ script, report: chart.runOutputs[script.id]?.result?.report ?? null }))
        .filter((entry): entry is { script: (typeof chart.scripts)[number]; report: ScriptReport } => entry.report !== null),
    // `chart` itself is a fresh object every render (see useAiChartContext) — depending on it
    // would rebuild this list on every commit, which is exactly what the two fields it actually
    // reads are here to avoid.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chart.scripts, chart.runOutputs],
  );
  const [openReport, setOpenReport] = useState<ScriptReport | null>(null);
  const [printTarget, setPrintTarget] = useState<{ report: ScriptReport; target: Window } | null>(null);

  /** Opened inside the click — a `window.open` from anywhere else is blocked as a popup. */
  function printReport(report: ScriptReport) {
    const target = window.open("", "", "width=900,height=1000");
    if (target === null) return;
    setPrintTarget({ report, target });
  }
  const slash = slashQueryAt(draft, caret);
  const matches = slash === null ? [] : filterSlashCommands(commands, slash.query).slice(0, 8);
  const menuOpen = slash !== null && matches.length > 0 && dismissed !== slash.query;

  // `@` mentions. The two menus never share the screen: a `/` only starts a line and an `@` never
  // does, so the caret can only be inside one of them.
  const mention = mentionQueryAt(draft, caret);
  const mentionMatches = mention === null ? [] : filterMentions(mentionables, mention.query).slice(0, 8);
  const mentionOpen = mention !== null && mentionMatches.length > 0 && mentionDismissed !== mention.query;
  // The composer's own painted copy of the draft — see `.lq-ai__highlight` for how it sits behind
  // the box, and `mentionSegments` for what it splits into.
  const segments = useMemo(() => mentionSegments(draft, mentionables), [draft, mentionables]);

  // Follows the conversation as it grows — but only while the reader is already at the bottom.
  //
  // Unconditionally, it made the transcript impossible to read back: an answer arrives in dozens of
  // chunks, each one a `transcript` change, so scrolling up was undone within milliseconds and the
  // panel looked like it had no scrolling at all. Following what is being written is only useful to
  // someone watching it being written; the moment they go looking at what was said earlier, the
  // right thing to do is nothing.
  //
  // `scrollTop` rather than scrollIntoView: the panel is its own scroller, and scrolling an element
  // into view would drag the whole page on a narrow layout.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [transcript]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    setMenuIndex(0);
    setDismissed((current) => (current === slash?.query ? current : null));
  }, [slash?.query]);

  useEffect(() => {
    setMentionIndex(0);
    setMentionDismissed((current) => (current === mention?.query ? current : null));
  }, [mention?.query]);

  // The highlight layer is a second copy of the text sitting behind a transparent box; if it does
  // not scroll with the box, the colours slide off the words the moment the draft is taller than
  // three rows.
  useEffect(() => {
    const el = highlightRef.current;
    const input = inputRef.current;
    if (el && input) el.scrollTop = input.scrollTop;
  }, [draft]);

  if (!open) return null;

  function applyCommand(command: SlashCommand) {
    if (slash === null) return;
    const caretMark = command.template.indexOf("…");
    const next = draft.slice(0, slash.from) + command.template + draft.slice(caret);
    setDraft(next);
    const position = slash.from + (caretMark === -1 ? command.template.length : caretMark);
    // After the state has landed, so the box has the new text to place a caret in.
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(position, position + (caretMark === -1 ? 0 : 1));
      setCaret(position);
    });
  }

  /** Completes the `@…` being typed into the full name, and leaves the caret after it with a
   *  trailing space — the sentence carries on where it left off. */
  function applyMention(item: Mentionable) {
    if (mention === null) return;
    const inserted = `@${item.label} `;
    const next = draft.slice(0, mention.from) + inserted + draft.slice(caret);
    setDraft(next);
    const position = mention.from + inserted.length;
    // After the state has landed, so the box has the new text to place a caret in.
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(position, position);
      setCaret(position);
    });
  }

  function submit() {
    stickToBottomRef.current = true;
    if (busy || draft.trim() === "") return;
    void ask(draft);
    setDraft("");
    setCaret(0);
  }

  return (
    <aside
      className={["lq-ai", chrome === "bare" && "lq-ai--bare", embedded && "lq-ai--embedded"].filter(Boolean).join(" ")}
      aria-label="Assistant"
    >
      <header className="lq-ai__header">
        <span className="lq-ai__title">
          <SparkleIcon size={13} /> Assistant
        </span>
        {/* Nouvelle conversation, à droite du titre : l'actuelle reste dans la liste. */}
        <button
          type="button"
          className="lq-ai__header-button lq-ai__new-conversation"
          onClick={newConversation}
          disabled={transcript.length === 0}
          aria-label={uiText("Nouvelle conversation", "New conversation", "Nueva conversación")}
          title={uiText("Nouvelle conversation", "New conversation", "Nueva conversación")}
        >
          <PlusIcon size={13} />
        </button>
        {/* Les conversations enregistrées, nommées par leur première question. */}
        {conversations.length > 0 && (
          <button
            ref={conversationsAnchorRef}
            type="button"
            className={["lq-ai__conversation-trigger", conversationsOpen && "lq-ai__conversation-trigger--open"].filter(Boolean).join(" ")}
            onClick={() => setConversationsOpen((o) => !o)}
            aria-haspopup="listbox"
            aria-expanded={conversationsOpen}
            aria-label="Conversation"
            title={uiText("Changer de conversation", "Switch conversation", "Cambiar de conversación")}
          >
            <span className="lq-ai__conversation-trigger-label">{activeConversation?.title ?? uiText("Nouvelle conversation", "New conversation", "Nueva conversación")}</span>
            <ChevronDownIcon size={12} />
          </button>
        )}
        {/* Menu déroulant du kit (comme les modèles enregistrés de l'en-tête du graphique) : une ligne par conversation,
            sa corbeille à droite. Les lignes survolées ou choisies restent en retrait des bords de la liste. */}
        <DropdownPanel
          open={conversationsOpen && conversations.length > 0}
          onClose={() => setConversationsOpen(false)}
          anchorRef={conversationsAnchorRef}
          placement="bottom"
          width={300}
          className="lq-ai__conversations"
          header={
            <div className="lq-dropdown-panel__header-row">
              <span>{uiText("Conversations", "Conversations", "Conversaciones")}</span>
              <span className="lq-dropdown-panel__header-count">{conversations.length}</span>
            </div>
          }
        >
          <div role="listbox" aria-label={uiText("Conversations", "Conversations", "Conversaciones")} className="lq-ai__conversation-list">
            {activeConversationId === null && (
              <div className="lq-ai__conversation-row lq-ai__conversation-row--active" role="option" aria-selected>
                <span className="lq-ai__conversation-name">
                  <CheckIcon size={12} />
                  {uiText("Nouvelle conversation", "New conversation", "Nueva conversación")}
                </span>
              </div>
            )}
            {conversations.map((c) => {
              const active = c.id === activeConversationId;
              return (
                <div key={c.id} className={["lq-ai__conversation-row", active && "lq-ai__conversation-row--active"].filter(Boolean).join(" ")} role="option" aria-selected={active}>
                  <button
                    type="button"
                    className="lq-ai__conversation-name"
                    onClick={() => {
                      selectConversation(c.id);
                      setConversationsOpen(false);
                    }}
                    title={c.title}
                  >
                    {active && <CheckIcon size={12} />}
                    <span className="lq-ai__conversation-title">{c.title}</span>
                  </button>
                  <button
                    type="button"
                    className="lq-ai__conversation-delete"
                    onClick={() => {
                      setConversationsOpen(false);
                      setConversationToDelete({ id: c.id, title: c.title });
                    }}
                    aria-label={uiText(`Supprimer la conversation « ${c.title} »`, `Delete the conversation "${c.title}"`, `Eliminar la conversación «${c.title}»`)}
                    title={uiText("Supprimer cette conversation", "Delete this conversation", "Eliminar esta conversación")}
                  >
                    <TrashIcon size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </DropdownPanel>
        <span className="lq-ai__header-actions">
          {transcript.length > 0 && (
            <button type="button" className="lq-ai__header-button" onClick={reset} title={uiText("Effacer cette conversation (retirée de la liste)", "Clear this conversation (removed from the list)", "Borrar esta conversación (se quita de la lista)")}>
              {uiText("Effacer", "Clear", "Borrar")}
            </button>
          )}
          {chrome === "full" && onRequestWindow && (
            <button
              type="button"
              className="lq-ai__header-button"
              onClick={onRequestWindow}
              aria-label={uiText("Ouvrir l'assistant dans une fenêtre déplaçable", "Open the assistant in a movable window", "Abrir el asistente en una ventana movible")}
              title={uiText("Ouvrir dans une fenêtre déplaçable", "Open in a movable window", "Abrir en una ventana movible")}
            >
              <MaximizeIcon size={13} />
            </button>
          )}
          {chrome === "full" && onRequestDetach && (
            <button
              type="button"
              className="lq-ai__header-button"
              onClick={onRequestDetach}
              aria-label={uiText("Détacher l'assistant dans une nouvelle fenêtre", "Detach the assistant into a new window", "Separar el asistente en una nueva ventana")}
              title={uiText("Détacher dans une nouvelle fenêtre", "Detach into a new window", "Separar en una nueva ventana")}
            >
              <DetachWindowIcon size={13} />
            </button>
          )}
          {chrome === "full" && (
          <button type="button" className="lq-ai__header-button" onClick={onClose} aria-label={uiText("Fermer l'assistant", "Close the assistant", "Cerrar el asistente")} title={uiText("Fermer", "Close", "Cerrar")}>
            <CloseIcon size={12} />
          </button>
          )}
        </span>
      </header>

      <div
        className="lq-ai__scroll"
        ref={scrollRef}
        onScroll={(e) => {
          // A few pixels of tolerance: sub-pixel heights and momentum scrolling rarely land exactly
          // on the bottom, and a reader who is plainly at the end should not stop being followed
          // because of a rounding error.
          const el = e.currentTarget;
          stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
        }}
      >
        {send === null && (
          <p className="lq-ai__notice">
            {uiText("Aucun moteur d'IA n'est configuré. L'application doit fournir la prop ", "No AI engine is configured. The application must provide the chart's ", "No hay ningún motor de IA configurado. La aplicación debe proporcionar la prop ")}
            <code>ai</code>
            {uiText(" du graphique — soit une clé d'API, soit sa propre fonction d'envoi.", " prop — either an API key or its own send function.", " del gráfico: una clave de API o su propia función de envío.")}
          </p>
        )}
        {transcript.length === 0 && send !== null && (
          <div className="lq-ai__intro">
            <p>{uiText("Je vois ce que montre le graphique et je peux agir dessus : indicateurs, dessins, scripts, analyses.", "I can see what the chart shows and act on it: indicators, drawings, scripts, analyses.", "Veo lo que muestra el gráfico y puedo actuar sobre él: indicadores, dibujos, scripts, análisis.")}</p>
            <ul>
              <li>{uiText("« Affiche le volume, une SMA 20 et une EMA 50 »", "“Show the volume, an SMA 20 and an EMA 50”", "«Muestra el volumen, una SMA 20 y una EMA 50»")}</li>
              <li>{uiText("« Dessine les canaux entre le 10/10/2025 et le 05/02/2026 »", "“Draw the channels between 10/10/2025 and 02/05/2026”", "«Dibuja los canales entre el 10/10/2025 y el 05/02/2026»")}</li>
              <li>{uiText("« Sur la stratégie …, comment améliorer le Sharpe sans surajuster ? »", "“On the … strategy, how can I improve the Sharpe without overfitting?”", "«En la estrategia …, ¿cómo mejorar el Sharpe sin sobreajustar?»")}</li>
              <li>{uiText("« Écris une stratégie qui passe LONG quand … »", "“Write a strategy that goes LONG when …”", "«Escribe una estrategia que entre en LARGO cuando …»")}</li>
            </ul>
            <p className="lq-ai__intro-hint">{uiText("Tapez / pour viser un script, un symbole ou une commande.", "Type / to target a script, a symbol or a command.", "Escribe / para apuntar a un script, un símbolo o un comando.")}</p>
          </div>
        )}
        {/* Une question : une bulle violette à droite. Une réponse : sans fond, l'étoile de l'assistant à gauche, et
            chacune de ses actions en étape cochée (l'étape en cours tourne, avec ses secondes). */}
        {groupTurns(transcript).map((turn, t, turns) =>
          turn.kind === "user" ? (
            <div key={turn.entry.id} className="lq-ai__message lq-ai__message--user">
              {turn.entry.text}
            </div>
          ) : (
            <AiTurn
              key={turn.entries[0]?.id ?? `turn-${t}`}
              entries={turn.entries}
              running={busy && t === turns.length - 1 ? assistant.progress : null}
              // « Continuer » : seulement sur la dernière bulle, et jamais pendant une réponse.
              onResume={!busy && send !== null && t === turns.length - 1 ? () => void assistant.resume() : undefined}
            />
          ),
        )}
        {/* Demande partie, rien encore de l'assistant : l'étape en cours et son chrono s'affichent tout de suite sous la
            question (avant, rien ne bougeait jusqu'au premier mot de la réponse, et le site semblait planté). */}
        {busy && transcript[transcript.length - 1]?.role === "user" && <AiTurn key="pending" entries={[]} running={assistant.progress} />}
        {/* Any report a script has produced, offered here rather than only in the editor: the
            assistant is where one gets asked for, so it is where the answer should be reachable —
            and opening the print window has to happen inside a real click, which a tool call is
            not. */}
        {reports.map(({ script, report }) => (
          <div key={script.id} className="lq-ai__report">
            <span className="lq-ai__report-title">{report.title}</span>
            <span className="lq-ai__report-meta">
              {report.symbol ? `${report.symbol} · ` : ""}
              {report.blocks.length} {uiText("sections", "sections", "secciones")} · {script.name}
            </span>
            <span className="lq-ai__report-actions">
              <button type="button" onClick={() => setOpenReport(report)}>
                {uiText("Lire", "Read", "Leer")}
              </button>
              <button type="button" onClick={() => printReport(report)}>
                {uiText("Exporter en PDF", "Export to PDF", "Exportar a PDF")}
              </button>
            </span>
          </div>
        ))}
      </div>

      {conversationToDelete !== null && (
        <Modal
          open
          onClose={() => setConversationToDelete(null)}
          title={uiText("Supprimer cette conversation ?", "Delete this conversation?", "¿Eliminar esta conversación?")}
          footer={
            <div className="lq-chart__edit-drawing-footer">
              <button type="button" className="lq-chart__reset-button" onClick={() => setConversationToDelete(null)}>
                {uiText("Annuler", "Cancel", "Cancelar")}
              </button>
              <button
                type="button"
                className="lq-chart__confirm-button"
                onClick={() => {
                  deleteConversation(conversationToDelete.id);
                  setConversationToDelete(null);
                }}
              >
                {uiText("Supprimer", "Delete", "Eliminar")}
              </button>
            </div>
          }
        >
          <p className="lq-ai__confirm-text">
            {uiText(
              `«\u00a0${conversationToDelete.title}\u00a0» sera retirée de vos conversations, questions et réponses comprises. Cette action est irréversible.`,
              `“${conversationToDelete.title}” will be removed from your conversations, questions and answers included. This cannot be undone.`,
              `«${conversationToDelete.title}» se quitará de tus conversaciones, con sus preguntas y respuestas. Esta acción es irreversible.`,
            )}
          </p>
        </Modal>
      )}
      {openReport !== null && (
        <Modal open onClose={() => setOpenReport(null)} title={openReport.title} size="wide" footer={null}>
          <ReportView report={openReport} />
        </Modal>
      )}
      {printTarget !== null && (
        <ReportPrintWindow
          report={printTarget.report}
          target={printTarget.target}
          onDone={() => setPrintTarget(null)}
          themeSource={typeof document === "undefined" ? null : (document.querySelector(".lq-root") as HTMLElement | null)}
        />
      )}

      {!embedded && (
      <div className="lq-ai__composer">
        {menuOpen && (
          <ul className="lq-ai__menu" role="listbox" aria-label={uiText("Commandes", "Commands", "Comandos")}>
            {matches.map((command, i) => (
              <li key={command.key}>
                <button
                  type="button"
                  role="option"
                  aria-selected={i === menuIndex}
                  className={["lq-ai__menu-item", i === menuIndex && "lq-ai__menu-item--active"].filter(Boolean).join(" ")}
                  // Mousedown, not click: a click would first blur the textarea, and the caret this
                  // insertion is anchored to would be gone by the time the handler ran.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applyCommand(command);
                  }}
                >
                  <span className="lq-ai__menu-label">{command.label}</span>
                  <span className="lq-ai__menu-hint">{command.hint}</span>
                  <span className="lq-ai__menu-group">{command.group}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {mentionOpen && (
          <ul className="lq-ai__menu lq-ai__menu--mentions" role="listbox" aria-label={uiText("Mentions", "Mentions", "Menciones")}>
            {mentionMatches.map((item, i) => (
              <li key={`${item.kind}-${item.label}`}>
                <button
                  type="button"
                  role="option"
                  aria-selected={i === mentionIndex}
                  className={["lq-ai__menu-item", i === mentionIndex && "lq-ai__menu-item--active"].filter(Boolean).join(" ")}
                  // Mousedown, not click: a click blurs the textarea first, and the caret this
                  // insertion is anchored to would be gone by the time the handler ran.
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applyMention(item);
                  }}
                >
                  <span className="lq-ai__menu-label">@{item.label}</span>
                  <span className="lq-ai__menu-group">{item.hint}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {/* The composer is two layers: this painted copy of the text, and the real box on top of
            it with transparent text. A textarea cannot colour part of its own content, and the
            alternative — a contenteditable — would mean re-implementing the caret, selection, undo
            and IME behaviour that comes free here. Both layers must share every metric that
            affects wrapping, which is what `.lq-ai__highlight` and `.lq-ai__input` do in CSS. */}
        <div className="lq-ai__composer-stack">
          <div className="lq-ai__highlight" ref={highlightRef} aria-hidden="true">
            {segments.map((segment, i) =>
              segment.resolved === null ? (
                <span key={i}>{segment.text}</span>
              ) : (
                <mark key={i} className={`lq-ai__mention lq-ai__mention--${segment.resolved ? "known" : "unknown"}`}>
                  {segment.text}
                </mark>
              ),
            )}
            {/* A trailing newline is not rendered by a div the way it is by a textarea, so without
                this the last line scrolls out of step with the box above it. */}
            {"\u000A"}
          </div>
          <textarea
          ref={inputRef}
          className="lq-ai__input"
          value={draft}
          rows={3}
          placeholder={placeholder()}
          disabled={send === null}
          onChange={(e) => {
            setDraft(e.target.value);
            setCaret(e.target.selectionStart ?? e.target.value.length);
          }}
          onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart ?? 0)}
          onKeyDown={(e) => {
            if (mentionOpen) {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setMentionIndex((i) => (i + 1) % mentionMatches.length);
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setMentionIndex((i) => (i - 1 + mentionMatches.length) % mentionMatches.length);
                return;
              }
              if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault();
                applyMention(mentionMatches[mentionIndex]);
                return;
              }
              if (e.key === "Escape") {
                e.preventDefault();
                setMentionDismissed(mention?.query ?? null);
                return;
              }
            }
            if (menuOpen) {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setMenuIndex((i) => (i + 1) % matches.length);
                return;
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setMenuIndex((i) => (i - 1 + matches.length) % matches.length);
                return;
              }
              if (e.key === "Enter" || e.key === "Tab") {
                e.preventDefault();
                applyCommand(matches[menuIndex]);
                return;
              }
              if (e.key === "Escape") {
                e.preventDefault();
                setDismissed(slash?.query ?? null);
                return;
              }
            }
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          onScroll={(e) => {
            const el = highlightRef.current;
            if (el) el.scrollTop = (e.target as HTMLTextAreaElement).scrollTop;
          }}
          />
          {/* Dans la zone de saisie, en bas à droite : la dictée et la flèche d'envoi (un carré pour arrêter). */}
          <span className="lq-ai__composer-inline">
            <DictationButton field={inputRef} disabled={send === null || busy} />
            {busy ? (
              <button type="button" className="lq-ai__send lq-ai__send--stop" onClick={stop} aria-label={uiText("Arrêter", "Stop", "Detener")} title={uiText("Arrêter", "Stop", "Detener")}>
                <span className="lq-ai__send-stop" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="lq-ai__send"
                onClick={submit}
                disabled={send === null || draft.trim() === ""}
                aria-label={uiText("Envoyer", "Send", "Enviar")}
                title={uiText("Envoyer (Entrée) · Maj+Entrée : retour à la ligne", "Send (Enter) · Shift+Enter: new line", "Enviar (Intro) · Mayús+Intro: salto de línea")}
              >
                <ArrowUpIcon size={14} />
              </button>
            )}
          </span>
        </div>
      </div>
      )}
    </aside>
  );
}

/** « L'assistant travaille… 12 s · Réflexion (tour 2) » : le temps écoulé, mis à jour chaque seconde, et l'étape. */
function AiBusy({ progress }: { progress: import("../useAiAssistant").AiProgress | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const since = (t: number) => (progress ? Math.max(0, Math.floor((t - progress.startedAt) / 1000)) : 0);
  // Un seul chrono, parti du clic : chaque étape franchie garde la valeur qu'il affichait quand elle s'est terminée.
  return (
    <>
      {(progress?.trail ?? []).map((t, i) => (
        <li key={`trail-${i}-${t.step}`} className="lq-ai__step lq-ai__step--trail">
          <span className="lq-ai__step-mark" aria-hidden="true">
            <StepCheck />
          </span>
          <span>
            {t.step}
            <span className="lq-ai__busy-time"> · {since(t.endedAt)} s</span>
          </span>
        </li>
      ))}
      <li className="lq-ai__step lq-ai__step--running" role="status" aria-live="polite">
        <span className="lq-ai__step-spinner" aria-hidden="true" />
        <span>
          {progress?.step ?? uiText("L'assistant travaille", "The assistant is working", "El asistente está trabajando")}
          <span className="lq-ai__busy-time"> · {since(now)} s</span>
        </span>
      </li>
    </>
  );
}

type AiTurnGroup = { kind: "user"; entry: AiTranscriptEntry } | { kind: "assistant"; entries: AiTranscriptEntry[] };

/** Le fil en tours de parole : chaque question seule, puis tout ce que l'assistant a fait et dit jusqu'à la suivante. */
function groupTurns(transcript: AiTranscriptEntry[]): AiTurnGroup[] {
  const turns: AiTurnGroup[] = [];
  for (const entry of transcript) {
    if (entry.role === "user") {
      turns.push({ kind: "user", entry });
      continue;
    }
    const last = turns[turns.length - 1];
    if (last && last.kind === "assistant") last.entries.push(entry);
    else turns.push({ kind: "assistant", entries: [entry] });
  }
  return turns;
}

/** Une réponse de l'assistant : son étoile, ses textes, et ses actions en étapes cochées (l'étape en cours tourne). */
function AiTurn({
  entries,
  running,
  onResume,
}: {
  entries: AiTranscriptEntry[];
  running: import("../useAiAssistant").AiProgress | null;
  /** Présent sur le dernier tour au repos : la dernière bulle, si elle est une erreur ou une réponse coupée, offre « Continuer ». */
  onResume?: () => void;
}) {
  const lastEntry = entries[entries.length - 1];
  // Les étapes qui se suivent forment une liste ; un texte entre deux coupe la liste.
  const blocks: ({ kind: "text"; entry: AiTranscriptEntry } | { kind: "steps"; entries: AiTranscriptEntry[] })[] = [];
  for (const entry of entries) {
    if (entry.role === "tool") {
      const last = blocks[blocks.length - 1];
      if (last && last.kind === "steps") last.entries.push(entry);
      else blocks.push({ kind: "steps", entries: [entry] });
    } else blocks.push({ kind: "text", entry });
  }
  // L'étape en cours s'ajoute à la dernière liste (ou en ouvre une).
  if (running && (blocks.length === 0 || blocks[blocks.length - 1].kind === "text")) blocks.push({ kind: "steps", entries: [] });
  return (
    <div className="lq-ai__turn">
      <span className="lq-ai__avatar" aria-hidden="true">
        <SparkleIcon size={13} />
      </span>
      <div className="lq-ai__turn-body">
        {blocks.map((block, b) =>
          block.kind === "text" ? (
            <div key={block.entry.id} className={["lq-ai__message", "lq-ai__message--assistant", "lq-ai__message--md", block.entry.isError && "lq-ai__message--error"].filter(Boolean).join(" ")}>
              {/* Markdown de la réponse (titres, gras, liens, listes, tableaux) rendu aux couleurs du thème. */}
              {block.entry.isError ? block.entry.text : <AiMarkdown text={block.entry.text} />}
              {block.entry.truncated && (
                <p className="lq-ai__truncated" role="note">
                  {uiText("Réponse coupée : la limite de longueur du modèle a été atteinte.", "Answer cut off: the model's length limit was reached.", "Respuesta cortada: se alcanzó el límite de longitud del modelo.")}{" "}
                  {onResume && block.entry === lastEntry
                    ? uiText("« Continuer » écrit la suite.", "“Continue” writes the rest.", "«Continuar» escribe el resto.")
                    : uiText("Demandez « continue » pour la suite.", "Ask “continue” for the rest.", "Pide «continúa» para el resto.")}
                </p>
              )}
              {onResume && block.entry === lastEntry && (block.entry.resumable || block.entry.truncated) && (
                <AiResumeButton retryAt={block.entry.retryAt} onResume={onResume} />
              )}
            </div>
          ) : (
            <ul key={`steps-${b}`} className="lq-ai__steps">
              {block.entries.map((step) => (
                <li key={step.id} className={["lq-ai__step", step.isError && "lq-ai__step--error"].filter(Boolean).join(" ")}>
                  <details>
                    <summary>
                      <span className="lq-ai__step-mark" aria-hidden="true">
                        {step.isError ? "×" : <StepCheck />}
                      </span>
                      <span>{step.isError ? `${toolStep(step.toolName ?? "")}${uiText(" : échec", ": failed", ": error")}` : toolStep(step.toolName ?? "")}</span>
                    </summary>
                    <pre>{step.text}</pre>
                  </details>
                </li>
              ))}
              {running && b === blocks.length - 1 && <AiBusy progress={running} />}
            </ul>
          ),
        )}
      </div>
    </div>
  );
}

/** « Continuer » sous une erreur (ou une réponse coupée) : reprend la demande là où elle s'est arrêtée. Après un
 *  « trop de demandes », il attend la fin du délai, en comptant les secondes. */
function AiResumeButton({ retryAt, onResume }: { retryAt?: number; onResume: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const waiting = retryAt !== undefined && retryAt > now;
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [waiting]);
  const seconds = retryAt !== undefined && waiting ? Math.ceil((retryAt - now) / 1000) : 0;
  return (
    <div className="lq-ai__resume">
      <button
        type="button"
        className="lq-ai__resume-button"
        onClick={onResume}
        disabled={waiting}
        title={uiText("Reprendre la demande là où elle s'est arrêtée, avec les étapes déjà faites", "Resume the request where it stopped, keeping the steps already done", "Reanudar la petición donde se detuvo, con los pasos ya hechos")}
      >
        <PlayIcon size={12} /> {waiting ? uiText(`Continuer dans ${seconds} s`, `Continue in ${seconds} s`, `Continuar en ${seconds} s`) : uiText("Continuer", "Continue", "Continuar")}
      </button>
    </div>
  );
}

function StepCheck() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M2.5 6.2 5 8.6 9.5 3.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
