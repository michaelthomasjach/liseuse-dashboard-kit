import type { ReactNode } from "react";
import { parseInfoText, type InfoBlock, type InfoInline, type InfoList } from "./infoTextSyntax";
import "./InfoText.css";

export type { InfoBlock, InfoInline } from "./infoTextSyntax";

/** Rend une illustration `[[illustration:id|Légende]]` ; sans elle, les illustrations ne s'affichent pas. */
export type InfoIllustrationRenderer = (id: string, caption: string) => ReactNode;

export interface InfoTextProps {
  /** L'explication, dans le petit dialecte de cette bibliothèque (voir `infoTextSyntax.ts`) : titres `##` / `###` /
   *  `####`, listes à puces, numérotées et imbriquées, `**gras**`, `*italique*`, `++souligné++`, `` `code` ``,
   *  couleurs `[texte]{.up}` (`up`, `down`, `warn`, `accent`, `muted`), encadrés `:::note` / `:::warn` / `:::up` /
   *  `:::down`, deux colonnes `:::columns` (séparées par `|||`), texte et image côte à côte `:::side`, et
   *  illustrations `[[illustration:id|Légende]]`. */
  children: string;
  /** Rend les illustrations (fenêtre d'explication, page d'aide). Sans lui (volet d'aperçu du sélecteur, bulles),
   *  elles sont omises et un bloc `:::side` ne garde que son texte. */
  renderIllustration?: InfoIllustrationRenderer;
}

function inlineNodes(nodes: InfoInline[], key: string): ReactNode[] {
  return nodes.map((node, i) => {
    const k = `${key}-${i}`;
    if (typeof node === "string") return node;
    switch (node.type) {
      case "strong":
        return <strong key={k}>{inlineNodes(node.children, k)}</strong>;
      case "em":
        return <em key={k}>{inlineNodes(node.children, k)}</em>;
      case "underline":
        return (
          <u key={k} className="lq-info-text__underline">
            {inlineNodes(node.children, k)}
          </u>
        );
      case "code":
        return <code key={k}>{node.text}</code>;
      case "tone":
        return (
          <span key={k} className={`lq-info-text__tone lq-info-text__tone--${node.tone}`}>
            {inlineNodes(node.children, k)}
          </span>
        );
    }
  });
}

function ListBlock({ list, path }: { list: InfoList; path: string }) {
  const items = list.items.map((item, i) => (
    <li key={i}>
      {inlineNodes(item.content, `${path}-${i}`)}
      {item.children && <ListBlock list={item.children} path={`${path}-${i}`} />}
    </li>
  ));
  return list.ordered ? (
    <ol className="lq-info-text__list lq-info-text__list--ordered" start={list.start === 1 ? undefined : list.start}>
      {items}
    </ol>
  ) : (
    <ul className="lq-info-text__list">{items}</ul>
  );
}

function renderBlocks(blocks: InfoBlock[], path: string, renderIllustration: InfoIllustrationRenderer | undefined): ReactNode[] {
  const out: ReactNode[] = [];
  blocks.forEach((block, i) => {
    const key = `${path}.${i}`;
    switch (block.type) {
      case "paragraph":
        out.push(
          <p key={key} className="lq-info-text__paragraph">
            {inlineNodes(block.content, key)}
          </p>,
        );
        return;
      case "heading": {
        const Tag = block.level === 2 ? "h3" : block.level === 3 ? "h4" : "h5";
        const className = block.level === 2 ? "lq-info-text__heading" : block.level === 3 ? "lq-info-text__subheading" : "lq-info-text__minor-heading";
        out.push(
          <Tag key={key} className={className}>
            {inlineNodes(block.content, key)}
          </Tag>,
        );
        return;
      }
      case "list":
        out.push(<ListBlock key={key} list={block} path={key} />);
        return;
      case "illustration": {
        const node = renderIllustration?.(block.id, block.caption);
        if (node) out.push(<div key={key} className="lq-info-text__media">{node}</div>);
        return;
      }
      case "callout":
        out.push(
          <aside key={key} className={`lq-info-text__callout lq-info-text__callout--${block.tone}`}>
            {block.title && <p className="lq-info-text__callout-title">{inlineNodes(block.title, key)}</p>}
            {renderBlocks(block.blocks, key, renderIllustration)}
          </aside>,
        );
        return;
      case "columns":
        out.push(
          <div key={key} className="lq-info-text__layout">
            <div className="lq-info-text__columns">
              {block.columns.map((column, c) => (
                <div key={c} className="lq-info-text__column">
                  {renderBlocks(column, `${key}.${c}`, renderIllustration)}
                </div>
              ))}
            </div>
          </div>,
        );
        return;
      case "side": {
        const media = block.media && renderIllustration ? renderBlocks([block.media], `${key}.m`, renderIllustration) : [];
        const text = renderBlocks(block.blocks, `${key}.t`, renderIllustration);
        if (media.length === 0) {
          out.push(...text);
          return;
        }
        out.push(
          <div key={key} className="lq-info-text__layout">
            <div className={`lq-info-text__side lq-info-text__side--media-${block.mediaSide}`}>
              <div className="lq-info-text__column">{text}</div>
              <div className="lq-info-text__column lq-info-text__side-media">{media}</div>
            </div>
          </div>,
        );
        return;
      }
    }
  });
  return out;
}

/** Une explication, rendue en vrais paragraphes, titres, listes, encadrés et colonnes.
 *
 *  Ces textes sont lus par quelqu'un qui vient de cliquer sur un indicateur qu'il ne connaît pas et qui cherche
 *  d'abord la ligne qui répond à sa question : il parcourt avant de lire, ce qu'un pavé de texte interdit. La forme
 *  du texte fait partie de l'explication. */
export function InfoText({ children, renderIllustration }: InfoTextProps) {
  return <div className="lq-info-text">{renderBlocks(parseInfoText(children), "b", renderIllustration)}</div>;
}
