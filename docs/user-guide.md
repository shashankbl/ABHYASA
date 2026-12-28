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
- **Right margin** (notebook pages): sidenotes, the date, tags and **Download**. On slides there is no margin: sidenotes are footnotes at the foot of each slide.
- **Address bar:** where you are (Notes / Subject / Chapter / Section); each part is a link. **Copy link** copies the page's address.
- Diagrams are live, and sketches respond to the mouse.
- On a phone, sidenotes fold into the text (tap the number), and the menu folds behind **Contents**.

### Slides

A subject is a collection of chapters, and **each chapter is one slide deck plus its Jupyter notebooks**. A subject's own page opens with the **notes' cover slide** (its title and description, the author and the latest date, centred like a title page, and in the opposite colours: dark in light mode, light in dark mode), then the slides of the chapter that is open in the left menu (the first). The menu keeps one chapter open at a time; choosing another opens that chapter's deck, so you only ever see the open chapter's slides. The deck has its own address (`/subject/chapter`): the **notes' cover slide**, then the chapter's **cover slide** (the subject, the chapter's number and title, the author and the latest date, left-aligned; neither cover has margin notes), an overview slide titled "Chapter Overview", followed by the chapter's introduction, then every section's document in order (each opening with a divider slide like the chapter's cover: "Section 1.1", its title and its abstract), and a closing slide ("Thank you", with a link to the next chapter), set like the notes' cover. Sections have no pages of their own: a section's address opens its chapter's deck at its divider slide. Notebooks stay pages of their own; in the left menu, the small icon beside a section opens its notebook. Open a deck from the chapter's title on the subject page or in the left menu (it opens at the chapter's cover slide). In the menu, the open chapter lists its sections and their headings: each takes you to its own slide and selects it, so **Present** starts there.

Every document opens as slides too. **Notebooks are not slides:** they read as notebooks, one scrolling page of cells. Think of the note as a scroll and the slides as a window you move along it: nothing is copied, so diagrams stay live, sketches still answer the mouse, and every number (sections, figures, equations, sidenotes) is the same as on the page.

- **On the page** (always the view): the slides follow one another down the page, each in its own frame the height of the window, like slides laid out in a column on a light table. Scroll from one to the next (the page settles on a slide), or press **← / →**. Each frame's header line names the notes, the chapter and the section with their numbers ("Machine Learning | 1. Optimization | 1.1 Gradient descent"), and its footer has © Shashank Bangalore Lakshman and the slide's number out of the total (`3/12`). Links in the menu (a heading, a chapter) scroll to their slide.
- **Present** and **Full screen** are icon buttons at the top of the left sidebar. In edit mode they're greyed out (presenting is for reading). They show one slide at a time exactly as it looks on the page, the same frame, layout and type, centred on a plain background: **Present** scaled to fit the browser window, **Full screen** to fill the screen (press **F** to switch). They start from the slide you selected (click a slide on the page: its frame is outlined), else the one you're reading. **→**, **Space**, **Page Down** or **N** is next, **←**, **Page Up** or **Backspace** previous, **Home** / **End** first / last; on a phone, swipe. **Esc**, or a click or tap beside the slide, goes back to the page. While presenting, the pointer is a red laser dot, and text can't be selected.
- **Presenter notes:** press **P** (presenting, or on the page) to open a separate tab with the notes for the slide on screen, its title, the next slide's title and a clock since you opened it. It follows the slides as you move, and its own **← →** (and **Space**, **Home**, **End**) move the slides too, so you can keep it on a second screen. A slide cut from a longer part shares that part's notes; the covers, the References slide and the closing slide get notes made from what they show. Press **P** again to bring the tab back.
- Every slide has a small header line at the top of its frame: the notes, the chapter and, where there is one, the section (for example MACHINE LEARNING · OPTIMIZATION · GRADIENT DESCENT).
- Every slide opens with a title, then its content: its own heading, or, where a section runs on to the next slide, the heading it continues with "(continued)". All slide titles share one style: bold, left-aligned, with a rule under them (the covers keep their large titles).
- Nothing inside a slide scrolls. Content that doesn't fit the space goes on to the next slide, split between paragraphs, figures or tables (a heading always stays with what follows it). A single table or figure that is too tall on its own is shrunk to fit. Slides are **16:9 widescreen** at one fixed size (as if 1024 × 576), shown scaled to fit the window, so they look and break the same on every screen: a phone shows the same slides as a laptop, only smaller (zoom in with your fingers to read closer).
- A note's title and abstract are the first slide. A new slide starts at every `##` and `###` heading (a heading with nothing under it yet shares the next slide), and wherever you put a `---` line.
- Citation and footnote links go to the slide that holds them.
- Downloaded HTML files show their slides the same way.
- Slides are set in **Google Sans**; code and notebook cells stay in a monospace font, and math in its own.
- **Covers** have a faint flow-field background: smooth streamlines, like wind or a current made visible.
- **Look:** slides are blue: cool blue-white paper, deep blue headings and accents, and a hairline edge round every slide (in light and dark). Sketches and diagrams use the same colours.

### Downloads

A notebook downloads as the original `.ipynb`, from **Download** in its page's margin. Documents have no download link on the site; their self-contained HTML file (diagrams, sketches and math included, opening anywhere) is still served at `/download/<subject>/<chapter>/<section>`.

## The header

| Button | What it does |
| --- | --- |
| **Edit** / **Editing** | Switches between view mode and edit mode (below). |
| ☀ / ☾ | Switches between the light (default) and dark themes. |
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

- **Slide by slide:** in edit mode each slide's footer has **✎ Edit slide**. On the cover slides it opens the cover's settings: the notes cover's `_subject.yml` (title, description) and a chapter cover's `_chapter.yml` (title), created from the shown title if missing. It opens the editor on just that slide's part of the file (a note, or a chapter's introduction), with **‹ ›** to move to the next or previous slide and **Whole note** for the full file. **By slide** switches back. Saving stores the whole file with only that part changed.
- **Save** (or Ctrl/⌘+S) stores the note. The site rebuilds itself, so the change appears a minute or two later.
- If the note was changed elsewhere since you opened it, saving is refused rather than overwriting it: choose **Reload** and make your change again.
- You never name files. A new section asks only for its **Section name** (its title, kept in step with the `title:` line), and the **Chapter** menu picks where it goes; the file is named from the title ("Fine-tuning: a first look" → `fine-tuning-a-first-look.mdx`), shown faintly after the box. A new slide's file is named from its heading.
- **+ Chapter** asks for the **Chapter name** and its first **Section name**. **Create** saves the chapter's `_chapter.yml` first (the name as its title, and the next place in order), in a folder named from it, then the section. Rename it later from the chapter cover's **✎ Edit slide**.
- If a second **editor passcode** has been set, the editor asks for it once per browser.

