import { useEffect, useRef, type RefObject } from "react";
import {
  PAN_INERTIA,
  PanVelocityTracker,
  WHEEL_ZOOM_SMOOTHING_MS,
  prefersReducedMotion,
  startPanInertia,
  type PanInertiaHandle,
} from "../charts/internal/panInertia";

/**
 * Défilement avec inertie des zones qui défilent (`overflow: auto`) qu'on glisse à la souris : la bande des onglets du
 * graphique, la barre d'outils au-dessus, le tableau Tendance MTF, les fichiers d'un script. Le même ressenti que le
 * déplacement du graphique lui-même, avec les mêmes réglages (`PAN_INERTIA`, `panInertia.ts`) :
 *
 * - glisser puis lâcher : la zone continue sur sa lancée (vitesse mesurée sur les ~100 dernières ms du geste), ralentit
 *   (décroissance exponentielle) et s'arrête sous une vitesse minimale ;
 * - molette à crans : la zone rejoint sa nouvelle position en douceur au lieu de sauter ; les petits pas d'un pavé
 *   tactile (déjà fins et déjà animés par le système) passent tels quels ;
 * - les bords arrêtent net : pas de dépassement ni de rebond dessiné, la position reste dans [0, max] ;
 * - le doigt garde le défilement natif du navigateur et son inertie (on ne fait rien au toucher) ;
 * - `prefers-reduced-motion: reduce` : tout est instantané, comme avant.
 *
 * La position est tenue en nombre à virgule (le navigateur arrondit `scrollLeft`), sans quoi les derniers pas, plus
 * petits qu'un pixel, seraient perdus et l'inertie croirait avoir touché un bord. Les fondus des bords suivent tout seuls :
 * chaque image écrit `scrollLeft` / `scrollTop`, ce qui émet l'évènement `scroll` qu'ils écoutent.
 */

export interface ScrollAxes {
  x: boolean;
  y: boolean;
}

/** Cran de molette : au-delà de ce pas (px), le défilement est animé ; en deçà (pavé tactile), il est direct. */
export const WHEEL_SMOOTH_MIN_STEP = 50;
/** Hauteur d'une « ligne » de molette (`deltaMode` 1, Firefox), en px. */
export const WHEEL_LINE_PX = 40;
/** Constante de temps avec laquelle la zone rejoint la position visée par la molette (la même que le zoom du graphique). */
export const WHEEL_SCROLL_SMOOTHING_MS = WHEEL_ZOOM_SMOOTHING_MS;
/** Une animation qui avance encore d'au moins ce pas (px par image) est « en mouvement » : l'appui qui l'arrête n'est
 *  pas un clic (comme au doigt sur un téléphone : toucher une liste qui glisse l'arrête sans rien ouvrir). */
export const SCROLL_STOP_TAP_MIN_STEP = 1;

/** Position gardée dans la zone défilable : jamais avant le début ni après la fin. */
export function clampScroll(pos: number, max: number): number {
  return Math.min(Math.max(0, max), Math.max(0, pos));
}

/** Part du chemin restant parcourue en `dt` ms par un suivi exponentiel de constante `tau` (indépendant du rythme des
 *  images : deux images de 8 ms font le même chemin qu'une de 16 ms). */
export function smoothingFactor(dt: number, tau: number = WHEEL_SCROLL_SMOOTHING_MS): number {
  if (!(dt > 0)) return 0;
  if (!(tau > 0)) return 1;
  return 1 - Math.exp(-dt / tau);
}

/** Distance totale que parcourt un lancer à la vitesse `v` (px/ms) avant de s'arrêter, réglages du graphique : la
 *  vitesse est plafonnée puis décroît en e^(−t/τ), pendant au plus `maxDurationMs`. */
export function glideDistance(v: number): number {
  const speed = Math.min(Math.abs(v), PAN_INERTIA.maxSpeed);
  if (speed < PAN_INERTIA.minSpeed) return 0;
  const tau = PAN_INERTIA.timeConstantMs;
  // Arrêt à la vitesse d'arrêt ou à la durée maximale, au premier des deux.
  const tStop = Math.min(PAN_INERTIA.maxDurationMs, tau * Math.log(speed / PAN_INERTIA.stopSpeed));
  return Math.sign(v) * speed * tau * (1 - Math.exp(-tStop / tau));
}

/** Pas d'une molette en px (Firefox compte en lignes ou en pages). */
export function wheelDeltaPx(delta: number, deltaMode: number, pageSize: number): number {
  if (deltaMode === 1) return delta * WHEEL_LINE_PX;
  if (deltaMode === 2) return delta * pageSize;
  return delta;
}

/** Molette à crans (à animer) ou pavé tactile (pas fins, déjà lissés par le système : à appliquer tels quels). */
export function isNotchedWheel(e: { deltaMode: number; deltaX: number; deltaY: number }): boolean {
  if (e.deltaMode !== 0) return true;
  return Math.max(Math.abs(e.deltaX), Math.abs(e.deltaY)) >= WHEEL_SMOOTH_MIN_STEP;
}

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

