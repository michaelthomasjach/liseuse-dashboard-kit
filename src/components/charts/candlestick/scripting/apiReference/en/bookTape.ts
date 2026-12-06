/** English counterpart of `../bookTape.ts` (`book.*`, `tape.*`). Mirrors the French file block for block: same
 *  section ids, same block kinds and order, same keywords, signatures and code. Keep both in step. */
import { fnsEn, t, type ScriptReferenceSection } from "../blocks";

export const BOOK_SECTION_EN: ScriptReferenceSection = {
  id: "book",
  title: "book.*",
  group: "Script API",
  blocks: [
    t(
      "The resting order book, read at the bar being executed. What price does not tell: not what traded, but what is waiting — and at what price."
    ),
    t(
      "This library has no data source and invents none. The book comes from the application (the chart's depth prop). Without it, book.available() answers false and every other method returns empty: a script written for the book then runs without drawing anything, which is the intended behaviour. A liquidity map inferred from candles would be a drawing of the volume bar it came from, and nothing would let the eye notice."
    ),
    t(
      "The feed is bucketed by bar before a script sees it: the time resolution of everything below is the chart's, not the feed's. A feed that publishes ten snapshots within one candle gives ten observations to that column, not ten columns."
    ),
    t(
      "One distinction carries all iceberg detection and is worth stating once: book.sizeAt gives the DISPLAYED size, tape.volumeAt the EXECUTED volume. They are two different numbers at the same price, and their gap is what gives away a hidden order. A feed that confused them would not make detection wrong: it would make it meaningless."
    ),
    ...fnsEn([
      {
        signature: "book.available()",
        keywords: ["book.available"],
        purpose:
          "Whether the application provided a book. Query it before anything else: it is what lets the same script run on a chart that has one and on a chart that does not.",
        params: [],
        returns: "true or false.",
        example: `if (!book.available()) return;`,
      },
      {
        signature: "book.bids() / book.asks()",
        keywords: ["book.bids", "book.asks"],
        purpose:
          "The resting levels on each side, as they were at the candle's last snapshot — the book at its close. Sorted best first.",
        params: [],
        returns: "an array of { price, size }, empty if no snapshot fell within this bar.",
        example: `const meilleurs = book.bids().slice(0, 5);`,
      },
      {
        signature: "book.levels()",
        keywords: ["book.levels"],
        purpose:
          "Both sides in a single list. What a liquidity-map column is drawn from: a map does not distinguish buying from selling, it shows where the size is.",
        params: [],
        returns: "an array of { price, size }.",
        example: `const cellules = book.levels().map((n) => ({ price: n.price, value: n.size }));`,
      },
      {
        signature: "book.best()",
        keywords: ["book.best"],
        purpose: "The best bid, the best ask, and the spread between them.",
        params: [],
        returns: "{ bid, ask, spread } — each null if that side of the book is empty.",
        example: `const centre = (book.best().bid + book.best().ask) / 2;`,
      },
      {
        signature: "book.sizeAt(price, tolerance?)",
        keywords: ["book.sizeAt"],
        purpose:
          "The largest DISPLAYED size seen at this price during the candle, across all snapshots. The maximum rather than the last value: it is the denominator of iceberg detection, and reading the last snapshot would make a level that was eaten and not yet refilled look like a level that showed nothing.",
        params: [
          "price — the exact price.",
          "tolerance — widens the search to a band around the price, for a feed whose ticks do not land on the script's grid. 0 by default.",
        ],
        returns: "a number, 0 if nothing was seen at this price.",
        example: `const affiche = book.sizeAt(niveau.price, pas / 2);`,
      },
      {
        signature: "book.pressure(depth)",
        keywords: ["book.pressure"],
        purpose:
          "The cumulative size within depth price units below the best bid and above the best ask. The two numbers whose ratio is an imbalance.",
        params: [],
        returns: "{ bid, ask }.",
        example: `const p = book.pressure(0.5);
const desequilibre = (p.bid - p.ask) / (p.bid + p.ask);`,
      },
    ]),
  ],
};

export const TAPE_SECTION_EN: ScriptReferenceSection = {
  id: "tape",
  title: "tape.*",
  group: "Script API",
  blocks: [
    t(
      "The executions that printed on the current bar: where, how much, and who crossed the spread. Provided by the application (the chart's tape prop), like the book."
    ),
    t(
      "The aggressor is the half a raw print does not carry and the feed has to state. A print whose aggressor is not named counts on neither side of the delta: a delta that guessed would be a delta nobody can verify."
    ),
    ...fnsEn([
      {
        signature: "tape.available()",
        keywords: ["tape.available"],
        purpose: "Whether the application provided the tape.",
        params: [],
        returns: "true or false.",
        example: `if (tape.available()) plot.pane("Delta").histogram("Delta", tape.delta());`,
      },
      {
        signature: "tape.volumeAt(price, tolerance?)",
        keywords: ["tape.volumeAt"],
        purpose:
          "The EXECUTED volume at this price over the candle. The numerator of iceberg detection — to compare with what the level ever displayed, never with its current size.",
        params: ["price — the exact price.", "tolerance — band around the price, 0 by default."],
        returns: "a number.",
        example: `const execute = tape.volumeAt(niveau.price, pas / 2);
if (execute > affiche * 8) plot.signal("point", { price: niveau.price, text: "Iceberg" });`,
      },
      {
        signature: "tape.delta()",
        keywords: ["tape.delta"],
        purpose: "Buyer-initiated size minus seller-initiated size, over this candle.",
        params: [],
        returns: "a number, 0 if no print has a named aggressor.",
        example: `plot.pane("Delta").histogram("Delta", tape.delta());`,
      },
      {
        signature: "tape.prints() / tape.volume()",
        keywords: ["tape.prints", "tape.volume"],
        purpose:
          "The candle's raw prints, and their total size. tape.volume() can differ from the candle's volume: they are two sources, and making them match would be an assumption.",
        params: [],
        returns: "an array of { time, price, size, aggressor }, and a number.",
        example: `for (const p of tape.prints()) if (p.size > 1000) console.log(p.price);`,
      },
    ]),
  ],
};
