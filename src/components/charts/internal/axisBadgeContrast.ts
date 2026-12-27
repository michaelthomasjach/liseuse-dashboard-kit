import { useLayoutEffect, type RefObject } from "react";
import { parseColor, type RgbaColor } from "../../forms/colorUtils";
import { contrastRatio } from "../../forms/themedColor";

/** Contraste minimal du texte d'une étiquette d'axe sur son fond (WCAG AA, texte normal). */
export const AXIS_BADGE_MIN_CONTRAST = 4.5;

const BLACK = "#000000";
const WHITE = "#ffffff";

/** `c` posé à son opacité sur `under` (opaque) : la couleur réellement peinte, opaque. */
export function compositeOver(c: RgbaColor, under: RgbaColor): RgbaColor {
  const a = Math.max(0, Math.min(1, c.a));
  const mix = (x: number, y: number) => Math.round(x * a + y * (1 - a));
  return { r: mix(c.r, under.r), g: mix(c.g, under.g), b: mix(c.b, under.b), a: 1 };
}

/** Écrite comme le navigateur rend un `background-color` opaque calculé, pour la reconnaître au passage suivant. */
const rgbString = ({ r, g, b }: RgbaColor) => `rgb(${r}, ${g}, ${b})`;

/** Noir ou blanc, celui qui contraste le plus avec `bg` (opaque) : au moins 4,58:1 sur n'importe quel fond. */
export function bestTextOn(bg: string): string {
  return contrastRatio(BLACK, bg) >= contrastRatio(WHITE, bg) ? BLACK : WHITE;
}

/**
 * Couleurs d'une étiquette d'axe (valeur d'une ligne, d'un indicateur, d'un dessin, du dernier cours, du curseur…) :
 * - `fill` : sa couleur de fond posée sur le fond du graphique `under`, donc opaque (une couleur translucide, une ligne
 *   à 25 % d'opacité, laissait voir la grille et rendait le texte illisible) ;
 * - `text` : `preferredText` (celui du thème) s'il atteint 4,5:1 sur ce fond, sinon le noir ou le blanc qui contraste
 *   le plus (au moins 4,58:1 sur n'importe quel fond) ;
 * - `opaque` : vrai quand la couleur demandée l'était déjà (son fond n'a pas besoin d'être réécrit).
 * Couleur illisible : `null`.
 */
export function axisBadgeColors(
  bg: string,
  under: string | undefined,
  preferredText?: string
): { fill: string; text: string; opaque: boolean } | null {
  const c = parseColor(bg);
  if (!c) return null;
  const base = parseColor(under) ?? { r: 255, g: 255, b: 255, a: 1 };
  const opaqueUnder = base.a >= 0.999 ? base : compositeOver(base, { r: 255, g: 255, b: 255, a: 1 });
  const painted = rgbString(c.a >= 0.999 ? c : compositeOver(c, opaqueUnder));
  const preferred = preferredText ? parseColor(preferredText) : null;
  // Un texte translucide se lit sur le fond, pas sur sa couleur pleine.
  const preferredPainted = preferred ? rgbString(preferred.a >= 0.999 ? preferred : compositeOver(preferred, parseColor(painted)!)) : null;
  const text = preferredText && preferredPainted && contrastRatio(preferredPainted, painted) >= AXIS_BADGE_MIN_CONTRAST ? preferredText : bestTextOn(painted);
  return { fill: painted, text, opaque: c.a >= 0.999 };
}

/** Le fond réellement peint derrière `el` : le premier fond opaque en remontant ses parents, les fonds translucides
 *  rencontrés en chemin posés dessus. Aucun : blanc. */
export function effectiveBackground(el: Element | null): string {
  const layers: RgbaColor[] = [];
  for (let node: Element | null = el; node; node = node.parentElement) {
    const c = parseColor(getComputedStyle(node).backgroundColor);
    if (!c || c.a <= 0) continue;
    layers.push(c);
    if (c.a >= 0.999) break;
  }
  let out: RgbaColor = { r: 255, g: 255, b: 255, a: 1 };
  for (let i = layers.length - 1; i >= 0; i--) out = compositeOver(layers[i], out);
  return rgbString(out);
}

