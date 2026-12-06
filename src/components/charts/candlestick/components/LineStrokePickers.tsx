import { useRef, useState } from "react";
import { Popover } from "../../../forms/Popover";
import { uiText } from "../uiText";

/** Styles de trait proposés par la barre d'un dessin et par les lignes de niveau des indicateurs. */
export type DrawingLineStyle = "solid" | "dashed" | "dotted";
export const LINE_STYLE_OPTIONS: readonly DrawingLineStyle[] = ["solid", "dashed", "dotted"];
/** Noms des styles de trait, dans la langue de l'interface (lus à chaque accès). */
export const LINE_STYLE_LABELS: Record<DrawingLineStyle, string> = {
  get solid() {
    return uiText("Trait plein", "Solid", "Línea continua");
  },
  get dashed() {
    return uiText("Tirets", "Dashed", "Discontinua");
  },
  get dotted() {
    return uiText("Pointillés rapprochés", "Dotted", "Punteada");
  },
};
/** Séparateur entre un nom et sa valeur dans une infobulle (« Style du trait : Tirets », « Line style: Dashed »). */
const labelSep = () => uiText(" : ", ": ", ": ");
const LINE_STYLE_DASH: Record<DrawingLineStyle, string | undefined> = { solid: undefined, dashed: "5 3", dotted: "1.5 2" };

/** Épaisseurs proposées pour une ligne de niveau, en px. */
export const LEVEL_LINE_WIDTH_OPTIONS: readonly number[] = [1, 2, 3, 4];

/** Aperçu d'un style de trait : un segment de 22 px. */
export function LineStylePreview({ style, width = 2 }: { style: DrawingLineStyle; width?: number }) {
  return (
    <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true">
      <line x1="1" y1="5" x2="21" y2="5" stroke="currentColor" strokeWidth={width} strokeDasharray={LINE_STYLE_DASH[style]} strokeLinecap={style === "dotted" ? "round" : "butt"} />
    </svg>
  );
}

/** Bouton « Style du trait » (aperçu du trait choisi) et son menu : trait plein, tirets, pointillés rapprochés. */
export function LineStylePicker({ value, onChange, ariaLabel = uiText("Style du trait", "Line style", "Estilo de línea") }: { value: DrawingLineStyle; onChange: (style: DrawingLineStyle) => void; ariaLabel?: string }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="lq-chart__icon-button"
        onClick={() => setOpen((o) => !o)}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-pressed={open}
        title={`${ariaLabel}${labelSep()}${LINE_STYLE_LABELS[value]}`}
      >
        <LineStylePreview style={value} />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={buttonRef} placement="bottom">
        <div className="lq-chart__tool-menu" role="menu" aria-label={ariaLabel}>
          {LINE_STYLE_OPTIONS.map((s) => (
            <button
              key={s}
              type="button"
              role="menuitemradio"
              aria-checked={s === value}
              className={["lq-chart__tool-menu-option", s === value && "lq-chart__tool-menu-option--selected"].filter(Boolean).join(" ")}
              onClick={() => {
                onChange(s);
                setOpen(false);
              }}
            >
              <LineStylePreview style={s} />
              {LINE_STYLE_LABELS[s]}
            </button>
          ))}
        </div>
      </Popover>
    </>
  );
}

/** Bouton « Épaisseur » (valeur en px) et son menu, comme celui de la barre d'un dessin. */
export function LineWidthPicker({
  value,
  onChange,
  options = LEVEL_LINE_WIDTH_OPTIONS,
  ariaLabel = uiText("Épaisseur du trait", "Line thickness", "Grosor de la línea"),
}: {
  value: number;
  onChange: (width: number) => void;
  options?: readonly number[];
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const shown = uiText(String(value).replace(".", ","), String(value), String(value).replace(".", ","));
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="lq-chart__icon-button lq-chart__line-width-button"
        onClick={() => setOpen((o) => !o)}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-pressed={open}
        title={`${ariaLabel}${labelSep()}${shown} px`}
      >
        <span>{shown}px</span>
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={buttonRef} placement="bottom">
        <div className="lq-chart__tool-menu" role="menu" aria-label={ariaLabel}>
          {options.map((w) => (
            <button
              key={w}
              type="button"
              role="menuitemradio"
              aria-checked={w === value}
              className={["lq-chart__tool-menu-option", w === value && "lq-chart__tool-menu-option--selected"].filter(Boolean).join(" ")}
              onClick={() => {
                onChange(w);
                setOpen(false);
              }}
            >
              <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true">
                <line x1="1" y1="5" x2="21" y2="5" stroke="currentColor" strokeWidth={w} />
              </svg>
              {w}px
            </button>
          ))}
        </div>
      </Popover>
    </>
  );
}
