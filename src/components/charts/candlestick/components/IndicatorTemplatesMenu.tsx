import { useRef, useState } from "react";
import { DropdownPanel } from "../../../primitives/DropdownPanel";
import { ChevronDownIcon, TrashIcon } from "../../../icons";
import type { IndicatorTemplate } from "../indicatorPresets";
import { uiText } from "../uiText";

export interface IndicatorTemplatesMenuProps {
  /** Nom du type, pour l'en-tête (« RSI », « MACD »…). */
  kindLabel: string;
  /** Les modèles de ce type d'indicateur. */
  templates: IndicatorTemplate[];
  onApply: (template: IndicatorTemplate) => void;
  /** Enregistre les réglages affichés sous ce nom (un modèle du même nom est remplacé). */
  onSave: (name: string) => void;
  onDelete: (id: string) => void;
  /** « Rétablir les valeurs par défaut » : actif quand un réglage s'en écarte. */
  canReset: boolean;
  onReset: () => void;
}

/**
 * Bouton « Modèles » du pied des paramètres d'un indicateur, comme sur TradingView : les modèles enregistrés pour ce
 * type (un clic applique ses réglages, la corbeille le supprime), « Enregistrer comme modèle… » et « Rétablir les
 * valeurs par défaut ».
 */
export function IndicatorTemplatesMenu({ kindLabel, templates, onApply, onSave, onDelete, canReset, onReset }: IndicatorTemplatesMenuProps) {
  const anchorRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const close = () => {
    setOpen(false);
    setNaming(false);
    setName("");
  };
  const trimmed = name.trim().toLowerCase();
  const replaces = trimmed ? templates.find((t) => t.name.trim().toLowerCase() === trimmed) : undefined;

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        className="lq-ind-settings__button lq-ind-settings__templates-button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {uiText("Modèles", "Templates", "Plantillas")}
        <ChevronDownIcon size={14} />
      </button>
      <DropdownPanel
        open={open}
        onClose={close}
        anchorRef={anchorRef}
        placement="top"
        width={280}
        header={
          <div className="lq-dropdown-panel__header-row">
            <span>{uiText("Modèles", "Templates", "Plantillas")} · {kindLabel}</span>
            <span className="lq-dropdown-panel__header-count">{templates.length}</span>
          </div>
        }
        footer={
          <div className="lq-ind-settings__templates-footer">
            {naming ? (
              <form
                className="lq-chart__styles-menu-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!name.trim()) return;
                  onSave(name);
                  close();
                }}
              >
                <input
                  className="lq-chart__styles-menu-input"
                  value={name}
                  autoFocus
                  placeholder={uiText("Nom du modèle", "Template name", "Nombre de la plantilla")}
                  aria-label={uiText("Nom du modèle", "Template name", "Nombre de la plantilla")}
                  onChange={(e) => setName(e.target.value)}
                />
                <button type="submit" className="lq-chart__styles-menu-action" disabled={!name.trim()}>
                  {replaces ? uiText("Remplacer", "Replace", "Reemplazar") : uiText("Enregistrer", "Save", "Guardar")}
                </button>
              </form>
            ) : (
              <button type="button" role="menuitem" className="lq-ind-settings__menu-item" onClick={() => setNaming(true)}>
                {uiText("Enregistrer comme modèle…", "Save as template…", "Guardar como plantilla…")}
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              className="lq-ind-settings__menu-item"
              disabled={!canReset}
              onClick={() => {
                onReset();
                close();
              }}
            >
              {uiText("Rétablir les valeurs par défaut", "Reset to defaults", "Restablecer los valores por defecto")}
            </button>
          </div>
        }
      >
        {templates.length === 0 ? (
          <p className="lq-chart__template-empty">{uiText("Aucun modèle pour cet indicateur.", "No template for this indicator.", "Ninguna plantilla para este indicador.")}</p>
        ) : (
          <div role="menu" aria-label={`${uiText("Modèles", "Templates", "Plantillas")} · ${kindLabel}`}>
            {templates.map((t) => (
              <div key={t.id} className="lq-chart__template-row">
                <button
                  type="button"
                  role="menuitem"
                  className="lq-chart__template-row-name"
                  title={uiText(`Appliquer le modèle « ${t.name} »`, `Apply the template "${t.name}"`, `Aplicar la plantilla «${t.name}»`)}
                  onClick={() => {
                    onApply(t);
                    close();
                  }}
                >
                  {t.name}
                </button>
                <button type="button" className="lq-chart__template-row-delete" onClick={() => onDelete(t.id)} aria-label={uiText(`Supprimer le modèle « ${t.name} »`, `Delete the template "${t.name}"`, `Eliminar la plantilla «${t.name}»`)} title={uiText("Supprimer", "Delete", "Eliminar")}>
                  <TrashIcon size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </DropdownPanel>
    </>
  );
}
