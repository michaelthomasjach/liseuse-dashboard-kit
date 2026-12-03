import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { CloseIcon, CheckIcon, ErrorIcon, AlertTriangleIcon, InfoIcon } from "../icons";
import { LqThemeProvider, useLqTheme } from "../../theme";
import { useFocusTrap } from "../../internal/useFocusTrap";
import { createDismissTimers, stackDepth, stackOrder, type DismissTimers } from "./notificationStack";
import "./Notification.css";

export type NotificationVariant = "corner" | "bar" | "modal";
export type NotificationCorner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
export type NotificationBarPosition = "top" | "bottom";
export type NotificationTone = "neutral" | "success" | "error" | "warning" | "info";

const TONE_ICON: Record<NotificationTone, ReactNode> = {
  neutral: null,
  success: <CheckIcon size={18} />,
  error: <ErrorIcon size={18} />,
  warning: <AlertTriangleIcon size={18} />,
  info: <InfoIcon size={18} />,
};

export interface NotificationCardConfig {
  tone?: NotificationTone;
  icon?: ReactNode;
  title?: ReactNode;
  description?: ReactNode;
  /** Buttons row, e.g. "Annuler" / "Voir" — a plain link (e.g. "Lire la suite" on a news card,
   *  see `NotificationSource`) works here too, not just `<button>`s. */
  actions?: ReactNode;
  /** Small text rendered opposite `actions` on the same row, e.g. a timestamp ("22:03") — omit
   *  for no footer row at all when `actions` is also unset. */
  meta?: ReactNode;
  /** Shows a close (×) button. Default true. */
  dismissible?: boolean;
  /** Auto-close after this many ms. Omit or pass 0 to require manual dismissal. */
  autoDismissMs?: number;
  /** Countdown progress bar while auto-dismissing. Default true whenever `autoDismissMs` is set. */
  showProgress?: boolean;
  /** Makes the whole card clickable (e.g. "take me to the alert/article this is about"): called on a
   *  click or Enter/Space anywhere on the card except its close button and `actions`, then the card
   *  closes. */
  onClick?: () => void;
}

export interface NotificationSourceProps {
  /** Small badges shown before the source name — logos, verification marks, ratings; their
   *  content and meaning are entirely up to the caller, this just lays them out in a row. */
  badges?: ReactNode[];
  /** The publisher/source name, e.g. "Mace News". */
  name: string;
}

/** A small "badges + source name" row — for a news-style notification's own byline, placed as
 *  (part of) `description` above the headline itself. Doesn't render a card of its own; it's
 *  meant to be composed into a regular `notify({ title, description: <>...</> })` call, e.g.:
 *  `description: <><NotificationSource badges={[...]} name="Mace News" /><p>{headline}</p></>`. */
export function NotificationSource({ badges, name }: NotificationSourceProps) {
  return (
    <span className="lq-notification-source">
      {badges?.map((badge, i) => (
        <span key={i} className="lq-notification-source__badge">
          {badge}
        </span>
      ))}
      <span className="lq-notification-source__name">{name}</span>
    </span>
  );
}

export interface NotificationProps extends NotificationCardConfig {
  open: boolean;
  onClose: () => void;
  /** "corner" (default) — a popin anchored to one of the 4 corners. "bar" — a full-width sticky bar. "modal" — a centered dialog with an overlay. */
  variant?: NotificationVariant;
  /** Anchor corner, used when `variant="corner"`. Default "bottom-right". */
  corner?: NotificationCorner;
  /** Sticky edge, used when `variant="bar"`. Default "top". */
  barPosition?: NotificationBarPosition;
  className?: string;
}

