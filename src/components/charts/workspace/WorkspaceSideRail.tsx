import { useRef, useState, type ReactNode } from "react";
import { WatchlistIcon, AlarmClockIcon, MaximizeIcon, MinimizeIcon, HelpIcon, CodeIcon, SparkleIcon, PlugIcon, CameraIcon } from "../../icons";
import { Popover } from "../../forms/Popover";
import { CHART_CAPTURE_ACTIONS, type ChartCaptureActionKind } from "../candlestick/captureChart";
import type { ChartWorkspaceSidePanelTab } from "./useWorkspaceSidePanelState";
import type { ChartWorkspaceGridLayout } from "./gridLayouts";
import { WorkspaceLayoutMenu } from "./WorkspaceLayoutMenu";
import { uiText } from "../candlestick/uiText";
import { TypingDots } from "../../feedback/TypingDots";

/** Noms accessibles des boutons du rail, dans la langue de l'interface (aussi lus par la visite guidée). */
export const railLabels = () => ({
  watchlist: uiText("Liste de surveillance", "Watchlist", "Lista de seguimiento"),
  alerts: uiText("Alertes", "Alerts", "Alertas"),
  scriptEditor: uiText("Éditeur de script", "Script editor", "Editor de scripts"),
  assistant: "Assistant",
  layout: uiText("Disposition des fenêtres", "Window layout", "Disposición de ventanas"),
});

/** Un bouton de l'application dans le rail de droite (au-dessus de l'aide). */
export interface WorkspaceRailAction {
  id: string;
  label: string;
  icon: ReactNode;
  onClick: () => void;
  /** Allumé (ex. connexion active). */
  active?: boolean;
}

export interface WorkspaceSideRailProps {
  hasWatchlists: boolean;
  hasAlerts: boolean;
  panelOpen: boolean;
  activeTab: ChartWorkspaceSidePanelTab;
  onToggleTab: (tab: ChartWorkspaceSidePanelTab) => void;
  scripting?: { editorOpen: boolean; setEditorOpen: (open: boolean) => void };
  /** Undefined when the workspace has no `ai` — the button then doesn't exist. */
  assistant?: { open: boolean; setOpen: (open: boolean) => void };
  /** Undefined when the workspace was given no `brokers` — the button then doesn't exist either.
   *  `connected` is only the count, which is all the rail needs to read as active. */
  broker?: { connected: number; onOpen: () => void };
  /** The grid's current layout, and what picking another one in the layout menu calls. */
  gridLayout: ChartWorkspaceGridLayout;
  onGridLayoutChange: (layout: ChartWorkspaceGridLayout) => void;
  workspaceFullscreen: boolean;
  onToggleWorkspaceFullscreen: () => void;
  /** Bouton plein écran de l'espace de travail ; absent quand la page l'affiche déjà en grand. Défaut true. */
  showFullscreenButton?: boolean;
  /** Appareil photo : capture du graphique au premier plan (télécharger, copier, ouvrir). */
  onCapture?: (action: ChartCaptureActionKind) => void;
  /** Boutons de l'application, juste au-dessus de l'aide. */
  actions?: WorkspaceRailAction[];
  /** Boutons de l'application juste sous l'appareil photo (ex. graphique collaboratif). */
  captureActions?: WorkspaceRailAction[];
  /** Panneaux de l'application (ex. discussion) : un bouton chacun, juste au-dessus de l'appareil photo. */
  appPanels?: { id: string; label: string; icon: ReactNode; badge?: number; live?: boolean; attention?: boolean; typing?: boolean }[];
  /** Boutons de l'application tout en bas du rail, sous l'aide (ex. fermer le graphique). */
  bottomActions?: WorkspaceRailAction[];
  onOpenHelp: () => void;
  /** L'aide est dans la barre d'état : pas de bouton dans le rail. */
  helpInStatusBar?: boolean;
  /** Alertes, disposition et capture sont dans la barre du haut de l'espace de travail : le rail ne les montre plus. */
  movedToTopBar?: boolean;
}

