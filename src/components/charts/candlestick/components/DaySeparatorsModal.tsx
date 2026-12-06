import { ColorPicker } from "../../../forms/ColorPicker";
import { Modal } from "../../../primitives/Modal";
import { Toggle } from "../../../primitives/Toggle";
import { Select } from "../../../forms/Select";
import { InputNumber } from "../../../forms/InputNumber";
import { DEFAULT_DAY_SEPARATORS, type DaySeparatorSettings } from "../daySeparators";
import { uiText } from "../uiText";

/**
 * Réglages des séparateurs de jours (clic droit sur leur bouton dans le rail de gauche) : placement du nom du jour,
 * opacité, couleurs du texte et des traits, style et épaisseur des traits, taille du texte. Appliqués tout de suite.
 */
export function DaySeparatorsModal({
  open,
  onClose,
  settings,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  settings: DaySeparatorSettings;
  onChange: (next: DaySeparatorSettings) => void;
}) {
  if (!open) return null;
  const set = (patch: Partial<DaySeparatorSettings>) => onChange({ ...settings, ...patch });
  return (
    <Modal
      open
      onClose={onClose}
      title={uiText("Séparateurs de jours", "Day separators", "Separadores de días")}
      footer={
        <div className="lq-chart__edit-drawing-footer">
          <button type="button" className="lq-chart__reset-button" onClick={() => onChange({ ...DEFAULT_DAY_SEPARATORS, enabled: settings.enabled })}>
            {uiText("Valeurs par défaut", "Defaults", "Valores predeterminados")}
          </button>
          <button type="button" className="lq-chart__confirm-button" onClick={onClose}>
            {uiText("Fermer", "Close", "Cerrar")}
          </button>
        </div>
      }
    >
      <div className="lq-chart__day-sep">
        <div className="lq-chart__settings-layout-row">
          <Toggle checked={settings.enabled} onChange={() => set({ enabled: !settings.enabled })} ariaLabel={uiText("Afficher les séparateurs de jours", "Show day separators", "Mostrar los separadores de días")} />
          <span className="lq-chart__settings-layout-label">{uiText("Un trait à chaque changement de jour, et le nom du jour entre deux traits", "A line at each change of day, and the day name between two lines", "Una línea en cada cambio de día, y el nombre del día entre dos líneas")}</span>
        </div>

        <span className="lq-field__label">{uiText("Nom du jour", "Day name", "Nombre del día")}</span>
        <div className="lq-chart__edit-drawing-row">
          <Select
            label={uiText("Vertical", "Vertical", "Vertical")}
            value={settings.vAlign}
            options={[
              { value: "top", label: uiText("Haut", "Top", "Arriba") },
              { value: "middle", label: uiText("Centre", "Center", "Centro") },
              { value: "bottom", label: uiText("Bas", "Bottom", "Abajo") },
            ]}
            onChange={(v) => set({ vAlign: v as DaySeparatorSettings["vAlign"] })}
          />
          <Select
            label={uiText("Horizontal", "Horizontal", "Horizontal")}
            value={settings.hAlign}
            options={[
              { value: "left", label: uiText("Gauche", "Left", "Izquierda") },
              { value: "center", label: uiText("Centre", "Center", "Centro") },
              { value: "right", label: uiText("Droite", "Right", "Derecha") },
            ]}
            onChange={(v) => set({ hAlign: v as DaySeparatorSettings["hAlign"] })}
          />
        </div>
        <div className="lq-chart__edit-drawing-row">
          <div className="lq-field">
            <label className="lq-field__label">{uiText("Couleur du texte", "Text color", "Color del texto")}</label>
            <ColorPicker className="lq-chart__color-input" value={settings.textColor} onChange={(color) => set({ textColor: color })} onReset={() => set({ textColor: DEFAULT_DAY_SEPARATORS.textColor })} />
          </div>
          <InputNumber label={uiText("Taille du texte", "Text size", "Tamaño del texto")} min={8} max={32} step={1} value={settings.fontSize} onChange={(v) => v !== "" && set({ fontSize: v })} />
        </div>

        <span className="lq-field__label">{uiText("Traits séparateurs", "Separator lines", "Líneas separadoras")}</span>
        <div className="lq-chart__edit-drawing-row">
          <div className="lq-field">
            <label className="lq-field__label">{uiText("Couleur des traits", "Line color", "Color de las líneas")}</label>
            <ColorPicker className="lq-chart__color-input" value={settings.lineColor} onChange={(color) => set({ lineColor: color })} onReset={() => set({ lineColor: DEFAULT_DAY_SEPARATORS.lineColor })} />
          </div>
          <Select
            label={uiText("Style", "Style", "Estilo")}
            value={settings.lineStyle}
            options={[
              { value: "solid", label: uiText("Plein", "Solid", "Sólido") },
              { value: "dashed", label: uiText("Tirets", "Dashed", "Discontinuo") },
              { value: "dotted", label: uiText("Pointillés", "Dotted", "Punteado") },
            ]}
            onChange={(v) => set({ lineStyle: v as DaySeparatorSettings["lineStyle"] })}
          />
          <InputNumber label={uiText("Épaisseur", "Thickness", "Grosor")} min={0.5} max={4} step={0.5} value={settings.lineWidth} onChange={(v) => v !== "" && set({ lineWidth: v })} />
        </div>

        <label className="lq-chart__settings-opacity">
          <span>{uiText(`Opacité : ${Math.round(settings.opacity * 100)} %`, `Opacity: ${Math.round(settings.opacity * 100)}%`, `Opacidad: ${Math.round(settings.opacity * 100)} %`)}</span>
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            value={Math.round(settings.opacity * 100)}
            onChange={(e) => set({ opacity: Number(e.target.value) / 100 })}
            aria-label={uiText("Opacité des séparateurs de jours", "Day separator opacity", "Opacidad de los separadores de días")}
          />
        </label>
      </div>
    </Modal>
  );
}