/** Timer + visible countdown for auto-dismissing notifications; pauses while the pointer is over the card. */
function useAutoDismiss(autoDismissMs: number | undefined, onClose: () => void) {
  const [paused, setPaused] = useState(false);
  const [generation, setGeneration] = useState(0);
  const remainingRef = useRef(autoDismissMs ?? 0);
  const startedAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const durationRef = useRef(autoDismissMs ?? 0);

  const arm = useCallback((duration: number) => {
    remainingRef.current = duration;
    startedAtRef.current = Date.now();
    timerRef.current = setTimeout(() => onCloseRef.current(), duration);
  }, []);

  /** A fresh countdown: new progress bar (new `key`) over the full duration. */
  const start = useCallback(
    (duration: number) => {
      durationRef.current = duration;
      arm(duration);
      setGeneration((g) => g + 1);
    },
    [arm]
  );

  useEffect(() => {
    if (!autoDismissMs) return;
    start(autoDismissMs);
    return () => clearTimeout(timerRef.current);
  }, [autoDismissMs, start]);

  function pause() {
    if (!autoDismissMs || paused) return;
    clearTimeout(timerRef.current);
    remainingRef.current -= Date.now() - startedAtRef.current;
    setPaused(true);
  }

  /** Picks up exactly where `pause` stopped: same progress bar (its CSS animation simply resumes from
   *  the paused frame) and a timer armed for the time that was left — not a restart from full. */
  function resume() {
    if (!autoDismissMs || !paused) return;
    setPaused(false);
    arm(Math.max(300, remainingRef.current));
  }

  return { paused, generation, durationAtStart: durationRef.current, pause, resume };
}

/** The visual card shared by the standalone `Notification` and the `NotificationProvider` stacks. */
function NotificationCard({
  tone = "neutral",
  icon,
  title,
  description,
  actions,
  meta,
  dismissible = true,
  autoDismissMs,
  showProgress = true,
  onClick,
  onClose,
  bar = false,
  inDialog = false,
  className,
  heldByStack,
  onActivate,
  behind = false,
}: NotificationCardConfig & {
  /** Carte derrière la première d'une pile : seuls ses bords se voient, elle ne prend pas le focus. */
  behind?: boolean;
  onClose: () => void;
  bar?: boolean;
  inDialog?: boolean;
  className?: string;
  /** Carte d'une pile : son minuteur est tenu par la pile (`createDismissTimers`), qui dit ici s'il est en pause. */
  heldByStack?: boolean;
  /** Remplace l'action du clic sur la carte (ouvrir la modale de la pile) ; la carte ne se ferme pas. */
  onActivate?: () => void;
}) {
  const managed = heldByStack !== undefined;
  const auto = useAutoDismiss(managed ? undefined : autoDismissMs, onClose);
  const paused = managed ? heldByStack : auto.paused;
  const progressMs = managed ? autoDismissMs ?? 0 : auto.durationAtStart;
  const resolvedIcon = icon ?? TONE_ICON[tone];
  const activate = onActivate
    ? onActivate
    : onClick
      ? () => {
          onClick();
          onClose();
        }
      : undefined;

  return (
    <div
      className={["lq-notification-card", `lq-notification-card--${tone}`, bar && "lq-notification-card--bar", className]
        .filter(Boolean)
        .join(" ")}
      // Dans une modale, c'est le dialogue qui porte le rôle ; une région « status » imbriquée y
      // ferait annoncer le contenu deux fois.
      role={inDialog || behind ? undefined : "status"}
      {...(managed ? {} : { onPointerEnter: auto.pause, onPointerLeave: auto.resume })}
      {...(activate
        ? {
            "data-clickable": "",
            tabIndex: behind ? -1 : 0,
            onClick: activate,
            onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                activate();
              }
            },
          }
        : {})}
    >
      {resolvedIcon && <span className="lq-notification-card__icon">{resolvedIcon}</span>}
      <div className="lq-notification-card__body">
        {title && <strong className="lq-notification-card__title">{title}</strong>}
        {/* A `<div>`, not a `<p>` — `description` is free-form `ReactNode` (e.g.
            `NotificationSource` + a headline paragraph for a news-style card), and a `<p>`
            wrapping block content would auto-close early, producing broken markup. */}
        {description && <div className="lq-notification-card__description">{description}</div>}
        {(actions || meta) && (
          <div className="lq-notification-card__footer">
            {actions && (
              <div className="lq-notification-card__actions" onClick={(e) => e.stopPropagation()}>
                {actions}
              </div>
            )}
            {meta && <span className="lq-notification-card__meta">{meta}</span>}
          </div>
        )}
      </div>
      {dismissible && (
        <button
          type="button"
          className="lq-notification-card__close"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Fermer"
        >
          <CloseIcon size={14} />
        </button>
      )}
      {/* `!!` : avec `autoDismissMs: 0`, un simple `&&` rendrait le « 0 » lui-même. */}
      {!!autoDismissMs && showProgress && (
        <span
          key={auto.generation}
          className="lq-notification-card__progress"
          style={{ animationDuration: `${progressMs}ms`, animationPlayState: paused ? "paused" : "running" }}
        />
      )}
    </div>
  );
}

