import { getScriptExamples } from "../scriptExamples";
import { uiText } from "../../uiText";
import { ScriptExampleRunner } from "./ScriptExampleRunner";

/** The documentation's own "Exemples" section — a whole-section override (same "plain data
 *  references a component" split `ScriptDocumentationModal.tsx` already uses for "tutorial"/
 *  "keywords") rendering `SCRIPT_EXAMPLES` as seven real, runnable scripts instead of the static
 *  text/code blocks this used to be. */
export function ScriptExamplesSection() {
  return (
    <>
      <p>
        {uiText(
          "Sept scripts complets, copiables tels quels, chacun illustrant une combinaison différente de l'API ci-dessus — d'un simple croisement de moyennes mobiles à un score composite multi-indicateurs. Chacun s'exécute automatiquement ci-dessous contre un petit jeu de données de démonstration ; le bouton « Exécuter » relance la même exécution à tout moment.",
          "Complete scripts, ready to copy as they are, each showing a different combination of the API above — from a simple moving-average crossover to a multi-indicator composite score. Each one runs automatically below against a small demo dataset; the “Run” button runs it again at any time.",
          "Scripts completos, listos para copiar tal cual, cada uno con una combinación distinta de la API anterior — desde un simple cruce de medias móviles hasta una puntuación compuesta multiindicador. Cada uno se ejecuta automáticamente abajo con un pequeño conjunto de datos de demostración; el botón “Ejecutar” lo vuelve a ejecutar en cualquier momento.",
        )}
      </p>
      {getScriptExamples().map((example) => (
        <ScriptExampleRunner key={example.id} example={example} />
      ))}
    </>
  );
}
