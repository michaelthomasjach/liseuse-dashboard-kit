import { IconBase, type AnimatedIconProps } from "./IconBase";
import "./icons.css";

export type { AnimatedIconProps, IconMotion } from "./IconBase";

/** Every icon here takes `animated` and carries its own idle motion — see `IconMotion` for the
 *  vocabulary and why it is a shared one. Off by default, because a dense UI full of moving icons
 *  is unreadable; turn it on for the one instance where motion earns its place.
 *
 *  Adding an icon means adding its `motion` in the same line. It is one word, it is what makes the
 *  icon appear in "Foundations/Animated Icons" (that gallery reads this module's own exports, so
 *  nothing has to be registered anywhere), and an icon without one is an icon that silently does
 *  nothing when a caller passes `animated`. */

export const SunIcon = (props: AnimatedIconProps) => (
  <IconBase motion="spin" {...props}>
    <circle cx="12" cy="12" r="4.5" />
    <path d="M12 2.5v2.2M12 19.3v2.2M4.2 4.2l1.55 1.55M18.25 18.25l1.55 1.55M2.5 12h2.2M19.3 12h2.2M4.2 19.8l1.55-1.55M18.25 5.75l1.55-1.55" />
  </IconBase>
);

export const MoonIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <path d="M20 14.2A8.5 8.5 0 1 1 9.8 4a6.6 6.6 0 0 0 10.2 10.2Z" />
  </IconBase>
);

export const CloudIcon = (props: AnimatedIconProps) => (
  <IconBase motion="float" {...props}>
    <path d="M7 18h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.5 1.6A3.5 3.5 0 0 0 7 18Z" />
  </IconBase>
);

/* Two icons animate a *part* of themselves rather than the whole, so they set the class on the
   child and leave `motion` unset — spinning the cloud along with its sun would be a weather map in
   a tumble dryer. `animated` is still consumed here, never forwarded to the <svg>. */
export const PartlyCloudyIcon = ({ animated, ...props }: AnimatedIconProps) => (
  <IconBase {...props}>
    <g className={animated ? "lq-icon-spin" : undefined}>
      <circle cx="8" cy="8" r="3.2" />
      <path d="M8 2.8v1.6M3.4 8H5M8 12.6v-1M3.75 3.75l1.1 1.1M12.25 3.75l-1.1 1.1" />
    </g>
    <path d="M10 19h7.5a3.5 3.5 0 0 0 0-7 4.7 4.7 0 0 0-8.9 1.4A3 3 0 0 0 10 19Z" />
  </IconBase>
);

export const CloudRainIcon = ({ animated, ...props }: AnimatedIconProps) => (
  <IconBase {...props}>
    <path d="M6.5 15.5h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.4 1.7A3.5 3.5 0 0 0 6.5 15.5Z" />
    <path className={animated ? "lq-icon-raindrop" : undefined} style={animated ? { animationDelay: "0ms" } : undefined} d="M8.5 18.5 7.5 20.5" />
    <path className={animated ? "lq-icon-raindrop" : undefined} style={animated ? { animationDelay: "220ms" } : undefined} d="M12.5 18.5l-1 2" />
    <path className={animated ? "lq-icon-raindrop" : undefined} style={animated ? { animationDelay: "440ms" } : undefined} d="M16.5 18.5l-1 2" />
  </IconBase>
);

export const WindIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3.5 8.5h11a2.6 2.6 0 1 0-2.4-3.6" />
    <path d="M3.5 13h14.8a2.6 2.6 0 1 1-2.4 3.6" />
    <path d="M3.5 17.3h8.2a2 2 0 1 1-1.8 2.8" />
  </IconBase>
);

export const AlertTriangleIcon = (props: AnimatedIconProps) => (
  <IconBase motion="shake" {...props}>
    <path d="M12 3.5 21.5 20h-19L12 3.5Z" />
    <path d="M12 9.5v4.4" />
    <circle cx="12" cy="16.8" r="0.15" fill="currentColor" stroke="none" />
  </IconBase>
);

// Sunrise and sunset share the half sun on its horizon and differ by the arrow above it — up for
// the morning, down for the evening. They used to be the same drawing (only the stroke order of
// the vertical ray differed), so "Matin" and "Soirée" were indistinguishable side by side.
export const SunriseIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M12 9V2.5M9 5.5l3-3 3 3" />
    <path d="M4.6 12.6l1.5 1.5M19.4 12.6l-1.5 1.5" />
    <path d="M7 18a5 5 0 0 1 10 0" />
    <path d="M2.5 18h19M8 21.5h8" />
  </IconBase>
);

export const SunsetIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M12 2.5V9M9 6l3 3 3-3" />
    <path d="M4.6 12.6l1.5 1.5M19.4 12.6l-1.5 1.5" />
    <path d="M7 18a5 5 0 0 1 10 0" />
    <path d="M2.5 18h19M8 21.5h8" />
  </IconBase>
);

export const BedIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <path d="M3 19v-8.5A2.5 2.5 0 0 1 5.5 8H14a3 3 0 0 1 3 3v1" />
    <path d="M3 15h18v4" />
    <path d="M6.5 12h4a1.5 1.5 0 0 0 0-3h-2A1.5 1.5 0 0 0 7 10.5" />
    <path d="M21 19v-3.2a1.8 1.8 0 0 0-1.8-1.8H10" />
  </IconBase>
);

export const LogoutIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M15 4.5H7A1.5 1.5 0 0 0 5.5 6v12A1.5 1.5 0 0 0 7 19.5h8" />
    <path d="M11 12h9.5M17 8.5l3.5 3.5-3.5 3.5" />
  </IconBase>
);

/** Étiquette (tag) : afficher les tags indicatifs d'un dessin. */
export const TagIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3.5 4.9v5.2a1.5 1.5 0 0 0 .44 1.06l8.4 8.4a1.5 1.5 0 0 0 2.12 0l5.2-5.2a1.5 1.5 0 0 0 0-2.12l-8.4-8.4A1.5 1.5 0 0 0 10.2 3.4H5a1.5 1.5 0 0 0-1.5 1.5z" />
    <circle cx="7.8" cy="7.7" r="1.3" />
  </IconBase>
);

/** Étiquette barrée : tags indicatifs masqués. */
export const TagOffIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3.5 4.9v5.2a1.5 1.5 0 0 0 .44 1.06l8.4 8.4a1.5 1.5 0 0 0 2.12 0l5.2-5.2a1.5 1.5 0 0 0 0-2.12l-8.4-8.4A1.5 1.5 0 0 0 10.2 3.4H5a1.5 1.5 0 0 0-1.5 1.5z" />
    <circle cx="7.8" cy="7.7" r="1.3" />
    <path d="M3 3l18 18" />
  </IconBase>
);

export const HomeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M4 11 12 4l8 7" />
    <path d="M6 9.7V19a1 1 0 0 0 1 1h3.5v-5h3V20H17a1 1 0 0 0 1-1V9.7" />
  </IconBase>
);

export const PlayIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M7 4.8v14.4a1 1 0 0 0 1.53.85l11.4-7.2a1 1 0 0 0 0-1.7L8.53 3.95A1 1 0 0 0 7 4.8Z" />
  </IconBase>
);

export const PauseIcon = (props: AnimatedIconProps) => (
  <IconBase motion="blink" {...props}>
    <path d="M7.5 4.5h2.8v15H7.5zM13.7 4.5h2.8v15h-2.8z" />
  </IconBase>
);

export const PrevTrackIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M18 5v14L8 12l10-7Z" />
    <path d="M6 5v14" />
  </IconBase>
);

export const NextTrackIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M6 5v14l10-7L6 5Z" />
    <path d="M18 5v14" />
  </IconBase>
);

/** Micro — la capsule sur son pied : dicter au lieu d'écrire. */
export const MicIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
    <path d="M12 17.5V21M8.5 21h7" />
  </IconBase>
);

export const SpeakerIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <path d="M4 9.5h3.2L12 5.8v12.4l-4.8-3.7H4z" />
    <path d="M15.5 9a4 4 0 0 1 0 6" />
  </IconBase>
);

export const SolarPanelIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <path d="M4 10 12 4l8 6" />
    <path d="M4 10h16l1.5 9H2.5L4 10Z" />
    <path d="M4 10 9 19M20 10l-5 9M12 4v15" />
  </IconBase>
);

export const BatteryIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <rect x="2.5" y="7" width="16" height="10" rx="2" />
    <path d="M21 10v4" />
    <path d="M6 9.5v5M9.5 9.5v5" />
  </IconBase>
);

export const GridPlugIcon = (props: AnimatedIconProps) => (
  <IconBase motion="blink" {...props}>
    <path d="M12 2.5v6" />
    <path d="M7.5 6.5v-2M16.5 6.5v-2" />
    <path d="M5.5 8.5h13a1 1 0 0 1 1 1.1l-1 8.4a1 1 0 0 1-1 .9H6.5a1 1 0 0 1-1-.9l-1-8.4a1 1 0 0 1 1-1.1Z" />
  </IconBase>
);