/** Au-delà de ce silence (ms) entre deux évènements de molette, le suivant commence un nouveau geste. */
export const WHEEL_GESTURE_GAP_MS = 120;

/**
 * Molette à crans ou pavé tactile, jugé sur tout le geste et pas évènement par évènement : un pavé tactile commence
 * toujours par de petits pas, puis son élan (produit par le système) peut en envoyer de grands, qui dépasseraient le
 * seuil d'un cran. Un geste commencé en petits pas reste « pavé tactile » jusqu'au bout (aucun lissage ajouté à une
 * inertie qui existe déjà) ; un geste de crans qui reçoit un petit pas bascule aussi en pavé tactile.
 */
export class WheelKindTracker {
  private lastAt = Number.NEGATIVE_INFINITY;
  private fine = false;

  /** Vrai : cran de molette, à animer ; faux : pas fin d'un pavé tactile (ou d'une molette libre), à laisser tel quel. */
  notched(e: { deltaMode: number; deltaX: number; deltaY: number }, t: number = now()): boolean {
    const continuing = t - this.lastAt < WHEEL_GESTURE_GAP_MS;
    this.lastAt = t;
    const step = isNotchedWheel(e);
    if (!continuing) this.fine = !step;
    else if (!step) this.fine = true;
    return !this.fine;
  }
}

/**
 * Les trois mouvements d'une zone qui défile — suivre un glisser, le prolonger par l'inertie, animer la molette — sur
 * un élément donné. Sans React : les appelants branchent leurs propres évènements (pointeur sur l'élément ou sur la
 * fenêtre, seuils de clic…) et appellent `beginDrag` / `drag` / `endDrag`, `wheel`, `pressed`.
 */
/** Les moteurs de chaque élément, pour qu'un autre geste (glisser la barre de défilement dessinée par-dessus la page,
 *  `installOverlayScrollbars`) puisse arrêter une animation en cours sans connaître la zone qui l'a lancée. */
const enginesByElement = new WeakMap<Element, Set<InertialScroller>>();

/** Arrête net l'inertie et l'animation de la molette en cours sur `el` (toutes les zones qui l'animent). */
export function interruptInertialScroll(el: Element): void {
  const set = enginesByElement.get(el);
  if (set) for (const s of set) s.stop();
}

export class InertialScroller {
  private readonly tracker = new PanVelocityTracker();
  private glide: PanInertiaHandle | null = null;
  private wheelFrame = 0;
  private wheelTarget: { left: number; top: number } | null = null;
  private wheelLast = 0;
  /** Position en virgule flottante et ce qui a été écrit en dernier (pour voir si quelqu'un d'autre a fait défiler). */
  private pos = { left: 0, top: 0 };
  private written = { left: Number.NaN, top: Number.NaN };
  private origin: { x: number; y: number; left: number; top: number } | null = null;
  private lastMovedAt = Number.NEGATIVE_INFINITY;

  /** L'élément qui défile. */
  get element(): HTMLElement {
    return this.el;
  }

  constructor(
    private readonly el: HTMLElement,
    /** Les sens dans lesquels la zone peut défiler (par défaut : ceux où son contenu dépasse). */
    private readonly axes: () => ScrollAxes = () => ({ x: el.scrollWidth - el.clientWidth > 1, y: el.scrollHeight - el.clientHeight > 1 }),
  ) {
    let set = enginesByElement.get(el);
    if (!set) enginesByElement.set(el, (set = new Set()));
    set.add(this);
  }

  private max() {
    return { left: Math.max(0, this.el.scrollWidth - this.el.clientWidth), top: Math.max(0, this.el.scrollHeight - this.el.clientHeight) };
  }

  /** Reprend la position réelle de l'élément, sauf si c'est la nôtre (arrondie par le navigateur). */
  private sync() {
    const { scrollLeft, scrollTop } = this.el;
    if (!(Math.abs(scrollLeft - this.written.left) <= 1)) this.pos.left = this.written.left = scrollLeft;
    if (!(Math.abs(scrollTop - this.written.top) <= 1)) this.pos.top = this.written.top = scrollTop;
  }

  /** Écrit une position (déjà bornée) et rend ce qui a vraiment bougé. */
  private write(left: number, top: number): { dx: number; dy: number } {
    const dx = left - this.pos.left;
    const dy = top - this.pos.top;
    this.pos = { left, top };
    if (dx) this.el.scrollLeft = this.written.left = left;
    if (dy) this.el.scrollTop = this.written.top = top;
    if (Math.hypot(dx, dy) >= SCROLL_STOP_TAP_MIN_STEP) this.lastMovedAt = now();
    return { dx, dy };
  }

  /** Arrête l'inertie et l'animation de la molette, là où elles en sont. */
  stop(): void {
    this.glide?.cancel();
    this.glide = null;
    if (this.wheelFrame) window.cancelAnimationFrame(this.wheelFrame);
    this.wheelFrame = 0;
    this.wheelTarget = null;
  }

  /** Un appui sur la zone : arrête tout mouvement et dit si elle glissait encore franchement à cet instant (le clic qui
   *  suit doit alors être avalé : on a touché pour arrêter, pas pour choisir). */
  pressed(): boolean {
    const moving = now() - this.lastMovedAt < 50;
    this.stop();
    return moving;
  }

