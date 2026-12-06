import { useEffect, useMemo, useState } from "react";
import { Modal } from "../../../primitives/Modal";
import { SearchIcon, CloseIcon } from "../../../icons";
import { CHART_PROPS_REFERENCE } from "../chartPropsReference";
import type { PropShotImage } from "../propShots/propShotImages";
import "./ChartPropsModal.css";
import { uiText } from "../uiText";

export interface ChartPropsModalProps {
  open: boolean;
  onClose: () => void;
}

/** Every prop `CandlestickChart` accepts, grouped by what it is for, searchable by name, type or
 *  description.
 *
 *  Reads from a file generated out of the interface's own doc comments (see
 *  `chartPropsReference.ts`) rather than a hand-written copy: those comments are already the
 *  truth, and a second copy would drift the first time a prop changed — a reference that lies
 *  about the API is worse than no reference.
 *
 *  Grouped rather than alphabetical because the question this answers is almost never "what does
 *  `onScriptAlert` do" — it is "what can I hand this chart about alerts", which an alphabetical
 *  list scatters across the page.
 *
 *  Props whose effect can actually be seen also carry a screenshot of the real component rendering
 *  with that prop on and nothing else changed — see `propShots/`. */
export function ChartPropsModal({ open, onClose }: ChartPropsModalProps) {
  const [query, setQuery] = useState("");
  const [shots, setShots] = useState<Record<string, PropShotImage>>({});

  // ~850KB of inlined JPEG, fetched the first time this modal is opened and never on a bundle
  // most consumers load without ever opening it. Cards render fine without them and gain the
  // image once it lands, so nothing here blocks on the download.
  useEffect(() => {
    if (!open || Object.keys(shots).length > 0) return;
    let cancelled = false;
    import("../propShots/propShotImages").then((m) => {
      if (!cancelled) setShots(m.PROP_SHOT_IMAGES);
    });
    return () => { cancelled = true; };
  }, [open, shots]);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q === "") return CHART_PROPS_REFERENCE;
    // Matched on the description too, not just the name: someone looking for "plein écran" should
    // find `fullscreenToggle` without already knowing it is called that.
    return CHART_PROPS_REFERENCE.map((section) => ({
      ...section,
      props: section.props.filter(
        (p) => p.name.toLowerCase().includes(q) || p.type.toLowerCase().includes(q) || p.doc.toLowerCase().includes(q),
      ),
    })).filter((section) => section.props.length > 0);
  }, [query]);

  const total = useMemo(() => CHART_PROPS_REFERENCE.reduce((n, s) => n + s.props.length, 0), []);
  const shown = sections.reduce((n, s) => n + s.props.length, 0);

  // Closed: nothing to build. The chart re-renders on every mouse move (its crosshair), and this
  // modal's ~150 cards were built into JSX each time only for `Modal` to discard them.
  if (!open) return null;

  return (
    <Modal open={open} onClose={onClose} title={uiText("Props du graphique", "Chart props", "Props del gráfico")} size="fullscreen" footer={null}>
      <div className="lq-chart-props">
        <div className="lq-chart-props__toolbar">
          <div className="lq-chart-props__search">
            <SearchIcon size={13} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={uiText("Rechercher un nom, un type, une description…", "Search a name, a type, a description…", "Buscar un nombre, un tipo, una descripción…")}
              aria-label={uiText("Rechercher dans les props", "Search the props", "Buscar en las props")}
              autoFocus
            />
            {query !== "" && (
              <button type="button" onClick={() => setQuery("")} aria-label={uiText("Effacer la recherche", "Clear search", "Borrar la búsqueda")}>
                <CloseIcon size={11} />
              </button>
            )}
          </div>
          <span className="lq-chart-props__count">
            {shown === total ? `${total} props` : uiText(`${shown} sur ${total}`, `${shown} of ${total}`, `${shown} de ${total}`)}
          </span>
        </div>

        {sections.length === 0 && <p className="lq-chart-props__empty">{uiText("Aucune prop ne correspond à cette recherche.", "No prop matches this search.", "Ninguna prop coincide con esta búsqueda.")}</p>}

        {sections.map((section) => (
          <section key={section.title} className="lq-chart-props__section">
            <h3 className="lq-chart-props__section-title">{section.title}</h3>
            <div className="lq-chart-props__list">
              {section.props.map((prop) => (
                <article key={prop.name} className="lq-chart-props__item">
                  <div className="lq-chart-props__head">
                    <code className="lq-chart-props__name">{prop.name}</code>
                    {/* Only "requis" is marked. Nearly every prop is optional, so labelling those
                        would be a badge on almost every row saying nothing. */}
                    {prop.required && <span className="lq-chart-props__required">{uiText("requis", "required", "obligatorio")}</span>}
                  </div>
                  <code className="lq-chart-props__type">{prop.type}</code>
                  <p className="lq-chart-props__doc">{prop.doc}</p>
                  {shots[prop.name] && (
                    <figure className="lq-chart-props__shot">
                      <img src={shots[prop.name].src} alt="" loading="lazy" />
                      <figcaption>{shots[prop.name].caption}</figcaption>
                    </figure>
                  )}
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Modal>
  );
}
