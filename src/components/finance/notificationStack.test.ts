import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDismissTimers, stackDepth, stackOrder } from "./notificationStack";

describe("pile de notifications : ordre", () => {
  it("la plus récente (ajoutée en dernier) passe devant", () => {
    expect(stackOrder(["a", "b", "c"])).toEqual(["c", "b", "a"]);
  });

  it("fermer la première fait passer la seconde devant, et ainsi de suite", () => {
    let items = ["a", "b", "c"];
    expect(stackOrder(items)[0]).toBe("c");
    items = items.filter((id) => id !== stackOrder(items)[0]);
    expect(stackOrder(items)[0]).toBe("b");
    items = items.filter((id) => id !== stackOrder(items)[0]);
    expect(stackOrder(items)).toEqual(["a"]);
  });

  it("deux cartes visibles derrière la première, les autres masquées à la même profondeur", () => {
    expect([0, 1, 2, 3, 4, 9].map(stackDepth)).toEqual([0, 1, 2, 3, 3, 3]);
  });

  it("ne modifie pas la liste reçue", () => {
    const items = ["a", "b"];
    stackOrder(items);
    expect(items).toEqual(["a", "b"]);
  });
});

describe("pile de notifications : minuteurs", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const setup = () => {
    const expired: string[] = [];
    const timers = createDismissTimers((id) => expired.push(id));
    return { expired, timers };
  };

  it("sans survol, chacune disparaît au bout de son propre minuteur", () => {
    const { expired, timers } = setup();
    timers.add("a", 4000);
    timers.add("b", 2000);
    vi.advanceTimersByTime(1999);
    expect(expired).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(expired).toEqual(["b"]);
    vi.advanceTimersByTime(2000);
    expect(expired).toEqual(["b", "a"]);
  });

  it("le survol met en pause toutes les notifications de la pile", () => {
    const { expired, timers } = setup();
    timers.add("a", 3000);
    timers.add("b", 5000);
    vi.advanceTimersByTime(1000);
    timers.hold("hover");
    expect(timers.isHeld()).toBe(true);
    vi.advanceTimersByTime(60_000);
    expect(expired).toEqual([]);
    expect(timers.remaining("a")).toBe(2000);
    expect(timers.remaining("b")).toBe(4000);
  });

  it("la reprise repart du temps restant de chacune, pas d'un délai complet", () => {
    const { expired, timers } = setup();
    timers.add("a", 3000);
    timers.add("b", 5000);
    vi.advanceTimersByTime(1000);
    timers.hold("hover");
    vi.advanceTimersByTime(10_000);
    timers.release("hover");
    expect(timers.isHeld()).toBe(false);
    vi.advanceTimersByTime(1999);
    expect(expired).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(expired).toEqual(["a"]);
    vi.advanceTimersByTime(2000);
    expect(expired).toEqual(["a", "b"]);
  });

  it("une notification arrivée pendant la pause attend la reprise", () => {
    const { expired, timers } = setup();
    timers.hold("hover");
    timers.add("c", 1000);
    vi.advanceTimersByTime(5000);
    expect(expired).toEqual([]);
    timers.release("hover");
    vi.advanceTimersByTime(1000);
    expect(expired).toEqual(["c"]);
  });

  it("la pause tient tant qu'il reste une raison (survol puis modale ouverte)", () => {
    const { expired, timers } = setup();
    timers.add("a", 1000);
    timers.hold("hover");
    timers.hold("list");
    timers.release("hover");
    vi.advanceTimersByTime(5000);
    expect(expired).toEqual([]);
    timers.release("list");
    vi.advanceTimersByTime(1000);
    expect(expired).toEqual(["a"]);
  });

  it("une notification presque échue garde un court répit après la reprise", () => {
    const { expired, timers } = setup();
    timers.add("a", 1000);
    vi.advanceTimersByTime(950);
    timers.hold("hover");
    timers.release("hover");
    vi.advanceTimersByTime(299);
    expect(expired).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(expired).toEqual(["a"]);
  });

  it("fermer une notification à la main annule son minuteur, les autres continuent", () => {
    const { expired, timers } = setup();
    timers.add("a", 1000);
    timers.add("b", 2000);
    timers.remove("a");
    vi.advanceTimersByTime(2000);
    expect(expired).toEqual(["b"]);
    expect(timers.remaining("a")).toBeUndefined();
  });

  it("sans délai (0 ou absent), pas de minuteur : fermeture manuelle seulement", () => {
    const { expired, timers } = setup();
    timers.add("a", 0);
    timers.add("b", undefined);
    vi.advanceTimersByTime(60_000);
    expect(expired).toEqual([]);
    expect(timers.remaining("a")).toBeUndefined();
  });

  it("dispose arrête tout", () => {
    const { expired, timers } = setup();
    timers.add("a", 1000);
    timers.dispose();
    vi.advanceTimersByTime(5000);
    expect(expired).toEqual([]);
  });
});
