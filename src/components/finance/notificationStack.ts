/**
 * Logique de la pile de notifications d'un coin (`NotificationProvider`), sans React ni DOM :
 * ordre d'affichage et minuteurs de fermeture automatique, que le survol de la pile ou sa modale
 * mettent en pause tous ensemble.
 */

/** Les notifications d'une pile, la plus récente devant (index 0) : on les ajoute toujours à la fin. */
export function stackOrder<T>(items: readonly T[]): T[] {
  return [...items].reverse();
}

/** Nombre de cartes visibles derrière la première (leurs bords seulement) ; les autres attendent, masquées. */
export const STACK_VISIBLE_BEHIND = 2;

/** Profondeur d'affichage d'une carte : 0 devant, plafonnée juste au-delà des cartes visibles. */
export function stackDepth(index: number): number {
  return Math.min(index, STACK_VISIBLE_BEHIND + 1);
}

export interface DismissTimers {
  /** Arme le minuteur d'une notification (rien si `ms` est nul ou absent). En pause, il attend la reprise. */
  add(id: string, ms: number | undefined): void;
  /** Oublie une notification (fermée à la main) : son minuteur ne se déclenchera plus. */
  remove(id: string): void;
  /** Met en pause tous les minuteurs pour une raison donnée (« survol », « modale »…). */
  hold(reason: string): void;
  /** Lève une raison de pause ; les minuteurs repartent quand il n'en reste aucune, chacun pour le temps qui lui restait. */
  release(reason: string): void;
  isHeld(): boolean;
  /** Temps restant d'une notification, en ms (`undefined` si elle n'a pas de minuteur). */
  remaining(id: string): number | undefined;
  /** Arrête tout (démontage du fournisseur). */
  dispose(): void;
}

interface Entry {
  remaining: number;
  startedAt: number;
  timer?: ReturnType<typeof setTimeout>;
}

/**
 * Minuteurs d'une pile : chaque notification disparaît au bout de son propre délai, mais une pause
 * (survol de la pile, modale ouverte) les arrête toutes, et la reprise repart du temps restant de
 * chacune — pas d'un délai complet.
 */
export function createDismissTimers(onExpire: (id: string) => void, now: () => number = Date.now): DismissTimers {
  const entries = new Map<string, Entry>();
  const reasons = new Set<string>();

  const arm = (id: string, entry: Entry) => {
    entry.startedAt = now();
    entry.timer = setTimeout(() => {
      entries.delete(id);
      onExpire(id);
    }, entry.remaining);
  };

  const stop = (entry: Entry) => {
    if (entry.timer === undefined) return;
    clearTimeout(entry.timer);
    entry.timer = undefined;
    entry.remaining = Math.max(0, entry.remaining - (now() - entry.startedAt));
  };

  return {
    add(id, ms) {
      if (!ms || ms <= 0 || entries.has(id)) return;
      const entry: Entry = { remaining: ms, startedAt: now() };
      entries.set(id, entry);
      if (reasons.size === 0) arm(id, entry);
    },
    remove(id) {
      const entry = entries.get(id);
      if (!entry) return;
      if (entry.timer !== undefined) clearTimeout(entry.timer);
      entries.delete(id);
    },
    hold(reason) {
      const wasHeld = reasons.size > 0;
      reasons.add(reason);
      if (!wasHeld) entries.forEach(stop);
    },
    release(reason) {
      if (!reasons.delete(reason) || reasons.size > 0) return;
      // Un minimum de 300 ms : une notification presque échue ne disparaît pas sous le pointeur qui vient de la quitter.
      entries.forEach((entry, id) => {
        entry.remaining = Math.max(300, entry.remaining);
        arm(id, entry);
      });
    },
    isHeld: () => reasons.size > 0,
    remaining(id) {
      const entry = entries.get(id);
      if (!entry) return undefined;
      return entry.timer === undefined ? entry.remaining : Math.max(0, entry.remaining - (now() - entry.startedAt));
    },
    dispose() {
      entries.forEach((entry) => entry.timer !== undefined && clearTimeout(entry.timer));
      entries.clear();
      reasons.clear();
    },
  };
}
