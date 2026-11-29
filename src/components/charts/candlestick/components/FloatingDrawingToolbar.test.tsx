import { describe, expect, it } from "vitest";
import { createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FloatingDrawingToolbar, type FloatingDrawingToolbarProps } from "./FloatingDrawingToolbar";

const noop = () => {};
const base: FloatingDrawingToolbarProps = {
  style: {},
  toolbarRef: createRef<HTMLDivElement>(),
  startDrag: noop,
  showStyleControls: false,
  color: "#3366cc",
  textColor: "#3366cc",
  strokeWidth: 1.5,
  onColorChange: noop,
  onTextColorChange: noop,
  onStrokeWidthChange: noop,
  onOpenAlert: noop,
  hasAlert: false,
};
const html = (props: Partial<FloatingDrawingToolbarProps>) => renderToStaticMarkup(<FloatingDrawingToolbar {...base} {...props} />);

describe("barre flottante du dessin : repliable", () => {
  it("dépliée : bouton « Replier », boutons accessibles", () => {
    const out = html({ collapsed: false, onCollapsedChange: noop });
    expect(out).not.toContain("lq-chart__floating-toolbar--collapsed");
    expect(out).toContain("Replier la barre d&#x27;outils");
    expect(out).toContain('aria-expanded="true"');
    expect(out).not.toContain("inert");
  });

  it("repliée : la poignée et le bouton « Déplier » restent, le reste est inerte", () => {
    const out = html({ collapsed: true, onCollapsedChange: noop });
    expect(out).toContain("lq-chart__floating-toolbar--collapsed");
    expect(out).toContain("Déplacer la barre d&#x27;outils");
    expect(out).toContain("Déplier la barre d&#x27;outils");
    expect(out).toContain('aria-expanded="false"');
    expect(out).toMatch(/class="lq-chart__floating-toolbar-body"[^>]*aria-hidden="true"[^>]*inert=""/);
  });
});

describe("barre flottante du dessin : interrupteur « Tags »", () => {
  it("absent pour un dessin sans tags", () => {
    expect(html({})).not.toContain("tags de la figure");
  });

  it("allumé quand les tags sont affichés, éteint (étiquette barrée) sinon", () => {
    const on = html({ patternTags: { shown: true, onToggle: noop } });
    expect(on).toContain('aria-label="Masquer les tags de la figure"');
    expect(on).toContain('aria-pressed="true"');
    const off = html({ patternTags: { shown: false, onToggle: noop } });
    expect(off).toContain('aria-label="Afficher les tags de la figure"');
    expect(off).toContain('aria-pressed="false"');
  });
});
