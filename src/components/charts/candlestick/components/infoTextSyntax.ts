/** Le petit dialecte des explications (descriptions d'indicateurs, d'outils de dessin), lu en arbre.
 *
 *  Écrit à la main plutôt qu'avec une bibliothèque markdown, pour le poids du bundle principal : ces
 *  textes sont écrits dans ce dépôt, jamais fournis par un appelant, et n'ont besoin que de ce qui suit.
 *
 *  ## Blocs (une ligne vide sépare deux blocs)
 *
 *  - `## Titre` : une partie ; `### Titre` : un cas dans une partie ; `#### Titre` : un petit titre, celui
 *    qu'on met dans un encadré ou une colonne (la page d'aide découpe les descriptions à `## ` et `### `,
 *    jamais à `#### `) ;
 *  - `- élément` (ou `* élément`) : liste à puces ; `1. élément` : liste numérotée ; une ligne indentée de deux
 *    espaces ou plus sous un élément ouvre une sous-liste (un niveau) ;
 *  - `[[illustration:identifiant|Légende]]`, seul sur sa ligne : une capture d'exemple ou un schéma ;
 *  - `:::note Titre facultatif` … `:::` : encadré « à retenir », fond teinté de la couleur d'accent ;
 *    `:::warn`, `:::up`, `:::down` : le même encadré teinté attention, hausse ou baisse ;
 *  - `:::columns` … `|||` … `:::` : deux blocs côte à côte (`|||` seul sur sa ligne sépare les colonnes) ;
 *  - `:::side` … `:::` : le texte à gauche, la première illustration du bloc à droite (`:::side left` : l'image
 *    à gauche).
 *
 *  Les colonnes et le côte à côte repassent sur une colonne quand la fenêtre est étroite. Un bloc `:::` peut en
 *  contenir un autre (un encadré dans une colonne), mais jamais un titre `## ` ou `### `.
 *
 *  ## Dans le texte
 *
 *  `**gras**` (l'emphase), `*italique*` (un terme qu'on nomme), `++souligné++` (une emphase rare, jamais
 *  décorative), `` `code` ``, et `[texte]{.up}` pour colorer : `.up` haussier, `.down` baissier, `.warn` attention,
 *  `.accent` une valeur clé, `.muted` un aparté atténué. Les marques s'imbriquent (`**gras avec *italique***`
 *  n'est pas prévu, mais `**gras avec *un terme* dedans**` l'est). */

export type InfoTone = "up" | "down" | "warn" | "accent" | "muted";
export type CalloutTone = "note" | "warn" | "up" | "down";

export type InfoInline =
  | string
  | { type: "strong" | "em" | "underline"; children: InfoInline[] }
  | { type: "code"; text: string }
  | { type: "tone"; tone: InfoTone; children: InfoInline[] };

export interface InfoListItem {
  content: InfoInline[];
  children: InfoList | null;
}

export interface InfoList {
  type: "list";
  ordered: boolean;
  start: number;
  items: InfoListItem[];
}

export type InfoBlock =
  | { type: "paragraph"; content: InfoInline[] }
  | { type: "heading"; level: 2 | 3 | 4; content: InfoInline[] }
  | InfoList
  | { type: "illustration"; id: string; caption: string }
  | { type: "callout"; tone: CalloutTone; title: InfoInline[] | null; blocks: InfoBlock[] }
  | { type: "columns"; columns: InfoBlock[][] }
  | { type: "side"; mediaSide: "left" | "right"; blocks: InfoBlock[]; media: InfoBlock | null };

const TONES: readonly InfoTone[] = ["up", "down", "warn", "accent", "muted"];
const CALLOUTS: readonly CalloutTone[] = ["note", "warn", "up", "down"];

const TONE_SPAN = /^\[([^\[\]]+)\]\{\.([a-z]+)\}/;

