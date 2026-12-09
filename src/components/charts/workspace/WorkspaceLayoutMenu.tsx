import { type KeyboardEvent, useCallback, useRef, useState } from "react";
import { Popover } from "../../forms/Popover";
import { GridLayoutIcon } from "./GridLayoutIcon";
import { uiText } from "../candlestick/uiText";
import { GRID_LAYOUTS_BY_PANELS, gridLayoutLabel, type ChartWorkspaceGridLayout } from "./gridLayouts";

export interface WorkspaceLayoutMenuProps {
  layout: ChartWorkspaceGridLayout;
  onLayoutChange: (layout: ChartWorkspaceGridLayout) => void;
  /** `rail` (défaut) : bouton icône du rail du bureau, liste ouverte en dessous. `bottomnav` : onglet
   *  de la barre du bas du mobile (icône au-dessus de « Disposition »), liste ouverte au-dessus —
   *  sans lui, un téléphone n'avait aucun moyen de passer d'une à plusieurs fenêtres. */
  variant?: "rail" | "bottomnav";
  /** Section « Synchro » : lier toutes les fenêtres (symbole, unité de temps, réticule) ou les délier. */
  sync?: { linked: boolean; onToggle: () => void };
}

const OPTION_CLASS = "lq-chart-workspace__layout-option";

/** Le bouton « Disposition des fenêtres » du rail et la liste qu'il ouvre — le menu « mise en
 *  page » de TradingView : une ligne par nombre de fenêtres, le chiffre à gauche, puis une icône
 *  par disposition. Remplace l'ancien choix du seul nombre de fenêtres (1, 2, 4, 6 ou 8).
 *
 *  Le bouton montre l'icône de la disposition courante. Dans la liste, chaque icône est un bouton
 *  (aria-label en toutes lettres, `aria-pressed` sur la disposition courante) ; le focus arrive sur
 *  la disposition courante à l'ouverture, les flèches se déplacent d'icône en icône (gauche/droite
 *  dans l'ordre, haut/bas d'une ligne à l'autre), Échap ferme et rend le focus au bouton (voir
 *  `Popover`). */
