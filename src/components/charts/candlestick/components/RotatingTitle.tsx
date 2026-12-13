import { useEffect, useState } from "react";

/** Mots communs en tête de deux libellés (« Rechercher un » entre « Rechercher un symbole » et « Rechercher un
 *  indicateur ») : ils restent en place, seule la fin change. */
export function commonWordPrefix(a: string, b: string): number {
  const wa = a.split(" ");
  const wb = b.split(" ");
  let n = 0;
  // Au moins un mot qui change : deux libellés identiques n'ont rien à animer.
  while (n < wa.length - 1 && n < wb.length - 1 && wa[n] === wb[n]) n += 1;
  return n;
}

export interface RotatingTitleProps {
  /** Libellés parcourus en boucle. */
  labels: string[];
  /** Libellé fixé (onglet choisi) : la rotation s'arrête dessus. `null` : rotation. */
  pinned?: string | null;
  /** Texte lu par les lecteurs d'écran, fixe : la rotation n'est jamais annoncée. */
  accessibleLabel: string;
  /** Durée d'affichage de chaque libellé. */
  intervalMs?: number;
}

/** Titre qui fait défiler plusieurs libellés (« Rechercher un symbole » → « Rechercher un indicateur » → « Poser une
 *  question »). Les mots communs au libellé précédent restent en place, la fin sort en fondu vers le haut pendant que la
 *  nouvelle entre par le bas. La place est réservée pour le plus long libellé, si bien que rien d'autre dans l'en-tête ne
 *  bouge. `prefers-reduced-motion` : simple fondu (voir charts-shared.css). */
export function RotatingTitle({ labels, pinned = null, accessibleLabel, intervalMs = 3000 }: RotatingTitleProps) {
  const [index, setIndex] = useState(0);
  const shown = pinned ?? labels[index % labels.length] ?? "";
  const [state, setState] = useState<{ current: string; previous: string | null; step: number }>({ current: shown, previous: null, step: 0 });
  useEffect(() => {
    if (pinned !== null || labels.length < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % labels.length), intervalMs);
    return () => clearInterval(id);
  }, [pinned, labels.length, intervalMs]);
  // Libellé fixé : la rotation le suit, pour repartir de lui (et non d'un saut ailleurs) quand elle reprend.
  const pinnedIndex = pinned === null ? -1 : labels.indexOf(pinned);
  if (pinnedIndex >= 0 && pinnedIndex !== index) setIndex(pinnedIndex);
  if (state.current !== shown) setState({ current: shown, previous: state.current, step: state.step + 1 });
  const { current, previous, step } = state;
  const prefixWords = previous === null ? 0 : commonWordPrefix(previous, current);
  const prefix = current.split(" ").slice(0, prefixWords).join(" ");
  const tail = current.split(" ").slice(prefixWords).join(" ");
  const previousTail = previous === null ? null : previous.split(" ").slice(prefixWords).join(" ");
  return (
    <>
      <span className="lq-visually-hidden">{accessibleLabel}</span>
      <span className="lq-chart__rotating-title" aria-hidden="true">
        {/* Réserve la largeur et la hauteur du plus long libellé (texte posé par CSS, pas de nœud texte à lire). */}
        <span className="lq-chart__rotating-title-sizer">
          {Array.from(new Set([...labels, ...(pinned ? [pinned] : [])])).map((label) => (
            <span key={label} data-label={label} />
          ))}
        </span>
        <span className="lq-chart__rotating-title-live">
          {prefix && <span>{prefix} </span>}
          <span className="lq-chart__rotating-title-swap">
            {previousTail !== null && (
              <span key={`out-${step}`} className="lq-chart__rotating-title-word lq-chart__rotating-title-word--out">
                {previousTail}
              </span>
            )}
            <span key={`in-${step}`} className={["lq-chart__rotating-title-word", step > 0 && "lq-chart__rotating-title-word--in"].filter(Boolean).join(" ")}>
              {tail}
            </span>
          </span>
        </span>
      </span>
    </>
  );
}
