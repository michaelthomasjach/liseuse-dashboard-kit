import { useRef, useState } from "react";
import { ChevronDownIcon, FolderIcon, GridIcon, LayersIcon, PencilIcon, PlusIcon, SaveIcon, SearchIcon, TrashIcon, UploadCloudIcon } from "../../icons";
import { Popover } from "../../forms/Popover";
import { Modal } from "../../primitives/Modal";
import { uiText } from "../candlestick/uiText";
import type { WorkspaceTab } from "./WorkspaceTopBar";

/** Ce que le menu « Dispositions » sait faire : les modèles de la fenêtre active (enregistrés sur le compte). */
export interface WorkspaceLayoutsControls {
  /** Lu à l'ouverture du menu : la liste change quand on enregistre. */
  templates: () => { id: string; name: string }[];
  activeTemplateId: () => string | null;
  load: (id: string) => void;
  saveAs: (name: string) => void;
  overwrite: (id: string) => void;
  /** Partager la disposition comme modèle (fourni par l'application). Absent : pas d'entrée. */
  onShare?: () => void;
  /** Explorer les modèles publiés (fourni par l'application). Absent : pas d'entrée. */
  onExplore?: () => void;
  /** Setups (configuration d'une fenêtre : indicateurs, panneaux, type et style du graphique), sous les dispositions.
   *  Absent : pas de rubrique. */
  setups?: WorkspaceSetupsControls;
}

/** Les setups du menu « Dispositions » : appliquer l'un d'eux remplace les indicateurs et panneaux de la fenêtre
 *  active, sans changer son symbole ni ses dessins. */
export interface WorkspaceSetupsControls {
  list: () => { id: string; name: string }[];
  apply: (id: string) => void;
  save: (name: string) => void;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
}

export interface WorkspaceLayoutsMenuProps extends WorkspaceLayoutsControls {
  tabs?: WorkspaceTab[];
  activeTabId?: string;
  onSelectTab?: (id: string) => void;
}

/** Menu « Dispositions », à droite du logo : onglets ouverts, dispositions enregistrées, nouvelle, sauvegarder, partager,
 *  ouvrir, explorer. Remplace les boutons de modèles de l'en-tête de chaque fenêtre. */
