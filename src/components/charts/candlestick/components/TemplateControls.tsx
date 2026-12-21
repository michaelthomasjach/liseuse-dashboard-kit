import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from "react";
import { shortcutLabel } from "../../internal/platformShortcut";
import { Modal } from "../../../primitives/Modal";
import { DropdownPanel } from "../../../primitives/DropdownPanel";
import { Input } from "../../../forms/Input";
import { SaveIcon, PlusIcon, FolderIcon, CheckIcon, TrashIcon, StarIcon } from "../../../icons";
import type { ChartTemplate, ChartTemplateMenuSection } from "../interfaces/ChartTemplate.interface";
import { uiText } from "../uiText";

/** Commandes des modèles appelées hors des boutons (menu contextuel sur téléphone, où les boutons sont masqués). */
export interface TemplateControlsHandle {
  save: () => void;
  saveAs: () => void;
  openList: () => void;
}

export interface TemplateControlsProps {
  /** Téléphone : les trois boutons (enregistrer, enregistrer sous, dossier) ne sont pas affichés ; les commandes restent
   *  accessibles par `controlRef` (menu contextuel du graphique). */
  hideButtons?: boolean;
  controlRef?: Ref<TemplateControlsHandle | null>;
  /** Bouton Enregistrer, « Enregistrer sous » et modèles enregistrés (`showTemplates`). Faux : le dossier seul, avec
   *  les rubriques de l'application (`menuSections`). Défaut true. */
  showSaved?: boolean;
  /** Rubriques de l'application sous les modèles (voir `CandlestickChartProps.templateMenuSections`). */
  menuSections?: ChartTemplateMenuSection[];
  templates: ChartTemplate[];
  activeTemplateId: string | null;
  /** Le « modèle au démarrage », ou `null`. */
  startupTemplateId?: string | null;
  /** Choisit (ou retire, si c'est déjà lui) le modèle au démarrage. Absent : le choix n'est pas proposé. */
  onToggleStartupTemplate?: (id: string) => void;
  isDirty: boolean;
  onSave: (name?: string) => void;
  onSaveAs: (name: string) => void;
  /** Remplace le contenu du modèle `id` par l'état du graphique, après confirmation dans la fenêtre du nom. */
  onOverwrite: (id: string) => void;
  onLoad: (id: string) => void;
  onDelete: (id: string) => void;
}

const noop = () => {};

/** Durée du tour de bordure, puis de la coche, de l'animation de sauvegarde. */
const SAVE_RING_MS = 650;
const SAVE_CHECK_MS = 1100;
/** Retour à l'icône « Enregistrer », qui réapparaît en fondu (voir charts-shared.css). */
const SAVE_BACK_MS = 260;

/** Save button + "saved templates" dropdown, right edge of the chart's own header — see
 *  `CandlestickChartProps.showTemplates`'s own doc for the exact save/load/dirty-guard rules
 *  this implements. Purely orchestration: every actual mutation (save/load/delete) is a call
 *  into `useChartTemplates` (passed in as the on* props above); this component only owns the
 *  transient UI state — which modal/dropdown is open, the name field, and a pending load id
 *  waiting on a save-or-discard decision. */