/** Variante « modal » : un vrai dialogue — `role="dialog"`, `aria-modal`, focus piégé à
 *  l'intérieur puis rendu à l'élément d'origine, Échap et clic sur le voile ferment. */
function NotificationModal({ onClose, className, card }: { onClose: () => void; className?: string; card: NotificationCardConfig }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  const label = typeof card.title === "string" ? card.title : undefined;
  return (
    <div className="lq-notification-modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="lq-notification-modal"
        role="dialog"
        aria-modal="true"
        aria-label={label ?? "Notification"}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <NotificationCard {...card} onClose={onClose} inDialog className={className} />
      </div>
    </div>
  );
}

/**
 * Self-contained, fully controlled notification: pass `open`/`onClose` directly, no provider needed.
 * Great for a single persistent banner or one-off alert. For a queue of transient messages, use
 * `NotificationProvider` + `useNotification()` instead — it stacks multiple corner/bar notifications correctly.
 */
export function Notification({ open, onClose, variant = "corner", corner = "bottom-right", barPosition = "top", className, ...card }: NotificationProps) {
  if (!open) return null;

  if (variant === "modal") {
    return <NotificationModal card={card} onClose={onClose} className={className} />;
  }

  if (variant === "bar") {
    return (
      <div className={`lq-notification-bar-anchor lq-notification-bar-anchor--${barPosition}`}>
        <NotificationCard {...card} onClose={onClose} bar className={className} />
      </div>
    );
  }

  return (
    <div className={`lq-notification-anchor lq-notification-anchor--${corner}`}>
      <NotificationCard {...card} onClose={onClose} className={className} />
    </div>
  );
}

export interface NotificationOptions extends NotificationCardConfig {
  variant?: NotificationVariant;
  corner?: NotificationCorner;
  barPosition?: NotificationBarPosition;
}

interface NotificationItem extends NotificationOptions {
  id: string;
}

interface NotificationContextValue {
  notify: (options: NotificationOptions) => string;
  dismiss: (id: string) => void;
}

const NotificationContext = createContext<NotificationContextValue | null>(null);

const CORNERS: NotificationCorner[] = ["top-left", "top-right", "bottom-left", "bottom-right"];
const BAR_POSITIONS: NotificationBarPosition[] = ["top", "bottom"];

export interface NotificationPileProps {
  corner: NotificationCorner;
  /** Notifications du coin, dans l'ordre d'arrivée (la plus récente en dernier). */
  items: readonly (NotificationCardConfig & { id: string })[];
  /** Minuteurs de la pile en pause (survol, modale ouverte). */
  held: boolean;
  onDismiss: (id: string) => void;
  /** Ouvre la modale qui liste toute la pile (clic sur la pile dès qu'elle compte deux cartes). */
  onOpenList: () => void;
  /** Le pointeur entre dans la pile (`true`) ou la quitte (`false`). */
  onHoverChange: (hovered: boolean) => void;
}

/**
 * Pile de notifications d'un coin : la plus récente devant, les suivantes derrière, décalées et
 * réduites, dont seuls les bords dépassent. Survoler la pile met en pause les minuteurs de toutes ses
 * cartes ; dès deux cartes, un clic ouvre la liste complète. Fermer la première fait passer la
 * suivante devant.
 */
