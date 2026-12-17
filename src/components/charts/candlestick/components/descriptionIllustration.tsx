import type { ComponentType, ReactNode } from "react";
import { ShotImage } from "../diagrams/diagramShot";
import { MtfInertiaSchema } from "./MtfInertiaSchema";
import { MtfInertiaNestSchema } from "./MtfInertiaNestSchema";
import { MtfiCarrySchema, MtfiNestShiftSchema, MtfiPhaseSchema, MtfiRegressionSchema, MtfiTanhSchema } from "./MtfInertiaDocSchemas";
import { uiText } from "../uiText";

/** Illustrations dessinées en SVG aux couleurs du thème (plutôt qu'une capture), par identifiant. */
const SVG_ILLUSTRATIONS: Record<string, ComponentType> = {
  "mtfi-schema": MtfInertiaSchema,
  "mtfi-nest": MtfInertiaNestSchema,
  "mtfi-regression": MtfiRegressionSchema,
  "mtfi-tanh": MtfiTanhSchema,
  "mtfi-carry": MtfiCarrySchema,
  "mtfi-nest-shift": MtfiNestShiftSchema,
  "mtfi-phase": MtfiPhaseSchema,
};

/** Vrai si `[[illustration:id|…]]` désigne un schéma SVG (les captures, chargées à la demande, se vérifient à part). */
export function isSvgDescriptionIllustration(id: string): boolean {
  return id in SVG_ILLUSTRATIONS;
}

/** `[[illustration:id|Légende]]` d'une description d'indicateur : une capture d'exemple (diagramShots, en version jour
 *  ou nuit selon la surface) ou un schéma SVG, avec sa légende. Partagé par la fenêtre d'explication et la page
 *  d'aide complète, pour qu'une illustration ait partout la même allure. */
export function renderDescriptionIllustration(id: string, caption: string): ReactNode {
  const Svg = SVG_ILLUSTRATIONS[id];
  return (
    <figure className="lq-info-text__figure lq-indicator-help__figure">
      <div className={Svg ? "lq-indicator-help__diagram lq-indicator-help__diagram--svg lq-info-text__figure-svg" : "lq-indicator-help__diagram"}>
        {Svg ? <Svg /> : <ShotImage id={id} alt={caption || uiText("Exemple sur un graphique", "Example on a chart", "Ejemplo en un gráfico")} />}
      </div>
      {caption && <figcaption className="lq-info-text__caption lq-indicator-help__caption">{caption}</figcaption>}
    </figure>
  );
}
