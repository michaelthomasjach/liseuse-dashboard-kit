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
      setImageError(e instanceof CustomWatermarkImageError ? e.message : "Cette image n'a pas pu être lue.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <>
      <Section title="Filigrane personnalisé">
        <p className="lq-chart-settings__note">
          Un texte, une image ou les deux, en fond du graphique, à l'endroit choisi. Le filigrane du symbole se règle à part (Toile → Filigrane) ; les deux peuvent
          s'afficher ensemble.
        </p>
        <Row label="Afficher le filigrane personnalisé" hint={nothing ? "Ajoutez d'abord un texte ou une image" : undefined}>
          <Toggle checked={r.visible} onChange={() => set({ visible: !r.visible })} ariaLabel="Afficher le filigrane personnalisé" />
        </Row>
      </Section>

      <Section title="Texte" id="filigrane-texte">
        <Row label="Contenu">
          <input
            type="text"
            className="lq-chart-settings__text-input"
            value={value.text ?? ""}
            maxLength={L.textMaxLength}
            placeholder="Ex. : Mon analyse"
            onChange={(e) => (e.target.value.trim() ? withContent({ text: e.target.value }) : set({ text: e.target.value }))}
            aria-label="Texte du filigrane"
          />
        </Row>
        <Row label="Taille" disabled={!r.hasText}>
          <PxRange value={r.textSize} min={L.textSize.min} max={L.textSize.max} step={2} onChange={(v) => set({ textSize: v })} label="Taille du texte du filigrane" disabled={!r.hasText} />
        </Row>
        <Row label="Couleur et gras" disabled={!r.hasText}>
          <ColorPicker value={r.textColor ?? themeTextColor} onChange={(c) => set({ textColor: c })} onReset={() => set({ textColor: undefined })} alpha={false} disabled={!r.hasText} aria-label="Couleur du texte du filigrane" />
          <button
            type="button"
            className={["lq-chart-settings__bold", r.textBold && "lq-chart-settings__bold--on"].filter(Boolean).join(" ")}
            aria-pressed={r.textBold}
            onClick={() => set({ textBold: !r.textBold })}
            disabled={!r.hasText}
            title="Gras"
            aria-label="Texte du filigrane en gras"
          >
            G
          </button>
        </Row>
        <Row label="Opacité" disabled={!r.hasText}>
          <PercentSlider value={r.textOpacity} onChange={(v) => set({ textOpacity: v })} label="Opacité du texte du filigrane" disabled={!r.hasText} />
        </Row>
      </Section>

      <Section title="Image" id="filigrane-image">
        <Row label="Image" hint="PNG, JPEG, WebP, GIF ou SVG ; réduite à 800 px et 150 ko au plus">
          {r.image && <img className="lq-chart-settings__wm-thumb" src={r.image} alt="Aperçu de l'image du filigrane" />}
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => void pickFile(e.target.files?.[0])} aria-label="Fichier image du filigrane" />
          {r.image && (
            <Button variant="ghost" onClick={() => set({ image: undefined, imageX: undefined, imageY: undefined })}>
              Retirer
            </Button>
          )}
          <Button variant="outline" loading={busy} onClick={() => fileRef.current?.click()}>
            {r.image ? "Remplacer…" : "Choisir une image…"}
          </Button>
        </Row>
        {imageError && (
          <p className="lq-chart-settings__wm-error" role="alert">
            {imageError}
          </p>
        )}
        <Row label="Taille" disabled={!r.hasImage}>
          <PxRange value={r.imageSize} min={L.imageSize.min} max={L.imageSize.max} step={10} onChange={(v) => set({ imageSize: v })} label="Largeur de l'image du filigrane" disabled={!r.hasImage} />
        </Row>
        <Row label="Opacité" disabled={!r.hasImage}>
          <PercentSlider value={r.imageOpacity} onChange={(v) => set({ imageOpacity: v })} label="Opacité de l'image du filigrane" disabled={!r.hasImage} />
        </Row>
      </Section>

      <Section title="Position" id="filigrane-position">
        <Row label="Placer sur le graphique" hint="Faites glisser le texte et l'image directement sur le graphique ; la position suit la taille du graphique">
          <Button tone="primary" onClick={onPosition} disabled={nothing}>
            Positionner sur le graphique
          </Button>
        </Row>
        <Row label="Position par défaut" hint="Centré ; l'image au-dessus du texte">
          <button type="button" className="lq-chart-settings__link" onClick={() => onChange(resetCustomWatermarkPosition(value))} disabled={!customWatermarkMoved(value)}>
            Réinitialiser la position
          </button>
        </Row>
      </Section>
    </>
  );
}
