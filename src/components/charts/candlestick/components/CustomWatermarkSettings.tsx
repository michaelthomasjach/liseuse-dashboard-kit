import { useRef, useState, type ReactNode } from "react";
import { Toggle } from "../../../primitives/Toggle";
import { Button } from "../../../primitives/Button";
import { ColorPicker } from "../../../forms/ColorPicker";
import { Slider } from "../../../forms/Slider";
import {
  CUSTOM_WATERMARK_LIMITS,
  CustomWatermarkImageError,
  compactCustomWatermark,
  customWatermarkMoved,
  prepareCustomWatermarkImage,
  resetCustomWatermarkPosition,
  resolveCustomWatermark,
} from "../customWatermark";
import type { ChartCustomWatermark } from "../interfaces/ChartCustomWatermark.interface";
import "./CustomWatermarkSettings.css";
import { uiText } from "../uiText";

/** Icône de la section « Filigrane » : une goutte (le filigrane du papier) posée sur une page. */
export function WatermarkIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <path d="M12 7.5c1.9 2.3 3 3.9 3 5.4a3 3 0 0 1-6 0c0-1.5 1.1-3.1 3-5.4Z" />
    </svg>
  );
}

function Row({ label, hint, children, disabled }: { label: ReactNode; hint?: ReactNode; children: ReactNode; disabled?: boolean }) {
  return (
    <div className={["lq-chart-settings__row", disabled && "lq-chart-settings__row--disabled"].filter(Boolean).join(" ")}>
      <div className="lq-chart-settings__label">
        <span>{label}</span>
        {hint && <span className="lq-chart-settings__hint">{hint}</span>}
      </div>
      <div className="lq-chart-settings__control">{children}</div>
    </div>
  );
}

function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section className="lq-chart-settings__section" id={id ? `lq-chart-settings-${id}` : undefined}>
      <h3 className="lq-chart-settings__section-title">{title}</h3>
      {children}
    </section>
  );
}

function PercentSlider({ value, onChange, label, disabled }: { value: number; onChange: (v: number) => void; label: string; disabled?: boolean }) {
  return (
    <>
      <span className="lq-chart-settings__slider">
        <Slider min={0} max={100} step={1} value={Math.round(value * 100)} onChange={(v) => onChange(v / 100)} aria-label={label} disabled={disabled} />
      </span>
      <span className="lq-chart-settings__slider-value">{Math.round(value * 100)} %</span>
    </>
  );
}

function PxRange({ value, min, max, step, onChange, label, disabled }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; label: string; disabled?: boolean }) {
  return (
    <>
      <span className="lq-chart-settings__slider">
        <Slider min={min} max={max} step={step} value={value} onChange={onChange} aria-label={label} disabled={disabled} />
      </span>
      <span className="lq-chart-settings__slider-value">{value} px</span>
    </>
  );
}

export interface CustomWatermarkSettingsProps {
  value: ChartCustomWatermark;
  onChange: (next: ChartCustomWatermark) => void;
  /** « Positionner sur le graphique » : ferme la fenêtre et passe le graphique en mode de placement. */
  onPosition: () => void;
  /** Couleur du texte du thème : la pastille tant qu'aucune couleur n'est choisie. */
  themeTextColor: string;
}

/**
 * Page « Filigrane » des paramètres système : un texte (contenu, taille, couleur, opacité, gras), une image (envoi,
 * taille, opacité), ou les deux, puis le placement à la souris sur le graphique. Distinct du filigrane du symbole
 * (Toile → Filigrane), qui reste réglable à part.
 */
