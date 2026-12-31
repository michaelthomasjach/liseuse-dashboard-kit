/**
 * Un seul format de nombres dans tout le kit, quelle que soit la langue de l'interface : le point pour les décimales et
 * l'espace fine insécable pour les milliers (« 27 516.10 », « 1 234 567 », « −0.45% »).
 *
 * La langue garde tout le reste : les règles de regroupement (« 1234 » en espagnol), la place de la devise, les
 * suffixes compacts, les chiffres. Seuls les séparateurs changent, et l'espace avant le signe « % » disparaît
 * (« 12.5% » dans toutes les langues, comme l'en-tête du graphique).
 *
 * - `numberFormat(locales, options)` : à la place de `new Intl.NumberFormat(locales, options)`, même interface.
 * - `formatNumber(value, locales, options)` : à la place de `value.toLocaleString(locales, options)`, formateurs gardés
 *   en cache.
 * - `installDotDecimalNumbers()` : pour une application, applique ce format à tout `Intl.NumberFormat` et à tout
 *   `Number.prototype.toLocaleString` de la page (le code de l'application et les bibliothèques), une fois au démarrage.
 */

/** Séparateur décimal de tous les nombres. */
export const DECIMAL_SEPARATOR = ".";
/** Séparateur des milliers : espace fine insécable (U+202F), celle du français. */
export const GROUP_SEPARATOR = "\u202F";

const FIXED = Symbol.for("lq.dotDecimalNumbers");

/** Le constructeur natif, gardé avant une éventuelle installation globale. */
const NativeNumberFormat: typeof Intl.NumberFormat = Intl.NumberFormat;

type Parts = Intl.NumberFormatPart[];

/** Les parties d'un nombre aux séparateurs du site : point décimal, espace fine des milliers, pas d'espace avant « % ». */
export function fixNumberParts<P extends { type: string; value: string }>(parts: P[]): P[] {
  const out: P[] = [];
  for (const part of parts) {
    if (part.type === "decimal") out.push({ ...part, value: DECIMAL_SEPARATOR });
    else if (part.type === "group") out.push({ ...part, value: GROUP_SEPARATOR });
    else if (part.type === "percentSign") {
      const prev = out[out.length - 1];
      if (prev && prev.type === "literal" && /^\s+$/.test(prev.value)) out.pop();
      out.push(part);
    } else out.push(part);
  }
  return out;
}

const join = (parts: { value: string }[]) => {
  let s = "";
  for (const p of parts) s += p.value;
  return s;
};

type RangeCapable = Intl.NumberFormat & {
  formatRange?: (start: number | bigint, end: number | bigint) => string;
  formatRangeToParts?: (start: number | bigint, end: number | bigint) => Parts;
};

/** Pose sur un formateur natif les méthodes au format du site (propriétés propres : `instanceof` reste vrai). */
function fixFormatter(nf: Intl.NumberFormat): Intl.NumberFormat {
  const target = nf as RangeCapable & { [FIXED]?: true };
  if (target[FIXED]) return nf;
  const proto = NativeNumberFormat.prototype as RangeCapable;
  const nativeToParts = proto.formatToParts;
  const toParts = (value?: number | bigint) => fixNumberParts(nativeToParts.call(nf, value as number));
  const props: PropertyDescriptorMap = {
    [FIXED]: { value: true },
    format: { value: (value?: number | bigint) => join(toParts(value)), configurable: true, writable: true },
    formatToParts: { value: toParts, configurable: true, writable: true },
  };
  const nativeRangeToParts = proto.formatRangeToParts;
  if (typeof nativeRangeToParts === "function") {
    const rangeParts = (start: number | bigint, end: number | bigint) => fixNumberParts(nativeRangeToParts.call(nf, start, end));
    props.formatRangeToParts = { value: rangeParts, configurable: true, writable: true };
    props.formatRange = { value: (start: number | bigint, end: number | bigint) => join(rangeParts(start, end)), configurable: true, writable: true };
  }
  Object.defineProperties(nf, props);
  return nf;
}

