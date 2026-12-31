import { numberFormat } from "../../../theme/numberFormat";
/**
 * Nombre de décimales d'un cours selon l'instrument, à la convention du marché :
 *
 * | Instrument                                        | Décimales                                   |
 * | ------------------------------------------------- | ------------------------------------------- |
 * | Paire de devises (EUR/USD, GBP/USD, USD/CHF…)     | 4 (le pip ; jamais la 5e, la « pipette »)   |
 * | Paire contre le yen (USD/JPY, EUR/JPY…)           | 2                                           |
 * | Paire à gros nombres (USD/HUF, USD/KRW, USD/IDR…) | 2                                           |
 * | Or, platine, palladium (XAU/USD…)                 | 2                                           |
 * | Argent (XAG/USD)                                  | 3                                           |
 * | Indice dollar (DXY, DX)                           | 3                                           |
 * | Taux et rendements (US10Y, ^TNX…)                 | 3                                           |
 * | Cryptos                                           | 2, plus sous 1 000 pour garder 4 chiffres significatifs (0,5234 ; 0,08123) |
 * | Actions, ETF, indices, matières premières         | 2 ; sous 1, au moins 4 (0,0345) et 3 chiffres significatifs (0,00123) |
 *
 * Les métadonnées du fournisseur (`minTick` / `tickSize`, `pricescale` à la TradingView) passent devant la détection,
 * sauf pour une paire de devises, bornée au pip. Sans type d'actif, le symbole suffit le plus souvent : « EURUSD »,
 * « EUR/USD », « EURUSD=X », « FX:EURUSD », « BTC-USD », « ^TNX », « US10Y », « DX-Y.NYB ».
 */
export interface InstrumentPriceInfo {
  /** Ticker ou nom affiché (« EURUSD=X », « EUR/USD », « AAPL »). */
  symbol?: string | null;
  /** Type d'actif : « FX » / « FOREX » / « CURRENCY », « STOCK », « ETF », « INDEX », « COMMODITY », « CRYPTO »,
   *  « RATE » / « BOND » / « YIELD », « CFD »… (casse indifférente). */
  kind?: string | null;
  /** Cours de référence (le dernier), pour les petits cours et les cryptos. */
  price?: number | null;
  /** Devise de cotation, quand le symbole ne la dit pas (« JPY »). */
  currency?: string | null;
  /** Pas de cotation du fournisseur (0,0001 → 4 décimales). */
  minTick?: number | null;
  /** Échelle de prix à la TradingView (10 000 → 4 décimales). */
  pricescale?: number | null;
}

const MAX_DECIMALS = 8;

/** Devises ISO courantes : un ticker de six lettres fait de deux d'entre elles est une paire. */
const CURRENCIES = new Set(
  (
    "USD EUR JPY GBP CHF CAD AUD NZD CNY CNH HKD SGD SEK NOK DKK PLN CZK HUF TRY ZAR MXN BRL INR KRW IDR THB TWD PHP MYR " +
    "RUB ILS SAR AED CLP COP PEN ARS VND ISK RON BGN HRK KZT NGN EGP PKR QAR KWD"
  ).split(" "),
);
/** Devises cotées en gros nombres : leur pip est le centième (USD/JPY 151,23 ; USD/HUF 362,15 ; USD/KRW 1 380,50). */
const HUNDREDTH_PIP = new Set(["JPY", "HUF", "KRW", "IDR", "CLP", "COP", "VND", "ISK", "KZT", "NGN", "PKR", "ARS"]);
/** Métaux cotés comme une devise (XAU/USD) : or, platine, palladium au centième ; argent au millième. */
const METALS: Record<string, number> = { XAU: 2, XPT: 2, XPD: 2, XAG: 3 };
/** Matières premières dont le pas est plus fin que le centime (contrats Yahoo « =F » et noms TradingView). */
const FINE_COMMODITIES: Record<string, number> = { NG: 3, NATGAS: 3, HG: 4, COPPER: 4, SI: 3, SILVER: 3 };
const CRYPTO_BASES = new Set(
  "BTC ETH SOL XRP ADA DOGE DOT AVAX LTC LINK BCH TRX MATIC POL SHIB XLM ATOM UNI ETC BNB TON NEAR APT ARB OP SUI PEPE XMR".split(" "),
);

