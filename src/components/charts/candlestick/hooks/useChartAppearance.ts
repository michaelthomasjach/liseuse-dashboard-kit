import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CandleColorRule } from "../interfaces/CandleColorRule.interface";
import type { ChartColorMode, ChartStyleSettings, ChartStyleTemplate, ChartTypeStyle } from "../chartStyle";
import { CHART_TYPE_STYLE_KEYS } from "../chartStyle";
import { autoChartColorMode, chartColorModeOf, migrateLegacyColors, resetModeColors, resolveChartStyle, storeChartStyle, storeModeCandleColor } from "../chartStyle";
import { useHostColorScheme } from "./useHostColorScheme";
import type { ChartSettingsPage } from "../components/ChartSettingsDialog";

/** Page des paramètres système à ouvrir, et la rubrique (son `id`) à faire défiler jusqu'à l'écran. */
export interface ChartSettingsTarget {
  page: ChartSettingsPage;
  section?: string;
}
import type { PriceScaleMode } from "../interfaces/PriceScaleMode.interface";

/** Réglages d'apparence du graphique (fenêtres « Paramètres du graphique » et « Paramètres du
 *  panneau Volume ») qu'une application peut enregistrer : couleurs des bougies et du volume,
 *  onde du dernier cours, zones rayées. Une couleur absente : celle du thème. */
export interface ChartAppearanceSettings {
  upColor?: string;
  downColor?: string;
  volumeUpColor?: string;
  volumeDownColor?: string;
  closePulse?: boolean;
  pastZone?: boolean;
  futureZone?: boolean;
  /** Style conditionnel des bougies (onglet Bougies), dans leur ordre de priorité — voir `CandleColorRule`. */
  candleColorRules?: CandleColorRule[];
  /** Échelle de l'axe des prix : linéaire (défaut), logarithmique ou en % — voir `PriceScaleMode`. */
  priceScale?: PriceScaleMode;
  /** Ajustement automatique de l'axe des prix aux bougies visibles (défaut : la prop `YAutoScaling`). */
  autoFit?: boolean;
  /** Réglages avancés (mèches et bordures, ligne d'état, échelles, toile) — voir `ChartStyleSettings`. Absent : le
   *  rendu par défaut. */
  style?: ChartStyleSettings;
  /** Modèles d'apparence enregistrés depuis le menu « Modèle » des paramètres. */
  styleTemplates?: ChartStyleTemplate[];
}

export interface UseChartAppearanceControlledSettings {
  open: boolean;
  onChange: (open: boolean) => void;
}

export interface UseChartAppearanceArgs {
  YAutoScaling: boolean;
  livePrice: boolean;
  /** Hands ownership of the settings modal's open/closed flag to a caller outside this hook, same
   *  idiom as `useFullscreen`'s own `controlled` argument. `ChartWorkspace` passes it so the
   *  workspace holds a single "which panel's settings are open" index — which both keeps two
   *  panels from opening the modal at once, and lets the mobile layout's own toolbar open the
   *  focused panel's settings from outside the chart entirely. Left undefined, the hook owns the
   *  flag itself, exactly as before. */
  controlledSettings?: UseChartAppearanceControlledSettings;
  /** Réglages de départ (lus au montage seulement, comme `defaultIndicators`). */
  defaultAppearance?: ChartAppearanceSettings;
  /** Appelé à chaque changement d'un de ces réglages, avec l'ensemble à jour. */
  onAppearanceChange?: (settings: ChartAppearanceSettings) => void;
  /** Règles de couleur des bougies tenues par l'application (prop `candleColorRules`) : elles remplacent celles de
   *  `defaultAppearance` et chaque modification passe par `onCandleColorRulesChange`. */
  candleColorRules?: CandleColorRule[];
  onCandleColorRulesChange?: (rules: CandleColorRule[]) => void;
  /** Thème jour / nuit du site (prop `hostColorScheme` du graphique) ; absent : la surface du thème du kit. */
  hostColorScheme?: ChartColorMode;
  /** Interrupteurs du type de graphique tenus par l'application (un jeu par graphique) : voir la prop du même nom. */
  chartTypeStyle?: ChartTypeStyle;
  onChartTypeStyleChange?: (style: ChartTypeStyle) => void;
}

