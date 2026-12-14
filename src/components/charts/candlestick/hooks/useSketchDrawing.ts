import { useEffect, useRef, useState } from "react";
import type React from "react";
import type { ScaleLinear } from "d3";
import type { Candle } from "../interfaces/Candle.interface";
import type { TrendLineDrawing } from "../interfaces/TrendLineDrawing.interface";
import type { DataPoint } from "../interfaces/DataPoint.interface";
import type { DrawingToolType } from "../interfaces/DrawingToolType.interface";
import { allPointsOf, round4 } from "../drawingGeometry";
import { distanceToDrawing, type HitTestContext } from "../drawingHitTest";
import { usesPaneFrame } from "../paneDrawings";
import {
  pickEraseTarget,
  recognizeSketch,
  sketchCandidateToDrawing,
  sketchShapeLabel,
  snapToNearestLevel,
  SKETCH_HOLD_MS,
  SKETCH_HOLD_SLOP_PX,
  SKETCH_HOLD_SLOP_TOUCH_PX,
  type SketchPoint,
  type SketchShapeKind,
} from "../sketchRecognition";

interface MutableRef<T> {
  current: T;
}

export interface UseSketchDrawingArgs {
  /** Prop `sketchDrawing` du graphique, déjà coupée pendant le replay, l'outil « Bougies futures » ou un outil
   *  personnalisé armé. */
  enabled: boolean;
  activeTool: DrawingToolType | null;
  data: Candle[];
  dims: { boundedWidth: number };
  priceHeight: number;
  plotBoundedHeight: number;
  zoomedXScale: ScaleLinear<number, number>;
  zoomedPriceScale: ScaleLinear<number, number>;
  indexForDate: (d: Date) => number;
  dateForIndex: (rawIndex: number) => Date;
  drawings: TrendLineDrawing[];
  visibleDrawings: TrendLineDrawing[];
  commitDrawings: (next: TrendLineDrawing[]) => void;
  drawingIdRef: MutableRef<number>;
  defaultDrawingStyle: { color: string; textColor?: string; strokeWidth: number };
  selectedDrawingId: string | null;
  setSelectedDrawingId: (id: string | null) => void;
  drawingsLocked: boolean;
  pixelYForDrawing: (dr: TrendLineDrawing) => number;
  overlayProjections: { drawing: TrendLineDrawing; mainReference: number; points: { i: number; price: number }[] }[];
  /** Mis à vrai pendant le tracé : d3-zoom cesse de déplacer la vue (voir useD3Zoom `suspendedRef`). */
  zoomSuspendedRef: MutableRef<boolean>;
}

/** Une forme reconnue, déjà convertie en dessin (dates / prix) : Tab passe de l'une à l'autre sans relire l'écran,
 *  même si la vue a bougé entre-temps. */
interface SketchOption {
  kind: SketchShapeKind;
  drawing: TrendLineDrawing;
}

interface SketchTagState {
  drawingId: string;
  options: SketchOption[];
  index: number;
  /** Où le tracé s'est terminé (date / prix) : l'étiquette suit le graphique quand on le déplace. */
  anchor: DataPoint;
  /** Tracé au doigt : l'étiquette parle de toucher, pas des touches Tab / Échap. */
  touch: boolean;
}

/** L'étiquette affichée près du dessin reconnu (nom de la forme, Tab, Échap), en pixels du tracé. */
export interface SketchTag {
  /** Le dessin posé par ce tracé (réglages de style depuis l'étiquette). */
  drawingId: string;
  label: string;
  index: number;
  count: number;
  x: number;
  y: number;
  touch: boolean;
}

interface SketchPress {
  pointerId: number;
  pointerType: string;
  el: Element;
  startClientX: number;
  startClientY: number;
  lastX: number;
  lastY: number;
  timer: number;
  armed: boolean;
  /** Le tracé s'est éloigné de l'appui : un menu contextuel (appui long Android) n'a plus de sens. */
  moved: boolean;
  points: SketchPoint[];
}

/** Les dessins dont un gribouillis peut viser l'intérieur (une forme pleine, pas un trait). */
const AREA_TYPES = new Set(["rectangle", "fibonacci", "ellipse", "triangle", "rotatedRectangle", "zones", "table"]);

/** « Dessiner à main levée » : sans outil armé, un appui maintenu ~1/3 s (presque immobile, souris ou doigt) sur la
 *  zone des prix arme le tracé ; le pointeur dessine alors un trait brut (chemin SVG mis à jour sans rendu React), et
 *  au relâchement le trait est reconnu (sketchRecognition.ts) et remplacé par le vrai dessin, posé par
 *  `commitDrawings` comme tout autre (annulable, sélectionné aussitôt avec sa barre flottante). Un gribouillis serré
 *  sur un dessin l'efface. Tab passe à l'interprétation suivante (Maj + Tab : la précédente), Échap supprime le dessin
 *  tout juste créé.
 *
 *  Un appui bref garde le défilement habituel (d3-zoom) : c'est l'appui maintenu qui arme le tracé. Le glisser déjà
 *  commencé par d3-zoom est alors suspendu (`zoomSuspendedRef`), sans inertie au relâchement. */