const clamp = (d: number) => Math.max(0, Math.min(MAX_DECIMALS, Math.round(d)));

/** Décimales qu'il faut pour lire `n` chiffres significatifs de `price` (0 pour un grand nombre). */
function significantDecimals(price: number, n: number): number {
  const a = Math.abs(price);
  if (!Number.isFinite(a) || a === 0) return 0;
  return Math.max(0, n - 1 - Math.floor(Math.log10(a)));
}

/** Décimales d'un pas de cotation (0,0001 → 4, 0,25 → 2, 5 → 0). */
function tickDecimals(tick: number): number {
  for (let d = 0; d <= MAX_DECIMALS; d++) if (Math.abs(Math.round(tick * 10 ** d) - tick * 10 ** d) < 1e-6) return d;
  return MAX_DECIMALS;
}

/** Le ticker nu, en capitales : sans place (« FX: », « OANDA: »), sans suffixe Yahoo (« =X », « =F »), ni séparateur. */
function bareTicker(symbol: string): { raw: string; compact: string } {
  const raw = symbol.trim().toUpperCase().replace(/^[A-Z0-9_]+:/, "");
  const compact = raw.replace(/=X$/, "").replace(/[\s/._-]/g, "");
  return { raw, compact };
}

type Detected =
  | { type: "fx"; base: string; quote: string }
  | { type: "metal"; decimals: number }
  | { type: "dollarIndex" }
  | { type: "rate" }
  | { type: "crypto" }
  | { type: "fineCommodity"; decimals: number }
  | { type: "other" };

/** Type d'actif ramené à un code : les libellés affichés (« Devise », « Currency », « Action », « Taux »…) comptent aussi. */
function normalizedKind(kind: string | null | undefined): string {
  const k = (kind ?? "").trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/^(FX|FOREX|CURRENCY|CURRENCIES|CCY|DEVISES?|DIVISAS?)$/.test(k)) return "FX";
  if (/^(STOCK|STOCKS|EQUITY|ACTIONS?|ACCION(ES)?)$/.test(k)) return "STOCK";
  if (/^(RATES?|BONDS?|YIELDS?|TAUX|TASAS?|OBLIGATIONS?)$/.test(k)) return "RATE";
  if (/^(CRYPTOS?|CRYPTOCURRENCY|CRIPTOS?)$/.test(k)) return "CRYPTO";
  return k;
}

function detect(info: InstrumentPriceInfo): Detected {
  const kind = normalizedKind(info.kind);
  // Une action ou un ETF au ticker trompeur (« DX », « OP ») n'est ni un indice dollar ni une crypto.
  const equity = kind === "STOCK" || kind === "ETF" || kind === "EQUITY";
  const { raw, compact } = info.symbol && !equity ? bareTicker(info.symbol) : { raw: "", compact: "" };
  if (/^(\$|DXY?|\$DXY|DX-Y\.NYB|DX=F|DX1!|USDX)$/.test(raw)) return { type: "dollarIndex" };
  const pair = /^([A-Z]{3})([A-Z]{3})$/.exec(compact);
  if (pair) {
    const [, base, quote] = pair;
    if (METALS[base] !== undefined && CURRENCIES.has(quote)) return { type: "metal", decimals: METALS[base] };
    if (CURRENCIES.has(base) && CURRENCIES.has(quote)) return { type: "fx", base, quote };
  }
  if (kind === "RATE" || kind === "BOND" || kind === "YIELD" || kind === "RATES") return { type: "rate" };
  // Rendements : US10Y, DE10Y, FR10Y, US02Y, GB30Y… et les indices CBOE de Yahoo (^TNX, ^TYX, ^FVX, ^IRX).
  if (/^[A-Z]{2}\d{1,2}[YM]$/.test(compact) || /^\^(TNX|TYX|FVX|IRX)$/.test(raw)) return { type: "rate" };
  const cryptoBase = /^([A-Z0-9]{2,6})(USDT|USDC|USD|EUR|BTC)$/.exec(compact)?.[1];
  if (kind === "CRYPTO" || (cryptoBase && CRYPTO_BASES.has(cryptoBase)) || CRYPTO_BASES.has(compact)) return { type: "crypto" };
  if (kind === "FX") {
    const q = (info.currency ?? "").toUpperCase();
    return { type: "fx", base: "", quote: CURRENCIES.has(q) ? q : "" };
  }
  const future = /^([A-Z]{1,6})(=F|1!)?$/.exec(raw.replace(/=F$/, ""))?.[1];
  if (future && FINE_COMMODITIES[future] !== undefined && (kind === "COMMODITY" || /=F$|1!$/.test(raw) || future.length > 2)) {
    return { type: "fineCommodity", decimals: FINE_COMMODITIES[future] };
  }
  return { type: "other" };
}

