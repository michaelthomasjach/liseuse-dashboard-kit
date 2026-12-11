import { useRef, useState, type MouseEvent } from "react";
import { ChevronDownIcon, FolderIcon, LayersIcon, MenuIcon, PencilIcon, SaveIcon, SearchIcon, TrashIcon, UploadCloudIcon } from "../../icons";
import { Popover } from "../../forms/Popover";
import { Modal } from "../../primitives/Modal";
import { InputDropdown } from "../../forms/InputDropdown";
import { TabLayoutIcon, TabTickerLabel } from "./tabTicker";
import { uiText } from "../candlestick/uiText";
import { defaultSymbolLogoColor } from "../candlestick/symbolSearchCatalog";
import type { WorkspaceTab } from "./WorkspaceTopBar";

/** Ce que le menu « Dispositions » sait faire : les modèles de la fenêtre active (enregistrés sur le compte). */
export interface WorkspaceLayoutsControls {
  /** Lu à l'ouverture du menu : la liste change quand on enregistre. */
  templates: () => { id: string; name: string }[];
  /** Résumé d'une disposition pour la fenêtre « Mes dispositions » : ses fenêtres (symbole, unité de temps, logo) et sa
   *  dernière ouverture. Absent, ou `undefined` (disposition enregistrée avant) : ligne réduite au nom. */
  describe?: (id: string) => WorkspaceLayoutSummary | undefined;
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
export interface WorkspaceLayoutSummary {
  windows: { symbol?: string; timeframe?: string; logoUrl?: string }[];
  /** Dernière ouverture (ms). */
  openedAt?: number;
}

export interface WorkspaceSetupSummary {
  id: string;
  name: string;
  /** Indicateurs et scripts du setup, par nom court (« RSI », « MACD »). */
  items?: string[];
  /** Nombre de panneaux (graphique des prix compris). */
  panes?: number;
  /** Type de graphique, en clair (« Bougies »). */
  chartType?: string;
}

export interface WorkspaceSetupsControls {
  list: () => WorkspaceSetupSummary[];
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
export function WorkspaceLayoutsMenu({ templates, describe, activeTemplateId, load, saveAs, overwrite, remove, rename, onShare, onExplore, setups, tabs, activeTabId, onSelectTab }: WorkspaceLayoutsMenuProps) {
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
  const [sortBy, setSortBy] = useState<"opened" | "name">("opened");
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
        <MenuIcon size={14} />
        <ChevronDownIcon size={11} />
      </button>
      <Popover open={open} onClose={close} anchorRef={ref} placement="bottom">
        <div className="lq-ws-layouts" role="menu">
          {tabs && tabs.filter((t) => match(t.label)).length > 0 && (
            <>
              <div className="lq-ws-layouts__title">{uiText("Onglets ouverts", "Open tabs", "Pestañas abiertas")}</div>
              {tabs.filter((t) => match(t.label)).map((t) => (
                <button key={t.id} type="button" role="menuitem" className={["lq-ws-layouts__item", t.id === activeTabId && "lq-ws-layouts__item--on"].filter(Boolean).join(" ")} onClick={() => { onSelectTab?.(t.id); close(); }}>
                  <TabLayoutIcon tab={t} />
                  <span className="lq-ws-layouts__name"><TabTickerLabel tab={t} /></span>
                  {t.info?.symbols[0] && <span className="lq-ws-layouts__muted">{t.info.symbols.map((x) => `${x.symbol}${x.timeframe ? ` · ${x.timeframe}` : ""}`).join(", ")}</span>}
                </button>
              ))}
            </>
          )}
          {tabs && tabs.length > 0 && <div className="lq-ws-layouts__sep" />}
          <div className="lq-ws-layouts__title">{uiText("Dispositions", "Layouts", "Disposiciones")}</div>
          {/* Plus de « Nouvelle disposition » : « Sauvegarder une disposition » ouvre la fenêtre de nom, avec la liste des
              dispositions existantes pour en remplacer une (la disposition ouverte est proposée d'emblée). */}
          <button
            type="button"
            role="menuitem"
            className="lq-ws-layouts__item"
            onClick={() => {
              close();
              const id = activeTemplateId();
              setNaming((id && templates().find((t) => t.id === id)?.name) || "");
            }}
          >
            <SaveIcon size={13} /> <span className="lq-ws-layouts__name">{uiText("Sauvegarder une disposition", "Save a layout", "Guardar una disposición")}</span>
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
              <div className="lq-ws-layouts__title">{uiText("Setups", "Setups", "Setups")}</div>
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
      <Modal open={browse} onClose={() => { setBrowse(false); setLayoutRenaming(null); setConfirming(null); }} title={uiText("Mes dispositions", "My layouts", "Mis disposiciones")} footer={null} className="lq-ws-layouts__modal">
        <div className="lq-ws-layouts__toolbar">
          <label className="lq-ws-layouts__search">
            <SearchIcon size={13} />
            <input value={browseQuery} onChange={(e) => setBrowseQuery(e.target.value)} placeholder={uiText("Chercher une disposition", "Search a layout", "Buscar una disposición")} />
          </label>
          <select className="lq-ws-layouts__sort" value={sortBy} onChange={(e) => setSortBy(e.target.value as "opened" | "name")} aria-label={uiText("Trier par", "Sort by", "Ordenar por")}>
            <option value="opened">{uiText("Dernière ouverture", "Last opened", "Última apertura")}</option>
            <option value="name">{uiText("Nom", "Name", "Nombre")}</option>
          </select>
        </div>
        <div className="lq-ws-layouts__browse">
          {(() => {
            const q = browseQuery.trim().toLowerCase();
            const opened = readOpened();
            const info = (id: string) => {
              const d = describe?.(id);
              return { windows: d?.windows ?? [], openedAt: d?.openedAt ?? opened[id] };
            };
            const rows = list
              .filter((t) => !q || t.name.toLowerCase().includes(q))
              .map((t) => ({ ...t, ...info(t.id) }))
              .sort((a, b) => (sortBy === "name" ? a.name.localeCompare(b.name) : (b.openedAt ?? 0) - (a.openedAt ?? 0) || a.name.localeCompare(b.name)));
            return rows.map((t) => {
              const key = t.id;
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
              const main = t.windows.find((w) => w.symbol);
              const n = t.windows.length;
              const detail = n
                ? [
                    n > 1 ? uiText(`${n} graphiques`, `${n} charts`, `${n} gráficos`) : uiText("1 graphique", "1 chart", "1 gráfico"),
                    t.windows.filter((w) => w.symbol).map((w) => `${w.symbol}${w.timeframe ? ` ${shortTimeframe(w.timeframe)}` : ""}`).join(", "),
                  ].filter(Boolean).join(" · ")
                : null;
              return (
                <div key={key} className="lq-ws-layouts__row lq-ws-layouts__row--hover">
                  <button type="button" className={["lq-ws-layouts__item lq-ws-layouts__entry", t.id === activeId && "lq-ws-layouts__item--on"].filter(Boolean).join(" ")} onClick={() => { openLayout(t.id); setBrowse(false); }}>
                    <span className="lq-ws-layouts__logo" style={main?.logoUrl ? undefined : { backgroundColor: main?.symbol ? defaultSymbolLogoColor(hashOf(main.symbol)) : undefined }}>
                      {main?.logoUrl ? <img src={main.logoUrl} alt="" /> : main?.symbol ? initialsOf(main.symbol) : <FolderIcon size={14} />}
                    </span>
                    <span className="lq-ws-layouts__text">
                      <span className="lq-ws-layouts__name lq-ws-layouts__strong">{t.name}</span>
                      {detail && <span className="lq-ws-layouts__sub" title={detail}>{detail}</span>}
                    </span>
                    {t.id === activeId ? (
                      <span className="lq-ws-layouts__muted">{uiText("Ouverte", "Open", "Abierta")}</span>
                    ) : t.openedAt ? (
                      <span className="lq-ws-layouts__muted" title={new Date(t.openedAt).toLocaleString()}>{relativeDay(t.openedAt)}</span>
                    ) : null}
                  </button>
                  {rename && (
                    <button type="button" className="lq-ws-layouts__icon lq-ws-layouts__icon--hover" aria-label={uiText("Renommer", "Rename", "Renombrar")} title={uiText("Renommer", "Rename", "Renombrar")} onClick={() => setLayoutRenaming({ id: t.id, name: t.name })}>
                      <PencilIcon size={13} />
                    </button>
                  )}
                  {remove && trash("layout", t.id, true)}
                </div>
              );
            });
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
          <Modal open={setupBrowse} onClose={() => { setSetupBrowse(false); setRenaming(null); setConfirming(null); }} title={uiText("Mes setups", "My setups", "Mis setups")} footer={null} className="lq-ws-layouts__modal">
            <label className="lq-ws-layouts__search">
              <SearchIcon size={13} />
              <input value={setupQuery} onChange={(e) => setSetupQuery(e.target.value)} placeholder={uiText("Chercher un setup", "Search a setup", "Buscar un setup")} />
            </label>
            <div className="lq-ws-layouts__browse">
              {setupList
                .filter((t) => !setupQuery.trim() || t.name.toLowerCase().includes(setupQuery.trim().toLowerCase()))
                .sort((a, b) => a.name.localeCompare(b.name))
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
                    <div key={t.id} className="lq-ws-layouts__row lq-ws-layouts__row--hover">
                      <button type="button" className="lq-ws-layouts__item lq-ws-layouts__entry" title={uiText("Appliquer à la fenêtre active", "Apply to the active window", "Aplicar a la ventana activa")} onClick={() => { setups.apply(t.id); setSetupBrowse(false); }}>
                        <span className="lq-ws-layouts__logo lq-ws-layouts__logo--icon"><LayersIcon size={14} /></span>
                        <span className="lq-ws-layouts__text">
                          <span className="lq-ws-layouts__name lq-ws-layouts__strong">{t.name}</span>
                          {setupDetail(t) && <span className="lq-ws-layouts__sub" title={setupDetail(t)}>{setupDetail(t)}</span>}
                        </span>
                        {t.chartType && <span className="lq-ws-layouts__muted">{t.chartType}</span>}
                      </button>
                      <button type="button" className="lq-ws-layouts__icon lq-ws-layouts__icon--hover" aria-label={uiText("Renommer", "Rename", "Renombrar")} title={uiText("Renommer", "Rename", "Renombrar")} onClick={() => setRenaming({ id: t.id, name: t.name })}>
                        <PencilIcon size={13} />
                      </button>
                      {trash("setup", t.id, true)}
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


/** « RSI, MACD · 3 panneaux » : contenu d'un setup en une ligne. */
function setupDetail(t: WorkspaceSetupSummary): string {
  const parts: string[] = [];
  if (t.items?.length) parts.push(t.items.join(", "));
  if (t.panes) parts.push(t.panes > 1 ? uiText(`${t.panes} panneaux`, `${t.panes} panes`, `${t.panes} paneles`) : uiText("1 panneau", "1 pane", "1 panel"));
  return parts.join(" · ");
}

function hashOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Dernière ouverture en clair : « aujourd'hui », « hier », le jour de la semaine dans les 7 derniers jours, sinon
 *  la date courte (« 3 déc. », avec l'année si ce n'est pas l'année en cours). */
export function relativeDay(at: number, now = Date.now()): string {
  const day = (t: number) => {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const diff = Math.round((day(now) - day(at)) / 86_400_000);
  if (diff <= 0) return uiText("aujourd'hui", "today", "hoy");
  if (diff === 1) return uiText("hier", "yesterday", "ayer");
  const locale = uiText("fr-FR", "en-US", "es-ES");
  if (diff < 7) return new Date(at).toLocaleDateString(locale, { weekday: "long" });
  const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  return new Date(at).toLocaleDateString(locale, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
}

/** « 1hour » → « 1h », « 15min » → « 15m », « 1day » → « 1J »… ; une valeur inconnue reste telle quelle. */
function shortTimeframe(tf: string): string {
  const m = /^(\d+)\s*(min|minute|m|hour|h|day|d|week|w|month|mo)s?$/i.exec(tf.trim());
  if (!m) return tf;
  const unit = m[2].toLowerCase();
  const u = unit.startsWith("mi") || unit === "m" ? "m" : unit.startsWith("h") ? "h" : unit.startsWith("d") ? uiText("J", "D", "D") : unit.startsWith("w") ? uiText("S", "W", "S") : "M";
  return `${m[1]}${u}`;
}

/** Deux premiers caractères alphanumériques du ticker (« S&P 500 » → « SP »). */
function initialsOf(symbol: string): string {
  return symbol.replace(/^[^:]*:/, "").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "?";
}