/** Appareil photo et son menu (télécharger, copier, ouvrir) : dans le rail, ou dans la barre du haut. */
export function CaptureMenuButton({ onCapture, className = "lq-chart__icon-button" }: { onCapture: (action: ChartCaptureActionKind) => void; className?: string }) {
  const [captureOpen, setCaptureOpen] = useState(false);
  const captureRef = useRef<HTMLButtonElement>(null);
  const captureLabel = uiText("Capturer le graphique", "Capture the chart", "Capturar el gráfico");
  return (
    <>
      <button
        ref={captureRef}
        type="button"
        className={[className, captureOpen && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
        onClick={() => setCaptureOpen((o) => !o)}
        aria-label={captureLabel}
        aria-haspopup="menu"
        aria-expanded={captureOpen}
        title={captureLabel}
      >
        <CameraIcon size={16} />
      </button>
      <Popover open={captureOpen} onClose={() => setCaptureOpen(false)} anchorRef={captureRef} placement="bottom">
        <div className="lq-chart__timeframe-menu" role="menu">
          {CHART_CAPTURE_ACTIONS.map(({ action, label }) => (
            <button
              key={action}
              type="button"
              role="menuitem"
              className="lq-chart__timeframe-option"
              onClick={() => {
                setCaptureOpen(false);
                onCapture(action);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </Popover>
    </>
  );
}

/** The vertical strip of icons down the workspace's right edge.
 *
 *  Always rendered on the desktop layout, even with no watchlists and no alerts: split-screen has
 *  no such prerequisite — laying out the grid works with any panel count, one included — so the
 *  rail has to exist for that button alone. Not rendered at all on the mobile layout, where
 *  watchlist/alerts move into the topbar and scripting/split-screen/fullscreen have no equivalent. */
export function WorkspaceSideRail({
  hasWatchlists,
  hasAlerts,
  panelOpen,
  activeTab,
  onToggleTab,
  scripting,
  assistant,
  broker,
  gridLayout,
  onGridLayoutChange,
  workspaceFullscreen,
  onToggleWorkspaceFullscreen,
  showFullscreenButton = true,
  onCapture,
  actions,
  captureActions,
  appPanels,
  bottomActions,
  onOpenHelp,
  helpInStatusBar = false,
  movedToTopBar = false,
}: WorkspaceSideRailProps) {
  const labels = railLabels();
  const brokerLabel = broker
    ? broker.connected > 0
      ? uiText(`Brokers (${broker.connected} connecté${broker.connected > 1 ? "s" : ""})`, `Brokers (${broker.connected} connected)`, `Brokers (${broker.connected} conectado${broker.connected > 1 ? "s" : ""})`)
      : uiText("Se connecter à un broker", "Connect to a broker", "Conectarse a un broker")
    : "";
  const fullscreenLabel = workspaceFullscreen
    ? uiText("Quitter le plein écran de l'espace de travail", "Exit workspace full screen", "Salir de la pantalla completa del espacio de trabajo")
    : uiText("Plein écran de l'espace de travail", "Workspace full screen", "Pantalla completa del espacio de trabajo");
  return (
    <div className="lq-chart-workspace__side-rail">
      {hasWatchlists && !movedToTopBar && (
        <button
          type="button"
          className={["lq-chart__icon-button", panelOpen && activeTab === "watchlist" && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={() => onToggleTab("watchlist")}
          aria-label={labels.watchlist}
          title={labels.watchlist}
        >
          <WatchlistIcon size={16} />
        </button>
      )}
      {hasAlerts && !movedToTopBar && (
        <button
          type="button"
          className={["lq-chart__icon-button", panelOpen && activeTab === "alerts" && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={() => onToggleTab("alerts")}
          aria-label={labels.alerts}
          title={labels.alerts}
        >
          <AlarmClockIcon size={16} />
        </button>
      )}
      {/* Beside the assistant, above the layout controls, for the same reason: connecting an
          account is a workspace-wide errand, not one panel's. It was first put in the chart's own
          header, which is where "the toolbar on the right" was read as pointing — it meant one
          button per panel for a connection there is only one of. */}
      {broker && (
        <button
          type="button"
          className={["lq-chart__icon-button", broker.connected > 0 && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={broker.onOpen}
          aria-label={brokerLabel}
          title={brokerLabel}
        >
          <PlugIcon size={16} />
        </button>
      )}
      {/* Moved here from CandlestickChart's own ChartHeader (see this file's own git history) —
          laying out multiple panels is a workspace-wide concern, not a per-chart one, so the
          control for it belongs on the workspace's own rail rather than duplicated/hidden inside
          each panel's header. It used to pick a panel count only (1/2/4/6/8); it now picks a whole
          layout — how many panels, and where each one goes — see WorkspaceLayoutMenu. */}
      {!movedToTopBar && <WorkspaceLayoutMenu layout={gridLayout} onLayoutChange={onGridLayoutChange} />}
      {/* The whole workspace, not just one panel — always visible, same as the layout menu right
          above it, with no panel-count precondition. */}
      {showFullscreenButton && (
        <button
          type="button"
          className="lq-chart__icon-button"
          onClick={onToggleWorkspaceFullscreen}
          aria-label={fullscreenLabel}
          title={fullscreenLabel}
        >
          {workspaceFullscreen ? <MinimizeIcon size={16} /> : <MaximizeIcon size={16} />}
        </button>
      )}
      {/* Capture du graphique au premier plan — un seul bouton pour l'espace de travail, comme le plein écran,
          plutôt qu'un dans l'en-tête de chaque graphique. */}
      {onCapture && !movedToTopBar && <CaptureMenuButton onCapture={onCapture} />}
      {captureActions?.map((a) => (
        <button
          key={a.id}
          type="button"
          className={["lq-chart__icon-button", a.active && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={a.onClick}
          aria-label={a.label}
          title={a.label}
        >
          {a.icon}
        </button>
      ))}
      {/* Pinned to the rail's own bottom edge (`margin-top: auto` inside a column flex that
          already stretches to the workspace's full height, see .lq-chart-workspace__side-rail)
          rather than just sitting last after whichever of the buttons above happened to render,
          so it stays in the same spot regardless of how many of them are showing. */}
      {/* Boutons de l'application : collés au-dessus de l'aide, en bas du rail (le premier porte la marge qui les y pousse). */}
      {actions?.map((a, i) => (
        <button
          key={a.id}
          type="button"
          className={["lq-chart__icon-button", i === 0 && "lq-chart-workspace__rail-actions-start", a.active && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={a.onClick}
          aria-label={a.label}
          title={a.label}
        >
          {a.icon}
        </button>
      ))}
      {!helpInStatusBar && <button
        type="button"
        className={["lq-chart__icon-button", !actions?.length && "lq-chart-workspace__help-button"].filter(Boolean).join(" ")}
        onClick={onOpenHelp}
        aria-label={uiText("Aide", "Help", "Ayuda")}
        title={uiText("Aide", "Help", "Ayuda")}
      >
        <HelpIcon size={16} />
      </button>}
      {/* Sans aide ni actions, le premier bouton du bas garde la marge qui le pousse en bas du rail. */}
      {helpInStatusBar && !actions?.length && <span className="lq-chart-workspace__help-button" aria-hidden="true" style={{ height: 0 }} />}
      {/* Outils de travail (scripts, assistant, discussion…) rangés en bas du rail, séparés des réglages de la vue. */}
      {/* Gated on ChartWorkspace's own `scripting` prop (same "the button only shows up if the
          feature is actually on" rule hasWatchlists/hasAlerts follow above) — opens the one
          shared editor (rendered outside the rail) rather than any one panel's own. */}
      {scripting && (
        <button
          type="button"
          className={["lq-chart__icon-button", scripting.editorOpen && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={() => scripting.setEditorOpen(!scripting.editorOpen)}
          aria-label={labels.scriptEditor}
          title={labels.scriptEditor}
        >
          <CodeIcon size={16} />
        </button>
      )}
      {/* Beside the script editor, above the layout controls: like them it is a whole-view tool,
          not a per-panel one — one assistant for the workspace, wherever it is pointed. */}
      {assistant && (
        <button
          type="button"
          className={["lq-chart__icon-button lq-chart__ai-button", assistant.open && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={() => assistant.setOpen(!assistant.open)}
          aria-label={labels.assistant}
          aria-pressed={assistant.open}
          title={uiText("Poser une question sur le graphique, ou lui demander d'agir dessus", "Ask a question about the chart, or ask it to act on it", "Hacer una pregunta sobre el gráfico, o pedirle que actúe sobre él")}
        >
          <SparkleIcon size={13} />
        </button>
      )}
      {/* Panneaux de l'application (discussion…) : ouverts dans le panneau de droite, comme les listes et les alertes. */}
      {appPanels?.map((p) => {
        const tab = `app:${p.id}` as const;
        const on = panelOpen && activeTab === tab;
        return (
          <button
            key={p.id}
            type="button"
            className={["lq-chart__icon-button lq-chart-workspace__app-panel-button", on && "lq-chart__icon-button--active", p.attention && !on && "lq-chart-workspace__app-panel-button--attention"].filter(Boolean).join(" ")}
            onClick={() => onToggleTab(tab)}
            aria-label={[p.badge ? uiText(`${p.label} (${p.badge} nouveau${p.badge > 1 ? "x" : ""})`, `${p.label} (${p.badge} new)`, `${p.label} (${p.badge} nuevo${p.badge > 1 ? "s" : ""})`) : p.label, p.typing && !on ? uiText("quelqu'un écrit", "someone is typing", "alguien está escribiendo") : null].filter(Boolean).join(", ")}
            aria-pressed={on}
            title={p.label}
          >
            {p.icon}
            {p.typing && !on ? (
              <TypingDots variant="badge" size={3} />
            ) : (
              <>
                {p.badge ? <span className="lq-chart-workspace__rail-badge" aria-hidden="true">{p.badge > 99 ? "99+" : p.badge}</span> : null}
                {p.live ? <span className="lq-chart-workspace__rail-live" aria-hidden="true" /> : null}
              </>
            )}
          </button>
        );
      })}
      {bottomActions?.map((a) => (
        <button
          key={a.id}
          type="button"
          className={["lq-chart__icon-button", a.active && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={a.onClick}
          aria-label={a.label}
          title={a.label}
        >
          {a.icon}
        </button>
      ))}
    </div>
  );
}
