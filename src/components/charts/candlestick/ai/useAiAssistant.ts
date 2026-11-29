import { useCallback, useEffect, useRef, useState } from "react";
import type { AiChartContext } from "./interfaces/AiChartContext.interface";
import type { AiContentBlock, AiMessage, AiSend, AiServerTool } from "./interfaces/AiMessage.interface";
import { availableAiTools, runAiTool, type AiToolOutcome } from "./aiTools";
import { buildAiSystemPrompt } from "./aiSystemPrompt";
import { loadScriptingPrompt } from "../scripting/loadScriptingPrompt";
import { answerScriptingDocs, SCRIPTING_DOCS_TOOL, scriptInAnswer } from "./scriptingDocs";

/** How many times a single question may bounce between the model and the tools before the loop
 *  gives up. Generous — "lis le graphique, ajoute trois indicateurs, écris la stratégie, exécute-la,
 *  relis le backtest" is six turns and a perfectly ordinary request — but finite, because a model
 *  that has decided to call the same tool forever should cost one bounded amount of money, not an
 *  unbounded one. */
const MAX_TOOL_ROUNDS = 12;

export interface UseAiAssistantArgs {
  chart: AiChartContext;
  send: AiSend | null;
  serverTools: AiServerTool[];
  /** Conversations gardées par l'application (voir `AiConversationStore`) ; sans elles, une seule conversation, perdue
   *  quand le graphique se démonte. */
  conversations?: AiConversationStore;
  /** Le modèle lit les images : la capture (`capturer_le_graphique`) est jointe au résultat de l'outil. Sinon, seule sa
   *  description texte part, avec une note qui le dit. */
  images?: boolean;
}

/** Une conversation de l'assistant : ce qui s'affiche et ce que le modèle relit. */
export interface AiConversation {
  id: string;
  /** Début de la première question de l'utilisateur. */
  title: string;
  updatedAt: string;
  transcript: AiTranscriptEntry[];
  history: AiMessage[];
}

/** Conversations tenues par l'application : lues au montage, rendues à chaque changement (à enregistrer). */
export interface AiConversationStore {
  initial: AiConversation[];
  activeId?: string | null;
  onChange: (conversations: AiConversation[], activeId: string | null) => void;
}

/** Avancement d'une question : début (ms, le clic) et étape lisible (« Analyse des sources », « Écriture du script »…). */
export interface AiProgress {
  startedAt: number;
  step: string;
  /** Étapes déjà franchies pendant cette attente, la plus ancienne d'abord, avec l'instant (ms) où chacune s'est
   *  terminée : le panneau les coche, avec le chrono à ce moment-là. Les actions sur le graphique n'y figurent pas
   *  (elles ont leur propre ligne cochée dans la conversation). */
  trail?: { step: string; endedAt: number }[];
  /** L'étape en cours ira dans `trail` quand la suivante la remplacera. */
  record?: boolean;
}

/** Étapes gardées dans `AiProgress.trail`. */
const MAX_TRAIL = 6;
/** Sans aucun évènement du transport après ce délai, l'étape « Envoi… » devient « Attente de la réponse ». */
const WAITING_AFTER_MS = 2_500;

/** L'avancement après le passage à l'étape `s` : l'étape précédente rejoint la liste des étapes franchies si elle
 *  devait y figurer. `record` : la nouvelle étape y ira à son tour. */
export function nextProgress(p: AiProgress | null, s: string, record = true, now: number = Date.now()): AiProgress {
  if (!p) return { startedAt: now, step: s, trail: [], record };
  if (p.step === s) return { ...p, record };
  const trail = p.record ? [...(p.trail ?? []), { step: p.step, endedAt: now }].slice(-MAX_TRAIL) : (p.trail ?? []);
  return { ...p, step: s, trail, record };
}