export function WorkspaceLayoutMenu({ layout, onLayoutChange, variant = "rail", sync }: WorkspaceLayoutMenuProps) {
  const bottomnav = variant === "bottomnav";
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const currentLabel = gridLayoutLabel(layout);
  const menuLabel = uiText("Disposition des fenêtres", "Window layout", "Disposición de ventanas");

  function moveFocus(e: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return;
    const rows = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(".lq-chart-workspace__layout-menu-options")).map((row) =>
      Array.from(row.querySelectorAll<HTMLButtonElement>(`.${OPTION_CLASS}`))
    );
    const target = e.target as HTMLElement;
    const r = rows.findIndex((row) => row.includes(target as HTMLButtonElement));
    if (r === -1) return;
    const c = rows[r].indexOf(target as HTMLButtonElement);
    const flat = rows.flat();
    const at = flat.indexOf(target as HTMLButtonElement);
    let next: HTMLButtonElement | undefined;
    if (e.key === "ArrowRight") next = flat[(at + 1) % flat.length];
    else if (e.key === "ArrowLeft") next = flat[(at - 1 + flat.length) % flat.length];
    else if (e.key === "Home") next = rows[r][0];
    else if (e.key === "End") next = rows[r][rows[r].length - 1];
    else {
      const row = rows[(r + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length];
      next = row[Math.min(c, row.length - 1)];
    }
    e.preventDefault();
    next?.focus();
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={(bottomnav
          ? ["lq-chart-workspace__mobile-bottomnav-item", "lq-chart-workspace__layout-trigger--bottomnav", open && "lq-chart-workspace__mobile-bottomnav-item--active"]
          : ["lq-chart__icon-button", "lq-chart-workspace__layout-trigger", open && "lq-chart__icon-button--active"]
        )
          .filter(Boolean)
          .join(" ")}
        onClick={() => setOpen((o) => !o)}
        aria-label={`${menuLabel} (${currentLabel})`}
        aria-haspopup="true"
        aria-expanded={open}
        title={`${menuLabel} — ${currentLabel}`}
      >
        {bottomnav ? (
          <>
            <GridLayoutIcon layout={layout} width={22} height={16} />
            {uiText("Disposition", "Layout", "Disposición")}
          </>
        ) : (
          <GridLayoutIcon layout={layout} width={16} height={12} />
        )}
      </button>
      <Popover
        open={open}
        onClose={close}
        anchorRef={triggerRef}
        placement={bottomnav ? "top" : "bottom"}
        initialFocus={(panel) => panel.querySelector<HTMLElement>(`.${OPTION_CLASS}--selected`)}
      >
        <div className={["lq-chart-workspace__layout-menu", bottomnav && "lq-chart-workspace__layout-menu--compact"].filter(Boolean).join(" ")} role="group" aria-label={menuLabel} onKeyDown={moveFocus}>
          <div className="lq-chart-workspace__layout-menu-title">{uiText("Divisions", "Splits", "Divisiones")}</div>
          {GRID_LAYOUTS_BY_PANELS.map(({ panels, layouts }) => (
            <div key={panels} className="lq-chart-workspace__layout-menu-row" role="group" aria-label={panels === 1 ? uiText("1 fenêtre", "1 window", "1 ventana") : uiText(`${panels} fenêtres`, `${panels} windows`, `${panels} ventanas`)}>
              <span className="lq-chart-workspace__layout-menu-count" aria-hidden="true">
                {panels}
              </span>
              <div className="lq-chart-workspace__layout-menu-options">
                {layouts.map((option) => {
                  const selected = option.id === layout.id;
                  const label = gridLayoutLabel(option);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className={[OPTION_CLASS, selected && `${OPTION_CLASS}--selected`].filter(Boolean).join(" ")}
                      aria-label={label}
                      aria-pressed={selected}
                      title={label}
                      onClick={() => {
                        onLayoutChange(option);
                        setOpen(false);
                      }}
                    >
                      <GridLayoutIcon layout={option} {...(bottomnav ? { width: 22, height: 16 } : {})} />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="lq-chart-workspace__layout-menu-title">{uiText("Personnalisé", "Custom", "Personalizado")}</div>
          <CustomGridPicker
            onPick={(cols, rows) => {
              const match = GRID_LAYOUTS_BY_PANELS.flatMap((g) => g.layouts).find((l) => l.columns === cols && l.rows === rows && l.panels === cols * rows);
              if (match) {
                onLayoutChange(match);
                setOpen(false);
              }
            }}
          />
          {sync && (
            <>
              <div className="lq-chart-workspace__layout-menu-title">{uiText("Synchro", "Sync", "Sincronía")}</div>
              <div className="lq-chart-workspace__layout-sync">
                <span>{uiText("Lier les fenêtres", "Link windows", "Vincular ventanas")}</span>
                <button type="button" className={["lq-chart-workspace__layout-pill", sync.linked && "lq-chart-workspace__layout-pill--on"].filter(Boolean).join(" ")} aria-pressed={sync.linked} onClick={sync.onToggle}>
                  {sync.linked ? uiText("Actif", "On", "Activo") : uiText("Inactif", "Off", "Inactivo")}
                  <span className="lq-chart-workspace__layout-pill-dot" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      </Popover>
    </>
  );
}

/** Grille 4 × 4 : survoler choisit colonnes × lignes, un clic applique la disposition régulière correspondante
 *  (les cases sans disposition existante sont estompées). */
function CustomGridPicker({ onPick }: { onPick: (cols: number, rows: number) => void }) {
  const [hover, setHover] = useState<{ c: number; r: number } | null>(null);
  const all = GRID_LAYOUTS_BY_PANELS.flatMap((g) => g.layouts);
  const exists = (c: number, r: number) => all.some((l) => l.columns === c && l.rows === r && l.panels === c * r);
  return (
    <div className="lq-chart-workspace__layout-custom" onMouseLeave={() => setHover(null)}>
      {Array.from({ length: 16 }, (_, i) => {
        const c = (i % 4) + 1;
        const r = Math.floor(i / 4) + 1;
        const on = hover !== null && c <= hover.c && r <= hover.r;
        const ok = exists(c, r);
        return (
          <button
            key={i}
            type="button"
            className={["lq-chart-workspace__layout-custom-cell", on && "lq-chart-workspace__layout-custom-cell--on", !ok && "lq-chart-workspace__layout-custom-cell--off"].filter(Boolean).join(" ")}
            onMouseEnter={() => setHover({ c, r })}
            onFocus={() => setHover({ c, r })}
            onClick={() => ok && onPick(c, r)}
            aria-label={`${c} × ${r}`}
            title={ok ? `${c} × ${r}` : uiText(`${c} × ${r} : non disponible`, `${c} × ${r}: not available`, `${c} × ${r}: no disponible`)}
          />
        );
      })}
    </div>
  );
}