export function WorkspaceLayoutsMenu({ templates, activeTemplateId, load, saveAs, overwrite, onShare, onExplore, setups, tabs, activeTabId, onSelectTab }: WorkspaceLayoutsMenuProps) {
  const [setupNaming, setSetupNaming] = useState<string | null>(null);
  const [setupBrowse, setSetupBrowse] = useState(false);
  const [setupQuery, setSetupQuery] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [setupsRev, setSetupsRev] = useState(0);
  const openLayout = (id: string) => {
    noteOpened(id);
    load(id);
  };
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [naming, setNaming] = useState<string | null>(null);
  const [browse, setBrowse] = useState(false);
  const [browseQuery, setBrowseQuery] = useState("");
  const ref = useRef<HTMLButtonElement>(null);
  const list = open || browse ? templates() : [];
  void setupsRev;
  const setupList = setups && (open || setupBrowse) ? setups.list() : [];
  const saveSetup = (name: string) => {
    setups?.save(name);
    setSetupNaming(null);
  };
  const activeId = open || browse ? activeTemplateId() : null;
  const q = query.trim().toLowerCase();
  const match = (s: string) => !q || s.toLowerCase().includes(q);
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const label = uiText("Dispositions", "Layouts", "Disposiciones");
  return (
    <>
      <button ref={ref} type="button" className={["lq-ws-layouts__trigger", open && "lq-ws-layouts__trigger--open"].filter(Boolean).join(" ")} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} aria-label={label} title={label}>
        <GridIcon size={14} />
        <ChevronDownIcon size={11} />
      </button>
      <Popover open={open} onClose={close} anchorRef={ref} placement="bottom">
        <div className="lq-ws-layouts" role="menu">
          <label className="lq-ws-layouts__search">
            <SearchIcon size={13} />
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={uiText("Chercher une disposition", "Search a layout", "Buscar una disposición")} />
          </label>
          {tabs && tabs.filter((t) => match(t.label)).length > 0 && (
            <>
              <div className="lq-ws-layouts__title">{uiText("Onglets ouverts", "Open tabs", "Pestañas abiertas")}</div>
              {tabs.filter((t) => match(t.label)).map((t) => (
                <button key={t.id} type="button" role="menuitem" className={["lq-ws-layouts__item", t.id === activeTabId && "lq-ws-layouts__item--on"].filter(Boolean).join(" ")} onClick={() => { onSelectTab?.(t.id); close(); }}>
                  <GridIcon size={13} />
                  <span className="lq-ws-layouts__name">{t.label}</span>
                  {t.info?.symbols[0] && <span className="lq-ws-layouts__muted">{t.info.symbols.map((x) => `${x.symbol}${x.timeframe ? ` · ${x.timeframe}` : ""}`).join(", ")}</span>}
                </button>
              ))}
            </>
          )}
          {list.filter((t) => match(t.name)).length > 0 && (
            <>
              <div className="lq-ws-layouts__title">{uiText("Dispositions enregistrées", "Saved layouts", "Disposiciones guardadas")}</div>
              {list.filter((t) => match(t.name)).slice(0, 6).map((t) => (
                <button key={t.id} type="button" role="menuitem" className={["lq-ws-layouts__item", t.id === activeId && "lq-ws-layouts__item--on"].filter(Boolean).join(" ")} onClick={() => { openLayout(t.id); close(); }}>
                  <FolderIcon size={13} />
                  <span className="lq-ws-layouts__name">{t.name}</span>
                  {t.id === activeId && <span className="lq-ws-layouts__muted">{uiText("Ouverte", "Open", "Abierta")}</span>}
                </button>
              ))}
            </>
          )}
          <div className="lq-ws-layouts__sep" />
          <button type="button" role="menuitem" className="lq-ws-layouts__item" onClick={() => { close(); setNaming(""); }}>
            <PlusIcon size={13} /> <span className="lq-ws-layouts__name">{uiText("Nouvelle disposition", "New layout", "Nueva disposición")}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            className="lq-ws-layouts__item"
            onClick={() => {
              close();
              const id = activeTemplateId();
              if (id) overwrite(id);
              else setNaming("");
            }}
          >
            <SaveIcon size={13} /> <span className="lq-ws-layouts__name">{uiText("Sauvegarder", "Save", "Guardar")}</span>
          </button>
          {onShare && (
            <button type="button" role="menuitem" className="lq-ws-layouts__item" onClick={() => { close(); onShare(); }}>
              <UploadCloudIcon size={13} /> <span className="lq-ws-layouts__name">{uiText("Partager comme modèle…", "Share as template…", "Compartir como plantilla…")}</span>
            </button>
          )}
          <button type="button" role="menuitem" className="lq-ws-layouts__item" onClick={() => { close(); setBrowse(true); }}>
            <FolderIcon size={13} /> <span className="lq-ws-layouts__name">{uiText("Ouvrir une disposition…", "Open a layout…", "Abrir una disposición…")}</span>
          </button>
          {onExplore && (
            <button type="button" role="menuitem" className="lq-ws-layouts__item" onClick={() => { close(); onExplore(); }}>
              <SearchIcon size={13} /> <span className="lq-ws-layouts__name">{uiText("Explorer les modèles", "Explore templates", "Explorar plantillas")}</span>
            </button>
          )}
          {setups && (
            <>
              <div className="lq-ws-layouts__sep" />
              {setupList.filter((t) => match(t.name)).length > 0 && (
                <>
                  <div className="lq-ws-layouts__title">{uiText("Setups enregistrés", "Saved setups", "Setups guardados")}</div>
                  {setupList.filter((t) => match(t.name)).slice(0, 6).map((t) => (
                    <button key={t.id} type="button" role="menuitem" className="lq-ws-layouts__item" title={uiText("Appliquer à la fenêtre active", "Apply to the active window", "Aplicar a la ventana activa")} onClick={() => { setups.apply(t.id); close(); }}>
                      <LayersIcon size={13} />
                      <span className="lq-ws-layouts__name">{t.name}</span>
                    </button>
                  ))}
                </>
              )}
              <button type="button" role="menuitem" className="lq-ws-layouts__item" onClick={() => { close(); setSetupNaming(""); }}>
                <SaveIcon size={13} /> <span className="lq-ws-layouts__name">{uiText("Sauvegarder un setup", "Save a setup", "Guardar un setup")}</span>
              </button>
              <button type="button" role="menuitem" className="lq-ws-layouts__item" onClick={() => { close(); setSetupBrowse(true); }}>
                <LayersIcon size={13} /> <span className="lq-ws-layouts__name">{uiText("Ouvrir un setup…", "Open a setup…", "Abrir un setup…")}</span>
              </button>
            </>
          )}
        </div>
      </Popover>
      <Modal
        open={naming !== null}
        onClose={() => setNaming(null)}
        title={uiText("Nommez votre disposition", "Name your layout", "Nombre su disposición")}
        footer={
          <div className="lq-ws-layouts__footer">
            <button type="button" className="lq-ws-layouts__btn" onClick={() => setNaming(null)}>{uiText("Annuler", "Cancel", "Cancelar")}</button>
            <button
              type="button"
              className="lq-ws-layouts__btn lq-ws-layouts__btn--primary"
              disabled={!naming?.trim()}
              onClick={() => {
                if (naming?.trim()) saveAs(naming.trim());
                setNaming(null);
              }}
            >
              {uiText("Créer", "Create", "Crear")}
            </button>
          </div>
        }
      >
        <input
          className="lq-ws-layouts__input"
          autoFocus
          value={naming ?? ""}
          maxLength={60}
          placeholder={uiText("par ex. Mon setup de trading", "e.g. My trading setup", "p. ej. Mi configuración de trading")}
          onChange={(e) => setNaming(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && naming?.trim()) {
              saveAs(naming.trim());
              setNaming(null);
            }
          }}
        />
      </Modal>
      <Modal open={browse} onClose={() => setBrowse(false)} title={uiText("Mes dispositions", "My layouts", "Mis disposiciones")} footer={null}>
        <label className="lq-ws-layouts__search">
          <SearchIcon size={13} />
          <input value={browseQuery} onChange={(e) => setBrowseQuery(e.target.value)} placeholder={uiText("Chercher une disposition", "Search a layout", "Buscar una disposición")} />
        </label>
        <div className="lq-ws-layouts__browse">
          {(() => {
            const q = browseQuery.trim().toLowerCase();
            const match = list.filter((t) => !q || t.name.toLowerCase().includes(q));
            const opened = readOpened();
            const weekAgo = Date.now() - 7 * 86_400_000;
            const recent = match.filter((t) => (opened[t.id] ?? 0) >= weekAgo).sort((a, b) => (opened[b.id] ?? 0) - (opened[a.id] ?? 0));
            const row = (t: { id: string; name: string }, when?: number) => (
              <button key={t.id} type="button" className={["lq-ws-layouts__item", t.id === activeId && "lq-ws-layouts__item--on"].filter(Boolean).join(" ")} onClick={() => { openLayout(t.id); setBrowse(false); }}>
                <FolderIcon size={13} />
                <span className="lq-ws-layouts__name">{t.name}</span>
                {t.id === activeId ? (
                  <span className="lq-ws-layouts__muted">{uiText("Ouverte", "Open", "Abierta")}</span>
                ) : when ? (
                  <span className="lq-ws-layouts__muted">{new Date(when).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                ) : null}
              </button>
            );
            return (
              <>
                {recent.length > 0 && <div className="lq-ws-layouts__title">{uiText("Ouvertes ces 7 derniers jours", "Opened in the last 7 days", "Abiertas en los últimos 7 días")}</div>}
                {recent.map((t) => row(t, opened[t.id]))}
                {recent.length > 0 && <div className="lq-ws-layouts__title">{uiText("Toutes les dispositions", "All layouts", "Todas las disposiciones")}</div>}
                {match.map((t) => row(t))}
              </>
            );
          })()}
          {list.length === 0 && <p className="lq-ws-layouts__muted">{uiText("Aucune disposition enregistrée pour l'instant.", "No saved layout yet.", "Aún no hay disposiciones guardadas.")}</p>}
        </div>
      </Modal>
      {setups && (
        <>
          <Modal
            open={setupNaming !== null}
            onClose={() => setSetupNaming(null)}
            title={uiText("Nommez votre setup", "Name your setup", "Nombre su setup")}
            footer={
              <div className="lq-ws-layouts__footer">
                <button type="button" className="lq-ws-layouts__btn" onClick={() => setSetupNaming(null)}>{uiText("Annuler", "Cancel", "Cancelar")}</button>
                <button type="button" className="lq-ws-layouts__btn lq-ws-layouts__btn--primary" disabled={!setupNaming?.trim()} onClick={() => setupNaming?.trim() && saveSetup(setupNaming.trim())}>
                  {uiText("Enregistrer", "Save", "Guardar")}
                </button>
              </div>
            }
          >
            <p className="lq-ws-layouts__muted lq-ws-layouts__hint">{uiText("Indicateurs, panneaux, type et style du graphique de la fenêtre active, sans le symbole ni les dessins.", "Indicators, panes, chart type and style of the active window, without the symbol or drawings.", "Indicadores, paneles, tipo y estilo del gráfico de la ventana activa, sin el símbolo ni los dibujos.")}</p>
            <input
              className="lq-ws-layouts__input"
              autoFocus
              value={setupNaming ?? ""}
              maxLength={60}
              placeholder={uiText("par ex. RSI + MACD", "e.g. RSI + MACD", "p. ej. RSI + MACD")}
              onChange={(e) => setSetupNaming(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && setupNaming?.trim()) saveSetup(setupNaming.trim());
              }}
            />
          </Modal>
          <Modal open={setupBrowse} onClose={() => { setSetupBrowse(false); setRenaming(null); }} title={uiText("Mes setups", "My setups", "Mis setups")} footer={null}>
            <label className="lq-ws-layouts__search">
              <SearchIcon size={13} />
              <input value={setupQuery} onChange={(e) => setSetupQuery(e.target.value)} placeholder={uiText("Chercher un setup", "Search a setup", "Buscar un setup")} />
            </label>
            <div className="lq-ws-layouts__browse">
              {setupList
                .filter((t) => !setupQuery.trim() || t.name.toLowerCase().includes(setupQuery.trim().toLowerCase()))
                .map((t) =>
                  renaming?.id === t.id ? (
                    <div key={t.id} className="lq-ws-layouts__row">
                      <input
                        className="lq-ws-layouts__input"
                        autoFocus
                        value={renaming.name}
                        maxLength={60}
                        aria-label={uiText("Nouveau nom", "New name", "Nuevo nombre")}
                        onChange={(e) => setRenaming({ id: t.id, name: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") { e.stopPropagation(); setRenaming(null); }
                          if (e.key === "Enter" && renaming.name.trim()) {
                            setups.rename(t.id, renaming.name.trim());
                            setRenaming(null);
                            setSetupsRev((r) => r + 1);
                          }
                        }}
                        onBlur={() => {
                          if (renaming.name.trim() && renaming.name.trim() !== t.name) setups.rename(t.id, renaming.name.trim());
                          setRenaming(null);
                          setSetupsRev((r) => r + 1);
                        }}
                      />
                    </div>
                  ) : (
                    <div key={t.id} className="lq-ws-layouts__row">
                      <button type="button" className="lq-ws-layouts__item" title={uiText("Appliquer à la fenêtre active", "Apply to the active window", "Aplicar a la ventana activa")} onClick={() => { setups.apply(t.id); setSetupBrowse(false); }}>
                        <LayersIcon size={13} />
                        <span className="lq-ws-layouts__name">{t.name}</span>
                      </button>
                      <button type="button" className="lq-ws-layouts__icon" aria-label={uiText("Renommer", "Rename", "Renombrar")} title={uiText("Renommer", "Rename", "Renombrar")} onClick={() => setRenaming({ id: t.id, name: t.name })}>
                        <PencilIcon size={13} />
                      </button>
                      <button
                        type="button"
                        className="lq-ws-layouts__icon"
                        aria-label={uiText("Supprimer", "Delete", "Eliminar")}
                        title={uiText("Supprimer", "Delete", "Eliminar")}
                        onClick={() => {
                          setups.remove(t.id);
                          setSetupsRev((r) => r + 1);
                        }}
                      >
                        <TrashIcon size={13} />
                      </button>
                    </div>
                  ),
                )}
              {setupList.length === 0 && <p className="lq-ws-layouts__muted">{uiText("Aucun setup enregistré pour l'instant.", "No saved setup yet.", "Aún no hay setups guardados.")}</p>}
            </div>
          </Modal>
        </>
      )}
    </>
  );
}

/** Dispositions ouvertes et quand (historique des 30 derniers jours, dans ce navigateur). */
const OPENED_KEY = "lq-ws-layouts:opened";
function readOpened(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(OPENED_KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}
function noteOpened(id: string): void {
  try {
    const cut = Date.now() - 30 * 86_400_000;
    const next = Object.fromEntries(Object.entries(readOpened()).filter(([, t]) => t >= cut));
    next[id] = Date.now();
    localStorage.setItem(OPENED_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
}
