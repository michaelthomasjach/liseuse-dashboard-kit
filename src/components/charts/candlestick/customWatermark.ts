import type { ChartCustomWatermark } from "./interfaces/ChartCustomWatermark.interface";
import { uiText } from "./uiText";

/** Bornes et valeurs par défaut du filigrane personnalisé (voir `ChartCustomWatermark`). */
export const CUSTOM_WATERMARK_LIMITS = {
  textSize: { min: 10, max: 200, default: 48 },
  imageSize: { min: 20, max: 600, default: 160 },
  textOpacity: { default: 0.15 },
  imageOpacity: { default: 0.2 },
  textMaxLength: 80,
} as const;

/** Image enregistrée : côté le plus long et poids au plus (le réglage part dans les réglages du compte). */
export const CUSTOM_WATERMARK_IMAGE_MAX_SIDE = 800;
export const CUSTOM_WATERMARK_IMAGE_MAX_BYTES = 150_000;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Le filigrane avec toutes ses valeurs (défauts compris), bornées. */
export interface ResolvedCustomWatermark {
  visible: boolean;
  text: string;
  textSize: number;
  textColor: string | undefined;
  textOpacity: number;
  textBold: boolean;
  image: string | undefined;
  imageSize: number;
  imageOpacity: number;
  /** Centres, en fraction du panneau des prix. */
  textPos: { x: number; y: number };
  imagePos: { x: number; y: number };
  hasText: boolean;
  hasImage: boolean;
}

/** Placement par défaut : centré ; avec un texte ET une image, l'image au-dessus du texte. */
export function defaultCustomWatermarkPositions(hasText: boolean, hasImage: boolean): { text: { x: number; y: number }; image: { x: number; y: number } } {
  const both = hasText && hasImage;
  return { text: { x: 0.5, y: both ? 0.66 : 0.5 }, image: { x: 0.5, y: both ? 0.38 : 0.5 } };
}

export function resolveCustomWatermark(w: ChartCustomWatermark | null | undefined): ResolvedCustomWatermark {
  const L = CUSTOM_WATERMARK_LIMITS;
  const text = (w?.text ?? "").slice(0, L.textMaxLength);
  const image = typeof w?.image === "string" && w.image.startsWith("data:image/") ? w.image : undefined;
  const hasText = text.trim().length > 0;
  const hasImage = image !== undefined;
  const def = defaultCustomWatermarkPositions(hasText, hasImage);
  const pos = (x: unknown, y: unknown, d: { x: number; y: number }) => ({ x: finite(x) ? clamp(x, 0, 1) : d.x, y: finite(y) ? clamp(y, 0, 1) : d.y });
  return {
    visible: w?.visible === true,
    text,
    textSize: finite(w?.textSize) ? clamp(Math.round(w.textSize), L.textSize.min, L.textSize.max) : L.textSize.default,
    textColor: w?.textColor || undefined,
    textOpacity: finite(w?.textOpacity) ? clamp(w.textOpacity, 0, 1) : L.textOpacity.default,
    textBold: w?.textBold !== false,
    image,
    imageSize: finite(w?.imageSize) ? clamp(Math.round(w.imageSize), L.imageSize.min, L.imageSize.max) : L.imageSize.default,
    imageOpacity: finite(w?.imageOpacity) ? clamp(w.imageOpacity, 0, 1) : L.imageOpacity.default,
    textPos: pos(w?.textX, w?.textY, def.text),
    imagePos: pos(w?.imageX, w?.imageY, def.image),
    hasText,
    hasImage,
  };
}

/** Quelque chose à dessiner : affiché, avec un texte ou une image. */
export function customWatermarkShown(w: ChartCustomWatermark | null | undefined): boolean {
  const r = resolveCustomWatermark(w);
  return r.visible && (r.hasText || r.hasImage);
}

/** Résumé en une ligne (description du graphique pour l'assistant). */
export function customWatermarkSummary(w: ChartCustomWatermark | null | undefined): string {
  const r = resolveCustomWatermark(w);
  if (!r.hasText && !r.hasImage) return "aucun";
  const parts: string[] = [];
  if (r.hasText) parts.push(`texte « ${r.text} » ${r.textSize} px, opacité ${Math.round(r.textOpacity * 100)} %${r.textBold ? ", gras" : ""}, centre à ${Math.round(r.textPos.x * 100)} % / ${Math.round(r.textPos.y * 100)} %`);
  if (r.hasImage) parts.push(`image ${r.imageSize} px, opacité ${Math.round(r.imageOpacity * 100)} %, centre à ${Math.round(r.imagePos.x * 100)} % / ${Math.round(r.imagePos.y * 100)} %`);
  return `${r.visible ? "affiché" : "masqué"} (${parts.join(" ; ")})`;
}

