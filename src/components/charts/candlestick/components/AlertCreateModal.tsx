import { ALERT_SOUND_OPTIONS } from "../alertSounds";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Modal } from "../../../primitives/Modal";
import { Popover } from "../../../forms/Popover";
import { Select } from "../../../forms/Select";
import { Input } from "../../../forms/Input";
import { Checkbox } from "../../../forms/Checkbox";
import { DatePicker } from "../../../forms/DatePicker";
import {
  ChevronDownIcon,
  CrossingIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  GreaterThanIcon,
  LessThanIcon,
  CheckIcon,
  RefreshIcon,
  CandleModeIcon,
  ActivityIcon,
  PlayIcon,
} from "../../../icons";
import type { Indicator } from "../interfaces/Indicator.interface";
import type { ChartAlertCrossing, ChartAlertDraft, ChartAlert } from "../interfaces/ChartAlertDraft.interface";
import type { AlertPhoneNotificationOption } from "../interfaces/CandlestickChartProps.interface";
import { FIBONACCI_LEVELS, FIBONACCI_EXTENSION_LEVELS } from "../drawingCatalog";
import { uiText } from "../uiText";
import { volumeLabel } from "../indicatorLanguage";

// Les sons par défaut sont ceux que `playAlertSound` sait jouer (voir alertSounds.ts).
const DEFAULT_SOUND_OPTIONS = ALERT_SOUND_OPTIONS;

/** Un niveau lisible dans le champ « Valeur » : 5 chiffres significatifs au moins, sans zéros inutiles. */
function formatLevel(v: number): string {
  const abs = Math.abs(v);
  const decimals = abs >= 1000 ? 2 : abs >= 1 ? 4 : 5;
  return String(Number(v.toFixed(decimals)));
}

/** Types de croisement, libellés dans la langue de l'interface. */
const lineCrossingOptions = (): { value: Exclude<ChartAlertCrossing, { kind: "fibLevel" }>["kind"]; label: string; icon: typeof CrossingIcon }[] => [
  { value: "crossing", label: uiText("Croisement", "Crossing", "Cruce"), icon: CrossingIcon },
  { value: "crossingUp", label: uiText("Croisement à la hausse", "Crossing up", "Cruce al alza"), icon: ArrowUpIcon },
  { value: "crossingDown", label: uiText("Croisement à la baisse", "Crossing down", "Cruce a la baja"), icon: ArrowDownIcon },
  { value: "greaterThan", label: uiText("Supérieur à", "Greater than", "Mayor que"), icon: GreaterThanIcon },
  { value: "lessThan", label: uiText("Inférieur à", "Less than", "Menor que"), icon: LessThanIcon },
];

/** Déclenchements, libellés dans la langue de l'interface. */
const triggerOptions = (): { value: ChartAlertDraft["trigger"]; label: string; description: string; icon: typeof CheckIcon }[] => [
  {
    value: "onlyOnce",
    label: uiText("Une seule fois", "Only once", "Solo una vez"),
    description: uiText("se déclenche quand la condition est remplie", "triggers when the condition is met", "se activa cuando se cumple la condición"),
    icon: CheckIcon,
  },
  {
    value: "oncePerBar",
    label: uiText("Une fois par bougie", "Once per bar", "Una vez por vela"),
    description: uiText("se déclenche une fois par bougie quand la condition est remplie", "triggers once per bar when the condition is met", "se activa una vez por vela cuando se cumple la condición"),
    icon: RefreshIcon,
  },
  {
    value: "oncePerBarClose",
    label: uiText("Une fois à la clôture de la bougie", "Once per bar close", "Una vez al cierre de la vela"),
    description: uiText(
      "se déclenche à chaque clôture de bougie où la condition est remplie",
      "triggers at each bar close where the condition is met",
      "se activa en cada cierre de vela en que se cumple la condición",
    ),
    icon: CandleModeIcon,
  },
  {
    value: "oncePerMinute",
    label: uiText("Une fois par minute", "Once per minute", "Una vez por minuto"),
    description: uiText(
      "se déclenche une fois par minute tant que la condition reste remplie",
      "triggers once per minute while the condition stays met",
      "se activa una vez por minuto mientras se siga cumpliendo la condición",
    ),
    icon: ActivityIcon,
  },
];