export function useSketchDrawing(args: UseSketchDrawingArgs) {
  const argsRef = useRef(args);
  argsRef.current = args;
  const pressRef = useRef<SketchPress | null>(null);
  const listenersRef = useRef<(() => void) | null>(null);
  /** Le trait brut, dessiné directement dans le DOM (voir SketchOverlay). */
  const pathRef = useRef<SVGPathElement | null>(null);
  const [tagState, setTagState] = useState<SketchTagState | null>(null);
  // Appui en cours, pas encore armé : l'anneau de progression sous le pointeur (la seconde avant le dessin).
  const [hold, setHold] = useState<{ x: number; y: number } | null>(null);
  const tagRef = useRef(tagState);
  tagRef.current = tagState;

  function drawPath(points: SketchPoint[]) {
    const path = pathRef.current;
    if (!path) return;
    if (points.length === 0) {
      path.setAttribute("d", "");
      return;
    }
    const [p0, ...rest] = points;
    // Un seul point : un trait de longueur quasi nulle, que l'extrémité ronde rend en point (l'appui est armé).
    path.setAttribute("d", rest.length === 0 ? `M${p0.x} ${p0.y}l0.01 0` : `M${p0.x} ${p0.y}` + rest.map((p) => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(""));
  }

  function end() {
    const press = pressRef.current;
    pressRef.current = null;
    setHold(null);
    if (press) {
      window.clearTimeout(press.timer);
      if (press.armed && press.el.hasPointerCapture?.(press.pointerId)) press.el.releasePointerCapture(press.pointerId);
    }
    listenersRef.current?.();
    listenersRef.current = null;
    argsRef.current.zoomSuspendedRef.current = false;
    drawPath([]);
  }
  useEffect(() => end, []);

  /** Pixel du tracé → date / prix, comme un clic (sans l'aimant : la forme reconnue le remplace). */
  function toData(p: SketchPoint): DataPoint {
    const a = argsRef.current;
    const x = Math.max(0, Math.min(a.dims.boundedWidth, p.x));
    return { x: a.dateForIndex(a.zoomedXScale.invert(x)), y: round4(a.zoomedPriceScale.invert(p.y)) };
  }

  function toPx(p: DataPoint): SketchPoint {
    const a = argsRef.current;
    return { x: a.zoomedXScale(a.indexForDate(p.x) + 0.5), y: a.zoomedPriceScale(p.y) };
  }

  /** Ligne horizontale : le plus haut ou le plus bas d'une mèche des bougies qu'elle traverse, à quelques pixels près. */
  function snapLevel(yPx: number, x0: number, x1: number): number | null {
    const a = argsRef.current;
    const n = a.data.length;
    if (n === 0) return null;
    const i0 = Math.max(0, Math.floor(a.zoomedXScale.invert(x0)));
    const i1 = Math.min(n - 1, Math.ceil(a.zoomedXScale.invert(x1)));
    if (i1 < i0 || i1 - i0 > 5000) return null;
    const levels: { px: number; value: number }[] = [];
    for (let i = i0; i <= i1; i++) {
      const c = a.data[i];
      levels.push({ px: a.zoomedPriceScale(c.high), value: c.high }, { px: a.zoomedPriceScale(c.low), value: c.low });
    }
    return snapToNearestLevel(yPx, levels);
  }

  function buildOption(kind: SketchShapeKind, candidate: Parameters<typeof sketchCandidateToDrawing>[0]): SketchOption | null {
    const a = argsRef.current;
    const drawing = sketchCandidateToDrawing(candidate, {
      id: "",
      style: a.defaultDrawingStyle,
      toData,
      firstDate: a.data[0].date,
      lastDate: a.data[a.data.length - 1].date,
      snapLevel,
    });
    return drawing ? { kind, drawing } : null;
  }

  /** Le dessin que le gribouillis recouvre (verrouillés et comparaisons de symboles exclus). */
  function eraseTarget(stroke: SketchPoint[]): string | null {
    const a = argsRef.current;
    if (a.drawingsLocked) return null;
    const ctx: HitTestContext = {
      dims: a.dims,
      plotBoundedHeight: a.plotBoundedHeight,
      priceHeight: a.priceHeight,
      zoomedXScale: a.zoomedXScale,
      zoomedPriceScale: a.zoomedPriceScale,
      indexForDate: a.indexForDate,
      pixelYForDrawing: a.pixelYForDrawing,
      overlayProjections: a.overlayProjections,
      data: a.data,
    };
    const targets = a.visibleDrawings
      // Le dessin à main levée travaille sur les prix : les dessins des panneaux ne s'y effacent pas.
      .filter((d) => !d.locked && d.lineType !== "symbolOverlay" && !usesPaneFrame(d))
      .map((d) => {
        let bounds: { minX: number; minY: number; maxX: number; maxY: number } | undefined;
        if (d.lineType && AREA_TYPES.has(d.lineType)) {
          const px = allPointsOf(d).map(toPx);
          bounds = {
            minX: Math.min(...px.map((p) => p.x)),
            maxX: Math.max(...px.map((p) => p.x)),
            minY: Math.min(...px.map((p) => p.y)),
            maxY: Math.max(...px.map((p) => p.y)),
          };
        }
        return { id: d.id, distanceAt: (x: number, y: number) => distanceToDrawing(d, x, y, ctx), bounds };
      });
    return pickEraseTarget(stroke, targets);
  }

  /** Le tracé relâché : reconnu, puis remplacé par son dessin (ou un dessin effacé, pour un gribouillis). */
  function apply(points: SketchPoint[], touch: boolean) {
    const a = argsRef.current;
    if (a.data.length === 0) return;
    const candidates = recognizeSketch(points, { priceAxisX: a.dims.boundedWidth });
    if (candidates.length === 0) return;
    if (candidates[0].kind === "erase") {
      const target = eraseTarget(candidates[0].points);
      if (target) {
        a.commitDrawings(a.drawings.filter((d) => d.id !== target));
        a.setSelectedDrawingId(null);
        setTagState(null);
        return;
      }
    }
    const options = candidates
      .filter((c) => c.kind !== "erase")
      .map((c) => buildOption(c.kind, c))
      .filter((o): o is SketchOption => o !== null);
    if (options.length === 0) return;
    const drawing = { ...options[0].drawing, id: `drawing-${a.drawingIdRef.current++}` };
    a.commitDrawings([...a.drawings, drawing]);
    setTagState({ drawingId: drawing.id, options, index: 0, anchor: toData(points[points.length - 1]), touch });
  }

  function arm() {
    const press = pressRef.current;
    setHold(null);
    if (!press) return;
    const a = argsRef.current;
    if (!a.enabled || a.activeTool) {
      end();
      return;
    }
    press.armed = true;
    a.zoomSuspendedRef.current = true;
    try {
      press.el.setPointerCapture(press.pointerId);
    } catch {
      // Pointeur déjà relâché ou jamais capturable : le tracé suit quand même tant qu'il reste sur le graphique.
    }
    press.points = [{ x: press.lastX, y: press.lastY }];
    drawPath(press.points);
    if (press.pointerType === "touch") {
      try {
        navigator.vibrate?.(8);
      } catch {
        // Vibration refusée par le navigateur : sans conséquence.
      }
    }
  }

  /** Appui sur la zone des prix (dans le vide, aucun outil armé) : lance le minuteur de l'appui maintenu. Ne prend
   *  rien au geste : tant que le tracé n'est pas armé, le défilement suit son cours. */
  function beginPress(e: React.PointerEvent<SVGRectElement>) {
    const a = argsRef.current;
    if (tagRef.current) setTagState(null);
    end();
    if (!a.enabled || a.activeTool || a.data.length === 0) return;
    if (e.button !== 0 || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || !e.isPrimary) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (x < 0 || x > a.dims.boundedWidth || y < 0 || y > a.priceHeight) return;
    const press: SketchPress = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      el: e.currentTarget,
      startClientX: e.clientX,
      startClientY: e.clientY,
      lastX: x,
      lastY: y,
      timer: window.setTimeout(arm, SKETCH_HOLD_MS),
      armed: false,
      moved: false,
      points: [],
    };
    pressRef.current = press;
    setHold({ x, y });
    // Relâché hors du graphique, ou geste repris par le navigateur : l'appui s'arrête là.
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId === press.pointerId) finish(ev);
    };
    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId === press.pointerId) end();
    };
    // Appui long du doigt (Android) : le menu contextuel ouvre comme avant tant que le tracé n'a pas bougé ; une fois
    // le tracé parti, il est avalé (sinon le navigateur annulerait le pointeur en plein trait).
    const onContextMenu = (ev: Event) => {
      const p = pressRef.current;
      if (!p) return;
      if (p.armed && p.moved) {
        ev.preventDefault();
        ev.stopPropagation();
      } else end();
    };
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("contextmenu", onContextMenu, true);
    listenersRef.current = () => {
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("contextmenu", onContextMenu, true);
    };
  }

  /** Mouvement du pointeur : avant l'armement, un glisser franc annule l'appui maintenu ; après, il prolonge le trait.
   *  Vrai quand le mouvement appartient au tracé (le survol et le reste ne doivent pas le traiter). */
  function trackMove(e: { clientX: number; clientY: number; pointerId: number }): boolean {
    const press = pressRef.current;
    if (!press || press.pointerId !== e.pointerId) return false;
    const rect = press.el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const slop = press.pointerType === "touch" ? SKETCH_HOLD_SLOP_TOUCH_PX : SKETCH_HOLD_SLOP_PX;
    const fromStart = Math.hypot(e.clientX - press.startClientX, e.clientY - press.startClientY);
    if (!press.armed) {
      if (fromStart > slop) end();
      else {
        press.lastX = x;
        press.lastY = y;
      }
      return false;
    }
    const last = press.points[press.points.length - 1];
    if (!last || Math.hypot(x - last.x, y - last.y) >= 2) {
      press.points.push({ x, y });
      if (fromStart > slop) press.moved = true;
      drawPath(press.points);
    }
    return true;
  }

  /** Relâchement : vrai si un tracé armé vient d'être reconnu (le `click` qui suit ne doit rien faire). */
  function finish(e: { clientX: number; clientY: number; pointerId: number }): boolean {
    const press = pressRef.current;
    if (!press || press.pointerId !== e.pointerId) return false;
    if (press.armed) trackMove(e);
    const { armed, points, pointerType } = press;
    end();
    if (!armed) return false;
    apply(points, pointerType === "touch");
    return true;
  }

  // L'étiquette disparaît quand le dessin reconnu n'est plus sélectionné ou n'existe plus (annulé, effacé…).
  useEffect(() => {
    if (!tagState) return;
    if (args.selectedDrawingId !== tagState.drawingId || !args.drawings.some((d) => d.id === tagState.drawingId)) setTagState(null);
  }, [tagState, args.selectedDrawingId, args.drawings]);

  /** Remplace le dessin reconnu par l'interprétation suivante (`step` 1) ou précédente (-1). */
  function cycle(step: 1 | -1) {
    const cur = tagRef.current;
    if (!cur || cur.options.length < 2) return;
    const a = argsRef.current;
    const n = cur.options.length;
    const index = (cur.index + step + n) % n;
    // L'autre interprétation garde la couleur, l'épaisseur et le style choisis dans l'étiquette.
    const prev = a.drawings.find((d) => d.id === cur.drawingId);
    const style = prev ? { ...(prev.color ? { color: prev.color } : {}), ...(prev.strokeWidth ? { strokeWidth: prev.strokeWidth } : {}), ...(prev.lineStyle ? { lineStyle: prev.lineStyle } : {}) } : {};
    const drawing = { ...cur.options[index].drawing, ...style, id: `drawing-${a.drawingIdRef.current++}` };
    a.commitDrawings([...a.drawings.filter((d) => d.id !== cur.drawingId), drawing]);
    setTagState({ ...cur, drawingId: drawing.id, index });
  }

  // Tab : l'interprétation suivante (Maj + Tab : la précédente) ; Échap : le dessin tout juste créé est supprimé.
  // En capture sur la fenêtre, pour passer avant les raccourcis du graphique (Échap y désélectionne seulement).
  useEffect(() => {
    if (!tagState) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true'], [role='dialog']")) return;
      const cur = tagRef.current;
      if (!cur) return;
      const a = argsRef.current;
      if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) {
        if (cur.options.length < 2) return;
        e.preventDefault();
        e.stopPropagation();
        cycle(e.shiftKey ? -1 : 1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        a.commitDrawings(a.drawings.filter((d) => d.id !== cur.drawingId));
        a.setSelectedDrawingId(null);
        setTagState(null);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [tagState]);

  let tag: SketchTag | null = null;
  if (tagState) {
    const p = toPx(tagState.anchor);
    tag = {
      drawingId: tagState.drawingId,
      label: sketchShapeLabel(tagState.options[tagState.index].kind),
      index: tagState.index,
      count: tagState.options.length,
      x: Math.max(0, Math.min(args.dims.boundedWidth - 8, p.x + 10)),
      y: Math.max(0, Math.min(args.priceHeight - 28, p.y + 10)),
      touch: tagState.touch,
    };
  }

  return {
    beginPress,
    trackMove,
    finish,
    cancel: end,
    /** Vrai pendant un tracé armé. */
    isSketching: () => pressRef.current?.armed === true,
    pathRef,
    tag,
    /** Appui en cours avant l'armement : position de l'anneau de progression (px du tracé), sinon null. */
    hold,
    /** L'interprétation suivante (clic ou toucher sur l'étiquette, comme Tab). */
    cycleSketch: () => cycle(1),
  };
}