```mermaid
flowchart LR
    E["Edit and Save"] --> G["Saved to GitHub"]
    G --> V["Site rebuilds"]
    V --> P["Page updated (1–2 min)"]
```

### Writing notes

**One file per slide.** A section's document can be a folder of slide files instead of one long file, like loose-leaf pages in a binder: `gradient-descent.slides/` holds `00-title.mdx` (the frontmatter: title, abstract, date, tags), then `01-the-idea.mdx`, `02-the-update-rule.mdx`, … each starting with its `## Heading`. The files are read in name order and joined, so the note reads, numbers and downloads exactly as one document. In edit mode, **✎ Edit slide** opens that slide's own file. To add a slide, choose **+ Slide** in the footer of the slide it should follow (edit mode): the editor opens a new slide file named to sort right after it (`02a-…` between slides 2 and 3), named after its `##` heading. In a single file (a chapter's introduction, or a note not split into slide files) **+ Slide** adds a new `## New slide` part right after that slide in the same file, and opens it. Or add a file yourself (its number sets its place); a file that doesn't start with a heading starts a new slide anyway. Keep a sidenote's definition (`[^name]: …`) in the slide that uses it, so the slide previews on its own. A single `.mdx` file still works too.

Notes are Markdown with extras:

| You write | You get |
| --- | --- |
| `## Heading` | A sub-section, lettered a, b, c, … within its section, listed in the left menu. Letters are the lowest level: there's no a.1 or a.2, so write each sub-section as `##` (a `###` gets no number and isn't listed) |
| `[^1]` and `[^1]: text` | A note: on a slide, a footnote at the foot of that slide (two columns, in order); on a notebook page, a sidenote in the margin. Pointing at a number highlights its note (and the other way round) |
| `$x^2$`, or `$$` on lines of its own | Math |
| a ```` ```mermaid ```` block | A diagram |
| a ```` ```p5 ```` block | An interactive sketch |
| a ```` ```python ```` (or other language) block | Highlighted code |

Text in another language can be marked, so browsers and screen readers know: `<span lang="fr">Méthode générale…</span>`.

### Writing like a paper

Notes are typeset like an academic paper: a serif text face, justified and hyphenated, with indented paragraphs. A note's description becomes its **Abstract**. In addition:

| You write | You get |
| --- | --- |
| `$$ … $$` (a display equation) | numbered (1), (2), … at the right; `\tag{…}` sets your own |
| a diagram, sketch or image | shown on a card that floats above the page, with **Figure 1.**, **Figure 2.**, … under it, numbered through the chapter (tables likewise); a paragraph `Figure: title` right after gives its title (give every figure one) |
| `Table: caption` just before a table | **Table 1.** caption, above it |
| `> **Definition** (Name). text` | **Definition 1** (Name). text, set apart; also Theorem, Lemma, Proposition, Corollary, Example, Remark, and Proof (ends with ∎) |
| lines starting `(a) `, `(b) `, `(c) ` (or `a.` or `a)`) | a lettered list |
| a paragraph starting `More in …`, `More on …` or `See also …`, e.g. `More in the notes on [Machine Learning](/machine-learning).` | a note with a bulb icon: a footnote on slides, beside the paragraph before it on notebook pages |
| `[@key]`, written in a footnote (`[^x]: Vaswani et al., 2017 [@vaswani2017].`, or a "Further reading: …" footnote), and under a `## References` heading a list of `- [@key] Author. [Title](link). …` (for a chapter, one list in `_references.mdx` in the chapter's folder, shared by all its sections and shown on a slide before the last) | **[1]**, numbered through the chapter; it opens the linked paper in a new tab. Cite in footnotes, so every slide shows its sources at its foot: a `[@key]` left in the running text is made into such a footnote for you ("Vaswani et al., 2017 [24]") |