export const ChevronRightIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M9 5.5 15.5 12 9 18.5" />
  </IconBase>
);

export const CloseIcon = (props: AnimatedIconProps) => (
  <IconBase motion="shake" {...props}>
    <path d="M6 6l12 12M18 6 6 18" />
  </IconBase>
);

export const ChevronDownIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M5.5 9 12 15.5 18.5 9" />
  </IconBase>
);

export const ChevronUpIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M5.5 15 12 8.5 18.5 15" />
  </IconBase>
);

export const ChevronLeftIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M15 5.5 8.5 12 15 18.5" />
  </IconBase>
);

export const CheckIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <path d="M5 12.5 9.5 17 19 6.5" />
  </IconBase>
);

export const SearchIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M19 19l-4.3-4.3" />
  </IconBase>
);

export const EyeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="blink" {...props}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </IconBase>
);

export const EyeOffIcon = (props: AnimatedIconProps) => (
  <IconBase motion="blink" {...props}>
    <path d="M3.5 3.5l17 17" />
    <path d="M10.6 5.7A10.4 10.4 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a13.6 13.6 0 0 1-3.2 3.9M6.5 7.1C4 8.8 2.5 12 2.5 12S6 18.5 12 18.5a9.9 9.9 0 0 0 3-.5" />
    <path d="M9.9 10a3 3 0 0 0 4.1 4.1" />
  </IconBase>
);

export const UserIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
  </IconBase>
);

export const LockIcon = (props: AnimatedIconProps) => (
  <IconBase motion="tilt" {...props}>
    <rect x="5" y="10.5" width="14" height="9.5" rx="1.5" />
    <path d="M7.5 10.5V7.5a4.5 4.5 0 0 1 9 0v3" />
  </IconBase>
);

/** LockIcon's open counterpart — the shackle lifted and swung clear of the body on the right, for an "unlock" /
 *  "unlocked" state next to LockIcon. */
export const UnlockIcon = (props: AnimatedIconProps) => (
  <IconBase motion="tilt" {...props}>
    <rect x="5" y="10.5" width="14" height="9.5" rx="1.5" />
    <path d="M7.5 10.5V7.5a4.5 4.5 0 0 1 8.6-1.9" />
  </IconBase>
);

/** Six small dots in a 2x3 grid — the standard drag-handle affordance, filled rather than the
 *  usual stroke-only outline (overridden per-shape since IconBase's own `fill="none"` is just a
 *  default, not a hard constraint) since a handle this small reads far better solid. */
export const GripIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <circle cx="9" cy="6" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="9" cy="18" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="15" cy="6" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="15" cy="18" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** A flat diamond with two chevrons stacked underneath — the standard "layers panel" glyph (as
 *  seen in most design tools), reading as "everything currently on the chart, as a stack of
 *  distinct items" rather than a generic list/menu. */
export const LayersIcon = (props: AnimatedIconProps) => (
  <IconBase motion="float" {...props}>
    <path d="M12 3.5 3.5 9 12 14.5 20.5 9 12 3.5Z" />
    <path d="M3.5 12.5 12 18l8.5-5.5" />
    <path d="M3.5 16 12 21.5 20.5 16" />
  </IconBase>
);

/** Badge marking an indicator as drawn directly over the price candles (SMA/EMA/…) — a small
 *  jagged line above a baseline, reading as "a line over the chart" even at badge size. */
export const OverlayBadgeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <path d="M4 16h16" />
    <path d="M6 13l4-5 4 3 4-6" />
  </IconBase>
);

/** Badge marking an indicator as living in its own sub-panel below price (RSI/MACD/CHOP/Volume)
 *  — a tall box over a short one, mirroring the real layout (the price section dwarfing an
 *  oscillator pane below it) rather than two equal-sized rectangles, which read as ambiguous
 *  "two things" instead of specifically "a smaller panel of its own underneath". */
export const PaneBadgeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <rect x="3.5" y="3" width="17" height="9" rx="1" />
    <rect x="3.5" y="14.5" width="17" height="6.5" rx="1" />
  </IconBase>
);

export const CalendarIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
    <path d="M3.5 9.5h17M8 3v4M16 3v4" />
  </IconBase>
);

export const ErrorIcon = (props: AnimatedIconProps) => (
  <IconBase motion="shake" {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5v5.5" />
    <circle cx="12" cy="16.3" r="0.15" fill="currentColor" stroke="none" />
  </IconBase>
);

export const InfoIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5.5" />
    <circle cx="12" cy="7.8" r="0.15" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Same circle + stem + dot shape as InfoIcon above, a curved question-mark stem instead of a
 *  straight one — "how do I use this" rather than "here's a fact about what you're looking at". */
export const HelpIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.2a2.6 2.6 0 0 1 5 1c0 1.7-2.5 2.2-2.5 3.6" />
    <circle cx="12" cy="16.7" r="0.15" fill="currentColor" stroke="none" />
  </IconBase>
);

export const ArrowUpIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M12 19V5M6 10.5 12 5l6 5.5" />
  </IconBase>
);

export const ArrowDownIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M12 5v14M6 13.5 12 19l6-5.5" />
  </IconBase>
);

export const MenuIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M3.5 6.5h17M3.5 12h17M3.5 17.5h17" />
  </IconBase>
);

export const BellIcon = (props: AnimatedIconProps) => (
  <IconBase motion="ring" {...props}>
    <path d="M6 10.5a6 6 0 0 1 12 0c0 4 1.5 5.2 1.5 5.7H4.5c0-.5 1.5-1.7 1.5-5.7Z" />
    <path d="M10 19a2 2 0 0 0 4 0" />
  </IconBase>
);

/** A plug, prongs up, on its lead — "connect this to something". Used for the broker connection
 *  the chart's own header offers; a plug says *link to an outside service* in a way a chain link
 *  does not, and `LinkIcon` is already spoken for by chart-to-chart linking in the same bar. */
export const PlugIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M9 3.5v4M15 3.5v4" />
    <path d="M6 7.5h12v3a6 6 0 0 1-12 0v-3Z" />
    <path d="M12 16.5v4" />
  </IconBase>
);

/** An alarm clock: the face, its hands, the two winding keys on top and the two feet.
 *
 *  This is the *alert* icon, and it exists because `BellIcon` could not be — a bell already names
 *  the "afficher/masquer les évènements" toggle in the tools rail, and the two sat close enough on
 *  screen to be read as the same control. Two different things cannot share one glyph.
 *
 *  Shakes rather than rings: a ring is a bell's own motion (see `lq-icon-ring`, which swings from
 *  the top edge the way a hung bell does), and reusing it here would put back through movement the
 *  confusion the shape was changed to remove. */
/** A clock struck through — "time not given" (an event announced without an hour). */
export const ClockOffIcon = (props: AnimatedIconProps) => (
  <IconBase motion="blink" {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l2.5 1.5" />
    <path d="M3.5 3.5l17 17" />
  </IconBase>
);

/** A circle struck through — "not given / none" (a figure that is not published this period). */
export const BanIcon = (props: AnimatedIconProps) => (
  <IconBase motion="blink" {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M6 6l12 12" />
  </IconBase>
);

export const AlarmClockIcon = (props: AnimatedIconProps) => (
  <IconBase motion="shake" {...props}>
    <circle cx="12" cy="13.5" r="7.5" />
    <path d="M12 9.5v4l2.5 1.5" />
    <path d="M4.8 3.2 2 6M19.2 3.2 22 6" />
    <path d="M6.6 19.4 4.6 21.6M17.4 19.4 19.4 21.6" />
  </IconBase>
);

/** A bordered panel with three short rows inside — reads as "a list of things", distinct from
 *  MenuIcon's plain full-width hamburger lines (that one reads as "options menu", a different
 *  concept) — ChartWorkspace's own right-rail watchlist toggle. */
export const WatchlistIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <rect x="3.5" y="4" width="17" height="16" rx="1.5" />
    <path d="M7 8.5h6M7 12h10M7 15.5h10" />
  </IconBase>
);

export const PieChartIcon = (props: AnimatedIconProps) => (
  <IconBase motion="spin" {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 3.5V12h8.5" />
  </IconBase>
);

/** A single scalloped outline tracing the whole cog silhouette (teeth fused to the ring, no
 *  gap) plus the inner hole — reads as an actual toothed gear even at small toolbar sizes,
 *  unlike detached spokes radiating from a small circle. */
export const SettingsIcon = (props: AnimatedIconProps) => (
  <IconBase motion="spin" {...props}>
    <path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 0 0-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 0 0-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 0 0-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 0 0-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 0 0 1.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
    <circle cx="12" cy="12" r="3" />
  </IconBase>
);

export const LinkIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M10 14a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07l-1.5 1.5" />
    <path d="M14 10a5 5 0 0 0-7.07 0L4.1 12.83a5 5 0 0 0 7.07 7.07l1.5-1.5" />
  </IconBase>
);

export const GridIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1" />
    <rect x="13" y="3.5" width="7.5" height="7.5" rx="1" />
    <rect x="3.5" y="13" width="7.5" height="7.5" rx="1" />
    <rect x="13" y="13" width="7.5" height="7.5" rx="1" />
  </IconBase>
);