/** Décimales du pip d'une paire : 2 contre le yen et les devises à gros nombres, 4 sinon. Une paire cotée sous 0,1
 *  (JPY/USD 0,006631) garde ses chiffres significatifs. */
function pipDecimals(quote: string, price: number | null | undefined): number {
  // Devise de cotation inconnue (paire nommée « Dollar / yen ») : un cours de 50 ou plus est coté en gros nombres.
  const pip = HUNDREDTH_PIP.has(quote) || (quote === "" && typeof price === "number" && price >= 50) ? 2 : 4;
  return typeof price === "number" && price > 0 && price < 0.1 ? Math.max(pip, significantDecimals(price, 4)) : pip;
}

/** Nombre de décimales d'un cours de cet instrument (voir le tableau en tête de fichier). */
export function instrumentPriceDecimals(info: InstrumentPriceInfo): number {
  const found = detect(info);
  const price = typeof info.price === "number" && Number.isFinite(info.price) ? info.price : null;
  const meta =
    typeof info.minTick === "number" && info.minTick > 0
      ? tickDecimals(info.minTick)
      : typeof info.pricescale === "number" && info.pricescale >= 1
        ? clamp(Math.log10(info.pricescale))
        : null;
  if (found.type === "fx") {
    const pip = pipDecimals(found.quote, price);
    // Le fournisseur peut coter la pipette (5e décimale) : on s'arrête au pip.
    return meta !== null ? Math.min(meta, pip) : pip;
  }
  if (meta !== null) return meta;
  switch (found.type) {
    case "metal":
    case "fineCommodity":
      return found.decimals;
    case "dollarIndex":
    case "rate":
      return 3;
    case "crypto":
      return price === null ? 2 : clamp(Math.max(2, significantDecimals(price, 4)));
    default:
      // Penny stocks : au moins quatre décimales sous 1 (0,0345), et trois chiffres significatifs plus bas (0,00123).
      return price !== null && Math.abs(price) > 0 && Math.abs(price) < 1 ? clamp(Math.max(4, significantDecimals(price, 3))) : 2;
  }
}

const priceFormatters = new Map<string, (value: number) => string>();

/** Formateur de cours à `decimals` décimales fixes, au format de `locale` (« 1,0612 » en français). La même fonction
 *  pour la même paire locale / décimales : une prop `formatPrice` stable d'un rendu à l'autre. */
export function priceFormatterFor(decimals: number, locale = "fr-FR"): (value: number) => string {
  const key = `${locale}|${decimals}`;
  let fn = priceFormatters.get(key);
  if (!fn) {
    const nf = numberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    fn = (value: number) => (Number.isFinite(value) ? nf.format(value) : "—");
    priceFormatters.set(key, fn);
  }
  return fn;
}

/** Formateur de cours de cet instrument : `priceFormatterFor(instrumentPriceDecimals(info), locale)`. */
export function instrumentPriceFormatter(info: InstrumentPriceInfo, locale = "fr-FR"): (value: number) => string {
  return priceFormatterFor(instrumentPriceDecimals(info), locale);
}
