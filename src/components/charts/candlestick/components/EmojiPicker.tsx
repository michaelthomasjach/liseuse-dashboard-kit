import { useState } from "react";
import { EMOJI_CATEGORIES, emojiPickerText, type EmojiCategoryId } from "../emojiCatalog";
import "./EmojiPicker.css";

export interface EmojiPickerProps {
  /** Émojis récents, le plus récent en tête (rangée « Récemment utilisés », onglet « Récents »). */
  recent: readonly string[];
  /** Émoji en cours (outil armé) : sa case est marquée comme choisie. */
  selected?: string | null;
  onPick: (emoji: string) => void;
}

/** Sélecteur de l'outil « Émojis » (barre d'outils de dessin) : onglets de catégories, rangée des récents, grille
 *  défilante. Émojis Unicode natifs seulement (voir emojiCatalog.ts), sans autocollants ni icônes tierces.
 *  Chaque case et chaque onglet a son fond arrondi, jamais collé aux bords du panneau (marge intérieure, `gap`) ;
 *  l'onglet actif est un fond teinté, jamais un soulignement. */
export function EmojiPicker({ recent, selected, onPick }: EmojiPickerProps) {
  const t = emojiPickerText();
  const [tab, setTab] = useState<EmojiCategoryId>(recent.length > 0 ? "recent" : "smileys");
  const category = EMOJI_CATEGORIES.find((c) => c.id === tab);
  const emojis = tab === "recent" ? recent : (category?.emojis ?? []);
  const tabs: { id: EmojiCategoryId; icon: string }[] = [{ id: "recent", icon: "🕘" }, ...EMOJI_CATEGORIES.map((c) => ({ id: c.id, icon: c.icon }))];
  const cell = (emoji: string) => (
    <button
      key={emoji}
      type="button"
      className={["lq-emoji-picker__cell", emoji === selected && "lq-emoji-picker__cell--selected"].filter(Boolean).join(" ")}
      onClick={() => onPick(emoji)}
      aria-label={emoji}
      title={emoji}
    >
      {emoji}
    </button>
  );
  return (
    <div className="lq-emoji-picker" role="dialog" aria-label={t.title}>
      <div className="lq-emoji-picker__tabs" role="tablist" aria-label={t.title}>
        {tabs.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={tab === c.id}
            className={["lq-emoji-picker__tab", tab === c.id && "lq-emoji-picker__tab--active"].filter(Boolean).join(" ")}
            onClick={() => setTab(c.id)}
            aria-label={t[c.id]}
            title={t[c.id]}
          >
            {c.icon}
          </button>
        ))}
      </div>
      {tab !== "recent" && (
        <div className="lq-emoji-picker__section">
          <div className="lq-emoji-picker__label">{t.recentRow}</div>
          {recent.length > 0 ? (
            <div className="lq-emoji-picker__grid lq-emoji-picker__grid--recent">{recent.slice(0, 9).map(cell)}</div>
          ) : (
            <p className="lq-emoji-picker__empty">{t.noRecent}</p>
          )}
        </div>
      )}
      <div className="lq-emoji-picker__label">{t[tab]}</div>
      <div className="lq-emoji-picker__scroll">
        {emojis.length > 0 ? <div className="lq-emoji-picker__grid">{emojis.map(cell)}</div> : <p className="lq-emoji-picker__empty">{t.noRecent}</p>}
      </div>
      <p className="lq-emoji-picker__hint">{t.hint}</p>
    </div>
  );
}