export function NotificationPile({ corner, items, held, onDismiss, onOpenList, onHoverChange }: NotificationPileProps) {
  const ordered = stackOrder(items);
  const stacked = ordered.length > 1;
  const onHoverChangeRef = useRef(onHoverChange);
  onHoverChangeRef.current = onHoverChange;
  // Pile vidée sous le pointeur : aucun « pointerleave » ne viendra lever la pause.
  useEffect(() => () => onHoverChangeRef.current(false), []);

  return (
    <div className={`lq-notification-stack lq-notification-stack--${corner}`}>
      <div
        className="lq-notification-pile"
        data-count={ordered.length}
        onPointerEnter={() => onHoverChange(true)}
        onPointerLeave={() => onHoverChange(false)}
        onClick={stacked ? onOpenList : undefined}
      >
        {ordered.map((n, i) => {
          const behind = i > 0;
          return (
            <div
              key={n.id}
              className="lq-notification-pile__item"
              data-depth={stackDepth(i)}
              style={{ zIndex: ordered.length - i }}
              aria-hidden={behind || undefined}
            >
              <NotificationCard
                {...n}
                heldByStack={held}
                behind={behind}
                onActivate={stacked ? onOpenList : undefined}
                onClose={() => onDismiss(n.id)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface NotificationListModalProps {
  /** Notifications de la pile, dans l'ordre d'arrivée (la plus récente en dernier) ; la liste montre la plus récente en haut. */
  items: readonly (NotificationCardConfig & { id: string })[];
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
  onClose: () => void;
}

/** Modale qui liste toutes les notifications d'une pile : chacune s'ouvre (son `onClick`) ou se ferme à la croix. */
export function NotificationListModal({ items, onDismiss, onDismissAll, onClose }: NotificationListModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useFocusTrap(dialogRef, true);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  const ordered = stackOrder(items);

  return (
    <div className="lq-notification-modal-overlay" onClick={onClose}>
      <div
        ref={dialogRef}
        className="lq-notification-modal lq-notification-list-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="lq-notification-list-modal__header">
          <strong className="lq-notification-list-modal__title">
            Notifications <span className="lq-notification-list-modal__count">{ordered.length}</span>
          </strong>
          <button type="button" className="lq-notification-list-modal__clear" onClick={onDismissAll} data-lq-initial-focus="skip">
            Tout effacer
          </button>
          <button type="button" className="lq-notification-card__close" onClick={onClose} aria-label="Fermer" data-lq-initial-focus="skip">
            <CloseIcon size={14} />
          </button>
        </div>
        <ul className="lq-notification-list">
          {ordered.map((n) => {
            const tone = n.tone ?? "neutral";
            const icon = n.icon ?? TONE_ICON[tone];
            const open = n.onClick
              ? () => {
                  n.onClick?.();
                  onDismiss(n.id);
                  onClose();
                }
              : undefined;
            return (
              <li key={n.id} className={`lq-notification-list__item lq-notification-list__item--${tone}`}>
                <div
                  className="lq-notification-list__main"
                  {...(open
                    ? {
                        "data-clickable": "",
                        role: "button",
                        tabIndex: 0,
                        onClick: open,
                        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            open();
                          }
                        },
                      }
                    : {})}
                >
                  {icon && <span className="lq-notification-list__icon">{icon}</span>}
                  <div className="lq-notification-card__body">
                    {n.title && <strong className="lq-notification-card__title">{n.title}</strong>}
                    {n.description && <div className="lq-notification-card__description">{n.description}</div>}
                    {(n.actions || n.meta) && (
                      <div className="lq-notification-card__footer">
                        {n.actions && (
                          <div className="lq-notification-card__actions" onClick={(e) => e.stopPropagation()}>
                            {n.actions}
                          </div>
                        )}
                        {n.meta && <span className="lq-notification-card__meta">{n.meta}</span>}
                      </div>
                    )}
                  </div>
                </div>
                <button type="button" className="lq-notification-card__close" onClick={() => onDismiss(n.id)} aria-label="Fermer la notification">
                  <CloseIcon size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** Wrap your app (or a layout) once; call `useNotification().notify(...)` anywhere below it. Corner
 *  notifications pile up (newest in front, the others' edges peeking out behind it): hovering the pile
 *  pauses every timer in it, clicking it opens the full list, closing the front card brings the next
 *  one forward. Bar notifications stack in a column. */
export function NotificationProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [held, setHeld] = useState<Partial<Record<NotificationCorner, boolean>>>({});
  const [listCorner, setListCorner] = useState<NotificationCorner | null>(null);
  const theme = useLqTheme();
  const timersRef = useRef(new Map<NotificationCorner, DismissTimers>());

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const timersFor = useCallback(
    (corner: NotificationCorner) => {
      let timers = timersRef.current.get(corner);
      if (!timers) {
        timers = createDismissTimers(remove);
        timersRef.current.set(corner, timers);
      }
      return timers;
    },
    [remove]
  );

  useEffect(() => {
    const all = timersRef.current;
    return () => {
      all.forEach((t) => t.dispose());
      all.clear();
    };
  }, []);

  const setHold = useCallback(
    (corner: NotificationCorner, reason: string, on: boolean) => {
      const timers = timersFor(corner);
      if (on) timers.hold(reason);
      else timers.release(reason);
      const isHeld = timers.isHeld();
      setHeld((prev) => (!!prev[corner] === isHeld ? prev : { ...prev, [corner]: isHeld }));
    },
    [timersFor]
  );

  const dismiss = useCallback(
    (id: string) => {
      timersRef.current.forEach((t) => t.remove(id));
      remove(id);
    },
    [remove]
  );

  const notify = useCallback(
    (options: NotificationOptions) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const item: NotificationItem = { id, variant: "corner", corner: "bottom-right", barPosition: "top", tone: "neutral", autoDismissMs: 4000, ...options };
      // Les cartes d'un coin ont le minuteur de leur pile (pause commune) ; barres et modales gardent le leur.
      if (item.variant !== "modal" && item.variant !== "bar" && item.corner) timersFor(item.corner).add(id, item.autoDismissMs);
      setItems((prev) => [...prev, item]);
      return id;
    },
    [timersFor]
  );

  const modals = items.filter((n) => n.variant === "modal");
  const cornerGroup = (c: NotificationCorner) => items.filter((n) => n.variant !== "modal" && n.variant !== "bar" && n.corner === c);
  const listItems = listCorner ? cornerGroup(listCorner) : [];
  const closeList = useCallback(() => {
    if (listCorner) setHold(listCorner, "list", false);
    setListCorner(null);
  }, [listCorner, setHold]);

  // Liste vidée (toutes fermées, ou échues avant l'ouverture) : la modale se referme d'elle-même.
  useEffect(() => {
    if (listCorner && listItems.length === 0) closeList();
  }, [listCorner, listItems.length, closeList]);

  return (
    <NotificationContext.Provider value={{ notify, dismiss }}>
      {children}
      {createPortal(
        <LqThemeProvider palette={theme.palette} surface={theme.surface} font={theme.font} style={{ display: "contents" }}>
          {CORNERS.map((c) => {
            const group = cornerGroup(c);
            if (group.length === 0) return null;
            return (
              <NotificationPile
                key={c}
                corner={c}
                items={group}
                held={!!held[c]}
                onDismiss={dismiss}
                onOpenList={() => {
                  if (listCorner) return;
                  setHold(c, "list", true);
                  setListCorner(c);
                }}
                onHoverChange={(hovered) => setHold(c, "hover", hovered)}
              />
            );
          })}

          {listCorner && listItems.length > 0 && (
            <NotificationListModal
              items={listItems}
              onDismiss={dismiss}
              onDismissAll={() => {
                listItems.forEach((n) => dismiss(n.id));
                closeList();
              }}
              onClose={closeList}
            />
          )}

          {BAR_POSITIONS.map((p) => {
            const group = items.filter((n) => n.variant === "bar" && n.barPosition === p);
            if (group.length === 0) return null;
            return (
              <div key={p} className={`lq-notification-bar-anchor lq-notification-bar-anchor--${p}`}>
                <div className="lq-notification-bar-stack">
                  {group.map((n) => (
                    <NotificationCard key={n.id} {...n} onClose={() => dismiss(n.id)} bar />
                  ))}
                </div>
              </div>
            );
          })}

          {modals.map((n) => (
            <NotificationModal key={n.id} card={n} onClose={() => dismiss(n.id)} />
          ))}
        </LqThemeProvider>,
        document.body
      )}
    </NotificationContext.Provider>
  );
}

/** `notify(options)` pushes a notification and returns its id; `dismiss(id)` closes it early. */
// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with its provider on purpose
export function useNotification(): NotificationContextValue {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotification must be used within a <NotificationProvider>");
  return ctx;
}
