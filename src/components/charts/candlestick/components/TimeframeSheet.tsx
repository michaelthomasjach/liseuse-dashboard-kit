import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon, StarIcon } from "../../../icons";
import { LqThemeProvider, useLqTheme } from "../../../../theme";
import { uiText } from "../uiText";

/** Une unité de temps de la feuille : valeur, libellé complet (nom accessible) et libellé court affiché. */
export interface TimeframeSheetOption {
  value: string;
  label: string;
  short: string;
}

/** Un groupe de la feuille (« Minutes », « Heures »…) ; sans titre pour une liste à plat. */
export interface TimeframeSheetGroup {
  label?: string;
  options: TimeframeSheetOption[];
}

/** Ce que fait un appui sur une case : en mode normal il choisit l'unité, en mode « favoris » il l'ajoute ou la retire
 *  des favoris. Jamais les deux, et jamais l'un à la place de l'autre : la case entière ne fait qu'une chose. */
export function timeframeSheetTap(editing: boolean): "select" | "toggle-favorite" {
  return editing ? "toggle-favorite" : "select";
}

/** Requête média du téléphone au doigt : la feuille remplace la liste déroulante seulement là. */
export const TIMEFRAME_SHEET_QUERY = "(pointer: coarse) and (max-width: 900px)";

/** Vrai sur un téléphone au doigt (écran de 900 px au plus, pointeur grossier), suivi en direct. */
export function useTimeframeSheetMedia(): boolean {
  const [on, setOn] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(TIMEFRAME_SHEET_QUERY).matches);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(TIMEFRAME_SHEET_QUERY);
    const update = () => setOn(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);
  return on;
}

export interface TimeframeSheetBodyProps {
  groups: TimeframeSheetGroup[];
  current: string | undefined;
  /** Favoris ; absent : pas de favoris (ni bouton « Favoris », ni étoiles). */
  favorites?: string[];
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  onSelect: (value: string) => void;
  onToggleFavorite?: (value: string) => void;
  onClose: () => void;
}

/** Contenu de la feuille des unités de temps (téléphone). Chaque case est un seul grand bouton : l'étoile des favoris
 *  n'y est qu'un repère dessiné, jamais une cible. Les favoris se règlent dans un mode à part (« Favoris »), où un
 *  appui sur une case l'ajoute ou la retire, sans changer l'unité du graphique. */
export function TimeframeSheetBody({ groups, current, favorites, editing, onEditingChange, onSelect, onToggleFavorite, onClose }: TimeframeSheetBodyProps) {
  const canEdit = !!favorites && !!onToggleFavorite;
  const isEditing = canEdit && editing;
  const favSet = new Set(favorites ?? []);
  const all = groups.flatMap((g) => g.options);
  // Les favoris d'abord, dans l'ordre de la liste, comme dans la barre de l'ordinateur ; pas en mode favoris, où chaque
  // unité n'apparaît qu'une fois.
  const favGroup: TimeframeSheetGroup | null =
    !isEditing && favSet.size > 0 ? { label: uiText("Favoris", "Favorites", "Favoritos"), options: all.filter((o) => favSet.has(o.value)) } : null;
  const shown = favGroup && favGroup.options.length > 0 ? [favGroup, ...groups] : groups;
  const tap = (value: string) => {
    if (timeframeSheetTap(isEditing) === "toggle-favorite") onToggleFavorite?.(value);
    else {
      onSelect(value);
      onClose();
    }
  };
  return (
    <>
      <div className="lq-tf-sheet__head">
        <div className="lq-tf-sheet__title">
          {isEditing ? uiText("Choisir les favoris", "Choose favorites", "Elegir favoritos") : uiText("Unité de temps", "Timeframe", "Temporalidad")}
        </div>
        {canEdit && (
          <button
            type="button"
            className={["lq-tf-sheet__edit", isEditing && "lq-tf-sheet__edit--on"].filter(Boolean).join(" ")}
            aria-pressed={isEditing}
            onClick={() => onEditingChange(!isEditing)}
          >
            {isEditing ? (
              uiText("Terminé", "Done", "Listo")
            ) : (
              <>
                <StarIcon size={16} />
                {uiText("Favoris", "Favorites", "Favoritos")}
              </>
            )}
          </button>
        )}
        <button type="button" className="lq-tf-sheet__close" aria-label={uiText("Fermer", "Close", "Cerrar")} onClick={onClose}>
          <CloseIcon size={20} />
        </button>
      </div>
      {isEditing && (
        <p className="lq-tf-sheet__hint">
          {uiText(
            "Touchez une unité pour l'ajouter aux favoris ou l'en retirer.",
            "Tap a timeframe to add it to or remove it from favorites.",
            "Toque una temporalidad para añadirla a favoritos o quitarla.",
          )}
        </p>
      )}
      <div className="lq-tf-sheet__body">
        {shown.map((g, gi) => (
          <div key={`${g.label ?? ""}-${gi}`} className="lq-tf-sheet__group">
            {g.label && <div className="lq-tf-sheet__group-label">{g.label}</div>}
            <div className="lq-tf-sheet__grid">
              {g.options.map((o) => {
                const fav = favSet.has(o.value);
                const selected = o.value === current;
                return (
                  <button
                    key={o.value}
                    type="button"
                    className={[
                      "lq-tf-sheet__cell",
                      !isEditing && selected && "lq-tf-sheet__cell--selected",
                      fav && "lq-tf-sheet__cell--fav",
                      isEditing && "lq-tf-sheet__cell--editing",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-label={
                      isEditing
                        ? fav
                          ? uiText(`Retirer ${o.label} des favoris`, `Remove ${o.label} from favorites`, `Quitar ${o.label} de favoritos`)
                          : uiText(`Ajouter ${o.label} aux favoris`, `Add ${o.label} to favorites`, `Añadir ${o.label} a favoritos`)
                        : fav
                          ? `${o.label}, ${uiText("favori", "favorite", "favorito")}`
                          : o.label
                    }
                    aria-pressed={isEditing ? fav : undefined}
                    aria-current={!isEditing && selected ? "true" : undefined}
                    data-tf-value={o.value}
                    onClick={() => tap(o.value)}
                  >
                    {o.short}
                    {(fav || isEditing) && (
                      <span className="lq-tf-sheet__star" aria-hidden="true">
                        <StarIcon size={isEditing ? 14 : 10} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

export interface TimeframeSheetProps extends Omit<TimeframeSheetBodyProps, "editing" | "onEditingChange"> {
  open: boolean;
}

/** Téléphone : la liste des unités de temps s'ouvre en feuille depuis le bas de l'écran, avec de grandes cases. */
export function TimeframeSheet({ open, onClose, ...rest }: TimeframeSheetProps) {
  const theme = useLqTheme();
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!open) {
      setEditing(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <LqThemeProvider palette={theme.palette} surface={theme.surface} font={theme.font} style={{ display: "contents" }}>
      <div className="lq-tf-sheet">
        <div className="lq-tf-sheet__backdrop" onClick={onClose} aria-hidden="true" />
        <div className="lq-tf-sheet__panel" role="dialog" aria-modal="true" aria-label={uiText("Unités de temps", "Timeframes", "Temporalidades")}>
          <div className="lq-tf-sheet__grab" aria-hidden="true" />
          <TimeframeSheetBody {...rest} onClose={onClose} editing={editing} onEditingChange={setEditing} />
        </div>
      </div>
    </LqThemeProvider>,
    document.body,
  );
}
