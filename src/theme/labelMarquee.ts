/**
 * Libellés de champ toujours sur une seule ligne : un libellé trop long pour sa largeur garde une ligne (points de
 * suspension au repos) et défile au survol ou au focus de son champ pour montrer la fin, puis revient (voir
 * tokens.css, `.lq-label--overflow`). Ce module repère les libellés concernés dans toute la page, mesure leur
 * débordement (ResizeObserver) et le pose en variable CSS `--lq-label-overflow` ; seuls les libellés tronqués
 * s'animent. Le texte complet reste lisible au survol long (`title`) et pour les lecteurs d'écran (texte inchangé).
 */

/** Libellés de champ (au-dessus d'un contrôle) gérés : formulaires du kit, réglages d'indicateurs et de dessins. */
export const FIELD_LABEL_SELECTOR = ".lq-field__label, .lq-ind-settings__label, .lq-ms-settings__field-label";

/** Débordement horizontal d'un libellé en pixels (0 s'il tient) ; 1 px de marge pour les arrondis du navigateur. */
export function labelOverflow(scrollWidth: number, clientWidth: number): number {
  const d = Math.ceil(scrollWidth - clientWidth);
  return clientWidth > 0 && d > 1 ? d : 0;
}

let installed = false;

/** Pose l'observation une seule fois (appelable par une application qui n'utilise pas `LqThemeProvider`). */
export function installLabelMarquee(): void {
  if (installed || typeof document === "undefined" || typeof ResizeObserver === "undefined" || typeof MutationObserver === "undefined") return;
  installed = true;
  const titled = new WeakSet<Element>();

  const measure = (el: HTMLElement) => {
    const over = labelOverflow(el.scrollWidth, el.clientWidth);
    if (over) {
      el.classList.add("lq-label--overflow");
      el.style.setProperty("--lq-label-overflow", `${over}px`);
      // Durée proportionnelle à la longueur à faire défiler (environ 40 px/s), bornée.
      el.style.setProperty("--lq-label-marquee-duration", `${Math.min(8, Math.max(2.5, over / 40 + 1.5)).toFixed(2)}s`);
      if (!el.title) {
        el.title = el.textContent?.trim() ?? "";
        titled.add(el);
      }
    } else {
      el.classList.remove("lq-label--overflow");
      el.style.removeProperty("--lq-label-overflow");
      el.style.removeProperty("--lq-label-marquee-duration");
      if (titled.has(el)) {
        el.removeAttribute("title");
        titled.delete(el);
      }
    }
  };

  const resize = new ResizeObserver((entries) => {
    for (const e of entries) measure(e.target as HTMLElement);
  });
  const watched = new WeakSet<Element>();
  const watch = (root: ParentNode) => {
    const found: Element[] = root instanceof Element && root.matches(FIELD_LABEL_SELECTOR) ? [root] : [];
    found.push(...Array.from(root.querySelectorAll(FIELD_LABEL_SELECTOR)));
    for (const el of found) {
      if (watched.has(el)) continue;
      watched.add(el);
      resize.observe(el);
    }
  };

  const start = () => {
    watch(document);
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "characterData") {
          const el = r.target.parentElement?.closest(FIELD_LABEL_SELECTOR);
          if (el) measure(el as HTMLElement);
          continue;
        }
        for (const n of Array.from(r.addedNodes)) {
          if (n instanceof Element) watch(n);
          else if (n.parentElement?.closest(FIELD_LABEL_SELECTOR)) measure(n.parentElement.closest(FIELD_LABEL_SELECTOR) as HTMLElement);
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}

installLabelMarquee();
