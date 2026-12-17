import type { IndicatorKind } from "./interfaces/IndicatorKind.interface";

/** English counterparts of `VOLUME_DESCRIPTION` and `INDICATOR_DESCRIPTIONS` (indicatorDescriptions.ts): same keys, same
 *  `InfoText` dialect, same headings in English (« Résumé » → "Summary", « Les bases » → "The basics", « Histoire » →
 *  "History", « Ce qu'il faut rechercher » → "What to look for", « Ce qu'il ne dit pas » → "What it doesn't tell you",
 *  « Réglages » → "Settings"), which `indicatorHelpPage` recognises. The French file stays the reference: a change there
 *  must be carried over here (indicatorDescriptionsLanguage.test.ts checks that every French key has an English entry).
 *  Read through `indicatorDescription` / `volumeDescription`, which pick the language of the interface; Spanish falls
 *  back to English. */
export const VOLUME_DESCRIPTION_EN = `**Volume is the number of shares traded during each candle**, shown as a histogram in its own pane below the price.

Each bar takes the colour of its candle:

- [the up colour]{.up} when the close is greater than or equal to the open;
- [the down colour]{.down} otherwise.

You can see at a glance whether activity was concentrated on rising or falling sessions.

## Why it matters

It is **the only data on the chart that cannot be derived from prices**.

:::note The key idea
Volume measures how many participants actually took part: it is used to **confirm or contradict what prices are saying**.
:::

## The classic readings

:::columns
:::up A breakout on high volume
Clearly above the recent average, it is far more credible than a breakout nobody cares about.
:::
|||
:::warn A rise on declining volume
A move carried by fewer and fewer participants: often near its end.
:::
:::

**An isolated spike after a long decline** often marks a *capitulation*, in other words a turning point.

## What it doesn't tell you

- **Spikes without a signal**: volume naturally swells around earnings releases and market expiries.
- **Always a relative reading**: compare it with its own recent average, on the same instrument. Absolute levels cannot be compared from one stock to another, or from one exchange to another.
- **Not everywhere**: some instruments, such as indices or currencies, have [no really usable volume]{.warn}.

## Settings

The pane can be collapsed to free up space without losing the setting.`;

