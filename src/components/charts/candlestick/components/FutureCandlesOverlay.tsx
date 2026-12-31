import { useEffect, useState } from "react";
import { CloseIcon, FutureCandlesIcon, RefreshIcon, SettingsIcon, TrashIcon, UndoIcon } from "../../../icons";
import { Modal } from "../../../primitives/Modal";
import { InputNumber } from "../../../forms/InputNumber";
import { Slider } from "../../../forms/Slider";
import { DEFAULT_FUTURE_CANDLES_SETTINGS, FUTURE_CANDLES_LIMITS, type FutureCandlesSettings } from "../futureCandles";
import type { FutureCandlesPreviewInfo } from "../hooks/useFutureCandles";
import { uiLocale, uiText } from "../uiText";
import "./FutureCandlesOverlay.css";
import { formatNumber } from "../../../../theme/numberFormat";

const pct = (v: number, digits = 2): string =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${formatNumber(Math.abs(v), uiLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits })} %`;

/** « 12 bougies », « 1 bougie ». */
export function futureCandlesCountLabel(n: number): string {
  return n === 1 ? uiText("1 bougie", "1 candle", "1 vela") : `${formatNumber(n, uiLocale())} ${uiText("bougies", "candles", "velas")}`;
}

export interface FutureCandlesOverlayProps {
  /** L'outil est armé : sa barre et l'étiquette de l'aperçu s'affichent. */
  active: boolean;
  /** Cadre de la zone de tracé dans le conteneur du graphique. */
  left: number;
  top: number;
  width: number;
  priceHeight: number;
  preview: FutureCandlesPreviewInfo | null;
  /** Bougies futures enregistrées pour ce symbole. */
  count: number;
  /** L'outil ne peut rien faire (replay) : la barre le dit. */
  disabled?: boolean;
  formatPrice: (v: number) => string;
  onOpenSettings: () => void;
  onReroll: () => void;
  onRemoveLast: () => void;
  onClear: () => void;
  onClose: () => void;
  /** Aléa actif : « Nouveau tirage » n'est proposé qu'avec lui (ou des mèches / un volume variables). */
  randomized: boolean;
}

/**
 * La barre de l'outil « Bougies futures » (en haut du tracé, tant que l'outil est armé) et l'étiquette de l'aperçu, à
 * côté du pointeur : combien de bougies, la variation totale et par bougie, et l'avertissement quand les bornes par
 * bougie empêchent d'atteindre le prix visé. En HTML au-dessus du canevas, comme la zone de « Interroger l'IA » : ce
 * sont des contrôles. Le cadre laisse passer le pointeur partout ailleurs.
 */
export function FutureCandlesOverlay({
  active,
  left,
  top,
  width,
  priceHeight,
  preview,
  count,
  disabled = false,
  formatPrice,
  onOpenSettings,
  onReroll,
  onRemoveLast,
  onClear,
  onClose,
  randomized,
}: FutureCandlesOverlayProps) {
  if (!active) return null;
  const hint = disabled
    ? uiText("Indisponible pendant le replay", "Unavailable during replay", "No disponible durante el replay")
    : count > 0
      ? `${futureCandlesCountLabel(count)} ${uiText("ajoutée" + (count > 1 ? "s" : ""), "added", "añadida" + (count > 1 ? "s" : ""))}`
      : uiText("Pointez à droite de la dernière bougie, cliquez pour ajouter", "Point to the right of the last candle, click to add", "Apunte a la derecha de la última vela y haga clic para añadir");
  // Étiquette de l'aperçu : à droite du pointeur, à gauche près du bord droit ; sous le pointeur près du haut.
  const tag = preview
    ? {
        x: preview.x + 14 + 220 > width ? preview.x - 14 : preview.x + 14,
        alignRight: preview.x + 14 + 220 > width,
        y: Math.min(Math.max(preview.y, 52), Math.max(52, priceHeight - 8)),
      }
    : null;
  return (
    <div className="lq-chart__future-candles" style={{ left, top, width }}>
      <div className="lq-chart__floating-toolbar lq-chart__future-candles-bar" role="toolbar" aria-label={uiText("Bougies futures", "Future candles", "Velas futuras")}>
        <span className="lq-chart__future-candles-title">
          <FutureCandlesIcon size={14} />
          <span>{uiText("Bougies futures", "Future candles", "Velas futuras")}</span>
        </span>
        <span className="lq-chart__future-candles-hint">{hint}</span>
        <div className="lq-chart__floating-toolbar-divider" aria-hidden="true" />
        <button type="button" className="lq-chart__icon-button" onClick={onRemoveLast} disabled={count === 0} aria-label={uiText("Retirer le dernier ajout", "Remove the last addition", "Quitar la última adición")} title={uiText("Retirer le dernier ajout (Ctrl+Z)", "Remove the last addition (Ctrl+Z)", "Quitar la última adición (Ctrl+Z)")}>
          <UndoIcon size={14} />
        </button>
        {randomized && (
          <button type="button" className="lq-chart__icon-button" onClick={onReroll} aria-label={uiText("Nouveau tirage", "New draw", "Nuevo sorteo")} title={uiText("Nouveau tirage : un autre hasard pour l'aperçu", "New draw: different randomness for the preview", "Nuevo sorteo: otro azar para la vista previa")}>
            <RefreshIcon size={14} />
          </button>
        )}
        <button type="button" className="lq-chart__icon-button" onClick={onOpenSettings} aria-label={uiText("Paramètres des bougies futures", "Future candles settings", "Ajustes de las velas futuras")} title={uiText("Paramètres : aléa, bornes par bougie, mèches, volume", "Settings: randomness, per-candle bounds, wicks, volume", "Ajustes: azar, límites por vela, mechas, volumen")}>
          <SettingsIcon size={14} />
        </button>
        <button type="button" className="lq-chart__icon-button" onClick={onClear} disabled={count === 0} aria-label={uiText("Effacer les bougies futures", "Clear future candles", "Borrar las velas futuras")} title={uiText("Effacer les bougies futures", "Clear future candles", "Borrar las velas futuras")}>
          <TrashIcon size={14} />
        </button>
        <button type="button" className="lq-chart__icon-button" onClick={onClose} aria-label={uiText("Terminer", "Done", "Terminar")} title={uiText("Terminer (Échap)", "Done (Esc)", "Terminar (Esc)")}>
          <CloseIcon size={14} />
        </button>
      </div>
      {preview && tag && (
        <div className={["lq-chart__future-candles-tag", tag.alignRight && "lq-chart__future-candles-tag--left"].filter(Boolean).join(" ")} style={{ left: tag.x, top: tag.y }} aria-live="polite">
          <strong>+{futureCandlesCountLabel(preview.count)}</strong>
          <span>
            {formatPrice(preview.finalClose)} · {pct(preview.totalPct)}
          </span>
          <span className="lq-chart__future-candles-tag-muted">
            {pct(preview.stepPct)} {uiText("par bougie en moyenne", "per candle on average", "por vela de media")}
          </span>
          {!preview.reached && (
            <span className="lq-chart__future-candles-tag-warning">
              {uiText("Cible hors des bornes par bougie : arrêt au plus loin", "Target beyond the per-candle bounds: stops as far as possible", "Objetivo fuera de los límites por vela: se detiene lo más lejos posible")}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export interface FutureCandlesSettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: FutureCandlesSettings;
  onChange: (patch: Partial<FutureCandlesSettings>) => void;
  onReroll: () => void;
  count: number;
  onClear: () => void;
}

/** Réglages de l'outil « Bougies futures », appliqués tout de suite à l'aperçu (et aux prochains ajouts : les bougies
 *  déjà ajoutées ne changent pas). Chaque champ est borné (voir `FUTURE_CANDLES_LIMITS`). */
export function FutureCandlesSettingsModal({ open, onClose, settings, onChange, onReroll, count, onClear }: FutureCandlesSettingsModalProps) {
  if (!open) return null;
  const L = FUTURE_CANDLES_LIMITS;
  const num = (key: keyof FutureCandlesSettings) => (v: number | "") => {
    if (v === "") return;
    onChange({ [key]: v });
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={uiText("Bougies futures", "Future candles", "Velas futuras")}
      className="lq-chart__future-candles-modal"
      footer={
        <div className="lq-chart__edit-drawing-footer">
          <button type="button" className="lq-chart__reset-button" onClick={() => onChange({ ...DEFAULT_FUTURE_CANDLES_SETTINGS, seed: settings.seed })}>
            {uiText("Valeurs par défaut", "Defaults", "Valores predeterminados")}
          </button>
          <button type="button" className="lq-chart__confirm-button" onClick={onClose}>
            {uiText("Fermer", "Close", "Cerrar")}
          </button>
        </div>
      }
    >
      <div className="lq-chart__future-candles-settings">
        <p className="lq-chart__future-candles-settings-intro">
          {uiText(
            "Le chemin arrive toujours au prix sous le pointeur. L'aléa le rend moins régulier ; les bornes limitent la variation de chaque bougie.",
            "The path always lands on the price under the pointer. Randomness makes it less regular; the bounds limit each candle's change.",
            "El camino siempre llega al precio bajo el puntero. El azar lo hace menos regular; los límites acotan la variación de cada vela.",
          )}
        </p>
        <div className="lq-chart__future-candles-settings-slider">
          <Slider
            label={`${uiText("Aléa :", "Randomness:", "Azar:")} ${settings.randomness} %`}
            min={L.randomness[0]}
            max={L.randomness[1]}
            step={1}
            value={settings.randomness}
            onChange={(v) => onChange({ randomness: v })}
            showValue="auto"
            formatValue={(v: number) => `${v} %`}
          />
          <span className="lq-chart__future-candles-settings-note">
            {settings.randomness === 0
              ? uiText("0 % : la même variation à chaque bougie (pente régulière).", "0 %: the same change on every candle (steady slope).", "0 %: la misma variación en cada vela (pendiente regular).")
              : uiText("Les bougies montent et descendent autour de la pente (à 100 % : jusqu'à 1.5 fois l'amplitude moyenne des dernières bougies réelles), et arrivent quand même au prix visé.", "Candles rise and fall around the slope (at 100 %: up to 1.5 times the average range of the last real candles), and still land on the target price.", "Las velas suben y bajan alrededor de la pendiente (al 100 %: hasta 1.5 veces la amplitud media de las últimas velas reales) y aun así llegan al precio objetivo.")}
          </span>
        </div>
        <div className="lq-chart__edit-drawing-row">
          <InputNumber
            label={uiText("Baisse max. par bougie", "Max. fall per candle", "Bajada máx. por vela")}
            min={L.minChangePct[0]}
            max={L.minChangePct[1]}
            step={0.5}
            suffix="%"
            value={settings.minChangePct}
            onChange={num("minChangePct")}
          />
          <InputNumber
            label={uiText("Hausse max. par bougie", "Max. rise per candle", "Subida máx. por vela")}
            min={L.maxChangePct[0]}
            max={L.maxChangePct[1]}
            step={0.5}
            suffix="%"
            value={settings.maxChangePct}
            onChange={num("maxChangePct")}
          />
        </div>
        <div className="lq-chart__edit-drawing-row">
          <InputNumber
            label={uiText("Taille des mèches", "Wick size", "Tamaño de las mechas")}
            min={L.wickPct[0]}
            max={L.wickPct[1]}
            step={10}
            suffix="%"
            value={settings.wickPct}
            onChange={num("wickPct")}
          />
          <InputNumber
            label={uiText("Variation du volume", "Volume variation", "Variación del volumen")}
            min={L.volumeVariationPct[0]}
            max={L.volumeVariationPct[1]}
            step={5}
            suffix="%"
            value={settings.volumeVariationPct}
            onChange={num("volumeVariationPct")}
          />
        </div>
        <span className="lq-chart__future-candles-settings-note">
          {uiText(
            "Mèches : en % du corps de chaque bougie (au moins un tiers de l'amplitude moyenne des 20 dernières bougies réelles). Volume : écart maximal autour de leur volume moyen.",
            "Wicks: as a % of each candle's body (at least a third of the average range of the last 20 real candles). Volume: maximum spread around their average volume.",
            "Mechas: en % de la amplitud media de las 20 últimas velas reales. Volumen: desviación máxima alrededor de su volumen medio.",
          )}
        </span>
        <div className="lq-chart__future-candles-settings-actions">
          <button type="button" className="lq-chart__icon-button" onClick={onReroll}>
            <RefreshIcon size={14} />
            {uiText("Nouveau tirage", "New draw", "Nuevo sorteo")}
          </button>
          <button type="button" className="lq-chart__icon-button" onClick={onClear} disabled={count === 0}>
            <TrashIcon size={14} />
            {uiText("Effacer les bougies futures", "Clear future candles", "Borrar las velas futuras")}
            {count > 0 ? ` (${formatNumber(count, uiLocale())})` : ""}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export interface FutureCandlesSelectionBarProps {
  /** Position du bas de la barre dans le conteneur du graphique (au-dessus des bougies sélectionnées), centre en x. */
  x: number;
  y: number;
  /** Largeur de la zone de tracé et son bord gauche : la barre y reste. */
  plotLeft: number;
  plotWidth: number;
  count: number;
  totalPct: number;
  close: number;
  formatPrice: (v: number) => string;
  onEdit: () => void;
  onReroll: () => void;
  onDelete: () => void;
  onClose: () => void;
}

/**
 * La barre des bougies futures sélectionnées (clic sur l'une d'elles, outil désarmé), au-dessus d'elles comme celle d'un
 * dessin sélectionné : le segment (nombre de bougies, variation, prix d'arrivée), « Modifier », « Nouveau tirage »,
 * « Supprimer » et fermer.
 */
export function FutureCandlesSelectionBar({ x, y, plotLeft, plotWidth, count, totalPct, close, formatPrice, onEdit, onReroll, onDelete, onClose }: FutureCandlesSelectionBarProps) {
  // Centrée sur les bougies, sans sortir du tracé (la barre fait au plus ~380 px).
  const half = Math.min(190, plotWidth / 2);
  const left = Math.min(Math.max(x, plotLeft + half), plotLeft + plotWidth - half);
  return (
    <div
      className="lq-chart__floating-toolbar lq-chart__future-candles-bar lq-chart__future-candles-selection"
      role="toolbar"
      aria-label={uiText("Bougies futures sélectionnées", "Selected future candles", "Velas futuras seleccionadas")}
      style={{ left, top: y }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <span className="lq-chart__future-candles-title">
        <FutureCandlesIcon size={14} />
        <span>{futureCandlesCountLabel(count)}</span>
      </span>
      <span className="lq-chart__future-candles-hint">
        {formatPrice(close)} · {pct(totalPct)}
      </span>
      <div className="lq-chart__floating-toolbar-divider" aria-hidden="true" />
      <button type="button" className="lq-chart__icon-button" onClick={onEdit} aria-label={uiText("Paramètres de ces bougies", "Settings of these candles", "Ajustes de estas velas")} title={uiText("Paramètres : nombre, arrivée, aléa, bornes, mèches, volume (double-clic)", "Settings: count, target, randomness, bounds, wicks, volume (double-click)", "Ajustes: número, objetivo, azar, límites, mechas, volumen (doble clic)")}>
        <SettingsIcon size={14} />
      </button>
      <button type="button" className="lq-chart__icon-button" onClick={onReroll} aria-label={uiText("Nouveau tirage", "New draw", "Nuevo sorteo")} title={uiText("Nouveau tirage : même arrivée, autre chemin", "New draw: same target, different path", "Nuevo sorteo: mismo objetivo, otro camino")}>
        <RefreshIcon size={14} />
      </button>
      <button type="button" className="lq-chart__icon-button" onClick={onDelete} aria-label={uiText("Supprimer ces bougies", "Delete these candles", "Eliminar estas velas")} title={uiText("Supprimer ces bougies (Suppr)", "Delete these candles (Del)", "Eliminar estas velas (Supr)")}>
        <TrashIcon size={14} />
      </button>
      <button type="button" className="lq-chart__icon-button" onClick={onClose} aria-label={uiText("Désélectionner", "Deselect", "Deseleccionar")} title={uiText("Désélectionner (Échap)", "Deselect (Esc)", "Deseleccionar (Esc)")}>
        <CloseIcon size={14} />
      </button>
    </div>
  );
}

export interface FutureCandlesSegmentModalProps {
  open: boolean;
  onClose: () => void;
  /** Valeurs actuelles du segment. */
  count: number;
  /** Nombre maximal de bougies pour ce segment (plafond par segment et par symbole). */
  maxCount: number;
  open0: number;
  target: number;
  /** Réglages du segment (les siens, sinon ceux de l'outil). */
  settings: FutureCandlesSettings;
  formatPrice: (v: number) => string;
  /** Redessine le segment tout de suite ; rend `reached: false` quand les bornes empêchent d'atteindre le prix. */
  onChange: (change: { count?: number; target?: number; settings?: Partial<FutureCandlesSettings>; newDraw?: boolean }) => { reached: boolean } | null;
  onDelete: () => void;
}

/**
 * Paramètres d'un segment de bougies futures (clic sur ses bougies, puis la roue dentée, ou double-clic) : son nombre
 * de bougies, son prix d'arrivée et ses réglages (aléa, bornes par bougie, mèches, volume, tirage). Chaque changement
 * le redessine aussitôt ; les bougies d'après repartent de sa nouvelle arrivée.
 */
export function FutureCandlesSegmentModal({ open, onClose, count, maxCount, open0, target, settings, formatPrice, onChange, onDelete }: FutureCandlesSegmentModalProps) {
  const [countDraft, setCountDraft] = useState<number | "">(count);
  const [targetDraft, setTargetDraft] = useState<number | "">(target);
  const [warning, setWarning] = useState(false);
  useEffect(() => {
    if (!open) return;
    setCountDraft(count);
    setTargetDraft(Number(target.toFixed(target >= 100 ? 2 : target >= 1 ? 4 : 6)));
    setWarning(false);
    // À l'ouverture seulement : les valeurs suivent ensuite la saisie.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const apply = (change: Parameters<FutureCandlesSegmentModalProps["onChange"]>[0]) => {
    const result = onChange(change);
    setWarning(!!result && !result.reached);
  };
  // Nombre et prix : appliqués quand la saisie se pose (un chiffre tapé à moitié ne redessine pas tout).
  useEffect(() => {
    if (!open) return;
    const n = countDraft === "" ? null : Math.min(maxCount, Math.max(1, Math.round(countDraft)));
    const t = targetDraft === "" || !(targetDraft > 0) ? null : targetDraft;
    if (n === null || t === null) return;
    if (n === count && Math.abs(t / target - 1) < 1e-9) return;
    const id = setTimeout(() => apply({ count: n, target: t }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countDraft, targetDraft]);
  if (!open) return null;
  const L = FUTURE_CANDLES_LIMITS;
  const num = (key: keyof FutureCandlesSettings) => (v: number | "") => {
    if (v === "") return;
    apply({ settings: { [key]: v } });
  };
  const change = targetDraft !== "" && targetDraft > 0 ? (targetDraft / open0 - 1) * 100 : null;
  return (
    <Modal
      open
      onClose={onClose}
      title={uiText("Paramètres des bougies futures", "Future candles settings", "Ajustes de las velas futuras")}
      className="lq-chart__future-candles-modal"
      footer={
        <div className="lq-chart__edit-drawing-footer">
          <button type="button" className="lq-chart__reset-button" onClick={onDelete}>
            {uiText("Supprimer ces bougies", "Delete these candles", "Eliminar estas velas")}
          </button>
          <button type="button" className="lq-chart__confirm-button" onClick={onClose}>
            {uiText("Fermer", "Close", "Cerrar")}
          </button>
        </div>
      }
    >
      <div className="lq-chart__future-candles-settings">
        <p className="lq-chart__future-candles-settings-intro">
          {uiText(
            `Départ : ${formatPrice(open0)}. Chaque changement redessine ces bougies ; celles qui suivent repartent de leur arrivée.`,
            `Start: ${formatPrice(open0)}. Each change redraws these candles; the following ones start again from their end.`,
            `Inicio: ${formatPrice(open0)}. Cada cambio vuelve a dibujar estas velas; las siguientes parten de su final.`,
          )}
        </p>
        <div className="lq-chart__edit-drawing-row">
          <InputNumber label={uiText("Nombre de bougies", "Number of candles", "Número de velas")} min={1} max={maxCount} step={1} value={countDraft} onChange={setCountDraft} />
          <InputNumber label={uiText("Prix d'arrivée", "Target price", "Precio objetivo")} min={0} step={Math.max(1e-6, Number((open0 / 1000).toPrecision(1)))} value={targetDraft} onChange={setTargetDraft} />
        </div>
        {change !== null && (
          <span className="lq-chart__future-candles-settings-note">
            {uiText("Variation totale :", "Total change:", "Variación total:")} {pct(change)}
          </span>
        )}
        <div className="lq-chart__future-candles-settings-slider">
          <Slider
            label={`${uiText("Aléa :", "Randomness:", "Azar:")} ${settings.randomness} %`}
            min={L.randomness[0]}
            max={L.randomness[1]}
            step={1}
            value={settings.randomness}
            onChange={(v) => apply({ settings: { randomness: v } })}
            showValue="auto"
            formatValue={(v: number) => `${v} %`}
          />
        </div>
        <div className="lq-chart__edit-drawing-row">
          <InputNumber label={uiText("Baisse max. par bougie", "Max. fall per candle", "Bajada máx. por vela")} min={L.minChangePct[0]} max={L.minChangePct[1]} step={0.5} suffix="%" value={settings.minChangePct} onChange={num("minChangePct")} />
          <InputNumber label={uiText("Hausse max. par bougie", "Max. rise per candle", "Subida máx. por vela")} min={L.maxChangePct[0]} max={L.maxChangePct[1]} step={0.5} suffix="%" value={settings.maxChangePct} onChange={num("maxChangePct")} />
        </div>
        <div className="lq-chart__edit-drawing-row">
          <InputNumber label={uiText("Taille des mèches", "Wick size", "Tamaño de las mechas")} min={L.wickPct[0]} max={L.wickPct[1]} step={10} suffix="%" value={settings.wickPct} onChange={num("wickPct")} />
          <InputNumber label={uiText("Variation du volume", "Volume variation", "Variación del volumen")} min={L.volumeVariationPct[0]} max={L.volumeVariationPct[1]} step={5} suffix="%" value={settings.volumeVariationPct} onChange={num("volumeVariationPct")} />
        </div>
        <div className="lq-chart__future-candles-settings-actions">
          <button type="button" className="lq-chart__icon-button" onClick={() => apply({ newDraw: true })}>
            <RefreshIcon size={14} />
            {uiText("Nouveau tirage", "New draw", "Nuevo sorteo")}
          </button>
        </div>
        {warning && (
          <span className="lq-chart__future-candles-tag-warning">
            {uiText(
              "Prix hors des bornes par bougie : les bougies s'arrêtent au plus loin. Augmentez le nombre de bougies ou les bornes.",
              "Price beyond the per-candle bounds: the candles stop as far as possible. Increase the number of candles or the bounds.",
              "Precio fuera de los límites por vela: las velas se detienen lo más lejos posible. Aumente el número de velas o los límites.",
            )}
          </span>
        )}
      </div>
    </Modal>
  );
}
