/** Densité des toiles du graphique : celle de l'écran, plafonnée à 2.
 *
 *  Un téléphone affiche souvent 3 pixels physiques par pixel CSS : une toile à cette densité a 2,25 fois plus de pixels
 *  qu'à 2, à effacer, peindre, rastériser et envoyer au compositeur à chaque image d'un glisser — et un espace de travail
 *  en montre jusqu'à huit (une toile principale et une pour le réticule par fenêtre). À 2, les traits restent nets à
 *  l'œil sur ces écrans. */
export const MAX_CANVAS_PIXEL_RATIO = 2;

export function canvasPixelRatio(): number {
  const dpr = (typeof window !== "undefined" && window.devicePixelRatio) || 1;
  return Math.min(dpr, MAX_CANVAS_PIXEL_RATIO);
}