/** Nom lisible d'un outil pour l'étape affichée. */
const TOOL_STEPS: Record<string, string> = {
  lire_le_graphique: "Lecture du graphique",
  lister_les_indicateurs_disponibles: "Liste des indicateurs",
  ajouter_un_indicateur: "Ajout d'un indicateur",
  retirer_un_indicateur: "Retrait d'un indicateur",
  afficher_le_volume: "Volume",
  changer_l_unite_de_temps: "Changement d'unité de temps",
  changer_de_symbole: "Changement de symbole",
  tracer_une_ligne_horizontale: "Tracé d'une ligne",
  tracer_un_canal: "Tracé d'un canal",
  effacer_les_dessins: "Effacement des dessins",
  lire_un_script: "Lecture d'un script",
  ecrire_un_script: "Écriture du script",
  coder_un_indicateur: "Ouverture de la fenêtre de développement",
  modifier_un_script: "Modification du script",
  lister_les_indicateurs_existants: "Inventaire des indicateurs existants",
  lister_les_boutons_de_l_interface: "Recherche du bouton",
  montrer_un_bouton: "Mise en surbrillance du bouton",
  ouvrir_un_script: "Ouverture du script",
  lancer_le_replay: "Lancement du replay",
  quitter_le_replay: "Arrêt du replay",
  regler_le_filigrane: "Réglage du filigrane",
  lire_le_resultat_d_un_script: "Lecture du résultat du script",
  lire_les_donnees_fondamentales: "Lecture des données fondamentales",
  lire_les_prix: "Lecture des prix",
  selectionner_une_zone: "Sélection de la zone",
  lire_une_zone: "Lecture de la zone",
  marquer_des_seances: "Marquage des séances",
  lire_la_documentation_du_scripting: "Lecture de la documentation",
  comparer_cote_a_cote: "Comparaison côte à côte",
  mesurer_la_performance: "Mesure des performances",
  creer_un_indice_ratio: "Création de l'indice ratio",
  capturer_le_graphique: "Capture du graphique",
  decrire_le_graphique: "Lecture du graphique",
  naviguer_dans_le_temps: "Déplacement de la vue",
  regler_l_axe_vertical: "Réglage de l'axe vertical",
  regler_les_axes: "Réglage des axes",
  regler_apparence: "Réglage de l'apparence",
  regler_indicateur: "Réglage de l'indicateur",
  regler_panneau: "Réglage du panneau",
  appliquer_un_modele: "Modèle de graphique",
  regler_le_style_conditionnel: "Style conditionnel",
  changer_le_type_de_graphique: "Type de graphique",
  gerer_les_comparaisons: "Symboles de comparaison",
  gerer_les_alertes_du_graphique: "Alertes du graphique",
  regler_l_affichage: "Réglage de l'affichage",
  annuler_ou_retablir: "Annuler / rétablir",
  dessiner: "Tracé d'un dessin",
  gerer_les_dessins: "Gestion des dessins",
  ouvrir_les_parametres: "Ouverture des paramètres",
  interagir_avec_l_interface: "Action dans l'interface",
  menu_contextuel: "Menu du clic droit",
  gerer_les_fenetres: "Fenêtres de l'espace de travail",
  synchroniser_les_fenetres: "Synchronisation des fenêtres",
};
export const toolStep = (name: string): string => TOOL_STEPS[name] ?? name.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

const MAX_CONVERSATIONS = 30;
const MAX_HISTORY = 40;
const MAX_TRANSCRIPT = 200;
/** Texte d'un bloc relu par le modèle dans l'historique (une ancienne demande de zone porte des milliers de chiffres). */
const MAX_BLOCK_TEXT = 6_000;
/** Détail d'une étape (résultat d'outil) gardé dans une conversation enregistrée. Les questions et les réponses, elles,
 *  sont gardées entières : coupées à 6 000 caractères avec « … », une réponse rouverte s'arrêtait au milieu d'un titre
 *  (« 04. Ce que cela implique pour la suite et… ») ou d'un mot (« porté par l'ou… »). */
