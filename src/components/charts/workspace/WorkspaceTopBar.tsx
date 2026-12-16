import type { CSSProperties } from "react";
import type { WorkspaceLayoutMenuProps } from "./WorkspaceLayoutMenu";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AlarmClockIcon, CloseIcon, WatchlistIcon, GridIcon, PlusIcon, SearchIcon } from "../../icons";
import { uiText } from "../candlestick/uiText";
import type { ChartCaptureActionKind } from "../candlestick/captureChart";
import type { ChartWorkspaceGridLayout } from "./gridLayouts";
import type { ChartTemplateSnapshot } from "../candlestick/interfaces/ChartTemplate.interface";
import type { ChartStyleSettings } from "../candlestick/chartStyle";
import { WorkspaceLayoutMenu } from "./WorkspaceLayoutMenu";
import { SymbolBadge, TabLayoutIcon, TabTickerLabel } from "./tabTicker";
import { CaptureMenuButton } from "./WorkspaceSideRail";
import { WorkspaceLayoutsMenu, type WorkspaceLayoutsControls } from "./WorkspaceLayoutsMenu";
import { useDragPan } from "../../primitives/useDragPan";
import { TabCloseConfirm } from "./TabCloseConfirm";

/** Appui tenu (ms) avant qu'un glisser d'onglet le déplace, quand la bande d'onglets déborde : un glisser rapide la fait défiler. */
export const TAB_REORDER_HOLD_MS = 300;

/** Un onglet de la barre du haut : un graphique ou un espace de travail ouvert. */
export interface WorkspaceTab {
  id: string;
  label: string;
  /** Petite ligne sous le nom ou à côté (unité de temps, nombre de fenêtres). */
  hint?: string;
  /** Infobulle au survol : symboles affichés (avec leur unité de temps), nombre de graphiques, dernière modification. */
  info?: { symbols: { symbol: string; timeframe?: string; name?: string; logoUrl?: string; logoColor?: string }[]; panels?: number; updated?: string };
  /** Cours de ses symboles, affichés à tour de rôle avec le nom de l'onglet (« CAC 40 : 8 207,8 »), en phase avec la
   *  ligne du menu « Onglets ouverts ». `dir` : sens de la variation du jour (teinte discrète). */
  tickerLabels?: { label: string; price: string; dir?: 1 | -1 | 0 }[];
  /** Disposition des fenêtres de cet onglet (`ChartWorkspaceGridLayout.id`) : l'icône de l'onglet la dessine, comme le
   *  menu de disposition. Absent : la disposition par défaut pour `info.panels`, sinon la grille générique. */
  gridLayoutId?: string;
}


/** Un setup : la configuration d'une fenêtre (indicateurs et leurs réglages, panneaux, volume, scripts affichés, type et
 *  style du graphique), sans symbole ni dessins. Appliqué à une autre fenêtre, il remplace ses indicateurs et panneaux. */
export interface ChartSetup extends ChartTemplateSnapshot {
  id: string;
  name: string;
  /** Type de graphique (bougies, ligne…). Absent : inchangé à l'application. */
  displayMode?: string;
  /** Réglages de style du graphique. Absent : inchangés à l'application. */
  style?: ChartStyleSettings;
}

/** Ce qu'une disposition enregistrée garde de l'espace de travail : l'agencement des fenêtres, puis pour chacune son
 *  symbole, son unité de temps et son setup. */
export interface ChartWorkspaceLayoutState {
  /** `ChartWorkspaceGridLayout.id`. */
  layoutId: string;
  windows: { symbol?: string; timeframe?: string; setup: Omit<ChartSetup, "id" | "name"> }[];
  /** Dernière ouverture (ms), mise à jour à l'ouverture et à l'enregistrement. Absent : disposition enregistrée avant. */
  openedAt?: number;
}

