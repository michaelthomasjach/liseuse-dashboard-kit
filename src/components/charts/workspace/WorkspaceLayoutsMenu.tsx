import { useRef, useState, type MouseEvent } from "react";
import { ChevronDownIcon, FolderIcon, GridIcon, LayersIcon, PencilIcon, PlusIcon, SaveIcon, SearchIcon, TrashIcon, UploadCloudIcon } from "../../icons";
import { Popover } from "../../forms/Popover";
import { Modal } from "../../primitives/Modal";
import { InputDropdown } from "../../forms/InputDropdown";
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
  /** Supprimer une disposition. Supprimer celle qui est ouverte garde les fenêtres telles quelles, sans disposition
   *  active. Absent : pas de bouton de suppression. */
  remove?: (id: string) => void;
  /** Renommer une disposition. Absent : pas de bouton de renommage. */
  rename?: (id: string, name: string) => void;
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
export function WorkspaceLayoutsMenu({ templates, activeTemplateId, load, saveAs, overwrite, remove, rename, onShare, onExplore, setups, tabs, activeTabId, onSelectTab }: WorkspaceLayoutsMenuProps) {
  const [setupNaming, setSetupNaming] = useState<string | null>(null);
  const [setupBrowse, setSetupBrowse] = useState(false);
  const [setupQuery, setSetupQuery] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [setupsRev, setSetupsRev] = useState(0);
  const [layoutRenaming, setLayoutRenaming] = useState<{ id: string; name: string } | null>(null);
  /** Suppression en attente de confirmation (« Supprimer ? Oui / Non » sur la ligne). */
  // Les modèles de la fenêtre sont relus après son rendu suivant : on relit la liste une seconde fois juste après.
  const refresh = () => {
    setSetupsRev((r) => r + 1);
    setTimeout(() => setSetupsRev((r) => r + 1), 60);
  };
  const [confirming, setConfirming] = useState<{ kind: "layout" | "setup"; id: string } | null>(null);
  const confirmDelete = () => {
    if (!confirming) return;
    if (confirming.kind === "layout") remove?.(confirming.id);
    else setups?.remove(confirming.id);
    setConfirming(null);
    refresh();
  };
  const askDelete = (kind: "layout" | "setup", id: string) => (e: MouseEvent) => {
    e.stopPropagation();
    setConfirming({ kind, id });
  };
  const confirmRow = (key: string, name: string) => (
    <div key={key} className="lq-ws-layouts__row lq-ws-layouts__confirm" role="group">
      <span className="lq-ws-layouts__name">{uiText(`Supprimer « ${name} » ?`, `Delete "${name}"?`, `¿Eliminar «${name}»?`)}</span>
      <button type="button" className="lq-ws-layouts__btn lq-ws-layouts__btn--danger" autoFocus onClick={(e) => { e.stopPropagation(); confirmDelete(); }}>{uiText("Oui", "Yes", "Sí")}</button>
      <button type="button" className="lq-ws-layouts__btn" onClick={(e) => { e.stopPropagation(); setConfirming(null); }}>{uiText("Non", "No", "No")}</button>
    </div>
  );
  const trash = (kind: "layout" | "setup", id: string, hover: boolean) => (
    <button type="button" className={["lq-ws-layouts__icon", hover && "lq-ws-layouts__icon--hover"].filter(Boolean).join(" ")} aria-label={uiText("Supprimer", "Delete", "Eliminar")} title={uiText("Supprimer", "Delete", "Eliminar")} onClick={askDelete(kind, id)}>
      <TrashIcon size={13} />
    </button>
  );
  const isConfirming = (kind: "layout" | "setup", id: string) => confirming?.kind === kind && confirming.id === id;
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

  const list = open || browse || naming !== null ? templates() : [];
  const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const existingLayout = naming?.trim() ? list.find((t) => sameName(t.name, naming)) : undefined;
  /** Nom nouveau : crée la disposition ; nom d'une disposition existante : la remplace (même id, même nom). */
  const submitLayout = () => {
    if (!naming?.trim()) return;
    if (existingLayout) {
      noteOpened(existingLayout.id);
      overwrite(existingLayout.id);
    } else saveAs(naming.trim());
    setNaming(null);
  };
  void setupsRev;
  const setupList = setups && (open || setupBrowse || setupNaming !== null) ? setups.list() : [];
  const existingSetup = setupNaming?.trim() ? setupList.find((t) => t.name.trim().toLowerCase() === setupNaming.trim().toLowerCase()) : undefined;
  const saveSetup = (name: string) => {
    setups?.save(name);
    setSetupNaming(null);
  };
  const activeId = open || browse ? activeTemplateId() : null;
  const q = query.trim().toLowerCase();
  const match = (s: string) => !q || s.toLowerCase().includes(q);
  const close = () => {
    setOpen(false);
    setConfirming(null);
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
              {list.filter((t) => match(t.name)).slice(0, 6).map((t) =>
                isConfirming("layout", t.id) ? (
                  confirmRow(t.id, t.name)
                ) : (
                  <div key={t.id} className="lq-ws-layouts__row lq-ws-layouts__row--hover">
                    <button type="button" role="menuitem" className={["lq-ws-layouts__item", t.id === activeId && "lq-ws-layouts__item--on"].filter(Boolean).join(" ")} onClick={() => { openLayout(t.id); close(); }}>
                      <FolderIcon size={13} />
                      <span className="lq-ws-layouts__name">{t.name}</span>
                      {t.id === activeId && <span className="lq-ws-layouts__muted">{uiText("Ouverte", "Open", "Abierta")}</span>}
                    </button>
                    {remove && trash("layout", t.id, true)}
                  </div>
                ),
              )}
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
                  {setupList.filter((t) => match(t.name)).slice(0, 6).map((t) =>
                    isConfirming("setup", t.id) ? (
                      confirmRow(t.id, t.name)
                    ) : (
                      <div key={t.id} className="lq-ws-layouts__row lq-ws-layouts__row--hover">
                        <button type="button" role="menuitem" className="lq-ws-layouts__item" title={uiText("Appliquer à la fenêtre active", "Apply to the active window", "Aplicar a la ventana activa")} onClick={() => { setups.apply(t.id); close(); }}>
                          <LayersIcon size={13} />
                          <span className="lq-ws-layouts__name">{t.name}</span>
                        </button>
                        {trash("setup", t.id, true)}
                      </div>
                    ),
                  )}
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
            <button type="button" className="lq-ws-layouts__btn lq-ws-layouts__btn--primary" disabled={!naming?.trim()} onClick={submitLayout}>
              {existingLayout ? uiText("Remplacer", "Replace", "Reemplazar") : uiText("Créer", "Create", "Crear")}
            </button>
          </div>
        }
      >
        <form onSubmit={(e) => { e.preventDefault(); submitLayout(); }}>
          <InputDropdown
            label={uiText("Nom de la disposition", "Layout name", "Nombre de la disposición")}
            placeholder={uiText("Nouveau nom de disposition", "New layout name", "Nuevo nombre de disposición")}
            inputValue={naming ?? ""}
            onInputChange={(v) => setNaming(v.slice(0, 60))}
            options={list.map((t) => ({ value: t.id, label: t.name, description: t.id === activeTemplateId() ? uiText("Disposition ouverte", "Open layout", "Disposición abierta") : undefined }))}
            value={existingLayout?.id ?? null}
            onChange={(_id, option) => setNaming(option.label)}
            emptyMessage={uiText("Nouveau nom : la disposition sera créée", "New name: the layout will be created", "Nombre nuevo: se creará la disposición")}
            helperText={
              existingLayout
                ? uiText(`« ${existingLayout.name} » existe déjà : elle sera remplacée par la disposition actuelle.`, `“${existingLayout.name}” already exists: it will be replaced by the current layout.`, `«${existingLayout.name}» ya existe: se reemplazará por la disposición actual.`)
                : uiText("La flèche liste les dispositions existantes, pour en remplacer une.", "The arrow lists existing layouts, to replace one.", "La flecha lista las disposiciones existentes, para reemplazar una.")
            }
          />
        </form>
      </Modal>
      <Modal open={browse} onClose={() => { setBrowse(false); setLayoutRenaming(null); setConfirming(null); }} title={uiText("Mes dispositions", "My layouts", "Mis disposiciones")} footer={null}>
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
            const row = (t: { id: string; name: string }, when?: number) => {
              const key = `${when ? "r" : "a"}-${t.id}`;
              if (isConfirming("layout", t.id)) return confirmRow(key, t.name);
              if (layoutRenaming?.id === t.id) {
                const commit = () => {
                  const name = layoutRenaming.name.trim();
                  if (name && name !== t.name) rename?.(t.id, name);
                  setLayoutRenaming(null);
                  refresh();
                };
                return (
                  <div key={key} className="lq-ws-layouts__row">
                    <input
                      className="lq-ws-layouts__input"
                      autoFocus
                      value={layoutRenaming.name}
                      maxLength={60}
                      aria-label={uiText("Nouveau nom", "New name", "Nuevo nombre")}
                      onChange={(e) => setLayoutRenaming({ id: t.id, name: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") { e.stopPropagation(); setLayoutRenaming(null); }
                        if (e.key === "Enter") commit();
                      }}
                      onBlur={commit}
                    />
                  </div>
                );
              }
              return (
                <div key={key} className="lq-ws-layouts__row">
                  <button type="button" className={["lq-ws-layouts__item", t.id === activeId && "lq-ws-layouts__item--on"].filter(Boolean).join(" ")} onClick={() => { openLayout(t.id); setBrowse(false); }}>
                    <FolderIcon size={13} />
                    <span className="lq-ws-layouts__name">{t.name}</span>
                    {t.id === activeId ? (
                      <span className="lq-ws-layouts__muted">{uiText("Ouverte", "Open", "Abierta")}</span>
                    ) : when ? (
                      <span className="lq-ws-layouts__muted">{new Date(when).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                    ) : null}
                  </button>
                  {rename && (
                    <button type="button" className="lq-ws-layouts__icon" aria-label={uiText("Renommer", "Rename", "Renombrar")} title={uiText("Renommer", "Rename", "Renombrar")} onClick={() => setLayoutRenaming({ id: t.id, name: t.name })}>
                      <PencilIcon size={13} />
                    </button>
                  )}
                  {remove && trash("layout", t.id, false)}
                </div>
              );
            };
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
                <button type="button" className="lq-ws-layouts__btn lq-ws-layouts__btn--primary" disabled={!setupNaming?.trim()} onClick={() => setupNaming?.trim() && saveSetup(existingSetup?.name ?? setupNaming.trim())}>
                  {existingSetup ? uiText("Remplacer", "Replace", "Reemplazar") : uiText("Enregistrer", "Save", "Guardar")}
                </button>
              </div>
            }
          >
            <p className="lq-ws-layouts__muted lq-ws-layouts__hint">{uiText("Indicateurs, panneaux, type et style du graphique de la fenêtre active, sans le symbole ni les dessins.", "Indicators, panes, chart type and style of the active window, without the symbol or drawings.", "Indicadores, paneles, tipo y estilo del gráfico de la ventana activa, sin el símbolo ni los dibujos.")}</p>
            <form onSubmit={(e) => { e.preventDefault(); if (setupNaming?.trim()) saveSetup(existingSetup?.name ?? setupNaming.trim()); }}>
              <InputDropdown
                label={uiText("Nom du setup", "Setup name", "Nombre del setup")}
                placeholder={uiText("Nouveau nom de setup", "New setup name", "Nuevo nombre de setup")}
                inputValue={setupNaming ?? ""}
                onInputChange={(v) => setSetupNaming(v.slice(0, 60))}
                options={setupList.map((t) => ({ value: t.id, label: t.name }))}
                value={existingSetup?.id ?? null}
                onChange={(_id, option) => setSetupNaming(option.label)}
                emptyMessage={uiText("Nouveau nom : le setup sera créé", "New name: the setup will be created", "Nombre nuevo: se creará el setup")}
                helperText={
                  existingSetup
                    ? uiText(`« ${existingSetup.name} » existe déjà : il sera remplacé par le setup de la fenêtre active.`, `“${existingSetup.name}” already exists: it will be replaced by the active window's setup.`, `«${existingSetup.name}» ya existe: se reemplazará por el setup de la ventana activa.`)
                    : uiText("La flèche liste les setups existants, pour en remplacer un.", "The arrow lists existing setups, to replace one.", "La flecha lista los setups existentes, para reemplazar uno.")
                }
              />
            </form>
          </Modal>
          <Modal open={setupBrowse} onClose={() => { setSetupBrowse(false); setRenaming(null); setConfirming(null); }} title={uiText("Mes setups", "My setups", "Mis setups")} footer={null}>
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
                  ) : isConfirming("setup", t.id) ? (
                    confirmRow(t.id, t.name)
                  ) : (
                    <div key={t.id} className="lq-ws-layouts__row">
                      <button type="button" className="lq-ws-layouts__item" title={uiText("Appliquer à la fenêtre active", "Apply to the active window", "Aplicar a la ventana activa")} onClick={() => { setups.apply(t.id); setSetupBrowse(false); }}>
                        <LayersIcon size={13} />
                        <span className="lq-ws-layouts__name">{t.name}</span>
                      </button>
                      <button type="button" className="lq-ws-layouts__icon" aria-label={uiText("Renommer", "Rename", "Renombrar")} title={uiText("Renommer", "Rename", "Renombrar")} onClick={() => setRenaming({ id: t.id, name: t.name })}>
                        <PencilIcon size={13} />
                      </button>
                      {trash("setup", t.id, false)}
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