export const CreditCardIcon = (props: AnimatedIconProps) => (
  <IconBase motion="tilt" {...props}>
    <rect x="2.5" y="5.5" width="19" height="13" rx="2" />
    <path d="M2.5 9.5h19M6 15h4" />
  </IconBase>
);

export const PhoneIcon = (props: AnimatedIconProps) => (
  <IconBase motion="ring" {...props}>
    <path d="M5.5 4.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A15.5 15.5 0 0 1 4 5.6a1.5 1.5 0 0 1 1.5-1.1Z" />
  </IconBase>
);

export const RefreshIcon = (props: AnimatedIconProps) => (
  <IconBase motion="spin" {...props}>
    <path d="M4.5 12a7.5 7.5 0 0 1 12.6-5.5M19.5 12a7.5 7.5 0 0 1-12.6 5.5" />
    <path d="M17 3.5v3.5h-3.5M7 20.5V17h3.5" />
  </IconBase>
);

export const UploadCloudIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M7 18.5h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.5 1.6A3.5 3.5 0 0 0 7 18.5Z" />
    <path d="M12 15.5v-6M9.2 12l2.8-2.8 2.8 2.8" />
  </IconBase>
);

export const FileIcon = (props: AnimatedIconProps) => (
  <IconBase motion="float" {...props}>
    <path d="M6.5 3.5h7l4 4v13a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1v-16a1 1 0 0 1 1-1Z" />
    <path d="M13.5 3.5v4h4" />
  </IconBase>
);

export const SaveIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M5 3.5h11l3 3v13.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-15.5a1 1 0 0 1 1-1Z" />
    <path d="M8 3.5v5h7v-5" />
    <path d="M7.5 21v-6.5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1V21" />
  </IconBase>
);

export const TrashIcon = (props: AnimatedIconProps) => (
  <IconBase motion="tilt" {...props}>
    <path d="M4.5 7h15M9.5 7V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v2" />
    <path d="M6.5 7v12.5A1.5 1.5 0 0 0 8 21h8a1.5 1.5 0 0 0 1.5-1.5V7" />
    <path d="M10 11v6M14 11v6" />
  </IconBase>
);

export const FolderIcon = (props: AnimatedIconProps) => (
  <IconBase motion="tilt" {...props}>
    <path d="M3.5 6.5a1 1 0 0 1 1-1h4.7l1.6 2h8.7a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1Z" />
  </IconBase>
);

export const MaximizeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <path d="M9 3.5H4.5V8M15 3.5h4.5V8M9 20.5H4.5V16M15 20.5h4.5V16" />
  </IconBase>
);

/** A pane leaving for a window of its own: a frame with a corner lifted out and an arrow heading
 *  away from it. Distinct from MaximizeIcon (which grows in place) and from LinkIcon (which joins
 *  two things), the two it would otherwise be confused with. */
export const DetachWindowIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M13 4.5H5.5A1.5 1.5 0 0 0 4 6v12a1.5 1.5 0 0 0 1.5 1.5h12A1.5 1.5 0 0 0 19 18v-7.5" />
    <path d="M14.5 3.5H21v6.5M21 3.5l-8 8" />
  </IconBase>
);

export const MinimizeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <path d="M4.5 8.5H9V4M19.5 8.5H15V4M4.5 15.5H9V20M19.5 15.5H15V20" />
  </IconBase>
);

export const StarIcon = (props: AnimatedIconProps) => (
  <IconBase motion="beat" {...props}>
    <path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.8Z" />
  </IconBase>
);

export const ArrowRightIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </IconBase>
);

export const PlusIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <path d="M12 5v14M5 12h14" />
  </IconBase>
);

/** Three filled dots — "more options" (ChartWorkspace's own watchlist column-visibility toggle). */
export const MoreHorizontalIcon = (props: AnimatedIconProps) => (
  <IconBase motion="blink" {...props}>
    <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Calques (dessins, indicateurs) liés à une unité de temps : deux plans empilés et une petite horloge. */
export const TimeframeLayersIcon = (props: AnimatedIconProps) => (
  <IconBase motion="tilt" {...props}>
    <path d="M2.5 8 10 4.5 17.5 8 10 11.5Z" strokeLinejoin="round" />
    <path d="M2.5 12 10 15.5l1.5-.7" strokeLinejoin="round" />
    <circle cx="17.5" cy="16.5" r="4.5" />
    <path d="M17.5 14.2v2.3l1.6 1" />
  </IconBase>
);

/** Model Context Protocol : trois boucles entrelacées, à la manière de son logo. */
/** Séparateurs de jours : deux traits verticaux en tirets et une étiquette entre eux. */
export const DaySeparatorsIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <path d="M5 3.5v17" strokeDasharray="2.5 2" />
    <path d="M19 3.5v17" strokeDasharray="2.5 2" />
    <path d="M8.5 7h7" />
    <path d="M10 10.5h4" />
  </IconBase>
);

export const McpIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <path d="M4 11.5 11 4.5a2.8 2.8 0 0 1 4 4L9 14.5" />
    <path d="M9.6 9.4 14.6 4.4a2.8 2.8 0 0 1 4 4l-6.8 6.8a.9.9 0 0 0 0 1.3l1.4 1.4" />
    <path d="M13.4 6.6 8 12a2.8 2.8 0 0 0 4 4l5.4-5.4" />
  </IconBase>
);

export const CameraIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <path d="M4.5 7.5h3l1.6-2.5h5.8l1.6 2.5h3A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V9a1.5 1.5 0 0 1 1.5-1.5Z" strokeLinejoin="round" />
    <circle cx="12" cy="13" r="3.5" />
  </IconBase>
);

export const CopyIcon = (props: AnimatedIconProps) => (
  <IconBase motion="flip" {...props}>
    <rect x="8.5" y="8.5" width="12" height="12" />
    <path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5" />
  </IconBase>
);

export const CursorArrowIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M5 3.5 18.5 9.8 12.6 12.2 10 18.3Z" strokeLinejoin="round" />
  </IconBase>
);

export const TrendLineIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M4 18 18 6" />
    <circle cx="4" cy="18" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="18" cy="6" r="1.6" fill="currentColor" stroke="none" />
  </IconBase>
);

export const HorizontalLineIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M4 12h16" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Zone visible (frise) : une ligne de temps avec ses graduations, bornée de part et d'autre par la plage affichée. */
export const VisibleRangeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M3 15h18" />
    <path d="M7 13v4M12 13v4M17 13v4" />
    <path d="M5 6l-2 3 2 3M19 6l2 3-2 3" />
    <path d="M3 9h18" />
  </IconBase>
);

export const VerticalLineIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M12 4v16" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
  </IconBase>
);

export const HorizontalRayIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M7 12h13" />
    <circle cx="7" cy="12" r="1.6" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Like TrendLineIcon, but the line runs past both dots to the edges of the icon instead of
 *  stopping at them — the two dots still mark the two points that actually define its slope. */
export const ExtendedLineIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M2 20 22 4" />
    <circle cx="7" cy="16.5" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="17" cy="7.5" r="1.6" fill="currentColor" stroke="none" />
  </IconBase>
);

export const ChannelIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 19 16 6" />
    <path d="M8 21 21 8" />
    <circle cx="3" cy="19" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="16" cy="6" r="1.4" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Two non-parallel lines converging toward one side, unlike ChannelIcon's parallel pair — the
 *  mirrored, independently-anglable second line "disjoint channel" draws instead. */
export const DisjointChannelIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 5 21 11" />
    <path d="M3 19 21 13" />
    <circle cx="3" cy="5" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="21" cy="11" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="3" cy="19" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="21" cy="13" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Un bord en pente et un bord plat (horizontal), chacun avec ses deux points : l'outil « Flat top/bottom ». */
export const FlatTopBottomIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 13 21 5" />
    <path d="M3 19h18" />
    <circle cx="3" cy="13" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="21" cy="5" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="3" cy="19" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="21" cy="19" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Une bande en pente et sa droite centrale : l'outil « Régression linéaire » (droite de base et canal d'écarts types). */
export const RegressionTrendIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 14 21 4" />
    <path d="M3 20 21 10" />
    <path d="M3 17 21 7" strokeDasharray="2 2" />
    <circle cx="3" cy="17" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="21" cy="7" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Horizontal rungs fanning out then back in — evokes stacked retracement levels rather than
 *  any one specific ratio (the levels themselves are fixed constants, not part of the icon). */
