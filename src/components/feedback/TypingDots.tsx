import type { CSSProperties } from "react";
import "./TypingDots.css";

export interface TypingDotsProps {
  /** Diamètre d'un point, en pixels (6 par défaut). */
  size?: number;
  /** Texte lu par les lecteurs d'écran (« Marie écrit un message »). Sans lui, les points sont décoratifs. */
  label?: string;
  /** `bubble` : dans une petite bulle teintée (fil de discussion) ; `badge` : pastille posée dans le coin haut droit
   *  d'un bouton (le parent doit être en `position: relative`). Par défaut, les points seuls. */
  variant?: "plain" | "bubble" | "badge";
  className?: string;
}

/**
 * Trois points qui ondulent : quelqu'un est en train d'écrire. Chacun monte et redescend avec un léger décalage ;
 * points fixes quand le système demande moins d'animations (`prefers-reduced-motion`). Couleur du texte du parent
 * (`currentColor`), atténuée par défaut.
 */
export function TypingDots({ size = 6, label, variant = "plain", className }: TypingDotsProps) {
  return (
    <span
      className={["lq-typing-dots", variant !== "plain" && `lq-typing-dots--${variant}`, className].filter(Boolean).join(" ")}
      style={{ "--lq-typing-dot": `${size}px` } as CSSProperties}
      {...(label ? { role: "status", "aria-label": label } : { "aria-hidden": true })}
    >
      <i className="lq-typing-dots__dot" />
      <i className="lq-typing-dots__dot" />
      <i className="lq-typing-dots__dot" />
    </span>
  );
}
