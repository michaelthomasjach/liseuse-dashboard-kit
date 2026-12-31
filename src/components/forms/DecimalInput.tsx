import { forwardRef, useEffect, useRef, useState, type InputHTMLAttributes } from "react";
import { parseNumberInput } from "../../theme/numberFormat";

export interface DecimalInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange" | "step" | "min" | "max" | "defaultValue"> {
  /** Valeur affichée ; vide (`""`, `null`, `undefined`) : champ vide. */
  value: number | "" | null | undefined;
  /** Chaque saisie lisible : le nombre, ou `null` quand le champ est vidé. Une saisie en cours illisible (« - ») ne
   *  l'appelle pas. Les flèches ↑ / ↓ ajoutent ou retirent `step`, borné par `min` / `max`. */
  onValueChange: (value: number | null) => void;
  step?: number;
  min?: number;
  max?: number;
}

const decimalsOf = (n: number) => (String(n).split(".")[1] ?? "").length;

/**
 * Champ numérique nu (un `<input>` sans habillage, aux classes de l'appelant) qui affiche toujours le point décimal.
 * Un `<input type="number">` affiche les décimales au format du navigateur (« 1,5 » dans un Chrome français) : ce champ
 * est un texte au clavier décimal, qui accepte le point comme la virgule à la saisie et garde le texte tapé pendant
 * l'édition (« 3. » ne redevient pas « 3 »).
 */
export const DecimalInput = forwardRef<HTMLInputElement, DecimalInputProps>(function DecimalInput(
  { value, onValueChange, step = 1, min, max, onFocus, onBlur, onKeyDown, ...rest },
  ref,
) {
  const shown = value === "" || value === null || value === undefined || !Number.isFinite(value) ? "" : String(value);
  const [draft, setDraft] = useState<string | null>(null);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setDraft(null);
  }, [shown]);

  const clamp = (n: number) => {
    let v = n;
    if (min !== undefined) v = Math.max(min, v);
    if (max !== undefined) v = Math.min(max, v);
    return v;
  };

  return (
    <input
      ref={ref}
      {...rest}
      type="text"
      inputMode="decimal"
      value={draft ?? shown}
      onFocus={(e) => {
        focused.current = true;
        onFocus?.(e);
      }}
      onBlur={(e) => {
        focused.current = false;
        setDraft(null);
        onBlur?.(e);
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.defaultPrevented || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
        e.preventDefault();
        const current = parseNumberInput(draft ?? shown);
        const base = Number.isFinite(current) ? current : (min ?? 0);
        const digits = Math.max(decimalsOf(step), decimalsOf(base));
        const next = clamp(Number((base + (e.key === "ArrowUp" ? step : -step)).toFixed(Math.min(10, digits))));
        setDraft(String(next));
        onValueChange(next);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === "") {
          onValueChange(null);
          return;
        }
        const n = parseNumberInput(raw);
        if (Number.isFinite(n)) onValueChange(n);
      }}
    />
  );
});