export const FibonacciIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M4 4h4" />
    <path d="M4 8.5h9" />
    <path d="M4 13h14" />
    <path d="M4 17.5h9" />
    <path d="M4 21h4" />
  </IconBase>
);

/** Same retracement rungs as FibonacciIcon, plus an arrow projecting further out — the
 *  extension tool's levels project *past* its own points instead of sitting between them. */
export const FibonacciExtensionIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M2 6h6" />
    <path d="M2 12h10" />
    <path d="M2 18h6" />
    <path d="M15 12h6" />
    <path d="M18 9l3 3-3 3" />
  </IconBase>
);

/** A 5-swing zigzag with dots at both ends — the shared silhouette for the Elliott Wave
 *  category button, distinct from the labeled-vertex icons of its two specific tools below. */
export const ElliottWaveIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M2 18 7 8 11 13 16 4 22 10" />
    <circle cx="2" cy="18" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="22" cy="10" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

export const ElliottImpulseIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M2 19 6 9 9 14 13 5 17 12 22 4" />
    <circle cx="2" cy="19" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="22" cy="4" r="1.2" fill="currentColor" stroke="none" />
  </IconBase>
);

export const ElliottCorrectionIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 6 9 16 14 10 20 19" />
    <circle cx="3" cy="6" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="20" cy="19" r="1.2" fill="currentColor" stroke="none" />
  </IconBase>
);

export const ActivityIcon = (props: AnimatedIconProps) => (
  <IconBase motion="beat" {...props}>
    <path d="M22 12h-4l-3 8-6-16-3 8H2" />
  </IconBase>
);

/** A gauge: a half-dial with a needle. For the Market State readout (`MarketStatePanel`), which
 *  reduces every indicator on the chart to a handful of 0-100 dials — deliberately not
 *  `ActivityIcon` above, which already means "add an indicator" in the same chart. */
export const GaugeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3.5 17a9 9 0 1 1 17 0" />
    <path d="M12 17 16 10.5" />
    <circle cx="12" cy="17" r="1.4" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Two hollow candles with visible gaps between their bodies — the baseline "raw" candlestick
 *  look, distinct from HeikinAshiModeIcon's touching/near-continuous bodies below. */
export const CandleModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M7 3v4M7 15v6" />
    <rect x="4.5" y="7" width="5" height="8" />
    <path d="M17 3v3M17 16v5" />
    <rect x="14.5" y="6" width="5" height="10" />
  </IconBase>
);

/** Two OHLC bars: a vertical range with the open ticking left and the close ticking right. No
 *  body at all, which is the whole distinction from CandleModeIcon above — the notation says the
 *  same four numbers with a third of the ink. Centred on 12 like every sibling mode icon. */
export const BarModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M7 3v18M3.5 8H7M7 16h3.5" />
    <path d="M17 5v14M13.5 15H17M17 8h3.5" />
  </IconBase>
);

export const LineCloseModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    {/* Shifted 2 units down from its own original coordinates — its vertical content span (3.6 to
        16) sat off-center within the 24-unit viewBox (centroid ~9.8, not 12 like every sibling
        mode icon), which visibly threw off row alignment next to CandleModeIcon/HeikinAshiModeIcon/
        RenkoModeIcon/LineBreakModeIcon (each independently confirmed centered on 12) in the "Style
        de bougie" list. */}
    <path d="M3 18 8 12 12 15 21 7" />
    <circle cx="21" cy="7" r="1.4" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Three candle bodies with (almost) no gap between them — Heikin Ashi's smoothing makes each
 *  candle's open track the previous one's close, so real HA bodies read as a continuous zigzag
 *  rather than the separated bodies of CandleModeIcon. */
export const HeikinAshiModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M5 2v4M5 15v7M12 1v2M12 17v6M19 4v4M19 13v7" />
    <rect x="2" y="6" width="6" height="9" />
    <rect x="9" y="3" width="6" height="14" />
    <rect x="16" y="8" width="6" height="5" />
  </IconBase>
);

/** An ascending staircase of uniform, alternately filled/hollow bricks — one brick per fixed
 *  price movement, the defining silhouette of a Renko chart. */
export const RenkoModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <rect x="2" y="17" width="5" height="5" fill="currentColor" stroke="none" />
    <rect x="8" y="12" width="5" height="5" />
    <rect x="14" y="7" width="5" height="5" fill="currentColor" stroke="none" />
    <rect x="19" y="2" width="5" height="5" />
  </IconBase>
);

/** Uneven, alternately filled/hollow columns (unlike Renko's uniform staircase) — Line Break
 *  only draws a new line on a fresh high/low or a break past the last few lines' extreme, so
 *  its "bricks" vary far more in height and don't form a steady diagonal. */
export const LineBreakModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <rect x="2" y="10" width="4" height="8" fill="currentColor" stroke="none" />
    <rect x="7" y="4" width="4" height="6" fill="currentColor" stroke="none" />
    <rect x="12" y="10" width="4" height="10" />
    <rect x="17" y="2" width="4" height="8" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Horizontal rungs of varying length (a mini price-distribution histogram, same visual language
 *  as FibonacciIcon's rungs) with a dot marking the busiest one — Time Price Opportunities'
 *  point of control. */
export const TpoModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M2 4h8M2 8h14M2 12h20M2 16h11M2 20h6" />
    <circle cx="22" cy="12" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Bars of varying width — each candle as wide as its share of volume. */
export const VolumeBarModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M4 3v18M13 5v15M20 7v12" />
    <rect x="2" y="7" width="4" height="9" />
    <rect x="9" y="9" width="8" height="7" />
    <rect x="18.5" y="10" width="3" height="5" />
  </IconBase>
);

/** Columns from the base up to each close. */
export const ColumnModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M2 22h20" />
    <rect x="3" y="12" width="4" height="10" />
    <rect x="10" y="6" width="4" height="16" />
    <rect x="17" y="9" width="4" height="13" />
  </IconBase>
);

/** High-low range bars, no open or close. */
export const HighLowModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <rect x="3" y="8" width="4" height="10" rx="1" />
    <rect x="10" y="3" width="4" height="12" rx="1" />
    <rect x="17" y="6" width="4" height="9" rx="1" />
  </IconBase>
);

/** A close line with a dot on each point. */
export const LineMarkersModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M3 18l6-7 5 4 7-10" />
    <circle cx="3" cy="18" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="9" cy="11" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="14" cy="15" r="1.6" fill="currentColor" stroke="none" />
    <circle cx="21" cy="5" r="1.6" fill="currentColor" stroke="none" />
  </IconBase>
);

/** A step line. */
export const StepLineModeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M2 19h5v-6h5v3h5V6h5" />
  </IconBase>
);

/** An actual ruler — a bar with graduation marks along it, tilted diagonally — rather than a
 *  plain segment with a couple of ticks. */
export const MeasureIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <g transform="rotate(-45 12 12)">
      <rect x="3" y="9" width="18" height="6" rx="1" />
      <path d="M6 9v2.2M9.5 9v2.2M13 9v3.5M16.5 9v2.2" />
    </g>
  </IconBase>
);

/** Same magnifying-glass silhouette as SearchIcon, a "+" inside the lens instead — the "zoom in
 *  on this rectangle" drawing tool. */
export const ZoomInIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M19 19l-4.3-4.3" />
    <path d="M7.5 10.5h6M10.5 7.5v6" />
  </IconBase>
);

/** Same magnifying-glass silhouette as SearchIcon, a "-" inside the lens instead — resets the
 *  zoom back to its own default range. */
export const ZoomOutIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="M19 19l-4.3-4.3" />
    <path d="M7.5 10.5h6" />
  </IconBase>
);

/** Deux lignes verticales qui bornent une zone, une étincelle entre elles — l'outil « Interroger l'IA sur une zone ». */
export const RangeAskIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <path d="M4 4v16M20 4v16" />
    <path d="M12 7.5l1.2 3.3 3.3 1.2-3.3 1.2-1.2 3.3-1.2-3.3-3.3-1.2 3.3-1.2z" />
  </IconBase>
);

/** Two faint zigzags (several noisy individual series) collapsing into one bold flat line (their
 *  average) — SeasonalityView's own "années indépendantes" hover-average toggle. */
export const AverageLineIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 7 7 11 11 6 15 12 21 5" strokeWidth={1} opacity={0.45} />
    <path d="M3 17 7 13 11 18 15 12 21 16" strokeWidth={1} opacity={0.45} />
    <path d="M3 12h18" strokeWidth={2.5} />
  </IconBase>
);

