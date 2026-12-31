import { useContext, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { Modal } from "../../../primitives/Modal";
import { Toggle } from "../../../primitives/Toggle";
import { Checkbox } from "../../../forms/Checkbox";
import { Button } from "../../../primitives/Button";
import { Select } from "../../../forms/Select";
import { ColorPicker } from "../../../forms/ColorPicker";
import { Slider } from "../../../forms/Slider";
import { AlignLeftIcon, BarModeIcon, BrushIcon, CalendarIcon, CandleModeIcon, ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, CodeIcon, LogoutIcon, MeasureIcon } from "../../../icons";
import { capitalize } from "../formatting";
import { CHART_DISPLAY_MODES } from "../chartModes";
import type { ChartDisplayMode } from "../interfaces/ChartDisplayMode.interface";
import type { CandleColorRule } from "../interfaces/CandleColorRule.interface";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { ChartButtonsVisibility, ChartColorMode, ChartColorModeSetting, ChartDateFormat, ChartLineStyle, ChartStyleSettings, ChartStyleTemplate, ChartTimeFormat } from "../chartStyle";
import { CANVAS_STYLE_KEYS, ChartStyleDefaultsContext, DEFAULT_PANE_HEADER_OPACITY, DEFAULT_RESET_ZOOM_BARS, MODE_COLOR_KEYS, chartStyleMeta, templateStyle } from "../chartStyle";
import { CandleColorRulesEditor } from "./CandleColorRulesEditor";
import { ChartFontSizeSettings } from "./ChartFontSizeSettings";
import { hasCandleColorOverrides, resetCandleColors } from "../candleColorOverrides";
import { IllustrationColorsProvider, SettingIllustration, type SettingIllustrationId } from "./settingsIllustrations";
import { ChartTypeExplainer, type ChartTypeExplainerColors } from "./ChartTypeExplainer";
import { isExplainedChartType } from "./chartTypeExplanations";
import { CustomWatermarkSettings, WatermarkIcon } from "./CustomWatermarkSettings";
import type { ChartCustomWatermark } from "../interfaces/ChartCustomWatermark.interface";
import "./ChartSettingsDialog.css";
import { uiText } from "../uiText";
import { DEFAULT_LINE_AREA_ALPHA } from "../render/lineArea";

/** Les pages de la fenêtre, dans l'ordre de la navigation. */
export type ChartSettingsPage = "symbole" | "bougies" | "ligne-etat" | "echelles" | "toile" | "filigrane" | "evenements" | "integration";

/** Échelle de l'axe des prix (même union que `PriceScaleMode`). */
type PriceScale = "linear" | "log" | "percent";

const priceScaleOptions = (): { mode: PriceScale; label: string; hint: string }[] => [
  { mode: "linear", label: uiText("Linéaire", "Linear", "Lineal"), hint: uiText("L'écart de prix est proportionnel à la hauteur", "The price gap is proportional to the height", "La diferencia de precio es proporcional a la altura") },
  { mode: "log", label: uiText("Logarithmique", "Logarithmic", "Logarítmica"), hint: uiText("Une même variation en % a la même hauteur partout — utile sur un long historique", "The same % change has the same height everywhere — useful over a long history", "Una misma variación en % tiene la misma altura en todas partes — útil en un historial largo") },
  { mode: "percent", label: uiText("Pourcentage", "Percentage", "Porcentaje"), hint: uiText("L'axe se lit en % de variation depuis la première bougie visible", "The axis reads as % change since the first visible candle", "El eje se lee en % de variación desde la primera vela visible") },
];

const lineStyleOptions = (): { value: ChartLineStyle; label: string }[] => [
  { value: "solid", label: uiText("Plein", "Solid", "Sólido") },
  { value: "dashed", label: uiText("Tirets", "Dashed", "Discontinuo") },
  { value: "dotted", label: uiText("Pointillés", "Dotted", "Punteado") },
];

const dateFormatOptions = (): { value: ChartDateFormat; label: string }[] => [
  { value: "auto", label: uiText("Automatique", "Automatic", "Automático") },
  { value: "dd MMM yyyy", label: uiText("29 sept. 2026", "29 Sep 2026", "29 sept. 2026") },
  { value: "dd MMM 'yy", label: uiText("29 sept. '26", "29 Sep '26", "29 sept. '26") },
  { value: "dd/MM/yyyy", label: "29/09/2026" },
  { value: "dd/MM/yy", label: "29/09/26" },
  { value: "yyyy-MM-dd", label: "2026-09-29" },
  { value: "MMM yyyy", label: uiText("sept. 2026", "Sep 2026", "sept. 2026") },
];

const timeFormatOptions = (): { value: ChartTimeFormat; label: string }[] => [
  { value: "auto", label: uiText("Sans heure", "No time", "Sin hora") },
  { value: "24h", label: uiText("24 heures (14:30)", "24-hour (14:30)", "24 horas (14:30)") },
  { value: "12h", label: uiText("12 heures (2:30 PM)", "12-hour (2:30 PM)", "12 horas (2:30 PM)") },
];

const TEXT_SIZE_OPTIONS = ["10", "11", "12", "13", "14", "15", "16"].map((v) => ({ value: v, label: `${v} px` }));

const AXIS_LABEL_KEYS = ["seriesLabelBg", "seriesLabelText", "seriesLabelBgDown", "seriesLabelTextDown", "crosshairPriceLabelBg", "crosshairPriceLabelText", "crosshairTimeLabelBg", "crosshairTimeLabelText"] as const;

/** « Comme le site » (défaut, rien d'enregistré) revient au mode choisi dans les paramètres du site. */
const colorModeOptions = (): { value: ChartColorModeSetting | "site"; label: string }[] => [
  { value: "site", label: uiText("Comme le site", "Same as the site", "Como el sitio") },
  { value: "light", label: uiText("Jour", "Day", "Día") },
  { value: "dark", label: uiText("Nuit", "Night", "Noche") },
  { value: "auto", label: uiText("Auto", "Auto", "Auto") },
];

/** Sous le choix du mode : ce que fait le mode choisi. */
function colorModeHint(setting: ChartColorModeSetting | undefined, host: ChartColorMode): string {
  if (setting === undefined) return uiText(`Le site est en mode ${host === "dark" ? "nuit" : "jour"}`, `The site is in ${host === "dark" ? "night" : "day"} mode`, `El sitio está en modo ${host === "dark" ? "noche" : "día"}`);
  if (setting === "auto") return uiText("Jour de 7 h à 19 h, nuit le reste du temps ; passe devant le mode du site", "Day from 7 am to 7 pm, night otherwise; takes over the site mode", "Día de 7 h a 19 h, noche el resto del tiempo; prevalece sobre el modo del sitio");
  return uiText("Passe devant le mode du site", "Takes over the site mode", "Prevalece sobre el modo del sitio");
}

const buttonsVisibilityOptions = (): { value: ChartButtonsVisibility; label: string }[] => [
  { value: "always", label: uiText("Toujours visibles", "Always visible", "Siempre visibles") },
  { value: "hover", label: uiText("Visibles au survol", "Visible on hover", "Visibles al pasar el ratón") },
  { value: "hidden", label: uiText("Masqués", "Hidden", "Ocultos") },
];

const watermarkOptions = (): { value: "hidden" | "symbol" | "replay"; label: string }[] => [
  { value: "hidden", label: uiText("Masqué", "Hidden", "Oculto") },
  { value: "symbol", label: uiText("Symbole", "Symbol", "Símbolo") },
  { value: "replay", label: uiText("Symbole en mode replay", "Symbol in replay mode", "Símbolo en modo replay") },
];

/** `#rrggbb` et une opacité (0–1) en `#rrggbbaa` ; une autre écriture de couleur reste telle quelle. */
function withAlpha(color: string, alpha: number): string {
  const m = /^#([0-9a-f]{6})/i.exec(color.trim());
  if (!m) return color;
  return `#${m[1]}${Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, "0")}`;
}

/** `#rrggbb(aa)` en couleur opaque et opacité (1 sans canal alpha). */
function splitAlpha(color: string): { hex: string; alpha: number } {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(color.trim());
  if (!m) return { hex: color, alpha: 1 };
  return { hex: `#${m[1]}`, alpha: m[2] ? Math.round((parseInt(m[2], 16) / 255) * 100) / 100 : 1 };
}

export interface ChartSettingsDialogProps {
  onClose: () => void;
  /** Bouton rouge fixé tout en bas de la fenêtre, sur écran étroit seulement (ex. « Quitter le graphique ») : ferme la
   *  fenêtre puis appelle `onExit`. Voir `CandlestickChartProps.settingsExit`. */
  exit?: { label: string; onExit: () => void };
  /** Page à l'ouverture et rubrique (`id` de section) à amener à l'écran : clic droit sur un axe, par exemple. */
  initialTarget?: { page: ChartSettingsPage; section?: string };
  /** L'élément du graphique, pour lire les couleurs du thème affichées par une pastille sans réglage. */
  themeElement: HTMLElement | null;
  theme: { up: string; down: string; isEink: boolean };
  onOpenProps: () => void;
  mobileLayout: boolean;
  layoutOverride: "mobile" | "desktop" | null;
  setLayoutOverride: (mode: "mobile" | "desktop" | null) => void;
  chartDisplayMode: ChartDisplayMode;
  setChartDisplayMode: (mode: ChartDisplayMode) => void;
  onChartDisplayModeChange: ((mode: ChartDisplayMode) => void) | undefined;
  closePulseVisible: boolean;
  setClosePulseVisible: (visible: boolean) => void;
  upColorOverride: string | undefined;
  setUpColorOverride: (color: string | undefined) => void;
  downColorOverride: string | undefined;
  setDownColorOverride: (color: string | undefined) => void;
  yAutoScalingState: boolean;
  setYAutoScalingState: (checked: boolean) => void;
  onYAutoScalingChange: ((value: boolean) => void) | undefined;
  /** Échelle de l'axe des prix (linéaire, log, %) — absente : la ligne n'apparaît pas. */
  priceScaleMode?: PriceScale;
  setPriceScaleMode?: (mode: PriceScale) => void;
  futureZoneVisible: boolean;
  setFutureZoneVisible: (checked: boolean) => void;
  pastZoneVisible: boolean;
  setPastZoneVisible: (checked: boolean) => void;
  eventKinds: string[];
  hiddenEventKinds: Set<string>;
  setHiddenEventKinds: Dispatch<SetStateAction<Set<string>>>;
  watermark: { visible: boolean; opacity: number; size?: number };
  setWatermark: (next: { visible: boolean; opacity: number; size?: number }) => void;
  watermarkAvailable: boolean;
  /** Filigrane personnalisé (texte et / ou image) : page « Filigrane ». Sans `setCustomWatermark`, la page n'apparaît pas. */
  customWatermark?: ChartCustomWatermark;
  setCustomWatermark?: (next: ChartCustomWatermark) => void;
  /** « Positionner sur le graphique » : la fenêtre se ferme et le graphique passe en mode de placement. */
  onPositionCustomWatermark?: () => void;
  symbolInfoHidden: boolean;
  setSymbolInfoHidden: (hidden: boolean) => void;
  candleColorRules: CandleColorRule[];
  setCandleColorRules: (rules: CandleColorRule[]) => void;
  showCandleColorRules: boolean;
  candleRuleIndicators: Indicator[];
  chartStyle: ChartStyleSettings;
  setChartStyle: (style: ChartStyleSettings) => void;
  styleTemplates: ChartStyleTemplate[];
  setStyleTemplates: (templates: ChartStyleTemplate[]) => void;
  /** Section Toile avancée et menu « Modèle » (voir `CandlestickChartProps.advancedAppearance`). */
  advancedAppearance: boolean;
  /** Rubrique « Taille du texte » de la Toile (voir `CandlestickChartProps.fontSizeSettings`). Défaut vrai. */
  fontSizeSettings?: boolean;
  /** Prix en direct : le compte à rebours et la ligne du dernier prix par défaut en dépendent. */
  livePrice: boolean;
}

const NARROW_QUERY = "(max-width: 640px)";

/** Vrai sur un écran étroit (celui où la fenêtre occupe tout l'écran, voir Modal.css). */
function useNarrowScreen(): boolean {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(NARROW_QUERY).matches);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(NARROW_QUERY);
    const onChange = () => setNarrow(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return narrow;
}

/** Une ligne « libellé à gauche / contrôle(s) à droite ». */
function Row({ label, hint, children, disabled, illus }: { label: ReactNode; hint?: ReactNode; children: ReactNode; disabled?: boolean; illus?: SettingIllustrationId }) {
  return (
    <div className={["lq-chart-settings__row", disabled && "lq-chart-settings__row--disabled"].filter(Boolean).join(" ")}>
      {illus && <SettingIllustration id={illus} />}
      <div className="lq-chart-settings__label">
        <span>{label}</span>
        {hint && <span className="lq-chart-settings__hint">{hint}</span>}
      </div>
      <div className="lq-chart-settings__control">{children}</div>
    </div>
  );
}

function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section className="lq-chart-settings__section" id={id ? `lq-chart-settings-${id}` : undefined}>
      <h3 className="lq-chart-settings__section-title">{title}</h3>
      {children}
    </section>
  );
}

/** Deux pastilles « hausse / baisse » côte à côte. */
function UpDownPickers({
  up,
  down,
  onUp,
  onDown,
  disabled,
  label,
}: {
  up: string;
  down: string;
  onUp: (c: string) => void;
  onDown: (c: string) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <span className="lq-chart-settings__pair">
      <ColorPicker value={up} onChange={onUp} disabled={disabled} aria-label={uiText(`${label} haussières`, `${label}, up`, `${label}, alcistas`)} title={uiText("Hausse", "Up", "Alza")} />
      <ColorPicker value={down} onChange={onDown} disabled={disabled} aria-label={uiText(`${label} baissières`, `${label}, down`, `${label}, bajistas`)} title={uiText("Baisse", "Down", "Baja")} />
    </span>
  );
}

