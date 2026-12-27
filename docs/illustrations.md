# Illustrations: how the figures in notes are designed

The interactive figures in notes are ```` ```p5 ```` sketches (and ```` ```mermaid ```` diagrams). This guide is how they are laid out, so a new one looks and behaves like the rest. `CLAUDE.md` points here; the agent workflow (```` ```agent ```` blocks) follows it too. The examples to copy are in `content/applied-ai/large-language-models/introduction/`: Figures 3 and 4 in `language-representation.mdx`, 6 in `contextual-representation.mdx`, and 7, 8 and 9 in `attention.mdx`.

## Where a figure lives

Every note is a slide deck: frames of 1024 × 576 in the host's own pixels, scaled as a whole (`lib/slides.ts`). A figure sits in a card (`figure.captioned`) with its caption, and must fit on one slide with its heading and the text around it. There is no right-hand margin on slides: the text and figures take the full width (about 930 px for a sketch), and notes are footnotes at the foot of each slide (below).

## The sketch

- **Instance mode.** The code sees `p`, `width` (the card's inner width) and a live `theme` (`paper`, `ink`, `soft`, `accent` as RGB arrays; `theme.dark`). It defines `p.setup` with `p.createCanvas(width, H)` and `p.draw`, and uses `p.textFont("Lato")` (KaTeX's own fonts, `KaTeX_Main` and `KaTeX_Math`, for a typeset equation, as in Figure 9).
- **Two areas.** The drawing takes the left, `W` wide; the explanation is a column on the right, `SIDE` wide, after a thin rule:

  ```js
  const SIDE = Math.round(Math.min(270, Math.max(180, width * 0.27))), W = width - SIDE - 14;
  // … draw everything within 0 … W …
  p.stroke(...theme.accent, 90);
  p.line(W + 7, 0, W + 7, H); // the column of the explanation
  ```

  Lay out the drawing from `W`, never `width` (except in `createCanvas` and the mouse helper). If the sketch already has a `W` (Figure 9's matrices), call the drawing width `DW`.
- **Type.** Sizes are multiplied by `k = Math.min(1, W / 680)`, so small screens get smaller type: labels 11–13 px, values 10.5–12 px, explanation 12.5–13 px.
- **The mouse.** Slides are scaled with CSS `zoom`, so read the mouse in the sketch's own pixels, and ignore clicks outside the canvas:

  ```js
  const mouse = () => {
    const box = canvas.getBoundingClientRect();
    return [((p.winMouseX - box.left) * width) / box.width, ((p.winMouseY - box.top) * H) / box.height];
  };
  ```
- **Controls** sit at the top of the explanation column, never over the drawing: **Back**, **Next** and **Play** in a row of pills (22 px tall at y = 1; x = `W + 16`, `W + 78`, `W + 140`), and choices (texts, endings) as pills under or beside them (Figure 4 stacks its five texts, Figure 7 puts its two endings side by side). A filled accent pill is the current choice; Play becomes Pause while it runs. Figure 9 has **Reset** in Play's place (back to the start, greyed out there). Hit-test each pill by its own box, and let clicks anywhere on the canvas through (`mx <= width`, not `W`). The cursor is a hand over anything clickable.

## The explanation column

- **Top-aligned text** at `W + 16`, `SIDE - 18` wide, wrapping (`p.text(text, x, y, w)`), in ink. A figure that responds to pointing (the word cloud, the timeline, Figure 4) shows a bold accent title (what is pointed at) and the explanation under it, or a hint ("Point at a milestone to see what it changed.") in `soft`.
- **Clear steps.** A step-by-step figure lists its steps, numbered, under its buttons (from y = 32, or 2 without buttons): the current one bold in the accent, the ones done in ink, the ones to come in `soft`; more than four go in two columns. Under a hairline comes what the current step does. Figures 3, 6, 8 and 9 share this code:

  ```js
  const stepNames = STEPS, stepAt = step; // listed from y = 2 here; 32 under a row of buttons
  const perCol = stepNames.length > 4 ? Math.ceil(stepNames.length / 2) : stepNames.length;
  const colW = (SIDE - 18) / (stepNames.length > 4 ? 2 : 1);
  stepNames.forEach((name, i) => {
    setFont(11.5 * Math.max(k, 0.85), i === stepAt);
    p.fill(...(i === stepAt ? theme.accent : i < stepAt ? theme.ink : theme.soft));
    p.text(`${i + 1}  ${name}`, W + 16 + Math.floor(i / perCol) * colW, 2 + (i % perCol) * 15);
  });
  const ly = 2 + perCol * 15 + 8; // a hairline at ly - 5, then the explanation at ly
  ```

  The list is also the step control: clicking a step goes there (`stepHit(mx, my, count, W, top)` in each sketch gives the step under the mouse), so there is no separate row of step buttons.
- **Plain words.** One idea per step, a sentence or two, with the numbers the figure shows. An analogy helps (a library for queries and keys, magnets for attention weights).

## Height: fitting the slide

A slide has 498 px for its blocks. Budget: the heading (about 40), the text on the slide, the card (the sketch's `H` plus about 45, plus 15 per caption line) and the slide's footnotes (two columns, about 15 px per line of the taller one). In practice, keep `H` at 280 or less, 210–240 when the slide also has a paragraph and notes. A block too tall for a slide is shrunk to fit, which makes its type small: avoid it. After a change, check the deck's slide count and that no figure slid onto a slide of its own ("(continued)").

## Colour and marks

- **The accent** (`theme.accent`) marks the current thing: the step, the asking word, the chosen pill. Use it sparingly.
- **Categories** get a hue pair, defined in the sketch for light and dark: amber `[196, 112, 12]` / `[240, 175, 85]` and green `[36, 135, 82]` / `[110, 205, 150]` (money and nature in Figure 8). Things shared by both are ink.
- **Faded** (alpha about 80) is for what is out of reach (a later word in causal attention); dashed outlines say the same.
- **Weights** show as thickness and bars: line weight `1 + k × w`, bars in the accent or the category hue.
- **Tensors as squares** (Figure 9): every number in its own small square (`cell()`: about 25 × 13 px, radius 2), the number inside (Lato 8.5, one decimal, never `-0.0`), filled from the paper toward the accent for positive and amber for negative, deeper as `|value|` nears the largest of its kind (keep related tensors on one scale, so scaling or weighing shows as fading); text turns paper-coloured past 55%. Lay a calculation out left to right in the order it runs, one block of squares per tensor beside the last, joined by →, ×, = and Σ, with one row per token, and let each step fill its block row by row. Put what a step works with (inputs, matrices, the arithmetic of one row) in a strip under the blocks. A number not yet worked out is an empty soft outline, so the tensor's shape is there from the start; the squares at work get a dark 1.6 px edge.
- Check both themes: colours come from `theme`, never hard-coded black or white (except the category hues above).

## Notes beside a figure

Sidenotes (`[^key]`) are footnotes on slides: placed at the foot of their slide in two columns, under a short rule (`stackNotes()` in `lib/slides.ts`; styles in `styles/prose.css`). To explain a figure ("The plane. …", "Try it: …"), put the notes on the paragraph just before it, so they land on the same slide. Keep each to a sentence or two. A footnote marker in a table cell works too (Table 1 in `language-representation.mdx`).

## The caption

Every figure has a `Figure: …` line right after it: what it shows, that the numbers are made up, and how to use it ("step through, or click a word to make it ask"). Keep it to two lines. Figures are numbered through the chapter.

## p5 pitfalls

- `p.textWidth(" ")` is 0: space words by hand.
- Dashes: `p.drawingContext.setLineDash([3, 3])`, then `setLineDash([])`.
- Heavy pixel work (Figure 8's old shading) goes into a `p.createGraphics` drawn once, and redrawn when `theme.dark` changes.
- `p.frameRate(30)`; an animation takes 1–2 s (`ease` from a start time set when the step changes).

## Checking

`npm run build`, then look at the deck in a browser (`npm start`, sign in at `/login`): the figure at every step, after clicking and pointing, in light and dark, and the slide count. Screenshots with Playwright are the quickest way to see every step.
