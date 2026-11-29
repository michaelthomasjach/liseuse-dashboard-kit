import { describe, expect, it } from "vitest";
import { CUT_MARK, nextProgress, pruned, RESUME_MESSAGE, resumableHistory, resumeDelayMs, savedTranscript, type AiTranscriptEntry } from "./useAiAssistant";
import type { AiMessage } from "./interfaces/AiMessage.interface";

describe("conversations enregistrées de l'assistant", () => {
  it("gardent les réponses entières (plus de coupure à 6 000 caractères avec « … »)", () => {
    const answer = `## 4. Ce que cela implique pour la suite et les niveaux à surveiller\n${"porté par l'ouverture de Wall Street. ".repeat(400)}FIN`;
    const saved = savedTranscript([
      { id: "u", role: "user", text: "Expliquer ce mouvement de prix" },
      { id: "a", role: "assistant", text: answer },
      { id: "t", role: "tool", toolName: "lire_une_zone", text: "x".repeat(10_000) },
    ] satisfies AiTranscriptEntry[]);
    expect(saved[1]!.text).toBe(answer);
    // Le détail d'une étape reste borné, et la coupure est marquée.
    expect(saved[2]!.text.endsWith(CUT_MARK)).toBe(true);
  });

  it("bornent l'historique relu par le modèle (40 messages, commençant par une question)", () => {
    const history: AiMessage[] = [];
    for (let i = 0; i < 60; i++) history.push({ role: i % 2 ? "assistant" : "user", content: [{ type: "text", text: `m${i}` }] });
    const kept = pruned(history);
    expect(kept.length).toBeLessThanOrEqual(40);
    expect(kept[0]!.role).toBe("user");
  });
});

describe("« Continuer » après une erreur de l'assistant", () => {
  const q: AiMessage = { role: "user", content: [{ type: "text", text: "Ajoute une SMA 20 puis écris la stratégie" }] };
  const call: AiMessage = { role: "assistant", content: [{ type: "tool_use", id: "t1", name: "ajouter_un_indicateur", input: { type: "SMA" } }] };
  const result: AiMessage = { role: "user", content: [{ type: "tool_result", toolUseId: "t1", content: "SMA 20 ajoutée" }] };

  it("renvoie la conversation telle quelle quand elle s'arrête sur la question", () => {
    expect(resumableHistory([q])).toEqual([q]);
  });

  it("garde les étapes déjà faites : elle repart des résultats d'outils déjà obtenus", () => {
    const resumed = resumableHistory([q, call, result]);
    expect(resumed).toEqual([q, call, result]);
  });

  it("retire un appel d'outil resté sans résultat (refusé sinon par le modèle)", () => {
    expect(resumableHistory([q, call])).toEqual([q]);
  });

  it("demande la suite, en message caché, d'une réponse coupée par la limite de longueur", () => {
    const answer: AiMessage = { role: "assistant", content: [{ type: "text", text: "1. Contexte…" }] };
    const resumed = resumableHistory([q, answer])!;
    expect(resumed.slice(0, 2)).toEqual([q, answer]);
    expect(resumed[2]).toEqual({ role: "user", content: [{ type: "text", text: RESUME_MESSAGE }] });
  });

  it("n'a rien à reprendre dans une conversation vide", () => {
    expect(resumableHistory([])).toBeNull();
  });

  it("attend la fin du délai d'un « trop de demandes », et pas pour les autres erreurs", () => {
    expect(resumeDelayMs("Trop de demandes à l'IA, réessayez dans une minute.")).toBe(60_000);
    expect(resumeDelayMs("Trop de demandes (HTTP 429), réessayez dans 20 secondes")).toBe(20_000);
    expect(resumeDelayMs("Rate limit exceeded")).toBe(30_000);
    expect(resumeDelayMs("Le modèle est indisponible (HTTP 400).")).toBe(0);
    expect(resumeDelayMs("La connexion à l'IA a été coupée (network error).")).toBe(0);
  });
});

describe("étapes d'attente de l'assistant", () => {
  it("partent du clic et cochent chaque étape franchie avec l'instant où elle s'est terminée", () => {
    let p = nextProgress(null, "Envoi de la demande", true, 1_000);
    expect(p).toEqual({ startedAt: 1_000, step: "Envoi de la demande", trail: [], record: true });
    p = nextProgress(p, "Analyse des sources", true, 1_200);
    p = nextProgress(p, "Recherche des actualités", true, 7_000);
    expect(p.step).toBe("Recherche des actualités");
    expect(p.trail).toEqual([
      { step: "Envoi de la demande", endedAt: 1_200 },
      { step: "Analyse des sources", endedAt: 7_000 },
    ]);
    expect(p.startedAt).toBe(1_000);
  });

  it("n'inscrit pas les étapes non gardées (rédaction, actions sur le graphique) ni deux fois la même", () => {
    let p = nextProgress(null, "Analyse des sources", true, 0);
    p = nextProgress(p, "Analyse des sources", true, 500);
    p = nextProgress(p, "Rédaction de la réponse", false, 1_000);
    p = nextProgress(p, "Croisement des données", true, 4_000);
    expect(p.trail).toEqual([{ step: "Analyse des sources", endedAt: 1_000 }]);
  });
});
