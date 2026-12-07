import type { DrawingToolType } from "./interfaces/DrawingToolType.interface";

/** English counterpart of `DRAWING_TOOL_DESCRIPTIONS` (drawingDescriptions.ts): the full explanation of each drawing
 *  tool, same keys and same `InfoText` dialect. The first paragraph doubles as the hover summary
 *  (`drawingToolSummary`). Read through `drawingToolDescription`; Spanish falls back to English. */
export const DRAWING_TOOL_DESCRIPTIONS_EN: Partial<Record<DrawingToolType, string>> = {
  trendline: `**Two clicks: the first sets the start, the second the end.** The segment stops exactly on those two points.

It is the basic tool of chart analysis — the one that draws a support by joining successive troughs, a resistance by joining peaks, or the axis of a trend.

## The three-point rule

It takes **two points of contact to draw** the line, and **a third to validate it**.

The reason is arithmetic: two points always make a straight line, any two at all. *It is the third that proves the market respects it.*

## What to watch next

- **The break** — a clean close on the other side.
- **The retest** — the price coming back to touch the line from below after crossing it.

## Settings

Both ends remain movable. The edit window then lets you extend the line on one side or both, or add an arrowhead to it, without redrawing it.

The magnet, when active, snaps each point to the nearest open, high, low or close.`,

  extended: `**A trend line that doesn't stop at its two points**, but runs on to the left and right edges of the price area.

The two clicked points still define the slope and remain the only movable handles. **Only the display changes.**

## What it is for

Projecting into the future a line built on the past.

A support line drawn across three old troughs then tells you **what price it will pass through two weeks from now** — a level to watch in advance, rather than an observation after the fact.

Extending it to the left answers the other question: *did the line already mean something before the area used to draw it?*

## What it doesn't tell you

The error grows with distance. **A one-pixel inaccuracy in the slope becomes a gap of several percent** a few months further right — and the extension doesn't flag it: it draws a line just as crisp near the anchor points as a hundred candles away.

The further the projection, the more it is worth as a zone, not as a level.

## Settings

The direction of the extension — left, right or both — is changed in the edit window. Any ordinary trend line can be converted to it there.`,

  channel: `**Three clicks.** The first two draw the main line, exactly like a trend line. The third sets the offset of the second line.

This offset is measured as the **vertical price distance** between the clicked point and the main line at that same date, then applied as is along the whole length. The second line is therefore strictly parallel — it is a price distance, not a perpendicular distance, the simplification most platforms use.

## What it is for

Framing a trend that advances while oscillating: the lower line gathers the troughs, the upper line the peaks.

The space between the two becomes a **working zone** — buy near the bottom, lighten near the top, as long as the channel holds.

## What to watch

- **An exit through the top** — an acceleration.
- **An exit through the bottom** — the invalidation of the structure.

A properly drawn channel ideally needs **two points of contact on each edge**.

## What it doesn't tell you

The third click is free, and that is its weakness: **almost any rally can be made to fit in a channel** by choosing the offset well.

The honest test is to draw it over past swings and check that the price really touched both edges — not to widen it until it contains everything.`,

  flatTopBottom: `**A channel with one flat edge.** The first two clicks draw the sloping edge (a series of peaks or troughs); the third only gives a price: that of the horizontal edge, a support or resistance that doesn't move.

This is the shape of **ascending and descending triangles**: higher and higher troughs under a flat ceiling (flat top), or lower and lower peaks above a flat floor (flat bottom). The break of the flat edge is the signal to watch for.

Like the other channels, it can show its median and a margin of error on its edges.`,

  regressionTrend: `**The line that best fits prices between two dates, with its standard-deviation channel.** Pick the start and the end (only the dates matter); the tool computes the linear regression of the closes (or another price) over the candles in between.

The upper and lower channels are set at **± 2 standard deviations** by default: most prices stay inside, and a move beyond signals an excess. **Pearson's R** says how clean the trend is: close to 1 (or -1), prices follow the line; close to 0, there is no trend.

The line is recomputed from the displayed candles: it changes slightly from one timeframe to another, and extends to the right if you ask it to.`,

  disjointChannel: `**Three clicks, like the parallel channel — but the second line isn't a shifted copy.** The offset builds a line whose slope is *inverted* relative to the first.

In practice: its far end is placed at the requested offset, its near end is mirrored on the other side. The two lines **converge or diverge** instead of staying parallel.

So the drawing does have four points, but **the fourth is computed, not clicked**. The two resulting points then become ordinary handles, freely movable — enough to correct the angle by hand until both edges hug the actual structure.

## What it is for

It is the tool for **wedge and broadening** patterns — triangle, rising or falling wedge, megaphone — that the parallel channel cannot represent.

## What it doesn't tell you

Two independent slopes means **one more degree of freedom** than the parallel channel.

In other words: it fits better, but it proves less. *The more adjustments a shape needs to fit the past, the less it says about the future.*`,

  horizontal: `**One click sets a price level across the whole chart**, past and future.

The simplest drawing, and often the most useful: former peaks, former troughs, round psychological thresholds, entry price, stop level.

## Why it is more reliable than a sloping line

A horizontal level **depends on no choice of slope**, so on much less interpretation.

It is therefore more widely agreed upon among market participants — *and so more likely to actually be respected*.

## How to read it

Watch how many times the price has reacted to it, and the fact that **a former support often acts as resistance once broken**, and vice versa.

## Good to know

The level is placed **in the pane where the click happened**. So it can just as well mark a threshold in the volume pane or in an oscillator's pane such as the RSI, not only on prices.`,

  ray: `**A horizontal level that starts at the clicked date** and runs only to the right, up to the chart's edge.

## What it is for

Exactly what you need when the level **only makes sense from a specific event onward**: the peak where a resistance starts, the breakout point of a pattern, the entry price of a position, the announcement after which a floor formed.

Running the line over the whole earlier period would wrongly suggest that *the level already existed*, and clutters the reading.

## Settings

Unlike the horizontal line, it moves **in both dimensions**: its price as well as its start date.

It too can be placed in the volume pane or an oscillator's pane, depending on where you click.`,

  vertical: `**One click sets a vertical line across the full height of the chart, at a precise date.**

It says **nothing about prices**. It is a purely time-based marker: an earnings release, a central bank announcement, a corporate decision, the start of a session — or simply the date of a decision you want to find again later.

## What it is for

**Making connections**. By visually lining up the event with what happened to prices, volumes and the indicators below, it lets you check *whether a reaction actually took place*, and how long it took to fade.

## Settings

The line only moves horizontally — its date changes, never its vertical extent.

A text label can be added to it from the edit window, to name the event.`,

  pitchfork: `**Three clicks — A, B and C — placed on three successive pivots**: a major trough, the following peak, then the next trough.

The construction is mechanical:

- **the median**, dotted, starts at A and passes through the middle of the B-C segment;
- **the two tines** are parallel to this median and pass through B and C respectively.

The A-B and B-C segments stay visible to show the construction.

## The underlying idea

After a correction, the price tends to **come back toward the median**, and the whole move fits within the corridor drawn by the two tines.

## How to read it

- As long as the price moves **within** the pitchfork, the structure is valid.
- The **median** acts as a magnet and a line of equilibrium.
- The **tines** act as reversal zones.
- A **lasting exit** — especially beyond the lower tine in an uptrend — signals the end of the structure.

## The weak point

Everything depends on the choice of the three pivots: *three poorly chosen points produce a pitchfork that describes nothing.*

Each line can be hidden individually in the edit window.`,

  schiffPitchfork: `**An Andrews' pitchfork whose median no longer starts at A**, but halfway between A and B — at A's date. The shift is therefore **vertical only**.

The two tines stay anchored on B and C, parallel to this new median.

## Why this change

It is purely practical. When the A-B segment is very steep — in other words when **the first move was sharp** — the classic pitchfork produces a corridor that is too steep and quickly loses touch with the price.

By raising the origin of the median, the *Schiff* variant **flattens the pitchfork** and keeps it close to the actual structure.

## How to read it

Like a classic pitchfork: return toward the median, corridor bounded by the tines, lasting exit as invalidation.

In practice, people often draw both and **keep the one that best fits the price's past reactions**.`,

  modifiedSchiffPitchfork: `**Schiff's logic taken one step further: the median starts at the exact middle of the A-B segment** — shifted by half **in both price and date**, where the classic Schiff only shifts in price.

It still aims at the middle of the B-C segment, and the two tines stay anchored on B and C.

## What the date shift changes

It **slightly rotates the whole pitchfork** and flattens it even more than the Schiff.

It is the variant suited to cases where the initial A-B move was **both violent and fast**.

## How to choose between the three pitchforks

The choice is **empirical**, and it is worth saying so: keep the one whose corridor best contains the swings *already observed*, since that is what gives its projection to the right the most credibility.`,

  insidePitchfork: `**The only variant whose geometry really changes**, not just the origin of the median.

Still three clicks A, B and C, but **the tines no longer pass through B and C**: one passes through the middle of the A-B segment, the other through B. The median sits exactly between the two, anchored at the middle of the B-C segment.

The result is a **narrower pitchfork, located inside** the corridor the classic pitchfork would have drawn on the same points — hence its name.

## When to use it

When the price moves in a **tight channel within a larger move**, and the standard pitchfork produces a corridor too wide to be usable.

The *Inside Pitchfork* then follows the fine structure rather than the overall envelope.

## How to read it

Like the others: median as the line of equilibrium, tines as bounds, clean exit as invalidation. Each line can be hidden separately.

## What it doesn't tell you

A narrower corridor is a corridor **the price leaves more often**.

An exit from the *Inside Pitchfork* is therefore a much weaker signal than an exit from the classic pitchfork drawn on the same pivots: it says the fine structure has given way, not the overall structure.`,

  rectangle: `**Two clicks set two opposite corners**, with an outline and a light fill of the same color.

It computes nothing. It is a delimiting tool that meets a single need: *saying "this is the area that matters."*

## What it is for

- **Marking a consolidation range**, whose edges become levels to watch.
- **Showing a price zone** rather than a single level — often more honest than a pixel-precise line, since a support is in practice a zone.
- **Highlighting a period**, for example the few sessions around an earnings release.

## A less obvious use

A rectangle drawn over a past consolidation serves as a **template**: duplicate it to compare the range and duration of an ongoing consolidation with those of an earlier episode.

## Settings

Both corners remain individually movable; the whole moves as one block.`,

  zones: `**Two clicks set two corners, but the result isn't a box: it's a split into three horizontal bands.**

- **Above** the higher of the two limits — a positive band.
- **Below** the lower one — a negative band.
- **Between the two** — a neutral band.

Each has its own fill: up color, down color, neutral tint, all adjustable separately.

## Why the sides are hidden

The two horizontal lines are always visible; **the left and right sides are not, by default**.

This is deliberate: the positive and negative bands read as **open regions**, not as a closed box. You can show them again in the edit window.

## What it is for

Setting a **decision framework** rather than a marker: above this price the scenario is confirmed, below that one it is invalidated, *in between there is nothing to do*.

It is also the right drawing for a neutral zone around an entry price, or a tolerated corridor around a target.`,

  elbowArrow: `**A multi-segment broken arrow, built click by click.** Each click adds a vertex, and the tool **stays active indefinitely** — unlike every other drawing, which closes after a fixed number of points.

The **Esc** key confirms and draws the arrow with the points placed so far.

The vertices are joined by straight segments, and **a single arrowhead is added at the very last point**: the reading direction is that of the drawing, from the first click to the last.

Nothing forces the segments to form right angles. The shape depends only on where you click — a right-angle elbow or a free arrow in several sections, your choice.

## What it is for

**Annotation**: pointing at a specific element from a clear area, going around candles or other drawings instead of over them, linking two distant events without hiding what lies between them.

## Settings

Each vertex remains individually movable after confirmation.`,

  circle: `**Two clicks: the first sets the center, the second a point on the circle**, which sets its radius.

The circle stays round on screen whatever the price scale: its radius is measured in pixels, from the center to the placed point.

## Settings

Two handles: the center moves the circle, the point on the edge changes its size. The outline, its thickness and the color of the light fill are set in the drawing's toolbar or its edit window.`,

  rotatedRectangle: `**Three clicks: the middle of the left side, the middle of the right side, then the width.** The first two points form the rectangle's axis, which can be tilted any way; the third sets the distance between the axis and the long sides.

Handy for framing a channel or a zone that rises or falls, where an ordinary rectangle stays horizontal.

## Settings

Four handles: the two at the middle of the short sides change the length and rotation (the width doesn't move); the two at the middle of the long sides change the width, on both sides at once.`,

  ellipse: `**Three clicks: the two ends of the major axis, then the thickness.** The first and second points give the ellipse's width and tilt, the third its height (the distance between the axis and the edge).

## Settings

Four handles on the outline: points 1 and 2, at the ends of the major axis, change the width and rotation; points 3 and 4, on the sides, change the thickness.`,

  triangle: `**Three clicks set the three vertices.** The triangle closes and fills lightly with its color.

Useful for highlighting a triangular pattern (symmetrical, ascending, descending triangle) or a zone of price compression.

Each vertex remains movable.`,

  arc: `**Three clicks: the start, the end, then a point the arc must pass through.** The arc follows the circle that passes exactly through those three points.

It is used to draw a smooth rounded shape: a saucer-shaped trough, the top of a dome. If the three points are aligned, the arc becomes a simple segment.

All three points remain movable.`,

  curve: `**Three clicks: the start, the end, then the control point.** The curve starts at the first point and ends on the second; the third pulls it toward itself without the curve necessarily passing through it (Bézier curve).

For annotating an expected path or a rounded move. All three points remain movable.`,

  doubleCurve: `**Four clicks: the start, the end, then two control points.** Each control pulls one half of the curve: placed on either side, they give an S-shaped curve.

For annotating a round trip, a two-stage scenario. All four points remain movable.`,

  highlighter: `**Freehand drawing, like the brush, but wide and translucent**: hold the button down and sweep over the area to highlight, as with a highlighter pen.

The candles stay visible through the stroke. Its thickness (8 to 24 px) and color are set in the drawing's toolbar.

The drawing moves or is deleted as a single block.`,

  brush: `**Freehand drawing: hold the button down and draw**, the stroke following the cursor by sampling its path.

It is the only tool that isn't placed with successive clicks, but **with one continuous gesture** — from the point where the button is pressed to where it is released.

## What it is for

Free annotation: circling an area, underlining a stretch of the curve, crossing out an abandoned scenario, sketching a shape no geometric drawing could render.

Typically when preparing a screenshot to comment on, or annotating a chart for yourself.

## The trade-off

The stroke can contain dozens of points, so **it cannot be edited point by point**. It moves as a single block, and is deleted and redrawn if it isn't right.

Its color and thickness remain adjustable like those of any other drawing.`,

  arrowUp: `**One click sets a small triangle pointing up**, just below the chosen spot.

A purely visual marker, with no text or calculation. It marks a **bullish point of interest**: a buy signal, an identified trough, a reversal candle, the spot where a position was taken.

## Why it is useful

It stays readable **even on a busy chart**, where an extra line would add noise.

It is often used **in series**, to spot several occurrences of the same setup and check at a glance whether it was actually followed through.

## Settings

It moves freely and its color changes like that of any drawing. A text label can be added from the edit window, if the symbol alone isn't enough.`,

  arrowDown: `**One click sets a small triangle pointing down**, just above the chosen spot — the exact mirror of the up arrow.

It marks a **bearish point of interest**: sell signal, identified peak, reversal candle, position exit, or simply a spot not to forget when reviewing.

## With the Arrow up

Used together, the two let you **visually reconstruct a series of entries and exits** over the history, and judge its consistency — without going through a full position tool.

## Settings

Like its counterpart: movable, color adjustable, text label possible from the edit window.`,

  arrowLine: `**Two clicks draw a straight segment ending in an arrowhead.** Direction matters: the first click is the origin, the second the target.

## What it is for

It is **not an analysis tool but an explanation tool**.

It is used to show a move (*"from here to there"*), to point at a candle or a level from a clear area, or to link an annotation to what it comments on.

It is particularly useful when a chart is meant to be **shared or commented on**: a line with no direction would leave the reader guessing what is being pointed at.

## Settings

The position of the arrowhead follows the direction of the drawing. The edit window lets you add or remove an arrowhead **at each end**, and attach a text to the segment.`,

  fibonacci: `**Two clicks define the move to analyze: the first point (start of the move) is 100%, the second (its end) 0%.**

Retracements are therefore read from the end of the move: from the trough to the peak for a rally, the 38.2% level is 38.2% below the peak.

The price range is then divided according to the standard ratios — **0, 23.6%, 38.2%, 50%, 61.8%, 78.6% and 100%** — each level being drawn as a horizontal segment labeled with its ratio and the corresponding price.

## How to apply it

Classically to a **clean trend leg**: from the trough to the peak for a rally. The levels then show how far the price could retrace before moving on again.

- **38.2%** — a shallow correction, in a strong trend.
- **50% and 61.8%** — an ordinary correction. The two most watched zones.
- **Beyond 61.8%, and even more so 78.6%** — the idea of a mere correction becomes hard to sustain.

## What to keep in mind

These levels **have no mechanical property**. They work first and foremost because many market participants watch them.

And their relevance depends **entirely on the choice of the two starting points**. These remain movable: all levels are recomputed immediately.`,

  fibonacciExtension: `**Three clicks — A, B then C — to project a target beyond a move already made.**

A and B mark out the reference leg; C marks the end of the correction that followed it. The levels are projected **from C**, each worth a fraction of the range of the A-B leg: 0, 38.2%, 61.8%, 100%, 138.2%, 161.8%, 200% and 261.8%.

## What the levels mean

- **100%** — a second leg of the same size as the first, starting from C.
- **161.8%** — a leg one and a half times longer.

These are the two targets most commonly used for **partial profit-taking**.

## How it relates to the retracement

The two tools complement each other: the *retracement* shows where the correction could stop, the *extension* where the next move could go.

## What it doesn't tell you

As with the retracement, everything depends on the choice of the three points, and **these levels are zones to watch, not guaranteed targets**. All three points remain movable.`,

  elliottImpulse: `**Six clicks set points 0 to 5**, forming the five segments of an impulse wave in Elliott wave theory: three waves in the direction of the trend (1, 3 and 5), separated by two corrections (2 and 4).

Each vertex is numbered on the chart. It is a **counting tool, not a calculation tool**: it doesn't check the validity of the structure, it lays it out.

## The three rules, up to you

- **Wave 2** must never fully retrace wave 1.
- **Wave 3** must never be the shortest of the three impulse waves.
- **Wave 4** must not overlap the price territory of wave 1.

A count that breaks one of these rules **must be redone**.

## What it is for

Placing the current move within an overall structure: knowing you are in **wave 4** leads you to expect a final push, while a **completed wave 5** signals that a larger correction is approaching.

## The subjectivity

It is real and openly acknowledged — *two analysts rarely count the same way*. Each point remains movable to adjust a reading.

## The target

Tick **"Theoretical target projection"** in its settings: two wave-5 targets start from point 4, **equality with wave 1** and **0.618 × the 0 → 3 distance**.`,

  elliottCorrection: `**Four clicks set points 0, A, B and C**, forming the three segments of a corrective wave — the counter-move that follows an impulse. Each vertex carries its letter.

## The possible shapes

The typical structure is the **zigzag**: a first leg A against the trend, a partial rebound B, then a leg C that extends A's move, often to a comparable amplitude.

Other shapes exist — the **flat**, where B comes back almost to the starting point, and the **triangle**, where the swings tighten. The drawing represents them just as well, since it simply joins the points you set.

## What it's for

To **identify the end of the correction** so you can reposition in the direction of the main trend: the completion of point C is the moment you are trying to locate.

It combines naturally with the Elliott impulse wave — five waves followed by a three-wave correction form the theory's **basic cycle**.

## Subjectivity

The same as for the impulse. The four points can still be moved.

Check **"Theoretical target projection"** in its settings: two targets for C start from B, **C = A** and **C = 1.618 × A**.`,

  headShoulders: `**Seven clicks set the full pattern**, in drawing order: the low before the left shoulder, the left shoulder, the first trough, the head, the second trough, the right shoulder, then the confirmation point.

The seven vertices are numbered, and the three main ones also get their own label.

## The neckline, which you don't click

It is **derived automatically** from the two troughs on either side of the head, and drawn dotted.

It extends to the right as long as the last point hasn't crossed it from above; **as soon as the break is confirmed, it stops projecting** — the pattern is resolved. A horizontal line also marks the level of the head, and the area between the pattern and the neckline is filled.

## How to read it

It is a **reversal of an uptrend**: the head marks the last excess, the right shoulder the failure to exceed it.

And it is **the break of the neckline that validates the pattern** — not the right shoulder alone. The mistake is common and costly.

## The target

It is measured by projecting **below** the neckline the height that separates it from the head. The seven points can still be moved.

Check **"Theoretical target projection"** in its settings: the chart draws the measurement arrow and the target line, with its price displayed.`,

  cupHandle: `**Five clicks set the pattern**, each labeled on the chart: A cup start, B cup bottom, C cup end / handle start, D handle bottom, E handle end.

## What the shape must respect

The pattern describes a long **rounded consolidation — not a V**: the slowness of the formation is part of its definition. Then a short, shallow pullback, just below the recovered high.

The proportions matter:

- **C must come back roughly to the level of A**;
- **the handle must stay clearly shallower than the cup**. A pullback as deep as the cup is no longer a handle, it's a new leg down.

## How to read it

The reading is bullish: the cup reflects the **gradual absorption of sellers**, the handle a last bout of profit-taking, and it is **the break above the level of C** that triggers the pattern.

## The target

Project the **depth of the cup** above the breakout point. The five points can still be moved, so you can fit the shape to the actual structure.

Check **"Theoretical target projection"** in its settings: the chart draws the measurement arrow and the target line, with its price displayed.`,

  doubleBottom: `**Five clicks set the pattern**: the start, **trough 1**, the **peak** in between, **trough 2**, then the exit.

The **neckline** runs through the peak and extends to the right; the area between the troughs and the neckline is filled.

## How to read it

Two failures to break the same support: sellers are running out of steam. **The pattern is only validated when the neckline breaks**; before that, it's just a range.

Drawn upside down (two peaks at the same level, a trough between them), it reads as a **double top**, a bearish reversal.

## The target

Project the **height between the lowest trough and the neckline** beyond the neckline.

Check **"Theoretical target projection"** in its settings: the chart draws the measurement arrow and the target line, with its price displayed.`,

  tripleBottom: `**Seven clicks set the pattern**: the start, **trough 1**, **peak 1**, **trough 2**, **peak 2**, **trough 3**, then the exit.

The **neckline** runs through the higher of the two peaks and extends to the right.

## How to read it

Three tests of the same support: a floor even sturdier than a double bottom. **The break of the neckline validates the pattern.**

Drawn upside down, it reads as a **triple top**.

## The target

Project the **height between the lowest trough and the neckline** beyond the neckline.

Check **"Theoretical target projection"** in its settings: the chart draws the measurement arrow and the target line, with its price displayed.`,

  forecast: `**Two clicks — a start, an end — draw not a straight line but a curved arc**, ending in an arrowhead.

Both ends are annotated with their price and date, and the end also shows **the price change and the time elapsed** since the start.

## Why a curve

It's deliberate. The curved shape immediately sets this tool apart from a trend line, and **keeps a projected scenario from being mistaken for a support or resistance**.

## What it's for

It's a **storytelling tool, not a calculation tool**. It's for sketching a hypothetical path — *"if the price holds this level, I see it reaching that one by the end of the month"*.

And above all for **keeping** it, so you can later compare it with what actually happened. That's the most useful thing you can do with it: build up your own past projections and honestly check which ones came true.

## Settings

Both points can still be moved, with the labels recalculating immediately.`,

  rangeForecast: `**Two clicks: the first sets the start, the second gives the direction and the horizon.**

From that second click, the tool computes **two targets symmetrically framing the target price**, five percent above and below. Hence three branches starting from the same point — toward the **Max**, toward the **Min**, and toward their average, dotted.

The triangular area between Max and Min is filled, and each end is annotated with its price and its percentage change.

## What it's for

It's the tool for **honest projection**.

Instead of a single target, which suggests an illusory precision, it expresses a scenario as a **range** — which matches the nature of a market expectation far better.

It is particularly suited to framing a hypothesis **ahead of an earnings release** or a known deadline.

## Settings

The Max and the Min can then be **moved freely and independently**: the range has no obligation to stay symmetrical. The average branch repositions itself between the two.`,

  longPosition: `**One click sets a complete long position.** The clicked point becomes the entry price; the target and the stop are computed immediately on either side.

By default: **a ten percent targeted gain against five percent risk**, a two-to-one ratio.

## What is displayed

Two horizontal bands start from the entry — the target band **always in the up color**, the stop band **always in the down color**, whatever their actual position on screen.

That's intentional: *it's the role of each level that matters, not its value.*

Each band shows its price and its percentage distance from the entry, and the entry itself shows the **effective reward/risk ratio**.

## The whole point of the tool

By moving the target and the stop to line them up with **real technical levels** — a resistance above, a support below which the scenario would be invalidated — you see the reward/risk ratio **recalculate live**.

That's what lets you rule out a trade *before you even take it*, when the ratio turns unfavorable.

## What it doesn't tell you

The displayed ratio assumes **the stop will be filled at its price**. An opening gap or a violent drop goes straight through it, and the actual loss then exceeds the one displayed.

It's a measure of the scenario, not a guarantee of its worst case.

## Settings

Both levels move in price as well as in date, the date setting the intended horizon.`,

  shortPosition: `**One click sets a complete short position**, the mirror of the long position: the target below the entry, the stop above — since a short sale gains when the price falls.

The default proportions are the same: **a ten percent targeted gain against five percent risk**.

## What is displayed

The target band keeps the **gain color** and the stop band the **loss color**, whatever their position on screen — so the reading stays immediate.

Each band shows its price and its percentage distance; the entry shows the current reward/risk ratio, recalculated at every move.

## The approach

The same as for a long position: set the **stop just above a resistance** that would invalidate the scenario, the **target on a credible support**, and judge the resulting ratio before deciding.

Both levels can still be moved in price as well as in date.

## What it doesn't tell you

The same caveat as for a long position — a stop can be jumped by a gap — **with one more asymmetry**: the gain on a short sale is capped by zero, while the loss is capped by nothing.`,

  futureCandles: `**Move the pointer to the right of the last candle: one candle per column of distance is drawn there, the last one closing at the price under the pointer. A click adds them.**

It is not a drawing but a scenario: the added candles follow on from the real ones, and **every indicator and pane is recalculated with them**, right from the preview. A moving average turning over, an RSI leaving its zone, a MACD crossover: you see what the price would have to do to cause them.

## The gesture

- **One column to the right** of the last candle: a single candle. Above the last price it is green; below, red.
- **Further right**: more candles, always heading for the price under the pointer. A ten percent fall over five candles gives a steady descent of about two percent per candle.
- **A click** adds the preview; you can then start a new segment from the last added candle.
- **Esc**, or clicking the tool again, to leave. With a finger: drag to aim, lift to add.

## Editing added candles

With the tool closed, **a click on future candles** selects the segment added in one gesture: its background is tinted and a bar appears above it. **Edit** (or double-click) changes its number of candles and its target price; **New draw** keeps the target and draws another path; **Delete** (Del key) removes it. The following segments start again from the new target, keeping their shape.

## Settings

The settings button in the tool's bar (or a right-click on the chart) opens:

- **Randomness** — from 0 % (a steady slope) to 100 %. The candles rise and fall around the slope — at 100 %, by at most one and a half times the average range of the last real candles, to stay in line with the market — but the path **always lands exactly on the target price**. *"New draw"* changes the randomness.
- **Minimum and maximum change per candle** — no candle goes beyond these bounds. If the target is too far for the number of candles, the preview says so and stops as far as it can.
- **Wick size**, proportional to each candle's body, and **volume variation** around the last real candles.

## Timeframes

The candles are kept in the timeframe they were drawn in. **On a larger timeframe they are grouped** (five 5-minute candles into one 15-minute candle, for instance), and the part falling inside the current candle is merged into it; **on a smaller timeframe each one is split** into consistent candles. They follow the market sessions: no candle at night or on weekends for a stock.

## What it does not say

An indicator recalculated on made-up candles forecasts nothing: it only answers *"what would happen if the price did this?"*. Future candles stay visibly apart — transparent bodies with dashed outlines, after the *Projection* line — and never trigger an alert. Ctrl + Z removes the last addition; *"Clear future candles"* removes them all.`,

  text: `**One click opens a text field right on the chart**: type, and the text is placed. No intermediate window.

It's the barest annotation there is — **no frame, no arrow, no connector**, just characters placed on the chart.

## What it's for

For anything that should be **written rather than drawn**: naming an identified pattern, noting the reasoning behind a decision, writing down a numeric target, dating a context.

On a chart meant to be reread weeks later, or shared, it's often the most useful drawing of all — *because it's the only one that explains the why*.

## Settings

Size, weight, italics, color and an optional background are set in the edit window. The text can then be moved freely.`,

  comment: `**One click opens a text field, and the result shows in a rounded bubble whose tip points precisely at the clicked spot.**

That's the whole difference from the plain Text tool, which sits bare on the chart.

## What the bubble adds

- **The background** keeps the comment readable over candles or indicators, where bare text blends into whatever is behind it.
- **The tip** removes any ambiguity about *what is being commented on* — which matters as soon as several annotations share the chart.

The background uses the accent color by default and can be changed, with the text color adjusting to stay readable.

## When to prefer it

When the chart is meant to be **shared or reread by someone else**: it looks like a sticky note and reads as one, with no risk of being taken for part of the analysis.`,

  note: `**Two clicks: the first places the anchor** — a small hollow marker on the element to comment — **the second sets where the text field opens**, and so where the text will go. A straight line joins the two.

## What it's for

To **move the text away from the busy part of the chart while keeping an explicit visual link** to what it refers to.

You anchor on the relevant candle or level, then put the note in a clear margin.

It's the right drawing for **somewhat long** annotations, which would cover the prices if placed on top of them.

## Settings

The anchor and the text move **independently**, with the connecting line following automatically — so you can rearrange several notes without losing what they're attached to.`,

  priceNote: `**A note whose label always shows the anchor's price**, before the typed text.

It works like the Note: a first click for the anchor, a second for where the text goes, a line joining the two.

## The detail that changes everything

That price **isn't frozen when you draw it**. It is reread at every redraw from the anchor's actual position: *moving the anchor updates the value on its own.*

That's what sets the tool apart from an ordinary note in which you typed a price by hand — **which would be wrong after the first adjustment**.

## What it's for

For anything that must stay **numeric and exact**: marking a resistance level by naming it, noting an intended entry price, documenting a breakout point with its value.

Anchor and text can still be moved separately.`,

  pin: `**One click plants a pin whose tip touches exactly the chosen spot.**

The barest marker of all: no text, no line, no value displayed. **Just a mark.**

## What it's for

To act as a **bookmark**: quickly find a spot you want to come back to, mark a candle spotted while exploring the history, flag a series of comparable points so you can find them at a glance when zooming out.

## Why its bareness is an advantage

It **doesn't claim to prove anything**.

On a chart already loaded with analysis drawings, that's exactly what matters: it adds no information that could be mistaken for a level or a projection.

## Settings

Its size is fixed, independent of the line width. Only its color can be set; the pin can be moved freely.`,

  callout: `**Two clicks: the point you want to show, then where the bubble goes.** A text field opens in the bubble; type the text, Enter to confirm.

## What it draws

A **solid bubble with rounded corners**, whose tip starts from the center and ends exactly on the chosen point. Bubble and tip form a single shape, with no outline.

## How it differs from the Note

The Note joins its text to the anchor with a thin line; the Callout **puts the text forward** and attaches it with a wide tip, readable even on a busy chart.

## Settings

Size, text color and background color (the drawing color by default), bold and italics. The bubble and the chosen point each move by their own handle, or together by dragging the bubble.`,

  emoji: `**Pick an emoji in the picker, then click on the chart: it lands there, centered on the clicked point.** It stays attached to that date and price when you scroll or zoom.

## The picker

Tabs by category (smileys and people, animals and nature, food, activities, travel, objects, symbols, flags) and a **"Recently used"** row, saved with your account settings.

These are the **system emojis**: they look the way your device draws them (on Windows, country flags show as two letters).

## Settings

Its size is set in its settings (double-click), where you can also change the emoji. It can be selected, moved, copied and deleted like any other drawing.`,

  flagMark: `**One click plants a small flag whose foot rests on the chosen spot.** Like the pin, a purely visual marker, with no text or value.

## How it differs from the Pin

The difference is one of **usage more than function**.

Where the Pin works more as a personal bookmark, the flag suggests a **milestone or an event** — the start of a campaign, a release, a decision being made.

The real benefit of having two symbols lies elsewhere: **separating two categories of markers** on the same chart, and telling them apart without having to read anything.

## Settings

Fixed size, adjustable color — which also lets you **code several types of events by color**. The marker can then be moved freely.`,

  signpost: `**One click opens a text field, and the resulting label is joined by a dotted vertical line to the close of the candle at that date**, where a small dot marks the attachment.

## The attachment isn't fixed

The candle in question is **determined at every redraw**. Moving the label along the date axis makes the connector follow, always hooked to the candle actually beneath it.

That's what sets the Signpost apart from the Text or the Note: **the link is temporal and automatic**, whereas a note points to a point fixed once and for all.

## What it's for

To **timestamp an event by naming it** — an earnings release, an announcement, a change of CEO — by placing the label above the candles, in a clear area, *without losing the link to the exact date*.

## Settings

The text formatting is set in the edit window.`,

  priceLabel: `**Two clicks: the first sets the origin point, the second where the label shows.**

A line joins the point to its label, which shows the price of the origin point. There's **nothing to type**: that price is reread at every redraw from the point's actual position. Moving the point therefore updates the value instantly; moving the label simply sets it apart from the others.

Placing the label off to the side keeps the values of nearby points from **overlapping**.

## What it's for

It's the most direct tool for **reading and keeping a precise value somewhere other than on the axis**.

You place it on a peak, a trough, a close or a projected level, and the figure stays displayed on the chart.

It comes in handy whenever you need to **compare several levels without hovering the cursor**, or prepare a screenshot where the key values must appear.

## Its kinship with the Comment

The bubble has exactly the same shape, except that **its content is computed, not written**.`,

  table: `**Two clicks set the two opposite corners of a table**, split into equal-size cells — three rows and three columns by default.

Each cell is edited **right on the chart with a double-click**, without going through a window: type the content and confirm, cell by cell.

## What it's for

For structured information that no drawing can carry:

- a **scenario summary**, with its entry, target and stop levels;
- a **list of dates** to watch;
- a **comparison** between several hypotheses;
- a reminder of **personal rules**.

On a chart meant to be shared or reread later, it serves as a legend.

## The trap

Cells are identified by **their position in the grid**. Changing the number of columns afterwards **redistributes the existing contents** — better to set the dimensions before filling it in.

## Settings

The number of rows and columns, in the edit window. The table moves as a block and is resized by its two corners.`,

  measure: `**Two clicks mark out the measurement — a start, an end — after which the tool turns itself off**, unlike the others, which stay active until you leave them.

The result is a translucent rectangle between the two points: **green if the price rose**, red if it fell, with a box of figures giving four values:

- the **percentage change**;
- the **number of candles** elapsed;
- the **number of calendar days**;
- the **absolute price difference** in points.

## Why two ways of counting time

The distinction between candles and calendar days matters: **weekends and holidays create a systematic gap** between the two.

## What it's for

To **compare two moves objectively** — is the current rebound comparable to the previous one, in amplitude as well as duration? — or to quickly gauge what a percentage target would represent.

## Good to know

**The measurement isn't saved with the drawings.** It stays on screen, with its two movable handles and its rectangle that moves as a block, until **Esc** clears it or a new measurement replaces it.

## Shortcut: Shift + click

Without arming the tool, **Shift + click** on an empty spot of the price area sets the first point; the preview follows the mouse, and a second click, with or without Shift, fixes the measurement. **Shift + drag** does the same in a single gesture. That measurement is **temporary**, as in TradingView: the next click elsewhere, or Esc, clears it. Shift + click on a drawing keeps its usual effect.`,
};