/** A horseshoe magnet, outer + inner U with a pole band near each open end. */
export const MagnetIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M6 3H3v9a9 9 0 0 0 18 0V3h-3" />
    <path d="M6 3v9a6 6 0 0 0 12 0V3" />
    <path d="M3 7h3M18 7h3" />
  </IconBase>
);

/** A box with dots at two opposite corners — same "A"/"D" two-point convention TrendLineIcon
 *  uses for its own two dots, just applied to a rectangle's diagonal instead of a segment. */
export const RectangleShapeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <rect x="3" y="6" width="18" height="12" />
    <circle cx="3" cy="6" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="21" cy="18" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** A multi-segment zigzag ending in an arrowhead — an open-ended clicked polyline (any number of
 *  vertices, not just two), distinct from TrendLineIcon's single diagonal. */
export const ElbowArrowIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M2 18 7 10 10 14 14 6 17 15 20 11 22 7" />
    <path d="M22 7 18.5 8M22 7 20.5 11" />
    <circle cx="2" cy="18" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

export const BrushIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M4 20c0-3 1.5-4.5 4-4.5S11 18 11 20" />
    <path d="M9.5 14 18 5.5a2 2 0 0 1 3 3L12.5 17" />
  </IconBase>
);

/** Onglet « Formes » : un cercle, son centre et un point du bord (les deux clics de l'outil). */
export const CircleShapeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="20" cy="12" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Rectangle incliné, avec les poignées au milieu de ses deux petits côtés. */
export const RotatedRectangleIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <path d="M3.5 13.5 15 5.5l5.5 5L9 18.5z" />
    <circle cx="6.2" cy="16" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="17.8" cy="8" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Ellipse inclinée, avec les deux bouts de son grand axe. */
export const EllipseShapeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <ellipse cx="12" cy="12" rx="9" ry="5" transform="rotate(-20 12 12)" />
    <circle cx="3.6" cy="15.1" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="20.4" cy="8.9" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Triangle et ses trois sommets. */
export const TriangleShapeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <path d="M4 19 12 5l8 14z" />
    <circle cx="4" cy="19" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="12" cy="5" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="20" cy="19" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Arc de cercle : départ, arrivée et le point par lequel il passe. */
export const ArcShapeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 18a9.5 9.5 0 0 1 18 0" />
    <circle cx="3" cy="18" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="21" cy="18" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="12" cy="8.6" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Courbe à trois points : départ, arrivée, et le point de contrôle qui la tire. */
export const CurveShapeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 19Q8 3 21 15" />
    <circle cx="3" cy="19" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="21" cy="15" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Double courbe (en S) à quatre points. */
export const DoubleCurveShapeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 17C8 1 14 23 21 7" />
    <circle cx="3" cy="17" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="21" cy="7" r="1.3" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Surligneur : la pointe biseautée et un trait large. */
export const HighlighterIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="m14.5 4.5 5 5L11 18H6v-5z" />
    <path d="M6 13l5 5" />
    <path d="M3 21h9" strokeWidth="3" opacity="0.5" />
  </IconBase>
);

/** Same diagonal segment as TrendLineIcon, but a chevron arrowhead at one end instead of a
 *  second dot — the "line with an arrow" shape distinguishing it from a plain trend line. */
export const ArrowLineIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M4 18 16 6" />
    <path d="M16 6 10.5 8M16 6 13.5 11.5" />
    <circle cx="4" cy="18" r="1.4" fill="currentColor" stroke="none" />
  </IconBase>
);

/** A box split into three horizontal bands by two divider lines, "+" in the top one and "−" in
 *  the bottom one — the positive/neutral/negative zones this tool lays over a price range. */
export const ZonesIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="1" />
    <path d="M3.5 9h17M3.5 15h17" />
    <path d="M12 4.7v2.1M10.95 5.75h2.1" />
    <path d="M10.95 18.25h2.1" />
  </IconBase>
);

/** Three peaks (a shorter, a taller, a shorter again) over a flat neckline — the Head & Shoulders
 *  pattern's own silhouette. */
export const HeadShouldersIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M2 17 6 9l3 4 3-9 3 9 3-4 4 8" />
    <path d="M2 17h20" strokeDasharray="2.5 2.5" />
  </IconBase>
);

/** Same "dashed reference line + solid vertex-to-vertex polyline" shape as HeadShouldersIcon
 *  above — the dashed line marks the cup's own rim level (A/C), the polyline traces its 5 points
 *  (A start of cup, B bottom of cup, C end of cup / start of handle, D bottom of handle, E end of
 *  handle) in order. */
export const CupHandleIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M2 6h19" strokeDasharray="2.5 2.5" />
    <path d="M2 6 7 16 12 6 16 10 21 7" />
  </IconBase>
);

/** Double bottom : deux creux au même niveau, la ligne de cou pointillée au-dessus. */
export const DoubleBottomIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M3 9h18" strokeDasharray="2.5 2.5" />
    <path d="M2 5 7 18 12 9 17 18 22 5" />
  </IconBase>
);

/** Triple bottom : trois creux au même niveau, la ligne de cou pointillée au-dessus. */
export const TripleBottomIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M3 9h18" strokeDasharray="2.5 2.5" />
    <path d="M2 5 5.5 18 9 9 12 18 15 9 18.5 18 22 5" />
  </IconBase>
);

/** A curved (not straight) arrow from a dot to an arrowhead — distinguishing this from
 *  TrendLineIcon's own straight diagonal, matching the tool's actual curved-projection line. */
export const ForecastIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M4 18C4 10 10 6 19 6" />
    <path d="M19 6 14.5 5.5M19 6 17 10" />
    <circle cx="4" cy="18" r="1.4" fill="currentColor" stroke="none" />
  </IconBase>
);

/** « Bougies futures » : une bougie réelle pleine, un trait vertical en pointillés (le début de la projection), puis
 *  deux bougies en tirets qui montent — les bougies ajoutées dans le futur. */
export const FutureCandlesIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M5 4v3M5 15v5" />
    <rect x="3" y="7" width="4" height="8" fill="currentColor" fillOpacity="0.3" />
    <path d="M10 3v18" strokeDasharray="1.5 2.5" />
    <path d="M14.5 10v2M14.5 18v2" />
    <rect x="13" y="12" width="3" height="6" strokeDasharray="2 1.5" />
    <path d="M19.5 3v2M19.5 11v3" />
    <rect x="18" y="5" width="3" height="6" strokeDasharray="2 1.5" />
  </IconBase>
);

/** Three lines fanning from one point — a "max" (top), dashed "avg" (middle), "min" (bottom) —
 *  same three-level fan a "Range forecast" drawing itself projects, the space between the outer
 *  two tinted to match that drawing's own filled triangle. */
export const RangeForecastIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M3 20 21 5 21 20Z" fill="currentColor" fillOpacity="0.15" stroke="none" />
    <path d="M3 20 21 5" />
    <path d="M3 20 21 12" strokeDasharray="2 2" />
    <path d="M3 20 21 20" />
    <circle cx="3" cy="20" r="1.4" fill="currentColor" stroke="none" />
  </IconBase>
);

/** A box split by its own entry line, the half above emphasized — "Long position"'s own target
 *  (profit) zone sits above entry, its stop below, so the darker fill goes on top. */
export const LongPositionIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M4 4h15v8h-15z" fill="currentColor" fillOpacity="0.22" stroke="none" />
    <path d="M4 12h15v8h-15z" fill="currentColor" fillOpacity="0.08" stroke="none" />
    <rect x="4" y="4" width="15" height="16" />
    <path d="M4 12h15" />
  </IconBase>
);

/** Same split box as LongPositionIcon, mirrored — "Short position"'s own target (profit) zone
 *  sits below entry, its stop above, so the darker fill goes on the bottom instead. */
export const ShortPositionIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M4 4h15v8h-15z" fill="currentColor" fillOpacity="0.08" stroke="none" />
    <path d="M4 12h15v8h-15z" fill="currentColor" fillOpacity="0.22" stroke="none" />
    <rect x="4" y="4" width="15" height="16" />
    <path d="M4 12h15" />
  </IconBase>
);

/** Three lines fanning from one handle point — the median (dashed, the middle one) plus two
 *  parallel "tine" lines — the standard/Andrews' Pitchfork's own silhouette. */
export const PitchforkIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M8 5h13" />
    <path d="M3 12h18" strokeDasharray="2.5 2.5" />
    <path d="M8 19h13" />
    <circle cx="3" cy="12" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="8" cy="5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="8" cy="19" r="1.2" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Same fork silhouette as PitchforkIcon, but its own handle sits partway along a faint line back
 *  to the original point — Schiff's own median starts from the *midpoint* of that line instead of
 *  the handle itself. */
