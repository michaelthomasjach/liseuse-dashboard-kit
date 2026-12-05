import { getIndicatorLanguage, type IndicatorLanguage } from "./indicatorLanguage";

/** Outil « Émojis » : les émojis Unicode natifs proposés par le sélecteur, par catégorie. Aucun dessin ni
 *  autocollant tiers — chaque émoji est un caractère, peint tel que le système le dessine (`fillText`, voir
 *  drawEmoji.ts). Une liste choisie, pas tout Unicode : des émojis d'Unicode 13 au plus, lisibles sur un graphique.
 *  Les drapeaux de pays sont des paires d'indicateurs régionaux : Windows ne les dessine pas en couleur (deux lettres
 *  à la place), c'est le système, pas le kit. */
export type EmojiCategoryId = "recent" | "smileys" | "animals" | "food" | "activities" | "travel" | "objects" | "symbols" | "flags";

export interface EmojiCategory {
  id: Exclude<EmojiCategoryId, "recent">;
  /** Émoji montré sur l'onglet de la catégorie. */
  icon: string;
  emojis: string[];
}

/** Émojis séparés par des espaces (une séquence avec sélecteur de variante ou ZWJ reste un seul élément). */
const list = (s: string): string[] => s.split(/\s+/).filter(Boolean);

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: "smileys",
    icon: "😀",
    emojis: list(`
      😀 😃 😄 😁 😆 😅 🤣 😂 🙂 🙃 😉 😊 😇 🥰 😍 🤩 😘 😋 😛 😜 🤪 😝 🤑 🤗 🤭 🤫 🤔 🤐 🤨 😐 😑 😶
      😏 😒 🙄 😬 😌 😔 😪 😴 😷 🤒 🤕 🤢 🤮 🥵 🥶 🥴 😵 🤯 🤠 🥳 😎 🤓 🧐 😕 😟 🙁 😮 😯 😲 😳 🥺 😦
      😧 😨 😰 😥 😢 😭 😱 😖 😣 😞 😓 😩 😫 🥱 😤 😡 😠 🤬 😈 👿 💀 💩 🤡 👻 👽 🤖
      👋 🤚 ✋ 🖖 👌 🤏 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ 👍 👎 ✊ 👊 🤛 🤜 👏 🙌 👐 🤲 🤝 🙏 💪 🧠 👀
      👶 🧒 👦 👧 🧑 👨 👩 🧓 👴 👵 👮 🕵️ 💂 👷 🤴 👸 🧙 🧛 🧟 🙋 🙅 🙆 🤷 🤦 🏃 🚶 💃 🕺
    `),
  },
  {
    id: "animals",
    icon: "🐻",
    emojis: list(`
      🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🙈 🙉 🙊 🐔 🐧 🐦 🐤 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🐛
      🦋 🐌 🐞 🐜 🦗 🕷️ 🦂 🐢 🐍 🦎 🦖 🦕 🐙 🦑 🦐 🦞 🦀 🐡 🐠 🐟 🐬 🐳 🐋 🦈 🐊 🐅 🐆 🦓 🦍 🐘 🦛 🦏
      🐪 🐫 🦒 🦘 🐃 🐂 🐄 🐎 🐖 🐏 🐑 🐐 🦌 🐕 🐩 🐈 🐓 🦃 🦚 🦜 🦢 🕊️ 🐇 🦝 🦨 🦡 🦦 🦥 🐁 🐀 🐿️ 🦔
      🌵 🎄 🌲 🌳 🌴 🌱 🌿 ☘️ 🍀 🍃 🍂 🍁 🍄 🌾 💐 🌷 🌹 🥀 🌺 🌸 🌼 🌻 🌞 🌝 🌚 🌕 🌙 🌎 🪐 ⭐ 🌟 ✨
      ⚡ ☄️ 💥 🔥 🌪️ 🌈 ☀️ 🌤️ ⛅ 🌥️ ☁️ 🌧️ ⛈️ 🌩️ 🌨️ ❄️ ☃️ ⛄ 🌬️ 💨 💧 💦 🌊
    `),
  },
  {
    id: "food",
    icon: "🍔",
    emojis: list(`
      🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍈 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🍆 🥑 🥦 🥬 🥒 🌶️ 🌽 🥕 🧄 🧅 🥔 🍠 🥐 🥯
      🍞 🥖 🥨 🧀 🥚 🍳 🧈 🥞 🧇 🥓 🥩 🍗 🍖 🌭 🍔 🍟 🍕 🥪 🥙 🧆 🌮 🌯 🥗 🥘 🍝 🍜 🍲 🍛 🍣 🍱 🥟 🍤
      🍙 🍚 🍘 🍥 🥠 🥮 🍢 🍡 🍧 🍨 🍦 🥧 🧁 🍰 🎂 🍮 🍭 🍬 🍫 🍿 🍩 🍪 🌰 🥜 🍯 🥛 ☕ 🍵 🧃 🥤 🍶 🍺
      🍻 🥂 🍷 🥃 🍸 🍹 🧉 🍾 🧊 🥄 🍴 🍽️ 🥣 🥡 🥢 🧂
    `),
  },
  {
    id: "activities",
    icon: "⚽",
    emojis: list(`
      ⚽ 🏀 🏈 ⚾ 🥎 🎾 🏐 🏉 🥏 🎱 🪀 🏓 🏸 🏒 🏑 🥍 🏏 🥅 ⛳ 🪁 🏹 🎣 🤿 🥊 🥋 🎽 🛹 🛷 ⛸️ 🥌 🎿 ⛷️
      🏂 🏋️ 🤼 🤸 ⛹️ 🤺 🤾 🏌️ 🏇 🧘 🏄 🏊 🤽 🚣 🧗 🚵 🚴 🏆 🥇 🥈 🥉 🏅 🎖️ 🏵️ 🎗️ 🎫 🎟️ 🎪 🤹 🎭 🎨 🎬
      🎤 🎧 🎼 🎹 🥁 🎷 🎺 🎸 🪕 🎻 🎲 ♟️ 🎯 🎳 🎮 🎰 🧩 🎉 🎊 🎈 🎁 🎀 🎃 🎆 🎇 🧨
    `),
  },
  {
    id: "travel",
    icon: "🚗",
    emojis: list(`
      🚗 🚕 🚙 🚌 🚎 🏎️ 🚓 🚑 🚒 🚐 🚚 🚛 🚜 🛵 🏍️ 🛺 🚲 🛴 🚨 🚔 🚍 🚘 🚖 🚡 🚠 🚟 🚃 🚋 🚞 🚝 🚄 🚅
      🚈 🚂 🚆 🚇 🚊 🚉 ✈️ 🛫 🛬 🛩️ 💺 🛰️ 🚀 🛸 🚁 🛶 ⛵ 🚤 🛥️ 🛳️ ⛴️ 🚢 ⚓ ⛽ 🚧 🚦 🚥 🚏 🗺️ 🗿 🗽 🗼
      🏰 🏯 🏟️ 🎡 🎢 🎠 ⛲ ⛱️ 🏖️ 🏝️ 🏜️ 🌋 ⛰️ 🏔️ 🗻 🏕️ ⛺ 🏠 🏡 🏘️ 🏚️ 🏗️ 🏭 🏢 🏬 🏣 🏤 🏥 🏦 🏨 🏪 🏫
      🏩 💒 🏛️ ⛪ 🕌 🕍 🛕 🕋 ⛩️ 🗾 🎑 🏞️ 🌅 🌄 🌠 🎇 🌇 🌆 🏙️ 🌃 🌌 🌉 🌁
    `),
  },
  {
    id: "objects",
    icon: "💡",
    emojis: list(`
      ⌚ 📱 💻 ⌨️ 🖥️ 🖨️ 🖱️ 💽 💾 💿 📀 📷 📸 📹 🎥 📞 ☎️ 📟 📠 📺 📻 🎙️ ⏱️ ⏲️ ⏰ 🕰️ ⌛ ⏳ 📡 🔋 🔌 💡
      🔦 🕯️ 🧯 🛢️ 💸 💵 💴 💶 💷 💰 💳 💎 ⚖️ 🧰 🔧 🔨 ⚒️ 🛠️ ⛏️ 🔩 ⚙️ 🧱 ⛓️ 🧲 🔫 💣 🧨 🔪 🗡️ ⚔️ 🛡️ 🔮
      📿 🧿 💈 ⚗️ 🔭 🔬 🕳️ 💊 💉 🩸 🧬 🦠 🧫 🧪 🌡️ 🧹 🧺 🧻 🚽 🚿 🛁 🧼 🧽 🛎️ 🔑 🗝️ 🚪 🛋️ 🛏️ 🧸 🖼️ 🛍️
      🛒 🎁 🎈 🎏 🎀 🎊 🎉 🧧 ✉️ 📩 📨 📧 💌 📥 📤 📦 🏷️ 📪 📬 📮 📜 📃 📄 📑 🧾 📊 📈 📉 🗒️ 🗓️ 📆 📅
      🗑️ 📇 🗃️ 🗳️ 🗄️ 📋 📁 📂 🗂️ 🗞️ 📰 📓 📔 📒 📕 📗 📘 📙 📚 📖 🔖 🧷 🔗 📎 🖇️ 📐 📏 🧮 📌 📍 ✂️ 🖊️
      🖋️ ✒️ 🖌️ 🖍️ 📝 ✏️ 🔍 🔎 🔏 🔐 🔒 🔓
    `),
  },
  {
    id: "symbols",
    icon: "❤️",
    emojis: list(`
      ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❣️ 💕 💞 💓 💗 💖 💘 💝 💟 ☮️ ✝️ ☪️ 🕉️ ☸️ ✡️ 🔯 🕎 ☯️ ☦️ 🛐 ⛎ ♈
      ♉ ♊ ♋ ♌ ♍ ♎ ♏ ♐ ♑ ♒ ♓ 🆔 ⚛️ 🉑 ☢️ ☣️ 📴 📳 🈶 🈚 🆚 💮 🉐 ㊙️ ㊗️ 🅰️ 🅱️ 🆎 🆑 🅾️ 🆘 ❌
      ⭕ 🛑 ⛔ 📛 🚫 💯 💢 ♨️ 🚷 🚯 🚳 🚱 🔞 📵 🚭 ❗ ❕ ❓ ❔ ‼️ ⁉️ 🔅 🔆 〽️ ⚠️ 🚸 🔱 ⚜️ 🔰 ♻️ ✅ 🈯
      💹 ❇️ ✳️ ❎ 🌐 💠 Ⓜ️ 🌀 💤 🏧 🚾 ♿ 🅿️ 🚹 🚺 🚼 🚻 🚮 🎦 📶 🈁 🔣 ℹ️ 🔤 🔡 🔠 🆖 🆗 🆙 🆒 🆕 🆓
      0️⃣ 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣ 6️⃣ 7️⃣ 8️⃣ 9️⃣ 🔟 🔢 #️⃣ *️⃣ ▶️ ⏸️ ⏯️ ⏹️ ⏺️ ⏭️ ⏮️ ⏩ ⏪ ⏫ ⏬ ◀️ 🔼 🔽 ➡️ ⬅️ ⬆️ ⬇️
      ↗️ ↘️ ↙️ ↖️ ↕️ ↔️ ↪️ ↩️ ⤴️ ⤵️ 🔀 🔁 🔂 🔄 🔃 🎵 🎶 ➕ ➖ ➗ ✖️ ♾️ 💲 💱 ™️ ©️ ®️ 〰️ ➰ ➿ 🔚 🔙
      🔛 🔝 🔜 ✔️ ☑️ 🔘 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🟤 🔺 🔻 🔸 🔹 🔶 🔷 🔳 🔲 ▪️ ▫️ ◾ ◽ ◼️ ◻️ 🟥 🟧 🟨
      🟩 🟦 🟪 ⬛ ⬜ 🟫 🔈 🔇 🔉 🔊 🔔 🔕 📣 📢 💬 💭 🗯️ ♠️ ♣️ ♥️ ♦️ 🃏 🎴 🀄
    `),
  },
  {
    id: "flags",
    icon: "🏁",
    emojis: list(`
      🏁 🚩 🎌 🏴 🏳️ 🏳️‍🌈 🏴‍☠️ 🇪🇺 🇺🇳 🇫🇷 🇩🇪 🇬🇧 🇺🇸 🇨🇦 🇯🇵 🇨🇳 🇮🇹 🇪🇸 🇵🇹 🇧🇪 🇳🇱 🇱🇺 🇨🇭 🇦🇹 🇮🇪 🇩🇰 🇸🇪 🇳🇴 🇫🇮 🇮🇸 🇵🇱 🇨🇿
      🇸🇰 🇭🇺 🇷🇴 🇧🇬 🇬🇷 🇭🇷 🇸🇮 🇷🇸 🇺🇦 🇷🇺 🇹🇷 🇮🇱 🇸🇦 🇦🇪 🇶🇦 🇰🇼 🇪🇬 🇲🇦 🇩🇿 🇹🇳 🇿🇦 🇳🇬 🇰🇪 🇮🇳 🇵🇰 🇧🇩 🇮🇩 🇲🇾 🇸🇬 🇹🇭 🇻🇳 🇵🇭
      🇰🇷 🇹🇼 🇭🇰 🇦🇺 🇳🇿 🇲🇽 🇧🇷 🇦🇷 🇨🇱 🇨🇴 🇵🇪 🇻🇪
    `),
  },
];