/** `new Intl.NumberFormat(locales, options)` au format du site (point décimal, espace fine des milliers). */
export function numberFormat(locales?: string | string[], options?: Intl.NumberFormatOptions): Intl.NumberFormat {
  return fixFormatter(new NativeNumberFormat(locales, options));
}

const cache = new Map<string, Intl.NumberFormat>();
const CACHE_LIMIT = 400;

function cachedFormat(locales?: string | string[], options?: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${Array.isArray(locales) ? locales.join(",") : (locales ?? "")}|${options ? JSON.stringify(options) : ""}`;
  let nf = cache.get(key);
  if (!nf) {
    if (cache.size >= CACHE_LIMIT) cache.clear();
    nf = numberFormat(locales, options);
    cache.set(key, nf);
  }
  return nf;
}

/** `value.toLocaleString(locales, options)` au format du site : « 27 516.10 » en français comme en anglais. */
export function formatNumber(value: number | bigint, locales?: string | string[], options?: Intl.NumberFormatOptions): string {
  return cachedFormat(locales, options).format(value);
}

/** Lit un nombre saisi : point ou virgule décimale, espaces des milliers ignorés (« 27 516.10 », « 1,5 »). `NaN` si
 *  la saisie n'est pas un nombre. */
export function parseNumberInput(text: string): number {
  const t = text.replace(/[\s\u202F\u00A0]/g, "").replace(/\u2212/g, "-");
  if (t === "") return Number.NaN;
  // Une seule virgule et pas de point : virgule décimale (« 1,5 »). Sinon les virgules sont des milliers (« 1,234.5 »).
  const normalized = t.includes(".") ? t.replace(/,/g, "") : t.replace(",", ".");
  return Number(normalized);
}

let installed = false;

/**
 * Applique le format du site à toute la page : `Intl.NumberFormat` (avec ou sans `new`) et
 * `Number.prototype.toLocaleString` / `BigInt.prototype.toLocaleString` donnent le point décimal et l'espace fine des
 * milliers, dans toutes les langues. À appeler une fois au démarrage de l'application, avant le premier rendu.
 * Les dates (`Date.prototype.toLocaleString`, `Intl.DateTimeFormat`) ne changent pas.
 */
export function installDotDecimalNumbers(): void {
  if (installed) return;
  installed = true;
  const Native = NativeNumberFormat;
  let Patched: typeof Intl.NumberFormat | null = null;
  Patched = new Proxy(Native, {
    construct(target, args: unknown[], newTarget): object {
      return fixFormatter(Reflect.construct(target, args, newTarget === Patched ? target : newTarget) as Intl.NumberFormat);
    },
    apply(target, _this, args: unknown[]): Intl.NumberFormat {
      return fixFormatter(Reflect.construct(target, args) as Intl.NumberFormat);
    },
  });
  Object.defineProperty(Intl, "NumberFormat", { value: Patched, writable: true, configurable: true, enumerable: false });
  const numberValue = Number.prototype.valueOf;
  Object.defineProperty(Number.prototype, "toLocaleString", {
    value: function toLocaleString(this: number, locales?: string | string[], options?: Intl.NumberFormatOptions) {
      return formatNumber(numberValue.call(this), locales, options);
    },
    writable: true,
    configurable: true,
    enumerable: false,
  });
  if (typeof BigInt === "function") {
    const bigintValue = BigInt.prototype.valueOf;
    Object.defineProperty(BigInt.prototype, "toLocaleString", {
      value: function toLocaleString(this: bigint, locales?: string | string[], options?: Intl.NumberFormatOptions) {
        return formatNumber(bigintValue.call(this), locales, options);
      },
      writable: true,
      configurable: true,
      enumerable: false,
    });
  }
}