const lineStyleSelect = (value: ChartLineStyle, onChange: (v: ChartLineStyle) => void, ariaLabel: string, disabled?: boolean) => (
  <Select<ChartLineStyle> size="small" className="lq-chart-settings__select" options={lineStyleOptions()} value={value} onChange={onChange} ariaLabel={ariaLabel} disabled={disabled} />
);

/** Ce que la fenêtre remet en place sur « Annuler » : l'état de tous ses réglages à l'ouverture. */
interface SettingsSnapshot {
  up: string | undefined;
  down: string | undefined;
  closePulse: boolean;
  future: boolean;
  past: boolean;
  rules: CandleColorRule[];
  style: ChartStyleSettings;
  watermark: { visible: boolean; opacity: number; size?: number };
  customWatermark: ChartCustomWatermark | undefined;
  symbolInfoHidden: boolean;
  displayMode: ChartDisplayMode;
  yAuto: boolean;
  priceScale: PriceScale | undefined;
  hiddenEvents: Set<string>;
  layout: "mobile" | "desktop" | null;
}

/**
 * « Paramètres système » (anciennement « Paramètres du graphique ») : navigation verticale à gauche (sur téléphone, la liste puis la page), une ligne par
 * réglage (libellé à gauche, contrôle à droite), sections en petites capitales. Tout s'applique en direct ;
 * « Annuler » revient à l'état d'ouverture, « Valider » garde. Le menu « Modèle » enregistre et rappelle l'apparence
 * (couleurs des bougies et réglages avancés).
 */
