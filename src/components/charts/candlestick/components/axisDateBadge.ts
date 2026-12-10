import type { CSSProperties } from "react";

/** Hauteur des étiquettes de date sur l'axe du temps (réticule, dessin sélectionné) : celle des petits boutons carrés
 *  du coin en bas à droite (A, L, alarme — `.lq-chart__axis-corner`, 18 px), centrées verticalement dans l'axe. */
export const AXIS_DATE_BADGE_HEIGHT = 18;

/** Date et heure sur deux lignes serrées, pour tenir dans ces 18 px. */
export const AXIS_DATE_STACK_STYLE: CSSProperties = { fontSize: "0.56rem", lineHeight: 1 };