export const SchiffPitchforkIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 12v-3.5" strokeDasharray="1.2 1.5" />
    <circle cx="3" cy="12" r="1" fill="currentColor" stroke="none" />
    <path d="M8 5h13" />
    <path d="M3 8.5h18" strokeDasharray="2.5 2.5" />
    <path d="M8 19h13" />
    <circle cx="8" cy="5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="8" cy="19" r="1.2" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Same idea as SchiffPitchforkIcon, its own handle sitting a shorter distance along the faint
 *  line back to the original point — Modified Schiff's median starts closer to the standard
 *  form's own handle than Schiff's does. */
export const ModifiedSchiffPitchforkIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 12 5.5 8.5" strokeDasharray="1.2 1.5" />
    <circle cx="3" cy="12" r="1" fill="currentColor" stroke="none" />
    <path d="M8 5h13" />
    <path d="M5.5 8.5h16" strokeDasharray="2.5 2.5" />
    <path d="M8 19h13" />
    <circle cx="8" cy="5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="8" cy="19" r="1.2" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Same 3-parallel-lines shape as the other three variants, but the median (dashed) sits *between*
 *  its own two tines instead of alongside one of them — Inside Pitchfork's own defining trait, see
 *  pitchforkGeometry.ts's own doc for why (its tines anchor at D/P1 rather than P1/P2). */
export const InsidePitchforkIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M3 5h18" />
    <path d="M3 12h18" strokeDasharray="2.5 2.5" />
    <path d="M3 19h18" />
    <circle cx="3" cy="5" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="3" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="3" cy="19" r="1.2" fill="currentColor" stroke="none" />
  </IconBase>
);

/** The floating drawing toolbar's own "line color" control — a pencil, tip pointing down-left
 *  toward where it would be writing. */
export const PencilIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L8 19 3 21l2-5Z" />
    <path d="M14.5 6.5 17.5 9.5" />
  </IconBase>
);

/** The floating drawing toolbar's own "text color" control — a plain capital T. */
export const TextIcon = (props: AnimatedIconProps) => (
  <IconBase motion="blink" {...props}>
    <path d="M5 6h14" />
    <path d="M12 6v13" />
  </IconBase>
);

/** A round smiling face — the « Émojis » drawing tool's own icon (opens the emoji picker). Our own
 *  line drawing, not an emoji glyph: the rail stays in the theme's one-ink icon family. */
export const EmojiIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.5 14a4.2 4.2 0 0 0 7 0" />
    <circle cx="9.3" cy="9.8" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="14.7" cy="9.8" r="0.9" fill="currentColor" stroke="none" />
  </IconBase>
);

/** A rounded text box whose pointer runs down to a dot — « Bulle légende »'s own icon, matching the
 *  box-with-a-pointer-to-its-anchor shape drawCallout.ts draws. */
export const CalloutIcon = (props: AnimatedIconProps) => (
  <IconBase motion="tilt" {...props}>
    <path d="M9 4h10.5a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5H12l-5.5 6 1.5-6H9a1.5 1.5 0 0 1-1.5-1.5v-6A1.5 1.5 0 0 1 9 4Z" />
    <path d="M11 7.5h7M11 10h4.5" />
  </IconBase>
);

/** A rounded speech bubble with a small tail at its bottom-left — the "Commentaire" drawing
 *  tool's own icon, matching the tail-pointing-at-the-anchor bubble it actually draws on the
 *  chart (see drawTextAndComment.ts). */
export const CommentIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M3.5 5.5h17v11h-11l-4 3.5v-3.5h-2z" />
  </IconBase>
);

/** A plain line leading to a small rounded plate — "Note"'s own icon, matching the line-then-label
 *  shape it actually draws (an anchor connected by a straight line to its own text). */
export const NoteIcon = (props: AnimatedIconProps) => (
  <IconBase motion="tilt" {...props}>
    <path d="M4 20 11 13" />
    <rect x="11" y="4" width="9" height="6" rx="1.5" />
  </IconBase>
);

/** Same line-to-label shape as NoteIcon, its own plate replaced with a price tag (pointed end,
 *  small hole) — "Note de prix"'s own icon, whose label always leads with a price. */
export const PriceNoteIcon = (props: AnimatedIconProps) => (
  <IconBase motion="tilt" {...props}>
    <path d="M4 20 11 13" />
    <path d="M11 5h9v6h-9l-4-3Z" />
    <circle cx="12.3" cy="7.3" r="0.9" fill="currentColor" stroke="none" />
  </IconBase>
);

/** A classic map-pin teardrop with a hollow center — "Pin"'s own icon, matching the shape
 *  drawMarkers.ts actually plants at the click, tip-down, at the anchor. */
export const PinIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M12 21s7-7.5 7-12.5A7 7 0 0 0 5 8.5C5 13.5 12 21 12 21Z" />
    <circle cx="12" cy="8.5" r="2.2" fill="currentColor" stroke="none" />
  </IconBase>
);

/** A flag on a pole — "Marque drapeau"'s own icon, matching the shape drawMarkers.ts plants at
 *  the click, its own pole base at the anchor. */
export const FlagMarkIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M6 21V4" />
    <path d="M6 4h12l-4 4 4 4H6" />
  </IconBase>
);

/** A small rounded plate over a dashed vertical drop — "Signpost"'s own icon, matching the label-
 *  over-a-connector-to-the-close shape it actually draws (see drawSignpost.ts). */
export const SignpostIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <rect x="7" y="3" width="10" height="6" rx="1.5" />
    <path d="M12 9v11" strokeDasharray="2 2" />
    <circle cx="12" cy="20" r="1.4" fill="currentColor" stroke="none" />
  </IconBase>
);

/** A speech bubble with 3 short lines standing in for digits — "Price label"'s own icon, matching
 *  the always-shows-its-own-price bubble it actually draws (see drawPriceLabel.ts). */
export const PriceLabelIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M3.5 5.5h17v11h-11l-4 3.5v-3.5h-2z" />
    <path d="M7 9h10M7 12.5h6" />
  </IconBase>
);

/** A 2×2 grid — "Tableau"'s own icon, matching the row/column-subdivided box it actually draws
 *  (see drawTable.ts), though the placed default is 3×3. */
export const TableIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <rect x="3.5" y="4" width="17" height="16" rx="1.5" />
    <path d="M3.5 12h17M12 4v16" />
  </IconBase>
);

/** The alert modal's own "crossing" condition — two lines crossing, generic direction. */
export const CrossingIcon = (props: AnimatedIconProps) => (
  <IconBase motion="beat" {...props}>
    <path d="M4 6 20 18" />
    <path d="M20 6 4 18" />
  </IconBase>
);

/** The alert modal's own "greater than" condition. */
export const GreaterThanIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M6 5 18 12 6 19" />
  </IconBase>
);

/** The alert modal's own "less than" condition. */
export const LessThanIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M18 5 6 12 18 19" />
  </IconBase>
);

/** The script editor's own header button (`</>`) — opens `ScriptEditorPanel`. */
export const CodeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="blink" {...props}>
    <path d="M9 8 4 12 9 16M15 8l5 4-5 4" />
  </IconBase>
);

/** The AI assistant, in the tools rail and on its own panel's header. A four-point star rather than
 *  a robot or a speech bubble: neither of those says "this one reasons about what you are looking
 *  at", and the sparkle is what the whole industry has settled on for that. */
export const SparkleIcon = (props: AnimatedIconProps) => (
  <IconBase motion="beat" {...props}>
    {/* L'étoile à quatre branches de l'assistant, pleine. */}
    <path
      d="M12 2.5c.75 4.6 2.4 6.75 7.5 9.5-5.1 2.75-6.75 4.9-7.5 9.5-.75-4.6-2.4-6.75-7.5-9.5 5.1-2.75 6.75-4.9 7.5-9.5Z"
      fill="currentColor"
      stroke="none"
    />
  </IconBase>
);

/* ── Rich-text toolbar ─────────────────────────────────────────────────────────────────────────
 * Drawn as letterforms rather than as abstract glyphs (a B for bold, an I for italic) because that
 * is the convention every text editor has used for thirty years and the one users already read
 * without a tooltip. They are stroked like every other icon here, which is why the B and the U are
 * outlines rather than a heavy face — a filled letter at 24×24 would be the only solid shape in
 * the whole set. */

/** Gras. */
export const BoldIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <path d="M7.5 5h5a3.5 3.5 0 0 1 0 7h-5z" />
    <path d="M7.5 12h6a3.5 3.5 0 0 1 0 7h-6z" />
  </IconBase>
);

/** Italique. */
export const ItalicIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M10 5h8M6 19h8M14.5 5 9.5 19" />
  </IconBase>
);

/** Souligné. */
export const UnderlineIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M7 4v6a5 5 0 0 0 10 0V4" />
    <path d="M5 20h14" />
  </IconBase>
);

/** Barré. */
export const StrikethroughIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M4 12h16" />
    <path d="M8.5 8.2A3.5 3.5 0 0 1 12 5.5c1.9 0 3.2 1 3.7 2.4" />
    <path d="M15.6 15.9A3.5 3.5 0 0 1 12 18.5c-2 0-3.4-1-3.9-2.5" />
  </IconBase>
);

