import type { ReactNode } from "react";
import { ColorPicker } from "../../../forms/ColorPicker";
import { Checkbox } from "../../../forms/Checkbox";
import { SettingCheckRow, SettingsSection } from "./IndicatorSettingsLayout";
import { uiText } from "../uiText";

export interface VolumePaneSettingsProps {
  /** Sous le style : les règles de style conditionnel des indicateurs qui citent le volume (« Règles liées »). */
  linkedRules?: ReactNode;
  /** Couleurs hausse / baisse que le graphique dessine vraiment quand rien n'est réglé (lues sur le thème), et la
   *  palette E-ink (barres en creux ou pleines, sans couleur). */
  theme: { up: string; down: string; isEink: boolean };
  upColorOverride: string | undefined;
  downColorOverride: string | undefined;
  volumeUpColorOverride: string | undefined;
  setVolumeUpColorOverride: (color: string | undefined) => void;
  volumeDownColorOverride: string | undefined;
  setVolumeDownColorOverride: (color: string | undefined) => void;
  /** Volume affiché sur le graphique des prix plutôt que dans son panneau. */
  overlay?: boolean;
  setOverlay?: (on: boolean) => void;
}

/** « Afficher sur le graphique des prix (overlay) » : la série principale d'un panneau quitte son panneau et se dessine
 *  sur la zone des prix ; décochée, elle retrouve son panneau. En tête de l'onglet, avant ses rubriques. */
export function PriceOverlayToggle({ checked, onChange, hint }: { checked: boolean; onChange: (on: boolean) => void; hint: string }) {
  return (
    <div className="lq-ind-settings lq-pane-settings__overlay">
      <SettingCheckRow hint={hint}>
        <Checkbox label={uiText("Afficher sur le graphique des prix (overlay)", "Show on the price chart (overlay)", "Mostrar en el gráfico de precios (superpuesto)")} checked={checked} onChange={onChange} />
      </SettingCheckRow>
    </div>
  );
}

/** L'onglet « Volume » des paramètres du panneau Volume : la série elle-même n'a pas de paramètre de calcul ; son
 *  style, ce sont les couleurs des barres haussières et baissières (celles des bougies tant qu'elles ne sont pas
 *  réglées). « Réinitialiser aux couleurs des bougies » est dans le pied de la fenêtre. */
export function VolumePaneSettings({
  theme,
  upColorOverride,
  downColorOverride,
  volumeUpColorOverride,
  setVolumeUpColorOverride,
  volumeDownColorOverride,
  setVolumeDownColorOverride,
  overlay = false,
  setOverlay,
  linkedRules,
}: VolumePaneSettingsProps) {
  return (
    <>
      {setOverlay && (
        <PriceOverlayToggle
          checked={overlay}
          onChange={setOverlay}
          hint={uiText("Des barres en bas de la zone des prix, sur leur propre échelle (environ un cinquième de la hauteur) : l'axe des prix ne change pas. Les moyennes posées sur le volume suivent.", "Bars at the bottom of the price area, on their own scale (about a fifth of the height): the price axis does not change. Averages placed on the volume follow.", "Barras en la parte inferior de la zona de precios, en su propia escala (alrededor de una quinta parte de la altura): el eje de precios no cambia. Las medias puestas sobre el volumen siguen.")}
        />
      )}
      <div className="lq-pane-settings__group">
        <h3 className="lq-pane-settings__group-title">{uiText("Paramètres", "Inputs", "Parámetros")}</h3>
        <div className="lq-ind-settings">
          <p className="lq-ind-settings__empty">{uiText("Le volume échangé à chaque bougie : pas de paramètre de calcul.", "The volume traded on each candle: no calculation input.", "El volumen negociado en cada vela: sin parámetro de cálculo.")}</p>
        </div>
      </div>
      <div className="lq-pane-settings__group">
        <h3 className="lq-pane-settings__group-title">{uiText("Style", "Style", "Estilo")}</h3>
        <div className="lq-ind-settings">
          <SettingsSection title={uiText("Tracé", "Plot", "Trazado")}>
            <div className="lq-ind-settings__trace" role="table" aria-label={uiText("Éléments tracés", "Plotted elements", "Elementos trazados")}>
              <div className="lq-ind-settings__trace-row" role="row">
                <span className="lq-ind-settings__trace-check" role="cell" />
                <span className="lq-ind-settings__trace-name" role="cell">
                  {uiText("Barres", "Bars", "Barras")}
                </span>
                <span className="lq-ind-settings__trace-colors" role="cell">
                  <span className="lq-ind-settings__swatch">
                    <span className="lq-ind-settings__swatch-label">{uiText("Hausse", "Up", "Alza")}</span>
                    <ColorPicker
                      className="lq-chart__color-input"
                      value={volumeUpColorOverride ?? upColorOverride ?? theme.up}
                      onChange={(color) => setVolumeUpColorOverride(color)}
                      disabled={theme.isEink}
                      aria-label={uiText("Couleur des barres haussières", "Up bar color", "Color de las barras alcistas")}
                    />
                  </span>
                  <span className="lq-ind-settings__swatch">
                    <span className="lq-ind-settings__swatch-label">{uiText("Baisse", "Down", "Baja")}</span>
                    <ColorPicker
                      className="lq-chart__color-input"
                      value={volumeDownColorOverride ?? downColorOverride ?? theme.down}
                      onChange={(color) => setVolumeDownColorOverride(color)}
                      disabled={theme.isEink}
                      aria-label={uiText("Couleur des barres baissières", "Down bar color", "Color de las barras bajistas")}
                    />
                  </span>
                </span>
              </div>
            </div>
            {theme.isEink && (
              <p className="lq-ind-settings__empty">
                {uiText(
                  "En palette E-ink, les barres sont en creux ou pleines plutôt qu'en couleur : ces couleurs ne changent rien tant qu'elle est active.",
                  "With the E-ink palette, bars are hollow or filled rather than colored: these colors have no effect while it is active.",
                  "Con la paleta E-ink, las barras son huecas o rellenas en lugar de en color: estos colores no cambian nada mientras esté activa.",
                )}
              </p>
            )}
          </SettingsSection>
          {linkedRules}
        </div>
      </div>
    </>
  );
}
