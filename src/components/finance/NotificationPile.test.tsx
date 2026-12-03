import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NotificationListModal, NotificationPile } from "./Notification";

const noop = () => {};
const items = [
  { id: "a", title: "Première arrivée", autoDismissMs: 4000 },
  { id: "b", title: "Deuxième", autoDismissMs: 4000 },
  { id: "c", title: "Plus récente", autoDismissMs: 4000, onClick: noop },
];
const pile = (list = items, held = false) =>
  renderToStaticMarkup(<NotificationPile corner="bottom-right" items={list} held={held} onDismiss={noop} onOpenList={noop} onHoverChange={noop} />);

describe("NotificationPile", () => {
  it("la plus récente devant (profondeur 0), les autres derrière, masquées aux lecteurs d'écran", () => {
    const out = pile();
    const order = [...out.matchAll(/data-depth="(\d)"[^>]*>.*?lq-notification-card__title">([^<]+)</g)].map((m) => [m[1], m[2]]);
    expect(order).toEqual([
      ["0", "Plus récente"],
      ["1", "Deuxième"],
      ["2", "Première arrivée"],
    ]);
    expect(out.match(/lq-notification-pile__item"[^>]*aria-hidden="true"/g)).toHaveLength(2);
    expect(out.match(/role="status"/g)).toHaveLength(1);
  });

  it("après fermeture de la première, la seconde passe devant", () => {
    const out = pile(items.filter((n) => n.id !== "c"));
    expect(out).toMatch(/data-depth="0"[^>]*>.*?lq-notification-card__title">Deuxième</);
  });

  it("une carte de derrière ne prend pas le focus", () => {
    const out = pile();
    expect(out.match(/tabindex="0"/g)).toHaveLength(1);
  });

  it("pile en pause : la barre de progression de chaque carte s'arrête", () => {
    expect(pile(items, true).match(/animation-play-state:paused/g)).toHaveLength(3);
    expect(pile(items, false).match(/animation-play-state:running/g)).toHaveLength(3);
  });

  it("une seule notification : pas de pile cliquable (son propre clic est gardé)", () => {
    const out = pile([items[2]]);
    expect(out).toContain('data-count="1"');
    expect(out).toContain('data-clickable=""');
  });
});

describe("NotificationListModal", () => {
  it("liste toutes les notifications de la pile, la plus récente en haut", () => {
    const out = renderToStaticMarkup(<NotificationListModal items={items} onDismiss={noop} onDismissAll={noop} onClose={noop} />);
    const titles = [...out.matchAll(/lq-notification-card__title">([^<]+)</g)].map((m) => m[1]);
    expect(titles).toEqual(["Plus récente", "Deuxième", "Première arrivée"]);
    expect(out).toContain('role="dialog"');
    expect(out.match(/aria-label="Fermer la notification"/g)).toHaveLength(3);
    // Seule la notification qui mène quelque part est cliquable.
    expect(out.match(/role="button"/g)).toHaveLength(1);
  });
});