const MAX_STEP_TEXT = 6_000;
/** Marque d'un texte coupé dans l'historique du modèle ou dans le détail d'une étape : jamais un simple « … ». */
export const CUT_MARK = " [… coupé]";

/** Titre d'une conversation : le début de sa première question. */
function titleOf(transcript: AiTranscriptEntry[]): string {
  const first = transcript.find((e) => e.role === "user")?.text.replace(/\s+/g, " ").trim() ?? "";
  return first.length > 48 ? `${first.slice(0, 47)}…` : first || "Nouvelle conversation";
}

const cut = (s: string, max = MAX_BLOCK_TEXT) => (s.length > max ? `${s.slice(0, max)}${CUT_MARK}` : s);

/** Ce qu'une conversation enregistrée garde de l'affichage : questions et réponses entières, étapes bornées. */
export function savedTranscript(transcript: AiTranscriptEntry[]): AiTranscriptEntry[] {
  return transcript.slice(-MAX_TRANSCRIPT).map((e) => (e.role === "tool" ? { ...e, text: cut(e.text, MAX_STEP_TEXT) } : e));
}

/** Un bloc sans son image : une mention la remplace. */
function dropImage(block: AiContentBlock): AiContentBlock {
  if (block.type !== "tool_result" || !block.image) return block;
  const { image, ...rest } = block;
  void image;
  return { ...rest, content: `${block.content}\n[Image de la capture retirée de l'historique.]` };
}

/** La conversation sans ses images : une capture ne sert qu'au tour qui l'a demandée. Relue à chaque tour suivant,
 *  elle coûterait cher pour rien, et une conversation enregistrée ne doit pas les garder. */
export function withoutImages(history: AiMessage[]): AiMessage[] {
  if (!history.some((m) => m.content.some((b) => b.type === "tool_result" && b.image))) return history;
  return history.map((m) => ({ ...m, content: m.content.map(dropImage) }));
}

/** Note jointe à une capture quand le modèle ne lit pas les images. */
export const IMAGE_NOT_READABLE_NOTE = "(Image de la capture non transmise : ce modèle ne lit pas les images. Fie-toi à la description ci-dessus.)";

/** Ce qui est gardé d'une conversation : les derniers messages, textes bornés ; elle recommence toujours par une
 *  question (un résultat d'outil sans son appel serait refusé par le modèle). */
export function pruned(history: AiMessage[]): AiMessage[] {
  let kept = withoutImages(history).slice(-MAX_HISTORY);
  while (kept.length && !(kept[0].role === "user" && kept[0].content.some((b) => b.type === "text"))) kept = kept.slice(1);
  return kept.map((m) => ({
    ...m,
    content: m.content.map((b) => (b.type === "text" ? { ...b, text: cut(b.text) } : b.type === "tool_result" ? { ...b, content: cut(b.content) } : b)),
  }));
}

/** One entry of the transcript, as the panel renders it. Distinct from `AiMessage`, which is what
 *  the model is sent: a tool call and its result are one line on screen and two blocks on the
 *  wire. */
export interface AiTranscriptEntry {
  id: string;
  role: "user" | "assistant" | "tool";
  text: string;
  /** `role: "tool"` only — what it was asked to do, and whether it worked. */
  toolName?: string;
  isError?: boolean;
  /** Réponse coupée par la limite de longueur du modèle (après les relances du serveur) : signalée sous le texte,
   *  jamais coupée en silence. */
  truncated?: boolean;
  /** Erreur qui a interrompu une demande (trop de demandes, modèle indisponible, coupure…) : la bulle offre
   *  « Continuer », qui reprend la demande là où elle s'est arrêtée (voir `AiAssistant.resume`). */
  resumable?: boolean;
  /** Pas avant (horodatage en ms) : « Continuer » attend la fin du délai d'une erreur « trop de demandes ». */
  retryAt?: number;
}

