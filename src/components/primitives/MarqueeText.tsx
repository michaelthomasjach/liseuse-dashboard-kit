import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import "./MarqueeText.css";

/** Vitesse du défilement (px/s) et pause à chaque extrémité (ms). */
export const MARQUEE_SPEED = 35;
export const MARQUEE_PAUSE_MS = 1500;
/** Reprise après un toucher (ms) : le temps de lire ce que le doigt a arrêté. */
const TOUCH_RESUME_MS = 2500;

function reducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Texte qui défile quand il déborde de sa zone : aller-retour lent (MARQUEE_SPEED px/s), pause MARQUEE_PAUSE_MS à chaque
 * bout, en pause au survol et au toucher. Le débordement est suivi par ResizeObserver (zone et contenu) ; quand le
 * contenu change de largeur (valeurs qui suivent le curseur), l'animation garde sa position dans le cycle au lieu de
 * repartir de zéro. Sans débordement : rien ne bouge. `prefers-reduced-motion` : pas d'animation, texte coupé en fondu.
 * Renvoie `overflowing` pour que l'appelant ajoute ses propres classes.
 */
export function useMarquee(outerRef: RefObject<HTMLElement | null>, innerRef: RefObject<HTMLElement | null>): { overflowing: boolean } {
  const [overflowing, setOverflowing] = useState(false);
  const anim = useRef<Animation | null>(null);
  const dist = useRef(0);
  const holds = useRef(0);

  useEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    const stop = () => {
      anim.current?.cancel();
      anim.current = null;
      dist.current = 0;
    };
    const update = () => {
      const d = Math.ceil(inner.scrollWidth - outer.clientWidth);
      const over = d > 1;
      setOverflowing((p) => (p === over ? p : over));
      if (!over || reducedMotion() || typeof inner.animate !== "function") {
        stop();
        return;
      }
      // Petits écarts (valeurs qui changent d'un chiffre) : on garde l'animation telle quelle.
      if (anim.current && Math.abs(d - dist.current) < 2) return;
      dist.current = d;
      const travel = (d / MARQUEE_SPEED) * 1000;
      const total = 2 * travel + 2 * MARQUEE_PAUSE_MS;
      const a = MARQUEE_PAUSE_MS / total;
      const b = (MARQUEE_PAUSE_MS + travel) / total;
      const c = (2 * MARQUEE_PAUSE_MS + travel) / total;
      const frames: Keyframe[] = [
        { transform: "translateX(0)", offset: 0 },
        { transform: "translateX(0)", offset: a },
        { transform: `translateX(${-d}px)`, offset: b },
        { transform: `translateX(${-d}px)`, offset: c },
        { transform: "translateX(0)", offset: 1 },
      ];
      const prev = anim.current;
      if (prev && prev.effect instanceof KeyframeEffect) {
        // Même phase du cycle avec la nouvelle durée : pas de retour au début.
        const timing = prev.effect.getComputedTiming();
        const progress = typeof timing.progress === "number" ? timing.progress : 0;
        prev.effect.setKeyframes(frames);
        prev.effect.updateTiming({ duration: total });
        prev.currentTime = progress * total;
        return;
      }
      anim.current = inner.animate(frames, { duration: total, iterations: Infinity, easing: "linear" });
      if (holds.current > 0) anim.current.pause();
    };
    update();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(outer);
    ro?.observe(inner);
    return () => {
      ro?.disconnect();
      stop();
    };
  }, [outerRef, innerRef]);

  // Pause au survol (souris) et au toucher (reprise un peu après avoir levé le doigt).
  useEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hold = () => {
      clearTimeout(timer);
      holds.current = 1;
      anim.current?.pause();
    };
    const release = (delay: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        holds.current = 0;
        anim.current?.play();
      }, delay);
    };
    const enter = (e: PointerEvent) => {
      if (e.pointerType === "mouse") hold();
    };
    const leave = (e: PointerEvent) => {
      if (e.pointerType === "mouse") release(0);
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") hold();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") release(TOUCH_RESUME_MS);
    };
    outer.addEventListener("pointerenter", enter);
    outer.addEventListener("pointerleave", leave);
    outer.addEventListener("pointerdown", down);
    outer.addEventListener("pointerup", up);
    outer.addEventListener("pointercancel", up);
    return () => {
      clearTimeout(timer);
      outer.removeEventListener("pointerenter", enter);
      outer.removeEventListener("pointerleave", leave);
      outer.removeEventListener("pointerdown", down);
      outer.removeEventListener("pointerup", up);
      outer.removeEventListener("pointercancel", up);
    };
  }, [outerRef]);

  return { overflowing };
}

export interface MarqueeTextProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  title?: string;
}

/** Zone d'une ligne qui prend la place qu'on lui laisse (flex 0 1 auto) et fait défiler son contenu s'il déborde
 *  (voir `useMarquee`). Les enfants restent cliquables. */
export function MarqueeText({ children, className, style, title }: MarqueeTextProps) {
  const outer = useRef<HTMLSpanElement>(null);
  const inner = useRef<HTMLSpanElement>(null);
  const { overflowing } = useMarquee(outer, inner);
  return (
    <span ref={outer} className={["lq-marquee", overflowing && "lq-marquee--overflow", className].filter(Boolean).join(" ")} style={style} title={title}>
      <span ref={inner} className="lq-marquee__track">
        {children}
      </span>
    </span>
  );
}