export function CustomWatermarkSettings({ value, onChange, onPosition, themeTextColor }: CustomWatermarkSettingsProps) {
  const r = resolveCustomWatermark(value);
  const L = CUSTOM_WATERMARK_LIMITS;
  const fileRef = useRef<HTMLInputElement>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<ChartCustomWatermark>) => onChange(compactCustomWatermark({ ...value, ...patch }));
  // Le premier contenu ajouté (texte ou image) affiche le filigrane : on veut voir ce qu'on règle.
  const withContent = (patch: Partial<ChartCustomWatermark>) => set(!r.hasText && !r.hasImage && value.visible === undefined ? { ...patch, visible: true } : patch);
  const nothing = !r.hasText && !r.hasImage;

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setImageError(null);
    setBusy(true);
    try {
      const image = await prepareCustomWatermarkImage(file);
      withContent({ image });
    } catch (e) {
      setImageError(e instanceof CustomWatermarkImageError ? e.message : uiText("Cette image n'a pas pu être lue.", "This image could not be read.", "No se pudo leer esta imagen."));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <>
      <Section title={uiText("Filigrane personnalisé", "Custom watermark", "Marca de agua personalizada")}>
        <p className="lq-chart-settings__note">
          {uiText(
            "Un texte, une image ou les deux, en fond du graphique, à l'endroit choisi. Le filigrane du symbole se règle à part (Toile → Filigrane) ; les deux peuvent s'afficher ensemble.",
            "A text, an image or both, in the chart background, wherever you choose. The symbol watermark is set separately (Canvas → Watermark); both can show together.",
            "Un texto, una imagen o ambos, en el fondo del gráfico, donde elijas. La marca de agua del símbolo se ajusta aparte (Lienzo → Marca de agua); ambas pueden mostrarse juntas.",
          )}
        </p>
        <Row label={uiText("Afficher le filigrane personnalisé", "Show the custom watermark", "Mostrar la marca de agua personalizada")} hint={nothing ? uiText("Ajoutez d'abord un texte ou une image", "Add a text or an image first", "Añade primero un texto o una imagen") : undefined}>
          <Toggle checked={r.visible} onChange={() => set({ visible: !r.visible })} ariaLabel={uiText("Afficher le filigrane personnalisé", "Show the custom watermark", "Mostrar la marca de agua personalizada")} />
        </Row>
      </Section>

      <Section title={uiText("Texte", "Text", "Texto")} id="filigrane-texte">
        <Row label={uiText("Contenu", "Content", "Contenido")}>
          <input
            type="text"
            className="lq-chart-settings__text-input"
            value={value.text ?? ""}
            maxLength={L.textMaxLength}
            placeholder={uiText("Ex. : Mon analyse", "E.g.: My analysis", "Ej.: Mi análisis")}
            onChange={(e) => (e.target.value.trim() ? withContent({ text: e.target.value }) : set({ text: e.target.value }))}
            aria-label={uiText("Texte du filigrane", "Watermark text", "Texto de la marca de agua")}
          />
        </Row>
        <Row label={uiText("Taille", "Size", "Tamaño")} disabled={!r.hasText}>
          <PxRange value={r.textSize} min={L.textSize.min} max={L.textSize.max} step={2} onChange={(v) => set({ textSize: v })} label={uiText("Taille du texte du filigrane", "Watermark text size", "Tamaño del texto de la marca de agua")} disabled={!r.hasText} />
        </Row>
        <Row label={uiText("Couleur et gras", "Color and bold", "Color y negrita")} disabled={!r.hasText}>
          <ColorPicker value={r.textColor ?? themeTextColor} onChange={(c) => set({ textColor: c })} onReset={() => set({ textColor: undefined })} alpha={false} disabled={!r.hasText} aria-label={uiText("Couleur du texte du filigrane", "Watermark text color", "Color del texto de la marca de agua")} />
          <button
            type="button"
            className={["lq-chart-settings__bold", r.textBold && "lq-chart-settings__bold--on"].filter(Boolean).join(" ")}
            aria-pressed={r.textBold}
            onClick={() => set({ textBold: !r.textBold })}
            disabled={!r.hasText}
            title={uiText("Gras", "Bold", "Negrita")}
            aria-label={uiText("Texte du filigrane en gras", "Watermark text in bold", "Texto de la marca de agua en negrita")}
          >
            G
          </button>
        </Row>
        <Row label={uiText("Opacité", "Opacity", "Opacidad")} disabled={!r.hasText}>
          <PercentSlider value={r.textOpacity} onChange={(v) => set({ textOpacity: v })} label={uiText("Opacité du texte du filigrane", "Watermark text opacity", "Opacidad del texto de la marca de agua")} disabled={!r.hasText} />
        </Row>
      </Section>

      <Section title={uiText("Image", "Image", "Imagen")} id="filigrane-image">
        <Row label={uiText("Image", "Image", "Imagen")} hint={uiText("PNG, JPEG, WebP, GIF ou SVG ; réduite à 800 px et 150 ko au plus", "PNG, JPEG, WebP, GIF or SVG; reduced to 800 px and 150 KB at most", "PNG, JPEG, WebP, GIF o SVG; reducida a 800 px y 150 KB como máximo")}>
          {r.image && <img className="lq-chart-settings__wm-thumb" src={r.image} alt={uiText("Aperçu de l'image du filigrane", "Watermark image preview", "Vista previa de la imagen de la marca de agua")} />}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void pickFile(e.target.files?.[0])} aria-label={uiText("Fichier image du filigrane", "Watermark image file", "Archivo de imagen de la marca de agua")} />
          {r.image && (
            <Button variant="ghost" onClick={() => set({ image: undefined, imageX: undefined, imageY: undefined })}>
              {uiText("Retirer", "Remove", "Quitar")}
            </Button>
          )}
          <Button variant="outline" loading={busy} onClick={() => fileRef.current?.click()}>
            {r.image ? uiText("Remplacer…", "Replace…", "Reemplazar…") : uiText("Choisir une image…", "Choose an image…", "Elegir una imagen…")}
          </Button>
        </Row>
        {imageError && (
          <p className="lq-chart-settings__wm-error" role="alert">
            {imageError}
          </p>
        )}
        <Row label={uiText("Taille", "Size", "Tamaño")} disabled={!r.hasImage}>
          <PxRange value={r.imageSize} min={L.imageSize.min} max={L.imageSize.max} step={10} onChange={(v) => set({ imageSize: v })} label={uiText("Largeur de l'image du filigrane", "Watermark image width", "Ancho de la imagen de la marca de agua")} disabled={!r.hasImage} />
        </Row>
        <Row label={uiText("Opacité", "Opacity", "Opacidad")} disabled={!r.hasImage}>
          <PercentSlider value={r.imageOpacity} onChange={(v) => set({ imageOpacity: v })} label={uiText("Opacité de l'image du filigrane", "Watermark image opacity", "Opacidad de la imagen de la marca de agua")} disabled={!r.hasImage} />
        </Row>
      </Section>

      <Section title={uiText("Position", "Position", "Posición")} id="filigrane-position">
        <Row label={uiText("Placer sur le graphique", "Place on the chart", "Colocar en el gráfico")} hint={uiText("Faites glisser le texte et l'image directement sur le graphique ; la position suit la taille du graphique", "Drag the text and the image right on the chart; the position follows the chart size", "Arrastra el texto y la imagen directamente sobre el gráfico; la posición sigue el tamaño del gráfico")}>
          <Button tone="primary" onClick={onPosition} disabled={nothing}>
            {uiText("Positionner sur le graphique", "Position on the chart", "Posicionar en el gráfico")}
          </Button>
        </Row>
        <Row label={uiText("Position par défaut", "Default position", "Posición predeterminada")} hint={uiText("Centré ; l'image au-dessus du texte", "Centered; the image above the text", "Centrado; la imagen encima del texto")}>
          <button type="button" className="lq-chart-settings__link" onClick={() => onChange(resetCustomWatermarkPosition(value))} disabled={!customWatermarkMoved(value)}>
            {uiText("Réinitialiser la position", "Reset position", "Restablecer la posición")}
          </button>
        </Row>
      </Section>
    </>
  );
}