Notebooks are edited in Jupyter and added to the repository; they're shown as saved, never run.

## AI prompts

To write **presenter notes** for a slide, choose **+ Notes** in the editor: it adds a `notes` block under the heading of the slide the cursor is in (on a note's first slide, the section's divider, after the frontmatter) and selects its placeholder to type over; if that slide has notes already, it selects them instead. Or put a `notes` block in it yourself, best right under its heading (or, for a section's divider slide, before its first heading):

````
```notes
Open with the question: how does *it* find *dog*?
- point at the arcs on the figure
```
````

Readers never see it, on the page, on the slides or in downloads; the editor's preview shows it, labelled. Its text is Markdown (emphasis, lists, links), shown in the presenter tab (**P**).

To leave an instruction for an AI code editor (such as Claude Code), choose **+ AI prompt** in the editor, or write an `agent` block where the result should go:

````markdown
```agent
Add a p5 sketch here: a ball rolling down the loss curve,
with a slider for the learning rate.
```
````

Readers never see these: they show, dashed and labelled **AI prompt**, only in edit mode and in the editor's preview, and they're left out of downloads. **They're acted on when you save.** Saving a slide that has an AI prompt starts Claude on GitHub (the status line under the editor says so). Claude does what each prompt asks at that place, removes the prompt, checks the site still builds, and commits the result; the page shows it a few minutes later. The site isn't rebuilt from your save itself while it holds prompts, only from Claude's commit, so readers never see the slide before its prompts are carried out. If Claude fails, your save is published as it was (the prompts stay, visible only in edit mode), and you can rerun it from the **Actions** tab. You can watch or rerun it under the repository's **Actions** tab ("Agent instructions"). It signs in to Anthropic through GitHub's own identity for the run (workload identity federation), so no key is stored; an `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN` repository secret is used only if that fails. You can still ask an AI code editor to "work on the AI prompts in the notes" yourself.

## Illustrations

Interactive figures put their explanation in a column on the right; step-by-step ones list their steps there, the current one highlighted. How to design one (layout, steps, controls, the height that fits a slide, colours, captions) is in `docs/illustrations.md` in the repository; an ```` ```agent ```` block asking for a figure follows it too.
