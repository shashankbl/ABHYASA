Everything Abhyasa can do, in the order you're likely to need it. Think of the site as a library of books: each **subject** is a book, its **chapters** are folders, and each **section** is a note, with a written document, Jupyter notebooks, or both.

```mermaid
flowchart LR
    N["Notes: every subject"] --> S["Subject: chapters and sections"]
    S --> D["Section: document"]
    S --> B["Section: notebooks"]
```

## The Notes page

The home page shows every subject as a folder, with the date it last changed.

- **Sort: Categories** (the default) groups the subjects into six titled rows: Mathematics and Science; Computing; AI and Machine Learning; AI in Practice; Humanities, Business and Life; and Research.
- **Blue, stacked folders** are **collections**, such as Mathematics for ML: several related subjects kept together. Open one to see its subjects; the address bar then shows the collection between Notes and the subject.
- **Sort: Name** lists them alphabetically.
- The site remembers your choice.

## A subject

A subject's page reads like a book's table of contents: **Chapter 1, 2, …**, each with its numbered sections (1.1, 1.2, …).

- A chapter may open with a short **introduction** under its heading.
- Beside each section, the icons open its **document** (a page) and each **notebook**. A greyed icon means that part doesn't exist yet. Hover a notebook icon to see its title.
- The left menu lists the same chapters and sections.

## Reading a note

- **Left menu:** the subject's chapters and sections, with the headings of the note you're reading under it. Click a heading to jump there.
- **Right margin:** sidenotes, **Slides** and **Full screen**, the date, tags, and **Download**.
- **Address bar:** where you are (Notes / Subject / Chapter / Section); each part is a link. **Copy link** copies the page's address.
- Diagrams are live, and sketches respond to the mouse.
- On a phone, sidenotes fold into the text (tap the number), and the menu folds behind **Contents**.

### Slides

Every note (documents and notebooks) can be shown as slides. Think of the note as a scroll and the slides as a window you move along it: nothing is copied, so diagrams stay live, sketches still answer the mouse, and every number (sections, figures, equations, sidenotes) is the same as on the page.

- **Slides** shows them in the browser window; **Full screen** fills the screen. Press **F** to switch between the two.
- The title and abstract are the first slide. A new slide starts at every `##` and `###` heading (a `###` right after a `##` stays with it), and wherever you put a `---` line.
- **→**, **Space**, **Page Down** or **N**: next. **←**, **Page Up** or **P**: previous. **Home** / **End**: first / last. On a phone, swipe.
- A tall slide scrolls. Citation and footnote links go to the slide that holds them.
- **Esc** leaves full screen, then the slides. You come back to the page at the slide you were on.
- Every slide carries © Shashank Bangalore Lakshman in its bottom-left corner and its number in the bottom-right one.
- It starts at the part of the note you were reading. Downloaded HTML files have the same buttons.

### Downloads

A document downloads as one self-contained HTML file, with its diagrams, sketches and math, that opens anywhere and can be hosted on its own. A notebook downloads as the original `.ipynb`.

## The header

| Button | What it does |
| --- | --- |
| **Edit** / **Editing** | Switches between view mode and edit mode (below). |
| ☀ / ☾ | Switches between the dark and light themes. |
| **?** | Opens this guide. |
| **Sign out** | Signs this browser out. |

The header and footer stay on screen while the page scrolls.

## Editing

Editing works only when the site has been given a GitHub token; otherwise there's no **Edit** button.

### View and edit modes

**View mode** is for reading: no editing controls. Switching to view mode while in the editor takes you back to the note you were editing (and asks first if there are unsaved changes). **Edit mode** shows them:

- **+ Section** and **+ Chapter** at the top of the left menu;
- a pencil beside each document on a subject page, and **Edit** in a note's margin;
- **+ Add introduction** or **✎ Edit introduction** right under each chapter heading;
- AI prompts inside notes (see below).

### The editor

The editor shows the note's source on the left and the page as it will look on the right, updating as you type.

- **Save** (or Ctrl/⌘+S) stores the note. The site rebuilds itself, so the change appears a minute or two later.
- If the note was changed elsewhere since you opened it, saving is refused rather than overwriting it: choose **Reload** and make your change again.
- A new section starts from a template. Its file name follows the title; the **Chapter** menu picks where it goes.
- If a second **editor passcode** has been set, the editor asks for it once per browser.

```mermaid
flowchart LR
    E["Edit and Save"] --> G["Saved to GitHub"]
    G --> V["Site rebuilds"]
    V --> P["Page updated (1–2 min)"]
```

### Writing notes

Notes are Markdown with extras:

| You write | You get |
| --- | --- |
| `## Heading` | A numbered section, listed in the left menu |
| `[^1]` and `[^1]: text` | A sidenote in the margin |
| `$x^2$`, or `$$` on lines of its own | Math |
| a ```` ```mermaid ```` block | A diagram |
| a ```` ```p5 ```` block | An interactive sketch |
| a ```` ```python ```` (or other language) block | Highlighted code |

### Writing like a paper

Notes are typeset like an academic paper: a serif text face, justified and hyphenated, with indented paragraphs. A note's description becomes its **Abstract**, and a **Cite as** line closes it. In addition:

| You write | You get |
| --- | --- |
| `$$ … $$` (a display equation) | numbered (1), (2), … at the right; `\tag{…}` sets your own |
| a diagram, sketch or image | **Figure 1.**, **Figure 2.**, … under it, numbered through the note; a paragraph `Figure: caption` right after adds the caption |
| `Table: caption` just before a table | **Table 1.** caption, above it |
| `> **Definition** (Name). text` | **Definition 1** (Name). text, set apart; also Theorem, Lemma, Proposition, Corollary, Example, Remark, and Proof (ends with ∎) |
| lines starting `(a) `, `(b) `, `(c) ` (or `a.` or `a)`) | a lettered list |
| a paragraph starting `More in …`, `More on …` or `See also …`, e.g. `More in the notes on [Machine Learning](/machine-learning).` | a margin note with a bulb icon, beside the paragraph before it |
| `[@key]` in the text, and under a `## References` heading a list of `- [@key] Author. Title. …` | **[1]**, linked to the numbered reference |

Notebooks are edited in Jupyter and added to the repository; they're shown as saved, never run.

## AI prompts

To leave an instruction for an AI code editor (such as Claude Code), choose **+ AI prompt** in the editor, or write an `agent` block where the result should go:

````markdown
```agent
Add a p5 sketch here: a ball rolling down the loss curve,
with a slider for the learning rate.
```
````

Readers never see these: they show, dashed and labelled **AI prompt**, only in edit mode and in the editor's preview, and they're left out of downloads. Later, ask the AI code editor to "work on the AI prompts in the notes"; it replaces each prompt with what it asked for.