export function ChartSettingsDialog(props: ChartSettingsDialogProps) {
  const {
    onClose,
    themeElement,
    theme,
    chartStyle,
    setChartStyle,
    advancedAppearance,
    eventKinds,
  } = props;
  // Écran de téléphone : la liste des sections, puis la page choisie (avec un retour), au lieu des deux côte à côte.
  const mobileLayout = useNarrowScreen();
  const [page, setPage] = useState<ChartSettingsPage | null>(props.initialTarget?.page ?? (mobileLayout ? null : "symbole"));
  const initialSection = props.initialTarget?.section;
  useEffect(() => {
    if (!initialSection) return;
    const el = document.getElementById(`lq-chart-settings-${initialSection}`);
    el?.scrollIntoView({ block: "start" });
    el?.classList.add("lq-chart-settings__section--flash");
  }, [initialSection]);
  const [snapshot] = useState<SettingsSnapshot>(() => ({
    up: props.upColorOverride,
    down: props.downColorOverride,
    closePulse: props.closePulseVisible,
    future: props.futureZoneVisible,
    past: props.pastZoneVisible,
    rules: props.candleColorRules,
    style: props.chartStyle,
    watermark: props.watermark,
    customWatermark: props.customWatermark,
    symbolInfoHidden: props.symbolInfoHidden,
    displayMode: props.chartDisplayMode,
    yAuto: props.yAutoScalingState,
    priceScale: props.priceScaleMode,
    hiddenEvents: props.hiddenEventKinds,
    layout: props.layoutOverride,
  }));

  // Couleurs que dessine le thème quand un réglage est vide : ce que montre la pastille tant qu'on n'y a pas touché.
  const [themeColors, setThemeColors] = useState({ text: "#888888", muted: "#888888", grid: "#cccccc", bg: "#ffffff", accent: "#6c87c9", accentContrast: "#ffffff" });
  useEffect(() => {
    if (!themeElement) return;
    const cs = getComputedStyle(themeElement);
    const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
    setThemeColors({
      text: v("--lq-color-text", "#333333"),
      muted: v("--lq-color-text-muted", "#888888"),
      grid: v("--lq-chart-grid-color", v("--lq-color-border-subtle", "#cccccc")),
      bg: v("--lq-color-bg", "#ffffff"),
      accent: v("--lq-color-accent", "#6c87c9"),
      accentContrast: v("--lq-color-accent-contrast", "#ffffff"),
    });
  }, [themeElement]);

  const styleDefaults = useContext(ChartStyleDefaultsContext);
  const set = (patch: Partial<ChartStyleSettings>) => {
    const next: ChartStyleSettings = { ...chartStyle, ...patch };
    // Un réglage remis à sa valeur vide disparaît : l'objet enregistré ne garde que ce qui a été changé.
    for (const key of Object.keys(next) as (keyof ChartStyleSettings)[]) if (next[key] === undefined) delete next[key];
    setChartStyle(next);
  };

  const cancel = () => {
    if (props.upColorOverride !== snapshot.up) props.setUpColorOverride(snapshot.up);
    if (props.downColorOverride !== snapshot.down) props.setDownColorOverride(snapshot.down);
    props.setClosePulseVisible(snapshot.closePulse);
    props.setFutureZoneVisible(snapshot.future);
    props.setPastZoneVisible(snapshot.past);
    if (props.candleColorRules !== snapshot.rules) props.setCandleColorRules(snapshot.rules);
    props.setWatermark(snapshot.watermark);
    if (props.customWatermark !== snapshot.customWatermark) props.setCustomWatermark?.(snapshot.customWatermark ?? {});
    props.setSymbolInfoHidden(snapshot.symbolInfoHidden);
    if (props.chartDisplayMode !== snapshot.displayMode) {
      props.setChartDisplayMode(snapshot.displayMode);
      props.onChartDisplayModeChange?.(snapshot.displayMode);
    }
    if (props.yAutoScalingState !== snapshot.yAuto) {
      props.setYAutoScalingState(snapshot.yAuto);
      props.onYAutoScalingChange?.(snapshot.yAuto);
    }
    if (snapshot.priceScale && props.priceScaleMode !== snapshot.priceScale) props.setPriceScaleMode?.(snapshot.priceScale);
    props.setHiddenEventKinds(snapshot.hiddenEvents);
    props.setLayoutOverride(snapshot.layout);
    // En dernier : l'objet enregistré à l'ouverture (couleurs par mode comprises) remplace tout ce qui précède.
    setChartStyle(snapshot.style);
    onClose();
  };

  const customWatermarkOn = props.setCustomWatermark !== undefined;
  const pages: { id: ChartSettingsPage; label: string; icon: ReactNode }[] = [
    { id: "symbole", label: uiText("Symbole", "Symbol", "Símbolo"), icon: <CandleModeIcon size={16} /> },
    { id: "bougies", label: uiText("Bougies", "Candles", "Velas"), icon: <BarModeIcon size={16} /> },
    { id: "ligne-etat", label: uiText("Ligne d'état", "Status line", "Línea de estado"), icon: <AlignLeftIcon size={16} /> },
    { id: "echelles", label: uiText("Échelles et lignes", "Scales and lines", "Escalas y líneas"), icon: <MeasureIcon size={16} /> },
    { id: "toile", label: uiText("Toile", "Canvas", "Lienzo"), icon: <BrushIcon size={16} /> },
    ...(customWatermarkOn ? [{ id: "filigrane" as const, label: uiText("Filigrane", "Watermark", "Marca de agua"), icon: <WatermarkIcon size={16} /> }] : []),
    ...(eventKinds.length > 0 ? [{ id: "evenements" as const, label: uiText("Événements", "Events", "Eventos"), icon: <CalendarIcon size={16} /> }] : []),
    { id: "integration", label: uiText("Intégration", "Integration", "Integración"), icon: <CodeIcon size={16} /> },
  ];
  const current = (page === "evenements" && eventKinds.length === 0) || (page === "filigrane" && !customWatermarkOn) ? "symbole" : page;
  const currentLabel = pages.find((p) => p.id === current)?.label;

  const actions = (
    <div className="lq-chart-settings__footer">
      {advancedAppearance ? <TemplateMenu {...props} themeUp={theme.up} themeDown={theme.down} /> : <span />}
      <div className="lq-chart-settings__footer-actions">
        <Button variant="ghost" onClick={cancel}>
          {uiText("Annuler", "Cancel", "Cancelar")}
        </Button>
        <Button tone="primary" onClick={onClose}>
          {uiText("Valider", "OK", "Aceptar")}
        </Button>
      </div>
    </div>
  );
  const exit = mobileLayout ? props.exit : undefined;
  const footer = exit ? (
    <div className="lq-chart-settings__footer-stack">
      {actions}
      <button
        type="button"
        className="lq-chart-settings__exit"
        onClick={() => {
          onClose();
          exit.onExit();
        }}
      >
        <LogoutIcon size={18} />
        {exit.label}
      </button>
    </div>
  ) : (
    actions
  );

  return (
    <Modal open onClose={onClose} title={mobileLayout && current ? currentLabel : uiText("Paramètres système", "System settings", "Ajustes del sistema")} size="wide" footer={footer}>
      <div className={["lq-chart-settings", mobileLayout && "lq-chart-settings--mobile"].filter(Boolean).join(" ")}>
        {(!mobileLayout || current === null) && (
          <nav className="lq-chart-settings__nav" aria-label={uiText("Sections des paramètres", "Settings sections", "Secciones de los ajustes")}>
            {pages.map((p) => (
              <button
                key={p.id}
                type="button"
                className={["lq-chart-settings__nav-item", p.id === current && !mobileLayout && "lq-chart-settings__nav-item--active"].filter(Boolean).join(" ")}
                aria-current={p.id === current && !mobileLayout ? "page" : undefined}
                onClick={() => setPage(p.id)}
              >
                <span className="lq-chart-settings__nav-icon" aria-hidden="true">
                  {p.icon}
                </span>
                <span className="lq-chart-settings__nav-label">{p.label}</span>
                {mobileLayout && <ChevronRightIcon size={14} />}
              </button>
            ))}
          </nav>
        )}
        {current !== null && (
          <div className="lq-chart-settings__page">
            {mobileLayout && (
              <button type="button" className="lq-chart-settings__back" onClick={() => setPage(null)}>
                <ChevronLeftIcon size={14} /> {uiText("Toutes les sections", "All sections", "Todas las secciones")}
              </button>
            )}
            {current === "symbole" && SymbolPage(props)}
            {current === "bougies" && (
              <ChartTypeSettings
                {...props}
                theme={theme}
                mode={initialChartTypeTab(props.initialTarget, props.chartDisplayMode)}
              />
            )}
            {current === "ligne-etat" && StatusLinePage(props)}
            {current === "echelles" && ScalesPage(props)}
            {current === "toile" && CanvasPage({ ...props, themeColors })}
            {current === "filigrane" && props.setCustomWatermark && (
              <CustomWatermarkSettings
                value={props.customWatermark ?? {}}
                onChange={props.setCustomWatermark}
                onPosition={() => {
                  onClose();
                  props.onPositionCustomWatermark?.();
                }}
                themeTextColor={themeColors.text}
              />
            )}
            {current === "evenements" && EventsPage(props)}
            {current === "integration" && IntegrationPage(props)}
          </div>
        )}
      </div>
    </Modal>
  );

  // ── Pages ──

  function SymbolPage(p: ChartSettingsDialogProps) {
    return <ChartSymbolSettings {...p} theme={theme} onOpenCandleColors={() => setPage("bougies")} />;
  }

  function StatusLinePage(p: ChartSettingsDialogProps) {
    const off = p.symbolInfoHidden;
    const toggle = (key: keyof ChartStyleSettings, label: string, def: boolean, disabled?: boolean) => {
      const illus = key as SettingIllustrationId;
      const checked = (chartStyle[key] as boolean | undefined) ?? def;
      return (
        <Row illus={illus} label={label} disabled={disabled}>
          <Toggle checked={checked} onChange={() => set({ [key]: !checked === def ? undefined : !checked })} ariaLabel={label} disabled={disabled} />
        </Row>
      );
    };
    return (
      <>
        <Section title={uiText("Symbole", "Symbol", "Símbolo")}>
          <Row illus="statusLine" label={uiText("Ligne d'état", "Status line", "Línea de estado")} hint={uiText("En haut à gauche du graphique", "Top left of the chart", "Arriba a la izquierda del gráfico")}>
            <Toggle checked={!off} onChange={() => p.setSymbolInfoHidden(!off)} ariaLabel={uiText("Afficher la ligne d'état", "Show the status line", "Mostrar la línea de estado")} />
          </Row>
          {toggle("legendSymbol", uiText("Symbole", "Symbol", "Símbolo"), true, off)}
          {toggle("legendDescription", uiText("Description (type de graphique)", "Description (chart type)", "Descripción (tipo de gráfico)"), true, off)}
          {toggle("legendOhlc", uiText("Valeurs OHLC", "OHLC values", "Valores OHLC"), true, off)}
          {toggle("legendChange", uiText("Variation", "Change", "Variación"), true, off)}
          {toggle("legendVolume", uiText("Volume", "Volume", "Volumen"), false, off)}
        </Section>
        <Section title={uiText("Indicateurs", "Indicators", "Indicadores")}>
          {toggle("legendIndicatorTitles", uiText("Titres", "Titles", "Títulos"), true)}
          {toggle("legendIndicatorValues", uiText("Valeurs", "Values", "Valores"), false)}
        </Section>
      </>
    );
  }

  function ScalesPage(p: ChartSettingsDialogProps) {
    const bool = (key: keyof ChartStyleSettings, def: boolean) => (chartStyle[key] as boolean | undefined) ?? def;
    const flip = (key: keyof ChartStyleSettings, def: boolean) => {
      const next = !bool(key, def);
      set({ [key]: next === def ? undefined : next });
    };
    const priceShown = bool("priceAxisVisible", true);
    const lastLine = chartStyle.lastPriceLine ?? p.livePrice;
    return (
      <>
        <Section title={uiText("Échelle des prix", "Price scale", "Escala de precios")}>
          {p.priceScaleMode && p.setPriceScaleMode && (
            <Row illus="priceScaleMode" label={uiText("Mode", "Mode", "Modo")}>
              <div className="lq-chart-settings__segmented" role="radiogroup" aria-label={uiText("Échelle de l'axe des prix", "Price axis scale", "Escala del eje de precios")}>
                {priceScaleOptions().map((o) => (
                  <button
                    key={o.mode}
                    type="button"
                    role="radio"
                    aria-checked={o.mode === p.priceScaleMode}
                    title={o.hint}
                    className={["lq-chart-settings__segment", o.mode === p.priceScaleMode && "lq-chart-settings__segment--active"].filter(Boolean).join(" ")}
                    onClick={() => p.setPriceScaleMode!(o.mode)}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </Row>
          )}
          <Row illus="autoScale" label={uiText("Ajustement automatique", "Auto scale", "Ajuste automático")} hint={uiText("L'axe suit les bougies visibles au zoom", "The axis follows the visible candles when zooming", "El eje sigue las velas visibles al hacer zoom")}>
            <Toggle
              checked={p.yAutoScalingState}
              onChange={() => {
                p.setYAutoScalingState(!p.yAutoScalingState);
                p.onYAutoScalingChange?.(!p.yAutoScalingState);
              }}
              ariaLabel={uiText("Ajustement automatique de l'axe des prix", "Auto scale of the price axis", "Ajuste automático del eje de precios")}
            />
          </Row>
          <Row illus="priceAxis" label={uiText("Axe des prix", "Price axis", "Eje de precios")}>
            <Toggle checked={priceShown} onChange={() => flip("priceAxisVisible", true)} ariaLabel={uiText("Afficher l'axe des prix", "Show the price axis", "Mostrar el eje de precios")} />
          </Row>
          <Row illus="paneAxes" label={uiText("Axes des panneaux", "Pane axes", "Ejes de los paneles")} hint={uiText("Volume et indicateurs", "Volume and indicators", "Volumen e indicadores")}>
            <Toggle checked={bool("paneAxesVisible", true)} onChange={() => flip("paneAxesVisible", true)} ariaLabel={uiText("Afficher les axes des panneaux", "Show the pane axes", "Mostrar los ejes de los paneles")} />
          </Row>
          <Row illus="scalePlacement" label={uiText("Placement de l'échelle", "Scale placement", "Posición de la escala")}>
            <Select<"right" | "left">
              size="small"
              className="lq-chart-settings__select"
              options={[
                { value: "right", label: uiText("À droite", "Right", "A la derecha") },
                { value: "left", label: uiText("À gauche", "Left", "A la izquierda") },
              ]}
              value={chartStyle.priceAxisSide ?? "right"}
              onChange={(side) => set({ priceAxisSide: side === "right" ? undefined : side })}
              ariaLabel={uiText("Placement de l'échelle des prix", "Price scale placement", "Posición de la escala de precios")}
            />
          </Row>
        </Section>
        <Section title={uiText("Étiquettes et lignes", "Labels and lines", "Etiquetas y líneas")}>
          <Row illus="lastPriceLabel" label={uiText("Dernier prix", "Last price", "Último precio")} hint={uiText("Pastille sur l'axe", "Label on the axis", "Etiqueta en el eje")} disabled={!priceShown}>
            <Toggle checked={bool("lastPriceLabel", true)} onChange={() => flip("lastPriceLabel", true)} ariaLabel={uiText("Pastille du dernier prix", "Last price label", "Etiqueta del último precio")} disabled={!priceShown} />
          </Row>
          <Row illus="lastPriceLine" label={uiText("Ligne du dernier prix", "Last price line", "Línea del último precio")}>
            {lineStyleSelect(chartStyle.lastPriceLineStyle ?? "dashed", (v) => set({ lastPriceLineStyle: v === "dashed" ? undefined : v }), uiText("Style de la ligne du dernier prix", "Last price line style", "Estilo de la línea del último precio"), !lastLine)}
            {/* Hausse (dernier prix au-dessus de la clôture précédente) et baisse : par défaut la couleur de la bougie ;
                l'ancienne couleur unique vaut pour les deux sens. La pastille du dernier prix prend la même couleur. */}
            <UpDownPickers
              up={chartStyle.lastPriceLineUpColor ?? chartStyle.lastPriceLineColor ?? p.upColorOverride ?? theme.up}
              down={chartStyle.lastPriceLineDownColor ?? chartStyle.lastPriceLineColor ?? p.downColorOverride ?? theme.down}
              onUp={(c) => set({ lastPriceLineUpColor: c })}
              onDown={(c) => set({ lastPriceLineDownColor: c })}
              disabled={!lastLine}
              label={uiText("Couleur de la ligne du dernier prix, bougies", "Last price line color, candles", "Color de la línea del último precio, velas")}
            />
            <Toggle
              checked={lastLine}
              onChange={() => set({ lastPriceLine: !lastLine === p.livePrice ? undefined : !lastLine })}
              ariaLabel={uiText("Ligne du dernier prix", "Last price line", "Línea del último precio")}
            />
          </Row>
          <Row illus="highLow" label={uiText("Plus haut et plus bas visibles", "Visible high and low", "Máximo y mínimo visibles")} disabled={!priceShown}>
            <Toggle checked={bool("highLowLabels", false)} onChange={() => flip("highLowLabels", false)} ariaLabel={uiText("Plus haut et plus bas visibles", "Visible high and low", "Máximo y mínimo visibles")} disabled={!priceShown} />
          </Row>
          <Row illus="indicatorValues" label={uiText("Valeurs des indicateurs", "Indicator values", "Valores de los indicadores")} hint={uiText("Dernière valeur sur l'axe", "Last value on the axis", "Último valor en el eje")}>
            <Toggle checked={bool("indicatorAxisLabels", false)} onChange={() => flip("indicatorAxisLabels", false)} ariaLabel={uiText("Valeurs des indicateurs sur l'axe", "Indicator values on the axis", "Valores de los indicadores en el eje")} />
          </Row>
          <Row illus="countdown" label={uiText("Compte à rebours jusqu'à la clôture", "Countdown to the close", "Cuenta atrás hasta el cierre")} hint={p.livePrice ? undefined : uiText("Avec les prix en direct", "With live prices", "Con precios en directo")} disabled={!priceShown}>
            <Toggle checked={bool("countdown", true)} onChange={() => flip("countdown", true)} ariaLabel={uiText("Compte à rebours de la bougie", "Candle countdown", "Cuenta atrás de la vela")} disabled={!priceShown} />
          </Row>
        </Section>
        {advancedAppearance && (
          <Section title={uiText("Étiquettes des axes", "Axis labels", "Etiquetas de los ejes")} id="etiquettes">
            <Row illus="seriesLabels" label={uiText("Valeurs des séries", "Series values", "Valores de las series")} hint={uiText("Dernier cours et dernière valeur des indicateurs, sur l'axe", "Last price and last indicator values, on the axis", "Último precio y último valor de los indicadores, en el eje")}>
              <Select<"series" | "custom">
                size="small"
                className="lq-chart-settings__select lq-chart-settings__select--wide"
                options={[
                  { value: "series", label: uiText("Couleur de la série", "Series color", "Color de la serie") },
                  { value: "custom", label: uiText("Personnalisée", "Custom", "Personalizado") },
                ]}
                value={chartStyle.seriesLabelBg ? "custom" : "series"}
                onChange={(v) =>
                  set(
                    // Les champs « en baisse » du kit 0.276.0 sont effacés au passage : il n'y a plus qu'une couleur.
                    v === "custom"
                      ? { seriesLabelBg: chartStyle.seriesLabelBg ?? themeColors.accent, seriesLabelBgDown: undefined, seriesLabelTextDown: undefined }
                      : { seriesLabelBg: undefined, seriesLabelBgDown: undefined, seriesLabelTextDown: undefined },
                  )
                }
                ariaLabel={uiText("Fond des étiquettes des séries", "Series label background", "Fondo de las etiquetas de las series")}
              />
              <ColorPicker
                value={chartStyle.seriesLabelBg ?? themeColors.accent}
                onChange={(c) => set({ seriesLabelBg: c })} onReset={() => set({ seriesLabelBg: styleDefaults.seriesLabelBg })}
                disabled={!chartStyle.seriesLabelBg}
                aria-label={uiText("Couleur de fond des étiquettes des séries", "Series label background color", "Color de fondo de las etiquetas de las series")}
                title={uiText("Fond", "Background", "Fondo")}
              />
              <ColorPicker
                value={chartStyle.seriesLabelText ?? themeColors.accentContrast}
                onChange={(c) => set({ seriesLabelText: c })} onReset={() => set({ seriesLabelText: styleDefaults.seriesLabelText })}
                aria-label={uiText("Couleur du texte des étiquettes des séries", "Series label text color", "Color del texto de las etiquetas de las series")}
                title={uiText("Texte", "Text", "Texto")}
              />
            </Row>
            <Row illus="crosshairPriceLabel" label={uiText("Réticule sur l'axe des prix", "Crosshair on the price axis", "Retícula en el eje de precios")} hint={uiText("Prix ou valeur survolé, fond et texte", "Hovered price or value, background and text", "Precio o valor bajo el cursor, fondo y texto")}>
              <ColorPicker value={chartStyle.crosshairPriceLabelBg ?? themeColors.accent} onChange={(c) => set({ crosshairPriceLabelBg: c })} onReset={() => set({ crosshairPriceLabelBg: styleDefaults.crosshairPriceLabelBg })} aria-label={uiText("Couleur de fond de l'étiquette du réticule (prix)", "Crosshair label background color (price)", "Color de fondo de la etiqueta de la retícula (precio)")} title={uiText("Fond", "Background", "Fondo")} />
              <ColorPicker value={chartStyle.crosshairPriceLabelText ?? themeColors.accentContrast} onChange={(c) => set({ crosshairPriceLabelText: c })} onReset={() => set({ crosshairPriceLabelText: styleDefaults.crosshairPriceLabelText })} aria-label={uiText("Couleur du texte de l'étiquette du réticule (prix)", "Crosshair label text color (price)", "Color del texto de la etiqueta de la retícula (precio)")} title={uiText("Texte", "Text", "Texto")} />
            </Row>
            <Row illus="crosshairTimeLabel" label={uiText("Réticule sur l'axe du temps", "Crosshair on the time axis", "Retícula en el eje de tiempo")} hint={uiText("Date survolée, fond et texte", "Hovered date, background and text", "Fecha bajo el cursor, fondo y texto")}>
              <ColorPicker value={chartStyle.crosshairTimeLabelBg ?? themeColors.accent} onChange={(c) => set({ crosshairTimeLabelBg: c })} onReset={() => set({ crosshairTimeLabelBg: styleDefaults.crosshairTimeLabelBg })} aria-label={uiText("Couleur de fond de l'étiquette de date du réticule", "Crosshair date label background color", "Color de fondo de la etiqueta de fecha de la retícula")} title={uiText("Fond", "Background", "Fondo")} />
              <ColorPicker value={chartStyle.crosshairTimeLabelText ?? themeColors.accentContrast} onChange={(c) => set({ crosshairTimeLabelText: c })} onReset={() => set({ crosshairTimeLabelText: styleDefaults.crosshairTimeLabelText })} aria-label={uiText("Couleur du texte de l'étiquette de date du réticule", "Crosshair date label text color", "Color del texto de la etiqueta de fecha de la retícula")} title={uiText("Texte", "Text", "Texto")} />
            </Row>
            {AXIS_LABEL_KEYS.some((k) => chartStyle[k] !== undefined) && (
              <div className="lq-chart-settings__row lq-chart-settings__row--action">
                <button type="button" className="lq-chart-settings__link" onClick={() => set(Object.fromEntries(AXIS_LABEL_KEYS.map((k) => [k, undefined])) as Partial<ChartStyleSettings>)}>
                  {uiText("Revenir aux couleurs des étiquettes du thème", "Back to the theme's label colors", "Volver a los colores de etiquetas del tema")}
                </button>
              </div>
            )}
          </Section>
        )}
        <Section title={uiText("Échelle de temps", "Time scale", "Escala de tiempo")}>
          <Row illus="timeAxis" label={uiText("Axe du temps", "Time axis", "Eje de tiempo")}>
            <Toggle checked={bool("timeAxisVisible", true)} onChange={() => flip("timeAxisVisible", true)} ariaLabel={uiText("Afficher l'axe du temps", "Show the time axis", "Mostrar el eje de tiempo")} />
          </Row>
          <Row illus="weekday" label={uiText("Jour de la semaine sur les étiquettes", "Day of the week on labels", "Día de la semana en las etiquetas")}>
            <Toggle checked={bool("weekdayOnLabels", false)} onChange={() => flip("weekdayOnLabels", false)} ariaLabel={uiText("Jour de la semaine sur les étiquettes", "Day of the week on labels", "Día de la semana en las etiquetas")} />
          </Row>
          <Row illus="dateFormat" label={uiText("Format de la date", "Date format", "Formato de la fecha")}>
            <Select<ChartDateFormat>
              size="small"
              className="lq-chart-settings__select lq-chart-settings__select--wide"
              options={dateFormatOptions()}
              value={chartStyle.dateFormat ?? "auto"}
              onChange={(v) => set({ dateFormat: v === "auto" ? undefined : v })}
              ariaLabel={uiText("Format de la date", "Date format", "Formato de la fecha")}
            />
          </Row>
          <Row illus="timeFormat" label={uiText("Format de l'heure", "Time format", "Formato de la hora")} hint={uiText("Bougies de moins d'un jour", "Candles shorter than a day", "Velas de menos de un día")}>
            <Select<ChartTimeFormat>
              size="small"
              className="lq-chart-settings__select lq-chart-settings__select--wide"
              options={timeFormatOptions()}
              value={chartStyle.timeFormat ?? "auto"}
              onChange={(v) => set({ timeFormat: v === "auto" ? undefined : v })}
              ariaLabel={uiText("Format de l'heure", "Time format", "Formato de la hora")}
            />
          </Row>
        </Section>
        <Section title={uiText("Mise en page", "Layout", "Diseño")}>
          <Row illus="touchLayout" label={uiText("Mise en page tactile", "Touch layout", "Diseño táctil")} hint={p.layoutOverride === null ? uiText("Choisie selon la largeur", "Chosen from the width", "Elegido según el ancho") : undefined}>
            {p.layoutOverride !== null && (
              <button type="button" className="lq-chart-settings__link" onClick={() => p.setLayoutOverride(null)}>
                {uiText("Automatique", "Automatic", "Automático")}
              </button>
            )}
            <Toggle checked={p.mobileLayout} onChange={() => p.setLayoutOverride(p.mobileLayout ? "desktop" : "mobile")} ariaLabel={uiText("Mise en page tactile (mobile)", "Touch layout (mobile)", "Diseño táctil (móvil)")} />
          </Row>
        </Section>
      </>
    );
  }

  function CanvasPage(p: ChartSettingsDialogProps & { themeColors: { text: string; muted: string; grid: string; bg: string } }) {
    const tc = p.themeColors;
    const vert = chartStyle.vertGridVisible ?? false;
    const horz = chartStyle.horzGridVisible ?? true;
    const gradient = chartStyle.backgroundType === "gradient";
    const meta = chartStyleMeta(chartStyle);
    const mode = meta?.mode ?? "light";
    const host = meta?.host ?? "light";
    const raw = meta?.raw ?? chartStyle;
    const numberField = (key: "marginTop" | "marginBottom" | "marginRightBars" | "resetZoomBars", label: string, unit: string, def: number | undefined, max: number, hint?: string) => (
      <Row illus={key === "marginRightBars" ? "marginRight" : key === "resetZoomBars" ? "resetZoom" : key} label={label} hint={hint}>
        <span className="lq-chart-settings__number">
          <input
            type="number"
            min={0}
            max={max}
            step={1}
            value={chartStyle[key] ?? def ?? ""}
            placeholder={def === undefined ? "Auto" : undefined}
            onChange={(e) => {
              const value = e.target.value;
              if (value === "") return set({ [key]: undefined });
              const n = Math.max(0, Math.min(max, Math.round(Number(value))));
              set({ [key]: Number.isFinite(n) && n !== def ? n : undefined });
            }}
            aria-label={label}
          />
          <span>{unit}</span>
        </span>
      </Row>
    );
    const buttonsSelect = (key: "navigationButtons" | "paneButtons", def: ChartButtonsVisibility, label: string) => (
      <Select<ChartButtonsVisibility>
        size="small"
        className="lq-chart-settings__select lq-chart-settings__select--wide"
        options={buttonsVisibilityOptions()}
        value={chartStyle[key] ?? def}
        onChange={(v) => set({ [key]: v === def ? undefined : v })}
        ariaLabel={label}
      />
    );
    // Réglages de la toile posés (hors mode jour / nuit) : de quoi proposer « Revenir à la toile du thème ».
    const touched = CANVAS_STYLE_KEYS.some((k) => k !== "colorMode" && k !== "surfaceTokens" && raw[k] !== undefined) || Boolean(raw.modeColors?.[mode] && Object.keys(raw.modeColors[mode]!).some((k) => k !== "upColor" && k !== "downColor"));
    const modeTouched = (meta?.hasModeColors ?? false) || p.upColorOverride !== undefined || p.downColorOverride !== undefined;
    const resetModeColors = () => {
      set(Object.fromEntries(MODE_COLOR_KEYS.map((k) => [k, undefined])) as Partial<ChartStyleSettings>);
      p.setUpColorOverride(undefined);
      p.setDownColorOverride(undefined);
    };
    // Filigrane : masqué, toujours (le symbole) ou seulement pendant un replay ; couleur et opacité dans le sélecteur.
    const watermarkMode: "hidden" | "symbol" | "replay" = !p.watermark.visible ? "hidden" : chartStyle.watermarkVisibility === "replay" ? "replay" : "symbol";
    const watermarkColor = withAlpha(chartStyle.watermarkColor ?? tc.text, p.watermark.opacity);
    const textSizes = TEXT_SIZE_OPTIONS.some((o) => o.value === String(chartStyle.scaleTextSize ?? ""))
      ? TEXT_SIZE_OPTIONS
      : chartStyle.scaleTextSize
        ? [{ value: String(chartStyle.scaleTextSize), label: `${chartStyle.scaleTextSize} px` }, ...TEXT_SIZE_OPTIONS]
        : TEXT_SIZE_OPTIONS;
    return (
      <IllustrationColorsProvider value={{ backgroundGradient: gradient }}>
        {advancedAppearance && (
          <Section title={uiText("Mode", "Mode", "Modo")}>
            <Row illus="colorMode" label={uiText("Mode du graphique", "Chart mode", "Modo del gráfico")} hint={colorModeHint(chartStyle.colorMode, host)}>
              <div className="lq-chart-settings__segmented lq-chart-settings__segmented--wrap" role="radiogroup" aria-label={uiText("Mode jour, nuit ou auto du graphique", "Chart day, night or auto mode", "Modo día, noche o auto del gráfico")}>
                {colorModeOptions().map((o) => {
                  const active = (chartStyle.colorMode ?? "site") === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={["lq-chart-settings__segment", active && "lq-chart-settings__segment--active"].filter(Boolean).join(" ")}
                      onClick={() => set({ colorMode: o.value === "site" ? undefined : o.value })}
                    >
                      {o.label}
                    </button>
                  );
                })}
              </div>
            </Row>
            <Row illus="modeColors" label={uiText(`Couleurs du mode ${mode === "dark" ? "nuit" : "jour"}`, `${mode === "dark" ? "Night" : "Day"} mode colors`, `Colores del modo ${mode === "dark" ? "noche" : "día"}`)} hint={uiText("Enregistrées à part pour le jour et pour la nuit", "Saved separately for day and night", "Guardados por separado para el día y la noche")}>
              <button type="button" className="lq-chart-settings__link" onClick={resetModeColors} disabled={!modeTouched}>
                {uiText("Revenir aux couleurs par défaut", "Back to the default colors", "Volver a los colores predeterminados")}
              </button>
            </Row>
          </Section>
        )}
        <Section title={uiText("Styles de base du graphique", "Chart base styles", "Estilos básicos del gráfico")}>
          {/* Fond translucide : ce qui est derrière le graphique (halo animé de la page…) transparaît. */}
          <Row illus="backgroundOpacity" label={uiText("Opacité du fond", "Background opacity", "Opacidad del fondo")}>
            <span className="lq-chart-settings__slider">
              <Slider
                min={0}
                max={100}
                step={5}
                value={chartStyle.backgroundOpacity ?? 100}
                onChange={(v) => set({ backgroundOpacity: v })}
                aria-label={uiText("Opacité du fond du graphique", "Chart background opacity", "Opacidad del fondo del gráfico")}
              />
            </span>
            <span className="lq-chart-settings__slider-value">{chartStyle.backgroundOpacity ?? 100} %</span>
          </Row>
          {/* La page qui pose le graphique dans un cadre (marge, coins arrondis) l'étend jusqu'aux bords. */}
          <Row illus="edgeToEdge" label={uiText("Bord à bord", "Edge to edge", "De borde a borde")} hint={uiText("Sans espace ni coins arrondis autour du graphique en plein écran", "No space or rounded corners around the chart in full screen", "Sin espacio ni esquinas redondeadas alrededor del gráfico a pantalla completa")}>
            <Checkbox checked={chartStyle.edgeToEdge === true} onChange={(v) => set({ edgeToEdge: v })} ariaLabel={uiText("Bord à bord", "Edge to edge", "De borde a borde")} />
          </Row>
          {advancedAppearance && (
            <>
              <Row illus="background" label={uiText("Fond", "Background", "Fondo")}>
                <Select<"solid" | "gradient">
                  size="small"
                  className="lq-chart-settings__select"
                  options={[
                    { value: "solid", label: uiText("Uni", "Solid", "Liso") },
                    { value: "gradient", label: uiText("Dégradé", "Gradient", "Degradado") },
                  ]}
                  value={gradient ? "gradient" : "solid"}
                  onChange={(v) =>
                    set({ backgroundType: v === "gradient" ? "gradient" : undefined, backgroundColor2: v === "gradient" ? (chartStyle.backgroundColor2 ?? tc.bg) : undefined })
                  }
                  ariaLabel={uiText("Type de fond", "Background type", "Tipo de fondo")}
                />
                <ColorPicker value={chartStyle.backgroundColor ?? tc.bg} onChange={(c) => set({ backgroundColor: c })} onReset={() => set({ backgroundColor: styleDefaults.backgroundColor })} aria-label={gradient ? uiText("Couleur du haut du dégradé", "Gradient top color", "Color superior del degradado") : uiText("Couleur du fond", "Background color", "Color del fondo")} />
                {gradient && (
                  <ColorPicker value={chartStyle.backgroundColor2 ?? tc.bg} onChange={(c) => set({ backgroundColor2: c, backgroundColor: chartStyle.backgroundColor ?? tc.bg })} aria-label={uiText("Couleur du bas du dégradé", "Gradient bottom color", "Color inferior del degradado")} />
                )}
              </Row>
              <Row illus="vertGrid" label={uiText("Lignes de grille verticales", "Vertical grid lines", "Líneas de cuadrícula verticales")}>
                {lineStyleSelect(chartStyle.vertGridStyle ?? "dashed", (v) => set({ vertGridStyle: v }), uiText("Style de la grille verticale", "Vertical grid style", "Estilo de la cuadrícula vertical"), !vert)}
                <ColorPicker value={chartStyle.vertGridColor ?? tc.grid} onChange={(c) => set({ vertGridColor: c })} onReset={() => set({ vertGridColor: styleDefaults.vertGridColor })} disabled={!vert} aria-label={uiText("Couleur de la grille verticale", "Vertical grid color", "Color de la cuadrícula vertical")} />
                <Checkbox checked={vert} onChange={() => set({ vertGridVisible: vert ? undefined : true })} ariaLabel={uiText("Lignes de grille verticales", "Vertical grid lines", "Líneas de cuadrícula verticales")} />
              </Row>
              <Row illus="horzGrid" label={uiText("Lignes de grille horizontales", "Horizontal grid lines", "Líneas de cuadrícula horizontales")}>
                {lineStyleSelect(chartStyle.horzGridStyle ?? "dashed", (v) => set({ horzGridStyle: v }), uiText("Style de la grille horizontale", "Horizontal grid style", "Estilo de la cuadrícula horizontal"), !horz)}
                <ColorPicker value={chartStyle.horzGridColor ?? tc.grid} onChange={(c) => set({ horzGridColor: c })} onReset={() => set({ horzGridColor: styleDefaults.horzGridColor })} disabled={!horz} aria-label={uiText("Couleur de la grille horizontale", "Horizontal grid color", "Color de la cuadrícula horizontal")} />
                <Checkbox checked={horz} onChange={() => set({ horzGridVisible: horz ? false : undefined })} ariaLabel={uiText("Lignes de grille horizontales", "Horizontal grid lines", "Líneas de cuadrícula horizontales")} />
              </Row>
              <Row illus="paneSeparators" label={uiText("Séparateurs de panneaux", "Pane separators", "Separadores de paneles")} hint={uiText("Couleur et épaisseur", "Color and thickness", "Color y grosor")}>
                <ColorPicker
                  value={chartStyle.paneSeparatorColor ?? tc.grid}
                  onChange={(c) => set({ paneSeparatorColor: c })} onReset={() => set({ paneSeparatorColor: styleDefaults.paneSeparatorColor })}
                  thickness={chartStyle.paneSeparatorWidth ?? 2}
                  thicknessOptions={[1, 2, 3, 4, 6]}
                  onThicknessChange={(w) => set({ paneSeparatorWidth: w === 2 ? undefined : w })}
                  aria-label={uiText("Couleur et épaisseur des séparateurs de panneaux", "Pane separator color and thickness", "Color y grosor de los separadores de paneles")}
                />
              </Row>
              <Row illus="priceAxisSeparator" label={uiText("Séparateur de l'axe des prix", "Price axis separator", "Separador del eje de precios")} hint={uiText("Trait vertical entre le graphique et l'échelle des prix", "Vertical line between the chart and the price scale", "Línea vertical entre el gráfico y la escala de precios")}>
                <ColorPicker
                  value={chartStyle.priceAxisSeparatorColor ?? chartStyle.paneSeparatorColor ?? tc.grid}
                  onChange={(c) => set({ priceAxisSeparatorColor: c })}
                  onReset={() => set({ priceAxisSeparatorColor: styleDefaults.priceAxisSeparatorColor })}
                  thickness={chartStyle.priceAxisSeparatorWidth ?? 1}
                  thicknessOptions={[1, 2, 3, 4]}
                  onThicknessChange={(w) => set({ priceAxisSeparatorWidth: w === 1 ? undefined : w })}
                  disabled={chartStyle.priceAxisSeparatorVisible === false}
                  aria-label={uiText("Couleur et épaisseur du séparateur de l'axe des prix", "Price axis separator color and thickness", "Color y grosor del separador del eje de precios")}
                />
                <Checkbox
                  checked={chartStyle.priceAxisSeparatorVisible !== false}
                  onChange={(v) => set({ priceAxisSeparatorVisible: v ? undefined : false })}
                  ariaLabel={uiText("Séparateur de l'axe des prix", "Price axis separator", "Separador del eje de precios")}
                />
              </Row>
              <Row illus="priceAxisSeparator" label={uiText("Séparateur de l'axe du temps", "Time axis separator", "Separador del eje de tiempo")} hint={uiText("Trait horizontal entre le graphique et l'échelle des dates", "Horizontal line between the chart and the date scale", "Línea horizontal entre el gráfico y la escala de fechas")}>
                <ColorPicker
                  value={chartStyle.timeAxisSeparatorColor ?? chartStyle.paneSeparatorColor ?? tc.grid}
                  onChange={(c) => set({ timeAxisSeparatorColor: c })}
                  onReset={() => set({ timeAxisSeparatorColor: styleDefaults.timeAxisSeparatorColor })}
                  thickness={chartStyle.timeAxisSeparatorWidth ?? 1}
                  thicknessOptions={[1, 2, 3, 4]}
                  onThicknessChange={(w) => set({ timeAxisSeparatorWidth: w === 1 ? undefined : w })}
                  disabled={chartStyle.timeAxisSeparatorVisible === false}
                  aria-label={uiText("Couleur et épaisseur du séparateur de l'axe du temps", "Time axis separator color and thickness", "Color y grosor del separador del eje de tiempo")}
                />
                <Checkbox
                  checked={chartStyle.timeAxisSeparatorVisible !== false}
                  onChange={(v) => set({ timeAxisSeparatorVisible: v ? undefined : false })}
                  ariaLabel={uiText("Séparateur de l'axe du temps", "Time axis separator", "Separador del eje de tiempo")}
                />
              </Row>
              <Row illus="crosshair" label={uiText("Réticule", "Crosshair", "Retícula")} hint={uiText("Style, couleur et épaisseur", "Style, color and thickness", "Estilo, color y grosor")}>
                {lineStyleSelect(chartStyle.crosshairStyle ?? "dashed", (v) => set({ crosshairStyle: v }), uiText("Style du réticule", "Crosshair style", "Estilo de la retícula"))}
                <ColorPicker
                  value={chartStyle.crosshairColor ?? tc.muted}
                  onChange={(c) => set({ crosshairColor: c })} onReset={() => set({ crosshairColor: styleDefaults.crosshairColor })}
                  thickness={chartStyle.crosshairWidth ?? 1}
                  onThicknessChange={(w) => set({ crosshairWidth: w === 1 ? undefined : w })}
                  aria-label={uiText("Couleur du réticule", "Crosshair color", "Color de la retícula")}
                />
              </Row>
            </>
          )}
          {p.watermarkAvailable && (
            <>
              <Row illus="watermark" label={uiText("Filigrane", "Watermark", "Marca de agua")} hint={uiText("Le nom du symbole en fond du graphique", "The symbol name in the chart background", "El nombre del símbolo en el fondo del gráfico")}>
                <Select<"hidden" | "symbol" | "replay">
                  size="small"
                  className="lq-chart-settings__select lq-chart-settings__select--wide"
                  options={watermarkOptions()}
                  value={watermarkMode}
                  onChange={(v) => {
                    if (v === "hidden") return p.setWatermark({ ...p.watermark, visible: false });
                    if (!p.watermark.visible) p.setWatermark({ ...p.watermark, visible: true });
                    set({ watermarkVisibility: v === "replay" ? "replay" : undefined });
                  }}
                  ariaLabel={uiText("Visibilité du filigrane", "Watermark visibility", "Visibilidad de la marca de agua")}
                />
                <ColorPicker
                  value={watermarkColor}
                  onChange={(c) => {
                    const { hex, alpha } = splitAlpha(c);
                    p.setWatermark({ ...p.watermark, opacity: alpha });
                    set({ watermarkColor: hex });
                  }}
                  disabled={watermarkMode === "hidden"}
                  aria-label={uiText("Couleur et opacité du filigrane", "Watermark color and opacity", "Color y opacidad de la marca de agua")}
                />
              </Row>
              {watermarkMode !== "hidden" && (
                <Row illus="watermarkSize" label={uiText("Taille du filigrane", "Watermark size", "Tamaño de la marca de agua")}>
                  <span className="lq-chart-settings__range">
                    <input type="range" min={30} max={150} step={5} value={Math.round(p.watermark.size ?? 100)} onChange={(e) => p.setWatermark({ ...p.watermark, size: Number(e.target.value) })} aria-label={uiText("Taille du filigrane", "Watermark size", "Tamaño de la marca de agua")} />
                    <span>{Math.round(p.watermark.size ?? 100)} %</span>
                  </span>
                </Row>
              )}
            </>
          )}
        </Section>
        {/* Taille du texte : réglée pour l'appareil courant (téléphone ou ordinateur), même sans apparence avancée. */}
        {p.fontSizeSettings !== false && <ChartFontSizeSettings chartStyle={chartStyle} set={set} />}
        {advancedAppearance && (
          <>
            <Section title={uiText("Échelles", "Scales", "Escalas")}>
              <Row illus="scaleText" label={uiText("Texte", "Text", "Texto")}>
                <Select<string>
                  size="small"
                  className="lq-chart-settings__select"
                  options={[{ value: "", label: "Auto" }, ...textSizes]}
                  value={chartStyle.scaleTextSize ? String(chartStyle.scaleTextSize) : ""}
                  onChange={(v) => set({ scaleTextSize: v ? Number(v) : undefined })}
                  ariaLabel={uiText("Taille du texte des échelles", "Scale text size", "Tamaño del texto de las escalas")}
                />
                <ColorPicker value={chartStyle.scaleTextColor ?? tc.muted} onChange={(c) => set({ scaleTextColor: c })} onReset={() => set({ scaleTextColor: styleDefaults.scaleTextColor })} aria-label={uiText("Couleur du texte des échelles", "Scale text color", "Color del texto de las escalas")} />
              </Row>
              <Row illus="scaleLines" label={uiText("Lignes", "Lines", "Líneas")} hint={uiText("Axes et graduations", "Axes and ticks", "Ejes y graduaciones")}>
                <ColorPicker value={chartStyle.scaleLineColor ?? tc.grid} onChange={(c) => set({ scaleLineColor: c })} onReset={() => set({ scaleLineColor: styleDefaults.scaleLineColor })} aria-label={uiText("Couleur des lignes des échelles", "Scale line color", "Color de las líneas de las escalas")} />
              </Row>
            </Section>
            <Section title={uiText("Boutons", "Buttons", "Botones")}>
              <Row illus="navigationButtons" label={uiText("Navigation", "Navigation", "Navegación")} hint={uiText("Zoom et défilement en bas du graphique", "Zoom and scroll at the bottom of the chart", "Zoom y desplazamiento en la parte inferior del gráfico")}>
                {buttonsSelect("navigationButtons", "hidden", uiText("Boutons de navigation", "Navigation buttons", "Botones de navegación"))}
              </Row>
              <Row illus="paneButtons" label={uiText("Panneau", "Pane", "Panel")} hint={uiText("Réglages, masquer, fermer des panneaux et indicateurs", "Settings, hide, close panes and indicators", "Ajustes, ocultar, cerrar paneles e indicadores")}>
                {buttonsSelect("paneButtons", "hover", uiText("Boutons des panneaux", "Pane buttons", "Botones de los paneles"))}
              </Row>
              {/* Fond de la ligne de titre des panneaux : plus il est opaque, mieux elle se distingue des courbes. */}
              <Row illus="paneButtons" label={uiText("Opacité de la barre des panneaux", "Pane bar opacity", "Opacidad de la barra de los paneles")} hint={uiText("Fond de la ligne de titre d'un panneau (nom, valeurs, boutons)", "Background of a pane's title row (name, values, buttons)", "Fondo de la línea de título de un panel (nombre, valores, botones)")}>
                <span className="lq-chart-settings__slider">
                  <Slider
                    min={0}
                    max={100}
                    step={5}
                    value={chartStyle.paneHeaderOpacity ?? DEFAULT_PANE_HEADER_OPACITY}
                    onChange={(v) => set({ paneHeaderOpacity: v })}
                    aria-label={uiText("Opacité de la barre des panneaux", "Pane bar opacity", "Opacidad de la barra de los paneles")}
                  />
                </span>
                <span className="lq-chart-settings__slider-value">{chartStyle.paneHeaderOpacity ?? DEFAULT_PANE_HEADER_OPACITY} %</span>
              </Row>
            </Section>
            <Section title={uiText("Marges", "Margins", "Márgenes")}>
              {numberField("marginTop", uiText("Haut", "Top", "Arriba"), "%", 8, 60)}
              {numberField("marginBottom", uiText("Bas", "Bottom", "Abajo"), "%", 8, 60)}
              {numberField("marginRightBars", uiText("Droite", "Right", "Derecha"), uiText("barres", "bars", "barras"), undefined, 200, uiText("Espace vide après la dernière bougie", "Empty space after the last candle", "Espacio vacío tras la última vela"))}
            </Section>
            <Section title={uiText("Zoom", "Zoom", "Zoom")}>
              {numberField("resetZoomBars", uiText("Réinitialisation du zoom", "Zoom reset", "Restablecer el zoom"), uiText("barres", "bars", "barras"), DEFAULT_RESET_ZOOM_BARS, 5000, uiText("Espace ou double-clic : nombre de bougies de l'unité de temps affichées", "Space or double-click: number of candles of the timeframe shown", "Espacio o doble clic: número de velas de la temporalidad mostradas"))}
            </Section>
          </>
        )}
        <Section title={uiText("Zones", "Zones", "Zonas")}>
          <Row illus="pastZone" label={uiText("Zone rayée avant la première bougie", "Hatched zone before the first candle", "Zona rayada antes de la primera vela")}>
            <Toggle checked={p.pastZoneVisible} onChange={() => p.setPastZoneVisible(!p.pastZoneVisible)} ariaLabel={uiText("Zone rayée avant la première bougie", "Hatched zone before the first candle", "Zona rayada antes de la primera vela")} />
          </Row>
          <Row illus="futureZone" label={uiText("Zone rayée après la dernière bougie", "Hatched zone after the last candle", "Zona rayada después de la última vela")}>
            <Toggle checked={p.futureZoneVisible} onChange={() => p.setFutureZoneVisible(!p.futureZoneVisible)} ariaLabel={uiText("Zone rayée après la dernière bougie", "Hatched zone after the last candle", "Zona rayada después de la última vela")} />
          </Row>
        </Section>
        {advancedAppearance && touched && (
          <div className="lq-chart-settings__row lq-chart-settings__row--action">
            <button
              type="button"
              className="lq-chart-settings__link"
              onClick={() =>
                set(Object.fromEntries(CANVAS_STYLE_KEYS.filter((k) => k !== "colorMode").map((k) => [k, undefined])) as Partial<ChartStyleSettings>)
              }
            >
              {uiText("Revenir à la toile du thème", "Back to the theme's canvas", "Volver al lienzo del tema")}
            </button>
          </div>
        )}
      </IllustrationColorsProvider>
    );
  }

  function EventsPage(p: ChartSettingsDialogProps) {
    return (
      <Section title={uiText("Événements affichés", "Events shown", "Eventos mostrados")}>
        {p.eventKinds.map((kind) => (
          <Row key={kind} illus="events" label={capitalize(kind)}>
            <Toggle
              checked={!p.hiddenEventKinds.has(kind)}
              onChange={() =>
                p.setHiddenEventKinds((prev) => {
                  const next = new Set(prev);
                  if (next.has(kind)) next.delete(kind);
                  else next.add(kind);
                  return next;
                })
              }
              ariaLabel={capitalize(kind)}
            />
          </Row>
        ))}
      </Section>
    );
  }

  function IntegrationPage(p: ChartSettingsDialogProps) {
    return (
      <Section title={uiText("Intégration", "Integration", "Integración")}>
        <Row illus="integration" label={uiText("Props du graphique", "Chart props", "Props del gráfico")} hint={uiText("Ce que l'application peut passer à ce graphique, avec les types et les valeurs par défaut", "What the application can pass to this chart, with types and default values", "Lo que la aplicación puede pasar a este gráfico, con los tipos y los valores predeterminados")}>
          <button type="button" className="lq-chart__reset-button lq-chart__props-button" onClick={p.onOpenProps}>
            <CodeIcon size={13} /> {uiText("Voir", "View", "Ver")}
          </button>
        </Row>
      </Section>
    );
  }
}

/** Menu « Modèle ▾ » du pied de la fenêtre : enregistrer l'apparence sous un nom, appliquer un modèle, le supprimer,
 *  ou revenir à l'apparence par défaut. */
/** Ce que règlent les réglages de la série principale (type de tracé, couleurs des bougies, couleurs conditionnelles). */
export type ChartSymbolSettingsProps = Pick<
  ChartSettingsDialogProps,
  | "theme"
  | "chartDisplayMode"
  | "setChartDisplayMode"
  | "onChartDisplayModeChange"
  | "closePulseVisible"
  | "setClosePulseVisible"
  | "upColorOverride"
  | "setUpColorOverride"
  | "downColorOverride"
  | "setDownColorOverride"
  | "candleColorRules"
  | "setCandleColorRules"
  | "showCandleColorRules"
  | "candleRuleIndicators"
  | "chartStyle"
  | "setChartStyle"
> & {
  /** « params » : le tracé (type de bougies, onde) ; « style » : les couleurs (bougies, couleurs conditionnelles).
   *  Absent : tout, comme la page « Symbole » des paramètres système. */
  part?: "params" | "style";
  /** Page « Symbole » des paramètres système : ouvre l'onglet « Bougies », où sont les couleurs de chaque type. */
  onOpenCandleColors?: () => void;
};

/**
 * Les réglages de la série principale du graphique : type de bougies, onde du dernier cours, couleurs des corps,
 * bordures et mèches, couleurs conditionnelles des bougies. Page « Symbole » des paramètres système, et onglet du
 * symbole des paramètres du graphique (rubriques Paramètres / Style, voir `part`).
 */
export function ChartSymbolSettings(p: ChartSymbolSettingsProps) {
  const { theme } = p;
  const showParams = p.part !== "style";
  const showStyle = p.part !== "params";
  const type = (
    <Row illus="chartType" label={uiText("Type de bougies", "Candle type", "Tipo de velas")}>
      <Select<ChartDisplayMode>
        size="small"
        className="lq-chart-settings__select lq-chart-settings__select--wide"
        options={CHART_DISPLAY_MODES.map((m) => ({ value: m.mode, label: m.label }))}
        value={p.chartDisplayMode}
        onChange={(mode) => {
          p.setChartDisplayMode(mode);
          p.onChartDisplayModeChange?.(mode);
        }}
        ariaLabel={uiText("Type de bougies", "Candle type", "Tipo de velas")}
      />
    </Row>
  );
  const pulse = (
    <Row
      illus="pulse"
      label={uiText("Onde du dernier cours", "Last price pulse", "Onda del último precio")}
      hint={p.chartDisplayMode === "line" ? uiText("Une onde à chaque nouveau cours, en direct ou en replay", "A pulse on every new price, live or in replay", "Una onda con cada nuevo precio, en directo o en replay") : uiText("Seulement en mode Ligne", "Line mode only", "Solo en modo Línea")}
      disabled={p.chartDisplayMode !== "line"}
    >
      <Toggle checked={p.closePulseVisible} onChange={() => p.setClosePulseVisible(!p.closePulseVisible)} ariaLabel={uiText("Onde sur le dernier point de la ligne", "Pulse on the last point of the line", "Onda en el último punto de la línea")} disabled={p.chartDisplayMode !== "line"} />
    </Row>
  );
  // Les couleurs : le composant de l'onglet « Bougies », réduit au type affiché (un seul réglage par couleur).
  const colors = <ChartTypeSettings {...p} theme={theme} mode={p.chartDisplayMode} single />;
  // Page « Symbole » des paramètres système : une section « Bougies », comme avant ; l'onglet du symbole sépare le
  // tracé (Paramètres) des couleurs (Style).
  if (p.part === undefined) {
    return (
      <>
        <Section title={uiText("Type de graphique", "Chart type", "Tipo de gráfico")}>
          {type}
          {pulse}
          {p.onOpenCandleColors && (
            <Row illus="candleColors" label={uiText("Couleurs", "Colors", "Colores")} hint={uiText("Celles de chaque type de graphique", "Those of each chart type", "Los de cada tipo de gráfico")}>
              <button type="button" className="lq-chart-settings__link" onClick={p.onOpenCandleColors}>
                {uiText("Ouvrir l'onglet Bougies", "Open the Candles tab", "Abrir la pestaña Velas")}
              </button>
            </Row>
          )}
        </Section>
        {p.showCandleColorRules && (
          <section className="lq-chart-settings__section">
            <CandleColorRulesEditor rules={p.candleColorRules} indicators={p.candleRuleIndicators} onChange={p.setCandleColorRules} />
          </section>
        )}
      </>
    );
  }
  return (
    <div className="lq-chart-settings-embedded">
      {showParams && (
        <Section title={uiText("Tracé", "Plot", "Trazado")}>
          {type}
          {pulse}
        </Section>
      )}
      {showStyle && colors}
      {showStyle && p.showCandleColorRules && (
        <section className="lq-chart-settings__section">
          <CandleColorRulesEditor rules={p.candleColorRules} indicators={p.candleRuleIndicators} onChange={p.setCandleColorRules} />
        </section>
      )}
    </div>
  );
}

/** Les sous-onglets de l'onglet « Bougies » : un par type de graphique du kit, dans l'ordre du sélecteur de type. */
/**
 * Sous-onglet ouvert d'abord dans l'onglet « Bougies » : celui demandé par la roue dentée du menu des types de graphique
 * (`{ page: "bougies", section: <type> }`), sinon le type affiché.
 */
export function initialChartTypeTab(target: { page: string; section?: string } | undefined, current: ChartDisplayMode): ChartDisplayMode {
  if (target?.page !== "bougies") return current;
  return CHART_DISPLAY_MODES.find((m) => m.mode === target.section)?.mode ?? current;
}

const chartTypeTabs = () => CHART_DISPLAY_MODES.map((m) => ({ mode: m.mode, label: m.label }));

/** Les réglages de couleur propres à chaque type (pour « Revenir aux couleurs du thème » d'un sous-onglet). */
const CHART_TYPE_KEYS: Record<Exclude<ChartDisplayMode, "candle">, (keyof ChartStyleSettings)[]> = {
  heikinAshi: ["haUpColor", "haDownColor", "haBorderUpColor", "haBorderDownColor", "haWickUpColor", "haWickDownColor"],
  bar: ["barUpColor", "barDownColor", "barWidth"],
  line: ["lineColor", "lineWidth", "lineStyle", "lineGradient", "lineTopColor", "lineBottomColor", "lineFill", "lineFillColor", "lineFillGradient", "lineFillTopColor", "lineFillBottomColor"],
  renko: ["renkoUpColor", "renkoDownColor", "renkoBorderUpColor", "renkoBorderDownColor", "renkoAtrPeriod", "renkoBoxMode", "renkoBoxSize", "renkoSource"],
  lineBreak: ["lineBreakUpColor", "lineBreakDownColor", "lineBreakBorderUpColor", "lineBreakBorderDownColor", "lineBreakLines"],
  volumeBar: ["volumeBarUpColor", "volumeBarDownColor"],
  column: ["columnUpColor", "columnDownColor"],
  highLow: ["highLowUpColor", "highLowDownColor"],
  lineMarkers: ["lineMarkersColor", "lineMarkersSize", "lineMarkersArea", "lineMarkersAreaColor"],
  stepLine: ["stepLineColor", "stepLineWidth", "stepLineArea", "stepLineAreaColor"],
  tpo: ["tpoBlockMinutes", "tpoPeriod", "tpoValueAreaPercent", "tpoValueColor", "tpoOutsideColor", "tpoPocColor", "tpoLevelColor", "tpoInitialBalance", "tpoSinglePrints", "tpoIbColor", "tpoSinglePrintColor"],
};

const BAR_WIDTH_OPTIONS = ["1", "2", "3", "4"].map((v) => ({ value: v, label: `${v} px` }));

export type ChartTypeSettingsProps = Pick<
  ChartSettingsDialogProps,
  "theme" | "chartStyle" | "setChartStyle" | "upColorOverride" | "setUpColorOverride" | "downColorOverride" | "setDownColorOverride"
> & {
  /** Le type affiché à l'ouverture (celui du graphique). */
  mode: ChartDisplayMode;
  /** Vrai : seulement ce type, sans les sous-onglets (onglet du symbole des paramètres du graphique). */
  single?: boolean;
};

/**
 * Les couleurs de chaque type de graphique : bougies, barres, ligne de clôture, Heikin Ashi, Renko, Line Break. Onglet
 * « Bougies » des paramètres système (un sous-onglet par type, celui du graphique ouvert d'abord), et rubrique Style de
 * l'onglet du symbole (le type affiché seul) : un seul composant, donc jamais deux réglages pour une même couleur.
 */
export function ChartTypeSettings(p: ChartTypeSettingsProps) {
  const { theme, chartStyle } = p;
  const [tab, setTab] = useState<ChartDisplayMode>(p.mode);
  const current = p.single ? p.mode : tab;
  // L'accent du thème : la couleur de la ligne de clôture tant qu'elle n'est pas réglée.
  const rootRef = useRef<HTMLDivElement>(null);
  const [accent, setAccent] = useState("#6c87c9");
  useEffect(() => {
    if (!rootRef.current) return;
    const v = getComputedStyle(rootRef.current).getPropertyValue("--lq-color-accent").trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) setAccent(v);
  }, []);
  const styleDefaults = useContext(ChartStyleDefaultsContext);
  const set = (patch: Partial<ChartStyleSettings>) => {
    const next: ChartStyleSettings = { ...chartStyle, ...patch };
    for (const key of Object.keys(next) as (keyof ChartStyleSettings)[]) if (next[key] === undefined) delete next[key];
    p.setChartStyle(next);
  };
  const up = p.upColorOverride ?? theme.up;
  const down = p.downColorOverride ?? theme.down;
  const eink = theme.isEink && current !== "line";
  const numberRow = (key: "renkoAtrPeriod" | "lineBreakLines" | "tpoBlockMinutes" | "tpoValueAreaPercent" | "lineMarkersSize" | "stepLineWidth", label: string, hint: string, def: number, min: number, max: number) => (
    <Row illus={key === "renkoAtrPeriod" ? "renkoAtr" : key === "lineBreakLines" ? "lineBreakLines" : undefined} label={label} hint={hint}>
      <span className="lq-chart-settings__number">
        <input
          type="number"
          min={min}
          max={max}
          step={1}
          value={chartStyle[key] ?? def}
          onChange={(e) => {
            const n = Math.round(Number(e.target.value));
            if (!Number.isFinite(n)) return;
            const v = Math.max(min, Math.min(max, n));
            set({ [key]: v === def ? undefined : v });
          }}
          aria-label={label}
        />
      </span>
    </Row>
  );
  const bricks = (prefix: "renko" | "lineBreak", noun: string) => {
    const k = (s: string) => `${prefix}${s}` as keyof ChartStyleSettings;
    const body = (side: "Up" | "Down") => (chartStyle[k(`${side}Color`)] as string | undefined) ?? (side === "Up" ? up : down);
    return (
      <>
        <Row illus={prefix === "renko" ? "renkoBody" : "lineBreakBody"} label={uiText("Corps", "Body", "Cuerpo")} hint={uiText("Hausse · baisse", "Up · down", "Alza · baja")}>
          <UpDownPickers label={uiText(`Corps des ${noun}`, `${noun} bodies`, `Cuerpos de ${noun}`)} up={body("Up")} down={body("Down")} onUp={(c) => set({ [k("UpColor")]: c })} onDown={(c) => set({ [k("DownColor")]: c })} disabled={eink} />
        </Row>
        <Row illus={prefix === "renko" ? "renkoBorder" : "lineBreakBorder"} label={uiText("Bordures", "Borders", "Bordes")} hint={uiText("Hausse · baisse", "Up · down", "Alza · baja")}>
          <UpDownPickers
            label={uiText(`Bordures des ${noun}`, `${noun} borders`, `Bordes de ${noun}`)}
            up={(chartStyle[k("BorderUpColor")] as string | undefined) ?? body("Up")}
            down={(chartStyle[k("BorderDownColor")] as string | undefined) ?? body("Down")}
            onUp={(c) => set({ [k("BorderUpColor")]: c })}
            onDown={(c) => set({ [k("BorderDownColor")]: c })}
            disabled={eink}
          />
        </Row>
      </>
    );
  };
  const lineColor = chartStyle.lineColor ?? accent;
  const fill = chartStyle.lineFill ?? false;
  const gradient = chartStyle.lineFillGradient ?? false;
  const lineGradient = chartStyle.lineGradient ?? false;
  const panel = (() => {
    switch (current) {
      case "candle":
        return (
          <>
            <Row label={uiText("Bougie creuse", "Hollow candles", "Velas huecas")} hint={uiText("Corps transparent, bordures et mèches colorées", "Transparent body, coloured borders and wicks", "Cuerpo transparente, bordes y mechas de color")}>
              <Toggle checked={chartStyle.hollowCandles === true} onChange={() => set({ hollowCandles: chartStyle.hollowCandles ? undefined : true })} ariaLabel={uiText("Bougie creuse", "Hollow candles", "Velas huecas")} />
            </Row>
            <Row illus="candleBody" label={uiText("Corps", "Body", "Cuerpo")} hint={chartStyle.hollowCandles ? uiText("Transparent (bougie creuse)", "Transparent (hollow candles)", "Transparente (velas huecas)") : uiText("Hausse · baisse", "Up · down", "Alza · baja")} disabled={chartStyle.hollowCandles === true}>
              <UpDownPickers label={uiText("Corps des bougies", "Candle bodies", "Cuerpos de las velas")} up={up} down={down} onUp={p.setUpColorOverride} onDown={p.setDownColorOverride} disabled={eink || chartStyle.hollowCandles === true} />
            </Row>
            <Row illus="candleBorder" label={uiText("Bordures", "Borders", "Bordes")} hint={uiText("Hausse · baisse", "Up · down", "Alza · baja")}>
              <UpDownPickers label={uiText("Bordures des bougies", "Candle borders", "Bordes de las velas")} up={chartStyle.borderUpColor ?? up} down={chartStyle.borderDownColor ?? down} onUp={(c) => set({ borderUpColor: c })} onDown={(c) => set({ borderDownColor: c })} disabled={eink} />
            </Row>
            <Row illus="candleWick" label={uiText("Mèches", "Wicks", "Mechas")} hint={uiText("Hausse · baisse", "Up · down", "Alza · baja")}>
              <UpDownPickers label={uiText("Mèches des bougies", "Candle wicks", "Mechas de las velas")} up={chartStyle.wickUpColor ?? up} down={chartStyle.wickDownColor ?? down} onUp={(c) => set({ wickUpColor: c })} onDown={(c) => set({ wickDownColor: c })} disabled={eink} />
            </Row>
          </>
        );
      case "heikinAshi": {
        const haUp = chartStyle.haUpColor ?? up;
        const haDown = chartStyle.haDownColor ?? down;
        return (
          <>
            <Row illus="haBody" label={uiText("Corps", "Body", "Cuerpo")} hint={uiText("Hausse · baisse", "Up · down", "Alza · baja")}>
              <UpDownPickers label={uiText("Corps Heikin Ashi", "Heikin Ashi bodies", "Cuerpos Heikin Ashi")} up={haUp} down={haDown} onUp={(c) => set({ haUpColor: c })} onDown={(c) => set({ haDownColor: c })} disabled={eink} />
            </Row>
            <Row illus="candleBorder" label={uiText("Bordures", "Borders", "Bordes")} hint={uiText("Hausse · baisse", "Up · down", "Alza · baja")}>
              <UpDownPickers
                label={uiText("Bordures Heikin Ashi", "Heikin Ashi borders", "Bordes Heikin Ashi")}
                up={chartStyle.haBorderUpColor ?? chartStyle.borderUpColor ?? haUp}
                down={chartStyle.haBorderDownColor ?? chartStyle.borderDownColor ?? haDown}
                onUp={(c) => set({ haBorderUpColor: c })}
                onDown={(c) => set({ haBorderDownColor: c })}
                disabled={eink}
              />
            </Row>
            <Row illus="candleWick" label={uiText("Mèches", "Wicks", "Mechas")} hint={uiText("Hausse · baisse", "Up · down", "Alza · baja")}>
              <UpDownPickers
                label={uiText("Mèches Heikin Ashi", "Heikin Ashi wicks", "Mechas Heikin Ashi")}
                up={chartStyle.haWickUpColor ?? chartStyle.wickUpColor ?? haUp}
                down={chartStyle.haWickDownColor ?? chartStyle.wickDownColor ?? haDown}
                onUp={(c) => set({ haWickUpColor: c })}
                onDown={(c) => set({ haWickDownColor: c })}
                disabled={eink}
              />
            </Row>
          </>
        );
      }
      case "bar":
        return (
          <>
            <Row illus="bars" label={uiText("Barres", "Bars", "Barras")} hint={uiText("Hausse · baisse", "Up · down", "Alza · baja")}>
              <UpDownPickers label={uiText("Barres", "Bars", "Barras")} up={chartStyle.barUpColor ?? up} down={chartStyle.barDownColor ?? down} onUp={(c) => set({ barUpColor: c })} onDown={(c) => set({ barDownColor: c })} disabled={eink} />
            </Row>
            <Row illus="barWidth" label={uiText("Épaisseur", "Thickness", "Grosor")}>
              <Select<string>
                size="small"
                className="lq-chart-settings__select"
                options={BAR_WIDTH_OPTIONS}
                value={String(chartStyle.barWidth ?? 1)}
                onChange={(v) => set({ barWidth: v === "1" ? undefined : Number(v) })}
                ariaLabel={uiText("Épaisseur des barres", "Bar thickness", "Grosor de las barras")}
              />
            </Row>
          </>
        );
      case "line":
        return (
          <>
            <Row illus="lineStroke" label={uiText("Ligne", "Line", "Línea")} hint={uiText("Style du trait", "Line style", "Estilo del trazo")}>
              {lineStyleSelect(chartStyle.lineStyle ?? "solid", (v) => set({ lineStyle: v === "solid" ? undefined : v }), uiText("Style de la ligne de clôture", "Close line style", "Estilo de la línea de cierre"))}
            </Row>
            {/* La couleur se choisit sur sa propre rangée : unie (un sélecteur) ou en dégradé (haut · bas) ; l'épaisseur du
                trait est dans le sélecteur (le premier en dégradé). */}
            <Row illus="lineColorMode" label={uiText("Couleur de la ligne", "Line color", "Color de la línea")} hint={lineGradient ? uiText("Haut · bas, et épaisseur", "Top · bottom, and thickness", "Arriba · abajo, y grosor") : uiText("Couleur et épaisseur", "Color and thickness", "Color y grosor")}>
              <Select<"solid" | "gradient">
                size="small"
                className="lq-chart-settings__select"
                options={[
                  { value: "solid", label: uiText("Unie", "Solid", "Liso") },
                  { value: "gradient", label: uiText("Dégradé", "Gradient", "Degradado") },
                ]}
                value={lineGradient ? "gradient" : "solid"}
                onChange={(v) => set({ lineGradient: v === "gradient" ? true : undefined })}
                ariaLabel={uiText("Couleur de la ligne : unie ou en dégradé", "Line color: solid or gradient", "Color de la línea: liso o degradado")}
              />
              {lineGradient ? (
                <>
                  <ColorPicker
                    value={chartStyle.lineTopColor ?? lineColor}
                    onChange={(c) => set({ lineTopColor: c })}
                    onReset={() => set({ lineTopColor: styleDefaults.lineTopColor })}
                    thickness={chartStyle.lineWidth ?? 1.5}
                    thicknessOptions={[1, 1.5, 2, 3, 4]}
                    onThicknessChange={(w) => set({ lineWidth: w === 1.5 ? undefined : w })}
                    aria-label={uiText("Couleur du haut de la ligne", "Line top color", "Color superior de la línea")}
                    title={uiText("Haut", "Top", "Arriba")}
                  />
                  <ColorPicker value={chartStyle.lineBottomColor ?? lineColor} onChange={(c) => set({ lineBottomColor: c })} onReset={() => set({ lineBottomColor: styleDefaults.lineBottomColor })} aria-label={uiText("Couleur du bas de la ligne", "Line bottom color", "Color inferior de la línea")} title={uiText("Bas", "Bottom", "Abajo")} />
                </>
              ) : (
                <ColorPicker
                  value={lineColor}
                  onChange={(c) => set({ lineColor: c })}
                  onReset={() => set({ lineColor: styleDefaults.lineColor })}
                  thickness={chartStyle.lineWidth ?? 1.5}
                  thicknessOptions={[1, 1.5, 2, 3, 4]}
                  onThicknessChange={(w) => set({ lineWidth: w === 1.5 ? undefined : w })}
                  aria-label={uiText("Couleur de la ligne de clôture", "Close line color", "Color de la línea de cierre")}
                />
              )}
            </Row>
            <Row illus="lineFill" label={uiText("Remplissage sous la courbe", "Fill under the curve", "Relleno bajo la curva")} hint={fill ? undefined : uiText("Une simple ligne, sans aire", "A plain line, no area", "Una línea simple, sin área")}>
              <Toggle checked={fill} onChange={() => set({ lineFill: fill ? undefined : true })} ariaLabel={uiText("Remplissage sous la ligne de clôture", "Fill under the close line", "Relleno bajo la línea de cierre")} />
            </Row>
            {/* Type de remplissage : seulement quand le remplissage est activé. */}
            {fill && (
              <Row illus="lineFillType" label={uiText("Type de remplissage sous la courbe des prix", "Fill type under the price curve", "Tipo de relleno bajo la curva de precios")} disabled={!fill}>
                <Select<"solid" | "gradient">
                  size="small"
                  className="lq-chart-settings__select"
                  options={[
                    { value: "solid", label: uiText("Uni", "Solid", "Liso") },
                    { value: "gradient", label: uiText("Dégradé", "Gradient", "Degradado") },
                  ]}
                  value={gradient ? "gradient" : "solid"}
                  onChange={(v) => set({ lineFillGradient: v === "gradient" ? true : undefined })}
                  ariaLabel={uiText("Type de remplissage sous la courbe des prix", "Fill type under the price curve", "Tipo de relleno bajo la curva de precios")}
                  disabled={!fill}
                />
                {gradient ? (
                  <>
                    <ColorPicker value={chartStyle.lineFillTopColor ?? withAlpha(lineColor, 0.35)} onChange={(c) => set({ lineFillTopColor: c })} onReset={() => set({ lineFillTopColor: styleDefaults.lineFillTopColor })} disabled={!fill} aria-label={uiText("Couleur du haut du dégradé de la ligne", "Line gradient top color", "Color superior del degradado de la línea")} title={uiText("Haut", "Top", "Arriba")} />
                    <ColorPicker value={chartStyle.lineFillBottomColor ?? withAlpha(lineColor, 0)} onChange={(c) => set({ lineFillBottomColor: c })} onReset={() => set({ lineFillBottomColor: styleDefaults.lineFillBottomColor })} disabled={!fill} aria-label={uiText("Couleur du bas du dégradé de la ligne", "Line gradient bottom color", "Color inferior del degradado de la línea")} title={uiText("Bas", "Bottom", "Abajo")} />
                  </>
                ) : (
                  <ColorPicker value={chartStyle.lineFillColor ?? withAlpha(lineColor, DEFAULT_LINE_AREA_ALPHA)} onChange={(c) => set({ lineFillColor: c })} onReset={() => set({ lineFillColor: styleDefaults.lineFillColor })} disabled={!fill} aria-label={uiText("Couleur du remplissage de la ligne", "Line fill color", "Color del relleno de la línea")} />
                )}
              </Row>
            )}
          </>
        );
      case "renko":
        return (
          <>
            {bricks("renko", uiText("briques Renko", "Renko bricks", "ladrillos Renko"))}
            <Row label={uiText("Taille des briques", "Brick size", "Tamaño de los ladrillos")} hint={uiText("L'ATR suit la volatilité ; la taille fixe est un écart de prix", "The ATR follows volatility; a fixed size is a price step", "El ATR sigue la volatilidad; el tamaño fijo es un paso de precio")}>
              <Select<"atr" | "fixed">
                size="small"
                options={[
                  { value: "atr", label: "ATR" },
                  { value: "fixed", label: uiText("Taille fixe", "Fixed size", "Tamaño fijo") },
                ]}
                value={chartStyle.renkoBoxMode ?? "atr"}
                onChange={(v) => set({ renkoBoxMode: v === "atr" ? undefined : v })}
                ariaLabel={uiText("Taille des briques Renko", "Renko brick size", "Tamaño de los ladrillos Renko")}
              />
            </Row>
            {(chartStyle.renkoBoxMode ?? "atr") === "atr" ? (
              numberRow("renkoAtrPeriod", uiText("Période de l'ATR", "ATR period", "Periodo del ATR"), uiText("Taille des briques : l'ATR sur cette période", "Brick size: the ATR over this period", "Tamaño de los ladrillos: el ATR en este periodo"), 14, 1, 200)
            ) : (
              <Row label={uiText("Taille fixe (prix)", "Fixed size (price)", "Tamaño fijo (precio)")} hint={uiText("Écart de prix d'une brique ; vide : l'ATR", "Price step of one brick; empty: the ATR", "Paso de precio de un ladrillo; vacío: el ATR")}>
                <span className="lq-chart-settings__number">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={chartStyle.renkoBoxSize ?? ""}
                    placeholder="ATR"
                    onChange={(e) => {
                      const raw = e.target.value.replace(",", ".");
                      if (raw.trim() === "") return set({ renkoBoxSize: undefined });
                      const n = Number(raw);
                      if (Number.isFinite(n) && n > 0) set({ renkoBoxSize: n });
                    }}
                    aria-label={uiText("Taille fixe d'une brique Renko", "Fixed Renko brick size", "Tamaño fijo de un ladrillo Renko")}
                  />
                </span>
              </Row>
            )}
            <Row label={uiText("Source", "Source", "Fuente")} hint={uiText("Prix suivis pour former les briques", "Prices followed to form the bricks", "Precios seguidos para formar los ladrillos")}>
              <Select<"close" | "hl">
                size="small"
                options={[
                  { value: "close", label: uiText("Clôture", "Close", "Cierre") },
                  { value: "hl", label: uiText("Plus haut / plus bas", "High / low", "Máximo / mínimo") },
                ]}
                value={chartStyle.renkoSource ?? "close"}
                onChange={(v) => set({ renkoSource: v === "close" ? undefined : v })}
                ariaLabel={uiText("Source des briques Renko", "Renko brick source", "Fuente de los ladrillos Renko")}
              />
            </Row>
          </>
        );
      case "lineBreak":
        return (
          <>
            {bricks("lineBreak", uiText("lignes Line Break", "Line Break lines", "líneas Line Break"))}
            {numberRow("lineBreakLines", uiText("Nombre de lignes", "Number of lines", "Número de líneas"), uiText("Lignes à dépasser pour un renversement", "Lines to break for a reversal", "Líneas a superar para un cambio de dirección"), 3, 2, 10)}
          </>
        );
      case "volumeBar":
      case "column":
      case "highLow": {
        const k = current as "volumeBar" | "column" | "highLow";
        const label = k === "volumeBar" ? uiText("Barres de volume", "Volume candles", "Velas de volumen") : k === "column" ? uiText("Colonnes", "Columns", "Columnas") : uiText("Haut-bas", "High-low", "Máximo-mínimo");
        const upKey = `${k}UpColor` as "volumeBarUpColor" | "columnUpColor" | "highLowUpColor";
        const downKey = `${k}DownColor` as "volumeBarDownColor" | "columnDownColor" | "highLowDownColor";
        return (
          <Row label={label} hint={k === "volumeBar" ? uiText("Hausse · baisse ; largeur selon le volume", "Up · down; width follows volume", "Alza · baja; ancho según el volumen") : uiText("Hausse · baisse", "Up · down", "Alza · baja")}>
            <UpDownPickers label={label} up={chartStyle[upKey] ?? up} down={chartStyle[downKey] ?? down} onUp={(c) => set({ [upKey]: c })} onDown={(c) => set({ [downKey]: c })} disabled={eink} />
          </Row>
        );
      }
      case "lineMarkers":
      case "stepLine": {
        const k = current as "lineMarkers" | "stepLine";
        const color = chartStyle[`${k}Color`] ?? accent;
        const area = chartStyle[`${k}Area`] === true;
        return (
          <>
            <Row label={uiText("Couleur de la ligne", "Line color", "Color de la línea")}>
              <ColorPicker value={color} onChange={(c) => set({ [`${k}Color`]: c })} onReset={() => set({ [`${k}Color`]: undefined })} aria-label={uiText("Couleur de la ligne", "Line color", "Color de la línea")} />
            </Row>
            {k === "lineMarkers"
              ? numberRow("lineMarkersSize", uiText("Taille des marqueurs (px)", "Marker size (px)", "Tamaño de los marcadores (px)"), uiText("Rayon de chaque point", "Radius of each dot", "Radio de cada punto"), 3, 1, 8)
              : numberRow("stepLineWidth", uiText("Épaisseur (px)", "Thickness (px)", "Grosor (px)"), uiText("Épaisseur du trait", "Line thickness", "Grosor del trazo"), 2, 1, 6)}
            <Row label={uiText("Aire sous la courbe", "Area under the curve", "Área bajo la curva")} hint={area ? undefined : uiText("Une simple ligne, sans aire", "A plain line, no area", "Una línea simple, sin área")}>
              <Toggle checked={area} onChange={() => set({ [`${k}Area`]: area ? undefined : true })} ariaLabel={uiText("Aire sous la courbe", "Area under the curve", "Área bajo la curva")} />
            </Row>
            {area && (
              <Row label={uiText("Aire", "Area", "Área")} hint={uiText("Couleur de l'aire, opacité comprise", "Area color, opacity included", "Color del área, opacidad incluida")}>
                <ColorPicker value={chartStyle[`${k}AreaColor`] ?? withAlpha(color, DEFAULT_LINE_AREA_ALPHA)} onChange={(c) => set({ [`${k}AreaColor`]: c })} onReset={() => set({ [`${k}AreaColor`]: undefined })} aria-label={uiText("Couleur de l'aire", "Area color", "Color del área")} />
              </Row>
            )}
          </>
        );
      }
      case "tpo": {
        const tpoColor = (key: "tpoValueColor" | "tpoOutsideColor" | "tpoPocColor" | "tpoLevelColor", def: string, label: string, hint: string) => (
          <Row label={label} hint={hint}>
            <ColorPicker value={chartStyle[key] ?? def} onChange={(c) => set({ [key]: c })} onReset={() => set({ [key]: undefined })} aria-label={label} />
          </Row>
        );
        return (
          <>
            {numberRow("tpoBlockMinutes", uiText("Période d'une lettre (min)", "Letter period (min)", "Periodo de una letra (min)"), uiText("Chaque lettre couvre ces minutes", "Each letter covers these minutes", "Cada letra cubre estos minutos"), 30, 1, 60)}
            <Row label={uiText("Durée d'un profil", "Profile duration", "Duración de un perfil")} hint={uiText("Un profil par période", "One profile per period", "Un perfil por periodo")}>
              <Select<"session" | "week" | "month">
                size="small"
                options={[
                  { value: "session", label: uiText("Séance", "Session", "Sesión") },
                  { value: "week", label: uiText("Semaine", "Week", "Semana") },
                  { value: "month", label: uiText("Mois", "Month", "Mes") },
                ]}
                value={chartStyle.tpoPeriod ?? "session"}
                onChange={(v) => set({ tpoPeriod: v === "session" ? undefined : v })}
                ariaLabel={uiText("Durée d'un profil TPO", "TPO profile duration", "Duración de un perfil TPO")}
              />
            </Row>
            {numberRow("tpoValueAreaPercent", uiText("Zone de valeur (%)", "Value area (%)", "Zona de valor (%)"), uiText("Part du temps autour du POC", "Share of time around the POC", "Parte del tiempo alrededor del POC"), 70, 10, 100)}
            {tpoColor("tpoValueColor", theme.isEink ? "#9a9a9a" : "#6b7280", uiText("Zone de valeur", "Value area", "Zona de valor"), uiText("Cases entre VAL et VAH", "Cells between VAL and VAH", "Celdas entre VAL y VAH"))}
            {tpoColor("tpoOutsideColor", theme.isEink ? "#d4d4d4" : "#8a4b34", uiText("Hors zone de valeur", "Outside value area", "Fuera de la zona de valor"), uiText("Cases au-dessus de VAH ou sous VAL", "Cells above VAH or below VAL", "Celdas sobre VAH o bajo VAL"))}
            {tpoColor("tpoPocColor", theme.isEink ? "#ffffff" : "#e5e7eb", uiText("POC", "POC", "POC"), uiText("Ligne la plus fréquentée", "Most visited row", "Fila más visitada"))}
            {tpoColor("tpoLevelColor", "#8b93a7", uiText("Lignes VAH, VAL, POC", "VAH, VAL, POC lines", "Líneas VAH, VAL, POC"), uiText("Pointillés et valeurs", "Dotted lines and values", "Punteados y valores"))}
            <Row label={uiText("Initial Balance", "Initial Balance", "Initial Balance")} hint={uiText("Prix de la première heure de la séance, teintés", "Prices of the session's first hour, tinted", "Precios de la primera hora de la sesión, teñidos")}>
              <span className="lq-chart-settings__pair">
                <ColorPicker value={chartStyle.tpoIbColor ?? (theme.isEink ? "#8c8c8c" : "#3b82f6")} onChange={(c) => set({ tpoIbColor: c })} onReset={() => set({ tpoIbColor: undefined })} disabled={chartStyle.tpoInitialBalance === false} aria-label={uiText("Teinte de l'Initial Balance", "Initial Balance tint", "Tono del Initial Balance")} />
                <Toggle checked={chartStyle.tpoInitialBalance !== false} onChange={() => set({ tpoInitialBalance: chartStyle.tpoInitialBalance === false ? undefined : false })} ariaLabel={uiText("Afficher l'Initial Balance", "Show the Initial Balance", "Mostrar el Initial Balance")} />
              </span>
            </Row>
            <Row label={uiText("Single prints", "Single prints", "Single prints")} hint={uiText("Lignes touchées par une seule lettre, teintées", "Rows hit by a single letter, tinted", "Filas tocadas por una sola letra, teñidas")}>
              <span className="lq-chart-settings__pair">
                <ColorPicker value={chartStyle.tpoSinglePrintColor ?? (theme.isEink ? "#b5b5b5" : "#f59e0b")} onChange={(c) => set({ tpoSinglePrintColor: c })} onReset={() => set({ tpoSinglePrintColor: undefined })} disabled={chartStyle.tpoSinglePrints === false} aria-label={uiText("Teinte des single prints", "Single prints tint", "Tono de los single prints")} />
                <Toggle checked={chartStyle.tpoSinglePrints !== false} onChange={() => set({ tpoSinglePrints: chartStyle.tpoSinglePrints === false ? undefined : false })} ariaLabel={uiText("Afficher les single prints", "Show single prints", "Mostrar los single prints")} />
              </span>
            </Row>
          </>
        );
      }
    }
  })();
  // Couleurs des schémas d'explication (Heikin Ashi, Renko, Line Break, TPO) : celles réglées dans le sous-onglet.
  const explainerColors: ChartTypeExplainerColors =
    current === "tpo"
      ? {
          tpoValue: chartStyle.tpoValueColor ?? (theme.isEink ? "#9a9a9a" : "#6b7280"),
          tpoOutside: chartStyle.tpoOutsideColor ?? (theme.isEink ? "#d4d4d4" : "#8a4b34"),
          tpoPoc: chartStyle.tpoPocColor ?? (theme.isEink ? "#ffffff" : "#e5e7eb"),
          tpoIb: chartStyle.tpoInitialBalance === false ? null : (chartStyle.tpoIbColor ?? (theme.isEink ? "#8c8c8c" : "#3b82f6")),
          tpoSinglePrint: chartStyle.tpoSinglePrints === false ? null : (chartStyle.tpoSinglePrintColor ?? (theme.isEink ? "#b5b5b5" : "#f59e0b")),
        }
      : eink
        ? {}
        : current === "heikinAshi"
          ? { up: chartStyle.haUpColor ?? up, down: chartStyle.haDownColor ?? down }
          : current === "renko"
            ? { up: chartStyle.renkoUpColor ?? up, down: chartStyle.renkoDownColor ?? down }
            : { up: chartStyle.lineBreakUpColor ?? up, down: chartStyle.lineBreakDownColor ?? down };
  const touched =
    current === "candle" ? hasCandleColorOverrides(p) : CHART_TYPE_KEYS[current].some((k) => chartStyle[k] !== undefined);
  const reset = () => {
    if (current === "candle") return resetCandleColors(p);
    set(Object.fromEntries(CHART_TYPE_KEYS[current].map((k) => [k, undefined])) as Partial<ChartStyleSettings>);
  };
  return (
    <IllustrationColorsProvider value={{ up: eink ? undefined : up, down: eink ? undefined : down, line: lineColor, lineFillGradient: gradient }}>
    <div ref={rootRef} className="lq-chart-settings__chart-types">
      {!p.single && (
        <div className="lq-chart-settings__subtabs" role="tablist" aria-label={uiText("Types de graphique", "Chart types", "Tipos de gráfico")}>
          {chartTypeTabs().map((t) => (
            <button
              key={t.mode}
              type="button"
              role="tab"
              aria-selected={t.mode === current}
              className={["lq-chart-settings__subtab", t.mode === current && "lq-chart-settings__subtab--active"].filter(Boolean).join(" ")}
              onClick={() => setTab(t.mode)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      <Section title={chartTypeTabs().find((t) => t.mode === current)?.label ?? uiText("Bougies", "Candles", "Velas")}>
        {eink && (
          <p className="lq-chart-settings__note">
            {uiText("La palette E-ink affiche ce type en creux ou plein plutôt qu'en couleur : les couleurs ci-dessous ne changent rien tant qu'elle est active.", "The E-ink palette shows this type hollow or filled rather than in color: the colors below have no effect while it is active.", "La paleta E-ink muestra este tipo hueco o relleno en lugar de en color: los colores de abajo no cambian nada mientras esté activa.")}
          </p>
        )}
        {panel}
        {touched && (
          <div className="lq-chart-settings__row lq-chart-settings__row--action">
            <button type="button" className="lq-chart-settings__link" onClick={reset}>
              {uiText("Revenir aux couleurs du thème", "Back to the theme colors", "Volver a los colores del tema")}
            </button>
          </div>
        )}
      </Section>
      {!p.single && isExplainedChartType(current) && (
        <ChartTypeExplainer
          mode={current}
          settings={{
            renkoAtrPeriod: chartStyle.renkoAtrPeriod,
            renkoBoxMode: chartStyle.renkoBoxMode,
            renkoBoxSize: chartStyle.renkoBoxSize,
            renkoSource: chartStyle.renkoSource,
            lineBreakLines: chartStyle.lineBreakLines,
            tpoBlockMinutes: chartStyle.tpoBlockMinutes,
            tpoPeriod: chartStyle.tpoPeriod,
            tpoValueAreaPercent: chartStyle.tpoValueAreaPercent,
            tpoInitialBalance: chartStyle.tpoInitialBalance,
            tpoSinglePrints: chartStyle.tpoSinglePrints,
          }}
          colors={explainerColors}
        />
      )}
    </div>
    </IllustrationColorsProvider>
  );
}

function TemplateMenu(p: ChartSettingsDialogProps & { themeUp: string; themeDown: string }) {
  const [open, setOpen] = useState(false);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setNaming(false);
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const existing = p.styleTemplates.find((t) => t.name.toLowerCase() === trimmed.toLowerCase());
    const template: ChartStyleTemplate = {
      id: existing?.id ?? `tpl-${Date.now().toString(36)}`,
      name: trimmed,
      upColor: p.upColorOverride,
      downColor: p.downColorOverride,
      style: templateStyle(p.chartStyle),
    };
    p.setStyleTemplates(existing ? p.styleTemplates.map((t) => (t.id === existing.id ? template : t)) : [...p.styleTemplates, template]);
    setName("");
    setNaming(false);
    setOpen(false);
  };
  const apply = (t: ChartStyleTemplate | null) => {
    // Le mode jour / nuit choisi reste : un modèle porte l'apparence, appliquée au mode affiché.
    p.setChartStyle({ ...templateStyle(t?.style ?? {}), colorMode: p.chartStyle.colorMode, fontScales: p.chartStyle.fontScales });
    p.setUpColorOverride(t?.upColor);
    p.setDownColorOverride(t?.downColor);
    setOpen(false);
  };

  return (
    <div className="lq-chart-settings__templates" ref={ref}>
      <Button variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" icon={<ChevronDownIcon size={13} />} iconPosition="trailing">
        {uiText("Modèle", "Template", "Plantilla")}
      </Button>
      {open && (
        <div className="lq-chart-settings__menu" role="menu">
          {naming ? (
            <form
              className="lq-chart-settings__menu-form"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={uiText("Nom du modèle", "Template name", "Nombre de la plantilla")} aria-label={uiText("Nom du modèle", "Template name", "Nombre de la plantilla")} maxLength={40} />
              <Button type="submit" tone="primary" disabled={!name.trim()}>
                OK
              </Button>
            </form>
          ) : (
            <button type="button" role="menuitem" className="lq-chart-settings__menu-item" onClick={() => setNaming(true)}>
              {uiText("Enregistrer sous…", "Save as…", "Guardar como…")}
            </button>
          )}
          {p.styleTemplates.length > 0 && <div className="lq-chart-settings__menu-sep" />}
          {p.styleTemplates.map((t) => (
            <div key={t.id} className="lq-chart-settings__menu-template">
              <button type="button" role="menuitem" className="lq-chart-settings__menu-item" onClick={() => apply(t)}>
                <span className="lq-chart-settings__menu-swatches" aria-hidden="true">
                  <span style={{ background: t.style.backgroundColor ?? "transparent" }} />
                  <span style={{ background: t.upColor ?? p.themeUp }} />
                  <span style={{ background: t.downColor ?? p.themeDown }} />
                </span>
                {t.name}
              </button>
              <button
                type="button"
                className="lq-chart-settings__menu-delete"
                onClick={() => p.setStyleTemplates(p.styleTemplates.filter((x) => x.id !== t.id))}
                aria-label={uiText(`Supprimer le modèle ${t.name}`, `Delete the ${t.name} template`, `Eliminar la plantilla ${t.name}`)}
                title={uiText("Supprimer", "Delete", "Eliminar")}
              >
                ×
              </button>
            </div>
          ))}
          <div className="lq-chart-settings__menu-sep" />
          <button type="button" role="menuitem" className="lq-chart-settings__menu-item" onClick={() => apply(null)}>
            {uiText("Apparence par défaut", "Default appearance", "Apariencia predeterminada")}
          </button>
        </div>
      )}
    </div>
  );
}
