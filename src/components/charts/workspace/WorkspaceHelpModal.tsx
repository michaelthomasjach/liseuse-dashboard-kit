import { useState } from "react";
import { version } from "../../../../package.json";
import { Modal } from "../../primitives/Modal";
import { Tabs } from "../../primitives/Tabs";
import { ShortcutsPanel } from "../candlestick/components/ShortcutsPanel";
import { SketchHelpContent } from "../candlestick/components/SketchHelpModal";
import { uiTable, uiText } from "../candlestick/uiText";

/** Les onglets de l'aide : les fonctionnalités de l'espace de travail, et tous les raccourcis du kit. */
export type WorkspaceHelpTab = "features" | "shortcuts" | "sketch";

const helpTabs = () => [
  { id: "features", label: uiText("Fonctionnalités", "Features", "Funciones") },
  { id: "shortcuts", label: uiText("Raccourcis", "Shortcuts", "Atajos") },
  { id: "sketch", label: uiText("Dessin à main levée", "Freehand drawing", "Dibujo a mano alzada") },
];

/** One entry per global feature the rail's own "?" button explains, in the order they read most
 *  naturally (layout, then focus, then protection) rather than the order their own buttons sit in
 *  the rail. */
const helpItems = (): { title: string; description: string }[] =>
  uiTable({
    fr: HELP_ITEMS_FR,
    en: [
      { title: "Window layout", description: "Shows 1 to 8 charts at once, side by side, stacked, or one large next to several small ones: pick the layout from the icon list in the rail." },
      { title: "Active window focus", description: "With several charts on screen, enlarges the hovered one so it fills the whole grid — the others stay open underneath, just hidden. Click again to restore the layout." },
      { title: "Workspace full screen", description: "Puts the whole workspace (grid, watchlist and alerts included) in full screen." },
      { title: "Linked charts", description: "Syncs the cursor (hover) across charts of the same group, and their displayed period: moving or zooming one shows the same dates on the others, whose price scale adjusts to keep prices visible." },
      { title: "Script editor", description: "Opens the workspace's shared script editor — a script picks which panel it runs on. Only visible if this ChartWorkspace enabled the `scripting` prop." },
      { title: "Lock", description: "Holding a press on the grid for three seconds locks it: it fades and is protected from any interaction, and a padlock cursor appears on hover. The same press unlocks it. After one second, a gauge and a padlock appear in the middle to show progress — releasing or sliding your finger before the end cancels. The gesture does nothing while a drawing tool is active, so it is not confused with placing a point." },
    ],
    es: [
      { title: "Disposición de ventanas", description: "Muestra de 1 a 8 gráficos a la vez, lado a lado, uno encima de otro, o uno grande junto a varios pequeños: elija la disposición en la lista de iconos del riel." },
      { title: "Enfoque de la ventana activa", description: "Con varios gráficos en pantalla, amplía el que está bajo el cursor para que ocupe toda la cuadrícula — los demás siguen abiertos debajo, solo ocultos. Volver a hacer clic restaura la disposición." },
      { title: "Pantalla completa del espacio de trabajo", description: "Pasa todo el espacio de trabajo (cuadrícula, lista de seguimiento y alertas incluidas) a pantalla completa." },
      { title: "Gráficos vinculados", description: "Sincroniza el cursor (al pasar) entre los gráficos de un mismo grupo, y su periodo mostrado: mover o ampliar uno muestra las mismas fechas en los demás, cuya escala de precios se ajusta para mantener visibles las cotizaciones." },
      { title: "Editor de scripts", description: "Abre el editor de scripts compartido del espacio de trabajo — un script elige en qué panel se ejecuta. Visible solo si este ChartWorkspace activó la prop `scripting`." },
      { title: "Bloqueo", description: "Mantener pulsada la cuadrícula tres segundos la bloquea: se atenúa y queda protegida contra cualquier interacción, y aparece un cursor en forma de candado al pasar. La misma pulsación la desbloquea. Tras un segundo, aparecen en el centro un indicador y un candado para mostrar el progreso — soltar o deslizar el dedo antes del final cancela. El gesto no tiene efecto mientras una herramienta de dibujo está activa, para no confundirse con la colocación de un punto." },
    ],
  });

