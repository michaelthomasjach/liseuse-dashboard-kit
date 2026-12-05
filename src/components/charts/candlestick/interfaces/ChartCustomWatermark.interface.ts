/**
 * Filigrane personnalisé du graphique : un texte, une image, ou les deux, en fond du panneau des prix. Réglé dans
 * Paramètres système → Filigrane, placé à la souris sur le graphique (« Positionner sur le graphique »). Distinct du
 * filigrane du symbole (`defaultWatermark`) : les deux peuvent s'afficher ensemble.
 *
 * Les positions sont celles du CENTRE de l'élément, en fraction (0 à 1) de la largeur et de la hauteur du panneau des
 * prix : elles tiennent quand le graphique change de taille. Absentes : placement par défaut (centré ; image au-dessus
 * du texte quand il y a les deux).
 */
export interface ChartCustomWatermark {
  /** Affiché ou non. Défaut faux. */
  visible?: boolean;
  /** Le texte. Vide ou absent : pas de texte. */
  text?: string;
  /** Taille du texte, en pixels (10 à 200). Défaut 48. */
  textSize?: number;
  /** Couleur du texte (`#rrggbb`). Absente : celle du texte du thème. */
  textColor?: string;
  /** Opacité du texte, de 0 à 1. Défaut 0.15. */
  textOpacity?: number;
  /** Texte en gras. Défaut vrai. */
  textBold?: boolean;
  textX?: number;
  textY?: number;
  /** L'image, en `data:` URL (réduite et compressée avant d'être enregistrée : 800 px et ~150 ko au plus). */
  image?: string;
  /** Largeur de l'image, en pixels (20 à 600). Défaut 160. */
  imageSize?: number;
  /** Opacité de l'image, de 0 à 1. Défaut 0.2. */
  imageOpacity?: number;
  imageX?: number;
  imageY?: number;
}