/** Message caché qui relance une réponse coupée par la limite de longueur : la conversation n'affiche rien de plus. */
export const RESUME_MESSAGE = "Continue exactement là où ta réponse précédente s'est arrêtée, sans répéter ce qui est déjà écrit ni refaire les actions déjà faites.";

/** Délai avant de relancer après une erreur « trop de demandes » (429, limite de débit), lu dans son message
 *  (« réessayez dans une minute », « dans 30 secondes ») ; 0 pour toute autre erreur. */
export function resumeDelayMs(message: string): number {
  const text = message.toLowerCase();
  if (!/trop de (demandes|requêtes)|too many requests|rate.?limit|\b429\b/.test(text)) return 0;
  const n = /(\d+)\s*(s\b|sec|seconde|minute|min\b)/.exec(text);
  if (n) return Number(n[1]) * (n[2].startsWith("min") ? 60_000 : 1_000);
  if (/une minute|a minute|one minute/.test(text)) return 60_000;
  return 30_000;
}

/** La conversation à renvoyer pour reprendre une demande interrompue, ou `null` s'il n'y a rien à reprendre.
 *  - Elle finit par l'utilisateur (sa question, ou les résultats des outils déjà exécutés) : renvoyée telle quelle, le
 *    modèle repart de là avec les étapes déjà faites.
 *  - Elle finit par un appel d'outil resté sans résultat (arrêt pendant l'outil) : cet appel est retiré, un appel sans
 *    résultat serait refusé.
 *  - Elle finit par une réponse écrite (coupée par la limite de longueur) : un message caché demande la suite. */
export function resumableHistory(history: AiMessage[]): AiMessage[] | null {
  let kept = pruned(history);
  const last = kept[kept.length - 1];
  if (!last) return null;
  if (last.role === "assistant" && last.content.some((b) => b.type === "tool_use")) {
    kept = kept.slice(0, -1);
    return kept.length > 0 ? kept : null;
  }
  if (last.role === "user") return kept;
  return [...kept, { role: "user", content: [{ type: "text", text: RESUME_MESSAGE }] }];
}

let nextId = 0;
// Unique d'une page à l'autre : des conversations enregistrées reviennent avec leurs identifiants.
const makeId = () => `ai-${Date.now().toString(36)}-${(++nextId).toString(36)}`;

/** One live conversation: what has been said, whether a turn is in flight, and the three things
 *  that can be done to it. Named rather than inferred because it travels as a prop — the panel that
 *  renders a conversation is mounted and unmounted as it moves between the dock, a floating window
 *  and a torn-off browser window, so the conversation itself has to live above all three. */
export interface AiAssistant {
  transcript: AiTranscriptEntry[];
  busy: boolean;
  /** Pose une question. `display` : ce que la conversation affiche à sa place (le modèle reçoit `question` entière),
   *  pour une demande qui porte des données brutes — les bougies d'une zone, par exemple. */
  ask: (question: string, display?: string) => Promise<void>;
  /** Reprend la dernière demande là où une erreur l'a arrêtée (ou la suite d'une réponse coupée), avec la conversation
   *  et les étapes déjà faites : le bouton « Continuer » de la bulle d'erreur. */
  resume: () => Promise<void>;
  stop: () => void;
  /** Efface la conversation en cours (retirée de la liste). */
  reset: () => void;
  /** Conversations enregistrées, la plus récente d'abord, et celle affichée. */
  conversations: AiConversation[];
  activeConversationId: string | null;
  /** Une conversation neuve (l'actuelle reste dans la liste). */
  newConversation: () => void;
  /** Pendant une question : depuis quand l'assistant travaille, et l'étape en cours (affichées dans le panneau). */
  progress: AiProgress | null;
  selectConversation: (id: string) => void;
  /** Supprime une conversation enregistrée (la liste enregistrée par l'application suit). Celle affichée laisse place à
   *  une conversation neuve. */
  deleteConversation: (id: string) => void;
}