interface BadgeState {
  /** Fond et texte lus au dernier passage, avec le fond du graphique : inchangés, rien n'est recalculé. */
  key: string;
  /** Fond d'origine (celui du thème ou de la ligne), la valeur en ligne qu'il avait, et le fond écrit à sa place
   *  quand il était translucide. */
  rawBg: string;
  inlineBg: string;
  writtenBg: string | null;
  /** Texte d'origine et texte écrit à sa place, quand il manquait de contraste. */
  rawText: string;
  writtenText: string | null;
}

const badgeStates = new WeakMap<HTMLElement, BadgeState>();

/** `#000000` / `rgb(…)` tels que `getComputedStyle` les rend. */
function computedForm(color: string): string {
  const c = parseColor(color);
  return c ? rgbString(c) : color;
}

/**
 * Rend lisible chaque étiquette d'axe (`.lq-chart__axis-value`) sous `root` : fond opaque et texte contrasté (voir
 * `axisBadgeColors`). Toutes les sortes d'étiquettes passent par là — valeur d'une ligne horizontale ou d'une
 * déviation, d'un indicateur, de la sélection, d'une comparaison, du dernier cours, du curseur, sur l'axe des prix
 * comme sur celui du temps —, quelle que soit l'origine de leur couleur (couleur du dessin en ligne, classe du thème,
 * `light-dark()`, couleur réglée dans les paramètres), parce que la couleur est lue telle que le navigateur l'a
 * calculée. Une couleur imposée avec `!important` (réglages « Étiquettes des axes ») reste celle de l'utilisateur.
 *
 * N'écrit que ce qui change : une étiquette dont ni le fond, ni le texte, ni le fond du graphique n'ont bougé depuis
 * le passage précédent n'est pas recalculée.
 */
export function applyAxisBadgeContrast(root: HTMLElement | null): void {
  if (!root) return;
  const badges = root.querySelectorAll<HTMLElement>(".lq-chart__axis-value");
  if (badges.length === 0) return;
  const unders = new Map<Element | null, string>();
  badges.forEach((el) => {
    const cs = getComputedStyle(el);
    const prev = badgeStates.get(el);
    const curBg = cs.backgroundColor;
    const curText = cs.color;
    const parent = el.parentElement;
    let under = unders.get(parent);
    if (under === undefined) {
      under = effectiveBackground(parent);
      unders.set(parent, under);
    }
    const key = `${curBg}|${curText}|${under}`;
    if (prev && prev.key === key) return;
    // Notre propre écriture encore en place : la couleur d'origine est celle retenue ; sinon (couleur de la ligne
    // changée par React, classe changée), ce qui est calculé maintenant.
    const ownBg = prev !== undefined && prev.writtenBg !== null && curBg === prev.writtenBg;
    const rawBg = ownBg ? prev.rawBg : curBg;
    const inlineBg = ownBg ? prev.inlineBg : el.style.backgroundColor;
    const rawText = prev && prev.writtenText !== null && curText === prev.writtenText ? prev.rawText : curText;
    const colors = axisBadgeColors(rawBg, under, rawText);
    if (!colors) return;
    const writtenBg = colors.opaque ? null : colors.fill;
    const wantBg = writtenBg ?? inlineBg;
    if (el.style.backgroundColor !== wantBg) el.style.backgroundColor = wantBg;
    const writtenText = computedForm(colors.text) === computedForm(rawText) ? null : computedForm(colors.text);
    // Le texte d'origine ne vient jamais d'un `color` en ligne (aucune étiquette n'en pose) : l'effacer le rend.
    const wantText = writtenText ?? "";
    if (el.style.color !== wantText && (writtenText !== null || prev?.writtenText)) el.style.color = wantText;
    badgeStates.set(el, { key, rawBg, inlineBg, writtenBg, rawText, writtenText });
  });
}

/** Après chaque rendu, rend lisibles les étiquettes d'axe sous `ref` (voir `applyAxisBadgeContrast`). Avant le
 *  repeint : l'étiquette n'apparaît jamais une image avec ses couleurs illisibles. */
export function useAxisBadgeContrast(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    applyAxisBadgeContrast(ref.current);
  });
}
