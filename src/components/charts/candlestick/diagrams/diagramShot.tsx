import { useEffect, useState, type ComponentType } from "react";
import { DiagramImage } from "./DiagramPrimitives";
import { useHostColorScheme } from "../hooks/useHostColorScheme";

/** The whole set of captures, as one module per surface (day / night) — inlined JPEG.
 *
 *  A dynamic import, never a static one, and this is the reason: Vite inlines every asset as a
 *  base64 data URI in library mode (see vite.config.lib.ts's own note on why), so importing the
 *  registry directly put all sixty-nine pictures into the main bundle, which went from 1.5 MB to
 *  11 MB. Same treatment `propShotImages` already gets, for the same reason: this is a reference
 *  most consumers load without ever opening.
 *
 *  Cached at module scope so the second modal opened in a session pays nothing. */
type Shots = Record<string, string>;
type Scheme = "light" | "dark";

/** Night set: the same captures on the kit's dark surface (`captureDiagramShots.cjs --dark`), in
 *  their own lazy chunk so a site that never goes dark never downloads it. */
const cache: Record<Scheme, Shots | null> = { light: null, dark: null };
const pending: Record<Scheme, Promise<Shots> | null> = { light: null, dark: null };

function loadShots(scheme: Scheme): Promise<Shots> {
  const hit = cache[scheme];
  if (hit) return Promise.resolve(hit);
  pending[scheme] ??= (
    scheme === "dark"
      ? import("./diagramShotImagesDark").then((m) => m.DIAGRAM_SHOT_IMAGES_DARK, () => ({}) as Shots)
      : import("./diagramShotImages").then((m) => m.DIAGRAM_SHOT_IMAGES)
  ).then((shots) => {
    cache[scheme] = shots;
    return shots;
  });
  return pending[scheme]!;
}

/** The picture for `id` in the current day / night surface (`data-lq-surface`, followed live),
 *  falling back to the day capture when no night one exists. */
function useShotSrc(id: string): string | null {
  const { scheme } = useHostColorScheme(undefined);
  const pick = (): string | null => {
    // In the dark, wait for the night set before showing anything: a day picture flashing white
    // first is exactly what this avoids.
    if (scheme === "dark") return cache.dark ? (cache.dark[id] ?? cache.light?.[id] ?? null) : null;
    return cache.light?.[id] ?? null;
  };
  const [, bump] = useState(0);
  useEffect(() => {
    let cancelled = false;
    // Night: only the night chunk, and the day one just for an id it lacks.
    void loadShots(scheme)
      .then((shots) => (scheme === "dark" && !shots[id] ? loadShots("light") : shots))
      .then(() => {
        if (!cancelled) bump((n) => n + 1);
      });
    return () => {
      cancelled = true;
    };
  }, [scheme, id]);
  return pick();
}

/** One captured illustration, as a component the info modals can render.
 *
 *  A component rather than a bare `src` because that is the shape both registries already had, and
 *  because it keeps the alt text next to the id it describes. It renders nothing until the images
 *  land — and nothing at all for an id the capture run never produced, so a missing shot leaves a
 *  gap in the modal rather than a torn picture in it. */
export function diagramShot(id: string, alt: string): ComponentType {
  function Shot() {
    const src = useShotSrc(id);
    return src === null ? null : <DiagramImage src={src} alt={alt} />;
  }
  Shot.displayName = `DiagramShot(${id})`;
  return Shot;
}

/** Une capture citée par son identifiant, rendue sur place : les illustrations des pages d'aide
 *  (`[[illustration:example-…|Légende]]` dans une description). Rien tant que les images ne sont pas
 *  chargées, ni pour un identifiant jamais capturé. */
export function ShotImage({ id, alt }: { id: string; alt: string }) {
  const src = useShotSrc(id);
  return src === null ? null : <DiagramImage src={src} alt={alt} />;
}