/** Barre du haut de l'espace de travail : onglets, recherche (Ctrl+K), puis alertes, capture et disposition. */
export interface ChartWorkspaceTopBar {
  /** Logo de l'application, tout à gauche (lien vers l'accueil, par exemple). */
  brand?: ReactNode;
  /** Menu « Dispositions » à droite du logo (modèles de la fenêtre active). Défaut vrai ; les boutons de modèles de
   *  l'en-tête de chaque fenêtre disparaissent alors. */
  layoutsMenu?: boolean;
  /** Entrées de l'application dans ce menu. */
  onShareLayout?: () => void;
  onExploreLayouts?: () => void;
  /** Setups enregistrés (rubrique « Setups enregistrés » du menu « Dispositions »), à garder par l'application et à
   *  rendre ici. La rubrique n'apparaît qu'avec `onSetupsChange`. */
  setups?: ChartSetup[];
  /** Appelé à chaque setup enregistré, renommé ou supprimé, avec la liste à jour. */
  onSetupsChange?: (setups: ChartSetup[]) => void;
  /** Espace de travail de chaque disposition enregistrée (par id de modèle) : fenêtres, symboles et setups, repris à
   *  l'ouverture. Une disposition sans entrée (enregistrée avant) ne charge que les indicateurs de la fenêtre active. */
  layoutStates?: Record<string, ChartWorkspaceLayoutState>;
  /** Appelé quand « Nouvelle disposition » ou « Sauvegarder » enregistre l'espace de travail. Absent : rien de plus. */
  onLayoutStatesChange?: (states: Record<string, ChartWorkspaceLayoutState>) => void;
  tabs?: WorkspaceTab[];
  activeTabId?: string;
  onSelectTab?: (id: string) => void;
  /** Croix sur chaque onglet (pas sur le dernier restant). */
  onCloseTab?: (id: string) => void;
  /** Double-clic sur le nom d'un onglet : champ de saisie pour le renommer (Entrée valide, Échap annule). */
  onRenameTab?: (id: string, name: string) => void;
  /** Glisser-déposer d'un onglet : le nouvel ordre des identifiants. */
  onReorderTabs?: (ids: string[]) => void;
  /** Bouton « + » après les onglets. */
  onNewTab?: () => void;
  /** Champ de recherche, Ctrl+K (⌘K) aussi : ouvre la recherche de symbole de la fenêtre active. `onSearch` la
   *  remplace par celle de l'application. */
  search?: boolean;
  onSearch?: () => void;
  searchPlaceholder?: string;
  /** Assistant IA : icône ✦ dans le champ de recherche, qui ouvre la recherche sur l'assistant. */
  onAssistant?: () => void;
  /** Boutons de l'application à droite, avant les alertes. */
  extra?: ReactNode;
}

export interface WorkspaceTopBarProps extends ChartWorkspaceTopBar {
  layouts?: WorkspaceLayoutsControls;
  alerts?: { open: boolean; onToggle: () => void };
  /** Bouton des listes de symboles (favoris…), au bout de la barre : il quitte le rail de droite. */
  watchlist?: { open: boolean; onToggle: () => void; label: string };
  onCapture?: (action: ChartCaptureActionKind) => void;
  gridLayout: ChartWorkspaceGridLayout;
  onGridLayoutChange: (layout: ChartWorkspaceGridLayout) => void;
  layoutSync?: Pick<WorkspaceLayoutMenuProps, "sync" | "appearance" | "onCopyIndicators">;
}