  beginDrag(clientX: number, clientY: number): void {
    this.stop();
    this.sync();
    this.origin = { x: clientX, y: clientY, left: this.pos.left, top: this.pos.top };
    this.tracker.reset();
    this.tracker.push(clientX, clientY);
  }

  /** Le contenu suit le pointeur (bordé aux extrémités). */
  drag(clientX: number, clientY: number): void {
    const o = this.origin;
    if (!o) return;
    this.tracker.push(clientX, clientY);
    const axes = this.axes();
    const max = this.max();
    this.write(
      axes.x ? clampScroll(o.left - (clientX - o.x), max.left) : this.pos.left,
      axes.y ? clampScroll(o.top - (clientY - o.y), max.top) : this.pos.top,
    );
  }

  /** Fin du glisser : lance l'inertie si le geste était encore rapide au relâchement. Rend vrai si elle part. */
  endDrag(): boolean {
    if (!this.origin) return false;
    this.origin = null;
    const velocity = this.tracker.release();
    if (!velocity) return false;
    const axes = this.axes();
    const v = { vx: axes.x ? velocity.vx : 0, vy: axes.y ? velocity.vy : 0 };
    if (!v.vx && !v.vy) return false;
    this.glide = startPanInertia(v, (dx, dy) => {
      // Le doigt va à droite, le contenu aussi : la position de défilement recule.
      this.sync();
      const max = this.max();
      const moved = this.write(clampScroll(this.pos.left - dx, max.left), clampScroll(this.pos.top - dy, max.top));
      return { dx: -moved.dx, dy: -moved.dy };
    }, { onEnd: () => { this.glide = null; } });
    return this.glide !== null;
  }

  /** Défilement à la molette : animé vers la position visée (crans), direct pour les pas fins d'un pavé tactile ou sous
   *  `prefers-reduced-motion`. Les crans successifs s'additionnent à la position visée, pas à la position affichée. */
  wheel(dx: number, dy: number, smooth = true): void {
    this.glide?.cancel();
    this.glide = null;
    const max = this.max();
    if (!smooth || prefersReducedMotion() || typeof window === "undefined" || typeof window.requestAnimationFrame !== "function") {
      if (this.wheelFrame) window.cancelAnimationFrame(this.wheelFrame);
      this.wheelFrame = 0;
      const base = this.wheelTarget;
      this.wheelTarget = null;
      this.sync();
      this.write(clampScroll((base?.left ?? this.pos.left) + dx, max.left), clampScroll((base?.top ?? this.pos.top) + dy, max.top));
      return;
    }
    if (!this.wheelTarget) {
      this.sync();
      this.wheelTarget = { left: this.pos.left, top: this.pos.top };
    }
    this.wheelTarget = { left: clampScroll(this.wheelTarget.left + dx, max.left), top: clampScroll(this.wheelTarget.top + dy, max.top) };
    if (this.wheelFrame) return;
    this.wheelLast = now();
    const tick = () => {
      const target = this.wheelTarget;
      if (!target) return;
      // Quelqu'un d'autre a fait défiler la zone (onglet actif ramené à l'écran, barre de défilement) : on s'efface.
      if (Math.abs(this.el.scrollLeft - this.written.left) > 2 || Math.abs(this.el.scrollTop - this.written.top) > 2) {
        this.stop();
        return;
      }
      const t = now();
      const k = smoothingFactor(t - this.wheelLast);
      this.wheelLast = t;
      let left = this.pos.left + (target.left - this.pos.left) * k;
      let top = this.pos.top + (target.top - this.pos.top) * k;
      if (Math.abs(target.left - left) < 0.5) left = target.left;
      if (Math.abs(target.top - top) < 0.5) top = target.top;
      this.write(left, top);
      if (left === target.left && top === target.top) {
        this.wheelFrame = 0;
        this.wheelTarget = null;
        return;
      }
      this.wheelFrame = window.requestAnimationFrame(tick);
    };
    this.sync();
    this.wheelFrame = window.requestAnimationFrame(tick);
  }

  destroy(): void {
    this.stop();
    this.origin = null;
    enginesByElement.get(this.el)?.delete(this);
  }
}

/**
 * Un `InertialScroller` attaché à l'élément de `ref` pour la vie du composant (arrêté au démontage). Pour les zones qui
 * branchent leurs évènements en props React ; `useDragPan` (onglets, tableau Tendance MTF) l'utilise déjà.
 */
export function useInertialScroll(ref: RefObject<HTMLElement | null>): () => InertialScroller | null {
  const scroller = useRef<{ el: HTMLElement; s: InertialScroller } | null>(null);
  useEffect(() => () => {
    scroller.current?.s.destroy();
    scroller.current = null;
  }, []);
  return () => {
    const el = ref.current;
    if (!el) return null;
    if (scroller.current?.el !== el) {
      scroller.current?.s.destroy();
      scroller.current = { el, s: new InertialScroller(el) };
    }
    return scroller.current.s;
  };
}
