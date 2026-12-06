import { getIndicatorLanguage, type IndicatorLanguage } from "../indicatorLanguage";

/** Langues de la documentation du scripting : le français (langue de référence, écrite en premier) et l'anglais.
 *  L'espagnol lit l'anglais. La langue vient de celle de l'interface (`getIndicatorLanguage()`), lue au moment où la
 *  documentation est affichée ou cherchée. */
export type ScriptDocsLanguage = "fr" | "en";

export function scriptDocsLanguage(language: IndicatorLanguage = getIndicatorLanguage()): ScriptDocsLanguage {
  return language === "fr" ? "fr" : "en";
}

/** Le texte d'un commentaire contient au moins une lettre (un `// ---` seul n'a rien à traduire). */
const HAS_LETTER = /[A-Za-zÀ-ÿ]/;

/** Une ligne de code, découpée autour de son commentaire : ce qui précède le texte, le texte, ce qui le suit. */
interface CommentSplit {
  before: string;
  text: string;
  after: string;
}

/** Parcourt les commentaires d'un script (`// …` en fin de ligne, `/* … *\/` et `/** … *\/` sur une ou plusieurs
 *  lignes) et laisse `visit` remplacer le texte de chacun. Le reste du code n'est jamais touché : seuls les textes
 *  des commentaires changent, les identifiants et les chaînes restent tels quels.
 *
 *  Un `//` n'est un commentaire qu'en début de ligne ou après une espace : `https://…` dans une chaîne reste du code. */
function mapComments(code: string, visit: (text: string) => string | undefined): string {
  let inBlock = false;
  const lines = code.split("\n").map((line) => {
    let split: CommentSplit | null = null;
    if (inBlock) {
      const end = line.indexOf("*/");
      const body = end >= 0 ? line.slice(0, end) : line;
      const tail = end >= 0 ? line.slice(end) : "";
      if (end >= 0) inBlock = false;
      const m = /^(\s*\*?\s?)(.*?)(\s*)$/.exec(body);
      if (m) split = { before: m[1], text: m[2], after: m[3] + tail };
    } else {
      const block = /^(\s*\/\*\*?\s?)(.*)$/.exec(line);
      if (block) {
        const rest = block[2];
        const end = rest.indexOf("*/");
        if (end < 0) inBlock = true;
        const body = end >= 0 ? rest.slice(0, end) : rest;
        const tail = end >= 0 ? rest.slice(end) : "";
        const m = /^(.*?)(\s*)$/.exec(body);
        if (m) split = { before: block[1], text: m[1], after: m[2] + tail };
      } else {
        const lineComment = /(^|\s)\/\/\s?/.exec(line);
        if (lineComment) {
          const start = lineComment.index + lineComment[0].length;
          const m = /^(.*?)(\s*)$/.exec(line.slice(start));
          if (m) split = { before: line.slice(0, start), text: m[1], after: m[2] };
        }
      }
    }
    if (!split || !HAS_LETTER.test(split.text)) return line;
    const replaced = visit(split.text);
    return replaced === undefined ? line : split.before + replaced + split.after;
  });
  return lines.join("\n");
}

/** Les textes des commentaires d'un script, dans l'ordre (sans les commentaires sans lettre). */
export function codeComments(code: string): string[] {
  const out: string[] = [];
  mapComments(code, (text) => {
    out.push(text);
    return undefined;
  });
  return out;
}

/** Le même script, ses commentaires traduits par `translations` (texte français → texte traduit). Un commentaire
 *  absent de la table reste tel quel. */
export function translateCodeComments(code: string, translations: Readonly<Record<string, string>>): string {
  return mapComments(code, (text) => (Object.prototype.hasOwnProperty.call(translations, text) ? translations[text] : undefined));
}