/** Liste à puces. */
export const BulletListIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="12" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="18" r="1.1" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Liste numérotée. The digits are paths rather than `<text>`: a `<text>` node would pick up the
 *  ambient font and stop matching the other icons the moment the theme's font changes. */
export const OrderedListIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <path d="M3.2 4.6 4.6 4v4.2M3.2 8.2h2.6" strokeWidth={1.4} />
    <path d="M3.2 10.8c0-.6.6-1 1.3-1 .8 0 1.3.5 1.3 1.1 0 1.2-2.6 1.6-2.6 3.3h2.8" strokeWidth={1.4} />
    <path d="M3.3 16.2c.2-.5.7-.8 1.3-.8.8 0 1.3.4 1.3 1s-.5 1-1.2 1c.8 0 1.4.4 1.4 1.1s-.6 1.1-1.5 1.1c-.6 0-1.1-.2-1.4-.7" strokeWidth={1.4} />
  </IconBase>
);

/** Aligner à gauche. */
export const AlignLeftIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M4 6h16M4 11h10M4 16h13M4 21h8" />
  </IconBase>
);

/** Centrer. */
export const AlignCenterIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <path d="M4 6h16M7 11h10M5.5 16h13M8 21h8" />
  </IconBase>
);

/** Aligner à droite. */
export const AlignRightIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M4 6h16M10 11h10M7 16h13M12 21h8" />
  </IconBase>
);

/** Justifier. */
export const AlignJustifyIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <path d="M4 6h16M4 11h16M4 16h16M4 21h16" />
  </IconBase>
);

/** Annuler. */
export const UndoIcon = (props: AnimatedIconProps) => (
  <IconBase motion="spin" {...props}>
    <path d="M4 8h9.5a5.5 5.5 0 0 1 0 11H7" />
    <path d="M7.5 4.5 4 8l3.5 3.5" />
  </IconBase>
);

/** Rétablir. */
export const RedoIcon = (props: AnimatedIconProps) => (
  <IconBase motion="spin" {...props}>
    <path d="M20 8h-9.5a5.5 5.5 0 0 0 0 11H17" />
    <path d="M16.5 4.5 20 8l-3.5 3.5" />
  </IconBase>
);

/** Effacer la mise en forme — un A avec une gomme qui le traverse. */
export const ClearFormatIcon = (props: AnimatedIconProps) => (
  <IconBase motion="shake" {...props}>
    <path d="M5 19 10.5 5h2L18 19" />
    <path d="M7.4 13.5h8.2" />
    <path d="m15 15.5 5 5M20 15.5l-5 5" strokeWidth={1.5} />
  </IconBase>
);

/** Retirer le lien — le maillon cassé de `LinkIcon`. */
export const UnlinkIcon = (props: AnimatedIconProps) => (
  <IconBase motion="shake" {...props}>
    <path d="M9.5 14.5 8 16a3.5 3.5 0 0 1-5-5l1.5-1.5" />
    <path d="M14.5 9.5 16 8a3.5 3.5 0 0 1 5 5l-1.5 1.5" />
    <path d="M12 3.5v2M3.5 12h2M18.5 12h2M12 18.5v2" strokeWidth={1.5} />
  </IconBase>
);

/* ------------------------------------------------------------------------------------------------
 * Jeu de gestion — l'entrepôt, ses flux, ses bâtiments.
 *
 * Ces icônes servent d'abord de boutons de barre d'outils, affichés entre 16 et 24 px par-dessus une
 * scène : chacune est donc construite sur une seule silhouette franche (un bâtiment à grande porte,
 * un camion de profil, un chariot) plutôt que sur des détails qui se fondraient à cette taille. Les
 * traits intérieurs — les lattes d'une porte sectionnelle, le ruban d'un colis — ne sont là que pour
 * lever l'ambiguïté entre deux silhouettes voisines (un colis n'est pas un cube, un entrepôt n'est
 * pas une maison), jamais pour décorer.
 * ------------------------------------------------------------------------------------------------ */

/** Entrepôt — un bâtiment à deux pans, et une grande porte sectionnelle à lattes qui le distingue de
 *  `HomeIcon` au premier coup d'œil. */
export const BuildingWarehouseIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M3.5 20V9.6L12 4.5l8.5 5.1V20" />
    <path d="M2 20h20" />
    <path d="M7.5 20v-7.5h9V20" />
    <path d="M7.5 15h9M7.5 17.5h9" />
  </IconBase>
);

/** Bon de commande — une écritoire à pince et sa liste à puces. */
export const ClipboardListIcon = (props: AnimatedIconProps) => (
  <IconBase motion="tilt" {...props}>
    <path d="M9 4.5H6.5A1.5 1.5 0 0 0 5 6v13.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H15" />
    <rect x="9" y="3" width="6" height="3" rx="1" />
    <path d="M11 10.5h5M11 14h5M11 17.5h3.5" />
    <circle cx="8.2" cy="10.5" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="8.2" cy="14" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="8.2" cy="17.5" r="0.9" fill="currentColor" stroke="none" />
  </IconBase>
);

/** Colis — un carton vu en perspective ; la bande de ruban adhésif sur le dessus est ce qui en fait
 *  un colis plutôt qu'un simple cube. */
export const PackageIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M12 3 20.5 7.5v9L12 21l-8.5-4.5v-9L12 3Z" />
    <path d="M3.5 7.5 12 12l8.5-4.5" />
    <path d="M12 12v9" />
    <path d="m7.75 5.25 8.5 4.5" />
  </IconBase>
);

/** Stocks — trois cartons empilés en pyramide, chacun avec son ruban. */
export const BoxesIcon = (props: AnimatedIconProps) => (
  <IconBase motion="float" {...props}>
    <rect x="3" y="13" width="8" height="7" rx="1" />
    <rect x="13" y="13" width="8" height="7" rx="1" />
    <rect x="8" y="4" width="8" height="7" rx="1" />
    <path d="M7 13v2.5M17 13v2.5M12 4v2.5" />
  </IconBase>
);

/** Énergie — l'éclair. Il bat plutôt qu'il ne tourne : c'est une impulsion. */
export const BoltIcon = (props: AnimatedIconProps) => (
  <IconBase motion="beat" {...props}>
    <path d="M13 2.5 4.5 13.5H11l-1 8 8.5-11H12l1-8Z" />
  </IconBase>
);

/** Entreprise — la mallette, sa poignée et son fermoir. */
export const BriefcaseIcon = (props: AnimatedIconProps) => (
  <IconBase motion="tilt" {...props}>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
    <path d="M3 12.5h7.5M13.5 12.5H21" />
    <rect x="10.5" y="11.2" width="3" height="2.6" rx="0.6" />
  </IconBase>
);

/** Arbre de compétences — une racine en bas qui se ramifie en deux, puis en trois nœuds. Les liens
 *  s'arrêtent au bord des cercles au lieu de passer dessous : des nœuds creux traversés par leurs
 *  traits se liraient comme des perles enfilées, pas comme un arbre. */
export const SkillTreeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="grow" {...props}>
    <circle cx="12" cy="20" r="1.8" />
    <circle cx="7" cy="12.5" r="1.8" />
    <circle cx="17" cy="12.5" r="1.8" />
    <circle cx="4" cy="5" r="1.8" />
    <circle cx="10" cy="5" r="1.8" />
    <circle cx="17" cy="5" r="1.8" />
    <path d="M11 18.5 8 14M13 18.5l3-4.5M6.3 10.8 4.7 6.7M7.7 10.8l1.6-4.1M17 10.7V6.8" />
  </IconBase>
);

/** Statistiques — un repère et trois barres de hauteurs inégales. */
export const BarChartIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M3.5 3.5v17h17" />
    <path d="M8.5 16.5v-4.5M13 16.5V7.5M17.5 16.5V10" strokeWidth={2.4} />
  </IconBase>
);

/** Guide — un livre ouvert, ses deux pages qui retombent vers la reliure. */
export const BookOpenIcon = (props: AnimatedIconProps) => (
  <IconBase motion="float" {...props}>
    <path d="M12 6.5C10.2 5 7.5 4.5 3 4.5v14c4.5 0 7.2.5 9 2 1.8-1.5 4.5-2 9-2v-14c-4.5 0-7.2.5-9 2Z" />
    <path d="M12 6.5v14" />
  </IconBase>
);

/** Tracer un flux — un chemin qui part d'un point, tourne deux fois à angle arrondi et finit en
 *  flèche : l'outil qui dessine un trajet, pas une simple direction (d'où le point de départ, que
 *  `ArrowRightIcon` n'a pas). */