export function TemplateControls({
  showSaved = true,
  menuSections,
  templates,
  activeTemplateId,
  startupTemplateId = null,
  onToggleStartupTemplate,
  isDirty,
  onSave,
  onSaveAs,
  onOverwrite,
  onLoad,
  onDelete,
  hideButtons = false,
  controlRef,
}: TemplateControlsProps) {
  const sections = (menuSections ?? []).filter((s) => s.items.length > 0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownAnchorRef = useRef<HTMLButtonElement>(null);
  // "name": the header Save button's own first-time-save prompt (submitting overwrites nothing —
  // there's nothing active yet). "nameSaveAs": the "+" button's own prompt (submitting always
  // creates a new template, active or not). Both render the exact same modal shell, just with a
  // different title and a different onSave/onSaveAs call on submit.
  const [modal, setModal] = useState<"name" | "nameSaveAs" | "confirmDiscard" | null>(null);
  // Set only while `modal === "confirmDiscard"` (or the "name" modal it can hand off to, when
  // there's no active template to just overwrite) — which template the user actually clicked,
  // applied once they've decided whether to save the current one first.
  const [pendingLoadId, setPendingLoadId] = useState<string | null>(null);
  const [nameValue, setNameValue] = useState("");
  // Le modèle existant que la fenêtre du nom s'apprête à écraser : sa confirmation s'ouvre par-dessus tant qu'il est
  // défini (Annuler ou Échap la referment et rendent la main à la fenêtre du nom, restée ouverte dessous).
  const [overwriteTargetId, setOverwriteTargetId] = useState<string | null>(null);
  const pickLabelId = useId();
  // Briefly swaps the Save button's own icon to a checkmark — the only feedback an otherwise
  // silent "click Save, it just overwrites" action gets, same reasoning the symbol-search "+"
  // button (see onAddSymbolOverlay) turns into a checkmark once its own overlay is active.
  // Sauvegarde de changements : la bordure verte fait le tour du bouton (« ring »), puis une coche verte (« check »)
  // reste une seconde. Rien quand il n'y avait rien de nouveau à sauvegarder.
  const [saveAnim, setSaveAnim] = useState<"idle" | "ring" | "check" | "back">("idle");
  const saveTimers = useRef<number[]>([]);
  useEffect(() => () => saveTimers.current.forEach((t) => window.clearTimeout(t)), []);
  const justSaved = saveAnim === "check";

  /** `dirty` : l'état avant la sauvegarde (par défaut, celui affiché). */
  function flashSaved(dirty: boolean = isDirty) {
    if (!dirty) return;
    saveTimers.current.forEach((t) => window.clearTimeout(t));
    setSaveAnim("ring");
    saveTimers.current = [
      window.setTimeout(() => setSaveAnim("check"), SAVE_RING_MS),
      window.setTimeout(() => setSaveAnim("back"), SAVE_RING_MS + SAVE_CHECK_MS),
      window.setTimeout(() => setSaveAnim("idle"), SAVE_RING_MS + SAVE_CHECK_MS + SAVE_BACK_MS),
    ];
  }

  function closeModal() {
    setModal(null);
    setPendingLoadId(null);
    setOverwriteTargetId(null);
  }

  // Le modèle existant qui porte le nom saisi, à la casse et aux espaces autour près : c'est lui qu'« Enregistrer »
  // écrase. Sans lui, le bouton dit « Enregistrer sous » et crée un nouveau modèle.
  const normalizedName = nameValue.trim().toLowerCase();
  const matchingTemplate = normalizedName ? (templates.find((t) => t.name.trim().toLowerCase() === normalizedName) ?? null) : null;
  // La liste sous le champ : tous les modèles tant que rien n'est saisi, puis ceux dont le nom contient la saisie.
  const suggestedTemplates = normalizedName ? templates.filter((t) => t.name.toLowerCase().includes(normalizedName)) : templates;
  const overwriteTarget = templates.find((t) => t.id === overwriteTargetId) ?? null;

  // Sans bouton visible (téléphone), la liste s'ouvre sous l'en-tête du graphique.
  const panelAnchorRef = {
    get current(): HTMLElement | null {
      const btn = dropdownAnchorRef.current;
      return btn && btn.getClientRects().length > 0 ? btn : (btn?.closest<HTMLElement>(".lq-chart__header") ?? btn);
    },
  };
  useImperativeHandle(controlRef, () => ({
    save: () => handleSaveClick(),
    saveAs: () => handleSaveAsClick(),
    openList: () => setDropdownOpen(true),
  }));

  function handleSaveClick() {
    if (activeTemplateId) {
      onSave();
      flashSaved();
      return;
    }
    setNameValue("");
    setModal("name");
  }

  // The small "+" next to Save — always prompts for a name and always creates a new template,
  // regardless of whether one's already active (unlike the Save button itself, which overwrites
  // the active one when there is one). Never has a pending load behind it (only the discard-guard
  // modal sets that), so submitting it never needs to chain into a load afterward.
  function handleSaveAsClick() {
    setNameValue("");
    setModal("nameSaveAs");
  }

  function handleNameSubmit() {
    const trimmed = nameValue.trim();
    if (!trimmed) return;
    if (matchingTemplate) {
      setOverwriteTargetId(matchingTemplate.id);
      return;
    }
    if (modal === "nameSaveAs") {
      onSaveAs(trimmed);
      setModal(null);
      flashSaved();
      return;
    }
    onSave(trimmed);
    setModal(null);
    if (pendingLoadId) {
      onLoad(pendingLoadId);
      setPendingLoadId(null);
    } else {
      flashSaved();
    }
  }

  // Ctrl/Cmd+S: same intent as clicking the Save button, just without needing to reach for the
  // mouse. Unlike the drawing/indicator clipboard shortcuts elsewhere in this file, this one
  // isn't gated on focus — Ctrl+S has no competing meaning for a plain text input the way
  // Ctrl+C/Ctrl+V do, so intercepting the browser's own save-page dialog here is always what's
  // wanted. The one exception is the name modal's own input: submitting *that* (whichever of
  // "name"/"nameSaveAs" is open) is what a user mid-rename would actually expect from Ctrl+S,
  // not a second, redundant attempt to open the same modal over itself.
  //
  // Kept behind a ref (same reasoning as usePaneLayout's own reorderPanesRef) rather than listed
  // as effect dependencies — handleNameSubmit/handleSaveClick are plain closures, a fresh
  // reference every render, so depending on them directly would mean tearing down and
  // re-attaching this listener just as often; reading the latest version through a ref that's
  // kept in sync during render lets the listener itself mount exactly once.
  const saveShortcutRef = useRef(() => {});
  // Sans modèles (dossier des seules rubriques de l'application), Ctrl+S garde son effet habituel.
  const showSavedRef = useRef(showSaved);
  showSavedRef.current = showSaved;
  saveShortcutRef.current = () => {
    // La confirmation de remplacement attend une réponse explicite (Entrée, Remplacer ou Annuler) : un second Ctrl+S
    // n'écrase pas un modèle sans que la question ait été lue.
    if (overwriteTargetId) return;
    if (modal === "name" || modal === "nameSaveAs") handleNameSubmit();
    else handleSaveClick();
  };
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (!showSavedRef.current || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s") return;
      // Defers to the script editor's own Ctrl+S (see ScriptEditorPanel.tsx's own identical
      // check) when that's the window focus is actually in — both this header and a workspace's
      // shared script editor can be open/mounted at the same time, each with its own unscoped
      // global Ctrl+S listener; without this, one keypress would pop this modal *and* the
      // script editor's own "Enregistrer le script" at once.
      if (document.activeElement instanceof Element && document.activeElement.closest(".lq-script-window")) return;
      e.preventDefault();
      saveShortcutRef.current();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function handleRowClick(id: string) {
    setDropdownOpen(false);
    if (!isDirty) {
      onLoad(id);
      return;
    }
    setPendingLoadId(id);
    setModal("confirmDiscard");
  }

  // « Remplacer » dans la confirmation : le modèle garde son id, sa place et son statut (voir
  // `useChartTemplates.overwriteTemplate`). Un chargement en attente (fenêtre « Modifications non enregistrées ») suit,
  // sauf s'il visait ce même modèle, qui reflète alors déjà l'état du graphique.
  function handleConfirmOverwrite() {
    if (!overwriteTarget) return;
    onOverwrite(overwriteTarget.id);
    setOverwriteTargetId(null);
    setModal(null);
    if (pendingLoadId && pendingLoadId !== overwriteTarget.id) onLoad(pendingLoadId);
    else flashSaved();
    setPendingLoadId(null);
  }

  // "Enregistrer et charger" from the discard-guard modal: an active template just gets
  // overwritten in place, same as the header Save button; with no active template yet there's
  // nothing to overwrite, so this hands off to the same name modal the header button would've
  // opened — `pendingLoadId` stays set, handleNameSubmit picks the load back up once it resolves.
  function handleConfirmSave() {
    if (activeTemplateId) {
      onSave();
      setModal(null);
      // `onSave`'s own state update hasn't landed yet in this synchronous handler (React batches
      // it) — calling `onLoad` right after would read `templates` as it was *before* the save,
      // stale-reloading whatever was last saved and undoing the very change `onSave` just made.
      // Harmless for a genuinely different pending template (its own entry wasn't touched by the
      // save either way) but actively wrong when re-confirming the *same* one that's already
      // active: there's nothing left to load anyway, since saving already brought the live layout
      // and the template back in sync.
      if (pendingLoadId && pendingLoadId !== activeTemplateId) {
        onLoad(pendingLoadId);
      }
      setPendingLoadId(null);
      return;
    }
    setNameValue("");
    setModal("name");
  }

  function handleConfirmDiscard() {
    setModal(null);
    if (pendingLoadId) {
      onLoad(pendingLoadId);
      setPendingLoadId(null);
    }
  }

  const activeTemplate = templates.find((t) => t.id === activeTemplateId) ?? null;
  const startupTemplate = templates.find((t) => t.id === startupTemplateId) ?? null;
  // Ce que dit l'icône « Enregistrer » : l'action, et — comme le point d'un fichier modifié dans un éditeur — ce qui
  // n'est pas encore enregistré dans un modèle.
  const saveAction = activeTemplate
    ? uiText(
        `Enregistrer le modèle « ${activeTemplate.name} » (${shortcutLabel("S")})`,
        `Save template "${activeTemplate.name}" (${shortcutLabel("S")})`,
        `Guardar la plantilla «${activeTemplate.name}» (${shortcutLabel("S")})`,
      )
    : uiText(
        `Enregistrer comme nouveau modèle (${shortcutLabel("S")})`,
        `Save as new template (${shortcutLabel("S")})`,
        `Guardar como nueva plantilla (${shortcutLabel("S")})`,
      );
  const dirtyText = !isDirty
    ? null
    : activeTemplate
      ? uiText(
          `Modifications non enregistrées dans le modèle « ${activeTemplate.name} »`,
          `Unsaved changes in template "${activeTemplate.name}"`,
          `Cambios sin guardar en la plantilla «${activeTemplate.name}»`,
        )
      : uiText("Ces indicateurs ne sont enregistrés dans aucun modèle", "These indicators are not saved in any template", "Estos indicadores no están guardados en ninguna plantilla");
  const saveLabel = dirtyText ? `${dirtyText}. ${saveAction}` : saveAction;
  // Le dossier : les modèles enregistrés, ou seulement les rubriques de l'application.
  const folderLabel = showSaved ? uiText("Modèles enregistrés", "Saved templates", "Plantillas guardadas") : sections.length === 1 ? (sections[0]?.label ?? uiText("Modèles", "Templates", "Plantillas")) : uiText("Modèles", "Templates", "Plantillas");

  return (
    <>
      {/* Just a plain flex group here — pushing this to the header's own far right edge is
          .lq-chart__header-right's job (see ChartHeader), shared with the link button so both
          land flush together instead of each claiming their own leftover space. */}
      <div className="lq-chart__header-templates" hidden={hideButtons || undefined}>
        {showSaved && (
        <>
        <button
          type="button"
          className={[
            "lq-chart__icon-button",
            "lq-chart__template-save",
            dirtyText && "lq-chart__template-save--dirty",
            saveAnim !== "idle" && `lq-chart__template-save--${saveAnim}`,
          ]
            .filter(Boolean)
            .join(" ")}
          onClick={handleSaveClick}
          aria-label={saveLabel}
          title={saveLabel}
          data-dirty={dirtyText ? "true" : undefined}
        >
          {justSaved ? <CheckIcon size={14} /> : <SaveIcon size={14} />}
          {dirtyText && saveAnim === "idle" && <span className="lq-chart__template-dirty-dot" aria-hidden="true" />}
          {(saveAnim === "ring" || saveAnim === "check") && (
            // Le contour du bouton, tracé de 0 à 360° depuis le coin haut gauche, puis effacé en s'élargissant pendant
            // la coche (même élément : l'animation du tour ne repart pas ; voir charts-shared.css).
            <svg className="lq-chart__template-save-ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <rect x="2" y="2" width="96" height="96" rx="14" pathLength="100" style={{ animationDuration: `${SAVE_RING_MS}ms` }} />
            </svg>
          )}
        </button>
        {/* "Enregistrer sous" — always a new template, distinct from Save itself overwriting the
            active one. Same icon size as every other header button, not a smaller one — a
            visibly undersized glyph next to its peers just read as a rendering glitch. */}
        <button
          type="button"
          className="lq-chart__icon-button"
          onClick={handleSaveAsClick}
          aria-label={uiText("Enregistrer sous (nouveau modèle)", "Save as (new template)", "Guardar como (nueva plantilla)")}
          title={uiText("Enregistrer sous (nouveau modèle)", "Save as (new template)", "Guardar como (nueva plantilla)")}
        >
          <PlusIcon size={14} />
        </button>
        </>
        )}
        <button
          ref={dropdownAnchorRef}
          type="button"
          className={["lq-chart__icon-button", dropdownOpen && "lq-chart__icon-button--active"].filter(Boolean).join(" ")}
          onClick={() => setDropdownOpen((o) => !o)}
          aria-label={folderLabel}
          title={folderLabel}
        >
          <FolderIcon size={14} />
        </button>
      </div>
      <DropdownPanel
        open={dropdownOpen}
        onClose={() => setDropdownOpen(false)}
        anchorRef={panelAnchorRef}
        placement="bottom"
        header={
          <div className="lq-dropdown-panel__header-row">
            <span>{folderLabel}</span>
            {showSaved && <span className="lq-dropdown-panel__header-count">{templates.length}</span>}
          </div>
        }
      >
        {!showSaved ? null : templates.length === 0 ? (
          <p className="lq-chart__template-empty">{uiText("Aucun modèle enregistré.", "No saved templates.", "Ninguna plantilla guardada.")}</p>
        ) : (
          templates.map((t) => (
            <div
              key={t.id}
              className={["lq-chart__template-row", t.id === activeTemplateId && "lq-chart__template-row--active"].filter(Boolean).join(" ")}
            >
              <button type="button" className="lq-chart__template-row-name" onClick={() => handleRowClick(t.id)}>
                {t.id === activeTemplateId && <CheckIcon size={12} />}
                {t.name}
              </button>
              {onToggleStartupTemplate && (
                <button
                  type="button"
                  className={["lq-chart__template-row-startup", t.id === startupTemplateId && "lq-chart__template-row-startup--on"].filter(Boolean).join(" ")}
                  onClick={() => onToggleStartupTemplate(t.id)}
                  aria-pressed={t.id === startupTemplateId}
                  aria-label={
                    t.id === startupTemplateId
                      ? uiText(`Ne plus ouvrir le graphique avec « ${t.name} »`, `Stop opening the chart with "${t.name}"`, `Dejar de abrir el gráfico con «${t.name}»`)
                      : uiText(`Modèle au démarrage : « ${t.name} »`, `Startup template: "${t.name}"`, `Plantilla de inicio: «${t.name}»`)
                  }
                  title={t.id === startupTemplateId ? uiText("Modèle au démarrage (cliquer pour le retirer)", "Startup template (click to remove)", "Plantilla de inicio (clic para quitarla)") : uiText("Choisir comme modèle au démarrage", "Set as startup template", "Elegir como plantilla de inicio")}
                >
                  <StarIcon size={12} />
                </button>
              )}
              <button type="button" className="lq-chart__template-row-delete" onClick={() => onDelete(t.id)} aria-label={`${uiText("Supprimer", "Delete", "Eliminar")} ${t.name}`}>
                <TrashIcon size={12} />
              </button>
            </div>
          ))
        )}
        {showSaved && onToggleStartupTemplate && templates.length > 0 && (
          <p className="lq-chart__template-startup">
            {uiText("Modèle au démarrage :", "Startup template:", "Plantilla de inicio:")} <strong>{startupTemplate ? startupTemplate.name : uiText("aucun", "none", "ninguna")}</strong>
            <br />
            <span>
              {startupTemplate
                ? uiText(
                    "Appliqué à l'ouverture d'un graphique que vous n'avez pas encore modifié ; les autres rouvrent tels que vous les avez laissés.",
                    "Applied when opening a chart you haven't changed yet; the others reopen as you left them.",
                    "Se aplica al abrir un gráfico que aún no ha modificado; los demás se reabren tal como los dejó.",
                  )
                : uiText(
                    "Choisissez-en un avec l'étoile. Sans lui, chaque graphique rouvre tel que vous l'avez laissé.",
                    "Pick one with the star. Without it, each chart reopens as you left it.",
                    "Elija una con la estrella. Sin ella, cada gráfico se reabre tal como lo dejó.",
                  )}
            </span>
          </p>
        )}
        {/* Rubriques de l'application, sous les modèles : un titre, puis ses entrées (coche sur le choix en cours,
            entrée grisée avec son motif au survol). */}
        {sections.map((s) => (
          <div key={s.id} className="lq-chart__template-section" role="group" aria-label={s.label}>
            <p className="lq-chart__template-section-title">{s.label}</p>
            {s.items.map((item) => {
              const hint = item.disabled ? item.disabledReason : item.description;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={[
                    "lq-chart__template-menu-item",
                    item.active && "lq-chart__template-menu-item--active",
                    item.disabled && "lq-chart__template-menu-item--disabled",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  // Pas l'attribut `disabled` : le motif doit rester lisible au survol.
                  aria-disabled={item.disabled || undefined}
                  aria-current={item.active || undefined}
                  title={hint}
                  onClick={() => {
                    if (item.disabled) return;
                    setDropdownOpen(false);
                    item.onSelect();
                  }}
                >
                  {item.active && <CheckIcon size={12} />}
                  <span className="lq-chart__template-menu-label">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </DropdownPanel>

      {(modal === "name" || modal === "nameSaveAs") && (
        <Modal
          open
          // Confirmation ouverte par-dessus : Échap ne ferme qu'elle (chaque Modal écoute Échap sur la fenêtre).
          onClose={overwriteTarget ? noop : closeModal}
          title={modal === "nameSaveAs" ? uiText("Enregistrer sous", "Save as", "Guardar como") : uiText("Enregistrer le modèle", "Save template", "Guardar la plantilla")}
          footer={
            <div className="lq-chart__edit-drawing-footer">
              <button type="button" className="lq-chart__reset-button" onClick={closeModal}>
                {uiText("Annuler", "Cancel", "Cancelar")}
              </button>
              <button type="button" className="lq-chart__confirm-button" onClick={handleNameSubmit} disabled={!nameValue.trim()}>
                {matchingTemplate ? uiText("Enregistrer", "Save", "Guardar") : uiText("Enregistrer sous", "Save as", "Guardar como")}
              </button>
            </div>
          }
        >
          <Input
            label={uiText("Nom du modèle", "Template name", "Nombre de la plantilla")}
            value={nameValue}
            onChange={(e) => setNameValue(e.target.value)}
            placeholder={uiText("Ex. Analyse technique complète", "E.g. Full technical analysis", "Ej. Análisis técnico completo")}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") handleNameSubmit();
            }}
          />
          {templates.length > 0 && (
            <div className="lq-chart__template-pick">
              <p className="lq-chart__template-pick-label" id={pickLabelId}>
                {uiText("Remplacer un modèle existant", "Replace an existing template", "Reemplazar una plantilla existente")}
              </p>
              {suggestedTemplates.length === 0 ? (
                <p className="lq-chart__template-pick-empty">{uiText("Aucun modèle de ce nom : un nouveau modèle sera créé.", "No template with this name: a new template will be created.", "Ninguna plantilla con este nombre: se creará una nueva plantilla.")}</p>
              ) : (
                <div className="lq-chart__template-pick-list" role="group" aria-labelledby={pickLabelId}>
                  {suggestedTemplates.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={["lq-chart__template-pick-option", t.id === matchingTemplate?.id && "lq-chart__template-pick-option--selected"].filter(Boolean).join(" ")}
                      aria-pressed={t.id === matchingTemplate?.id}
                      onClick={() => setNameValue(t.name)}
                    >
                      {t.id === matchingTemplate?.id && <CheckIcon size={12} />}
                      <span>{t.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </Modal>
      )}

      {overwriteTarget && (
        <Modal
          open
          onClose={() => setOverwriteTargetId(null)}
          title={uiText("Remplacer le modèle", "Replace template", "Reemplazar la plantilla")}
          footer={
            <div className="lq-chart__edit-drawing-footer">
              <button type="button" className="lq-chart__reset-button" onClick={() => setOverwriteTargetId(null)}>
                {uiText("Annuler", "Cancel", "Cancelar")}
              </button>
              {/* Focus à l'ouverture : Entrée valide. */}
              <button type="button" className="lq-chart__confirm-button" onClick={handleConfirmOverwrite} data-autofocus>
                {uiText("Remplacer", "Replace", "Reemplazar")}
              </button>
            </div>
          }
        >
          <p className="lq-chart__template-confirm-text">
            Remplacer le modèle « {overwriteTarget.name} » ? Son contenu actuel sera remplacé par l'état du graphique.
          </p>
        </Modal>
      )}

      {modal === "confirmDiscard" && (
        <Modal
          open
          onClose={closeModal}
          title={uiText("Modifications non enregistrées", "Unsaved changes", "Cambios sin guardar")}
          footer={
            <div className="lq-chart__edit-drawing-footer">
              <button type="button" className="lq-chart__reset-button" onClick={handleConfirmDiscard}>
                {uiText("Charger sans enregistrer", "Load without saving", "Cargar sin guardar")}
              </button>
              <button type="button" className="lq-chart__confirm-button" onClick={handleConfirmSave}>
                {uiText("Enregistrer et charger", "Save and load", "Guardar y cargar")}
              </button>
            </div>
          }
        >
          <p className="lq-chart__template-confirm-text">
            {uiText(
              "La disposition actuelle des indicateurs/panneaux n'est pas enregistrée. L'enregistrer avant de charger l'autre modèle ?",
              "The current indicator/pane layout is not saved. Save it before loading the other template?",
              "La disposición actual de indicadores/paneles no está guardada. ¿Guardarla antes de cargar la otra plantilla?",
            )}
          </p>
        </Modal>
      )}
    </>
  );
}
