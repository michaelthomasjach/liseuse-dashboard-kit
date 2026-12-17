import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { InfoText } from "./components/InfoText";
import { parseInfoText, parseInline } from "./components/infoTextSyntax";
import { INDICATOR_DESCRIPTIONS, VOLUME_DESCRIPTION } from "./indicatorDescriptions";
import { INDICATOR_DESCRIPTIONS_EN, VOLUME_DESCRIPTION_EN } from "./indicatorDescriptions.en";
import { DRAWING_TOOL_DESCRIPTIONS } from "./drawingDescriptions";
import { isSvgDescriptionIllustration } from "./components/descriptionIllustration";
import { DIAGRAM_SHOT_IMAGES } from "./diagrams/diagramShotImages";
import { DIAGRAM_SHOT_IMAGES_DARK } from "./diagrams/diagramShotImagesDark";

// Le moteur des explications (fenêtre « ? » d'un indicateur, page d'aide, volet du sélecteur). Bug corrigé : un titre
// `### Une tendance en cours` s'affichait avec ses trois dièses, une liste numérotée se fondait en un seul paragraphe,
// et `**gras avec *un terme***` laissait des astérisques à l'écran.

const html = (text: string, withImages = false) =>
  renderToStaticMarkup(
    <InfoText renderIllustration={withImages ? (id, caption) => <figure data-id={id}>{caption}</figure> : undefined}>{text}</InfoText>,
  );

describe("InfoText : titres", () => {
  it("rend ##, ### et #### en titres, sans leurs dièses", () => {
    const out = html("## Les bases\n\n### Une tendance en cours\n\n#### Petit titre");
    expect(out).toContain('<h3 class="lq-info-text__heading">Les bases</h3>');
    expect(out).toContain('<h4 class="lq-info-text__subheading">Une tendance en cours</h4>');
    expect(out).toContain('<h5 class="lq-info-text__minor-heading">Petit titre</h5>');
    expect(out).not.toContain("#");
  });

  it("garde un dièse qui n'ouvre pas un titre", () => {
    expect(html("Le #1 du marché")).toContain("Le #1 du marché");
  });
});

describe("InfoText : texte", () => {
  it("gras, italique, code", () => {
    const out = html("**gras** puis *terme* et `code`");
    expect(out).toContain("<strong>gras</strong> puis <em>terme</em> et <code>code</code>");
  });

  it("italique imbriqué dans le gras, y compris collé à la fermeture", () => {
    expect(html("**Le RSI (*Relative Strength Index*, indice) est un oscillateur.**")).toContain(
      "<strong>Le RSI (<em>Relative Strength Index</em>, indice) est un oscillateur.</strong>",
    );
    expect(html("**gras avec *un terme***")).toContain("<strong>gras avec <em>un terme</em></strong>");
  });

  it("souligné ++…++", () => {
    expect(html("un mot ++important++ ici")).toContain('<u class="lq-info-text__underline">important</u>');
  });

  it("couleurs sémantiques [texte]{.ton}, jeu fermé", () => {
    const out = html("[hausse]{.up} [baisse]{.down} [attention]{.warn} [clé]{.accent} [aparté]{.muted}");
    for (const tone of ["up", "down", "warn", "accent", "muted"]) expect(out).toContain(`lq-info-text__tone--${tone}`);
    // Une couleur libre n'est pas une couleur : le texte reste tel quel.
    expect(html("[rouge]{.red}")).toContain("[rouge]{.red}");
    expect(html("[sous **38,2**]{.up}")).toContain('<span class="lq-info-text__tone lq-info-text__tone--up">sous <strong>38,2</strong></span>');
  });

  it("une marque jamais refermée, ou une étoile de calcul, reste du texte", () => {
    expect(parseInline("2 * 3 = 6")).toEqual(["2 * 3 = 6"]);
    expect(parseInline("**pas fermé")).toEqual(["**pas fermé"]);
    expect(parseInline("C++ et ++")).toEqual(["C++ et ++"]);
  });
});

describe("InfoText : listes", () => {
  it("puces, numérotées, et un niveau d'imbrication", () => {
    const out = html("- un\n- deux\n  - deux a\n  - deux b\n- trois\n\n1. premier\n2. second");
    expect(out).toContain('<ul class="lq-info-text__list"><li>un</li><li>deux<ul class="lq-info-text__list"><li>deux a</li><li>deux b</li></ul></li><li>trois</li></ul>');
    expect(out).toContain('<ol class="lq-info-text__list lq-info-text__list--ordered"><li>premier</li><li>second</li></ol>');
  });

  it("une liste numérotée qui ne commence pas à 1 garde son numéro", () => {
    expect(html("3. trois\n4. quatre")).toContain('start="3"');
  });

  it("une liste numérotée sous un paragraphe n'est plus fondue dans le paragraphe", () => {
    const blocks = parseInfoText("Les étapes :\n1. **Score.** Texte.\n2. Suite.");
    expect(blocks.map((b) => b.type)).toEqual(["paragraph", "list"]);
  });
});