/** Runs the conversation: sends a turn, executes whatever tools the model asks for, sends the
 *  results back, and repeats until it stops asking.
 *
 *  The tool loop lives here rather than in the transport because *which* tools exist is a property
 *  of this chart, not of the provider: a caller who routes the model through their own backend gets
 *  the same tools, executed in the same browser, against the same chart. The transport's only job
 *  is to turn a request into a stream of events. */
export function useAiAssistant({ chart, send, serverTools, conversations: store, images = false }: UseAiAssistantArgs): AiAssistant {
  // Conversations : celles de l'application au montage ; la conversation affichée est reprise telle quelle.
  const [conversations, setConversations] = useState<AiConversation[]>(() => store?.initial ?? []);
  const initialActive = store?.initial.find((c) => c.id === store.activeId) ?? null;
  const [activeId, setActiveId] = useState<string>(() => initialActive?.id ?? makeId());
  const [transcript, setTranscript] = useState<AiTranscriptEntry[]>(() => initialActive?.transcript ?? []);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<AiProgress | null>(null);
  const step = (s: string, record = true) => setProgress((p) => nextProgress(p, s, record));
  /** Les étapes franchies repartent de zéro : une action sur le graphique vient de s'afficher dans la conversation, les
   *  étapes suivantes s'affichent sous elle. */
  const clearTrail = () => setProgress((p) => (p ? { ...p, trail: [], record: false } : p));
  const storeRef = useRef(store);
  storeRef.current = store;
  /** Une question a été posée depuis le dernier enregistrement (choisir une conversation ne la ré-enregistre pas). */
  const dirtyRef = useRef(false);
  /** The conversation as the model sees it — kept in a ref, not state: it changes several times
   *  within one `ask` (once per tool round) and nothing renders from it directly. */
  const historyRef = useRef<AiMessage[]>(initialActive?.history ?? []);
  const abortRef = useRef<AbortController | null>(null);
  /** The chart, always current. `ask` runs across many awaits, and the chart it acts on at the end
   *  must be the one on screen then, not the one captured when the question was asked. */
  const chartRef = useRef(chart);
  chartRef.current = chart;

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    setProgress(null);
  }, []);

  /** Rend la liste à l'application (à enregistrer). */
  const publish = useCallback((list: AiConversation[], active: string | null) => {
    setConversations(list);
    storeRef.current?.onChange(list, active);
  }, []);

  // Chaque réponse terminée : la conversation affichée est enregistrée (en tête de liste), nommée par sa première question.
  useEffect(() => {
    if (busy || !dirtyRef.current || transcript.length === 0) return;
    dirtyRef.current = false;
    setConversations((prev) => {
      const current: AiConversation = {
        id: activeId,
        title: titleOf(transcript),
        updatedAt: new Date().toISOString(),
        transcript: savedTranscript(transcript),
        history: pruned(historyRef.current),
      };
      const next = [current, ...prev.filter((c) => c.id !== activeId)].slice(0, MAX_CONVERSATIONS);
      storeRef.current?.onChange(next, activeId);
      return next;
    });
  }, [busy, transcript, activeId]);

  const reset = useCallback(() => {
    stop();
    historyRef.current = [];
    setTranscript([]);
    const fresh = makeId();
    setActiveId(fresh);
    publish(
      conversations.filter((c) => c.id !== activeId),
      fresh,
    );
  }, [stop, publish, conversations, activeId]);

  const newConversation = useCallback(() => {
    stop();
    historyRef.current = [];
    setTranscript([]);
    const fresh = makeId();
    setActiveId(fresh);
    storeRef.current?.onChange(conversations, fresh);
  }, [stop, conversations]);

  const deleteConversation = useCallback(
    (id: string) => {
      const rest = conversations.filter((c) => c.id !== id);
      if (id !== activeId) {
        publish(rest, activeId);
        return;
      }
      stop();
      historyRef.current = [];
      setTranscript([]);
      const fresh = makeId();
      setActiveId(fresh);
      publish(rest, fresh);
    },
    [conversations, activeId, stop, publish],
  );

  const selectConversation = useCallback(
    (id: string) => {
      const c = conversations.find((x) => x.id === id);
      if (!c || id === activeId) return;
      stop();
      historyRef.current = c.history;
      setTranscript(c.transcript);
      setActiveId(id);
      storeRef.current?.onChange(conversations, id);
    },
    [conversations, activeId, stop],
  );

  /** Ce qu'une demande a déjà fait, gardé d'une reprise à l'autre (« Continuer » après une erreur) : un script
   *  enregistré par l'outil, et celui créé pendant la demande (corrigé ensuite dans le même onglet). */
  const turnRef = useRef<{ scriptSaved: boolean; createdId: string | null }>({ scriptSaved: false, createdId: null });

  /** Le dialogue avec le modèle depuis `historyRef` tel qu'il est : un tour, les outils qu'il demande, leurs résultats
   *  renvoyés, jusqu'à ce qu'il conclue. Partagé par `ask` (après la nouvelle question) et `resume` (sans rien ajouter). */
  const runTurns = useCallback(
    async (controller: AbortController) => {
      if (send === null) return;
      /** Une erreur qui arrête la demande : en rouge, avec « Continuer » (après le délai d'un « trop de demandes »). */
      const fail = (message: string) => {
        const delay = resumeDelayMs(message);
        setTranscript((prev) => [
          ...prev,
          { id: makeId(), role: "assistant", text: message, isError: true, resumable: true, ...(delay > 0 ? { retryAt: Date.now() + delay } : {}) },
        ]);
      };
      try {
        // The manual is only fetched once per session and only when the assistant is actually used —
        // 107KB of prose that a consumer who never opens this panel should not download.
        const manual = await loadScriptingPrompt().catch(() => null);
        const turn = turnRef.current;
        /** Code d'un script laissé dans la réponse écrite au lieu de passer par `ecrire_un_script` : enregistré dans un
         *  nouvel onglet de l'éditeur, ouvert et exécuté — jamais perdu, et jamais « affiché » seulement en paroles. */
        const keepScriptFromAnswer = (answerText: string) => {
          if (turn.scriptSaved) return;
          const found = scriptInAnswer(answerText);
          if (!found) return;
          const chart = chartRef.current;
          const id = chart.addScript(found.name, found.code);
          chart.runScript(id);
          chart.openScript?.(id);
          turn.scriptSaved = true;
          turn.createdId = id;
          setTranscript((prev) => [
            ...prev,
            {
              id: makeId(),
              role: "tool",
              toolName: "ecrire_un_script",
              text: `Code de la réponse enregistré dans un nouvel onglet de l'éditeur (« ${found.name} ») et exécuté.`,
            },
          ]);
        };

        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
          if (controller.signal.aborted) return;
          const tools = availableAiTools(chartRef.current);
          const request = {
            messages: historyRef.current,
            system: buildAiSystemPrompt(chartRef.current, manual),
            tools: tools.map((t) => t.definition),
            serverTools,
          };

          // Étapes vraies : la demande part ; sans nouvelle du transport après quelques secondes, on l'attend. Un transport
          // qui suit son travail (`progress` : sources lues, outils du serveur, modèle) remplace ces étapes par les siennes.
          step(round === 0 ? "Envoi de la demande" : "Envoi des résultats au modèle");
          let heard = false;
          const waiting = setTimeout(() => {
            if (!heard && !controller.signal.aborted) step("Attente de la réponse");
          }, WAITING_AFTER_MS);
          const answer: AiContentBlock[] = [];
          const entryId = makeId();
          let streamed = "";
          /** Une étape du transport s'est affichée depuis le dernier morceau de texte. */
          let afterProgress = false;
          let stopReason: string = "stop";
          let failed = false;

          try {
            for await (const event of send(request, controller.signal)) {
              heard = true;
              if (controller.signal.aborted) return;
              if (event.type === "progress") {
                if (event.step.trim()) step(event.step.trim().slice(0, 120));
                afterProgress = true;
              } else if (event.type === "text_delta") {
                if (!streamed || afterProgress) step("Rédaction de la réponse", false);
                afterProgress = false;
                streamed += event.text;
                // One transcript entry per assistant turn, rewritten as it streams — a new entry per
                // fragment would make the list re-key on every token.
                setTranscript((prev) => {
                  const existing = prev.find((e) => e.id === entryId);
                  if (existing) return prev.map((e) => (e.id === entryId ? { ...e, text: streamed } : e));
                  return [...prev, { id: entryId, role: "assistant", text: streamed }];
                });
              } else if (event.type === "tool_use") {
                step(`Préparation : ${toolStep(event.name).toLowerCase()}`, false);
                answer.push({ type: "tool_use", id: event.id, name: event.name, input: event.input });
              } else if (event.type === "done") {
                stopReason = event.stopReason;
              } else if (event.type === "error") {
                failed = true;
                fail(event.message);
              }
            }
          } catch (err) {
            // Un transport qui lève au lieu d'émettre une erreur (connexion coupée) : dit, et repris par « Continuer ».
            if (controller.signal.aborted) return;
            failed = true;
            fail(`La connexion à l'IA a été coupée${err instanceof Error && err.message ? ` (${err.message})` : ""}.`);
          } finally {
            clearTimeout(waiting);
          }

          if (failed) return;
          // Toujours coupée par la limite de longueur du modèle : la réponse le dit sous son texte.
          if (stopReason === "max_tokens" && streamed.trim()) {
            setTranscript((prev) => prev.map((e) => (e.id === entryId ? { ...e, truncated: true } : e)));
          }
          if (streamed.trim()) answer.unshift({ type: "text", text: streamed });
          if (answer.length === 0) return;
          historyRef.current = [...historyRef.current, { role: "assistant", content: answer }];

          const calls = answer.filter((block): block is Extract<AiContentBlock, { type: "tool_use" }> => block.type === "tool_use");
          if (stopReason !== "tool_use" || calls.length === 0) {
            keepScriptFromAnswer(streamed);
            return;
          }

          // Every call the model made in this turn, run in order, and *all* their results sent back
          // in one user message — the protocol requires one result per call, and sending them one
          // at a time would leave the others unanswered.
          const results: AiContentBlock[] = [];
          // Les actions sur le graphique s'affichent chacune en ligne cochée : les étapes d'attente d'avant s'effacent.
          clearTrail();
          for (const call of calls) {
            step(toolStep(call.name), false);
            // Correction du script qu'il vient de créer : le même onglet, pas un nouveau fichier.
            const createdId = turn.createdId;
            const input: Record<string, unknown> =
              call.name === "ecrire_un_script" && createdId !== null && typeof call.input.id !== "string" && chartRef.current.scripts.some((s) => s.id === createdId)
                ? { ...call.input, id: createdId }
                : call.input;
            // La documentation est servie ici, où le manuel est chargé ; tout autre outil agit sur le graphique.
            // Attendu : certains outils demandent des bougies à l'application (comparaisons entre symboles).
            const outcome: AiToolOutcome = call.name === SCRIPTING_DOCS_TOOL ? answerScriptingDocs(manual, input) : await runAiTool(call.name, input, chartRef.current);
            if (controller.signal.aborted) return;
            if (call.name === "ecrire_un_script" && !outcome.isError) {
              turn.scriptSaved = true;
              turn.createdId = typeof input.id === "string" ? input.id : (/\(id ([^)\s]+)\)/.exec(outcome.content)?.[1] ?? turn.createdId);
            }
            // Capture : l'image part avec le résultat si le modèle la lit ; sinon sa description seule, avec une note.
            const image = outcome.image && images ? outcome.image : undefined;
            const content = outcome.image && !images ? `${outcome.content}\n${IMAGE_NOT_READABLE_NOTE}` : outcome.content;
            results.push({ type: "tool_result", toolUseId: call.id, content, isError: outcome.isError, ...(image ? { image } : {}) });
            setTranscript((prev) => [
              ...prev,
              { id: makeId(), role: "tool", toolName: call.name, text: outcome.content, isError: outcome.isError },
            ]);
          }
          // Une seule image dans la conversation envoyée : la plus récente (les précédentes deviennent une mention).
          const newest = results.map((r) => r.type === "tool_result" && r.image !== undefined).lastIndexOf(true);
          const sent = results.map((r, i) => (i === newest ? r : dropImage(r)));
          historyRef.current = [...(newest < 0 ? historyRef.current : withoutImages(historyRef.current)), { role: "user", content: sent }];
        }

        // Les résultats des derniers outils sont dans l'historique : « Continuer » repart de là pour une nouvelle série.
        fail(`L'assistant a enchaîné ${MAX_TOOL_ROUNDS} appels d'outils sans conclure — arrêté ici. « Continuer » reprend là où il en est.`);
      } catch (err) {
        // Tout autre incident en cours de route (un outil qui plante…) : dit dans la conversation plutôt que perdu en
        // silence, et repris par « Continuer » depuis les étapes déjà faites.
        if (!controller.signal.aborted) fail(`La demande s'est interrompue${err instanceof Error && err.message ? ` : ${err.message}` : "."}`);
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setBusy(false);
          setProgress(null);
        }
      }
    },
    [send, serverTools, images],
  );

  /** Démarre un échange : la demande précédente éventuelle est arrêtée, le panneau passe en attente. */
  const begin = useCallback(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    // Le chrono part du clic (0 s), avant même le chargement de la consigne.
    setProgress({ startedAt: Date.now(), step: "Préparation de la demande", trail: [], record: false });
    dirtyRef.current = true;
    return controller;
  }, []);

  const ask = useCallback(
    async (question: string, display?: string) => {
      const text = question.trim();
      if (!text || send === null) return;
      const controller = begin();
      turnRef.current = { scriptSaved: false, createdId: null };
      // Une nouvelle question : les « Continuer » des erreurs précédentes n'ont plus lieu d'être.
      setTranscript((prev) => [...prev.map((e) => (e.resumable ? { ...e, resumable: false } : e)), { id: makeId(), role: "user", text: display?.trim() || text }]);
      // Historique borné avant chaque question (40 messages, textes anciens raccourcis), pas seulement à l'enregistrement :
      // il grandissait sans fin pendant une session, et le serveur refusait la requête (« Invalid request parameters »).
      historyRef.current = [...pruned(historyRef.current), { role: "user", content: [{ type: "text", text }] }];
      await runTurns(controller);
    },
    [send, begin, runTurns],
  );

  /** « Continuer » : la conversation est renvoyée telle qu'elle est (voir `resumableHistory`), sans nouvelle question
   *  affichée ; le modèle repart des étapes déjà faites. Sans effet pendant une réponse ou s'il n'y a rien à reprendre. */
  const resume = useCallback(async () => {
    if (send === null || abortRef.current !== null) return;
    const history = resumableHistory(historyRef.current);
    if (history === null) return;
    historyRef.current = history;
    const controller = begin();
    // Le bouton disparaît de la bulle reprise (et une réponse coupée ne propose plus la suite) ; l'erreur reste lisible.
    setTranscript((prev) => prev.map((e) => (e.resumable || e.truncated ? { ...e, resumable: false, truncated: false } : e)));
    await runTurns(controller);
  }, [send, begin, runTurns]);

  return {
    transcript,
    busy,
    ask,
    resume,
    stop,
    reset,
    conversations,
    activeConversationId: transcript.length > 0 || conversations.some((c) => c.id === activeId) ? activeId : null,
    newConversation,
    selectConversation,
    deleteConversation,
    progress,
  };
}
