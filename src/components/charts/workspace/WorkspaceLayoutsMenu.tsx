import { useRef, useState } from "react";
import { ChevronDownIcon, FolderIcon, GridIcon, PlusIcon, SaveIcon, SearchIcon, UploadCloudIcon } from "../../icons";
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
}

export interface WorkspaceLayoutsMenuProps extends WorkspaceLayoutsControls {
  tabs?: WorkspaceTab[];
  activeTabId?: string;
  onSelectTab?: (id: string) => void;
}

/** Menu « Dispositions », à droite du logo : onglets ouverts, dispositions enregistrées, nouvelle, sauvegarder, partager,
 *  ouvrir, explorer. Remplace les boutons de modèles de l'en-tête de chaque fenêtre. */
export function WorkspaceLayoutsMenu({ templates, activeTemplateId, load, saveAs, overwrite, onShare, onExplore, tabs, activeTabId, onSelectTab }: WorkspaceLayoutsMenuProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [naming, setNaming] = useState<string | null>(null);
  const [browse, setBrowse] = useState(false);
  const [browseQuery, setBrowseQuery] = useState("");
  const ref = useRef<HTMLButtonElement>(null);
  const list = open || browse ? templates() : [];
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
                <button key={t.id} type="button" role="menuitem" className={["lq-ws-layouts__item", t.id === activeId && "lq-ws-layouts__item--on"].filter(Boolean).join(" ")} onClick={() => { load(t.id); close(); }}>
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
          {list.filter((t) => !browseQuery.trim() || t.name.toLowerCase().includes(browseQuery.trim().toLowerCase())).map((t) => (
            <button key={t.id} type="button" className={["lq-ws-layouts__item", t.id === activeId && "lq-ws-layouts__item--on"].filter(Boolean).join(" ")} onClick={() => { load(t.id); setBrowse(false); }}>
              <FolderIcon size={13} />
              <span className="lq-ws-layouts__name">{t.name}</span>
              {t.id === activeId && <span className="lq-ws-layouts__muted">{uiText("Ouverte", "Open", "Abierta")}</span>}
            </button>
          ))}
          {list.length === 0 && <p className="lq-ws-layouts__muted">{uiText("Aucune disposition enregistrée pour l'instant.", "No saved layout yet.", "Aún no hay disposiciones guardadas.")}</p>}
        </div>
      </Modal>
    </>
  );
}