/** Positions remises au placement par défaut. */
export function resetCustomWatermarkPosition(w: ChartCustomWatermark): ChartCustomWatermark {
  const next = { ...w };
  delete next.textX;
  delete next.textY;
  delete next.imageX;
  delete next.imageY;
  return next;
}

/** Une position a été choisie à la main (de quoi proposer « Réinitialiser la position »). */
export function customWatermarkMoved(w: ChartCustomWatermark | null | undefined): boolean {
  return Boolean(w) && [w!.textX, w!.textY, w!.imageX, w!.imageY].some(finite);
}

/** Objet enregistré : les champs vides retirés. */
export function compactCustomWatermark(w: ChartCustomWatermark): ChartCustomWatermark {
  const out: ChartCustomWatermark = {};
  for (const [k, v] of Object.entries(w) as [keyof ChartCustomWatermark, unknown][]) {
    if (v === undefined || v === null || v === "") continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

/** Poids approximatif (octets) des données d'une `data:` URL en base64. */
export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(",");
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - pad;
}

/** Fichier accepté comme image : type MIME image/*, ou à défaut une extension d'image connue. */
export function isImageFile(file: { type: string; name: string }): boolean {
  if (file.type) return file.type.startsWith("image/");
  return /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i.test(file.name);
}

/** Dimensions réduites pour que le côté le plus long tienne dans `maxSide` (jamais agrandies). */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const ratio = Math.min(1, maxSide / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
}

/**
 * Cherche l'encodage le plus fidèle sous le poids voulu : WebP (transparence gardée) à qualité décroissante, puis PNG,
 * puis JPEG ; à défaut, l'image est réduite (×0,8) et on recommence. `encode(scale, type, quality)` rend une `data:`
 * URL de l'image à cette échelle (le navigateur rend du PNG pour un type qu'il ne sait pas écrire).
 */
export function encodeWithinBudget(encode: (scale: number, type: string, quality?: number) => string, maxBytes = CUSTOM_WATERMARK_IMAGE_MAX_BYTES): string {
  let scale = 1;
  let last = "";
  for (let round = 0; round < 8; round++) {
    for (const q of [0.92, 0.82, 0.7, 0.55]) {
      const url = encode(scale, "image/webp", q);
      if (!url.startsWith("data:image/webp")) break; // WebP non pris en charge : on passe au PNG.
      last = url;
      if (dataUrlBytes(url) <= maxBytes) return url;
    }
    const png = encode(scale, "image/png");
    if (dataUrlBytes(png) <= maxBytes) return png;
    for (const q of [0.85, 0.7, 0.55]) {
      const jpeg = encode(scale, "image/jpeg", q);
      last = jpeg;
      if (dataUrlBytes(jpeg) <= maxBytes) return jpeg;
    }
    scale *= 0.8;
  }
  return last;
}

/** Erreur lisible pour l'utilisateur (refus d'un fichier, image illisible). */
export class CustomWatermarkImageError extends Error {}

/**
 * Lit une image choisie par l'utilisateur, la réduit à 800 px de côté au plus et la compresse sous ~150 ko, en
 * `data:` URL prête à enregistrer. Refuse un fichier qui n'est pas une image.
 */
export async function prepareCustomWatermarkImage(file: File): Promise<string> {
  if (!isImageFile(file)) throw new CustomWatermarkImageError(uiText("Ce fichier n'est pas une image. Choisissez un PNG, un JPEG, un WebP, un GIF ou un SVG.", "This file is not an image. Choose a PNG, JPEG, WebP, GIF or SVG.", "Este archivo no es una imagen. Elige un PNG, un JPEG, un WebP, un GIF o un SVG."));
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new CustomWatermarkImageError(uiText("Cette image n'a pas pu être lue.", "This image could not be read.", "No se pudo leer esta imagen.")));
      el.src = url;
    });
    const w0 = img.naturalWidth || img.width || 300;
    const h0 = img.naturalHeight || img.height || 150;
    const base = fitWithin(w0, h0, CUSTOM_WATERMARK_IMAGE_MAX_SIDE);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new CustomWatermarkImageError(uiText("Cette image n'a pas pu être lue.", "This image could not be read.", "No se pudo leer esta imagen."));
    let drawn = "";
    const encode = (scale: number, type: string, quality?: number) => {
      // Le JPEG n'a pas de transparence : fond blanc plutôt que noir.
      const opaque = type === "image/jpeg";
      const key = `${scale}|${opaque}`;
      if (key !== drawn) {
        canvas.width = Math.max(1, Math.round(base.width * scale));
        canvas.height = Math.max(1, Math.round(base.height * scale));
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (opaque) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        drawn = key;
      }
      return canvas.toDataURL(type, quality);
    };
    const out = encodeWithinBudget(encode);
    if (!out.startsWith("data:image/")) throw new CustomWatermarkImageError(uiText("Cette image n'a pas pu être lue.", "This image could not be read.", "No se pudo leer esta imagen."));
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
