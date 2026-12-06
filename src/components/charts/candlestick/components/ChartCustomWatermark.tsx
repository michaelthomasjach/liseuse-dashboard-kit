import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Button } from "../../../primitives/Button";
import { resolveCustomWatermark } from "../customWatermark";
import type { ChartCustomWatermark as ChartCustomWatermarkValue } from "../interfaces/ChartCustomWatermark.interface";
import "./ChartCustomWatermark.css";
import { uiText } from "../uiText";

type Part = "text" | "image";

export interface ChartCustomWatermarkProps {
  watermark: ChartCustomWatermarkValue;
  /** Panneau des prix, en pixels dans `.lq-chart__plot`. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Mode « Positionner sur le graphique » : le texte et l'image se déplacent à la souris (ou au doigt). */
  positioning: boolean;
  /** Fin d'un glissé : la nouvelle position (centre, en fraction du panneau des prix). */
  onMove: (part: Part, x: number, y: number) => void;
  onResetPosition: () => void;
  /** « Terminer » (ou Échap) : sortie du mode de placement. */
  onDone: () => void;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const pct = (v: number) => `${Math.round(v * 100)} %`;

/**
 * Filigrane personnalisé (texte et / ou image) au fond du panneau des prix, derrière le canevas. En mode de placement,
 * il passe au-dessus du graphique : chaque élément se prend et se pose où l'on veut, un bandeau en haut rappelle quoi
 * faire et propose « Réinitialiser la position » et « Terminer ».
 */
export function ChartCustomWatermark({ watermark, left, top, width, height, positioning, onMove, onResetPosition, onDone }: ChartCustomWatermarkProps) {
  const r = resolveCustomWatermark(watermark);
  const layerRef = useRef<HTMLDivElement>(null);
  // Glissé en cours : l'élément, l'écart entre le pointeur et son centre, et la position suivie en direct.
  const [drag, setDrag] = useState<{ part: Part; dx: number; dy: number; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!positioning) {
      setDrag(null);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onDone();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [positioning, onDone]);

  if (width <= 0 || height <= 0) return null;
  if (!positioning && !(r.visible && (r.hasText || r.hasImage))) return null;

  const posOf = (part: Part) => (drag?.part === part ? { x: drag.x, y: drag.y } : part === "text" ? r.textPos : r.imagePos);

  const startDrag = (part: Part) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!positioning || e.button !== 0) return;
    const layer = layerRef.current?.getBoundingClientRect();
    if (!layer) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = part === "text" ? r.textPos : r.imagePos;
    const cx = layer.left + p.x * layer.width;
    const cy = layer.top + p.y * layer.height;
    setDrag({ part, dx: e.clientX - cx, dy: e.clientY - cy, x: p.x, y: p.y });
  };
  const moveDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const layer = layerRef.current?.getBoundingClientRect();
    if (!layer) return;
    e.preventDefault();
    setDrag({ ...drag, x: clamp01((e.clientX - drag.dx - layer.left) / layer.width), y: clamp01((e.clientY - drag.dy - layer.top) / layer.height) });
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    onMove(drag.part, Math.round(drag.x * 1000) / 1000, Math.round(drag.y * 1000) / 1000);
    setDrag(null);
  };
  // Flèches du clavier sur l'élément focalisé : 1 % (10 % avec Maj).
  const nudge = (part: Part) => (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    const p = posOf(part);
    onMove(part, Math.round(clamp01(p.x + d[0]!) * 1000) / 1000, Math.round(clamp01(p.y + d[1]!) * 1000) / 1000);
  };

  const showText = r.hasText && (r.visible || positioning);
  const showImage = r.hasImage && (r.visible || positioning);
  const itemProps = (part: Part, label: string) =>
    positioning
      ? {
          role: "button",
          tabIndex: 0,
          "aria-label": uiText(`${label} : glisser pour déplacer (flèches du clavier : 1 %, Maj : 10 %)`, `${label}: drag to move (arrow keys: 1 %, Shift: 10 %)`, `${label}: arrastrar para mover (flechas del teclado: 1 %, Mayús: 10 %)`),
          onPointerDown: startDrag(part),
          onPointerMove: moveDrag,
          onPointerUp: endDrag,
          onPointerCancel: endDrag,
          onKeyDown: nudge(part),
        }
      : {};
  const itemClass = (part: Part) =>
    ["lq-chart__custom-watermark-item", positioning && "lq-chart__custom-watermark-item--draggable", drag?.part === part && "lq-chart__custom-watermark-item--dragging"].filter(Boolean).join(" ");

  const textPos = posOf("text");
  const imagePos = posOf("image");
  const hint = drag
    ? uiText(`Relâchez pour poser ${drag.part === "text" ? "le texte" : "l'image"} · ${pct(drag.x)} · ${pct(drag.y)}`, `Release to drop the ${drag.part === "text" ? "text" : "image"} · ${pct(drag.x)} · ${pct(drag.y)}`, `Suelta para colocar ${drag.part === "text" ? "el texto" : "la imagen"} · ${pct(drag.x)} · ${pct(drag.y)}`)
    : r.hasText || r.hasImage
      ? r.hasText && r.hasImage
        ? uiText("Faites glisser le texte ou l'image pour placer le filigrane", "Drag the text or the image to place the watermark", "Arrastra el texto o la imagen para colocar la marca de agua")
        : uiText(`Faites glisser ${r.hasText ? "le texte" : "l'image"} pour placer le filigrane`, `Drag the ${r.hasText ? "text" : "image"} to place the watermark`, `Arrastra ${r.hasText ? "el texto" : "la imagen"} para colocar la marca de agua`)
      : uiText("Ajoutez un texte ou une image dans Paramètres système → Filigrane", "Add a text or an image in System settings → Watermark", "Añade un texto o una imagen en Ajustes del sistema → Marca de agua");

  return (
    <div
      ref={layerRef}
      className={["lq-chart__custom-watermark", positioning && "lq-chart__custom-watermark--positioning", drag && "lq-chart__custom-watermark--dragging"].filter(Boolean).join(" ")}
      aria-hidden={positioning ? undefined : true}
      style={{ left, top, width, height }}
    >
      {showImage && (
        <div className={itemClass("image")} style={{ left: `${imagePos.x * 100}%`, top: `${imagePos.y * 100}%` }} {...itemProps("image", uiText("Image du filigrane", "Watermark image", "Imagen de la marca de agua"))}>
          <img className="lq-chart__custom-watermark-image" src={r.image} alt="" draggable={false} style={{ width: Math.min(r.imageSize, width), opacity: r.imageOpacity }} />
        </div>
      )}
      {showText && (
        <div className={itemClass("text")} style={{ left: `${textPos.x * 100}%`, top: `${textPos.y * 100}%` }} {...itemProps("text", uiText("Texte du filigrane", "Watermark text", "Texto de la marca de agua"))}>
          <span
            className="lq-chart__custom-watermark-text"
            style={{ fontSize: r.textSize, fontWeight: r.textBold ? 800 : 400, opacity: r.textOpacity, ...(r.textColor ? { color: r.textColor } : {}) }}
          >
            {r.text}
          </span>
        </div>
      )}
      {positioning && (
        <div className="lq-chart__custom-watermark-hint" role="status">
          <span className="lq-chart__custom-watermark-hint-text">{hint}</span>
          {!drag && (
            <>
              <Button variant="ghost" onClick={onResetPosition}>
                {uiText("Réinitialiser la position", "Reset position", "Restablecer la posición")}
              </Button>
              <Button tone="primary" onClick={onDone}>
                {uiText("Terminer", "Done", "Terminar")}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