export const INDICATOR_DESCRIPTIONS_EN: Partial<Record<IndicatorKind, string>> = {
  sma: `**The simple moving average (SMA) is the average of the last N closes, recalculated on every candle.**

Every candle in the window carries exactly the same weight. With each new candle, the most recent one enters the calculation and the oldest one drops out.

The result is a smoothed line, drawn over the price, that follows the underlying trend while ironing out the bumps. It is used to:

- identify the **direction of the trend**;
- spot **dynamic support and resistance**;
- build **crossover signals**, with the price or with another average.

It is also the building block of many other indicators, starting with the Bollinger Bands.

## History

The moving average has no recognised inventor: it is an old statistical tool that smooths a series of numbers to bring out its trend. Market analysts adopted it in the first half of the 20th century, when it was still calculated by hand.

It took hold with the first trend-following systems of the 1950s and 1960s, including those of **Richard Donchian**, built on moving average crossovers, and with the rules for reading price against the 200-day average popularised by **Joseph Granville**.

The **50- and 200-session** averages have since become benchmarks the whole market watches.

## The basics

You choose a period, **20 candles** by default. On each candle, the average of the last 20 closes gives one point; joined together, these points form the line.

:::note The lag
Because every candle counts equally, the average represents the "typical" price of the period, with a lag of about **half of it**: a 20-period SMA roughly describes where the market was ten candles ago.
:::

#### Three things to read

1. **The slope**: rising, falling or flattening, it gives the direction of the trend over the chosen horizon.
2. **The position of the price**: above the line, the market is [supportive]{.up}; below it, [under selling pressure]{.down}.
3. **The distance between price and line**: a price far from its average signals a stretched move, which often comes back toward it.

The period sets the horizon. A short average (10 to 20) hugs the price and reacts quickly; a long one (100 or 200) keeps only the underlying trend. Two or three periods are often combined on the same chart.

A quirk of the simple average: when a very distant close leaves the window, the line can move even though today's price has barely changed. This is the *drop-off effect*, which the exponential average does not have.

:::note Tip: on another indicator
The average can also be placed on a pane: right-click the RSI, the volume or another indicator, then "Add indicator on…". It is then calculated on that pane's series (**14 candles** by default), for example to smooth the RSI or spot volume above its average.
:::

## What to look for

### Confirmation of an uptrend

:::side
In a healthy rise, the price stays above the average, the slope climbs, and pullbacks come to rest on the line before moving on: it acts as [dynamic support]{.up}.

As long as these bounces hold, the trend is intact. A clear close below the average, followed by a flattening slope, is the first sign of exhaustion.

In a downtrend it is the mirror image: the average acts as resistance to rebounds.

[[illustration:example-sma-uptrend|Uptrend: the price stays above the 20-period SMA, and consolidations come to rest on it.]]
:::

### Crossover of two averages

:::columns
:::up Golden cross
The short average moves back **above** the long one: recent prices exceed those of the wider period, and the trend turns up again.
:::
|||
:::down Death cross
The short average falls **below** the long one: the trend has turned down.
:::
:::

Strictly speaking, these names are reserved for the 50 / 200-session pair.

:::side left
This signal [always comes after the top or the bottom]{.warn}: it confirms a reversal rather than announcing it.

[[illustration:example-sma-crossover|Reversal: the 20-period SMA crosses below the 50-period SMA nearly twenty candles after the top.]]
:::

### Price crossing the average

The simplest signal is a close that crosses the average. A close above a falling average draws attention to a possible end of the decline; it gains credibility if the slope then turns up.

On a long average, these crossings are rare and meaningful; on a short one, frequent and far less reliable.

### Trendless market

:::side
When the average flattens and the price crosses it one way and then the other, the market is in a range.

Crossovers follow one another, each arriving after the move it claims to signal: this is [where the moving average loses money]{.warn}. Better to read the range boundaries instead.

[[illustration:example-sma-range|Range: the 20- and 50-period SMAs wander without direction and cross repeatedly, each signal arriving too late.]]
:::

## Summary

:::note
The SMA is the simplest and most universal trend tool: **its slope gives the direction, the price's position the bias, its crossovers the changes of regime**. Its even smoothing makes it a stable benchmark shared by the whole market, at the cost of a significant lag.
:::

It pairs well with:

- an **EMA**, more responsive;
- an indicator that tells whether there really is a trend (**ADX**, **Choppiness Index**);
- the **Bollinger Bands**, which add the dispersion around that same average.

## What it doesn't tell you

:::warn Late by design
It only reacts once the move is under way, and the longer the period, the later. It forecasts nothing; it summarises the past.
:::

In a directionless market it is crossed constantly and its signals contradict each other.

Finally, **only closes count**: it ignores volume and the extremes reached during the session.`,

  ema: `**The exponential moving average (EMA) is an average of closes that gives more weight to the most recent ones.**

Each new close enters the calculation with a fixed weight that depends on the period. The weight of older closes then decays exponentially, without ever quite reaching zero.

It reads exactly like a simple average (slope, price position, crossovers), but it **hugs the price more closely** and flags a reversal sooner. It is preferred when responsiveness matters:

- on short timeframes;
- for crossover signals;
- as a building block for other indicators, starting with the *MACD*.

## History

Exponential smoothing comes from applied statistics and forecasting. It was formalised in the 1950s, notably by **Robert G. Brown** to forecast demand and manage inventories, then by **Charles Holt**, who extended it to trending series.

Its practical appeal was decisive before computers: you only need the previous value and the new data point, without keeping the whole window in memory.

Technical analysts adopted it as calculations became automated. **Gerald Appel**'s MACD, built in the late 1970s on the difference between two exponential averages, did much to spread it.

## The basics

You choose a period, **20** by default. The calculation starts from the simple average of the first N closes; then, on each candle, the average takes a step toward the new close, a larger step the shorter the period.

:::columns
#### 20-period EMA
The latest close weighs about [9.5%]{.accent}.
|||
#### 50-period EMA
The latest close weighs about [4%]{.accent}.
:::

This weight (2 / (N + 1)) is not arbitrary: it gives the EMA **the same average data age** as a simple average of the same period. The two can therefore be compared over the same horizon, the exponential one staying more sensitive to the latest candles.

:::note No drop-off effect
Unlike the simple average, **no data point drops abruptly out of the window**: the line only moves in response to new closes.
:::

It reads like any moving average: the slope gives the direction of the trend, the price's position the bias, the gap between the two how stretched the move is.

The most watched periods are **9, 12 and 26** (the last two are the MACD's), **20, 50 and 200**. Like the SMA, the EMA can also be placed on a pane (right-click, "Add indicator on…"), for example to smooth an RSI; there it starts at 14.

## What to look for

### A faster reaction than the simple average

:::side
At the top or bottom of a move, the EMA bends **before the SMA** of the same period and is crossed by the price sooner.

This lead of a few candles is its whole point: it confirms a reversal faster, at the cost of greater sensitivity to the market's mere pauses.

[[illustration:example-ema-reversal|Reversal: the 20-period EMA turns before the 20-period SMA and follows the decline more closely.]]
:::

### Crossover of two EMAs

:::columns
:::up Short above long
A bullish acceleration.
:::
|||
:::down Short below long
A bearish acceleration.
:::
:::

:::side left
Common pairs: 9 and 21, 12 and 26, 20 and 50. The signal comes earlier than with two simple averages: [an advantage in a trend]{.up}, [a drawback in a range]{.warn}, where false crossovers multiply.

The MACD is nothing more than the gap between two EMAs, plotted in a pane.

[[illustration:example-ema-crossover|Reversal: the 9-period EMA crosses below the 21-period EMA about ten candles after the top, in a single clean crossover.]]
:::

### Dynamic support in a trend

In an established trend, the 20- or 21-period EMA often acts as a support zone: pullbacks come to touch it, then the move resumes.

A decisive close on the other side, followed by the slope turning, signals that the trend is losing its structure.

### Distance from price

The further the price moves from its EMA, the more stretched the move. An exceptional gap compared with what the stock usually does often precedes a pause or a return toward the average, **without saying when**.

## Summary

:::note
The EMA is the moving average for those who want responsiveness: **the same reading as the SMA, but an earlier signal and no drop-off effect**. It is the basis of the MACD and of many crossover systems.
:::

It pairs well with:

- a **slower SMA** for the underlying trend;
- a **regime filter** (ADX, Choppiness Index) to weed out false signals;
- an **oscillator** such as the RSI to judge momentum.

## What it doesn't tell you

:::warn The flip side of responsiveness
What makes it more responsive also makes it **noisier**: more false crossovers during consolidation, for exactly the same reason it is faster in a trend.
:::

It remains an average: lagging the price, descriptive rather than predictive.

And its first values depend on where the loaded history starts: two histories of different lengths give very slightly different values at the beginning, the difference fading as candles accumulate.`,

  wma: `**The weighted moving average (WMA) gives each close a weight proportional to how recent it is**: 1 for the oldest in the window, 2 for the next, and so on up to N for the most recent.

Like the exponential average, it favours the recent past, but with a **clean cut-off**: beyond N candles, a data point no longer counts at all, whereas the exponential average always keeps a trace of it.

Like any moving average, it is used to read the direction of the trend, to place the price relative to it and to generate crossover signals, with a line that stays **closer to the price** than a simple average.

## History

The weighted average has no recognised inventor: giving decreasing weight to older data is one of the simplest ways to favour recent information. It is one of the basic averages described in technical analysis textbooks.

Its recent fame is mainly due to the indicators that use it as a building block, in particular the *Hull Moving Average*, proposed by the Australian **Alan Hull** in the mid-2000s, which combines several weighted averages to reduce lag.

## The basics

You choose a period, **20** by default. For a 20-period WMA, the latest close weighs **20 times more** than the oldest in the window, and the weights decrease evenly in between. The weighted sum is divided by the total of the weights, so the average stays on the price scale.

#### The three averages, for the same period

- the **simple** one gives every close the same weight: it is the slowest;
- the **exponential** one favours the latest closes but keeps a trace of the whole history;
- the **weighted** one also favours the latest closes and forgets everything before the window.

:::note The most responsive of the three
The average age of the WMA's data is about **a third of the period**, against half for the other two.
:::

It only has a muted version of the simple average's drop-off effect: the close leaving the window had the smallest weight, so its departure barely moves the line.

It reads like any moving average: the slope, price crossings, crossovers between two periods. It can also be placed on a pane (right-click, "Add indicator on…"), for example on the RSI or the volume; there it starts at 14.

## What to look for

### A reversal spotted early

:::side
At the top of a trend, the WMA bends and is crossed by the price **sooner than an SMA** of the same period, then follows the decline more closely.

That is what justifies choosing it: reducing lag without switching to a shorter period, which would be noisier still.

[[illustration:example-wma-reversal|Reversal: the 20-period WMA turns and follows the decline well ahead of the 20-period SMA.]]
:::

### Slope and position of price

:::columns
:::up Uptrend
Rising slope, price above.
:::
|||
:::down Downtrend
Falling slope, price below.
:::
:::

A price moving back across a WMA whose slope has **already turned** is a stronger signal than an isolated crossing, which is often just a pause.

### Crossovers

A short WMA crossing a long WMA, or a WMA crossing an SMA of the same period, serves as a trend-change signal.

Because the WMA is fast, these crossovers come early, but they are also [more frequent in a hesitant market]{.warn}.

## Summary

:::note
The WMA is a responsive moving average that **favours recent closes linearly and forgets everything else**. It suits those who want a line close to the price without the noise of a very short period.
:::

It pairs with a slower average for the underlying trend, and a regime filter (ADX, Choppiness Index) to weed out signals taken in a range.

## What it doesn't tell you

The same as its two siblings: it **describes what has just happened**, anticipates nothing, and becomes useless in a directionless market.

:::warn The flip side of responsiveness
Like the exponential average, it produces more false signals as soon as the market hesitates.
:::`,

  vwap: `**The VWAP (*Volume Weighted Average Price*) is the average price actually paid for a security over the period**, each candle counting in proportion to the number of shares traded in it.

A very active session therefore weighs far more than a quiet one: it is not an average of quotes but an average of *transactions*.

It serves as a **fair-price benchmark**: it tells you whether the current price is above or below what buyers paid on average, and therefore whether the period's buyers or sellers have the upper hand.

## History

The VWAP was born on institutional trading desks in the 1980s, as a **benchmark for execution quality**: a fund manager buying a large block of shares in several tranches compares their average price with the day's VWAP.

Academic work on transaction costs then adopted it as a reference measure, and orders executed "at VWAP" became a standard broker service.

Retail traders later took it up as a chart reading level, especially intraday.

## The basics

For each candle, a representative price, the average of the high, the low and the close, is multiplied by the volume traded. These amounts are added up and divided by the total volume: the result is **the average price at which the shares changed hands**.

:::warn A cumulative calculation
Here, the running total starts at **the first candle of the loaded history** and is never reset, neither per session nor per day, unlike the session VWAP of intraday platforms.

The longer the history, the less each new candle weighs, and the more inert the line becomes. That is also why it has no period to set.
:::

It is therefore far more telling over a short window or intraday than over several years of daily candles.

#### How to read it

- **price above the VWAP**: the period's buyers are on average in profit, [buying pressure dominates]{.up};
- **price below**: they are at a loss, [selling pressure dominates]{.down};
- **price returning to the VWAP**: the market is testing the period's "fair" price, a level watched as both support and resistance.

## What to look for

### Price persistently above

:::side
An established uptrend keeps the price above the VWAP: pullbacks stop before touching it, or bounce off it. As long as that holds, [buyers stay in control]{.up}.

A price persistently below characterises, symmetrically, a downtrend.

[[illustration:example-vwap-uptrend|Uptrend: the price stays above the VWAP, which rises slowly beneath it.]]
:::

### The return toward the VWAP

After a fast move that takes the price away from the VWAP, a return toward it is common: it is the level around which most of the trading took place.

Participants watch it as a buy-the-dip zone in an uptrend, or a sell-the-rally zone in a downtrend. A decisive break, on rising volume, signals instead that **the balance of power is shifting**.

### A market in balance

:::side left
When the price oscillates on either side of an almost flat VWAP, nobody dominates.

The VWAP then marks the centre of gravity of the range, and crossing it [carries little signal value]{.warn}.

[[illustration:example-vwap-range|Range: the VWAP flattens in the middle of the zone and the price crosses it in both directions.]]
:::

### An execution benchmark

For anyone who has to buy or sell a position, the VWAP is a yardstick: **buying below the VWAP or selling above it** means doing better than the market's average price over the period.

## Summary

:::note
The VWAP sums up in one line **the average price actually paid**, taking activity into account. It serves as an equilibrium level, dynamic support or resistance, and an execution benchmark.
:::

Cumulative here, it is mostly useful on short histories. It pairs with:

- **volume** itself;
- a market profile (**TPO**) to see where the price spent its time;
- a **moving average** for the trend.

## What it doesn't tell you

Two points specific to this implementation, and the first matters a lot:

- the calculation is **cumulative from the first candle of the loaded history**: over a long history it barely moves and no longer reflects the recent market;
- it relies on volume, and [means nothing without it]{.warn} (indices, some currencies): without volume, nothing is drawn.

Finally, it gives no direction on its own: it is a reference level, not a signal.`,

  bollinger: `**Bollinger Bands frame price between two envelopes that widen or narrow with its volatility.**

Three lines, calculated over the same window:

- in the middle, the **middle band**: a simple moving average;
- on either side, an **upper band** and a **lower band**, placed a chosen number of *standard deviations* away from that average.

:::note The key idea
The standard deviation measures how spread out the closes are: **the bands narrow when the market calms down, and widen when it gets agitated**.
:::

The indicator is used to measure volatility, to place price within its usual range (high or low *relative* to its recent history) and to spot the compression phases that often precede a large move.

## History

The bands were developed by the American analyst **John Bollinger** in the early 1980s. They extend the older idea of envelopes placed at a fixed percentage around a moving average, with one decisive difference: the width is no longer fixed in advance, it **adapts to volatility** as measured by the standard deviation.

Bollinger detailed their use in his book *Bollinger on Bollinger Bands* (2001), where he also introduces two derived indicators: *%b*, the position of price between the bands, and *BandWidth*, their relative width. He recommends not using the bands on their own, but together with indicators from another family.

## The basics

By default, **20 candles and 2 standard deviations**: the middle band is the 20-period SMA of the closes, and the bands sit twice the standard deviation of those same 20 closes away from it.

With these settings, the vast majority of closes stay inside the bands. A touch therefore signals a price that is ++relatively++ high or low compared with its own recent history, not a price that is "too" high or "too" low in absolute terms.

#### Three things to read

1. **The width**: its narrowing or widening tells you whether volatility is falling or rising.
2. **The position of price**: near the upper band, it is high for the period; near the lower band, it is low; around the middle band, it is at its average.
3. **The middle band** itself, which reads like a moving average: its slope gives the trend, and it often acts as support during pullbacks.

:::note Tip: on another indicator
The bands can also be placed on a pane's series: right-click the RSI, the volume or another indicator, then "Add indicator on…".

- **Bollinger(20, 2) on the RSI** shows when momentum leaves its usual range;
- **on the volume**, they pick out unusually active sessions.

Same settings, same three lines and same fill as on price; the value tracked by alerts is the middle band.
:::

## What to look for

### The squeeze

:::side
A marked narrowing of the bands, the *squeeze*, signals a **compression of volatility**.

These calm phases do not last: they frequently precede a sharp breakout, accompanied by a sudden widening of the bands.

[The squeeze does not say in which direction]{.warn}: the first decisive close outside the bands, or another indicator, settles it.

[[illustration:example-bollinger-squeeze|Downtrend: the bands narrow during each consolidation, then widen when the decline resumes.]]
:::

### Price riding a band

:::side left
In a strong trend, price can **ride the upper band for dozens of candles**, touching or crossing it repeatedly without turning. Each touch is then [a sign of strength]{.up}, not a sell signal.

The trend remains intact as long as pullbacks stop around the middle band. A pullback that crosses the middle band and runs all the way to the opposite band signals [a regime change]{.warn}.

In a downtrend, price rides the lower band in the same way.

[[illustration:example-bollinger-uptrend|Uptrend: price rides the upper band during the rallies, and pullbacks stop around the middle band.]]
:::

### The return to the middle band in a range

:::side
Without a trend, the middle band drifts sideways and price moves from one band to the other: a touch of the upper band is followed by a return to the middle band, then often to the lower band.

This is **the only context** in which selling the upper band and buying the lower band makes sense, and you need to stop as soon as the bands start to widen.

[[illustration:example-bollinger-range|Range: price touches the two bands alternately and returns toward the middle band each time.]]
:::

### Double bottoms and double tops

:::columns
:::up Double bottom (W)
A first low **pierces the lower band**, then a second low at the same price level, or even lower, **stays inside the bands**: selling pressure is weakening, even if price does not show it yet.
:::
|||
:::down Double top (M)
The mirror pattern, at the top: the first peak pierces the upper band, the second stays inside. It signals a rally running out of steam.
:::
:::

These readings, which John Bollinger describes as W and M patterns, are best confirmed by an oscillator such as the RSI.

## Summary

:::note
Bollinger Bands sum up at a glance the **trend** (the middle band), **volatility** (the width) and the **relative position of price** (its place between the bands).
:::

They are read differently depending on the context:

- **in a trend**, price riding a band confirms the move;
- **in a range**, the bands act as boundaries;
- **in every case**, a squeeze announces a revival of volatility.

They pair well with a momentum oscillator (RSI, MACD) to judge the strength of a move, with the ATR for volatility in absolute terms, and with the Choppiness Index to tell whether the market is directional.

## What they don't tell you

:::warn The classic mistake
Treating a touch of the upper band as a sell signal. In a strong trend, the touch indicates a **statistically extreme** move, not a reversal.
:::

The squeeze announces a move without giving **either its direction or its timing**.

And the standard deviation assumes prices neatly distributed around their average: markets produce more extremes than this model allows, so band breakouts are more frequent than the statistics would suggest.`,

  donchian: `**Donchian channels frame the price between the highest high and the lowest low of the last N candles.**

Three lines:

- the **upper band**, the highest point reached over the window;
- the **lower band**, the lowest;
- the **base**, halfway between the two.

It is a band indicator, like the Bollinger Bands, but built on **price extremes** rather than a standard deviation. It is used to measure volatility (the width of the channel) and above all to **spot breakouts**: a price touching the upper band sets a new high for the period, a price touching the lower band a new low.

## History

The indicator is named after **Richard Donchian** (1905-1993), an American commodity fund manager often described as the father of trend following.

As early as the 1950s, he formalised fully mechanical buy and sell rules based on breaks of recent highs and lows. The best known, the "four-week" rule, buys a break of the highest high of the last 20 sessions and sells a break of the lowest low.

These rules fed generations of systems, including that of Richard Dennis's *Turtle Traders* in the 1980s: entry on a break of the 20-day (or 55-day) channel, exit on a break of a shorter one.

## The basics

You choose a number of candles, **20** by default. The upper band is the highest point reached over that window, the lower band the lowest (wicks count, not just closes), and the base the average of the two.

:::note Bands that move in steps
A band only moves when a new extreme enters the window, or when the old one leaves it. **A flat step means the period's record still stands.**
:::

The **width of the channel measures volatility**: it widens when the price has moved a lot over the period and narrows when the market calms down.

When the price reaches a band, it is overbought (upper band) or oversold (lower band) in Donchian's sense. Two outcomes are possible:

1. the breakout **confirms the trend**, and the price carries on clearly in the same direction;
2. the trend is already established, and the breakout heralds a **slight pullback** before the move resumes.

## What to look for

### Confirming an uptrend

:::side
In a clear uptrend, the price keeps coming back to touch the upper band. Each touch is a new high for the period: [a sign of strength]{.up}, not of excess.

The more frequent these touches, the stronger the trend. The base and the lower band climb in steps beneath the price.

[[illustration:example-donchian-uptrend|Uptrend: the price touches the upper band repeatedly, while the base and the lower band climb in steps beneath it.]]
:::

### Confirming a downtrend

:::side left
The mirror case: in an established decline, the price leans on the lower band again and again.

Each touch is a new low for the period, and their repetition reflects [a strengthening downtrend]{.down}.

[[illustration:example-donchian-downtrend|Downtrend: the price keeps returning to the lower band, and the bands step down.]]
:::

### Short-term overbought and oversold

A trend breathes. Excesses in the opposite direction are often temporary:

:::columns
#### During a rise
A pullback to the base, or even a brief touch of the lower band, is **short-term oversold**. It does not call the trend into question as long as the lower band and the base keep rising.
|||
#### During a decline
A rebound to the base or the upper band is a **temporary overbought** condition: the decline often resumes afterwards.
:::

### Range and narrowing

:::side
Without a trend, the bands turn flat and the price touches one, then the other: [breakouts fail]{.warn} and fall back into the channel.

A channel that narrows over time signals falling volatility; breakout systems watch for the exit from such a narrow channel.

[[illustration:example-donchian-range|Range: flat bands, the price moves from one band to the other without a lasting breakout.]]
:::

## Summary

:::note
Donchian channels measure volatility and place the price between its recent extremes. They work best **in a clearly established trend**: in a rise, frequent touches of the upper band reinforce the trend; in a decline, touches of the lower band do the same.
:::

Conversely, an oversold reading during a rise, or an overbought one during a decline, is often temporary.

Correctly identifying the underlying trend is therefore the key. The channels pair well with tools that qualify it: trend lines, the **ADX** (+DI / −DI) or a **long moving average**.

## What they don't tell you

A touched band is a past fact: the channel only records a new extreme, **it does not forecast what comes next**.

- In a range, [false breakouts are the rule]{.warn} rather than the exception.
- The indicator ignores volume: a breakout on thin trading carries less weight than it seems.

## Settings

The **Offset** (0 by default) shifts the channels to the right or to the left. With an offset of 1, each candle is compared with the previous candle's channel: a close above the upper band is then a genuine break of the previous high.`,

  rsi: `**The RSI (*Relative Strength Index*) is an oscillator that compares the size of recent gains with that of recent losses, on a bounded scale from 0 to 100.**

It measures the speed and strength of price changes, in other words the market's *momentum*. It is displayed in its own pane: its scale has nothing to do with the price scale.

:::warn A reading trap
An RSI of 70 means gains have largely outweighed losses over the window, ++not++ that the price is "too high" in absolute terms.
:::

It is used to:

- spot **excesses** (overbought, oversold);
- detect **exhaustion**, through divergences;
- gauge the market's **bias** around its 50 midline.

## History

The RSI was created by the American engineer **J. Welles Wilder Jr.** and published in 1978 in his book *New Concepts in Technical Trading Systems*, the same work that introduced the ATR, the Parabolic SAR and the directional movement system (ADX). Wilder proposed the **14**-period setting and the **70** and **30** thresholds, still used as defaults today.

Despite its name, it does not compare a security with the market, as "relative strength" does in the classic sense: it compares a security **with itself**.

Later practitioners, notably Andrew Cardwell and Constance Brown, showed that its range of fluctuation shifts with the trend, which greatly enriched how it is read.

## The basics

On each candle, the change in close is classified as a gain or a loss. Gains and losses are smoothed separately over the period (**14** by default), using Wilder's own smoothing method, then compared:

- when gains dominate, the RSI [rises toward 100]{.up};
- when losses dominate, it [falls toward 0]{.down};
- when they balance out, it hovers [around 50]{.muted}.

#### The reference levels

:::columns
:::up Above 70: overbought
Gains have clearly dominated.
:::
|||
:::down Below 30: oversold
Losses have clearly dominated.
:::
:::

The **50** line, the midline, separates bullish bias from bearish bias.

:::note These thresholds must be read in context
In a solid uptrend, the RSI tends to move **between 40 and 80** and can stay above 70 for weeks; in a downtrend, rather **between 20 and 60**. Selling at the first cross above 70 in an uptrend often means exiting at the start of the move.
:::

The period sets the sensitivity: shorter, the RSI becomes jumpy and often hits the extremes; longer, it smooths out and hardly ever reaches them.

## What to look for

### Overbought and oversold in a range

:::side
In a trendless market, the RSI swings back and forth between its two thresholds: moves above 70 accompany the range highs, moves below 30 the lows.

The classic signal is not the entry into the zone but the **exit**: an RSI falling back below 70, or rising back above 30, indicates that the excess is fading.

[[illustration:example-rsi-range|Range: the RSI swings from one threshold to the other in step with the price highs and lows.]]
:::

### A trend range

:::side left
In an uptrend, the RSI holds **above 40 to 50** and often visits the overbought zone; its pullbacks stop before 30. The reverse holds in a downtrend.

[An early sign of a regime change]{.warn}: an RSI that can no longer hold its usual range, dropping below 40 in the middle of an uptrend for example.

[[illustration:example-rsi-uptrend|Uptrend: the RSI never drops below 50 and often rises above 70.]]
:::

### Divergences

:::columns
:::down Bearish divergence
The price sets a **new high**, the RSI a **lower peak**: momentum is fading, before the price turns.
:::
|||
:::up Bullish divergence
The price sets a **new low**, the RSI a **higher trough**: the mirror image.
:::
:::

:::side
A divergence is ++not an entry signal on its own++: it can repeat several times before the reversal, and is confirmed by a break in the price structure (a previous trough taken out, a broken trend line).

The "Divergences" option in the settings draws them automatically, between two RSI pivots, in the pane and on the price.

[[illustration:example-rsi-divergence|Reversal: the price climbs to the top through successive higher highs, while the RSI peaks decline; the fall follows.]]
:::

### Crossing 50

An RSI moving back **above 50** indicates that gains dominate again over the period; **below it**, that losses have taken over.

Slower than the thresholds, this level serves as a **trend filter**: favour buying as long as the RSI holds above 50. The midline can be shown from the Style tab.

## Summary

:::note
The RSI measures **momentum** on a fixed scale from 0 to 100. Its 70 and 30 thresholds flag excesses, to be read in context: **a reversal signal in a range, a sign of strength in a trend**.
:::

Its divergences with price and its position relative to 50 are often more informative than the raw thresholds. It pairs well with:

- a **trend** tool: moving averages, ADX;
- the **Choppiness Index**, to tell whether the market is ranging;
- the **MACD**, for another reading of momentum.

The "RSI: oversold and overbought zones" variant adapts the thresholds to the security's own behaviour.

## What it doesn't tell you

An extreme is not a deadline: the RSI says a move is **unusual**, never that it will stop, nor when.

- It measures neither the size of the move in price terms, nor volumes.
- Its thresholds are the same for every security, whereas some live permanently near the extremes and others almost never go there.`,

  rsiZones: `**This indicator is an RSI that remembers its own extremes.**

On top of the RSI curve and its two thresholds, it draws four horizontal lines, taken from the **last 30 visits** to each zone:

:::columns
:::down In overbought
- the **average** of the peaks reached;
- the **highest** of those peaks.
:::
|||
:::up In oversold
- the **average** of the troughs reached;
- the **lowest** of those troughs.
:::
:::

The same lines can be added to the classic RSI by ticking "Computed overbought and oversold lines".

:::note The question it asks
*On this security, and lately, how far does an excess usually go?* An RSI of 25 does not mean the same thing on a stock that rarely drops below 30 as on one that regularly hits 15.
:::

## History

The RSI was published by **J. Welles Wilder** in 1978, in *New Concepts in Technical Trading Systems*, with the **70 and 30** thresholds.

These thresholds are fixed and the same for every market. Practitioners soon tried to adapt them to each security's own behaviour: 80 / 20 thresholds for volatile stocks, dynamic thresholds…

This indicator follows that idea: it **measures the instrument's actual excesses** rather than applying a standard to it.

## The basics

The RSI calculation is unchanged: Wilder smoothing over N closes, **14** by default. Then:

1. each **visit above the overbought threshold** (70 by default, consecutive candles) gives a **peak**: the RSI's highest value during that visit;
2. each **visit below the oversold threshold** (30 by default) gives a **trough**: the lowest value during that visit;
3. over the last 30 peaks, the **average** and the **highest** become two lines; over the last 30 troughs, the **average** and the **lowest**, two more. Their value is written on the right of the pane.

Counting peaks rather than candles prevents a long visit to a zone from weighing more than a short one: **each excess counts once, at its own height**.

The lines are measured up to the last candle of the history (or up to the replay cut-off): they do not move when you scroll the chart. A zone the RSI has never entered has no line; a visit still in progress counts with its current peak.

## What to look for

### A "normal" or unusual excess

:::side
An RSI reaching its zone's **average** line is in an ordinary excess for this security.

An RSI going past the **extreme** line exceeds all its recent peaks: [a rare excess]{.warn} that deserves attention. Possible exhaustion, or on the contrary the start of a move of a different scale.

[[illustration:example-rsiZones-range|Range: the RSI swings between its zones, and the average lines mark the security's usual excess.]]
:::

### Asymmetric zones

:::side left
Compare the two zones. In an uptrend, the RSI often goes overbought and rarely oversold: the overbought line is high and well fed, the oversold one absent or close to 30.

The asymmetry of the lines **sums up the market's bias** over the period.

[[illustration:example-rsiZones-uptrend|Uptrend: frequent visits to overbought, little or no oversold.]]
:::

### Tailor-made thresholds

The average lines make good custom thresholds: a signal such as "RSI below its average oversold" adapts to the security, whereas "RSI below 30" adapts to nothing.

They are styled like levels in their own right (colour, style, opacity) so they stay readable without drowning the curve.

## Summary

:::note
The zone RSI puts each excess back into the security's recent history: **the average tells you what is usual, the extreme what is exceptional**, for oversold as for overbought.
:::

The larger the number of peaks used, the more stable these markers; the smaller, the more closely they follow the current market regime.

## What it doesn't tell you

A past extreme is **neither a floor nor a ceiling**: the RSI can always go further.

:::warn As with the RSI
An excess is not a deadline: it says a move is unusual, never that it is about to stop.
:::`,

  chop: `**The Choppiness Index (CHOP) measures whether the market is moving forward or going round in circles**, on a scale of roughly 0 to 100.

It says nothing about the **direction** of the move: it measures its *nature*. It sits in its own pane.

:::columns
:::note Low value: the market is moving
A **directional** market, moving decisively, up or down.
:::
|||
:::warn High value: it is going in circles
A **choppy** market, with no direction, moving back and forth.
:::
:::

It is mainly used as a **filter**: choosing between a trend-following method and a range method, and discarding the false signals of trend tools when the market hesitates.

## History

The Choppiness Index is attributed to the Australian commodity trader **E. W. Dreiss**, who drew on chaos theory and fractal geometry.

The index compares the length of the path travelled by the price with the range it actually covered, an idea close to the *fractal dimension* of a curve: a straight line is "simple", a zigzagging line fills more of the space.

Its usual thresholds, **61.8** and **38.2**, are borrowed from the Fibonacci ratios, widely used in technical analysis.

## The basics

Over the window (**14 candles** by default), the indicator takes two measurements:

:::columns
#### The path
The sum of each candle's range, gaps included: the distance travelled **candle after candle**.
|||
#### The extent
The gap between the highest high and the lowest low of **the whole window**: the ground actually covered.
:::

It then compares the two on a logarithmic scale, brought back to 0-100.

:::note The intuition
If the price has travelled a long way candle after candle but ends up in the same corridor it started in, it has been going back and forth: **the value rises**. In a straight line, path and extent come closer together: **it falls**.
:::

#### The reference levels

- above roughly [**61.8**]{.warn}: an undecided market, consolidating or ranging;
- below roughly [**38.2**]{.accent}: a directional, trending market;
- in between: [a transition zone, with no clear verdict]{.muted}.

Extreme values do not last: after a very clear trend (very low CHOP), the market ends up resting; after a long consolidation (very high CHOP), a trend eventually starts again.

## What to look for

### A trend in progress

:::side
A CHOP falling **below 38.2** confirms that the market is moving.

This is the context in which trend-following tools (moving averages, breakouts, trailing stops) work best.

The lower it goes, the straighter the move, and the more stretched it is.

[[illustration:example-chop-uptrend|Stepwise rise: the CHOP dives below 38.2 during each leg up and climbs back above 61.8 during the consolidations.]]
:::

### A consolidation

A CHOP rising **above 61.8** signals a hesitant market: moving average crossovers and breakouts often fail there.

:::warn What to do
Lighten trend positions, or switch to range methods: oscillators, buying near the floor and selling near the ceiling.
:::

### The exit from consolidation

:::side
The most useful signal is the **CHOP falling from high levels**: after a period of hesitation, an index dropping decisively signals that a direction is emerging.

It does ++not say which one++: the price, or a directional indicator, provides it.

[[illustration:example-chop-reversal|Reversal: the pause before the top pushes the CHOP above 61.8; during the fall that follows, it stays below 30.]]
:::

### A filter for another method

The CHOP is rarely used on its own. Paired with a trend signal, it acts as a safeguard:

- take a **moving average crossover** only if the CHOP is **below** a threshold;
- take a **range oscillator** signal only if it is **above**.

## Summary

:::note
The Choppiness Index answers a question that comes before any decision: **is the market trending or ranging?** Low, it validates trend methods; high, it warns against them.
:::

It never gives a direction. It therefore pairs with:

- an indicator that does: moving averages, MACD, ADX with its +DI and −DI;
- in a range, an oscillator such as the RSI.

This library's "Range detection (early)" relies on it.

## What it doesn't tell you

**Nothing about the direction of the move**, only its nature.

- **Descriptive, not predictive**: it observes a regime already in place and takes time to register its change.
- **Conventional thresholds**: 61.8 and 38.2 are not laws; depending on the instrument and the timeframe, other levels sometimes separate the regimes better.
- **Highly dependent on the period**: a slow, wide oscillation can look directional over 14 candles, while it forms a range over a longer horizon.`,

  macd: `**The MACD (*Moving Average Convergence Divergence*) measures the gap between two exponential moving averages of the price, a fast one and a slow one, to track both the trend and its momentum.**

It is read from three elements, drawn in its own pane:

1. **the MACD line**, the difference between the fast EMA and the slow EMA of the closes (**12 and 26** candles by default);
2. **the signal line**, an EMA of the MACD line itself (**9** candles), which smooths it to serve as a reference;
3. **the histogram**, the gap between the two, which shows at a glance whether the move is speeding up or slowing down.

:::columns
#### A trend indicator
The **sign** of the MACD line tells which of the two averages is above the other.
|||
#### A momentum indicator
Its **slope** and the histogram tell whether the gap is widening or closing.
:::

## History

The MACD was created in the late 1970s by **Gerald Appel**, an American fund manager and author. Its 12, 26 and 9 settings have become the universal standard.

The histogram was added in 1986 by **Thomas Aspray**, to anticipate crossovers between the MACD line and its signal line.

Appel set out his whole method in *Technical Analysis: Power Tools for Active Investors* (2005). The name sums up the principle: the two averages *converge* when the trend slows and *diverge* when it accelerates.

## The basics

:::columns
:::up Positive MACD line
The fast EMA is above the slow one: recent prices exceed older ones, the trend is up.
:::
|||
:::down Negative MACD line
The fast EMA is below the slow one: the trend is down.
:::
:::

It crosses zero exactly when the two averages cross. The further it moves from zero, the wider the gap between the averages: **the trend is accelerating**. When it comes back toward zero, they draw closer: **the trend is slowing**.

The signal line follows the MACD line with a delay. The histogram measures the gap between the two:

- **growing** bars show strengthening momentum;
- **shrinking** bars show fading momentum, often before the MACD line itself turns.

A bar takes [the up colour]{.up} when the MACD line is above its signal, [the down colour]{.down} otherwise.

:::warn No bounds
The MACD is expressed **in price units**. Its values cannot be compared from one security to another, nor even between two very different periods of the same security.
:::

## What to look for

### The signal line crossover

:::columns
:::up MACD above its signal
The histogram turns from negative to positive: bullish momentum resumes.
:::
|||
:::down MACD below its signal
The histogram turns from positive to negative: bearish momentum resumes.
:::
:::

It is the MACD's most frequent and fastest signal, and therefore also [the most prone to false starts]{.warn}.

### The zero line cross

The MACD line moving above zero means the fast EMA has crossed above the slow one: **the underlying trend has changed**. A move below zero reads symmetrically.

It is a heavier, later signal than the signal line crossover, often used to confirm it.

### Divergences

:::side
The price makes a new high, but the MACD line makes a lower peak: the gap between the averages is shrinking, momentum is running out. This is a [bearish divergence]{.down}, read like those of the *RSI*; the [bullish divergence]{.up} is the mirror image.

It often gives warning several candles before the lines cross, and only becomes a signal once **confirmed by the price**. The "Divergences" option in the settings draws them automatically, in the pane and on the price.

[[illustration:example-macd-reversal|Reversal: the MACD makes a lower peak while the price is still rising, crosses below its signal, then below zero during the fall.]]
:::

### False signals in a range

:::side left
Without a trend, the MACD oscillates around zero and crosses its signal on every wave: each crossover arrives when the move is already well advanced, and the opposite crossover follows soon after.

A MACD line stuck to zero and a tiny histogram describe a market without momentum, where [its crossovers are best ignored]{.warn}.

[[illustration:example-macd-range|Range: the MACD line crosses its signal and the zero line on every wave, always late.]]
:::

## Summary

:::note
The MACD packs into one pane **the trend** (the sign of the MACD line), **momentum** (its slope and the histogram) and **change signals** (crossovers with the signal and with zero, divergences). Very useful in a trend, it is misleading in a range.
:::

It pairs with:

- a **regime filter** (Choppiness Index, ADX);
- a **bounded oscillator** such as the RSI to judge excesses;
- **moving averages** on the price, of which it is just another reading.

## What it doesn't tell you

It is a **trend-following** indicator, and therefore lagging by design: built on averages, it confirms reversals rather than announcing them, and is especially prone to false crossovers in a directionless market.

- Being unbounded, it defines **no overbought or oversold levels** valid everywhere.
- A shrinking histogram heralds a **slowdown**, not necessarily a reversal.`,

  zigzag: `**The Zig Zag reduces the price curve to its significant highs and lows**, joined by a broken line.

Any move smaller than a deviation threshold, expressed as a percentage, is ignored: only the swings that matter remain.

It is not a signal indicator but a **tool for reading market structure**. It shows:

- the sequence of highs and lows;
- the size of each up or down leg;
- the moment that sequence changes character, that is, when a trend starts to deteriorate.

## History

The idea of filtering out small swings is an old one: it lies at the heart of **Dow theory**, formulated at the end of the 19th century, which defines an uptrend as a series of higher highs and higher lows, and a downtrend as the reverse.

The modern form of the indicator is often traced back to **Arthur A. Merrill**'s work on *filtered waves* (*Filtered Waves*, 1977), which studied market moves exceeding a minimum percentage.

The Zig Zag has since become a staple of charting software, used to count Elliott waves, anchor Fibonacci retracements or spot chart patterns.

## The basics

You choose a deviation threshold, **5%** by default. The calculation follows the price and keeps track of the current extreme: the highest point reached since the last low, or the lowest since the last high.

:::note How a pivot is confirmed
As long as the price has not pulled back by at least the threshold from that extreme, **no pivot is confirmed**: the extreme can still be exceeded. As soon as the pullback reaches the threshold, the extreme becomes a **confirmed pivot**, and the search starts again in the other direction.
:::

#### Two implementation choices to know

- the calculation uses **closes, not wicks**: an intraday spike that did not hold until the close does not count;
- the last leg, still forming, **is deliberately not drawn**. The line always stops at the last confirmed pivot, so a segment already drawn never redraws itself when the market changes its mind.

#### The labels

Each confirmed pivot can carry a label comparing it with the previous pivot of the same kind:

:::columns
- [**HH**]{.up} (*higher high*): a high above the previous one;
- [**LH**]{.down} (*lower high*): a lower high.
|||
- [**HL**]{.up} (*higher low*): a higher low;
- [**LL**]{.down} (*lower low*): a lower low.
:::

The very first high and the very first low have no label: they have nothing to compare with. The length of a segment gives the size of a leg, its slope the speed of the move.

## What to look for

### A healthy trend

:::columns
:::up Uptrend
A series of **HH and HL**: each high exceeds the previous one, each low stays above the previous one.
:::
|||
:::down Downtrend
The mirror image, with **LH and LL**.
:::
:::

As long as the sequence continues, the structure of the trend is intact, even if some pullbacks look brutal candle by candle.

Comparing the length of the legs sharpens the reading: up legs that shorten while pullbacks lengthen betray [a trend running out of steam]{.warn} even before the sequence breaks.

### The break in structure

In a rise, **the first LH or the first LL** is the signal to watch for: the market can no longer exceed its previous high, or it breaks its last low.

It is often the first objective sign of a reversal, and **the last confirmed low** becomes the level whose break validates it. The reasoning is symmetrical in a decline, with the first HL or HH.

### A directionless market

:::side
In a range, the labels alternate with no logic: an HH followed by an LL, then an HL, then an LH. Highs come back to roughly the same level, and so do lows.

The Zig Zag then draws **the range boundaries**, and the regular size of its legs gives its height.

[[illustration:example-zigzag-range|Range: highs and lows return to the same levels, and the labels alternate without forming a sequence.]]
:::

### The leg not yet drawn

:::side left
What is missing matters as much as what is drawn. When the line stops far from the last candle, the current move has not yet been contradicted by a pullback of at least the threshold: it can still extend, and its extreme is not known.

A sharp reversal without a big enough rebound can thus [go a long time without a new pivot]{.warn}.

[[illustration:example-zigzag-reversal|Reversal: the line climbs to the confirmed high then stops; the decline that follows is not drawn, as no 5% rebound has yet confirmed a low.]]
:::

## Summary

:::note
The Zig Zag boils the chart down to its structure: **a sequence of highs and lows confirmed by a deviation threshold**. It is used to qualify the trend (HH and HL, or LH and LL), spot the first break in that sequence and measure the size of moves.
:::

It combines naturally:

- with tools that need anchor points: Fibonacci retracements, support and resistance, chart patterns;
- with a trend indicator (moving average, ADX) to confirm what the structure suggests.

## What it doesn't tell you

:::warn Backward-looking by nature
A pivot is only known after a pullback of at least the threshold, and the line never reaches the last candle. It therefore gives **no real-time signal** and says nothing about the current leg.
:::

- **Everything depends on the threshold**: the same chart can show an intact trend at 5% and a break at 2%.
- **Calculated on closes**, it ignores wicks, which sometimes mark the true extremes of a move.`,

  atr: `**The ATR (Average True Range) measures the average size of price moves, gaps included.**

It answers a simple question: *how much does this instrument usually move in one candle?* It is displayed in its own pane, in price units.

:::warn A volatility indicator, not a trend indicator
The ATR ++never++ says which way the price is going, only how far it travels.
:::

It is mainly used for **calibration**:

- placing a stop outside the usual noise;
- sizing a position;
- judging whether a move is out of the ordinary.

It is also a building block for many other tools, including the Supertrend and the Chandelier Exit.

## History

The ATR was introduced by **J. Welles Wilder Jr.** in 1978, in *New Concepts in Technical Trading Systems*, the same book as the RSI, the Parabolic SAR and the ADX.

Wilder worked on commodity markets, where opening gaps and sessions locked at the daily price limit are common. A simple high-low range underestimated real volatility there: the *true range* was designed to measure it despite those holes.

The ATR has since become practitioners' reference volatility measure. Trend-following systems use it to set position sizes and stop distances, like the "N" volatility of the *Turtle Traders* in the 1980s.

## The basics

The calculation starts from each candle's *true range*, the largest of three values:

1. its range between high and low;
2. the distance between its high and the previous close;
3. the distance between its low and the previous close.

:::note The key idea
The last two distances are what let it **account for opening gaps**, which a simple high-low range would ignore.
:::

The true ranges are then smoothed over the period (**14 candles** by default) with Wilder's average, a slow average that gives each new candle a weight of 1/14.

#### Reading it

- **a rising ATR**: wider candles, a more agitated market;
- **a falling ATR**: a market calming down.

The level is expressed in price units: an ATR of 2 on a stock at 100 means the price travels 2 units per candle on average, or 2%.

## What to look for

### A stop outside the noise

A stop placed one or two times a candle's normal range away will be hit by plain market noise.

Placing it **two or three ATRs** from the entry price keeps it away from those ordinary swings, and adapts it to the instrument automatically: wider on a jumpy stock, tighter on a calm one. This is the principle of ATR-based trailing stops, such as the Supertrend or the Chandelier Exit.

### Constant-risk position sizing

Divide the amount you are willing to lose by the stop distance expressed in ATRs. The resulting size **risks the same amount** on a volatile stock and on a calm one: you buy less of an instrument that moves a lot, more of one that moves little.

### Expansion and contraction

Volatility alternates between calm and agitated phases.

- An ATR contracting for a long time often goes with a **consolidation**.
- A breakout from a range accompanied by an **expanding ATR** is more credible than a limp one.
- A **sudden spike** in the ATR after a long decline often goes with a phase of panic, sometimes close to a low.

### Comparing over time: ATR as a % of price

:::side
In price units, the ATR follows the price level: a stock that doubles sees its ATR double [without being any more agitated]{.warn}.

[[illustration:example-atr-up|Uptrend, ATR in price units: it rises with the price, although the candles are not proportionally more agitated.]]
:::

:::side left
Expressed relative to price (the "As % of price" checkbox, Style tab), it becomes **comparable over time and from one instrument to another**.

[[illustration:example-atr-up-percent|The same series as a % of price: the ATR stays roughly flat, between 1.5 and 2.1%, with no drift from one end to the other.]]
:::

## Summary

:::note
The ATR measures an instrument's **usual move size**, gaps included. It is a calibration tool rather than a decision tool: it tells you where to place a stop, how large a position to take and whether a move is out of the ordinary.
:::

It pairs with a tool that gives direction: moving average, ADX, the structure of highs and lows. It underpins trailing stops (Supertrend, Chandelier Exit) and the expected volatility.

## What it doesn't tell you

**No direction.** It rises in a violent fall as in a surge, and it falls in any calm phase, up or down.

- **In price units**, it is comparable neither from one instrument to another, nor over a long period, unless expressed relative to price.
- **Wilder's smoothing is slow**: an isolated shock, such as an earnings gap, inflates the ATR for many candles afterwards.`,

  supertrend: `**The Supertrend is a trailing stop that never moves back: a single line that gives both the direction of the trend and the level at which it would be invalidated.**

:::columns
:::up Line below the candles
In the up color: the trend is **up**.
:::
|||
:::down Line above them
In the down color: the trend is **down**.
:::
:::

It is a volatility-based **trend-following** indicator. The distance between the line and the price is a multiple of the ATR: it widens when the market gets agitated and tightens when it calms down.

It is used to stay in a trend as long as it holds, to place a stop that follows it, and to signal its reversal.

## History

The Supertrend is generally attributed to the French trader **Olivier Seban**, who popularized it among retail traders.

It is built on the *Average True Range* published by **J. Welles Wilder Jr.** in 1978, and extends an old idea of trend followers: a stop placed a few times the price's volatility away, which is only ever moved in the direction of the position.

Its readability, one line and two colors, has made it one of the most widespread indicators on trading platforms.

## The basics

For each candle, it starts from the **median price** (midway between high and low). It builds two bands, one above and one below, at a distance equal to **multiplier × ATR**: by default, [3 × the 10-candle ATR]{.accent}.

:::note The ratchet rule
As long as the trend keeps the same direction, **the active band can only move closer to the price**. In an uptrend, the lower band rises or stays flat; it never moves back down.
:::

It takes a **close on the other side** of the band for the trend to flip: the line then jumps to the other side of the price and changes color.

#### Three things to read

Only the active band is drawn, so reading it is immediate:

1. **the line's position** gives the regime;
2. **its flip** is the reversal signal;
3. **the distance** between price and line measures the margin left before that flip.

## What to look for

### The trend regime

:::side
A line that stays below the price, in the up color, and **climbs in steps** describes an established uptrend.

Pullbacks come close to the line without closing below it. As long as that holds, [the trend is intact]{.up}, however large the pullbacks may look.

[[illustration:example-supertrend-up|Uptrend: the line stays below the price from start to finish and climbs in steps, without a single flip.]]
:::

### The flip

:::side left
When a close crosses the line, it moves to the other side and changes color: this is the **reversal signal**.

It always comes *after* the top or the bottom, since the price must already have travelled several ATRs the other way. The Supertrend does not try to buy the low or sell the high, but to capture **the body of the move**.

[[illustration:example-supertrend-reversal|Reversal: the line follows the rise below the price, then flips above shortly after the top and follows the decline.]]
:::

### A stop that follows the trend

Since the line never moves back, it makes an excellent **invalidation level**: keep it as a stop, raised candle after candle, as long as the trend holds.

- a line that stays **flat** signals a hesitant market;
- a line that **rises fast**, an accelerating trend.

### Back and forth in a range

:::side
Without a trend, the price crosses the line at every swing and the Supertrend **flips repeatedly**, each signal arriving near the opposite extreme.

[A string of closely spaced flips is information in itself]{.warn}: the market has no direction, and the indicator's signals are no longer reliable.

[[illustration:example-supertrend-range|Range: the line switches sides at every swing, a series of false signals.]]
:::

## Summary

:::note
The Supertrend sums up the trend in one line: **its position gives the direction, its flip the reversal, its level the stop**. Very effective in a clear trend, it loses its footing in a directionless market.
:::

It is worth complementing:

- with a tool that measures whether a trend exists: ADX, Choppiness Index;
- with a reading of structure (highs and lows) or volume, to judge the quality of a flip.

## What it doesn't tell you

:::warn The weakness of every trend follower
**In a sideways market, it flips repeatedly** and strings together false signals.
:::

- **Late flips**, by construction.
- **Gaps**: a gap can send the price well beyond the line, so the actual exit happens further away than the displayed level.
- **No measure of strength**: a line below the price says nothing about how vigorous the rise is.`,

  parabolicSar: `**The Parabolic SAR is a trailing stop that moves closer to the price faster and faster as the trend lasts.**

It appears as a series of dots: [below the candles]{.up} as long as the trend is up, [above them]{.down} as soon as it turns down.

:::note Stop And Reverse
Each dot is the exit level of the current position. When the price reaches it, the indicator exits and **reverses in the other direction in the same move**.
:::

It is above all an **exit and stop-management** tool, much more than an entry tool, designed for trending markets.

## History

The Parabolic SAR was introduced by **J. Welles Wilder Jr.** in 1978, in *New Concepts in Technical Trading Systems*, the book that also introduced the RSI, the ATR and the ADX.

Wilder was looking for a stop that took into account not only price but also **time**: the older a position and the further the trend has progressed, the closer the stop should move.

The settings he proposed, **a step of 0.02 and a cap of 0.20**, have remained the reference values.

## The basics

On each candle, the dot moves forward by a fraction of the distance separating it from the **extreme of the trend**: the highest high in an uptrend, the lowest low in a downtrend.

That fraction, the **acceleration factor**, starts at the step (0.02) and increases by one step at each new extreme, up to the cap (0.2).

:::note Where the parabola comes from
At the start of a trend, the dots move slowly and leave room. **The longer the trend lasts and sets new records, the faster the stop tightens.**
:::

The dot can never enter the range of the two previous candles, however.

#### The reversal

When the price touches the dots, the series **flips to the other side**:

- the new dot starts from the extreme of the previous trend;
- the acceleration factor goes back to the step.

Dots below the close take the up color, those above it the down color.

## What to look for

### An accelerating trend

In an uptrend, the dots rise below the candles and close in on them faster and faster. As long as the price does not touch them, the trend is in place and **the last dot serves as the stop**.

A gap between the dots and the price that shrinks quickly signals [a trend that has aged]{.warn}: the slightest pullback will trigger the exit.

### The reversal

:::side
The dots flipping to the other side of the price is the SAR's signal.

After a long trend, it comes **shortly after the extreme**, because the stop has tightened a lot. It then often marks the end of the move and the start of a correction or reversal.

[[illustration:example-parabolicSar-reversal|Reversal: the dots follow the rise below the candles, apart from two brief flips, then move above shortly after the top and stay there throughout the decline.]]
:::

### Repeated reversals

:::side left
Without a trend, every swing is enough to touch the dots, and the SAR keeps reversing, often near the opposite extreme of the swing.

This is where it is [downright counterproductive]{.warn}: a string of closely spaced flips mainly says the market has no direction.

[[illustration:example-parabolicSar-range|Range: the dots switch sides at every swing, each signal arriving near the opposite extreme.]]
:::

### A trend filter

Because it is always "in position", the SAR is best combined with a tool that says whether a trend exists:

- only take its signals in the direction of a **long moving average**;
- or only when the **ADX** shows a marked trend.

It then serves as a trailing stop, not as a signal generator.

## Summary

:::note
The Parabolic SAR is a trailing stop that **accelerates with the trend**: it leaves room at the start of a move, tightens as the move extends, then reverses when the price touches it.
:::

It excels in clear trends and loses its footing in directionless markets. Complement it with:

- a trend filter: ADX, long moving average;
- other tools for entries.

A Supertrend or a Chandelier Exit offer a slower, volatility-based alternative.

## What it doesn't tell you

:::warn Built for trends
It becomes downright **counterproductive in a range**, where it reverses at every swing.
:::

- **Always in the market**, long or short: it cannot say "no trend".
- **Tightening driven by time and records**, not volatility: in a slow but steady trend, it can exit on a perfectly ordinary pullback.`,

  gaps: `**A gap is a price void between two consecutive candles: a zone where no trading took place.**

Here, two candles form a gap when they do not overlap **at any price level**. Detection does not compare a close with the next open, but the full ranges of the two candles:

:::columns
:::up Bullish gap
A candle's low stays **above the previous candle's high**.
:::
|||
:::down Bearish gap
Its high stays **below the previous candle's low**.
:::
:::

The indicator draws each gap and tracks what becomes of it: filled by a return of the price, or still open.

A gap betrays a **sudden imbalance between buyers and sellers**, most often caused by news released outside the session. The zone left empty then remains a reference point the market tends to revisit.

## History

Gaps have been part of classical chart analysis since its beginnings. **Robert D. Edwards and John Magee**, in *Technical Analysis of Stock Trends* (1948), established the classification still used today: common gap, breakaway gap, continuation (or measuring) gap and exhaustion gap, each read according to where in the trend it appears.

The Japanese candlestick tradition knows them too, under the name **windows**: a window opened in the direction of the trend confirms it, and its zone then acts as support or resistance. This terminology was popularised in the West by **Steve Nison** in the early 1990s.

## The basics

A **minimum gap** in percent (**0.1%** by default) filters out insignificant gaps, so that a noisy intraday series does not flag a gap at every fraction of a cent.

Each gap is shown as a **rectangle covering the price zone left empty**, in the up or down color depending on its direction.

#### Filled or open

The indicator then looks for the first candle whose range comes back into that zone, even only partially:

- if it finds one, the rectangle stops there and the gap is marked [filled]{.muted}, in a paler color;
- otherwise, it runs to the edge of the data.

:::note The whole point of the tool
**An unfilled gap remains a zone of imbalance**, often watched as a magnet, or as potential support and resistance when the price returns.
:::

## What to look for

### The breakaway gap

It appears at the **exit from a consolidation zone** or at the break of a major level: the price leaves its range, leaving a void behind it.

Accompanied by volume well above average, it is a sign of a change of opinion in the market. It often remains unfilled for a long time, and [a breakaway gap that stays open confirms the breakout]{.up}.

### The continuation gap

In the middle of a trend, after an initial move is already under way, a new gap in the same direction reflects an **accelerating trend**.

Chartists also call it a *measuring gap*, because it often sits around the middle of the move: the distance travelled before it gives an idea of how much may be left to go.

### The exhaustion gap

It occurs **at the end of a long, fast move**, often on record volume: a final burst, after which the price stalls and quickly comes back to fill the void.

[A gap filled within the next few candles]{.warn} is the hallmark of exhaustion. Followed by a gap in the opposite direction, it isolates a small zone between the two: an *island reversal*.

### The open gap as a reference point

An open gap marks a zone the price has never traded. When the price returns, its nearest edge often acts as:

- **support**, for a bullish gap;
- **resistance**, for a bearish gap.

Conversely, many practitioners expect the price to come back and fill it sooner or later. Common gaps, small and without particular context, are usually filled quickly and lack this value as a reference point.

## Summary

:::note
Gaps flag the market's **sudden imbalances**, and the indicator tracks their fate: filled or still open. Their meaning depends entirely on context: range exit, mid-trend, end of a move.
:::

That meaning is often confirmed after the fact, depending on whether they are filled quickly or not. Read them with volume, the structure of the trend (Zig Zag, support and resistance) and the candlestick patterns around them.

## What it doesn't tell you

- **Their number means nothing in itself**: on daily candles, most gaps are simply the difference between two sessions.
- **No classification**: a gap's type (breakaway, continuation, exhaustion) is often known only in hindsight, and the indicator does not classify it.
- **A partial fill is enough**: a gap is declared filled as soon as a candle comes back into the zone; a complete fill may take longer.`,

  patternRecognition: `**This indicator automatically spots the classic chart patterns forming on the most recent candles.**

It looks for:

- double tops and double bottoms, head and shoulders;
- triangles, flags, cup and handle;
- the diamond and the Wolfe wave;
- short-term support and resistance.

It works on a recent window: **at most 20 candles** ending at the end date set in the settings, by default the last candle, so it moves forward on its own. It does not inventory the history: it tells you **what is taking shape right now**.

Each pattern found is drawn with its name, in the color of its bias.

## History

Chart analysis was born from the observation of stock prices at the end of the 19th century, in the wake of **Charles Dow**.

In the 1930s, **Richard W. Schabacker** produced its first systematic catalog (*Technical Analysis and Stock Market Profits*, 1932). His brother-in-law **Robert D. Edwards**, with **John Magee**, extended it in *Technical Analysis of Stock Trends* (1948), which remains the reference for reversal and continuation patterns: head and shoulders, double tops, triangles, flags, diamonds.

Other patterns came later: the **cup and handle** was described by **William O'Neil** in *How to Make Money in Stocks* (1988), and the **Wolfe wave** bears the name of its author, **Bill Wolfe**.

## The basics

The indicator first identifies the **pivot points** of the window:

- a **swing high**: a candle whose high is strictly above that of its two immediate neighbors;
- a **swing low**: a candle whose low is strictly below that of its neighbors.

It then tests each pattern family on these pivots, with numerical criteria.

#### The criteria

- **Double top** (or **double bottom**): the last two swing highs within 1.5% of each other, separated by a trough of at least 2%.
- **Head and shoulders** (or **inverse**): on the last three swing highs, a head exceeding both shoulders by at least 1%, with shoulders level to within 3%.
- **Triangles**: the slopes of the line of highs and of the line of lows are compared.
  - ascending: flat ceiling and rising lows;
  - descending: falling highs and flat floor;
  - symmetrical: two converging lines.
- **Flag**: a directional move worth at least three times the average candle range (the pole), followed by a consolidation half as wide as that move.
- **Cup and handle**: a rim returning to within 5% of the starting point, followed by a pullback that retraces at most half the depth of the cup.
- **Diamond**: swings that widen, then narrow.
- **Wolfe wave**: five alternating pivots, each extreme exceeding the previous one of the same kind.
- **Support and resistance**: pivots close in price, grouped into a level.

#### The drawing

Each pattern is a polyline through its points, with its name at the last point. The flag is dotted; support and resistance are dotted horizontal lines running to the right edge.

- [bullish]{.up} patterns: up color;
- [bearish]{.down} patterns: down color;
- neutral patterns (symmetrical triangle, diamond): the indicator's color.

If two patterns end on the same candle, only the first in list order is displayed.

## What to look for

### Reversal patterns

The double top, the head and shoulders and their inverse versions announce the possible end of a trend. They only make sense **after a trend to reverse**: a double top in the middle of a range is just one more swing.

:::warn Validation is yours to watch
The pattern is classically validated only by the break of its *neckline*: the trough between the two tops, or the line joining the troughs on either side of the head. The indicator does ++not check this++.
:::

### Continuation patterns

Triangles and flags describe a **pause within a trend**.

- The **flag** follows a fast move and most often resolves in the direction of that move.
- The **ascending triangle** carries a [bullish bias]{.up}, the **descending** one a [bearish bias]{.down}.
- The **symmetrical** one is neutral and is read in the direction of the preceding trend.

Here too, the signal is the exit from the pattern, preferably on rising volume.

### Context: trend, levels and volume

A pattern carries more weight:

- when it rests on an already known level: a longer-term support or resistance, an open gap;
- when volume confirms it: volume that dries up during formation, then swells at the breakout.

The support and resistance levels the indicator draws itself help place the pattern in its immediate surroundings.

### Going back in time with the end date

Setting a past end date shows what the indicator detected that day, without the following candles. It is the right way to judge, on a given instrument, **what these patterns actually announced**, rather than trusting their reputation.

## Summary

:::note
The indicator scans the last 20 candles for the major patterns of chart analysis and draws them with their bias. It draws the eye to a structure in the making, but **a pattern is only a hypothesis until a breakout validates it**.
:::

Read it with the underlying trend (moving averages, ADX), volume, longer-term support and resistance, and the candlestick patterns that mark turning points.

## What it doesn't tell you

A recognized pattern is a **geometric resemblance**, not a forecast: the criteria above describe a shape, never what comes next.

- **Coexisting patterns**: each family is tested independently, so several patterns can appear in the same window, including contradictory ones.
- **Short term only**: the 20-candle window misses a head and shoulders spanning six months.
- **Approximate definitions**: the diamond and the Wolfe wave have no rigorous definition.
- **Patterns that come and go**: the window moves with the data, and a pattern shown today may disappear tomorrow.`,

  candleRecognition: `**This indicator identifies the Japanese candlestick pattern formed by the current candle.**

It answers a single question: *what does the last candle say, read together with the ones before it?*

It does not scan the history: it examines the candle at the **end date**, by default the last one, and names the pattern it completes. The label sits [below the candle]{.up} for a bullish pattern, [above it]{.down} for a bearish one.

These patterns help spot **short-term hesitations and reversals**, where the balance between buyers and sellers tips.

## History

Japanese candlesticks come from the rice futures markets of 18th-century Japan, in particular the Dojima exchange in Osaka.

Tradition attributes their principles to the merchant **Munehisa Homma**, who is said to have studied market psychology from the prices of each session. The vivid names of the patterns (hammer, evening star, doji) come from this tradition.

The method remained specific to Japan until **Steve Nison** introduced it to the West with *Japanese Candlestick Charting Techniques* (1991). Candlestick charts have since become the standard for market charts.

## The basics

A candle breaks down into a **body** (from open to close) and two **wicks** (up to the high and down to the low).

- a **large body** reflects a decisive session, a **small body** an indecisive one;
- a **long wick** shows a rejected price, pushed far and then brought back.

#### The recognized patterns

- **Morning or evening star**: a strong first candle (body more than half its range), a second with a tiny body, a third of the opposite color to the first that closes beyond the middle of its body.
- **Three inside up / down**: the body of the second fits entirely within that of the first, then a third, of the opposite color to the first, closes beyond its open.
- **Engulfing**: a larger body, of the opposite color, that fully engulfs the body of the previous candle.
- **Hammer, hanging man, inverted hammer, shooting star**: a small body at one end and a long wick on the other side, at least twice as long as the body.
- **Doji**: an almost nonexistent body (at most 10% of the range), a sign of indecision.

:::note One silhouette, two patterns
The hammer and the hanging man have *exactly the same shape* (long lower wick), as do the inverted hammer and the shooting star (long upper wick). Only **the trend of the five previous candles** tells them apart: the same shape is bullish after a decline, bearish after a rise, and is not flagged without a trend.
:::

Patterns are tested from the most specific to the most general (stars, *three inside*, engulfing, hammers, doji), and **only one is kept per date**. A multi-candle pattern is underlined by a dotted line connecting its candles.

## What to look for

### Three-candle reversals

The **morning star** tells a reversal in three beats: a strong decline, a hesitant session with a tiny body, then a strong rise that wipes out a good part of the decline. The **evening star** is its mirror image at the top.

The *three inside* follows the same pattern, with a middle candle contained within the first: hesitation, then confirmation.

These are the most complete patterns on the list, because **the third candle already brings the confirmation**.

### The engulfing pattern

A candle whose body fully engulfs the previous one, in the opposite direction, shows **one side taking back control** in a single session.

It carries more weight:

- when it follows a clear move;
- on a support or resistance level;
- with a body that is large compared with recent candles.

### One silhouette, two meanings: hammer and hanging man

:::columns
:::up Hammer
At the end of a decline: sellers pushed the price very low before being driven back. The long lower wick is **a rejection**.
:::
|||
:::down Hanging man
The same candle at the end of a rise: **selling pressure** appeared during the session.
:::
:::

The inverted hammer and the shooting star form the same pair, with a long upper wick. In both cases, traders generally wait for **the next candle** to confirm: a close beyond the body in the announced direction.

### The doji, indecision

An isolated doji in a range says almost nothing.

After a long trend, however, it marks a sudden balance between buyers and sellers, sometimes [the first sign of exhaustion]{.warn}. It is always read together with the candle that follows.

## Summary

:::note
The indicator names the candlestick pattern formed by the current candle, taking into account the trend before it. But **a pattern is only worth its context**: the trend it interrupts, the level where it appears, the volume behind it and the candle that confirms it.
:::

Combine it with support and resistance, chart patterns, gaps and a momentum indicator such as the RSI.

## What it doesn't tell you

:::warn Context, not a signal
The hammer and the hanging man show it clearly: the same candle, read in two trends, says two opposite things.
:::

- **A single candle** is examined, with a context trend limited to the five previous candles.
- **No price levels, no volume, no confirmation** by the next candle.
- **Modest and debated predictive power** for candlestick patterns taken in isolation.`,

  candleDetection: `**This indicator marks the classic Japanese candlestick patterns.**

By default, it reads only the **last candle**: what does it say, read together with the ones before it? The "Candles analysed" setting switches to **the full history**, to see where each pattern appeared and what price did next.

Each candle that completes a pattern gets a small tag:

- [below the candle]{.up} for a bullish pattern;
- [above it]{.down} for a bearish or neutral one.

Hovering the candle shows the full name of each pattern. A single candle can carry **several**, stacked: a dragonfly doji that also completes a harami, for example.

## Patterns detected

#### On one candle

- **Doji** (hidden by default), **dragonfly doji**, **gravestone doji**: an almost zero body (at most 10% of the range). The dragonfly has only a long lower wick, the gravestone only a long upper wick.
- **Hammer, hanging man, inverted hammer, shooting star**: a small body at one end, and on the other side a wick at least twice as long as the body.

:::note The meaning comes from the trend
The hammer and the hanging man share the same silhouette, as do the inverted hammer and the shooting star. **The trend of the five previous candles** decides: hammer and inverted hammer after a decline, hanging man and shooting star after a rise.
:::

#### On two candles

- **Bullish or bearish engulfing**: a body of the opposite color that fully engulfs that of the previous candle.
- **Bullish or bearish harami**: a large candle, then a small one of the opposite color whose body fits within its own.
- **Piercing line** and **dark cloud cover**: after a large candle, a candle in the opposite direction that opens beyond its close and closes beyond the middle of its body, without engulfing it.

#### On three candles

- **Morning star, evening star**: a large candle, a small one that stays beyond its close, then a candle in the opposite direction that closes beyond the middle of the first.
- **Abandoned baby**: a star whose middle candle is a doji isolated by two gaps, its wicks touching neither the candle before nor the one after. It then replaces the star.
- **Three white soldiers, three black crows**: three large candles of the same color, each opening within the body of the previous one and closing further on.
- **Three inside up or down**: a harami (the body of the 2nd candle fits within that of the 1st), confirmed by a 3rd candle that closes beyond the open of the 1st.

## Why the plain doji is hidden by default

A body smaller than 10% of the range occurs **several times a month** on a stock in daily data, and carries no direction on its own.

If displayed, it would cover the chart with gray tags that drown out the useful patterns. Its directional variants (dragonfly, gravestone), which are rarer, remain displayed.

## Settings

- **Candles analysed**: "Last candle" (an end date lets you read a past candle) or "Full history".
- **Patterns shown**: one checkbox per pattern.
- **Doji body, at most**: 10% of the range by default, from 1 to 30%. Also used for the abandoned baby.
- **Long wick**: at least 2 × the body by default, from 1 to 5.
- **Body of a long candle, at least**: 50% of the range by default. It applies to the first candle of a harami, a star, a piercing line, and to each soldier or crow.
- **Trend read before the candle**: 5 candles by default, from 2 to 50. It tells the hammer from the hanging man, the inverted hammer from the shooting star.

## What it doesn't tell you

:::warn A shape, not a forecast
A candlestick pattern describes what happened, not what comes next.
:::

It is only worth its context:

- the trend it interrupts;
- the level where it appears;
- the volume;
- the candle that confirms it.`,

  ichimoku: `**The Ichimoku Kinko Hyo, "equilibrium at a glance", is a complete trend analysis system that overlays five components on the price chart.**

All of them are built on *range midpoints* (the average of the high and the low over a period), not on averages of closes.

At a single glance, it gives:

- the **direction** of the trend;
- its **momentum**;
- **support and resistance** levels;
- **confirmation** from past prices.

Its centerpiece is the **cloud** (*kumo*), a colored band that separates the bullish regime from the bearish regime and acts as a support or resistance zone.

## History

Ichimoku was developed by the Japanese journalist **Goichi Hosoda**, who wrote under the pen name *Ichimoku Sanjin*. He worked on it from the late 1930s before publishing his method in the late 1960s.

The original settings, **9, 26 and 52**, reflect the Japanese trading calendar of the time, which had six sessions per week: a week and a half, a month and two months of sessions.

Long confined to Japan, the indicator spread with charting software. Some practitioners adapt these values to the five-day week, but no set of settings has replaced the original.

## The basics

Five components, with the default settings:

- **Tenkan** (conversion line), range midpoint of the last 9 candles: the short-term equilibrium;
- **Kijun** (base line), range midpoint of the last 26 candles: the medium-term equilibrium;
- **Senkou A**, average of the Tenkan and the Kijun, shifted 26 candles forward;
- **Senkou B**, range midpoint of the last 52 candles, also shifted 26 candles forward;
- **Chikou** (lagging line), the close plotted 26 candles back.

#### The cloud

The area between the two Senkou lines forms the cloud:

:::columns
:::up Senkou A on top
The cloud takes the **up color**.
:::
|||
:::down Senkou B on top
The cloud takes the **down color**.
:::
:::

The lines have fixed colors: Tenkan orange, Kijun blue, Senkou A in the up color, Senkou B in the down color, Chikou gray and dashed.

:::note Lines that stay flat
Because they rest on range midpoints, the Tenkan and the Kijun **stay flat** as long as the high and the low of their period do not change. A horizontal Kijun marks an equilibrium level to which price often returns.
:::

With the default settings, **78 candles** of history (52 + 26) are needed before the cloud appears.

## What to look for

### Price versus the cloud

:::side
This is the basic reading:

- price **above the cloud**: [bullish regime]{.up};
- price **below it**: [bearish regime]{.down};
- price **inside the cloud**: [no trend]{.muted}.

A cloud in the up color, under a price that clearly towers over it, describes an established uptrend. The cloud then acts as a support zone during pullbacks.

[[illustration:example-ichimoku-up|Uptrend: as soon as it appears, the cloud is in the up color and price stays above it; the Tenkan holds above the Kijun almost all the time.]]
:::

### The Tenkan / Kijun cross

:::side left
When the Tenkan crosses above the Kijun, short-term momentum turns bullish; below, bearish.

The signal carries more weight when it goes **in the direction of the cloud**: a bullish cross above the cloud is strong, the same cross below the cloud is weak.

[[illustration:example-ichimoku-reversal|Reversal: after the top, the Tenkan crosses below the Kijun, price crosses the cloud and then moves below it; the cloud changes color only much later.]]
:::

#### The order of a reversal

1. the Tenkan crosses the Kijun;
2. price crosses the cloud;
3. the cloud itself changes color, much later.

### The cloud as support and resistance

**The thickness of the cloud** indicates how much resistance it will offer: a thick cloud is hard to cross, a thin cloud is easily cleared.

A **flat Senkou B**, holding the same level for a long time, forms a particularly solid support or resistance.

Finally, **the lagging line** checks that the current price is indeed above that of 26 candles ago: a Chikou above past prices confirms an uptrend.

### A trendless market

:::side
Ichimoku clearly says there is no trend when:

- price keeps moving in and out of the cloud;
- the cloud is thin and often changes color;
- the Tenkan and the Kijun cross repeatedly.

[Its signals should then be ignored]{.warn}: it is a trend tool.

[[illustration:example-ichimoku-range|Range: price crosses the cloud in both directions, the cloud changes color with every swing, Tenkan and Kijun cross repeatedly.]]
:::

## Summary

:::note
Ichimoku brings together in a single plot the **trend** (price versus the cloud), **momentum** (the Tenkan versus the Kijun), **support and resistance** (the cloud and the flat lines) and **confirmation** (the Chikou). A signal is solid when all these layers point the same way.
:::

It is complemented by:

- a tool that measures trend strength: ADX;
- an oscillator, such as the RSI, to judge excesses within a trend.

## What it doesn't tell you

It is a complete system, and therefore **slow**. Its signals arrive confirmed and late, which is the tool's deliberate trade-off, and it is worthless in a directionless market.

- **No "future" cloud**: here, the cloud is not drawn beyond the last candle, whereas many platforms project it 26 candles ahead.
- **Conventional settings**: designed for six-session weeks, they are only a convention in today's markets.`,

  pivotPoints: `**Pivot points are a grid of horizontal levels computed in advance for a whole period**, from the high, the low and the close of the previous period.

Each period has seven of them:

- the **central pivot** (PP);
- three [**resistances**]{.down} above (R1, R2, R3);
- three [**supports**]{.up} below (S1, S2, S3).

The grid stays fixed until the period ends (day, week or month), then a new one is computed: hence the staircase look.

:::note The key idea
These levels are **objective landmarks, known to everyone from the open**. They help place price within its period, set a target or a stop, and judge the strength of a move by the levels it clears.
:::

## History

Pivot points come from the **trading floors of the Chicago exchanges**, long before computers. Every morning, floor traders worked out by hand an equilibrium price and a few levels on either side, from the previous day's high, low and close. Hence their name of *floor pivots*.

The original formula later spawned variants:

- **Camarilla**, generally credited to trader Nick Scott, in the late 1980s;
- **Woodie**, named after the nickname of its author, American trader Ken Wood;
- **Fibonacci**, which spaces the levels with the ratios drawn from the sequence of the same name.

Trading platforms made them one of the most widely used intraday tools.

## The basics

Everything starts from three prices of the previous period: its **high**, its **low** and its **last close**. Their average gives the central pivot, the previous day's (or week's, or month's) equilibrium price.

Resistances and supports follow by adding or subtracting all or part of that period's *range*, the gap between its high and its low. The more agitated the previous period, the wider the grid.

#### Four formulas

:::columns
- **Classic** (default): the pivot is the high-low-close average; R1 and S1 mirror the low and the high on either side of the pivot, R2 and S2 sit one range from the pivot, R3 and S3 further still.
- **Fibonacci**: same pivot, levels spaced at 38.2 %, 61.8 % and 100 % of the range.
|||
- **Woodie**: the close counts twice in the pivot, which **pulls the grid towards the last price**.
- **Camarilla**: the levels start from the close, in narrow fractions of the range. A **much tighter** grid, designed for the very short term.
:::

On the chart, each level is a dotted line spanning its period, with its name (PP, R1, S1…) on the left. The central pivot takes the indicator's color, supports and resistances a neutral tint.

The first period of the history has no previous period: [nothing is drawn there]{.muted}.

## What to look for

### Price versus the central pivot

:::side
The central pivot splits the period into two camps:

- price settling above it reflects a [**bullish bias**]{.up};
- below it, a [**bearish bias**]{.down}.

A market that keeps crossing it one way and then the other has no direction: the grid then works as boundaries rather than targets.

[[illustration:example-pivotPoints-uptrend|Uptrend: price holds above the central pivot week after week and often exceeds R1.]]
:::

### Ready-made targets and stops

:::side left
In a bullish bias, R1 then R2 are the natural targets, and a return below the pivot invalidates the scenario. In a bearish bias, it is the reverse with S1 and S2.

Because everyone knows these levels in advance, orders pile up there: **price often slows down or bounces at them**.

[[illustration:example-pivotPoints-downtrend|Downtrend: below the central pivot, price regularly reaches S1, the natural target of a bearish bias.]]
:::

### Breakout or rejection of a level

:::columns
#### Breakout
A level cleared decisively and held **switches roles**: a broken resistance then acts as support, and vice versa.
|||
#### Rejection
Price that pierces a level intrabar but closes back on the other side signals a **rejection**, often followed by a return towards the pivot.
:::

Reaching R3 or S3 signals an [exceptional]{.warn} move compared with the previous period.

### The right reference period

The reference period should match your horizon:

- **daily** for intraday trading;
- **weekly** (the default) for positions held a few days;
- **monthly** for positions held several weeks.

:::warn On daily candles
A daily grid changes with every candle and adds almost nothing. The weekly grid is far more readable there.
:::

## Summary

:::note
Pivot points turn the previous period into a **grid of landmarks known to everyone**: a central pivot that separates the buying and selling camps, and resistances and supports that serve as targets, stops and breakout thresholds.
:::

Their value lies mostly in the consensus they create: pick the formula and period that participants in your market watch.

They pair well with:

- levels drawn from history (automatic supports and resistances, TPO profile);
- a trend indicator, which tells you whether to aim for the next levels or expect bounces.

## What it doesn't tell you

Their only authority comes from the fact that many people watch them: a partly self-fulfilling prophecy, **not a property of the market**.

- They ignore everything that happened before the previous period.
- An opening gap can make a grid obsolete from the first candle.
- Periods are cut in **UTC time** (the week starts on Monday, the month on the 1st): for a market that does not run on UTC, a period may not line up exactly with its sessions.`,

  supportResistance: `**This indicator automatically draws the price levels that have most often stopped the market.**

:::columns
:::up Supports
The prices where **declines came to a halt**.
:::
|||
:::down Resistances
The prices where **rallies stalled**.
:::
:::

It does the work of the eye that searches a chart for the prices where highs and lows repeat. Each level is drawn as a dotted line from its first touch to the right edge, with its price and its **number of touches** ("×3": three swing highs or lows at that level).

It helps spot the zones where price is likely to slow down, bounce or break, and to place targets and stops there.

## History

Support and resistance have been at the heart of technical analysis since its beginnings. They were codified in 1948 by **Robert Edwards and John Magee** in *Technical Analysis of Stock Trends*, who describe in particular **role reversal**: a broken support becomes resistance, and a cleared resistance becomes support.

Automatic detection relies on a more recent idea, *local extremes*: a candle whose high (or low) exceeds that of its neighbours. The *fractals* popularized by Bill Williams in the 1990s are the best-known form.

The combination used here (extremes over three candles on each side, grouping by proximity, ranking by number of touches) is [specific to this chart]{.muted}.

## The basics

The calculation covers the last N candles (**100** by default, at least 10) and runs in three steps:

1. **Find the local extremes**: a candle whose high is strictly above that of the three candles on each side (a swing high), or whose low is strictly below theirs (a swing low).
2. **Group them by proximity**: two points less than 1 % of the window's range apart form the same level. Without this grouping, every peak would be a level of its own.
3. **Turn them into levels**: each group gives a level at the **average price** of its members, with its number of touches. Only the most-touched levels are kept (**6** at most by default).

:::note A lone extreme is not a level
A group of a single point is discarded: a level needs **at least two touches**.
:::

#### The color gives the current role

- [up color]{.up} when the last close is above it: it is a **support**;
- [down color]{.down} when the close is below it: it is a **resistance**.

A level that gets crossed therefore changes color.

The last three candles cannot be extremes yet: [they still lack neighbours on the right]{.muted}.

## What to look for

### The most-touched levels

The more a level has been touched, the more **significant** it is: many participants remember it and place orders there.

A "×4" level deserves more attention than a "×2" level, and its breakout, when it occurs, has greater reach.

### Role reversal

:::side
A broken support often becomes resistance, and a cleared resistance support: those who bought at the old floor look to get out at breakeven when price comes back to it.

The level's **change of color** marks the switch. Price returning to the level from the other side (the *pullback*) is the classic test of a breakout.

[[illustration:example-supportResistance-downtrend|Downtrend: the levels left by the decline are all above price, drawn as resistances.]]
:::

### The steps of a trend

:::side left
In a trend, levels form mostly **during pauses**: a consolidation leaves several highs and lows at the same price.

- In an uptrend, these steps stay below price and [act as support on pullbacks]{.up}.
- In a downtrend, they stay above and [hold back rebounds]{.down}.

[[illustration:example-supportResistance-uptrend|Uptrend: the consolidation steps leave supports below price.]]
:::

### Price between two levels

The nearest level above price and the nearest below mark out the immediate playing field: **a target on one side, a stop on the other**.

Price squeezed between two close levels often signals a range, which will end with a break of one of them.

## Summary

:::note
This indicator picks out, over a recent window, **the prices where the market turned around several times**, and ranks them by number of touches; their color tells whether they currently act as support or resistance.
:::

They help place targets and stops, and judge a breakout: the more touches the broken level had, the more it matters.

They pair well with:

- pivot points, levels computed in advance rather than observed;
- the Zig Zag, which shows the highs and lows themselves;
- volume, to judge whether a breakout is backed by trading.

## What it doesn't tell you

The analysis is **purely backward-looking**, and a level is a price, not a zone: the market rarely respects a level to the cent.

- **The window slides** with new data: an old level eventually drops out and disappears from the chart, though the market has not necessarily forgotten it.
- **The grouping tolerance is fixed** (1 % of the window's range): over a very long window, neighbouring levels can merge; in a noisy market, peaks that are close but not close enough may form no level at all.
- **A touch count says nothing about the volume** traded at that price.`,

  adx: `**The ADX (Average Directional Index) measures the strength of a trend, never its direction.**

It comes with two directional lines:

- [**+DI**]{.up}, buying pressure;
- [**−DI**]{.down}, selling pressure.

:::columns
:::note High ADX
A **pronounced trend**, whether up or down.
:::
|||
:::warn Low ADX
A **directionless market**.
:::
:::

The two DIs give the direction: whichever is above the other shows which side is leading.

It is used above all as a **filter**: to tell whether the market suits a trend-following strategy (moving averages, breakouts) or rather a range strategy (oscillators, buying near support and selling near resistance).

## History

**J. Welles Wilder Jr.**, a mechanical engineer turned trader, introduced the *Directional Movement System* in 1978 in *New Concepts in Technical Trading Systems*, the book in which he also published the RSI, the ATR and the Parabolic SAR.

He was trying to answer the question every trend follower asks: *is the market trending or not?* A trend-following method applied to a directionless market loses money most of the time.

Wilder's period of **14** is still the norm, and the **25** threshold has become the usual marker of an established trend.

## The basics

#### The two DIs

For each candle, its high and low are compared with those of the previous candle. If it went higher than the previous one by more than it went lower, that is a *positive directional movement*; in the opposite case, a negative directional movement.

These movements are smoothed (Wilder, 14 candles by default) and divided by the average candle range (the *true range*, the ATR's): this gives +DI and −DI, two percentages between 0 and 100.

#### The ADX

It measures the **gap between the two DIs**, divided by their sum, and smooths it a second time.

- When one side clearly dominates, the gap is wide and the ADX rises.
- When the two sides cancel out, the gap narrows and the ADX falls.

:::note The intuition
That is why the ADX rises **in a strong decline just as in a strong rally**.
:::

The pane shows the ADX as a thicker line, the two DIs in the up and down colors, and a dotted line at the strong-trend threshold (25 by default).

#### The markers

- **above 25**: [an established trend]{.accent};
- **below 20**: [a directionless market]{.warn};
- **in between**: [a zone of uncertainty]{.muted}, where the ADX's slope matters more than its level.

## What to look for

### A strong trend getting stronger

:::side
An ADX above the threshold and pointing up confirms a trend that is gaining strength.

The direction is read from the DIs: [+DI above −DI for an uptrend]{.up}, the reverse for a downtrend.

In this configuration, pullbacks are opportunities to follow the trend rather than reversal signals.

[[illustration:example-adx-uptrend|Uptrend: the ADX stays well above the threshold, and +DI dominates −DI from start to finish.]]
:::

### The DI crossover

:::columns
:::up Buy signal
**+DI crosses above −DI**: the buy signal of Wilder's system.
:::
|||
:::down Sell signal
**−DI crosses above +DI**: the sell signal.
:::
:::

:::side left
Taken alone, these crossovers are **frequent and often misleading**.

They gain value when the ADX confirms that a trend exists, or when it turns up just after the crossover.

[[illustration:example-adx-reversal|Reversal: the DIs cross after the top, the ADX dips during the switch and then rises again with the decline. It measures strength, not direction.]]
:::

### A falling ADX

An ADX coming down from a high level signals **exhaustion**: the trend is losing vigour, and the market often enters a consolidation.

It is [not a reversal signal]{.warn}: the trend can resume after the pause. It is, however, a good time to tighten stops or lighten the position.

### A trendless market

A low, flat ADX, below 20, describes a hesitant market: DI crossovers pile up without follow-through. These are the phases where range strategies work best.

An **ADX rising from these low levels** often announces the start of a new trend, in the direction of the dominant DI.

## Summary

:::note
The ADX tells **whether a trend exists and how strong it is**; the DIs tell **which way** it is going.
:::

Together, they help to:

- choose a strategy: follow the trend above 25, play the range below 20;
- filter other tools' signals: only keep a moving-average crossover, a breakout or a DI crossover when the ADX confirms.

It pairs well with the Choppiness Index (another measure of directionality), the ATR (the size of moves) and a trailing stop such as the Parabolic SAR, designed by Wilder for the trending phases the ADX flags.

## What it doesn't tell you

:::warn A lagging indicator
Its **double smoothing** makes it slow: the ADX confirms a trend that is already well under way, rarely its start, and takes time to fall back after a reversal.
:::

- It tells **neither the direction** (that is the DIs' job) **nor how far** the move will go.
- A very high ADX sometimes precedes the trend's exhaustion rather than its continuation.
- The 20 and 25 thresholds are conventions: depending on the instrument and timeframe, the ADX can live above or below them for long stretches.`,

  chandelierExit: `**The Chandelier Exit is a trailing stop hung from the recent high**, at a distance measured in ATR, like a chandelier hanging from the ceiling (hence its name).

:::columns
:::up In a long position
The stop sits **below the highest high** of the last N candles.
:::
|||
:::down In a short position
Symmetrically, **above the lowest low**.
:::
:::

Its job is to **exit a position** at the right time: stay in the trend as long as it holds, and get out when price pulls back more than current volatility justifies.

The version offered here also makes it a regime indicator: only one stop is drawn at a time, the one for the current direction, and each switch carries a [**Buy**]{.up} or [**Sell**]{.down} label.

## History

The Chandelier Exit is credited to American trader **Chuck LeBeau**, a specialist in futures trading systems known for the weight he gave to exit strategies.

It was popularized in the early 2000s by **Alexander Elder**, in *Come Into My Trading Room* (2002). It measures volatility with the ATR, published by **J. Welles Wilder** in 1978.

The classic settings, **22 candles** (roughly a month of sessions) and **3 ATR**, come from that tradition. This chart's version, with its two stops that never retreat and its buy and sell signals, is adapted from a widely used Pine script.

## The basics

Two stops are computed on each candle (3 × ATR over 22 candles by default):

:::columns
#### The long stop
The **highest high** of the last N candles, **minus** a multiple of the ATR.
|||
#### The short stop
The **lowest low** of the last N candles, **plus** the same multiple.
:::

By default, the extremes are taken from **closes** rather than wicks, which makes the stop less sensitive to an isolated spike.

:::note A stop that never retreats
As long as price stays on the right side, the long stop can only rise and the short stop can only fall. If the previous close crossed to the other side, the stop restarts from its raw value instead of clinging to a level that no longer applies.
:::

#### The switches

- [to Buy]{.up} when a close moves above the short stop;
- [to Sell]{.down} when a close moves below the long stop.

Only one stop is then drawn: below price in the up color, above it in the down color. The area between price and the active stop is lightly tinted, and a dot marks each switch, with its label.

## What to look for

### A stop that follows the trend

:::side
In a solid trend, the stop rises below price **without being hit**: each new high lifts it by the same amount.

That is what it was designed for: keep the position as long as the trend holds, without setting a target in advance.

[[illustration:example-chandelierExit-uptrend|Uptrend: the long stop rises below price and is never hit, despite the pullbacks.]]
:::

### The exit signal

:::side left
A close below the long stop ends the long position: the [**Sell**]{.down} label appears and the stop moves above price.

At the top of a trend, this signal necessarily comes **after the high**, some 3 ATR away by construction: the price to pay for not exiting on every pullback.

[[illustration:example-chandelierExit-reversal|Reversal: a single Sell signal, a few candles after the top, then the short stop follows the decline.]]
:::

### A multiplier suited to the market

The multiplier sets the trade-off between protection and breathing room:

- **3 ATR**: the stop tolerates ordinary pullbacks;
- **tighter** (2 ATR or less): it protects gains better, but exits for nothing more often;
- **wider** (4 ATR or more): it suits long-term positions in nervous markets.

### Whipsaws in a range

:::side
Without a trend, price keeps crossing the stops: Buy and Sell signals follow one another a few candles apart, and [each one costs a small loss]{.warn}.

Switches close together are a sign to set the indicator aside, or to wait for an ADX or a Choppiness Index to confirm that a trend is back.

[[illustration:example-chandelierExit-range|Range: Buy and Sell signals follow one another, often at the wrong time.]]
:::

## Summary

:::note
The Chandelier Exit places a stop a few ATR below the recent high (or above the recent low) and **never lets it retreat**: it keeps the position while the trend holds, and closes it when the pullback exceeds normal volatility.
:::

It is a **position-management** tool more than an entry tool, and it does its best work in an established trend.

It pairs well with:

- the ADX or the Choppiness Index, to know whether a trend exists;
- the Supertrend, a similar logic built around the median price rather than the extremes;
- the ATR itself.

## What it doesn't tell you

:::warn It is not an entry signal
A switch comes **after** the reversal by construction, and in a range the signals are frequent and losing.
:::

- Like any trailing stop, it also exits on deep pullbacks within a trend that is still intact.
- The direction change is decided **on closes**: intrabar, price can dip below the stop and recover without triggering a signal.
- A gap can carry price well beyond the stop, which therefore guarantees **no exit price**.`,

  trendCalculator: `**A trend table across 12 timeframes at once, from 1 minute to 1 week**, in its own pane below the chart.

Each row is computed on **the candles of its own timeframe**, whatever the chart's scale: the table is the same on a 5-minute or a daily chart.

## What the table holds

For each timeframe:

- the **RSI** and its two smoothings, the **MACD**;
- **five moving averages**, the **Supertrend**;
- the **3 Line Break**, with the length and size of past trends;
- the **ATR** and an **estimated close**;
- a bullish / neutral / bearish **score** and a **counter-trend** index.

Two consensus rows sum up the short timeframes (1 to 30 minutes) and all of them. Every column title has its own help bubble.

#### The Verdict gauge

In the **Visual** view, each timeframe has a **Verdict** gauge: a bar starting from the centre, with the net score on the right.

- [to the right, in green]{.up}: bullish, score **+15** and above;
- [to the left, in red]{.down}: bearish, **−15** and below;
- [grey]{.muted} in between.

**White chevrons** inside the bar show where that score is heading.

## Chevrons › / ‹: how they are computed

#### 1. The timeframe's net score

Six indicators vote on the timeframe's candles: RSI slope and signal, MACD slope and signal, Supertrend, 3 Line Break. Each counts with its factor from the "Score global" settings (and its strength, when dynamic weighting is on).

This gives a bullish share ▲ and a bearish share ▼ in %; the **net score** is ▲ − ▼, from −100 to +100.

#### 2. The change Δ

**Δ = current net score − net score 3 closed candles earlier** on the same timeframe.

The score of 3 candles ago is recomputed on the timeframe's candles without their last 3, with the same anti-repaint rule (last closed candle for timeframes longer than 1 minute).

#### 3. The number of chevrons, from |Δ|

- under 3 points: [no chevron, the score is steady]{.muted};
- 3 to 9 points: 1 chevron;
- 10 to 19 points: 2 chevrons;
- 20 points or more: 3 chevrons.

#### 4. The direction

:::columns
:::up › to the right
The score **rises**: bullish pressure grows, or bearish pressure eases (a red bar shrinking, a green one growing).
:::
|||
:::down ‹ to the left
The score **falls**: bearish pressure grows, or bullish pressure eases.
:::
:::

#### Two examples

:::columns
:::note 10m row
Score −17 now, −25 three 10-minute candles ago.

Δ = −17 − (−25) = **+8**, so **1 chevron ›** in the red bar: bearish pressure is easing.
:::
|||
:::note 1h row
Score +44 now, +14 three hourly candles ago.

Δ = **+30**, so **3 chevrons › › ›** in the green bar: bullish pressure is clearly growing.
:::
:::

#### Special cases

- **Top cards**: "1 min → 30 min" and "All timeframes" use the **average Δ** of their timeframes (those that have one), with the same thresholds.
- **No chevron** when the score is steady (|Δ| < 3), or when the timeframe's history is too short to compute the score of 3 candles ago.
- **Bar too short** to hold them: the chevrons sit just past its end, on the track.
- **Animation**: they drift gently in their direction, unless the system asks for reduced motion.

Hovering a gauge spells it out, for example "Score −17, up +8 over 3 10m candles: bearish pressure is easing".

:::warn Keep in mind
Ported from the Pine script "Calculateur tendance MTF". Statistics and score are **indications, not predictions**.
:::`,
  confluence: `**The prices where several important levels fall in the same place**: a moving average of some timeframe, a Fibonacci retracement, a pivot point, a Bollinger band, yesterday's high, a round number…

Each one attracts price or makes it bounce; **when several meet, the zone matters more**.

The indicator gathers the **current** levels of every source you chose, groups those that are close and draws one **band** per confluence zone on the price chart, stronger when the score is high:

:::columns
:::up Below price
A **green** band: a support.
:::
|||
:::down Above price
A **red** band: a resistance.
:::
:::

The label on the right, for example "Confluence ×4 · 8,215–8,222", gives the number of distinct sources and the zone's bounds.

## The sources

The list is in the indicator settings (Inputs tab). Each source can be ticked or unticked, tuned and removed; the "Add a source" menu adds as many as you like (for example SMA 50 on 1H and SMA 200 on 1D).

:::columns
- **Moving average** SMA or EMA: period and timeframe (the chart's or another one, computed on its own candles).
- **Fibonacci**: 23.6 %, 38.2 %, 50 %, 61.8 % and 78.6 % retracements of the last swing (high and low of the last N candles), and optionally the 127.2 % and 161.8 % extensions.
- **Pivot points** of the day, week or month (P, R1 to R3, S1 to S3), classic, Fibonacci, Camarilla or Woodie formula, computed on the previous period.
- **Bollinger bands**: upper, middle and lower band (period, standard deviations, timeframe).
- **High and low** of the previous day, week or month (and optionally its close).
|||
- **Round numbers**: an automatic step from the price (8,215 → every 50) or a chosen one.
- **Anchored VWAP** on the start of the current day, week or month (needs volume).
- **TPO profile** of the previous period: POC (most visited price), VAH and VAL (value area bounds, 70 %).
- **Swing highs and lows**: levels touched at least twice (the "Support/Resistance (auto)" method).
:::

[The TPO profile is a time profile: the kit does not compute a volume profile.]{.muted}

## The calculation

1. **Tolerance**: by default **0.25 × ATR 14** of the chart's timeframe (it follows volatility), or a percentage of price.
2. **Clustering**: levels are sorted by price; a zone starts at the lowest remaining level and takes every level less than one tolerance above it. A zone is therefore **never wider than one tolerance**.
3. **Score**: for each distinct source in the zone, its weight (1 by default, 0.5 for round numbers) times its timeframe weight.
4. **Filter**: at least **2 distinct sources** and a **score of at least 2**; then the 3 nearest zones above price and the 3 nearest below.

#### Timeframe weights

Under 1H **0.75**; 1H **1**; 4H **1.25**; 1D **1.5**; 1W **2**; 1M **2.5**.

:::note A source counts once
Two levels of the same source (Fibo 50 % and 61.8 % of the same swing) in one zone count once: it is the number of **distinct** sources that makes a confluence.
:::

## How to read it

- **Hover a zone**: the bubble lists every level in it with its source and exact price (for example "SMA 50 (1H) 8,218.4 · Fibo 61.8 % 8,220.1 · Pivot R1 (day) 8,216.9"), the score and the distance to price in ATR.
- A **darker** band has a higher score: more sources, or sources from longer timeframes.
- Zones are computed on the **last candle**: they move with price (a moving average advances every candle), and are the same across the whole chart.
- A source whose candles are not loaded yet, or whose history is too short, is [simply ignored]{.muted}.

## What it doesn't tell you

:::warn Not a buy or sell signal
A zone is a place to **watch how price reacts** (rejection, break, retest), and to set a target or a stop. It does not say how price will react there.
:::`,
  mtfInertia: `**The strength of the current move on several timeframes at once (5 min, 15 min, 1 h, 4 h and 1 day by default), and how synchronized they are**, in its own pane below the chart.

Each timeframe is computed on **its own candles**, whatever the chart's scale: on a 15-minute or a 1-hour chart, the 4 h line is the same.

Four elements help judge whether the move should carry on, is running out of steam, stalls or may reverse:

- an **inertia** from −100 to +100 per timeframe;
- an **overall score**;
- a **sync band** in the background;
- a **phase** on the last candle.

## How to read it

- **The thin curves**: the inertia of each timeframe (one color each, the legend gives the key). Above [+25, a clear rise]{.up}; below [−25, a clear decline]{.down}; in between, [a weak move]{.muted}.
- **The thick curve**: the overall score, weighted average of the timeframes (larger ones weigh more by default).
- **The background band** turns green (or red) when at least 60 % of the timeframes' weight moves the score's way with enough strength; it is strongest when **all** timeframes are aligned.

#### The phase

It shows in the pane legend, next to the score, sync and acceleration, always with its direction ([green ▲]{.up} up, [red ▼]{.down} down):

- **Bullish ▲ / bearish ▼ continuation**: strong, synchronized, and inertia is accelerating the same way;
- **Bullish ▲ / bearish ▼ exhaustion**: same direction, but inertia fades or timeframes stop following;
- **Stagnation**: weak score, no tradable move, in grey; "(bullish bias)" or "(bearish bias)" once the score reaches half the stagnation threshold;
- **Possible reversal down ▼ / up ▲**: small timeframes move against the large ones, or inertia brakes sharply; the direction shown is the expected reversal's, that of the small timeframes (or of the acceleration).

:::note The help bubbles
Every value in the legend (score, sync, acceleration, phase, each timeframe) has a bubble on hover: the calculation and the current settings, then **the step-by-step calculation with the numbers of the hovered candle**.
:::

## Nested display (default)

:::side
- **The longest timeframe** (1 day by default) is the **reference curve**, the thickest, drawn at its inertia (−100 … +100).
- **Each shorter timeframe oscillates around the curve of the timeframe just above**, by its gap to it.

[[illustration:mtfi-nest|Each timeframe oscillates around the curve of the timeframe just above: 4H around 1D, 1H around 4H.]]
:::

#### A curve's position

Position = higher curve + a × (timeframe inertia − higher timeframe inertia).

a = **0.3** just below the reference ("Oscillation amplitude" setting), then × 0.7 at each lower level (0.21, 0.147…). Curves stay close, like a family of intertwined curves.

#### Reading it

:::columns
:::up Above its higher curve
The timeframe **pushes up more** than the timeframe above it.
:::
|||
:::down Below it
It **pushes down more**.
:::
:::

- It **crosses** the higher curve when both inertias are equal.
- **Curves stuck together**: aligned timeframes.
- A short timeframe **moving clearly away**: divergence (pullback within a trend, or a reversal starting).

:::note Example
1D +40, 4H −20, 1H +60:

- 1D is drawn at **+40**;
- 4H at 40 + 0.3 × (−20 − 40) = **22**, below 1D: 4H is correcting;
- 1H at 22 + 0.21 × (60 − (−20)) = **38.8**, above 4H: short-term rebound.
:::

#### The drawing in detail

- **Continuous curves**: a timeframe longer than the chart is a point at the close of each of its candles (the open candle at its current value), joined by a smooth curve through every point without overshooting. It is a drawing, not a calculation: between two closes the curve already heads to the next close. A timeframe finer than the chart is smoothed over 3 candles.
- **Scale**: the pane scale fits the drawn curves (0 always visible); the ±100 marks stay as faint dots when in range. The score turns into a grey dashed line so it is not mistaken for the reference curve.
- **Badges**: small "5m", "1H", "4H", "1D", "Score" pills along each curve, in its color, to tell them apart ("Show curve badges" setting, on by default).
- **Default colors**: 1D neutral (black by day, white at night), 4H red, 1H green, 30m violet; other timeframes each get their own hue. Same colors in the legend and on the price chart.
- **Automatic width by timeframe** (on by default): the shortest timeframe thinnest, the longest thickest (1 to 3.5 px, spread over the chosen timeframes and recomputed when you add or remove one); same widths for the price lines. Unticked: one adjustable width.
- **Absolute (around 0)**, in the settings: every timeframe on the same fixed −100 … +100 scale, without smoothing.

Legend, bubbles, score, sync and phase always use the **raw inertias** (last closed candle of each timeframe); each timeframe's bubble tells which curve it is drawn around and how its position is computed.

#### A side effect to know

:::warn When the reference moves, everything moves
A timeframe's position starts from the curve of the timeframe above: if 1D goes down, 4H and 1H go down on screen too, **even if their own inertias have not changed**.
:::

:::side left
Example: 4H −20 and 1H +60 unchanged, 1D goes from +40 to +10.

- Before: 4H drawn at 40 + 0.3 × (−20 − 40) = **22**, 1H at 22 + 0.21 × 80 = **38.8**.
- After: 4H at 10 + 0.3 × (−20 − 10) = **1**, 1H at 1 + 0.21 × 80 = **17.8**.

Both curves dropped by **21 points**, i.e. 0.7 × 30: 4H follows 1D (−30), but its gap to it widens (0.3 × 30 = +9); 1H follows 4H point for point, since its own gap to 4H did not move.

[[illustration:mtfi-nest-shift|1D goes from +40 to +10; 4H (−20) and 1H (+60) do not change. Nested, their curves still go down; absolute, they stay flat.]]
:::

In general, a move of Δ of the reference shifts every nested curve by (1 − a) × Δ.

To know whether a timeframe really weakened, read its value in the legend (raw inertia), or switch to **Absolute**: each curve is then drawn at its own inertia, and only those that really change move.

## On the price chart

The indicator also draws on the price chart; each element can be hidden in its settings and has a help bubble on hover:

- **The slopes**: for each timeframe, the regression line used for the inertia, over its N candles, in its curve's color;
- **The ±1 ATR band** around each line: the unit the slope is measured in;
- **Phase changes**: a small colored label on the candle where the phase changes (and holds at least two candles);
- **The tinted background** when all timeframes are synchronized (100 %).

## One timeframe's calculation, step by step

Each timeframe is computed **on its own, on its own candles**, with the default settings: N = 14, regression slope, ATR normalization, sensitivity 0.3, acceleration over 3 candles. Example with the **1H** of a rising index.

[[illustration:mtfi-regression|The last 14 one-hour closes, the line that fits them best (slope +12.4 points per candle) and the one-ATR band (48.2 points) on each side.]]

#### Step 1, the 14 closes

The closes of the last 14 finished one-hour candles: 18,537, 18,564, 18,557, 18,585, 18,580, 18,606, 18,601, 18,635, 18,635, 18,664, 18,655, 18,679, 18,682 and 18,708. Price rises, but in a zigzag: some candles step back.

#### Step 2, the regression slope

Find the line that best fits the 14 points (least squares). Its slope says **how many points it rises per candle**, using every close and not only the first and last ones.

Here the mean of the closes is 18,620.6 and the line goes from 18,539.9 (candle 1) to 18,701.3 (candle 14): +161.4 points over 13 intervals, i.e. a **slope of +12.4 points per one-hour candle**.

- As a formula: slope = Σ (k − 6.5) × (C_k − mean) / Σ (k − 6.5)², k = 0 … 13; the denominator is 227.5 for 14 candles.
- With the "ROC" measure instead: (last close − first) / 13 = (18,708 − 18,537) / 13 = 13.2 points per candle; simpler, but sensitive to the starting point alone.

#### Step 3, the ATR of the same timeframe

Is 12.4 points a lot? It depends on the symbol and the timeframe: 12 points an hour on an index at 18,600 is nothing like 12 points a day on a 50-dollar stock.

So the slope is compared with the ATR(14) **of the same timeframe**: Wilder's average of the last 14 true ranges of the one-hour candles (high − low, widened to the gap with the previous close). Here **ATR = 48.2 points**: a one-hour candle typically moves 48 points.

#### Step 4, the normalized slope r

r = slope ÷ ATR = 12.4 ÷ 48.2 = **0.257**. The line rises by a little more than a quarter of an ATR per candle.

r has no unit: 0.257 means the same thing on the DAX in 1H, on EUR/USD in 4H or on Apple in 1 day.

- "Standard deviation" normalization divides by the standard deviation of the last 14 close-to-close changes.
- "1 % of price" divides by 187 points here (1 % of 18,708), [less comparable across timeframes]{.muted}.

#### Step 5, the inertia

:::side
inertia = 100 × tanh(r ÷ sensitivity) = 100 × tanh(0.257 ÷ 0.3) = 100 × tanh(0.857) = **+69.5**.

The hyperbolic tangent turns r into a score bounded between −100 and +100:

- near 0 it is almost proportional (r = 0.05 → 16.5; 0.10 → 32.2);
- at r = sensitivity (0.3 ATR per candle), inertia is **76**; at half of it (0.15), **46**;
- beyond, it saturates: 0.45 → 90.5, 0.6 → 96.4, 0.9 → 99.5.

[[illustration:mtfi-tanh|The curve 100 × tanh(r ÷ 0.3): almost a straight line near 0, then it flattens towards ±100. At the sensitivity (0.3), inertia is 76; at 0.15, 46.]]
:::

A very steep trend never goes past 100, and a single spike does not blow up the scale. The sensitivity sets that tipping point: at 0.15 the same slope would give 93.7; at 0.5, 47.3.

Above **+25** (strength threshold) the move is considered clear; here, [+69.5 is a strong rise]{.up}.

#### Step 6, the acceleration

Steps 1 to 5 are done again three one-hour candles earlier (3 hours ago, on the 14-candle window shifted by as much): inertia was then **+61.5**. Acceleration = 69.5 − 61.5 = **+8**: the rise is getting stronger.

A negative acceleration with a positive inertia means the rise is slowing. The "3" counts candles of the timeframe: 3 hours for 1H, 15 minutes for 5m, 3 days for 1D.

## From the timeframe to the chart's candles

Each timeframe's result is then carried onto the candles of the displayed chart, without changing its value.

[[illustration:mtfi-carry|Left, 4H on a 30-min chart: a stepped value (the one of the legend and the score) and the drawn curve going through each 4H close. Right, 5m on a 15-min chart: raw zigzag value and its 3-candle smoothing.]]

#### Which candle of the timeframe?

On each chart candle, the timeframe gives the value of its **last candle closed at the end of that chart candle** ("Closed candles only" setting, on by default).

Example, 4H on a 30-min chart: the 30-min candle of 10:00 (ending 10:30) sees the 04:00–08:00 4H candle, since the 08:00–12:00 one is not finished; the 11:30 candle (ending 12:00) already sees the 08:00–12:00 one, which ends at the same moment. So the 4H value stays the same over 8 thirty-minute candles, then changes at once.

:::note No repaint
A past value never changes afterwards, since it only depends on finished candles. Unticked, each candle sees the timeframe's **current** candle: more reactive, but the last value moves until the timeframe's candle closes.
:::

#### Depending on the chart's timeframe

- **Same timeframe as the chart**: values are those of the chart's own candles, one by one.
- **Longer timeframe** (4H or 1D on a 30-min chart): for the **drawing** only, in nested display, the timeframe becomes a point at the close of each of its candles (the open candle at its current value), joined by a smooth curve going through each one without overshooting (monotone cubic interpolation). Example: 4H closes at +20 (08:00), +35 (12:00) and +52 (16:00); between 12:00 and 16:00 the curve rises gently from 35 towards 52 instead of staying flat at 35. It is a drawing: it already heads to the next close, and its last segment is redrawn until the current 4H candle closes.
- **Shorter timeframe** (5m on a 15-min chart): each chart candle takes the last finished 5m candle, and that value jumps from one candle to the next. For the **drawing** only, in nested display, it is smoothed by a 3-candle exponential average: smoothed = previous smoothed + 0.5 × (value − previous smoothed). Example: values 40, 62, 18 → drawn 40, 51, 34.5.

:::warn The legend smooths nothing
The values shown in the legend and bubbles, and those used for the score, sync and phase, are always the **raw inertias** of each timeframe's last closed candle, with no average or interpolation. In **Absolute** display, the curves themselves are drawn without smoothing.
:::

A timeframe whose candles are not loaded, or whose history has fewer than N candles, has no value: it is [left out of the calculation on those candles]{.muted}.

## Weights, score and sync

#### Weights

Each timeframe has an adjustable weight; by default 5m **1**, 15m **1**, 1H **1.5**, 4H **2**, 1D **2** (total 7.5). Larger timeframes weigh more: their move is slower but sturdier.

[Other default weights: 1m and 2m 0.5, 3m 0.75, 10m 1, 30m and 45m 1.25, 2H 1.6, 3H 1.75, 1W 2.]{.muted}

#### The score

The average of the inertias weighted by those weights. With 5m +62, 15m +55, 1H +69.5, 4H +40, 1D +31:

(1 × 62 + 1 × 55 + 1.5 × 69.5 + 2 × 40 + 2 × 31) / 7.5 = 363.25 / 7.5 = **+48.4**.

If 1D had no value, it would leave the calculation and the weights would total 5.5: (62 + 55 + 104.25 + 80) / 5.5 = **+54.8**.

#### The overall acceleration

The weighted average of the accelerations, the same way: with +6, +4, +8, +3 and +1, (6 + 4 + 1.5 × 8 + 2 × 3 + 2 × 1) / 7.5 = **+4.0**.

#### Sync

The share of the weight of timeframes going **the score's way with enough strength**: same sign as the score and an inertia of at least 25 in absolute value.

1. All five timeframes are positive and at least +25 → 7.5 / 7.5 = [**100 %**]{.up}.
2. 5m +10 and 15m +15 (too weak), the rest unchanged → only 1H, 4H and 1D count: (1.5 + 2 + 2) / 7.5 = **73 %**.
3. On top of that, 4H drops to +20 → (1.5 + 2) / 7.5 = [**47 %**]{.warn}, below the 60 % threshold: the band is no longer tinted, and the phase can no longer be "Continuation".

#### Small and large timeframes

For the opposition rule, the available timeframes are split in two by duration: the shorter half (5m and 15m) and the longer half (4H and 1D). With an odd number, the middle one (1H) is in neither group.

Small = (62 + 55) / 2 = **+58.5**; large = (2 × 40 + 2 × 31) / 4 = **+35.5**.

## The phase, rule by rule

The candle's phase is given by **the first rule that holds**, in this order. Default thresholds: strength 25, stagnation 15, sync 60 %, opposite acceleration 20.

[[illustration:mtfi-phase|The five rules in order, with the example's numbers: rule 4 is the first that holds, the phase is "Bullish continuation ▲".]]

1. **Opposition → Possible reversal.** Small and large timeframes of opposite signs, each at least 25 in absolute value. Example: 5m −45, 15m −38, 1H +10, 4H +50, 1D +42 → small −41.5, large +46: [**Possible reversal down ▼**]{.down}, in the direction of the small timeframes, which move first.
2. **Weak score → Stagnation.** |score| < 15. Example: 5m +20, 15m −10, 1H +12, 4H +8, 1D +10 → score = (20 − 10 + 18 + 16 + 20) / 7.5 = **+8.5**: **Stagnation (bullish bias)**, since the score reaches half the threshold (7.5); at +5 it would be "Stagnation" with no bias.
3. **Braking → Possible reversal.** Acceleration × sign of the score ≤ −20: inertia falls back sharply against the move. Example: score +48.4 but acceleration −25 → −25 ≤ −20: [**Possible reversal down ▼**]{.down}, in the acceleration's direction.
4. **Aligned momentum → Continuation.** Sync ≥ 60 % and acceleration × sign of the score ≥ −2 (an opposite acceleration under 10 % of the threshold counts as zero: the noise of an inertia already close to ±100). Example: sync 100 %, acceleration +4.0 → [**Bullish continuation ▲**]{.up}.
5. **Otherwise → Exhaustion.** The score keeps its direction but momentum or alignment is missing. Example: same candle with an acceleration of −8 (rule 3: −8 > −20, false; rule 4: −8 < −2, false) → **Bullish exhaustion ▲**; likewise with a sync of 47 % (example 3 above), even if the acceleration is positive.

## Worked example

Default settings (N = 14, ATR, sensitivity 0.3, strength 25, stagnation 15, sync 60 %, opposite acceleration 20), on a rising candle:

[[illustration:mtfi-schema|From one timeframe's slope to the phase: the example below, as a picture.]]

1. **Slope**: the regression of the last 14 one-hour closes rises by **+12.4 points per candle**.
2. **Normalization**: the one-hour ATR(14) is **48.2 points**, so r = 12.4 / 48.2 = **0.257 ATR per candle**.
3. **Inertia**: 100 × tanh(0.257 / 0.3) = **+69.5**, a strong upward move.
4. **The other timeframes**, computed the same way: 5 min **+62** (weight 1), 15 min **+55** (weight 1), 4 h **+40** (weight 2), 1 day **+31** (weight 2); 1 h weighs 1.5.
5. **Score** = (62 + 55 + 1.5 × 69.5 + 2 × 40 + 2 × 31) / 7.5 = **+48.4**.
6. **Sync**: all five timeframes are positive and at least 25, so **100 %** of the weight.
7. **Acceleration**: changes over 3 candles of +6, +4, +8, +3 and +1; weighted average = **+4.0**.
8. **Phase**: rule 1, small (+58.5) and large timeframes (+35.5) the same way ✗; rule 2, |48.4| < 15 ✗; rule 3, acceleration +4.0 ≤ −20 ✗; rule 4, sync 100 % ≥ 60 % and acceleration +4.0 ≥ −2 ✓ → [**Bullish continuation ▲**]{.up}.

:::warn Counter-example
Same candle but an acceleration of **−25**: rule 3 holds → **Possible reversal down ▼**, the acceleration's direction.
:::

## What it doesn't tell you

:::warn Not a buy or sell signal
A "Continuation" phase describes the present move, it **does not guarantee what comes next**.
:::

- Large timeframes react slowly: a reversal shows there after the fact.
- Small timeframes only have a few days of history: on a daily chart, their lines only cover the end.

## Settings

- **Timeframes and weights**, N;
- **measure** (regression slope or ROC) and **normalization** (ATR, standard deviation of changes, 1 % of price);
- **sensitivity** and **acceleration** length;
- **thresholds** for strength, stagnation, sync and opposite acceleration;
- **plot** of the timeframes (lines or histograms), elements shown in the pane and on the price chart (slopes, ATR band, phase changes, synchronized background) and colors.`,
  maRibbon: `**Six moving averages drawn together on the price chart, with a rainbow-colored fill between each one**, from the shortest (red) to the longest (purple).

By default, six **exponential moving averages** of the close over **8, 13, 21, 34, 55 and 89** candles, numbers from the Fibonacci sequence.

The ribbon shows at a glance whether the trend is the same at every scale, from the very short to the longer term.

## Reading

:::columns
:::up Bullish aligned
Each average sits above the next one, **the shortest on top**. The ribbon fans out below price: the trend holds at every scale.
:::
|||
:::down Bearish aligned
The reverse order, **the shortest at the bottom**. The ribbon spreads above price.
:::
:::

[Mixed]{.warn}: the averages cross, the ribbon narrows or tangles. That is a range, fading momentum or a reversal underway.

#### Other cues

- **A wide ribbon** signals a strong trend;
- **a pinching ribbon** often announces a pause;
- a small [▲]{.up} triangle marks the candle where the alignment becomes fully bullish, [▼]{.down} fully bearish.

## Colors by trend

With the "Colors by trend" option, the bands switch palette with the alignment:

- a **gradient of greens** when the six averages are stacked upward;
- a **gradient of reds** when they are stacked downward;
- the rainbow **fades** while the alignment is mixed.

The legend shows the six values and the alignment state.

## Settings

The average type (EMA, SMA, WMA or Hull), each length, each color, the band opacity (25% by default) and the ▲ / ▼ triangles can be changed.

## What it doesn't tell you

:::warn Key point
Like any moving average, the ribbon **lags price**: it confirms a trend more than it anticipates it.
:::

A full alignment often comes late in the move, and in a range the averages tangle without saying anything useful.`,
  longSignal: `**This indicator places a green "L" badge under the candle where six bullish conditions are all met at the close.**

They are computed on the chart's candles, from four tools: the **RSI**, two **moving averages of the RSI**, the **MACD** and the **Three Line Break**.

## The six criteria

A candle is LONG when, at its close:

1. **Three Line Break up**: the current 3 Line Break brick (on closes, 3 lines) is bullish, and at least one bullish brick has been drawn;
2. **SMA 14 of the RSI above the SMA 50 of the RSI**;
3. **SMA 14 of the RSI rising**: higher than on the previous candle;
4. **RSI 14 above 50**;
5. **RSI 14 higher than 3 candles earlier**;
6. **MACD 12/26/9 above its signal line**.

:::note The idea
Each criterion checks one side of momentum: the structure of the closes (1), the RSI's trend (2 and 3), its level and slope (4 and 5), the MACD against its signal line (6). The badge only appears when **they all agree**.
:::

While a value is still warming up (fewer than 50 RSI values for the slow SMA, for example), its criterion counts as false.

## Reading the chart

By default, the badge only appears on **the first candle** where the six criteria become true, when the previous one did not meet them: [the start of a run]{.up}, not every candle of an established trend.

- The "Badge on every valid candle" option marks every candle where the conditions are true.
- Hovering a badge recalls the six criteria.

## Settings

You can set the periods of the RSI, of both SMAs and of the MACD, the number of Line Break lines, the threshold of 50, the 3-candle offset and the badge color.

## What it doesn't tell you

:::warn Key point
The signal **confirms bullish momentum already under way**: all its components follow price. So it comes after the move has started, never before.
:::

It gives **no stop and no target**, and a badge is only final at the close of its candle.`,
  supertrendStrategy: `**This strategy takes a trade at every Supertrend flip**, with a stop and three targets set at entry.

It draws the Supertrend line (same settings: ATR 10, multiplier 3 by default), then each trade from its entry to its exit, and sums up the results in the legend.

## The rules

:::columns
:::up Buy ▲B
When the Supertrend **turns bullish**, at the close of the signal candle.
:::
|||
:::down Sell ▼S
When the Supertrend **turns bearish**, at the close of the signal candle.
:::
:::

- **Stop loss**: the Supertrend line's value on the entry candle. It stays **fixed** for the whole trade.
- **Distance D**: the gap between the entry price and that stop, the risk taken (1 R).
- **Targets**, in the trade's direction: TP1 = entry ± **1** × D, TP2 = ± **1.5** × D, TP3 = ± **2** × D. The three multipliers can be changed.

#### How a trade ends

After TP1 or TP2 the trade keeps running toward the next targets, stop unchanged. It ends at the first of these three events:

1. the [stop is hit]{.down};
2. [TP3 is hit]{.up};
3. the opposite signal appears: exit at the close of the candle where the opposite trade starts.

:::note A cautious assumption
On a candle that touches both the stop and a target, **the stop counts first**: the order of prices inside the candle is unknown.
:::

## Reading the chart

Each trade is drawn from its entry to its exit:

- a [red]{.down} zone between the entry and the stop, the risk;
- a [green]{.up} zone between the entry and TP3, the target;
- the entry line dotted, the stop in red, the three targets in increasingly strong green.

A ✓ marks the candle where a target is reached, a ✕ the one where the stop is hit. The last trade carries the SL, TP1, TP2 and TP3 labels with their prices.

## Statistics

The legend sums up every closed trade of the loaded history:

- their **count**;
- the share that reached **TP1, TP2 and TP3**, and the share **stopped out**;
- the **average gain in R**: −1 at the stop, +2 at TP3 by default, otherwise the exit gap divided by D.

The calculation covers the whole position, without fees or slippage.

## What it doesn't tell you

:::warn Key point
These are **past statistics**, on the loaded candles only: they help compare settings, not predict the next trade.
:::

With no fees or slippage, and entries at the exact close, real results are always somewhat worse. And like any trend follower, the strategy strings together losing flips when the market goes nowhere.`,
  expectedVolatility: `**For each period, this indicator plots how far price can reasonably travel from its open**, based on the average range of the previous periods: the ATR.

At the start of each period (a day, an hour, a 4-hour candle, or each candle of the current timeframe), it sets horizontal levels that hold for the whole period:

- the **open**, the median;
- the **open plus and minus one ATR**;
- the **open plus and minus the ATR average**.

These bands give the order of magnitude of a "normal" move over the period: enough to set a realistic target, place a stop outside the noise, or recognize a session that is out of the ordinary.

## History

The ATR (*Average True Range*) was published by **J. Welles Wilder** in 1978, in *New Concepts in Technical Trading Systems*. It measures the average range of candles while accounting for gaps, and has since been the reference volatility measure for sizing stops and positions.

Projecting this range around the open is common practice in intraday trading: a simple version of the *expected move* that options traders derive from implied volatility.

The indicator is ported from a Pine script ("Expected daily volatility (ATR)"). The combination of two bands, one on the ATR and the other on its average, frozen at the open of each period, is **specific to this indicator**.

## The basics

The ATR is calculated on candles of the **chosen timeframe**: daily with "1 day", hourly with "1 hour", and so on. If the chosen timeframe is not larger than the chart's, the indicator uses the current timeframe: each candle then has its own levels.

At the open of each period, it takes the ATR and its average from the **last closed period**, never the current one, which is not yet known.

:::columns
#### Open ± ATR
**Solid orange**: the recent range, smoothed over **9 periods** by default.
|||
#### Open ± ATR average
**Dashed cyan**: the usual range over a longer horizon, the average of the **last 14 ATRs**.
:::

The median, the period's open, is drawn dotted gray.

:::note Frozen levels
The levels **no longer move** for the whole period, whatever price does. The current period is extended to its scheduled end.
:::

Only the most recent periods are drawn (**5** by default). Each line carries an "Expected volatility - …" label with its level, and the legend gives the ATR and its average for the hovered period.

## What to look for

### A period that has already covered its ground

When price reaches the open + ATR band, or open − ATR, the period has already traveled its usual range.

The move can extend, but this is less likely than at the start of the period:

- [a logical place to take partial profits]{.up};
- [a bad place to enter in the direction of the move]{.warn}.

### Targets and stops suited to the market

The bands give realistic distances. A target beyond the ATR band assumes an exceptional session; a stop placed very close to the open, well inside the bands, will often be hit by mere noise.

Since the levels are known from the open, they lend themselves well to a **session plan written in advance**.

### Volatility above or below normal

Compare the two bands:

:::columns
:::warn ATR band wider
Recent volatility is above its norm: choppier sessions, stops to widen.
:::
|||
:::note ATR band narrower
The market is calmer than usual. These compression phases often precede a pickup in activity.
:::
:::

### A session that breaks out of the frame

Price clearly exceeding the ATR band, up to two ATRs or more, signals an unusual session: an announcement, an earnings release, a market shock.

This is not the time to bet on a return inside the bands: **the usual frame no longer applies**.

## Summary

:::note
Expected volatility sets, from the open of each period, **the range price usually travels**, based on the ATR and its average.
:::

It helps to:

- place realistic targets and stops;
- avoid chasing a move that has already done its period's work;
- spot phases where volatility departs from its norm.

Designed for intraday trading, it pairs well with the ATR itself, pivot points (levels also set at the open, but drawn from the previous period's prices) and Bollinger Bands, which measure dispersion around an average rather than around the open.

## What it doesn't tell you

:::warn The classic mistake
Treating the bands as a target or a limit. They have **no direction**, and an announcement day can exceed two or three ATRs.
:::

The levels describe past range, not a level the market should reach.

They are calculated on the loaded history: the ATR of a larger timeframe needs enough candles to warm up (9 days in "1 day" with the default settings), and nothing is drawn before that.`,

  rangeDetection: `**This indicator spots early a market entering a range**, a directionless phase between a ceiling and a floor, and draws the zone as a rectangle on the price chart.

It combines three signs that almost always accompany a consolidation:

- **falling volume**;
- **contracting volatility**;
- a **rising Choppiness Index (CHOP)**.

Its goal is to announce the range **from its first candles**, without waiting for the rectangle to become obvious. That lets you adapt: stop following a fading trend, trade the edges of the range, or watch for the breakout that will end it.

## History

Each of the three notions has its own origin:

- the **range**, or *rectangle*, is one of the consolidation patterns described in 1948 by **Robert Edwards and John Magee** in *Technical Analysis of Stock Trends*, who already noted that volume tends to dry up within it;
- the **ATR** was published by **J. Welles Wilder** in 1978 to measure volatility;
- the **Choppiness Index** was designed by the Australian trader **E. W. Dreiss** to distinguish a market that is moving from one going round in circles, with thresholds taken from Fibonacci ratios (38.2 and 61.8).

The combination of the three, with its two levels of detection and its rectangles, is **specific to this chart**: it is a library indicator, listed under the "Community" tab.

## The basics

Three conditions are monitored on every candle:

1. **Volume**: the short volume average (10 candles) falls clearly below the long average (30 candles).
2. **Volatility**: the ATR, relative to price, drops into the lowest quarter of its values over the last 100 candles.
3. **CHOP**: the Choppiness Index rises above 50, then above 61.8.

:::note Why a rising CHOP, not a falling one?
A **high** CHOP means a choppy, trendless market: that is the range signal. A falling CHOP, on the contrary, heralds a trend getting under way.
:::

[Below 38.2]{.warn}, unless it turns back up, the market is considered clearly directional and no range is announced, whatever volume and volatility say.

#### Two levels per condition

- It **begins** when its slope points toward a range: short volume average falling and below the long one, ATR falling faster and faster or already below its median, CHOP above 50 and rising.
- It is **established** when its threshold is crossed.

:::columns
:::warn Probable range
**Two of the three conditions under way**, without waiting for them to be established. If none is established yet, the signal must hold for two consecutive candles.
:::
|||
:::note Confirmed range
**All three conditions under way**, at least two of them established.
:::
:::

The legend gives the state and a **score** from 0 to 100%: an established condition counts for 1, a beginning condition for ½.

#### The rectangle

It starts at the first detected candle and extends as long as the range holds, between the highest high and the lowest low of its candles. It stops on a **breakout** (a close beyond the rectangle by more than one ATR) or after a few candles without a signal.

- [Dashed orange]{.warn}: probable range;
- [solid blue]{.accent}: confirmed range.

On a symbol without volume (index, currency), only volatility and CHOP count, and both must then agree.

## What to look for

### A pause in the trend

:::side
A trend does not move in a straight line: it alternates thrusts and plateaus.

The indicator spots these plateaus as they form: volume receding, shorter candles, CHOP climbing.

As long as the rectangle holds, the trend is on hold; [a breakout in its direction restarts it]{.up}.

[[illustration:example-rangeDetection-uptrend|Uptrend: a plateau is detected, then confirmed, and ends with an upside breakout.]]
:::

### Probable, then confirmed

A probable range, dashed orange, is **a warning**: two of the three signs are present, but the market can still resume trending.

When the rectangle turns solid blue, all three signs agree: the market has really entered consolidation. The legend score follows this build-up from one candle to the next.

### A range at the top

:::side left
After a long rally, a range forming near the highs reflects a renewed balance between buyers and sellers.

It is often just a pause, but it is also the shape many tops take: [a downside exit from such a range]{.down} is a reversal signal to take seriously.

[[illustration:example-rangeDetection-reversal|Reversal: a probable range forms around the top before the decline sets in.]]
:::

### The breakout

The rectangle ends on a close that leaves it by more than one ATR, labeled ["breakout ↑"]{.up} or ["breakout ↓"]{.down}.

This is the logical continuation of a range: a volatility compression is often followed by an expansion. ++The direction of that breakout is not announced++ by the indicator.

## Summary

:::note
Early range detection combines **three signs of consolidation** (falling volume, contracted volatility, rising CHOP) to announce a range from its beginnings, first as probable, then as confirmed, and outlines it as a rectangle until its breakout.
:::

It helps you stop following a trend that is running out of steam and prepare for what comes next. It pairs well with:

- the **Choppiness Index** and the **ATR** on their own, to read each condition in detail;
- **Bollinger Bands**, whose narrowing signals the same compression;
- **automatic support and resistance**, which give the boundaries the range respects.

## What it doesn't tell you

Neither the **exit** from the range nor its direction.

:::warn The price of being early
An early detection is wrong more often: a "probable" range can resume trending a few candles later, and a rectangle in progress can still widen or fade with the following candles.
:::

A finished zone shorter than the minimum duration is discarded: very small ranges are not shown. And on a symbol without volume, detection relies on two signs instead of three.`,

  srBounce: `**This indicator detects support and resistance zones and estimates, for each one, the percentage chance that price bounces off it on the next touch.**

Each zone is drawn as a rectangle, with its price and its bounce probability:

- [green below price]{.up}: a support;
- [red above]{.down}: a resistance.

The estimate combines five classic indicators (**ATR, simple and exponential moving averages, ADX and Bollinger Bands**) with the zone's own history: how many times price has already bounced off it, how many times it has broken it.

The "Calculation detail" option writes under each zone the factors that weigh most, with their effect in points.

## History

The notions of support and resistance are as old as technical analysis itself. **Charles Dow**, at the end of the 19th century, and after him **Robert Edwards and John Magee** (*Technical Analysis of Stock Trends*, 1948) already described these levels where buyers or sellers regain control.

The tools used here are more recent: the ATR and ADX of **J. Welles Wilder** (1978), the bands of **John Bollinger** (1980s).

The combination is **specific to this chart**: it takes widely shared reading rules (a level that is often respected is solid, a strong trend breaks levels, contracting volatility heralds a breakout) and quantifies them for each zone.

## The basics

#### The zones

The calculation finds the local highs and lows of recent candles (a candle higher, or lower, than its neighbors on each side), then groups those that fall at the same price, **within half an ATR**.

Each group of at least two pivots forms a zone, from its lowest pivot to its highest. Below the current price it is a support; above it, a resistance.

#### The history

Each past touch of the zone is tracked:

:::columns
:::up It held
Price then moved away from it by **at least 1 ATR** on the side it came from.
:::
|||
:::down It gave way
Price closed **more than half an ATR** on the other side.
:::
:::

The hold rate, smoothed so as not to draw conclusions from a single touch, is the starting point of the estimate.

#### The market factors

They are added to this starting point, or subtracted from it:

- **Pivots**: more highs or lows at the same price, a more widely recognized level;
- **ADX and ±DI**: a strong trend (ADX above 25) heading toward the zone [breaks it more often]{.down}; a trendless market (ADX below 20) [respects its levels better]{.up};
- **ATR**: surging volatility (ATR above 130% of its average) weakens levels, calm volatility strengthens them;
- **Moving averages in the zone**: an EMA 20, SMA 50 or SMA 200 running through the zone strengthens it ("dynamic" support or resistance);
- **Moving average trend**: a support holds better when price is above the SMA 200 and the EMA 20 is above the SMA 50; a resistance, in the opposite case;
- **Bollinger Bands**: the lower band inside a support (or the upper band inside a resistance) signals a stretched price, favorable to a bounce; very tight bands, on the contrary, herald a breakout.

:::note The result
The whole is brought back to a probability **between 5 and 95%**. A zone below 50% is drawn dashed.
:::

## What to look for

### A well-defined range

:::side
In a trendless market, the same zones stop price on every pass: the hold history is excellent, and the weak ADX adds further points.

These are the situations where probabilities are **highest**, and where buying near support or selling near resistance makes the most sense.

[[illustration:example-srBounce-range|Range: support and resistance tested several times, bounce probabilities above 80%, calculation details under each zone.]]
:::

### Stair-step supports in a trend

:::side left
In an uptrend, each consolidation plateau leaves a support below price.

Recent supports, aligned with the moving average trend, get [the highest probabilities]{.up}; older ones, often broken along the way, lower ones.

[[illustration:example-srBounce-uptrend|Uptrend: consolidation plateaus become supports, the most recent ones are the strongest.]]
:::

### A zone that has already given way

:::side
A zone broken several times loses its credibility: its history penalizes it, and it drops to around 50% or below, drawn dashed.

After a reversal, [former supports turned resistance]{.warn} should be watched with caution.

[[illustration:example-srBounce-reversal|Reversal: the old zones, broken several times, fall to around 50% bounce probability.]]
:::

### The detail that changes the reading

Read the calculation detail before trusting the number: **a 70% driven by the zone's history** is not worth the same as a 70% driven by a moving average that happens to pass through.

:::warn Warning signs
A strongly negative ADX factor (a trend racing toward the zone) or tight Bollinger Bands, even on a zone reputed to be solid.
:::

## Summary

:::note
For each detected support and resistance, the indicator gives a **quantified estimate of the bounce probability**, combining the zone's history with the trend (ADX, moving averages), volatility (ATR, Bollinger) and moving-average confluence.
:::

It is most reliable on zones **tested several times**, and in a trendless market.

Confirm a bounce with price behavior at the touch (wicks, reversal candlesticks) and with volume.

## What it doesn't tell you

:::warn The classic mistake
Reading the percentage as a measured probability. It is an **estimate built from technical analysis rules and the instrument's history**, not a statistically calibrated probability.
:::

It ranks zones against each other and says which have the most arguments in their favor; it guarantees nothing.

Zones and probabilities are recalculated on every new candle, and an earnings release, an announcement or a gap can wipe out a level in one go.`,

  correlation: `**The correlation coefficient measures how closely two instruments move together**, on a scale from −1 to +1.

- [**+1**]{.up}: they move perfectly in step. When one rises, the other rises too, in a constant proportion;
- [**0**]{.muted}: no readable relationship over the window;
- [**−1**]{.down}: they move in perfect opposition. When one rises, the other falls.

It compares the chart's price with that of a **second symbol**, chosen when the indicator is added, over a rolling window (**20 candles** by default), and plots the result in its own pane.

It is used to check **diversification**, to spot an **instrument decoupling** from those it usually moves with, and to follow links between markets: a stock and its index, a currency and a commodity, stocks and rates.

## History

The coefficient used here is that of **Karl Pearson**, a British statistician who formalized it in the 1890s, building on **Francis Galton**'s work on correlation, carried out a few years earlier in the study of heredity. It is still the most widely used measure of association in statistics today.

In finance, correlation took on its full importance in 1952 with **Harry Markowitz** and his portfolio theory: the risk of a portfolio depends not only on the risk of each security, but also on how the securities move together.

Rolling correlation, recalculated candle after candle, has become the standard tool for tracking these links over time.

## The basics

Over each window of N candles, the indicator compares the deviations of the two series from their own average:

:::columns
#### Correlation strengthens
When both are **above** their average at the same time, or **below** at the same time.
|||
#### It weakens
When one is above while the other is below; carried far enough, it turns negative.
:::

The result is scaled between −1 and +1, whatever the scale of the two prices: a stock at 10 and an index at 7,000 compare without difficulty.

:::note On levels, not changes
The calculation uses **closing levels**, not candle-to-candle changes. The second symbol's close is carried onto each chart candle (last known value), which aligns two markets with different trading hours.
:::

The pane plots the curve, a zero line and two dotted lines at plus and minus the strong-correlation threshold (**0.7** by default).

## What to look for

### A strong and stable correlation

Above the +0.7 threshold, the two instruments tell the same story.

:::warn The same bet, twice
Two positions in the same direction on instruments correlated at 0.9 are not two bets: they are **the same bet placed twice**, with twice the risk.
:::

Conversely, one can serve as a leading indicator or as confirmation for the other.

### A negative correlation

Below −0.7, the two instruments offset each other: what one loses, the other tends to gain. That is the property sought in a **hedge**.

It is [never guaranteed]{.warn}: a negative correlation can fade, or even reverse, at the very moment you were counting on it.

### A correlation breakdown

Two instruments that usually move together and stop doing so often signal that something is happening to one of them: company-specific news, a regime change, a sector rotation.

A sudden drop in a long-standing high correlation is worth **explaining** before relying on the old link.

### A correlation hovering around zero

A curve oscillating around zero without ever moving away from it for long describes two markets driven by different forces: [a genuine source of diversification]{.up}.

If it keeps swinging from one extreme to the other, the window is probably too short to draw any conclusion.

## Summary

:::note
Over a rolling window, the correlation coefficient tells whether two instruments move **together** (near +1), **in opposition** (near −1) or **independently** (near 0).
:::

It is used to:

- judge the real diversification of a set of positions;
- choose a hedge;
- spot breakdowns in a relationship that signal a change.

It pairs well with a volatility measure such as the ATR: two highly correlated instruments with different volatilities do not carry the same risk.

## What it doesn't tell you

:::warn The classic mistake
Taking correlation for causation. **It is not**, and it is not stable either: it is calculated over a window and changes with it.
:::

Two assets with little correlation in calm times can become much more correlated in a panic, exactly when diversification mattered.

Calculated on price levels, it can also mislead: two completely unrelated instruments that are both in an uptrend will show a high correlation.

And a short window reacts quickly but gives unstable values, while a long window smooths so much that it can hide a recent breakdown.`,

  tpo: `**TPO (Time Price Opportunity) measures the time the market spent at each price level**, not the volume traded there.

Each session is split into time blocks (**30 minutes** by default). Each block leaves a mark, a letter or a number, on every price level it visited.

Stacked row by row, these marks draw a **profile** lying on its side next to the candles: wide where the market lingered, narrow where it only passed through.

:::columns
:::note Accepted prices
Where the profile is **wide**: buyers and sellers met there at length.
:::
|||
:::warn Rejected prices
Where it is **narrow**: the market crossed them in a hurry.
:::
:::

## History

TPO is the building block of **Market Profile**, designed by **J. Peter Steidlmayer**, a floor trader at the Chicago Board of Trade, and made available to market participants by that exchange in the mid-1980s.

Steidlmayer wanted to make visible what floor traders sensed by instinct: the market is constantly searching for the price that allows the most trade, and **the time spent at a price measures its acceptance**.

The split into 30-minute periods, each labelled with a letter, comes from this origin. The volume profile, which counts volume rather than time, is a more recent cousin.

## The basics

For each session, here a calendar day, the indicator splits the price range (from the session low to the session high) into equal rows, **24** by default.

It then walks through the session block by block: each block marks every row its candles touched, with its letter (A for the first block, B for the next…) or its number. The marks line up from left to right in chronological order, and their color shifts from the first to the last block of the session.

#### Three reference levels, drawn dotted

- the **POC** (*point of control*), the row with the most marks: the price where the market spent the most time;
- the **VAH** and **VAL**, the top and bottom of the **value area**: the rows around the POC that hold **70%** of the marks.

Outside the value area, the marks are paler.

:::warn On long candles, an approximation
On candles longer than a block (a daily chart, for example), the path taken by price within each candle is unknown. The indicator assumes an open, low, high, close path for a bullish candle (open, high, low, close for a bearish one). The profile is only exact with candles shorter than the blocks.
:::

## What to look for

### The point of control

The POC is the price the market judged **fairest** during the session. It acts like a magnet: in a quiet session, price that drifts away from it tends to come back.

The previous session's POC remains a reference for the next one, often tested right from the open.

### The value area

The value area concentrates most of the activity.

:::columns
#### Open inside the previous day's area
Rather a **balanced session**, with price moving between VAH and VAL.
|||
#### Open outside it
A question arises: either price is [rejected]{.warn} and returns to the old area, or it is **accepted** and the market looks for a new value, often in the direction of the open.
:::

### The shape of the profile

- **Bell-shaped**, wide in the middle and narrow at the ends: a balanced session;
- **long and thin**, with few marks at each price: a trend session, where the market lingered nowhere;
- **bulging at the top** ("P"-shaped) or **at the bottom** ("b"-shaped): a move followed by acceptance at the new level.

### Thin areas

Rows that received only one or two marks are prices the market crossed quickly, without lingering.

- At the extremes, they often mark **a clear rejection**;
- in the middle of the profile, they **separate two areas of acceptance**.

Price tends to cross them quickly again, too.

## Summary

:::note
TPO shows **where the market spent its time** during each session: the POC for the most accepted price, the value area for the bulk of the activity, thin areas for rejected prices.
:::

It helps read the balance or imbalance of a session and set references for the next one.

It pairs well with VWAP (the volume-weighted average price), pivot points and automatic support and resistance, which provide other levels to compare with its own.

## What it doesn't tell you

It describes **where the market held**, not where it is going.

And it counts time, not transactions: a level visited at length in calm conditions can carry less weight than a brief pass on massive volume.

Sessions are calendar days, not the trading hours of a specific exchange; and on candles longer than the blocks, the profile relies on an assumed path within each candle, not on actual trades.`,

  freeCashFlow: `**Free cash flow (FCF) is the cash a company has left once it has paid its operating expenses and its capital expenditures.**

It is the cash actually available to pay down debt, pay a dividend, buy back shares, fund an acquisition or build up the cash pile.

:::note The key idea
Net income says what the company earned *on paper*. Free cash flow says what it **actually collected**, once its productive assets have been maintained and expanded.
:::

It is one of investors' favorite measures for judging the quality of earnings and a company's ability to fund itself.

## History

Of the three main financial statements, the cash flow statement is the most recent. It only became mandatory in the United States in 1987 (FAS 95), then spread internationally with IAS 7.

It answers a simple observation: a company can report profits and still run short of cash, because its sales have not yet been collected, its inventories are swelling or its investments are absorbing everything.

The notion of free cash flow spread at the same time. Economist **Michael Jensen** gave it a central place in 1986: a company that generates a lot of cash without profitable projects to invest it in is tempted to waste it, hence the case for returning it to shareholders. It is also the raw material of discounted cash flow valuations (the *DCF* method).

[It is not a standardized measure]{.warn}: no accounting standard defines it, and each source may calculate it slightly differently.

## The basics

The calculation comes down to one subtraction:

1. start from **operating cash flow**: net income, adjusted for items that involve no cash movement (depreciation, amortization, provisions) and for the change in working capital (inventories, accounts receivable, accounts payable);
2. subtract **capital expenditures** (*capex*).

:::note A reported figure, not a calculated one
The chart calculates nothing: the figure is **supplied by the application** at each reporting date, often every quarter. Between two reports, the last known value is carried forward onto every candle: the line moves **in steps**, whatever the price does in the meantime.
:::

#### Two useful plot types

- **"Step"** makes this step-by-step behavior visible;
- **"Area"** fills the space down to zero, which highlights the periods when cash flow turns [negative]{.down}.

#### "1-year change" mode

The line shows the percentage change versus the report from at least one year earlier, which neutralizes seasonality.

A report whose year-earlier reference was zero or negative has no change value: a percentage calculated from a negative base would be meaningless. For a measure that often dips below zero like this one, the previous change then stays displayed for longer.

## What to look for

### A steady trajectory over several years

What matters is less the level of a given quarter than **the trajectory over several years**, and its consistency. Free cash flow that rises steadily signals a company whose business [funds its own]{.up} growth, dividends and share buybacks.

A very choppy cash flow, alternating positive and negative quarters, is easier to read over several years at a glance, or in "1-year change" mode.

### The gap with net income

Over time, earnings and cash flow should move in the same direction and stay of the same order of magnitude. Cash flow is often preferred to earnings because it is **harder to dress up**: reported earnings depend on depreciation and provisioning choices, cash much less so.

:::columns
:::down Earnings up, cash flow flat
A signal worth digging into: swelling receivables, piling inventories, or earnings driven by non-cash items.
:::
|||
:::up Cash flow persistently above
Most often heavy depreciation on past investments: it weighs on earnings without any cash going out.
:::
:::

### Negative cash flow: growth or trouble?

Negative cash flow is not a bad sign in itself: a fast-growing company invests more than it collects, **by design**. If revenue is growing strongly alongside it, the negative cash flow is probably funding that growth.

It is negative cash flow [without growth]{.down} that raises questions, especially if it lasts and the company has to borrow or issue shares to cover it. The debt-to-equity ratio then shows it rising.

### Cash flow versus the share price

Investors often relate free cash flow to the company's market value: the *free cash flow yield*. On the chart, the comparison is made by eye:

- a price rising much faster than cash flow: the stock costs more and more for each unit of cash collected;
- a price falling while cash flow grows: a possible discount.

## Summary

:::note Key takeaway
Free cash flow measures the cash the company **really generates**, once its productive assets are funded. It complements net income, which is more sensitive to accounting choices, and is read over several years rather than quarter by quarter.
:::

It is usefully compared with:

- **net income**: the quality of earnings;
- **revenue**: is negative cash flow funding growth?
- **the debt-to-equity ratio**: is the company borrowing to cover negative cash flow?

## What it doesn't tell you

:::warn Not a standardized measure
Depending on the source, interest paid, lease payments or acquisitions are treated differently. To compare two companies, you need figures from the same source.
:::

Capital expenditure is partly at management's discretion: cutting it makes one quarter's cash flow jump, **at the expense of the future**. And a single quarter can mislead, distorted by a large customer payment, a deferred tax payment or a change in inventories.

Finally, it says nothing about price: excellent cash flow may already be largely priced in.`,

  netIncome: `**Net income is what a company has left after all its expenses, all its interest and all its taxes.**

It is the last line of the income statement, hence its nickname, the *bottom line*. When it is negative, it is called a [net loss]{.down}.

It measures the company's final profitability over the period: what belongs to its shareholders, and can be paid out to them as dividends or retained to fund the future. It is also the starting point of the measures the market follows most closely: earnings per share, and through it the P/E ratio.

## History

The notion of profit is as old as double-entry bookkeeping, described by the Italian friar **Luca Pacioli** in 1494: closing out the revenue and expense accounts reveals the period's gain or loss.

What has changed since is standardization:

- in the 20th century, the requirement for listed companies to publish audited accounts (in the United States with the securities laws of 1933 and 1934);
- then national accounting standards, and finally international ones: IFRS, mandatory for the consolidated accounts of European listed companies since 2005.

They have not erased every difference, though: US and international standards still diverge on several points.

## The basics

The income statement reads from top to bottom:

1. start from **revenue**;
2. subtract the **cost of sales**: this gives gross profit;
3. then selling, administrative and research expenses: **operating income**;
4. then the cost of debt and other financial items;
5. finally **corporate income tax**. What remains is net income.

In a group's accounts, the figure followed is usually the share attributable to the parent company's shareholders, excluding minority shareholders in subsidiaries.

:::note A reported figure, not a calculated one
The chart calculates nothing: the figure is **supplied by the application** at each reporting date, often every quarter. Between two reports, the last known value is carried forward onto every candle: the line moves **in steps**.
:::

Because it covers a period, it is compared with the **same quarter of the previous year** rather than the previous quarter, because many businesses are seasonal.

**"1-year change"** mode does exactly that comparison: each report is set against the one from at least one year earlier, as a percentage. A report whose reference was a loss, or zero earnings, has no change: a return to profit has no meaningful growth rate.

## What to look for

### Steady growth

The trajectory matters more than the absolute level: earnings that grow steadily, year after year, tell something a single quarter cannot.

Consistency counts as much as slope: earnings that rise in fits and starts are harder to forecast, and the market generally pays less for them.

### Earnings and revenue

Divided by **revenue** for the same period, it gives the net margin, which says whether growth turns into profit.

:::columns
:::up Earnings faster than sales
Operating leverage: fixed costs are already covered, and each additional sale earns more.
:::
|||
:::down Sales up, earnings flat
Costly growth: price cuts, rising costs, or heavy sales and marketing spending.
:::
:::

### An isolated jump

A surge or a collapse in a single quarter, with no comparable move in revenue, often comes from a **one-off item**: a gain on a disposal, an asset write-down, litigation, a tax change.

The next quarter usually shows whether it was an accident: if the line returns to its trend, the business has probably not changed.

### Earnings and the share price

Over the long run, a stock's price follows its earnings. When the two diverge, it is the P/E that moves:

- a price climbing while earnings stall: the market is paying more for each unit of earnings, in the hope of future growth;
- a price falling while earnings grow: the P/E is compressing, which may point to a discount or to doubts about what comes next.

## Summary

:::note Key takeaway
Net income is the **final measure of profitability**: what is left for shareholders once everything is paid. It is read over time and by comparison, against the same quarter of the previous year.
:::

It is compared with:

- **revenue** and the **net margin**: is growth profitable?
- **free cash flow**: do earnings turn into cash?
- **earnings per share**: what does each share get?

## What it doesn't tell you

:::warn An accounting aggregate
An asset sale, a write-down or a change in tax regime can make it soar or collapse **without the business having changed**.
:::

It also depends on accounting choices (depreciation periods, provisions) and says nothing about the cash actually collected. That is precisely why it is read alongside *free cash flow*.

Its raw amount says nothing about relative profitability: it has to be related to revenue (the net margin) or to the number of shares (earnings per share). And two companies following different accounting standards are not perfectly comparable.`,

  totalRevenue: `**Revenue is the total amount a company has billed its customers over the period, before any expenses.**

It is the first line of the income statement (the *top line*), and the most direct measure of the size of the business.

:::note The key idea
It says **how much the company sells**, not how much it earns. Yet its growth is the main long-term driver of earnings: a margin can be improved for a while by cutting costs, but not indefinitely.
:::

It is the measure people look at first for a young company that is not yet making money.

## History

Counting sales is the oldest accounting practice there is. The modern difficulty is knowing **when** a sale counts: at the order, at delivery, at invoicing, at collection? For a three-year subscription, a long construction project, or software sold with its maintenance, the answer changes everything.

Because it is one of the lines most often restated, and sometimes manipulated, the US and international standard-setters developed a common standard (IFRS 15 and its US equivalent ASC 606), published in 2014 and applied since 2018: revenue is recognized as the company fulfils its obligations to its customer.

## The basics

Revenue adds up the period's sales of goods and services:

- **net** of discounts, rebates and returns;
- **excluding taxes** collected on behalf of the state, such as VAT.

:::note A reported figure, not a calculated one
The chart calculates nothing: the figure is **supplied by the application** at each reporting date, often every quarter. Between two reports, the last known value is carried forward onto every candle: the line moves **in steps**. The "Area" plot type, which fills the space down to zero, suits this amount well.
:::

Many businesses are seasonal (retail and its year-end holidays, tourism and its summer): a quarter is compared with the **same quarter of the previous year**, not with the previous one.

That is exactly what **"1-year change"** mode does, plotting growth as a percentage versus the report from at least one year earlier. For this measure, it is often the most telling mode.

## What to look for

### The pace of growth

What matters is its **growth**, from one period to the same period of the previous year. Beyond the level, it is [acceleration]{.up} or [deceleration]{.down} that counts.

For a growth stock, revenue that is still rising but more and more slowly often weighs on the price: the price paid was based on the past pace.

### Growth and profitability

Compared with *net income*, it says whether the company is growing while making money or while losing it.

:::columns
:::up Sales and earnings together
Healthy growth: the business expands and profit follows.
:::
|||
:::down Sales up, margin collapsing
A company buying its growth, through slashed prices or massive sales and marketing spending.
:::
:::

### A break in the series

A sudden step, up or down, often comes from a **change in scope**: an acquisition adds the acquired company's revenue in one go, a disposal removes it. Exchange rates also matter for a company that sells abroad.

That is why companies publish "organic" or "constant scope and currency" growth, which this raw figure does not show.

### Price versus sales

For a company that is not yet profitable, investors relate market value to revenue (the price-to-sales ratio).

On the chart, a price rising much faster than sales means the market is paying more and more for each unit of revenue: it is anticipating future margins that the figures do not yet show.

## Summary

:::note Key takeaway
Revenue measures the **size of the business** and, above all through its growth, its **momentum**. It is read as a 1-year change, to strip out seasonality, and by separating organic growth from growth bought through acquisitions.
:::

It only makes sense alongside a measure of profitability: **gross margin** and **net margin**, **net income** and **free cash flow**.

## What it doesn't tell you

:::warn The classic mistake
Reading sharply rising revenue as good news without looking at profitability: with a collapsing margin, it describes a company **buying its growth**.
:::

Its level cannot be compared across sectors: a retailer posts huge revenue on thin margins, a software publisher the opposite.

How it is counted also varies: a marketplace may record the total value of sales made on its platform, or only its commission, depending on whether it is considered the seller or a mere intermediary. And the raw figure mixes organic growth, acquisitions and currency effects.`,

  netMargin: `**Net margin is the share of revenue that ends up as net income.**

It is expressed as a percentage: net income divided by revenue, multiplied by 100. A net margin of [12%]{.accent} means that out of 100 dollars of sales, 12 stay with the company once all its expenses, interest and taxes are paid.

:::note The key idea
It says **how much of what it bills the company keeps**, which neither number says on its own. Because it is a ratio, it does not depend on size: it compares a small company with a giant in the same sector, or a company with itself ten years earlier.
:::

## History

Ratio analysis developed in the early 20th century, among bankers assessing their borrowers and among the managers of large industrial companies.

Net margin has held a central place in it since the **DuPont formula**, devised in the 1910s by **Donaldson Brown** at the DuPont chemical group. It breaks down the return on invested capital into two levers:

1. the **margin** earned on each sale;
2. **asset turnover**: the revenue produced by each unit of capital.

Later extended to return on equity with a third lever, leverage, this breakdown remains a classic of financial analysis.

## The basics

Net margin is calculated over a single period, from that period's net income and revenue. It is [negative]{.down} when the company is losing money.

:::note A reported figure, not a calculated one
The chart calculates nothing: the figure is **supplied by the application** at each reporting date, often every quarter. Between two reports, the last known value is carried forward onto every candle: the line moves **in steps**. In automatic format, it is shown as a percentage with one decimal place.
:::

:::warn "1-year change": a relative change
The line shows the **relative** change in the margin, not a difference in percentage points. A margin that went from 10% to 12% in a year is shown as **+20%**, not +2 points. A report whose margin one year earlier was zero or negative has no change.
:::

## What to look for

### The level, compared with the sector

It only makes sense by comparison: with the same company's history, and with competitors in the same sector.

A 5% net margin is excellent in mass retail, which lives on huge volumes and thin margins, and disappointing for a software publisher, for which each additional license costs almost nothing to produce.

### Expansion or erosion

The trend often says more than the level.

:::columns
:::up A widening margin
Year after year, it signals pricing power, economies of scale or better cost control.
:::
|||
:::down An eroding margin
It betrays fiercer competition, costs rising faster than prices, or a business becoming commoditized.
:::
:::

These moves often show up in the margin **before** they show up in revenue.

### Margin and revenue together

The two are read together:

- sales and margin rising at the same time: [the best case]{.up}, the company is growing and earning more on each sale;
- sales up with a falling margin: [bought growth]{.down};
- a margin improving while revenue declines: most often cost cuts, a real effect but one with a limit.

### The gap with gross margin

The difference between gross margin and net margin measures everything that weighs between the product and the bottom line: overheads, research, sales and marketing, interest and taxes.

A stable gross margin with a falling net margin places the problem **downstream of the product**: drifting overheads, costlier debt, a less favorable tax position.

## Summary

:::note Key takeaway
Net margin says **what share of each sale becomes profit**. It is compared with the company's history and its sector, never across sectors, and its trend often matters more than its level.
:::

It is read with:

- **revenue**: is growth profitable?
- **gross margin**: where is profitability being lost?
- **net income**, whose strengths and weaknesses it inherits.

## What it doesn't tell you

It inherits all of net income's weaknesses: a one-off item or a tax change distorts it for a quarter.

It also depends on **financing**: two companies with identical businesses, one heavily indebted and the other not, do not have the same net margin, because of interest.

It says nothing about the capital needed to earn it: a high margin achieved with very expensive plants may return less, relative to the sums invested, than a modest margin in an asset-light business. And it says nothing about size: a 30% margin on small revenue is still a small profit.`,

  grossMargin: `**Gross margin is the share of revenue left once only the cost of what was sold has been paid.**

It is expressed as a percentage: revenue minus cost of sales, divided by revenue, multiplied by 100. It is measured **before** overheads, research, sales and marketing, interest and tax.

It is the first tier of profitability: the money the product itself generates, which then has to fund everything else.

:::note The key idea
It is the measure of **pricing power**: a high, stable gross margin signals a company that can charge well above its cost of production without losing customers, thanks to a brand, a technology or a position that is hard to compete with.
:::

## History

Separating production costs from other expenses comes from cost accounting, which developed with industrialization in the 19th and early 20th centuries, when manufacturers wanted to know the cost of each product in order to set their prices. In trade, reasoning on the gap between purchase price and selling price is far older still.

Gross margin does not appear in every income statement. International standards allow two presentations:

:::columns
#### By function
Common among US companies: it isolates the cost of sales and therefore shows gross margin.
|||
#### By nature
Purchases, salaries, depreciation… Traditional in the French chart of accounts, it does not show it directly.
:::

## The basics

Cost of sales groups what had to be spent to produce or buy what was sold. The detail varies from one company to another:

- for a **manufacturer**: raw materials, production labor, energy, and often the depreciation of machinery;
- for a **retailer**: the purchase price of goods;
- for a **software publisher**: hosting and support.

:::note A reported figure, not a calculated one
The chart calculates nothing: the figure is **supplied by the application** at each reporting date, often every quarter. Between two reports, the last known value is carried forward onto every candle: the line moves **in steps**. In automatic format, it is shown as a percentage with one decimal place.
:::

:::warn "1-year change": a relative change
The line shows the **relative** change in the margin, not a difference in percentage points: a margin that went from 40% to 44% is shown as **+10%**, not +4 points. A report whose margin one year earlier was zero or negative has no change.
:::

## What to look for

### The level, a signature of the business model

The level of gross margin says a lot about the business. A software publisher often exceeds **70%**, because one more copy costs almost nothing; a retailer or a maker of everyday products sits much lower.

Comparison therefore only makes sense between companies in the same sector, and with the company's own history.

### Stability, a sign of pricing power

Watch gross margin when costs rise (raw materials, energy, wages).

:::columns
:::up A margin that holds
The company passes its cost increases on to its customers: it sets its prices.
:::
|||
:::down A margin that plunges
With every cost increase, it betrays the opposite: the company is subject to its prices rather than setting them.
:::
:::

### Gradual erosion

A gross margin slipping slowly, quarter after quarter, is often [an early warning]{.warn}: fiercer competition, a price war, flagship products aging, or sales shifting toward less profitable products.

It frequently foreshadows a decline in net margin.

### The gap with net margin

It is **more stable and more comparable** than net margin, because it escapes financing and tax choices.

The gap between the two measures the weight of the cost structure: a high gross margin with a low net margin signals very heavy research, marketing or administrative costs. The question is whether these are investments that growth will pay back, or a lasting burden.

## Summary

:::note Key takeaway
Gross margin measures **what the product itself earns**, before the company's overheads. High and stable, it signals pricing power; eroding, it often announces trouble before the other measures do.
:::

It is compared with the company's history and its sector, and read with **net margin** (what is left in the end), **revenue** and **net income**.

## What it doesn't tell you

:::warn The product, not the company
A comfortable gross margin can coexist with a **net loss**, if the downstream cost structure is too heavy.
:::

Its comparability is limited, even within a sector: depending on the company, equipment depreciation, logistics or shipping costs are counted in cost of sales, or not.

It is not reported as such by a company that presents its accounts by nature (the figure supplied is then reconstructed, or missing), and makes little sense for a bank or an insurer, which have no cost of sales in the usual sense.`,

  peRatio: `**The P/E ratio (price-to-earnings ratio) is a stock's price divided by its earnings per share.**

It answers a simple question: *how many years of current earnings is the market willing to pay?* A P/E of [20]{.accent} means you are paying 20 times what the share earned over a year. The calculation comes to the same thing at company level: its market value divided by its net income.

:::note The key idea
It is the most widely used valuation multiple. Its inverse, the **earnings yield** (5% for a P/E of 20), can be compared with a bond yield: it is what the share would return if earnings stayed flat and went entirely to the shareholder.
:::

## History

The idea of valuing a business as a multiple of its earnings is old, but it was **Benjamin Graham and David Dodd** who placed it at the heart of financial analysis, in *Security Analysis* (1934).

They warned against paying a multiple of a single good year, and recommended reasoning on average earnings over several years to smooth out cycles. In *The Intelligent Investor*, Graham sets the cautious investor a ceiling of around 15 times average earnings over recent years.

Economist **Robert Shiller** took up the idea with his cyclically adjusted P/E (the *CAPE*), calculated on ten years of inflation-adjusted earnings, which has become a classic measure of how expensive a whole market is.

## The basics

The numerator is the share price, the denominator earnings per share. Two variants coexist, and they are not mixed:

:::columns
#### Trailing P/E
Calculated on earnings over the last twelve reported months.
|||
#### Forward P/E
Calculated on the earnings analysts expect over the next twelve months.
:::

:::note A reported figure, not a calculated one
The chart calculates nothing: the figure is **supplied by the application** at each reporting date. Between two reports, the last known value is carried forward onto every candle: the line moves **in steps**. In automatic format, it is shown with two decimal places.
:::

[An important difference from the P/E shown on financial websites]{.warn}, which moves every day with the price: here, the line only changes on the dates supplied, even if the price has moved a lot in the meantime.

In **"1-year change"** mode, the line shows the change in the multiple itself: +25% means the market is paying 25% more for each unit of earnings than a year earlier. A report with no positive P/E a year earlier has no change.

## What to look for

### P/E against its own history

It can only be read by comparison, first of all with the stock's own history.

- **At the top** of its ten-year range: high expectations, which leave little room for disappointment.
- **At the bottom**: a discount, or a deterioration in prospects that the market has already priced in.

### P/E against the sector

A high P/E signals **growth expectations**; a low P/E, either a discount or doubts.

"Normal" levels differ widely from one sector to another: a fast-growing technology company routinely trades at a much higher multiple than a bank or a power utility. Comparison only makes sense between comparable companies.

### The price is rising: earnings or multiple?

The price is the product of the P/E and earnings per share. When the price rises, two stories are possible:

:::columns
:::up Earnings are rising
Earnings per share grow at the same pace and the P/E stays stable: the rise is **driven by results**.
:::
|||
:::warn The P/E is rising
The market is paying more for the same earnings: it is anticipating an acceleration, **or getting carried away**.
:::
:::

Adding earnings per share to the chart lets you tell the two apart.

### P/E and growth

A high P/E is only justified by future earnings growth. To link the two, investors use the **PEG** ratio (the P/E divided by the expected earnings growth rate), popularized by **Peter Lynch**.

A PEG close to 1 indicates a price in line with growth; a PEG well above it, growth that comes at a steep price.

## Summary

:::note Key takeaway
The P/E says **how much the market pays for each unit of earnings**. It is compared with the stock's history and its sector, never in absolute terms, and is always read with **earnings per share**, which says whether a price move comes from results or from the multiple.
:::

**Net income**, **net margin** and **free cash flow** say whether the earnings the calculation rests on are solid.

## What it doesn't tell you

Four classic traps:

1. **earnings can be close to zero**, and the ratio explodes without meaning anything;
2. **negative earnings** give no P/E at all;
3. a low P/E is often low **for a reason**: the so-called *value trap*;
4. for a **cyclical** company, the P/E is lowest at the top of the cycle, when earnings are exceptional, and highest at the bottom.

:::warn The classic mistake
Buying a cyclical stock because its P/E is low: that often means buying **at the top of the cycle**, just before earnings fall back.
:::

It also inherits net income's weaknesses (a single one-off item is enough to distort it) and ignores debt: two companies on the same P/E, one debt-free and the other heavily indebted, are not equally expensive.`,

  eps: `**Earnings per share (EPS) is net income divided by the number of shares outstanding.**

It is the share of earnings attributable to one share: it brings the company's profit down to the shareholder's scale.

:::note The key idea
It is the figure analysts forecast and the market rewards or punishes, and **the bridge between results and the share price**: the price is the product of earnings per share and the P/E.
:::

## History

Analysts have reasoned per share for a long time: Graham and Dodd were already doing so in *Security Analysis* (1934).

Reporting earnings per share became mandatory in the United States in 1969 (APB Opinion No. 15), which required it to appear on the income statement. The US standard FAS 128 (1997) and then the international standard IAS 33 set the current rule: report two figures, **basic EPS** and **diluted EPS**.

## The basics

**The numerator** is the net income attributable to ordinary shareholders (after dividends due on preferred shares, if any).

**The denominator** is the *average number* of shares outstanding over the period, not the number at the closing date: a capital increase during the year only counts for the time the new shares existed.

:::columns
#### Basic EPS
The calculation above, on existing shares only.
|||
#### Diluted EPS
Adds to the denominator the shares that could be created: employee stock options, free shares, convertible bonds. It is therefore lower than or equal to basic EPS, and is usually the one the market follows.
:::

Which of the two is plotted depends on the data source.

:::note A reported figure, not a calculated one
The chart calculates nothing: the figure is **supplied by the application** at each reporting date, often every quarter. Between two reports, the last known value is carried forward onto every candle: the line moves **in steps**. In automatic format, it is shown in dollars, with two decimal places.
:::

**"1-year change"** mode plots its growth rate relative to the report from at least one year earlier, which removes seasonality. A report whose reference was a loss or zero earnings has no change.

## What to look for

### Steady growth

Its **growth** over time is what matters. Earnings per share that rise steadily, year after year, are what most long-term investors look for: over time, the price generally ends up following.

Companies that manage this in every environment are rare, and the market pays a high price for them.

### The report versus consensus

Before each report, analysts publish their forecasts; their average forms the *consensus*. A result [above]{.up} or [below]{.down} consensus often moves the price far more than the figure itself would justify.

The chart does not show the consensus, but it shows the reaction: look at the candles around **the step in the line** on the reporting day.

### Earnings per share and net income

Compare its growth with that of net income:

:::columns
:::up It grows faster
The share count is falling: the company is **buying back its shares**.
:::
|||
:::down It grows more slowly
The share count is rising (capital increase, stock-based pay, an acquisition paid in shares): each shareholder's slice is **being diluted**.
:::
:::

### Earnings per share and the price

Since the price is the product of earnings per share and the P/E, overlaying the two lines shows where a price move comes from.

A price that tracks earnings per share is driven by results; a price that drifts away from it for a long time reflects a change in the P/E, and therefore in market sentiment.

## Summary

:::note Key takeaway
Earnings per share bring results down **to the scale of one share**. Steady growth is what the market rewards, and the gap with consensus is what it punishes on reporting day.
:::

It is read with:

- the **P/E**: the price paid for those earnings;
- **net income**: does growth come from the business or from buybacks?
- **free cash flow**: are the earnings collected in cash?

## What it doesn't tell you

:::warn A rise without a gain
It can grow **without the company earning more**: a share buyback shrinks the denominator, and earnings per share rise mechanically.
:::

It also inherits all of net income's weaknesses, one-off items included. Many companies highlight an "adjusted" EPS, excluding items they consider non-recurring, which can differ significantly from the reported figure.

Its absolute level cannot be compared from one company to another: it depends on the number of shares, a choice unrelated to profitability. A stock split (one share replaced by several) divides it accordingly; sources usually restate the history, but a sudden step on that date deserves checking.`,

  debtToEquity: `**The debt-to-equity ratio compares what a company owes its creditors with what belongs to its shareholders.**

It says how much the company has borrowed for each dollar of equity: at [1]{.accent}, it has as much debt as equity; at [0.5]{.accent}, fifty cents of debt per dollar of equity.

:::note The key idea
It is a measure of **leverage** and **fragility**. Debt amplifies: in good years, it [boosts the return]{.up} on equity; in bad years, it [magnifies losses]{.down}, and interest remains due whatever happens.
:::

The higher the ratio, the more the company depends on its creditors, and the more a rise in interest rates or a downturn weighs on it.

## History

Leverage ratios are among the oldest tools of credit analysis: bankers examined their borrowers' balance sheets long before financial analysis became a discipline, and ratio analysis took shape in the early 20th century around that need.

Theory came later. In 1958, **Franco Modigliani and Merton Miller** showed that, in an ideal world with no taxes and no bankruptcy costs, a company's value does not depend on how its financing is split between debt and equity.

The work that followed reintroduced what that framework left out: interest is tax-deductible, which favors debt, while the risk of bankruptcy limits its use. The right level of debt is **a trade-off between the two**.

## The basics

- **The numerator** is debt: most often financial debt, short and long term (bank loans, bonds), sometimes including lease liabilities; some sources take all the liabilities on the balance sheet.
- **The denominator** is book equity.

Since IFRS 16 (2019), most leases appear on the balance sheet as debt, which has raised the ratio for companies that lease heavily (retailers, airlines…).

:::note A reported figure, not a calculated one
It is a **balance-sheet** measure: a snapshot at the closing date, not a flow over the period. The chart calculates nothing: the figure is **supplied by the application** at each reporting date. Between two reports, the last known value is carried forward onto every candle: the line moves **in steps**. In automatic format, it is shown with two decimal places.
:::

[Check the scale before comparing]{.warn}: some sources express it as a percentage (150 for debt equal to 1.5 times equity).

In **"1-year change"** mode, the line shows the relative change in the ratio compared with the report from at least one year earlier. A report whose reference was zero or negative (negative equity) has no change.

## What to look for

### The level, compared with the sector

Like every balance-sheet measure, it is compared **with the sector**. An infrastructure company, a power grid or a real estate company normally lives with a level of debt that would be alarming at a software publisher, because their revenue is regular and their assets durable.

For banks and insurers, for which debt is the raw material, the ratio makes little sense: they are judged on their regulatory ratios.

### The trend

A rising ratio is read according to its cause:

- a debt-financed **acquisition**;
- debt-financed **share buybacks**;
- **losses** eating into equity.

The first two are choices, [the third a deterioration]{.down}. A steadily falling ratio describes a company paying down debt, which makes it more resilient but may also signal that it lacks projects to invest in.

### Debt versus the ability to repay

The ratio says how much the company owes, not whether it can repay. Compare it with **free cash flow**:

:::columns
:::up Covered debt
High debt covered by abundant, regular cash generation is easily carried.
:::
|||
:::down Fragile debt
The same debt with negative cash flow is fragile, especially when rates rise.
:::
:::

Bankers also complement this ratio with net debt relative to operating income before depreciation.

### Tiny or negative equity

When equity approaches zero, the ratio soars; when it turns negative, the ratio changes sign and **loses its meaning**.

This happens after heavy losses, but also at very profitable companies that have bought back their own shares on a massive scale: an extreme ratio is therefore not always a sign of distress, and is then judged alongside cash flow and earnings.

## Summary

:::note Key takeaway
The debt-to-equity ratio measures **financial leverage**: the size of the debt relative to what belongs to shareholders. It is compared with the sector and with the company's history, and read together with its cause.
:::

It is compared with:

- **free cash flow**: the ability to repay;
- **net income**: is debt boosting profitability or deepening losses?
- **net margin**, which bears the weight of interest.

## What it doesn't tell you

:::warn Size, never quality
Debt is not bad in itself: borrowed cheaply to fund a profitable investment, it creates value. The ratio shows neither the debt's maturity, nor its rate, nor its currency, nor off-balance-sheet commitments.
:::

It ignores cash: a company with a lot of debt but even more cash is less indebted than it looks, hence the use of *net debt*.

Equity is a book value, often far from market value, which ignores a large share of intangible assets and falls with every write-down. Finally, the definition of debt varies from one source to another.`,
};