function crossingLabel(crossing: ChartAlertCrossing): string {
  if (crossing.kind === "fibLevel") return `${uiText("niveau", "level", "nivel")} ${crossing.level}`;
  return lineCrossingOptions().find((o) => o.value === crossing.kind)?.label ?? "";
}

interface IconDropdownOption<T extends string> {
  value: T;
  label: ReactNode;
  icon?: typeof CrossingIcon;
}

/** A `Select`-styled trigger button opening a `.lq-chart__tool-menu` list of icon+label rows —
 *  `Select` itself has no per-option icon slot (see its own doc), so the condition/crossing/
 *  trigger dropdowns below share this instead, local to this file since nothing else needs it. */
function IconDropdown<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | null;
  options: IconDropdownOption<T>[];
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const selected = options.find((o) => o.value === value);
  const SelectedIcon = selected?.icon;

  return (
    <div className="lq-field">
      <span className="lq-field__label">{label}</span>
      <button
        ref={anchorRef}
        type="button"
        className="lq-field__control lq-select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="lq-select__value lq-alert-modal__trigger-value">
          {SelectedIcon && <SelectedIcon size={14} />}
          {selected ? selected.label : "Sélectionner…"}
        </span>
        <ChevronDownIcon size={16} className={open ? "lq-select__chevron lq-select__chevron--open" : "lq-select__chevron"} />
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={anchorRef} placement="bottom" matchAnchorWidth>
        <div className="lq-chart__tool-menu">
          {options.map((opt) => {
            const OptIcon = opt.icon;
            return (
              <button
                key={opt.value}
                type="button"
                className={["lq-chart__tool-menu-option", opt.value === value && "lq-chart__tool-menu-option--selected"].filter(Boolean).join(" ")}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                {OptIcon && <OptIcon size={14} />}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </Popover>
    </div>
  );
}

export interface AlertCreateModalProps {
  open: boolean;
  onClose: () => void;
  symbol: string | undefined;
  timeframe: string | undefined;
  drawingId: string | null;
  /** Whether the current target is a Fibonacci drawing/tool — shows a level picker instead of the
   *  standard crossing options (see AlertCreateModal's own doc). */
  isFibonacciTarget: boolean;
  /** Which level set to offer while `isFibonacciTarget` — the retracement set (0/0.236/…/1) or
   *  the extension set (0/0.382/…/2.618), matching whichever the target tool actually is. */
  fibonacciExtension: boolean;
  /** A human label for the current target ("Ligne de tendance", "Retracement de Fibonacci", …) —
   *  used only to seed the default message text, not shown anywhere in the modal's own chrome. */
  targetLabel: string;
  /** Pre-selects the "Condition" field when opened directly from an indicator's own legend row
   *  (no drawing involved) — same id `conditionIndicatorId` itself ends up carrying, just the
   *  entry point setting it up front instead of leaving it at "Prix". Ignored while
   *  `editingAlert` is set (that alert's own value wins instead). */
  initialConditionIndicatorId?: string;
  /** Alerte sans dessin : le niveau proposé dans le champ « Valeur » (ex. la valeur à l'endroit du clic droit). */
  initialValue?: number;
  /** Indicateurs affichés dans leur propre panneau (RSI, MACD…), proposés eux aussi comme condition. */
  paneIndicators?: Indicator[];
  /** Indicators currently shown as an overlay on the price chart (pane: "price") — see
   *  indicatorCatalogEntry's own doc — alongside a synthetic "Prix" entry, always first. */
  overlayIndicators: Indicator[];
  indicatorLabel: (indicator: Indicator) => string;
  /** This library ships no audio assets — purely a label picker, no playback. Default a small
   *  built-in list. */
  soundOptions?: { value: string; label: string; group?: string }[];
  /** Plays the currently selected sound — shows a play button next to "Son" only while provided
   *  (see CandlestickChartProps.onPlaySound's own doc for why: no callback, nothing to play). */
  onPlaySound?: (value: string) => void;
  onCreate: ((alert: ChartAlertDraft) => void) | undefined;
  /** Editing an existing alert instead of creating a new one — pre-fills every field from it, and
   *  switches the footer to "Enregistrer"/"Supprimer" instead of "Créer" (see `onSave`/
   *  `onDeleteAlert`). `null`/omitted for the normal create flow. */
  editingAlert?: ChartAlert | null;
  onSave?: (id: string, alert: ChartAlertDraft) => void;
  onDeleteAlert?: (id: string) => void;
  /** Case « Notifier sur mon téléphone » (voir `CandlestickChartProps.alertPhoneNotification`) ; absente sans elle. */
  phoneNotification?: AlertPhoneNotificationOption;
}

const phoneUnavailableMessage = (): string =>
  uiText(
    "Renseignez d'abord votre numéro de téléphone dans les réglages de votre compte pour recevoir vos alertes sur votre téléphone.",
    "First enter your phone number in your account settings to receive your alerts on your phone.",
    "Primero indique su número de teléfono en los ajustes de su cuenta para recibir sus alertas en su teléfono.",
  );

/** "Create alert" modal opened from the floating drawing toolbar's own bell button, an
 *  indicator's own legend row, or `AlertListModal`'s own "Nouvelle alerte"/edit-pencil — modeled
 *  on TradingView's own alert dialog. Purely a form: "Créer"/"Enregistrer" hands the assembled
 *  `ChartAlertDraft` to `onCreate`/`onSave` and closes; this library never stores, evaluates, or
 *  fires alerts itself (same "caller owns the data" shape as `drawings`/`indicators`/the `alerts`
 *  tab). */
export function AlertCreateModal({
  open,
  onClose,
  symbol,
  timeframe,
  drawingId,
  isFibonacciTarget,
  fibonacciExtension,
  targetLabel,
  initialConditionIndicatorId,
  initialValue,
  paneIndicators,
  overlayIndicators,
  indicatorLabel,
  soundOptions = DEFAULT_SOUND_OPTIONS,
  onPlaySound,
  onCreate,
  editingAlert,
  onSave,
  onDeleteAlert,
  phoneNotification,
}: AlertCreateModalProps) {
  const fibLevels = fibonacciExtension ? FIBONACCI_EXTENSION_LEVELS : FIBONACCI_LEVELS;
  const defaultCrossing: ChartAlertCrossing = isFibonacciTarget ? { kind: "fibLevel", level: fibLevels[0] } : { kind: "crossing" };

  const [conditionIndicatorId, setConditionIndicatorId] = useState(initialConditionIndicatorId ?? "price");
  const [crossing, setCrossing] = useState<ChartAlertCrossing>(defaultCrossing);
  const [trigger, setTrigger] = useState<ChartAlertDraft["trigger"]>("onlyOnce");
  const [sound, setSound] = useState(soundOptions[0]?.value ?? "none");
  const [message, setMessage] = useState("");
  // Alerte sans dessin : le niveau comparé, saisi comme texte (virgule ou point décimal acceptés).
  const [valueText, setValueText] = useState("");
  const parsedValue = Number(valueText.replace(",", ".").replace(/\s+/g, ""));
  const hasValue = valueText.trim() !== "" && Number.isFinite(parsedValue);
  const [hasExpiration, setHasExpiration] = useState(false);
  const [expiresAt, setExpiresAt] = useState<Date | null>(null);
  const [notifyPhone, setNotifyPhone] = useState(false);
  // Clic sur la case grisée (téléphone pas configuré) : l'explication s'affiche sous la case.
  const [phoneHint, setPhoneHint] = useState(false);
  const phoneAvailable = phoneNotification?.available === true;
  // Stops the message field's own auto-templating (see the effect below) once the user has typed
  // something themselves — same "user input permanently wins" reasoning the floating toolbar's
  // own theme-color sync already uses.
  const messageCustomizedRef = useRef(false);

  // Fresh form every time the modal opens — same "stale state from a previous visit" concern
  // LinkGroupsModal/SymbolTargetModal's own reset-on-open effects already guard against. Editing
  // an existing alert pre-fills every field from it instead of the usual defaults.
  useEffect(() => {
    if (!open) return;
    if (editingAlert) {
      setConditionIndicatorId(editingAlert.conditionIndicatorId);
      setCrossing(editingAlert.crossing);
      setTrigger(editingAlert.trigger);
      setSound(editingAlert.sound);
      setMessage(editingAlert.message);
      setHasExpiration(editingAlert.expiresAt !== null);
      setExpiresAt(editingAlert.expiresAt);
      setValueText(editingAlert.value !== undefined ? formatLevel(editingAlert.value) : "");
      setNotifyPhone(editingAlert.notifyPhone === true);
      messageCustomizedRef.current = true;
    } else {
      setConditionIndicatorId(initialConditionIndicatorId ?? "price");
      setCrossing(defaultCrossing);
      setTrigger("onlyOnce");
      setSound(soundOptions[0]?.value ?? "none");
      setHasExpiration(false);
      setExpiresAt(null);
      setValueText(initialValue !== undefined && Number.isFinite(initialValue) ? formatLevel(initialValue) : "");
      setNotifyPhone(false);
      messageCustomizedRef.current = false;
    }
    setPhoneHint(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingAlert]);

  useEffect(() => {
    if (messageCustomizedRef.current) return;
    const level = drawingId === null && hasValue ? ` à ${valueText.trim()}` : "";
    setMessage([symbol, timeframe, `${crossingLabel(crossing)} ${uiText("sur", "on", "en")} ${targetLabel}${level}`].filter(Boolean).join(", "));
  }, [symbol, timeframe, crossing, targetLabel, drawingId, hasValue, valueText]);

  if (!open) return null;

  const conditionOptions = [
    { value: "price", label: uiText("Prix", "Price", "Precio") },
    // Volume : une alerte posée depuis le clic droit sur le panneau Volume (« Ajouter une alerte sur (Volume) »).
    ...(initialConditionIndicatorId === "volume" || editingAlert?.conditionIndicatorId === "volume" ? [{ value: "volume", label: volumeLabel() }] : []),
    ...overlayIndicators.map((ind) => ({ value: ind.id, label: indicatorLabel(ind) })),
    ...(paneIndicators ?? []).map((ind) => ({ value: ind.id, label: indicatorLabel(ind) })),
  ];

  function buildDraft(): ChartAlertDraft {
    return {
      drawingId,
      conditionIndicatorId,
      crossing,
      ...(drawingId === null && hasValue ? { value: parsedValue } : {}),
      trigger,
      sound,
      message,
      expiresAt: hasExpiration ? expiresAt : null,
      ...(phoneNotification ? { notifyPhone: phoneAvailable && notifyPhone } : {}),
    };
  }

  function handleCreate() {
    if (editingAlert) {
      onSave?.(editingAlert.id, buildDraft());
    } else {
      onCreate?.(buildDraft());
    }
    onClose();
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={
        <span className="lq-alert-modal__title">
          {editingAlert ? uiText("Modifier l'alerte sur", "Edit alert on", "Editar la alerta en") : uiText("Créer une alerte sur", "Create alert on", "Crear una alerta en")} {symbol ?? "—"} {timeframe ?? ""}
        </span>
      }
      footer={
        <div className="lq-chart__edit-drawing-footer">
          {editingAlert && onDeleteAlert && (
            <button
              type="button"
              className="lq-chart__reset-button"
              onClick={() => {
                onDeleteAlert(editingAlert.id);
                onClose();
              }}
            >
              {uiText("Supprimer", "Delete", "Eliminar")}
            </button>
          )}
          <button type="button" className="lq-chart__reset-button" onClick={onClose}>
            {uiText("Annuler", "Cancel", "Cancelar")}
          </button>
          <button type="button" className="lq-chart__confirm-button" onClick={handleCreate}>
            {editingAlert ? uiText("Enregistrer", "Save", "Guardar") : uiText("Créer", "Create", "Crear")}
          </button>
        </div>
      }
    >
      <div className="lq-alert-modal__body">
        <Select label={uiText("Condition", "Condition", "Condición")} options={conditionOptions} value={conditionIndicatorId} onChange={setConditionIndicatorId} />

        {isFibonacciTarget ? (
          <IconDropdown
            label={uiText("Niveau", "Level", "Nivel")}
            value={crossing.kind === "fibLevel" ? String(crossing.level) : null}
            options={fibLevels.map((level) => ({ value: String(level), label: String(level) }))}
            onChange={(v) => setCrossing({ kind: "fibLevel", level: Number(v) })}
          />
        ) : (
          <IconDropdown
            label={uiText("Type de croisement", "Crossing type", "Tipo de cruce")}
            value={crossing.kind === "fibLevel" ? null : crossing.kind}
            options={lineCrossingOptions()}
            onChange={(kind) => setCrossing({ kind })}
          />
        )}

        {/* Sans dessin, pas de ligne pour donner le niveau : il se saisit ici. */}
        {drawingId === null && !isFibonacciTarget && (
          <Input label={uiText("Valeur", "Value", "Valor")} inputMode="decimal" value={valueText} onChange={(e) => setValueText(e.target.value)} placeholder={uiText("Niveau à surveiller", "Level to watch", "Nivel a vigilar")} />
        )}

        <IconDropdown
          label={uiText("Déclenchement", "Trigger", "Activación")}
          value={trigger}
          options={triggerOptions().map((opt) => ({
            value: opt.value,
            label: (
              <>
                {opt.label} <span className="lq-alert-modal__option-desc">({opt.description})</span>
              </>
            ),
            icon: opt.icon,
          }))}
          onChange={setTrigger}
        />

        <div className="lq-alert-modal__sound-row">
          <Select className="lq-alert-modal__sound-select" label={uiText("Son", "Sound", "Sonido")} options={soundOptions} value={sound} onChange={(v) => {
            setSound(v);
            // On entend le son au moment de le choisir ; le bouton ▶ le rejoue.
            onPlaySound?.(v);
          }}
          // Une seconde sur un son de la liste : il se joue, pour l'entendre avant de le choisir.
          onOptionPreview={onPlaySound}
          />
          {onPlaySound && (
            <button
              type="button"
              className="lq-alert-modal__play-button"
              onClick={() => onPlaySound(sound)}
              disabled={sound === "none"}
              aria-label={uiText("Écouter le son", "Play sound", "Escuchar el sonido")}
              title={uiText("Écouter le son", "Play sound", "Escuchar el sonido")}
            >
              <PlayIcon size={14} />
            </button>
          )}
        </div>

        <Input
          label={uiText("Message", "Message", "Mensaje")}
          value={message}
          onChange={(e) => {
            messageCustomizedRef.current = true;
            setMessage(e.target.value);
          }}
        />

        {phoneNotification && (
          <div className="lq-alert-modal__phone">
            {/* Grisée tant que le téléphone n'est pas configuré : un clic dit pourquoi au lieu de ne rien faire. */}
            <div
              className="lq-alert-modal__phone-option"
              onClick={() => {
                if (!phoneAvailable) setPhoneHint(true);
              }}
            >
              <Checkbox
                checked={phoneAvailable && notifyPhone}
                onChange={setNotifyPhone}
                disabled={!phoneAvailable}
                label={phoneNotification.label ?? uiText("Notifier sur mon téléphone", "Notify on my phone", "Notificar en mi teléfono")}
              />
            </div>
            {!phoneAvailable && phoneHint && (
              <div className="lq-alert-modal__phone-hint" role="status">
                <span>{phoneNotification.unavailableMessage ?? phoneUnavailableMessage()}</span>
                {phoneNotification.onConfigure && (
                  <button
                    type="button"
                    className="lq-chart__reset-button lq-alert-modal__phone-configure"
                    onClick={() => {
                      onClose();
                      phoneNotification.onConfigure?.();
                    }}
                  >
                    {phoneNotification.configureLabel ?? uiText("Ouvrir les réglages", "Open settings", "Abrir los ajustes")}
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <Checkbox checked={hasExpiration} onChange={setHasExpiration} label={uiText("Date d'expiration", "Expiration date", "Fecha de vencimiento")} />
        {hasExpiration && <DatePicker value={expiresAt} onChange={setExpiresAt} placeholder={uiText("Aucune expiration", "No expiration", "Sin vencimiento")} minDate={new Date()} />}
      </div>
    </Modal>
  );
}
