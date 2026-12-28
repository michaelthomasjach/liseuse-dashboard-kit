import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "../../../icons";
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
  onSelect: (value: string) => void;
  onClose: () => void;
}

/** Contenu de la feuille des unités de temps (téléphone) : seulement les unités, chacune une seule fois, par groupe.
 *  Chaque case est un seul grand bouton ; un appui choisit l'unité et ferme la feuille. Pas de favoris sur téléphone
 *  (ni groupe « Favoris », ni étoile, ni mode de réglage) : ils restent réglables sur l'ordinateur. */
export function TimeframeSheetBody({ groups, current, onSelect, onClose }: TimeframeSheetBodyProps) {
  const tap = (value: string) => {
    onSelect(value);
    onClose();
  };
  return (
    <>
      <div className="lq-tf-sheet__head">
        <div className="lq-tf-sheet__title">{uiText("Unité de temps", "Timeframe", "Temporalidad")}</div>
        <button type="button" className="lq-tf-sheet__close" aria-label={uiText("Fermer", "Close", "Cerrar")} onClick={onClose}>
          <CloseIcon size={20} />
        </button>
      </div>
      <div className="lq-tf-sheet__body">
        {groups.map((g, gi) => (
          <div key={`${g.label ?? ""}-${gi}`} className="lq-tf-sheet__group">
            {g.label && <div className="lq-tf-sheet__group-label">{g.label}</div>}
            <div className="lq-tf-sheet__grid">
              {g.options.map((o) => {
                const selected = o.value === current;
                return (
                  <button
                    key={o.value}
                    type="button"
                    className={["lq-tf-sheet__cell", selected && "lq-tf-sheet__cell--selected"].filter(Boolean).join(" ")}
                    aria-label={o.label}
                    aria-current={selected ? "true" : undefined}
                    data-tf-value={o.value}
                    onClick={() => tap(o.value)}
                  >
                    {o.short}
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

export interface TimeframeSheetProps extends TimeframeSheetBodyProps {
  open: boolean;
}

/** Téléphone : la liste des unités de temps s'ouvre en feuille depuis le bas de l'écran, avec de grandes cases. */
export function TimeframeSheet({ open, onClose, ...rest }: TimeframeSheetProps) {
  const theme = useLqTheme();
  useEffect(() => {
    if (!open) return;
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
          <TimeframeSheetBody {...rest} onClose={onClose} />
        </div>
      </div>
    </LqThemeProvider>,
    document.body,
  );
}