/** Le texte d'une ligne (ou d'un paragraphe) en éléments. Une marque jamais refermée reste du texte. */
export function parseInline(text: string): InfoInline[] {
  const out: InfoInline[] = [];
  let buffer = "";
  const pushText = () => {
    if (buffer) out.push(buffer);
    buffer = "";
  };
  let i = 0;
  while (i < text.length) {
    const rest = text.slice(i);
    if (rest.startsWith("`")) {
      const end = text.indexOf("`", i + 1);
      if (end > i + 1) {
        pushText();
        out.push({ type: "code", text: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (rest.startsWith("**")) {
      const end = findClose(text, i + 2, "**");
      if (end > i + 2) {
        pushText();
        out.push({ type: "strong", children: parseInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    // `++` : comme l'italique, il touche le mot qu'il souligne (`C++` reste du texte).
    if (rest.startsWith("++") && /\S/.test(rest.charAt(2))) {
      const end = findClose(text, i + 2, "++");
      if (end > i + 2) {
        pushText();
        out.push({ type: "underline", children: parseInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    // `*` seul : il ouvre un italique s'il touche un mot (`2 * 3` reste un calcul) ; la fermeture est la prochaine
    // `*` qui n'est pas la moitié d'un `**`.
    if (rest.startsWith("*") && !rest.startsWith("**") && /\S/.test(rest.charAt(1))) {
      const end = findSingleStar(text, i + 1);
      if (end > i + 1) {
        pushText();
        out.push({ type: "em", children: parseInline(text.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    if (rest.startsWith("[")) {
      const match = TONE_SPAN.exec(rest);
      if (match && (TONES as readonly string[]).includes(match[2])) {
        pushText();
        out.push({ type: "tone", tone: match[2] as InfoTone, children: parseInline(match[1]) });
        i += match[0].length;
        continue;
      }
    }
    buffer += text.charAt(i);
    i += 1;
  }
  pushText();
  return out;
}

/** La fermeture d'un marqueur double (`**`, `++`), en sautant ce qu'un italique ou un code imbriqué contient. */
function findClose(text: string, from: number, marker: string): number {
  let i = from;
  while (i < text.length) {
    if (text.startsWith("`", i)) {
      const end = text.indexOf("`", i + 1);
      if (end > i) {
        i = end + 1;
        continue;
      }
    }
    if (text.startsWith(marker, i)) {
      // `***` en fin de gras (`**gras *terme***`) : l'italique imbriqué prend la première étoile.
      if (marker === "**" && text.charAt(i + 2) === "*") {
        i += 1;
        continue;
      }
      if (marker === "++" && /\s/.test(text.charAt(i - 1))) {
        i += 2;
        continue;
      }
      return i;
    }
    i += 1;
  }
  return -1;
}

function findSingleStar(text: string, from: number): number {
  for (let i = from; i < text.length; i += 1) {
    if (text.charAt(i) !== "*") continue;
    if (text.charAt(i + 1) === "*") {
      // `**` à l'intérieur d'un italique : un gras imbriqué, qu'on saute en entier.
      const end = text.indexOf("**", i + 2);
      if (end < 0) return -1;
      i = end + 1;
      continue;
    }
    if (/\s/.test(text.charAt(i - 1))) continue;
    return i;
  }
  return -1;
}

const HEADING = /^(#{2,4}) (.*)$/;
const BULLET = /^[-*] (.*)$/;
const ORDERED = /^(\d+)[.)] (.*)$/;
const ILLUSTRATION = /^\[\[illustration:([\w-]+)(?:\|([^\]]*))?\]\]$/;
const OPEN = /^:::([a-z]+)(?:\s+(.*))?$/;
const CLOSE = /^:::\s*$/;
const COLUMN_BREAK = /^\|\|\|\s*$/;

const indentOf = (line: string): number => line.length - line.trimStart().length;

/** Le texte entier en blocs. */
export function parseInfoText(source: string): InfoBlock[] {
  return parseBlocks(source.split("\n"));
}

function parseBlocks(lines: string[]): InfoBlock[] {
  const blocks: InfoBlock[] = [];
  let paragraph: string[] = [];
  let list: { root: InfoList; nested: InfoList | null } | null = null;

  const flushParagraph = () => {
    if (paragraph.length) blocks.push({ type: "paragraph", content: parseInline(paragraph.join(" ")) });
    paragraph = [];
  };
  const flushList = () => {
    if (list) blocks.push(list.root);
    list = null;
  };
  const flush = () => {
    flushParagraph();
    flushList();
  };

  for (let index = 0; index < lines.length; index += 1) {
    const raw = lines[index];
    const line = raw.trim();
    if (line === "") {
      flush();
      continue;
    }

    const open = OPEN.exec(line);
    if (open) {
      flush();
      const end = matchingClose(lines, index);
      const inner = lines.slice(index + 1, end);
      const block = containerBlock(open[1], open[2]?.trim() ?? "", inner);
      if (block) blocks.push(block);
      else blocks.push(...parseBlocks(inner));
      index = end;
      continue;
    }
    // Une fermeture ou un séparateur de colonnes orphelin : rien plutôt que la balise brute.
    if (CLOSE.test(line) || COLUMN_BREAK.test(line)) {
      flush();
      continue;
    }

    const illustration = ILLUSTRATION.exec(line);
    if (illustration) {
      flush();
      blocks.push({ type: "illustration", id: illustration[1], caption: illustration[2]?.trim() ?? "" });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      blocks.push({ type: "heading", level: heading[1].length as 2 | 3 | 4, content: parseInline(heading[2]) });
      continue;
    }

    const bullet = BULLET.exec(line);
    const ordered = bullet ? null : ORDERED.exec(line);
    if (bullet || ordered) {
      flushParagraph();
      const text = bullet ? bullet[1] : ordered![2];
      const item: InfoListItem = { content: parseInline(text), children: null };
      const kind = { ordered: !!ordered, start: ordered ? Number(ordered[1]) : 1 };
      const current = list as { root: InfoList; nested: InfoList | null } | null;
      if (current && indentOf(raw) >= 2 && current.root.items.length) {
        const parent = current.root.items[current.root.items.length - 1];
        if (!parent.children) parent.children = { type: "list", ...kind, items: [] };
        parent.children.items.push(item);
        current.nested = parent.children;
        continue;
      }
      if (current && current.root.ordered !== kind.ordered) flushList();
      if (!list) list = { root: { type: "list", ...kind, items: [] }, nested: null };
      (list as { root: InfoList }).root.items.push(item);
      (list as { nested: InfoList | null }).nested = null;
      continue;
    }

    // Une ligne indentée sous un élément de liste le prolonge.
    const current = list as { root: InfoList; nested: InfoList | null } | null;
    if (current && indentOf(raw) >= 2) {
      const target = current.nested ?? current.root;
      const last = target.items[target.items.length - 1];
      last.content.push(" ", ...parseInline(line));
      continue;
    }

    flushList();
    paragraph.push(line);
  }
  flush();
  return blocks;
}

/** L'indice de la ligne `:::` qui ferme le bloc ouvert à `start` (la dernière ligne si elle manque). */
function matchingClose(lines: string[], start: number): number {
  let depth = 0;
  for (let i = start; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (OPEN.test(line)) depth += 1;
    else if (CLOSE.test(line)) {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return lines.length;
}

/** Les lignes d'un bloc coupées à ses `|||` de premier niveau (pas ceux d'un bloc imbriqué). */
function splitColumns(lines: string[]): string[][] {
  const columns: string[][] = [[]];
  let depth = 0;
  for (const raw of lines) {
    const line = raw.trim();
    if (OPEN.test(line)) depth += 1;
    else if (CLOSE.test(line)) depth -= 1;
    else if (depth === 0 && COLUMN_BREAK.test(line)) {
      columns.push([]);
      continue;
    }
    columns[columns.length - 1].push(raw);
  }
  return columns;
}

function containerBlock(name: string, args: string, inner: string[]): InfoBlock | null {
  if ((CALLOUTS as readonly string[]).includes(name)) {
    return { type: "callout", tone: name as CalloutTone, title: args ? parseInline(args) : null, blocks: parseBlocks(inner) };
  }
  if (name === "columns") {
    return { type: "columns", columns: splitColumns(inner).map(parseBlocks).filter((column) => column.length > 0) };
  }
  if (name === "side") {
    const blocks = parseBlocks(inner);
    const at = blocks.findIndex((block) => block.type === "illustration");
    const media = at < 0 ? null : blocks[at];
    return { type: "side", mediaSide: args === "left" ? "left" : "right", blocks: blocks.filter((_, i) => i !== at), media };
  }
  // Nom inconnu : son contenu, sans la balise.
  return null;
}
