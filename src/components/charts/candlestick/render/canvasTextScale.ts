/** Facteur de taille des textes dessinés sur le canvas du graphique (« Textes dans le graphique », Toile → Taille du
 *  texte). Posé au début de chaque dessin (`renderCandlestickChart`, `renderCrosshair`, colonne des volets ancrés) :
 *  le dessin est synchrone, et tous les graphiques d'une page appliquent les réglages du même appareil. Lu aussi par
 *  la détection des clics sur les dessins, qui retrouve ainsi les boîtes de texte telles qu'elles ont été peintes. */
let scale = 1;

export function setCanvasTextScale(value: number | undefined): void {
  scale = typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 1;
}

/** Une taille de texte (ou une hauteur de boîte qui l'entoure) en px, à la taille réglée. */
export function textPx(px: number): number {
  return scale === 1 ? px : Math.round(px * scale * 10) / 10;
}

/** Format des cours écrits sur le canvas (libellés des dessins, niveaux, positions) : celui du graphique
 *  (`formatPrice`, sinon la précision de l'instrument), posé au début de chaque dessin comme la taille des textes. */
let priceFormat: (value: number) => string = (v) => v.toFixed(2);

export function setCanvasPriceFormat(format: ((value: number) => string) | undefined): void {
  priceFormat = format ?? ((v) => v.toFixed(2));
}

/** Un cours sur le canvas, à la précision de l'instrument du graphique en cours de dessin. */
export function canvasPrice(value: number): string {
  return priceFormat(value);
}