/** Combien d'émojis récents le sélecteur garde (rangée « Récemment utilisés »). */
export const RECENT_EMOJIS_LIMIT = 24;

/** La liste des récents après le choix de `emoji` : en tête, sans doublon, bornée à RECENT_EMOJIS_LIMIT. */
export function withRecentEmoji(recent: readonly string[], emoji: string): string[] {
  return [emoji, ...recent.filter((e) => e !== emoji)].slice(0, RECENT_EMOJIS_LIMIT);
}

type PickerText = Record<EmojiCategoryId, string> & { title: string; recentRow: string; noRecent: string; hint: string };

const TEXT: Record<IndicatorLanguage, PickerText> = {
  fr: {
    title: "Émojis",
    recent: "Récents",
    smileys: "Smileys et personnes",
    animals: "Animaux et nature",
    food: "Nourriture et boissons",
    activities: "Activités",
    travel: "Voyages et lieux",
    objects: "Objets",
    symbols: "Symboles",
    flags: "Drapeaux",
    recentRow: "Récemment utilisés",
    noRecent: "Les émojis choisis s'afficheront ici.",
    hint: "Choisissez un émoji, puis cliquez sur le graphique pour le poser.",
  },
  en: {
    title: "Emojis",
    recent: "Recent",
    smileys: "Smileys & people",
    animals: "Animals & nature",
    food: "Food & drink",
    activities: "Activities",
    travel: "Travel & places",
    objects: "Objects",
    symbols: "Symbols",
    flags: "Flags",
    recentRow: "Recently used",
    noRecent: "Emojis you pick will show up here.",
    hint: "Pick an emoji, then click the chart to place it.",
  },
  es: {
    title: "Emojis",
    recent: "Recientes",
    smileys: "Emoticonos y personas",
    animals: "Animales y naturaleza",
    food: "Comida y bebida",
    activities: "Actividades",
    travel: "Viajes y lugares",
    objects: "Objetos",
    symbols: "Símbolos",
    flags: "Banderas",
    recentRow: "Usados recientemente",
    noRecent: "Los emojis que elijas aparecerán aquí.",
    hint: "Elige un emoji y haz clic en el gráfico para colocarlo.",
  },
};

/** Textes du sélecteur dans la langue de l'interface (celle des noms d'indicateurs : `indicatorLanguage` / `locale`). */
export function emojiPickerText(): PickerText {
  return TEXT[getIndicatorLanguage()];
}