/** Chart-settings-modal state: up/down bar color overrides (candles and, independently, volume),
 *  whether either settings modal is open, and the locally-owned copy of `YAutoScaling` the
 *  settings checkbox toggles — plus the once-a-second tick that only exists to give the live-price
 *  countdown badge (a plain DOM element, not part of the canvas draw effect) a reason to
 *  re-render. None of this reads or writes `drawings`/`indicators`/zoom state, so it's cheap to
 *  keep fully separate from every other concern in this file. */
export function useChartAppearance({ YAutoScaling, livePrice, controlledSettings, defaultAppearance, onAppearanceChange, candleColorRules: candleColorRulesProp, onCandleColorRulesChange, hostColorScheme, chartTypeStyle, onChartTypeStyleChange }: UseChartAppearanceArgs) {
  const [internalSettingsOpen, setInternalSettingsOpen] = useState(false);
  const settingsOpen = controlledSettings?.open ?? internalSettingsOpen;
  const setSettingsOpen: (open: boolean) => void = controlledSettings?.onChange ?? setInternalSettingsOpen;
  // Page (et rubrique) où ouvrir les paramètres système : clic droit sur un axe → « Paramètres des échelles… ». Remise à
  // zéro à la fermeture, pour que la prochaine ouverture ordinaire reparte de la première page.
  const [settingsPage, setSettingsPage] = useState<ChartSettingsTarget | null>(null);
  useEffect(() => {
    if (!settingsOpen) setSettingsPage(null);
  }, [settingsOpen]);
  const openSettingsAt = (page: ChartSettingsTarget["page"], section?: string) => {
    setSettingsPage(section ? { page, section } : { page });
    setSettingsOpen(true);
  };
  // Per-chart color overrides for up/down bars — `undefined` (the default) means "use the
  // theme's own --lq-color-up/--lq-color-down", same as before this modal existed.
  // Couleurs du corps des bougies : enregistrées par mode jour / nuit dans `style.modeColors` (plus bas). Celles
  // d'avant les modes (`upColor`, `downColor`) y sont recopiées au montage, dans les deux modes.
  // Same idea, scoped to the volume pane's own bars instead of the candles — `undefined` means
  // "mirror whichever of colorUp/colorDown above is currently in effect" (theme or its own
  // override), same as volume bars have always done, just now overridable independently.
  const [volumeUpColorOverride, setVolumeUpColorOverride] = useState<string | undefined>(defaultAppearance?.volumeUpColor);
  const [volumeDownColorOverride, setVolumeDownColorOverride] = useState<string | undefined>(defaultAppearance?.volumeDownColor);
  const [volumeSettingsOpen, setVolumeSettingsOpen] = useState(false);
  // Seeded from the `YAutoScaling` prop, then owned locally once the settings-modal checkbox can
  // change it — same uncontrolled pattern as `drawings`/`indicators`, not a live mirror of the
  // prop after mount.
  // Le réglage enregistré par l'application (`defaultAppearance.autoFit`) l'emporte sur la prop.
  const [yAutoScalingState, setYAutoScalingState] = useState(defaultAppearance?.autoFit ?? YAutoScaling);
  const [priceScaleMode, setPriceScaleMode] = useState<PriceScaleMode>(defaultAppearance?.priceScale ?? "linear");
  // Whether the hatched "future"/"past" zones (past the last candle to the plot's own right edge,
  // and before the first candle to its left edge) are drawn — chart-settings toggles, not props,
  // same reasoning as yAutoScalingState above: purely a viewer preference, with no data of its own
  // for a caller to control. Both default **off** — exigence : « par défaut je ne veux pas les
  // zones rayées avant et après d'activées ». They were briefly defaulted on, at the same user's
  // earlier request; the toggles themselves are unchanged, only where they start.
  // The ripple on the close line's last point. Same kind of state as the two zones below — a
  // viewer preference with no data of its own — except that the setting is only ever *shown* in the
  // "Ligne de clôture" mode, the only one with a close line to put it on. Kept, not reset, when the
  // mode changes: coming back to the line should find it as it was left.
  const [closePulseVisible, setClosePulseVisible] = useState(defaultAppearance?.closePulse ?? true);
  const [futureZoneVisible, setFutureZoneVisible] = useState(defaultAppearance?.futureZone ?? false);
  const [pastZoneVisible, setPastZoneVisible] = useState(defaultAppearance?.pastZone ?? false);
  // Style conditionnel des bougies : tenues ici (lues au montage dans `defaultAppearance`), sauf quand
  // l'application les tient elle-même par la prop `candleColorRules`.
  const [internalCandleColorRules, setInternalCandleColorRules] = useState<CandleColorRule[]>(defaultAppearance?.candleColorRules ?? []);
  const candleColorRules = candleColorRulesProp ?? internalCandleColorRules;
  // Réglages avancés et modèles d'apparence (fenêtre des paramètres), lus au montage comme le reste.
  // `rawStyle` est l'objet enregistré (couleurs par mode comprises) ; `chartStyle`, celui du mode affiché.
  const [rawStyle, setRawStyle] = useState<ChartStyleSettings>(() => {
    const style = defaultAppearance?.style ?? {};
    const legacy: { upColor?: string; downColor?: string } = {};
    if (defaultAppearance?.upColor) legacy.upColor = defaultAppearance.upColor;
    if (defaultAppearance?.downColor) legacy.downColor = defaultAppearance.downColor;
    return Object.keys(legacy).length > 0 ? { ...style, modeColors: migrateLegacyColors(style.modeColors, legacy) } : style;
  });
  const [styleTemplates, setStyleTemplates] = useState<ChartStyleTemplate[]>(defaultAppearance?.styleTemplates ?? []);
  const host = useHostColorScheme(hostColorScheme);
  // Mode « Auto » : jour ou nuit selon l'heure, revu chaque minute (seulement quand il est choisi).
  const autoMode = useAutoChartColorMode(rawStyle.colorMode === "auto");
  const colorMode: ChartColorMode = chartColorModeOf(rawStyle.colorMode, host.scheme, autoMode);
  const resolvedStyle = useMemo(() => resolveChartStyle(rawStyle, host.scheme, host.palette, autoMode), [rawStyle, host.scheme, host.palette, autoMode]);
  // Interrupteurs du type de graphique tenus par l'application : ils remplacent ceux de l'apparence commune.
  const typeStyleKey = chartTypeStyle ? CHART_TYPE_STYLE_KEYS.map((k) => (chartTypeStyle[k] ? "1" : "0")).join("") : null;
  const chartStyle = useMemo(() => {
    if (typeStyleKey === null) return resolvedStyle;
    const out: ChartStyleSettings = { ...resolvedStyle };
    CHART_TYPE_STYLE_KEYS.forEach((k, i) => {
      if (typeStyleKey[i] === "1") out[k] = true;
      else delete out[k];
    });
    return out;
  }, [resolvedStyle, typeStyleKey]);
  const onChartTypeStyleChangeRef = useRef(onChartTypeStyleChange);
  onChartTypeStyleChangeRef.current = onChartTypeStyleChange;
  const typeStyleRef = useRef(typeStyleKey);
  typeStyleRef.current = typeStyleKey;
  const setChartStyle = useCallback(
    (next: ChartStyleSettings) => {
      const current = typeStyleRef.current;
      if (current === null) {
        setRawStyle((raw) => storeChartStyle(raw, next, host.scheme, host.palette, autoMode));
        return;
      }
      // Les interrupteurs du type vont à l'application ; le reste, à l'apparence commune (inchangée pour eux).
      const typeStyle: ChartTypeStyle = {};
      for (const k of CHART_TYPE_STYLE_KEYS) if (next[k] === true) typeStyle[k] = true;
      const nextKey = CHART_TYPE_STYLE_KEYS.map((k) => (typeStyle[k] ? "1" : "0")).join("");
      if (nextKey !== current) onChartTypeStyleChangeRef.current?.(typeStyle);
      setRawStyle((raw) => {
        const rest: ChartStyleSettings = { ...next };
        for (const k of CHART_TYPE_STYLE_KEYS) {
          if (raw[k] === undefined) delete rest[k];
          else rest[k] = raw[k];
        }
        return storeChartStyle(raw, rest, host.scheme, host.palette, autoMode);
      });
    },
    [host.scheme, host.palette, autoMode],
  );
  // Couleurs du corps des bougies : celles du mode affiché, enregistrées par mode.
  const upColorOverride = rawStyle.modeColors?.[colorMode]?.upColor;
  const downColorOverride = rawStyle.modeColors?.[colorMode]?.downColor;
  const setUpColorOverride = (color: string | undefined) => setRawStyle((raw) => storeModeCandleColor(raw, colorMode, "upColor", color));
  const setDownColorOverride = (color: string | undefined) => setRawStyle((raw) => storeModeCandleColor(raw, colorMode, "downColor", color));
  /** « Revenir aux couleurs par défaut » : remet à zéro les couleurs du mode affiché, l'autre mode garde les siennes. */
  const resetColorModeColors = () => setRawStyle((raw) => resetModeColors(raw, colorMode));
  const onCandleColorRulesChangeRef = useRef(onCandleColorRulesChange);
  onCandleColorRulesChangeRef.current = onCandleColorRulesChange;
  const controlledRules = candleColorRulesProp !== undefined;
  const setCandleColorRules = useCallback(
    (rules: CandleColorRule[]) => {
      if (!controlledRules) setInternalCandleColorRules(rules);
      onCandleColorRulesChangeRef.current?.(rules);
    },
    [controlledRules],
  );

  // Remonte chaque changement à l'application (pas le premier rendu : rien n'a encore changé).
  const onAppearanceChangeRef = useRef(onAppearanceChange);
  onAppearanceChangeRef.current = onAppearanceChange;
  const appearanceMounted = useRef(false);
  useEffect(() => {
    if (!appearanceMounted.current) {
      appearanceMounted.current = true;
      return;
    }
    onAppearanceChangeRef.current?.({
      volumeUpColor: volumeUpColorOverride,
      volumeDownColor: volumeDownColorOverride,
      closePulse: closePulseVisible,
      pastZone: pastZoneVisible,
      futureZone: futureZoneVisible,
      candleColorRules: internalCandleColorRules,
      priceScale: priceScaleMode,
      autoFit: yAutoScalingState,
      style: rawStyle,
      styleTemplates,
    });
  }, [volumeUpColorOverride, volumeDownColorOverride, closePulseVisible, pastZoneVisible, futureZoneVisible, internalCandleColorRules, priceScaleMode, yAutoScalingState, rawStyle, styleTemplates]);

  // Ticks once a second, only while `livePrice` is on — its only job is giving the countdown
  // badge (a plain DOM element, not part of the canvas draw effect) a reason to re-render each
  // second; the dashed line/price badge themselves only depend on `data` and don't need this.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!livePrice) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [livePrice]);

  return {
    settingsOpen,
    setSettingsOpen,
    settingsPage,
    openSettingsAt,
    upColorOverride,
    setUpColorOverride,
    downColorOverride,
    setDownColorOverride,
    volumeUpColorOverride,
    setVolumeUpColorOverride,
    volumeDownColorOverride,
    setVolumeDownColorOverride,
    volumeSettingsOpen,
    setVolumeSettingsOpen,
    yAutoScalingState,
    setYAutoScalingState,
    priceScaleMode,
    setPriceScaleMode,
    closePulseVisible,
    setClosePulseVisible,
    futureZoneVisible,
    setFutureZoneVisible,
    pastZoneVisible,
    setPastZoneVisible,
    candleColorRules,
    setCandleColorRules,
    chartStyle,
    colorMode,
    hostColorScheme: host.scheme,
    resetColorModeColors,
    setChartStyle,
    styleTemplates,
    setStyleTemplates,
    now,
  };
}

/** Le mode qu'affiche « Auto » (jour de 7 h à 19 h), revu chaque minute tant que `enabled`. */
function useAutoChartColorMode(enabled: boolean): ChartColorMode {
  const [mode, setMode] = useState<ChartColorMode>(() => autoChartColorMode());
  useEffect(() => {
    if (!enabled) return;
    setMode(autoChartColorMode());
    const id = setInterval(() => setMode(autoChartColorMode()), 60_000);
    return () => clearInterval(id);
  }, [enabled]);
  return mode;
}