export const ArrowPathIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <circle cx="5" cy="18" r="1.8" />
    <path d="M6.8 18H10a3 3 0 0 0 3-3v-5a3 3 0 0 1 3-3h4.5" />
    <path d="M17.5 4 20.5 7l-3 3" />
  </IconBase>
);

/** Tracer une zone — un carré en pointillés. Les pointillés sont posés à la main (quatre coins, un
 *  tiret au milieu de chaque côté) plutôt que par `stroke-dasharray`, qui tomberait n'importe où
 *  sur les coins et donnerait un carré ébréché à 16 px. */
export const SquareDashedIcon = (props: AnimatedIconProps) => (
  <IconBase motion="blink" {...props}>
    <path d="M4 7.5v-2A1.5 1.5 0 0 1 5.5 4h2" />
    <path d="M16.5 4h2A1.5 1.5 0 0 1 20 5.5v2" />
    <path d="M20 16.5v2a1.5 1.5 0 0 1-1.5 1.5h-2" />
    <path d="M7.5 20h-2A1.5 1.5 0 0 1 4 18.5v-2" />
    <path d="M10.5 4h3M10.5 20h3M4 10.5v3M20 10.5v3" />
  </IconBase>
);

/** Toiture — le toit à deux pans et sa cheminée, les murs à peine esquissés dessous : c'est le toit
 *  qui compte, la maison n'est là que pour qu'on le reconnaisse. */
export const HouseRoofIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M2.5 13 12 5.5l9.5 7.5" />
    <path d="M16 8.3V5h2.5v5.3" />
    <path d="M5.5 11v8.5h13V11" opacity={0.4} />
  </IconBase>
);

/** Parking — le P de la signalisation, dans son carré arrondi. */
export const ParkingIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
    <path d="M9.5 17V7.5H13a3 3 0 0 1 0 6H9.5" />
  </IconBase>
);

/** Camion — un porteur de profil, caisse à gauche, cabine à droite, deux roues. */
export const TruckIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M4.8 17.5H3.5a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v11" />
    <path d="M9 17.5h6.5" />
    <path d="M14.5 9h3.9l3.1 3.9v3.6a1 1 0 0 1-1 1h-.8" />
    <path d="M14.5 12.8h7" />
    <circle cx="7" cy="17.5" r="2" />
    <circle cx="17.5" cy="17.5" r="2" />
  </IconBase>
);

/** Route — deux bas-côtés qui fuient vers l'horizon et une ligne médiane en tirets qui s'allongent
 *  en approchant, pour que la perspective se lise même sans les bords. */
export const RoadIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M9.5 3.5 4 20.5M14.5 3.5 20 20.5" />
    <path d="M12 4v2M12 9.5v3M12 16v4.5" />
  </IconBase>
);

/** Froid — le flocon à six branches. Une seule branche est dessinée avec ses chevrons, puis tournée
 *  de 60° et de 120° : la symétrie est exacte sans six jeux de coordonnées à la main. */
export const SnowflakeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="spin" {...props}>
    <path d="M12 2.5v19M9.5 4 12 6.5 14.5 4M9.5 20l2.5-2.5 2.5 2.5" />
    <path d="M12 2.5v19M9.5 4 12 6.5 14.5 4M9.5 20l2.5-2.5 2.5 2.5" transform="rotate(60 12 12)" />
    <path d="M12 2.5v19M9.5 4 12 6.5 14.5 4M9.5 20l2.5-2.5 2.5 2.5" transform="rotate(120 12 12)" />
  </IconBase>
);

/** Automatisation — une tête de robot : antenne, deux yeux pleins, une bouche, deux oreilles. */
export const RobotIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <rect x="4.5" y="8" width="15" height="11" rx="2.5" />
    <path d="M12 8V5.2" />
    <circle cx="12" cy="4" r="1.2" />
    <circle cx="9" cy="12.8" r="1.3" fill="currentColor" stroke="none" />
    <circle cx="15" cy="12.8" r="1.3" fill="currentColor" stroke="none" />
    <path d="M9.5 16h5M2.5 12v3M21.5 12v3" />
  </IconBase>
);

/** Arbre — un feuillu : une couronne arrondie, le tronc et deux branches qui y montent. */
export const TreeIcon = (props: AnimatedIconProps) => (
  <IconBase motion="sway" {...props}>
    <path d="M8 16.5a4.5 4.5 0 0 1-2.2-8.4A5 5 0 0 1 12 3.5a5 5 0 0 1 6.2 4.6 4.5 4.5 0 0 1-2.2 8.4Z" />
    <path d="M12 21v-8.5M12 15l-2.3-2.2M12 13.8l2-1.9" />
  </IconBase>
);

/** Convoyeur — une bande sans fin sur trois rouleaux, un carton posé dessus. */
export const ConveyorIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <rect x="2.5" y="13" width="19" height="6" rx="3" />
    <circle cx="5.5" cy="16" r="1" />
    <circle cx="12" cy="16" r="1" />
    <circle cx="18.5" cy="16" r="1" />
    <rect x="8" y="6" width="8" height="7" rx="1" />
    <path d="M12 6v2.5" />
  </IconBase>
);

/** Chariot élévateur — de profil : le corps et sa cabine, deux roues, le mât dressé à l'avant et la
 *  fourche qui en part au ras du sol. */
export const ForkliftIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d="M4 17.5h-.5a.5.5 0 0 1-.5-.5v-5.5a1 1 0 0 1 1-1h3.5V5a1 1 0 0 1 1-1h3.2a1 1 0 0 1 .97.76L14.5 10.5v5" />
    <path d="M8 17.5h2.5" />
    <path d="M17 3.5V19h4.5M14.5 12.5H17" />
    <circle cx="6" cy="17.5" r="2" />
    <circle cx="12.5" cy="17.5" r="2" />
  </IconBase>
);

/** Chariot de préparation — le caddie : la poignée, le panier, deux roues. */
export const CartIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M2.5 4h2.2l2.3 11h11l2-8H6.2" />
    <circle cx="8.5" cy="19" r="1.5" />
    <circle cx="17" cy="19" r="1.5" />
  </IconBase>
);

/** Clavier — un rectangle arrondi, trois rangées de touches, la barre d'espace en bas. */
export const KeyboardIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <path d="M6 9.5h.01M9 9.5h.01M12 9.5h.01M15 9.5h.01M18 9.5h.01M7.5 12.5h.01M10.5 12.5h.01M13.5 12.5h.01M16.5 12.5h.01M8 15.5h8" />
  </IconBase>
);

/* Souris des raccourcis : un même corps de souris (molette au milieu), le geste porté par ce qui change — le
   bouton gauche plein pour un clic, doublé d'un second trait pour le double-clic, le droit plein pour le clic
   droit, la molette entre deux flèches, des flèches autour pour le glisser, un arc de minuterie pour l'appui long. */
const MOUSE_BODY = "M12 3a6 6 0 0 1 6 6v6a6 6 0 0 1-12 0V9a6 6 0 0 1 6-6Z";

export const MouseClickIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d={MOUSE_BODY} />
    <path d="M12 3v7H6V9a6 6 0 0 1 6-6Z" fill="currentColor" />
  </IconBase>
);

export const MouseDoubleClickIcon = (props: AnimatedIconProps) => (
  <IconBase motion="beat" {...props}>
    <path d={MOUSE_BODY} />
    <path d="M12 3v7H6V9a6 6 0 0 1 6-6Z" fill="currentColor" />
    <path d="M3 4.5 1.8 3.3M3.6 8H2" />
  </IconBase>
);

export const MouseRightClickIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d={MOUSE_BODY} />
    <path d="M12 3v7h6V9a6 6 0 0 0-6-6Z" fill="currentColor" />
  </IconBase>
);

export const MouseWheelIcon = (props: AnimatedIconProps) => (
  <IconBase motion="bob" {...props}>
    <path d={MOUSE_BODY} />
    <path d="M12 7v4" strokeWidth={2.4} />
    <path d="M19.8 7 21.3 5.5 22.8 7M19.8 17l1.5 1.5 1.5-1.5" />
  </IconBase>
);

export const MouseDragIcon = (props: AnimatedIconProps) => (
  <IconBase motion="slide" {...props}>
    <path d="M12 6a4 4 0 0 1 4 4v4a4 4 0 0 1-8 0v-4a4 4 0 0 1 4-4Z" />
    <path d="M12 6v4.5" />
    <path d="M3.5 12h2M2.5 12l1.5-1.5M2.5 12 4 13.5M20.5 12h-2M21.5 12 20 10.5M21.5 12 20 13.5" />
  </IconBase>
);

export const MouseLongPressIcon = (props: AnimatedIconProps) => (
  <IconBase motion="pulse" {...props}>
    <path d={MOUSE_BODY} />
    <path d="M12 3v7H6V9a6 6 0 0 1 6-6Z" fill="currentColor" />
    <path d="M21 4.5a3 3 0 1 1-3 3" />
  </IconBase>
);
