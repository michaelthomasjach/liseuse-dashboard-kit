import { DetachedWindow } from "../../components/DetachedWindow";
import { ScriptEditorWindow } from "./ScriptEditorWindow";
import { uiTable, uiText } from "../../uiText";

/** One thing the no-code canvas can be told to do, and how.
 *
 *  **Every keyboard shortcut the canvas gains must be added here.** That is the whole reason this
 *  list exists rather than living in a tooltip somewhere: a shortcut nobody can discover is a
 *  shortcut nobody has, and the `?` is the one place a reader will look for the answer. */
const SHORTCUTS: { keys: string; what: string }[] = [
  { keys: "Espace", what: "Recadre la vue sur tout le graphe — blocs et groupes compris." },
  { keys: "Molette", what: "Zoome et dézoome, centré sur le pointeur." },
  { keys: "Ctrl / ⌘ + molette", what: "La même chose : c'est ce qu'envoie un pincement sur pavé tactile." },
];

/** `SHORTCUTS` in English — same entries, same order. */
const SHORTCUTS_EN: { keys: string; what: string }[] = [
  { keys: "Space", what: "Fits the view to the whole graph — blocks and groups included." },
  { keys: "Wheel", what: "Zooms in and out, centred on the pointer." },
  { keys: "Ctrl / ⌘ + wheel", what: "The same thing: it is what a pinch on a touchpad sends." },
];

/** `GESTURES` in English — same entries, same order. */
const GESTURES_EN: { what: string; how: string }[] = [
  { what: "Move the view", how: "Drag the canvas background." },
  { what: "Move a block", how: "Drag the block." },
  { what: "Open a block's code", how: "Click the block without moving it." },
  { what: "Connect two blocks", how: "Drag from one block's output point to the other's input point." },
  { what: "Add a block", how: "Drag a card from the palette, or click it." },
  { what: "Add a group", how: "The “Group” button in the toolbar." },
  { what: "Edit a group", how: "Click the frame: title, colour and delete appear at the bottom." },
  { what: "Resize a group", how: "Drag the handle in its bottom-right corner, once the frame is selected." },
];

const GESTURES: { what: string; how: string }[] = [
  { what: "Déplacer la vue", how: "Glisser sur le fond du plan de travail." },
  { what: "Déplacer un bloc", how: "Glisser le bloc." },
  { what: "Ouvrir le code d'un bloc", how: "Cliquer le bloc sans le déplacer." },
  { what: "Relier deux blocs", how: "Glisser du point de sortie de l'un vers le point d'entrée de l'autre." },
  { what: "Ajouter un bloc", how: "Glisser une carte depuis la palette, ou cliquer dessus." },
  { what: "Ajouter un groupe", how: "Le bouton « Groupe » de la barre d'outils." },
  { what: "Modifier un groupe", how: "Cliquer le cadre : titre, couleur et suppression apparaissent en bas." },
  { what: "Redimensionner un groupe", how: "Glisser la poignée de son coin bas-droit, une fois le cadre sélectionné." },
];

export interface ScriptGraphHelpProps {
  open: boolean;
  onClose: () => void;
  /** The window the reader tore this off into, or null. */
  detachedWindow: Window | null;
  onDetach: () => void;
  onDetachedClose: () => void;
  themeSource: HTMLElement | null;
}

/** What the no-code canvas can do, and how to ask it — in a window that can be dragged out of the
 *  way or off into a browser window of its own.
 *
 *  A floating window rather than a modal, deliberately: the answer to "how do I resize a group" is
 *  useless while the thing it describes is behind a backdrop. `ScriptEditorWindow` is the library's
 *  floating-window primitive despite its name — draggable, resizable, portaled, and already able to
 *  render itself flat inside a detached browser window. */
export function ScriptGraphHelp({ open, onClose, detachedWindow, onDetach, onDetachedClose, themeSource }: ScriptGraphHelpProps) {
  if (!open) return null;
  const shortcuts = uiTable({ fr: SHORTCUTS, en: SHORTCUTS_EN });
  const gestures = uiTable({ fr: GESTURES, en: GESTURES_EN });
  const helpTitle = uiText("Aide du plan de travail", "Canvas help", "Ayuda del lienzo");

  const body = (
    <div className="lq-script-graph-help">
      <p className="lq-script-graph-help__lead">
        {uiText("Le plan de travail montre le script tel qu'il est écrit : chaque bloc est une cellule", "The canvas shows the script as it is written: each block is a", "El lienzo muestra el script tal como está escrito: cada bloque es una celda")}{" "}
        <code>@block</code>
        {uiText(", chaque flèche un ", " cell, each arrow an ", ", cada flecha un ")}
        <code>after</code>
        {uiText(
          ". Tout ce qui est fait ici est écrit dans le texte du script, et inversement — il n'y a pas de second format.",
          ". Everything done here is written into the script's text, and the other way round — there is no second format.",
          ". Todo lo que se hace aquí se escribe en el texto del script, y al revés — no hay un segundo formato.",
        )}
      </p>

      <h4 className="lq-script-graph-help__title">{uiText("Clavier", "Keyboard", "Teclado")}</h4>
      <dl className="lq-script-graph-help__list">
        {shortcuts.map((entry) => (
          <div key={entry.keys} className="lq-script-graph-help__row">
            <dt>
              <kbd>{entry.keys}</kbd>
            </dt>
            <dd>{entry.what}</dd>
          </div>
        ))}
      </dl>

      <h4 className="lq-script-graph-help__title">{uiText("Souris", "Mouse", "Ratón")}</h4>
      <dl className="lq-script-graph-help__list">
        {gestures.map((entry) => (
          <div key={entry.what} className="lq-script-graph-help__row">
            <dt>{entry.what}</dt>
            <dd>{entry.how}</dd>
          </div>
        ))}
      </dl>

      <h4 className="lq-script-graph-help__title">{uiText("Groupes", "Groups", "Grupos")}</h4>
      <p className="lq-script-graph-help__lead">
        {uiText("Un groupe est un cadre coloré posé ", "A group is a coloured frame placed ", "Un grupo es un marco de color colocado ")}
        <em>{uiText("derrière", "behind", "detrás de")}</em>
        {uiText(
          " les blocs. Il ne possède rien et ne capture rien : déplacer un bloc au travers ne l'y met pas, et supprimer le cadre ne supprime que le cadre. C'est ce qui permet d'en tracer un autour de n'importe quoi sans conséquence — il est là pour se lire, pas pour structurer. La structure, ce sont les flèches.",
          " the blocks. It owns nothing and captures nothing: dragging a block across it does not put the block inside, and deleting the frame deletes only the frame. That is what lets you draw one around anything without consequence — it is there to be read, not to structure. The structure is the arrows.",
          " los bloques. No posee nada ni captura nada: arrastrar un bloque a través no lo mete dentro, y borrar el marco solo borra el marco. Por eso se puede trazar uno alrededor de cualquier cosa sin consecuencias — está para leerse, no para estructurar. La estructura son las flechas.",
        )}
      </p>
    </div>
  );

  if (detachedWindow !== null) {
    return (
      <DetachedWindow target={detachedWindow} themeSource={themeSource} title={helpTitle} onClose={onDetachedClose} layout="page">
        {body}
      </DetachedWindow>
    );
  }

  return (
    <ScriptEditorWindow open onClose={onClose} title={helpTitle} onRequestDetach={onDetach}>
      {body}
    </ScriptEditorWindow>
  );
}