export function WorkspaceTopBar({ brand, layouts, tabs, activeTabId, onSelectTab, onReorderTabs, onRenameTab, onCloseTab, onNewTab, search: _search, onSearch, searchPlaceholder, onAssistant, extra, alerts, watchlist, onCapture, gridLayout, onGridLayoutChange, layoutSync }: WorkspaceTopBarProps) {
  useEffect(() => {
    if (!onSearch) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onSearch]);
  const alertsLabel = uiText("Alertes", "Alerts", "Alertas");
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(null);
  // Fermeture d'un onglet : demandée par la croix, confirmée dans une bulle sous l'onglet.
  const [closing, setClosing] = useState<{ id: string; anchor: HTMLElement; trigger: HTMLElement } | null>(null);
  // Écran tactile : le double-clic n'arrive pas toujours (zoom du navigateur) ; deux touchers rapprochés sur le même
  // onglet le remplacent.
  const lastTap = useRef<{ id: string; at: number } | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropBefore, setDropBefore] = useState<string | null>(null);
  // Milieux des onglets figés au début du glisser : l'espace ouvert ne décale pas la cible (pas de clignotement).
  const dragMids = useRef<{ id: string; mid: number }[]>([]);
  const [dragWidth, setDragWidth] = useState(0);
  const pickDrop = (x: number) => {
    const hit = dragMids.current.find((m) => x < m.mid);
    setDropBefore(hit ? hit.id : "__end");
  };
  const dropTab = (targetId: string | null) => {
    if (!tabs || !dragId || !onReorderTabs) return;
    const ids = tabs.map((t) => t.id).filter((id) => id !== dragId);
    const at = targetId === null ? ids.length : ids.indexOf(targetId);
    ids.splice(at < 0 ? ids.length : at, 0, dragId);
    onReorderTabs(ids);
  };
  const commit = () => {
    if (editing && editing.value.trim()) onRenameTab?.(editing.id, editing.value.trim());
    setEditing(null);
  };
  // Bande d'onglets trop longue : glisser (souris, doigt), molette ou pavé la font défiler, fondu sur le(s) bord(s) coupé(s).
  const stripRef = useRef<HTMLDivElement>(null);
  const pan = useDragPan(stripRef, `${activeTabId}|${tabs?.map((t) => t.id + t.label).join("|")}`);
  const [edges, setEdges] = useState({ start: false, end: false });
  const pressAt = useRef(0);
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    const update = () => {
      const next = { start: el.scrollLeft > 1, end: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 };
      setEdges((p) => (p.start === next.start && p.end === next.end ? p : next));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro?.disconnect();
    };
  }, [pan.x, tabs?.length, activeTabId]);
  // L'onglet actif reste visible quand il change.
  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>(`[data-tab-id="${CSS.escape(activeTabId ?? "")}"]`);
    el?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [activeTabId]);
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <div className="lq-ws-top">
      {brand && <div className="lq-ws-top__brand">{brand}</div>}
      {layouts && <WorkspaceLayoutsMenu {...layouts} tabs={tabs} activeTabId={activeTabId} onSelectTab={onSelectTab} />}
      {tabs && tabs.length > 0 && (
        <div
          ref={stripRef}
          onPointerDownCapture={() => {
            pressAt.current = Date.now();
          }}
          className={["lq-ws-top__tabs", pan.x && "lq-ws-top__tabs--pannable", pan.dragging && "lq-ws-top__tabs--panning", pan.x && edges.start && "lq-ws-top__tabs--fade-start", pan.x && edges.end && "lq-ws-top__tabs--fade-end", dragId && "lq-ws-top__tabs--dragging", dragId && dropBefore === "__end" && "lq-ws-top__tabs--drop-end"].filter(Boolean).join(" ")}
          style={dragId ? ({ "--lq-drop-gap": `${Math.round(dragWidth)}px` } as CSSProperties) : undefined}
          // Toute la barre accepte le dépôt (sinon le navigateur montre le signe « interdit » entre deux onglets).
          onDragOver={(e) => {
            if (!dragId) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            pickDrop(e.clientX);
          }}
          onDrop={(e) => {
            if (!dragId) return;
            e.preventDefault();
            dropTab(dropBefore === "__end" ? null : dropBefore);
            setDragId(null);
            setDropBefore(null);
          }}
          role="tablist" aria-label={uiText("Graphiques ouverts", "Open charts", "Gráficos abiertos")}>
          {tabs.map((t) => {
            const active = t.id === activeTabId;
            return (
              <div
                key={t.id}
                className={["lq-ws-top__tab", active && "lq-ws-top__tab--active", dragId === t.id && "lq-ws-top__tab--dragging", dropBefore === t.id && dragId !== t.id && "lq-ws-top__tab--drop"].filter(Boolean).join(" ")}
                data-tab-id={t.id}
                onMouseEnter={() => setHoverId(t.id)}
                onMouseLeave={() => setHoverId((h) => (h === t.id ? null : h))}
                draggable={Boolean(onReorderTabs) && tabs.length > 1 && editing?.id !== t.id}
                onDragStart={(e) => {
                  // Bande qui déborde : un glisser rapide la fait défiler (useDragPan) ; seul un appui tenu déplace l'onglet.
                  if (pan.x && Date.now() - pressAt.current < TAB_REORDER_HOLD_MS) {
                    e.preventDefault();
                    return;
                  }
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", t.label);
                  // L'onglet suit la souris : image de glisser = copie de l'onglet (posée hors écran le temps que le
                  // navigateur la photographie), et l'onglet d'origine n'est masqué qu'à l'image suivante — masqué
                  // tout de suite, le navigateur photographiait un onglet invisible et rien ne suivait la souris.
                  const tab = e.currentTarget;
                  const box = tab.getBoundingClientRect();
                  const ghost = tab.cloneNode(true) as HTMLElement;
                  ghost.classList.add("lq-ws-top__tab--ghost");
                  Object.assign(ghost.style, { position: "fixed", top: "-1000px", left: "-1000px", width: `${box.width}px`, height: `${box.height}px`, pointerEvents: "none" });
                  document.body.appendChild(ghost);
                  e.dataTransfer.setDragImage(ghost, e.clientX - box.left, e.clientY - box.top);
                  setTimeout(() => ghost.remove(), 0);
                  requestAnimationFrame(() => setDragId(t.id));
                  const strip = e.currentTarget.parentElement;
                  setDragWidth(e.currentTarget.getBoundingClientRect().width);
                  dragMids.current = strip
                    ? Array.from(strip.querySelectorAll<HTMLElement>("[data-tab-id]"))
                        .filter((el) => el.dataset.tabId !== t.id)
                        .map((el) => {
                          const r = el.getBoundingClientRect();
                          return { id: el.dataset.tabId!, mid: r.left + r.width / 2 };
                        })
                    : [];
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setDropBefore(null);
                }}
              >
                {editing?.id === t.id ? (
                  <span className="lq-ws-top__tab-button">
                    <TabLayoutIcon tab={t} />
                    <input
                      className="lq-ws-top__tab-input"
                      autoFocus
                      value={editing.value}
                      aria-label={uiText("Nom de l'espace de travail", "Workspace name", "Nombre del espacio de trabajo")}
                      onFocus={(e) => e.currentTarget.select()}
                      onChange={(e) => setEditing({ id: t.id, value: e.target.value })}
                      onBlur={commit}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commit();
                        else if (e.key === "Escape") setEditing(null);
                      }}
                      maxLength={60}
                    />
                  </span>
                ) : (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className="lq-ws-top__tab-button"
                    onClick={() => onSelectTab?.(t.id)}
                    onDoubleClick={onRenameTab ? () => setEditing({ id: t.id, value: t.label }) : undefined}
                    onPointerUp={
                      onRenameTab
                        ? (e) => {
                            if (e.pointerType !== "touch") return;
                            const prev = lastTap.current;
                            const now = Date.now();
                            if (prev && prev.id === t.id && now - prev.at < 400) {
                              lastTap.current = null;
                              setEditing({ id: t.id, value: t.label });
                            } else lastTap.current = { id: t.id, at: now };
                          }
                        : undefined
                    }
                    aria-label={[t.label, onRenameTab && uiText("double-clic pour renommer", "double-click to rename", "doble clic para renombrar")].filter(Boolean).join(" · ")}
                  >
                    <TabLayoutIcon tab={t} />
                    <span className="lq-ws-top__tab-label"><TabTickerLabel tab={t} paused={hoverId === t.id} /></span>
                    {t.hint && <span className="lq-ws-top__tab-hint">{t.hint}</span>}
                  </button>
                )}
                {t.info && editing?.id !== t.id && (
                  <div className="lq-ws-top__tab-card" role="tooltip">
                    <div className="lq-ws-top__tab-card-title">{t.label}</div>
                    <div className="lq-ws-top__tab-card-row">
                      <span className="lq-ws-top__tab-card-symbols">
                      {t.info.symbols.map((x) => (
                        <span key={x.symbol} className="lq-ws-top__tab-card-item">
                          <SymbolBadge symbol={x.symbol} name={x.name} logoUrl={x.logoUrl} logoColor={x.logoColor} />
                          <strong>{x.symbol}</strong>
                          {x.timeframe && (
                            <span className="lq-ws-top__tab-card-muted">
                              {x.timeframe}
                            </span>
                          )}
                        </span>
                      ))}
                      </span>
                      {t.info.panels !== undefined && (
                        <span className="lq-ws-top__tab-card-muted">
                          <GridIcon size={11} /> {uiText(`${t.info.panels} graphique${t.info.panels > 1 ? "s" : ""}`, `${t.info.panels} chart${t.info.panels > 1 ? "s" : ""}`, `${t.info.panels} gráfico${t.info.panels > 1 ? "s" : ""}`)}
                        </span>
                      )}
                    </div>
                    {t.info.updated && <div className="lq-ws-top__tab-card-muted">{t.info.updated}</div>}
                  </div>
                )}
                {onCloseTab && tabs.length > 1 && (
                  <button type="button" className="lq-ws-top__tab-close" aria-haspopup="dialog" onClick={(e) => {
                    const trigger = e.currentTarget;
                    const anchor = trigger.closest<HTMLElement>(".lq-ws-top__tab");
                    if (anchor) setClosing((c) => (c?.id === t.id ? null : { id: t.id, anchor, trigger }));
                  }} aria-label={uiText(`Fermer ${t.label}`, `Close ${t.label}`, `Cerrar ${t.label}`)}>
                    <CloseIcon size={12} />
                  </button>
                )}
              </div>
            );
          })}
          {closing && onCloseTab && tabs.some((t) => t.id === closing.id) && (
            <TabCloseConfirm
              key={closing.id}
              anchor={closing.anchor}
              trigger={closing.trigger}
              label={tabs.find((t) => t.id === closing.id)!.label}
              onConfirm={() => {
                setClosing(null);
                onCloseTab(closing.id);
              }}
              onCancel={() => setClosing(null)}
            />
          )}
          {onNewTab && (
            <button type="button" className="lq-ws-top__icon" onClick={onNewTab} aria-label={uiText("Nouvel onglet", "New tab", "Nueva pestaña")} title={uiText("Nouvel onglet", "New tab", "Nueva pestaña")}>
              <PlusIcon size={14} />
            </button>
          )}
        </div>
      )}
      {onSearch && (
        <button type="button" className={["lq-ws-top__search", onAssistant && "lq-ws-top__search--ai"].filter(Boolean).join(" ")} onClick={onSearch} title={`${searchPlaceholder ?? (onAssistant ? uiText("Rechercher un symbole, ou poser une question…", "Search a symbol, or ask a question…", "Buscar un símbolo, o hacer una pregunta…") : uiText("Rechercher un symbole…", "Search a symbol…", "Buscar un símbolo…"))} (${mac ? "⌘K" : "Ctrl K"})`}>
          <SearchIcon size={14} />
          <span className="lq-ws-top__search-text">{searchPlaceholder ?? (onAssistant ? uiText("Rechercher un symbole, ou poser une question…", "Search a symbol, or ask a question…", "Buscar un símbolo, o hacer una pregunta…") : uiText("Rechercher un symbole…", "Search a symbol…", "Buscar un símbolo…"))}</span>
          <kbd className="lq-ws-top__kbd">{mac ? "⌘K" : "Ctrl K"}</kbd>
        </button>
      )}
      <div className="lq-ws-top__actions">
        {extra}
        <div className="lq-ws-top__replay-slot" />
        {alerts && (
          <button
            type="button"
            className={["lq-chart__icon-button", alerts.open && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
            onClick={alerts.onToggle}
            aria-label={alertsLabel}
            aria-pressed={alerts.open}
            title={alertsLabel}
          >
            <AlarmClockIcon size={16} />
          </button>
        )}
        {onCapture && <CaptureMenuButton onCapture={onCapture} />}
        <LayoutMenuInHeader>
          <WorkspaceLayoutMenu layout={gridLayout} onLayoutChange={onGridLayoutChange} {...(layoutSync ?? {})} />
        </LayoutMenuInHeader>
        {watchlist && (
          <button
            type="button"
            className={["lq-chart__icon-button", watchlist.open && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
            onClick={watchlist.onToggle}
            aria-label={watchlist.label}
            title={watchlist.label}
          >
            <WatchlistIcon size={16} />
          </button>
        )}
      </div>
    </div>
  );
}

/** Le menu de disposition va dans l'en-tête du graphique (`.lq-chart__layout-slot`, celui de l'en-tête unique en
 *  plusieurs fenêtres), après le type de graphique ; sans en-tête, il reste dans la barre du haut. */
function LayoutMenuInHeader({ children }: { children: ReactNode }) {
  const probe = useRef<HTMLSpanElement>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const ws = probe.current?.closest(".lq-chart-workspace");
    if (!ws) return;
    const update = () => {
      const el = ws.querySelector<HTMLElement>(".lq-chart-workspace__header-dock .lq-chart__layout-slot") ?? ws.querySelector<HTMLElement>(".lq-chart__layout-slot");
      setSlot((p) => (p === el ? p : el));
    };
    update();
    const mo = new MutationObserver(update);
    mo.observe(ws, { subtree: true, childList: true });
    return () => mo.disconnect();
  }, []);
  return (
    <>
      <span ref={probe} hidden />
      {slot ? createPortal(children, slot) : children}
    </>
  );
}