describe("InfoText : illustrations et mise en page", () => {
  it("illustration rendue quand un moteur d'images est fourni, omise sinon", () => {
    const text = "Avant.\n\n[[illustration:example-chop-uptrend|Légende]]\n\nAprès.";
    expect(html(text, true)).toContain('<figure data-id="example-chop-uptrend">Légende</figure>');
    expect(html(text)).not.toContain("illustration");
    expect(html(text)).not.toContain("figure");
  });

  it("encadré :::note / :::warn / :::up / :::down, avec titre facultatif", () => {
    const out = html(":::note À retenir\nLe CHOP ne donne **pas** de direction.\n:::\n\n:::warn\nAttention.\n:::");
    expect(out).toContain('<aside class="lq-info-text__callout lq-info-text__callout--note"><p class="lq-info-text__callout-title">À retenir</p><p class="lq-info-text__paragraph">Le CHOP ne donne <strong>pas</strong> de direction.</p></aside>');
    expect(out).toContain("lq-info-text__callout--warn");
    expect(html(":::up\nx\n:::")).toContain("lq-info-text__callout--up");
    expect(html(":::down\nx\n:::")).toContain("lq-info-text__callout--down");
  });

  it("deux colonnes séparées par |||, encadrés imbriqués compris", () => {
    const blocks = parseInfoText(":::columns\n:::up Tendance\nSous 38,2.\n:::\n|||\n:::warn Range\nAu-dessus de 61,8.\n:::\n:::");
    expect(blocks).toHaveLength(1);
    const columns = blocks[0];
    expect(columns.type).toBe("columns");
    if (columns.type !== "columns") return;
    expect(columns.columns).toHaveLength(2);
    expect(columns.columns[0][0]).toMatchObject({ type: "callout", tone: "up" });
    expect(columns.columns[1][0]).toMatchObject({ type: "callout", tone: "warn" });
    expect(html(":::columns\nA\n|||\nB\n:::")).toContain('<div class="lq-info-text__columns"><div class="lq-info-text__column"><p class="lq-info-text__paragraph">A</p></div><div class="lq-info-text__column"><p class="lq-info-text__paragraph">B</p></div></div>');
  });

  it("texte et image côte à côte (:::side), image à gauche avec :::side left", () => {
    const text = ":::side\nLe texte.\n\n[[illustration:example-rsi-range|Range]]\n:::";
    const out = html(text, true);
    expect(out).toContain('class="lq-info-text__side lq-info-text__side--media-right"');
    expect(out.indexOf("Le texte.")).toBeLessThan(out.indexOf("example-rsi-range"));
    expect(html(text.replace(":::side", ":::side left"), true)).toContain("lq-info-text__side--media-left");
    // Sans images (volet d'aperçu) : le texte seul, sans grille.
    expect(html(text)).not.toContain("lq-info-text__side");
    expect(html(text)).toContain("Le texte.");
  });

  it("un bloc inconnu ou une balise orpheline ne s'affiche pas brute", () => {
    expect(html(":::inconnu\ncontenu\n:::")).toContain("contenu");
    expect(html(":::inconnu\ncontenu\n:::")).not.toContain(":::");
    expect(html("texte\n:::\n|||")).not.toMatch(/:::|\|\|\|/);
  });
});

describe("descriptions : rien de brut à l'écran", () => {
  const all: [string, string][] = [
    ["volume", VOLUME_DESCRIPTION],
    ["volume en", VOLUME_DESCRIPTION_EN],
    ...Object.entries(INDICATOR_DESCRIPTIONS).map(([k, v]) => [k, v!] as [string, string]),
    ...Object.entries(INDICATOR_DESCRIPTIONS_EN).map(([k, v]) => [`${k} en`, v!] as [string, string]),
    ...Object.entries(DRAWING_TOOL_DESCRIPTIONS).map(([k, v]) => [`dessin ${k}`, v!] as [string, string]),
  ];

  it("aucune description ne laisse de dièse de titre, d'étoile, de balise ::: ou de [[illustration à l'écran", () => {
    for (const [name, text] of all) {
      const out = html(text, true).replace(/<[^>]+>/g, " ");
      expect(out, name).not.toMatch(/(^|\s)#{2,4}\s/);
      expect(out, name).not.toMatch(/\*\*|(^|\s)\*\S|\S\*(\s|$)/);
      expect(out, name).not.toContain(":::");
      expect(out, name).not.toContain("[[illustration");
      expect(out, name).not.toMatch(/\]\{\./);
      expect(out, name).not.toContain("++");
      expect(out, name).not.toContain("|||");
    }
  });

  it("chaque ligne qui ressemble à un titre, une balise ou une liste est bien lue comme telle (source)", () => {
    for (const [name, text] of all) {
      // Un titre `### ` en début de ligne doit devenir un titre : jamais de paragraphe qui commence par des dièses.
      const paragraphs = parseInfoText(text).flatMap(function flat(b): string[] {
        if (b.type === "paragraph") return [b.content.map((n) => (typeof n === "string" ? n : "")).join("")];
        if (b.type === "callout" || b.type === "side") return b.blocks.flatMap(flat);
        if (b.type === "columns") return b.columns.flat().flatMap(flat);
        return [];
      });
      for (const p of paragraphs) expect(p, name).not.toMatch(/^#{1,6}\s|^:::|^\|\|\|$/);
      // Gras : un nombre pair de `**` dans la source (aucun gras ouvert jamais refermé).
      expect((text.match(/\*\*/g) ?? []).length % 2, `${name} : ** non refermé`).toBe(0);
    }
  });

  it("chaque illustration citée existe (capture jour/nuit ou schéma)", () => {
    for (const [name, text] of all) {
      for (const m of text.matchAll(/\[\[illustration:([\w-]+)\|/g)) {
        const id = m[1];
        expect(isSvgDescriptionIllustration(id) || (id in DIAGRAM_SHOT_IMAGES && id in DIAGRAM_SHOT_IMAGES_DARK), `${name} : ${id}`).toBe(true);
      }
    }
  });
});