const HELP_ITEMS_FR: { title: string; description: string }[] = [
  {
    title: "Disposition des fenêtres",
    description:
      "Affiche de 1 à 8 graphiques à la fois, côte à côte, les uns au-dessus des autres, ou un grand à côté de plusieurs petits : choisissez la disposition dans la liste à icônes du rail.",
  },
  {
    title: "Focus fenêtre active",
    description: "Une fois plusieurs graphiques affichés, agrandit celui survolé pour qu'il occupe toute la grille — les autres restent ouverts en dessous, juste masqués. Recliquer restaure la disposition.",
  },
  { title: "Plein écran de l'espace de travail", description: "Fait passer l'ensemble de l'espace de travail (grille, liste de surveillance et alertes comprises) en plein écran." },
  {
    title: "Graphiques liés",
    description:
      "Synchronise le curseur (survol) entre plusieurs graphiques d'un même groupe, et leur période affichée : déplacer ou zoomer l'un d'eux montre les mêmes dates sur les autres, dont l'échelle des prix s'ajuste pour garder les cours visibles.",
  },
  {
    title: "Éditeur de script",
    description:
      "Ouvre l'éditeur de script partagé de l'espace de travail — un script y choisit sur quel panneau s'exécuter. Visible uniquement si ce ChartWorkspace a activé la prop `scripting`.",
  },
  {
    title: "Verrouillage",
    description:
      "Clic droit sur le graphique, « Verrouiller le graphique » : la grille s'estompe et devient protégée contre toute interaction, un curseur en forme de cadenas apparaît au survol. Le bouton « Déverrouiller » en haut de la grille, ou la même entrée du clic droit, la déverrouille.",
  },
];

export interface WorkspaceHelpModalProps {
  /** Starts the guided tour and closes this modal. Optional: a host embedding the help on its own
   *  has no tour to start. */
  onStartTour?: () => void;
  open: boolean;
  onClose: () => void;
  /** Onglet affiché (contrôlé) ; sans lui, l'aide s'ouvre sur « Fonctionnalités » et garde son propre onglet. */
  tab?: WorkspaceHelpTab;
  onTabChange?: (tab: WorkspaceHelpTab) => void;
}

/** What every workspace-wide control does, in words — reached from the rail's own "?" button.
 *
 *  A component of its own because it is almost entirely copy: nineteen lines of French prose that
 *  have to be kept true as the rail changes, and that have no business being read past on the way
 *  to the workspace's actual logic. */
export function WorkspaceHelpModal({ open, onClose, onStartTour, tab, onTabChange }: WorkspaceHelpModalProps) {
  const [ownTab, setOwnTab] = useState<WorkspaceHelpTab>("features");
  if (!open) return null;
  const current = tab ?? ownTab;
  const changeTab = (id: string) => {
    setOwnTab(id as WorkspaceHelpTab);
    onTabChange?.(id as WorkspaceHelpTab);
  };
  return (
    <Modal open onClose={onClose} title={uiText("Fonctionnalités de l'espace de travail", "Workspace features", "Funciones del espacio de trabajo")} size={current === "features" ? "default" : "wide"} footer={null}>
      <Tabs items={helpTabs()} value={current} onChange={changeTab} className="lq-chart-workspace__help-tabs" />
      {current === "shortcuts" ? (
        <ShortcutsPanel autoFocusSearch />
      ) : current === "sketch" ? (
        <SketchHelpContent />
      ) : (
        <>
      {/* First, above the list, because it is the shorter road to the same answer: the tour walks
          to each thing and names it in place, which beats reading about it here and then hunting
          for it. The list stays for the reader who would rather scan than be walked. */}
      {onStartTour !== undefined && (
        <button type="button" className="lq-chart-workspace__help-tour" onClick={onStartTour}>
          {uiText("Relancer la visite guidée", "Restart the guided tour", "Volver a iniciar la visita guiada")}
        </button>
      )}
      <div className="lq-chart-workspace__help-list">
        {helpItems().map((item) => (
          <div className="lq-chart-workspace__help-item" key={item.title}>
            <p className="lq-chart-workspace__help-item-title">{item.title}</p>
            <p className="lq-chart__indicator-info-text">{item.description}</p>
          </div>
        ))}
      </div>
        </>
      )}
      {/* Which build of the kit is actually running, read straight from package.json rather than
       *  stamped in by a release step — Vite turns the JSON into named exports, so the bundle gets
       *  the one string and not the whole manifest (the same import .storybook/manager.ts already
       *  makes for the sidebar). Bottom of the help modal because that is where someone goes when
       *  something doesn't behave as described here, and the first useful thing to report back is
       *  the version they are on. */}
      <p className="lq-chart-workspace__help-version">liseuse-dashboard-kit · v{version}</p>
    </Modal>
  );
}
