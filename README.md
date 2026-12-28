# ABHYASA

> **अभ्यास** (*abhyāsa*): Sanskrit for "steady practice", the repeated effort that turns what you've studied into what you understand.

Shashank's study notes, kept as a small website titled **Abhyasa** and organized by subject. ABHYASA holds two kinds of material:

- **Interactive documents** (`.mdx` / `.md`): explainers with live [Mermaid](https://mermaid.js.org) diagrams, [p5.js](https://p5js.org) sketches, KaTeX math and highlighted code. They're read as **slides**: each chapter of a subject is one slide deck, which you scroll through on the page, present in the window or show full screen, and edit slide by slide.
- **Jupyter notebooks** (`.ipynb`): shown as readable pages (not slides) with code, tables, plots and errors as they were saved, and downloadable as the original notebook.

The site is a [Next.js](https://nextjs.org) 16 app hosted on **Vercel**. A **passcode** keeps it private, and that passcode lives in a Vercel environment variable, never in the code.

It's laid out like **Edward Tufte's handouts** ([Tufte CSS](https://edwardtufte.github.io/tufte-css/)), tuned for engineering notes, and set like an academic paper:
- **Slides:** 16:9 frames in Google Sans on cool blue-white paper, deep blue headings, a header line naming where you are ("Machine Learning | 1. Optimization | 1.1 Gradient descent") and a footer with © and the slide number (`5/10`).
- **Light by default:** a sun/moon button in the top-right corner switches to dark and back. The browser remembers the choice, and diagrams, code, sketches and plots all follow it.
- **Margin:** sidenotes sit in the right margin beside the lines they explain.
- **Engineering touches:**
  - Chapters are numbered 1, 2, …, sections 1.1, 1.2, …, and a section's sub-sections a, b, c.
  - Every illustration is a numbered, titled figure on a card that floats above the slide.
  - Code is set in JetBrains Mono, with its language labelled; tables use booktabs rules and tabular figures.
  - A single blue marks where you are and what you can act on.

| A slide in a chapter deck | A notebook | The Notes page |
| --- | --- | --- |
| ![A slide in the Optimization deck: the contents menu on the left with lettered sub-sections, a slide titled "a The idea" with a Mermaid flowchart on a floating card, and sidenotes in the right margin](docs/screenshots/document.jpg) | ![A notebook page with highlighted code and a matplotlib figure on a floating card](docs/screenshots/notebook.jpg) | ![The Notes page: subjects as large folder icons grouped into categories](docs/screenshots/home.jpg) |

---

## How it fits together

Think of ABHYASA as a **private lecture hall**. The subjects are courses, each chapter is one lecture's slide deck, and the notebooks are the lab handouts. Vercel is the building. The passcode is the keypad on the front door: anyone can walk up to the door, but only someone who knows the code gets in. The code itself sits in a sealed envelope that only the building manager holds (the environment variable), not taped to the door (the repository).

```mermaid
flowchart LR
    V([Visitor]) -->|any request| P{proxy.ts<br/>valid session cookie?}
    P -->|no| L[Login page]
    L -->|POST passcode| A[api/login<br/>compare with ABHYASA_PASSCODE]
    A -->|match: set signed cookie| P
    A -->|no match| L
    P -->|yes| R[Notes page]
    R --> S["/subject<br/>notes cover + first chapter's deck"]
    S --> C["/subject/chapter<br/>the chapter's deck"]
    C --> NB["…/section/notebook<br/>a notebook page"]
```

### The passcode gate

1. Every request passes through `proxy.ts` (Next.js 16's name for middleware) before any page is rendered or served from cache. Only `/login`, `/api/login`, `/api/logout`, the site icons and the framework's static bundles are open.
2. Without a valid session cookie, a page request is redirected to `/login?next=<where you were going>`. Any other request gets `401`.
3. `/api/login` compares the submitted passcode with `ABHYASA_PASSCODE` in constant time. A wrong guess waits ¾ s before answering.
4. A correct passcode sets an `HttpOnly`, `Secure`, `SameSite=Lax` cookie that lasts 30 days, signed with HMAC-SHA-256. The signing key is derived from **both** `ABHYASA_COOKIE_SECRET` and `ABHYASA_PASSCODE`, so **changing either one signs everyone out**.
5. If `ABHYASA_PASSCODE` isn't set, nobody gets in (the site fails closed) and the login page says why.

The passcode never reaches the browser. Every response also carries `X-Robots-Tag: noindex, nofollow`.

### How a note becomes slides

```mermaid
flowchart TD
    F["content/subject/chapter/section.mdx<br/>(or section.slides/ folder)"] --> M["MDX + GFM + math<br/>KaTeX · Shiki · sidenotes · figures"]
    M --> D["Chapter deck<br/>notes cover → chapter cover → Chapter Overview → introduction → sections → Thank you"]
    D --> S["lib/slides.ts<br/>cuts the page into 16:9 slides that fit"]
    NB["content/subject/chapter/section.ipynb"] --> V["Notebook page<br/>cells rendered, nothing executed"]
    NB --> O["Download<br/>original .ipynb"]
```

Pages are built once at `next build` (with Cache Components and `"use cache"`), so they're served as static files behind the gate. Nothing is re-rendered into slides: the browser lays the note out once, and `lib/slides.ts` measures it and draws a 16:9 frame around each slide's worth of blocks, like laying a window over a long scroll.

---

## Organizing notes: subjects, chapters and sections

Each subject reads like a course. Every top-level folder in `content/` is a **subject**, each folder inside a subject is a **chapter** (one slide deck), and each note in a chapter is a **section**. A section can have a **document** and any number of **notebooks**: give them the same file name and they become one section. Extra notebooks add a name after a dot (`gradient-descent.momentum.ipynb`).

```text
content/
└── machine-learning/                              → /machine-learning (notes cover + Chapter 1's deck)
    ├── _subject.yml                                 (optional: title, description)
    └── optimization/                              → /machine-learning/optimization   Chapter 1's deck
        ├── _chapter.yml                             (optional: title, order)
        ├── _intro.mdx                               (optional: the chapter's own introduction)
        ├── gradient-descent.slides/                 Section 1.1, one file per slide
        │   ├── 00-title.mdx                         (frontmatter: title, abstract, date, tags)
        │   ├── 01-the-idea.mdx
        │   └── 02-the-update-rule.mdx …
        ├── gradient-descent.ipynb                 → …/optimization/gradient-descent/notebook
        └── gradient-descent.momentum.ipynb        → …/gradient-descent/notebook/momentum
```

- **The Notes page** shows the subjects as a grid of large folder icons, each with its name and the date it was last modified. A **Sort** switch shows them by **Categories** (the default) or by **Name**; the browser remembers the choice.
- **Categories** group the subjects into six titled rows (Mathematics and Science; Computing; AI and Machine Learning; AI in Practice; Humanities, Business and Life; Research), set in [`content/_categories.yml`](content/_categories.yml). A subject in no category is shown last, under "Other".
- **Collections** group related subjects, like a shelf of books: a folder with a `_group.yml` (title, description, and `subjects:` for their order) whose own folders are subjects, e.g. `content/applied-ai/large-language-models/`. A collection shows on the Notes page as a blue, stacked folder with its subject count. Its subjects keep short addresses (`/large-language-models`), and the address bar reads Notes / Natural Language Processing / Large Language Models. In `_categories.yml`, list the collection rather than its subjects.
- **A subject's page** opens with the notes' cover slide, followed by its first chapter's deck.
- **A chapter's deck** runs in this order:
  1. the **notes cover**: centred, in the opposite colours (dark in light mode, light in dark mode);
  2. the **chapter cover**: "Chapter 1", its title, the author and the newest date;
  3. a **Chapter Overview** slide with the chapter's introduction (`_intro.mdx`);
  4. each section, opening with a **divider slide** ("Section 1.1", its title and abstract);
  5. a closing **Thank you** slide that links to the next chapter.

  The covers, dividers and closing slide have a faint flow-field background.
- **Sections have no page of their own.** A section's address (`/machine-learning/optimization/gradient-descent`) opens its chapter's deck at its divider slide.
- **The left menu** shows only the subject you're in, as an accordion that keeps one chapter open. Under the open chapter it lists each section and its lettered sub-sections; each entry jumps to its own slide and selects it, so **Present** starts there. A small notebook icon beside a section opens its notebook.
- **Order:** chapters follow `order:` in their `_chapter.yml`, then title. Sections follow `order:` in the document's frontmatter (or `metadata.abhyasa.order` in a notebook-only section), then title. A section takes its title, abstract and order from its document when it has one.
- **Notebook addresses:** `…/<section>/notebook` is a section's main notebook and `…/notebook/<name>` the notebook `<section>.<name>.ipynb`. "notebook" therefore can't be a note's or folder's name.
- A chapter can be added before it has any notes: a folder with just a `_chapter.yml` shows as that chapter, with "No sections yet".
- **"Modified"** is the date of the last git commit that touched the folder. Vercel clones only recent history, so for a folder untouched in a while the site shows the newest `date` among its notes instead. For exact dates, set `VERCEL_DEEP_CLONE=true` in Vercel.
- `_subject.yml` is optional. Without it the title comes from the folder name (`machine-learning` → "Machine learning").
- Files and folders whose names start with `.` or `_` are skipped (`_drafts/` for work in progress; Jupyter's `.ipynb_checkpoints/` is ignored automatically).
- `api`, `login`, `download`, `edit` and `help` can't be subject names, because the app uses those paths.

---

## Writing an interactive document

Create `content/<subject>/<chapter>/<name>.mdx`, or a folder `<name>.slides/` with one file per slide (see [One file per slide](#one-file-per-slide)). Frontmatter is optional; without a `title`, a leading `# Heading` is used.

````mdx
---
title: Gradient descent
author: Shashank Bangalore Lakshman # optional; this name is the default
description: Finding the bottom of a valley by feel, one step at a time.
date: 2026-12-16
tags: [optimization, calculus]
order: 1 # optional; its position in the chapter
---

## The idea

Gradient descent is old.[^cauchy] Inline math $\eta > 0$, display math:

$$
\theta_{t+1} = \theta_t - \eta \, \nabla L(\theta_t)
$$

```mermaid
flowchart LR
    A[Guess] --> B[Measure slope] --> C[Step downhill] --> B
```

Figure: The loop of gradient descent.

```p5
// The fence body receives `p` (instance mode), `width` (px available) and `theme`.
p.setup = () => p.createCanvas(width, 200);
p.draw = () => {
  p.background(...theme.paper);
  p.fill(...theme.accent);
  p.circle(p.mouseX, p.mouseY, 24);
};
```

Figure: A dot that follows the mouse.

[^cauchy]: Cauchy described it in 1847. This note appears in the right margin.
````

| Feature | How to write it |
| --- | --- |
| Slides | Each `##` or `###` heading (or a `---` rule) starts a new part; a long part runs over as many slides as it needs, the next ones titled "… (continued)". Nothing ever scrolls inside a slide. |
| Sub-sections | `##` headings are lettered a, b, c … within their section and listed in the left menu. Letters are the lowest level: a `###` is unnumbered and unlisted (no a.1, a.2). |
| Sidenotes | Markdown footnotes: `text[^name]` and, anywhere in the file, `[^name]: the note`. Each is numbered and set in the right margin beside its line; on a phone, tapping the number opens it. |
| Margin pointers | A paragraph starting `More in …`, `More on …` or `See also …` becomes a margin note with a bulb icon. |
| Figures | Every diagram, sketch or image is "Figure N.", shown with its caption on a floating card. Put a `Figure: …` line right after it to give it its title; every figure should have one. |
| Diagrams | A fenced block tagged `mermaid`. |
| Sketches | A fenced block tagged `p5`, a function body using `p`, `width` and `theme` (`theme.paper`, `ink`, `soft`, `accent` as `[r, g, b]`, plus `theme.dark`; read it inside `draw()` so the sketch follows theme changes). |
| Math | `$inline$` and `$$display$$` (display delimiters on their own lines), rendered by KaTeX; display equations are numbered. |
| Code | Fenced blocks with a language (`python`, `ts`, `bash`, `sql`, `rust`, `cpp`, `verilog`, …). |
| Tables | GitHub-flavoured Markdown; a `Table: …` line before or after numbers and titles it. |
| Definitions, theorems | `> **Definition** (Name). …` |
| Lettered lists | Lines starting `(a)`, `a.` or `a)`. |
| Citations | `[@key]` in the text, resolved from a `## References` list of `- [@key] …` entries. |
| AI prompts | An `agent` block (see [Prompts for Claude](#prompts-for-claude)). |
| JSX and `{expressions}` | Allowed in `.mdx`. Use `.md` for plain Markdown, where `<` and `{` are just text. |

Notes are set like a paper: Source Serif 4 on the page, justified and hyphenated, with the description as the **Abstract**. On slides, text is set in Google Sans and paragraphs are spaced rather than indented. [`lib/academic.ts`](lib/academic.ts) does the typesetting. The sample note at [`content/machine-learning/optimization/gradient-descent.slides/`](content/machine-learning/optimization/gradient-descent.slides/) uses most of these features.

### One file per slide

A section's document can be a folder of slide files instead of one long file, like loose-leaf pages in a binder: `gradient-descent.slides/` holds `00-title.mdx` (the frontmatter), then `01-the-idea.mdx`, `02-the-update-rule.mdx`, …, each starting with its `## Heading`. The files are read in name order and joined, so the note reads and numbers exactly as one document. Keep a sidenote's definition in the slide file that uses it.

### Presenting

**Present** and **Full screen** sit at the top of the left menu. They show one slide at a time exactly as it looks on the page, scaled to the window or the screen, starting from the slide you clicked (it gets an outline) or the one you're reading. Use **→**, **Space** or **N** for next, **←** or **Backspace** for previous, **P** for the presenter-notes tab (it follows the slides; write notes in ```` ```notes ```` blocks), **Home** / **End** for first and last, and swipe on a phone. **Esc**, or a click beside the slide, goes back.

### Downloads

A notebook downloads as its original `.ipynb` from **Download** in its page's margin. Documents have no download link on the site. Their self-contained HTML file (same layout, diagrams, sketches and math, opening from disk or any static host) is still served at `/download/<subject>/<chapter>/<section>`.

---

## User guide

The **?** button in the header opens the user guide: a tour of reading, presenting, editing and AI prompts. Its text is [`docs/user-guide.md`](docs/user-guide.md).

## Editing on the site

Documents, chapter introductions and the cover settings (`_subject.yml`, `_chapter.yml`) can be edited from the deployed site. The site can't change its own files, so **Save** commits the file to GitHub, and Vercel then rebuilds `main`: the page shows the change a minute or two later.

```mermaid
flowchart LR
    A["✎ Edit slide"] --> B["Editor: source + live preview"]
    B --> C["Save: a commit to main"]
    C --> D["Vercel rebuilds"]
    C --> E["agent blocks? Claude acts on them and commits"]
    E --> D
    D --> F["Deck updated"]
```

- **Edit mode:** an **Edit** button in the header switches between view mode and edit mode; the browser remembers which. In edit mode, each slide's footer shows two pill buttons: **✎ Edit slide** (blue), which opens that slide's own file or part, and **+ Slide** (green), which adds a slide after it. Present and Full screen are greyed out. **+ Section** and **+ Chapter** appear at the top of the left menu.
- **The editor** shows the slide's source beside a live preview drawn by the same renderer as the site. The address bar keeps the note's full path (Notes / … / section / Edit). <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>S</kbd> saves.
- **Covers:** the notes cover and chapter cover are edited through their settings files (title, description), from the cover's ✎ Edit slide.
- If the file changed on GitHub since you opened it, the save is refused rather than overwriting it; reload and redo the change.
- Notebooks aren't edited here: edit them in Jupyter and commit them.

To turn editing on, set these in Vercel (Production), then redeploy:

| Variable | |
| --- | --- |
| `ABHYASA_GITHUB_TOKEN` | A [fine-grained token](https://github.com/settings/personal-access-tokens/new): **Repository access** → only this repository; **Permissions** → **Contents: Read and write**. Without it, the editing controls don't appear. |
| `ABHYASA_EDITOR_PASSCODE` | Recommended. A second passcode, asked for once per browser before saving, so the reading passcode can be shared without letting others edit. |
| `ABHYASA_GITHUB_REPO`, `ABHYASA_GITHUB_BRANCH` | Optional; default `shashankbl/ABHYASA` and `main`. |

## Prompts for Claude

To ask Claude for something inside a note, put an `agent` block where the result should go (in the editor, **+ AI prompt** inserts one):

````markdown
```agent
Add an interactive word cloud of Language AI tasks; hovering a word shows what it means.
```
````

- **Readers never see it:** the block shows (dashed, labelled **AI prompt**) only in edit mode and in the editor's preview, and it's left out of downloads.
- **It's acted on when you save.** Every push to `main` that touches `content/` starts the GitHub Action [`.github/workflows/agent-prompts.yml`](.github/workflows/agent-prompts.yml). If any note holds an `agent` block, the Action:
  1. runs Claude Code, which does what each block asks, in the note's voice and with the conventions in [`CLAUDE.md`](CLAUDE.md), and removes the block;
  2. checks the site still builds;
  3. commits the notes under the name of whoever saved, with Claude as co-author.

  Vercel then redeploys, and the result shows a few minutes after you save. You can watch or rerun it under the repository's **Actions** tab ("Agent instructions").
- **Signing in to Anthropic needs no stored key.** The Action uses [workload identity federation](https://platform.claude.com/docs/en/manage-claude/workload-identity-federation): GitHub's own token for the run is exchanged for a short-lived Anthropic access token. The federation rule, organization, service account and workspace IDs are in the workflow; they're identifiers, not secrets. The rule's claims must match this workflow: repository, `refs/heads/main`, and `workflow_ref` …`/agent-prompts.yml@refs/heads/main`. If the exchange fails, a repository secret `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN` is used instead.

## Adding a notebook

Drop the `.ipynb` into a chapter folder. To pair it with a document, give it the same name (`gradient-descent` for both). For more notebooks in the same section, add a name after a dot: `gradient-descent.momentum.ipynb`. **Save it with its outputs**: the site shows the notebook as it was saved and never runs it.

- **Title:** taken from `metadata.abhyasa.title`, else `metadata.title`, else the first `# Heading` in the first Markdown cell, else the file name.
- **Author, description, date, tags, order:** optional, under `metadata.abhyasa`. Jupyter's own `metadata.authors` list also sets the author; without either, the default in [`lib/site.ts`](lib/site.ts) is used.

  ```json
  "metadata": {
    "abhyasa": { "author": "…", "description": "…", "date": "2026-12-16", "tags": ["optimization", "numpy"] }
  }
  ```

- **What's shown:** Markdown cells (with math, sidenotes and Mermaid fences), highlighted code with `[n]` prompts, stdout and stderr, tracebacks, images (on floating cards; inverted in dark mode), HTML tables such as pandas DataFrames, and Markdown or LaTeX outputs. Raw cells are skipped, and scripts in HTML outputs don't run.

---

## Configuration

Set these in **Vercel → Project → Settings → Environment Variables** for Production and Preview, and in `.env.local` for development (see [`.env.example`](.env.example)). Never commit them.

| Variable | Required | Purpose |
| --- | --- | --- |
| `ABHYASA_PASSCODE` | Yes | The passcode visitors must enter. Without it, nobody gets in. |
| `ABHYASA_COOKIE_SECRET` | Recommended | Extra secret mixed into the cookie signature. Generate one with `openssl rand -base64 32`. |
| `ABHYASA_GITHUB_TOKEN`, `ABHYASA_EDITOR_PASSCODE`, … | For editing | See [Editing on the site](#editing-on-the-site). |

**To revoke everyone's access**, change `ABHYASA_PASSCODE` or `ABHYASA_COOKIE_SECRET` and redeploy.

---

## Local development

Requires Node.js 20.9 or newer.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Set `ABHYASA_PASSCODE` in `.env.local`, then:

```bash
npm run dev
```

Open http://localhost:3000 and enter the passcode.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production build; renders every note, deck and download (the real test) |
| `npm start` | Serves the production build |
| `npm run lint` | ESLint |

## Deployment

`main` is the production branch: every push to it deploys the live site, and every other branch gets its own preview URL behind the same passcode.

### First deploy

1. In Vercel, choose **Add New… → Project** and import `shashankbl/ABHYASA`.
2. Leave the build settings as they are. [`vercel.json`](vercel.json) pins the framework to **Next.js**, and that wins over whatever the dashboard shows.
3. Before clicking **Deploy**, add the passcode under **Environment Variables** on the same screen (next section). If you deploy first, nobody can sign in until you add it and redeploy.
4. Click **Deploy**.

### Setting the passcode

**In the dashboard:** Project → **Settings** → **Environment Variables** → add:

| Key | Value | Environments |
| --- | --- | --- |
| `ABHYASA_PASSCODE` | the passcode you'll type to get in | Production, Preview |
| `ABHYASA_COOKIE_SECRET` | output of `openssl rand -base64 32` | Production, Preview |

Mark both as **Sensitive**, so their values can't be read back from the dashboard.

**Or with the Vercel CLI**, from the project folder (each command prompts for the value, so it stays out of your shell history):

```bash
npx vercel link
```

```bash
npx vercel env add ABHYASA_PASSCODE production
```

```bash
npx vercel env add ABHYASA_COOKIE_SECRET production
```

Repeat the last two with `preview` in place of `production`.

**Then redeploy.** A change to an environment variable reaches only new deployments: **Deployments** → the latest production deployment → **⋯** → **Redeploy**, or push to `main`.

### Changing the passcode

Edit `ABHYASA_PASSCODE` and redeploy. Because the cookie signature depends on it, everyone is signed out and needs the new passcode. To sign everyone out but keep the passcode, change `ABHYASA_COOKIE_SECRET` instead.

### Preview deployments

Vercel's **Deployment Protection** asks for a Vercel login on preview URLs by default, in front of ABHYASA's own passcode. That's harmless; turn it off under **Settings → Deployment Protection** if you want previews to show only the passcode page.

---

## Project layout

```text
ABHYASA/
├── .github/workflows/
│   └── agent-prompts.yml             # acts on agent blocks after each save (Claude Code)
├── app/
│   ├── (notes)/                      # everything behind the gate
│   │   ├── page.tsx                  # Notes: a grid of subject folders
│   │   ├── [subject]/page.tsx        # a subject: notes cover + first chapter's deck (or a collection)
│   │   ├── [subject]/[...slug]/      # a chapter's deck, or a notebook page (section addresses redirect)
│   │   ├── edit/                     # the editor and its save actions
│   │   └── help/                     # the user guide
│   ├── download/[subject]/[...slug]/ # .html / .ipynb downloads
│   ├── login/                        # sign-in page
│   └── api/{login,logout}/           # sets / clears the session cookie
├── components/
│   ├── chapter-deck.tsx              # a chapter as one deck: covers, overview, dividers, closing slide
│   ├── present-buttons.tsx           # Present / Full screen; starts the slides on the page
│   ├── side-menu.tsx                 # left menu: chapters (accordion), sections, sub-sections
│   ├── section-links.tsx             # section and notebook icons
│   ├── note-editor.tsx, edit-crumbs.tsx
│   ├── notebook-view.tsx             # renders a saved .ipynb
│   └── page-frame.tsx, mermaid-diagram.tsx, p5-sketch.tsx, …
├── content/                          # the notes, one folder per subject
├── docs/
│   ├── user-guide.md                 # the in-app guide
│   └── screenshots/
├── lib/
│   ├── slides.ts                     # cuts a page into 16:9 slides; page, window and full-screen modes
│   ├── slide-source.ts               # cuts the Markdown at the same places, for slide-level editing
│   ├── content.ts                    # finds subjects, chapters and sections on disk; numbering; links
│   ├── academic.ts                   # figures, tables, environments, citations, lettered lists
│   ├── mdx.tsx, export.ts            # renders notes on the site / as standalone HTML
│   ├── markdown-plugins.ts, sidenotes.ts, toc.ts, highlight.ts
│   ├── auth.ts, editor.ts            # passcode cookies; GitHub saves
│   └── site.ts, theme.ts, mermaid-theme.ts, fonts.ts, modified.ts
├── styles/prose.css                  # paper, type, slides, figure cards; shared with downloads
├── proxy.ts                          # the passcode gate
├── CLAUDE.md                         # how the code works, for Claude Code
└── vercel.json                       # pins the Vercel framework preset to Next.js
```

## Troubleshooting

- **`No Output Directory named "public" found`** on Vercel: the project's Framework Preset is **Other**. `vercel.json` overrides it; to tidy the dashboard too, set **Settings → Build and Deployment → Framework Preset** to **Next.js**.
- **Signed out right after entering the passcode, or "no passcode set":** the environment variables are missing for that environment, or were added after the deployment was built. Add them and redeploy.
- **An agent block wasn't acted on:** open **Actions → Agent instructions** in GitHub. "Workload identity exchange refused" means the federation rule's claims don't match the run (its summary lists the run's claims; the Console's authentication history shows which claim failed).
- **`npm warn Unknown env config "cache-dir"`** in the Vercel build log comes from Vercel's build machine and is harmless.

## Known quirks

- An unknown address shows the "not found" page with HTTP status `200`, not `404`: with Cache Components the page shell is streamed before the lookup finishes. Nothing is exposed.
- p5.js asks for optional translation files (`en-US.json`) and logs a `404` in the browser console when they're missing. Sketches are unaffected.

---

## License

[MIT](LICENSE) © 2026 Shashank Bangalore Lakshman
