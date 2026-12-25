# ABHYASA

> **अभ्यास** (*abhyāsa*): Sanskrit for "steady practice", the repeated effort that turns what you've studied into what you understand.

Shashank's study notes, kept as a small website titled **Abhyasa** and organized by subject. ABHYASA holds two kinds of material:

- **Interactive documents** (`.mdx` / `.md`): explainers with live [Mermaid](https://mermaid.js.org) diagrams, [p5.js](https://p5js.org) sketches, KaTeX math and highlighted code. Each one opens **as slides** (on the page, in the window or full screen, editable slide by slide) and **downloaded as a single, self-contained HTML file** and hosted anywhere.
- **Jupyter notebooks** (`.ipynb`): shown as readable pages with code, tables, plots and errors as they were saved, and downloadable as the original notebook.

The site is a [Next.js](https://nextjs.org) 16 app hosted on **Vercel**. A **passcode** keeps it private, and that passcode lives in a Vercel environment variable, never in the code.

It's laid out like **Edward Tufte's handouts** ([Tufte CSS](https://edwardtufte.github.io/tufte-css/)), tuned for engineering notes:
- **Paper and type:** the Lato sans-serif typeface, bold section headings, and almost no colour.
- **Light by default:** Tufte's off-white paper; a sun/moon button in the top-right corner switches to dark and back. The browser remembers the choice, and diagrams, code, sketches and plots all follow it.
- **Margin:** sidenotes sit in the right margin beside the lines they explain.
- **Engineering touches:**
  - Sections are numbered (1, 1.1, …).
  - Code is set in JetBrains Mono, with its language labelled.
  - Tables use booktabs rules and tabular figures.
  - A single blue marks where you are and what you can act on.

The page is 90% of the window wide. A note has three columns: contents on the left, the text in the centre and sidenotes on the right. An address bar across the top shows where you are. The sign-in page, where every visit starts, has two columns: the name, the subtitle "Deep Study Knowledge Base" and the line *विद्याधनं सर्वधनप्रधानम्* ("The wealth of knowledge is the supreme wealth", Chanakya Neeti) on the left, and the passcode on the right.

| Interactive document | Notebook | Downloaded HTML |
| --- | --- | --- |
| ![An interactive document: contents menu on the left, text with a Mermaid flowchart, math, a table and a p5 sketch in the centre, sidenotes in the right margin](docs/screenshots/document.jpg) | ![A notebook page with highlighted code, a pandas table and a matplotlib figure](docs/screenshots/notebook.jpg) | ![The same document opened as a standalone HTML file](docs/screenshots/download-standalone.jpg) |

---

## How it fits together

Think of ABHYASA as a **private reading room**. The subjects are the shelves and the notes are the books. Vercel is the building. The passcode is the keypad on the front door: anyone can walk up to the door, but only someone who knows the code gets in. The code itself sits in a sealed envelope that only the building manager holds (the environment variable), not taped to the door (the repository). The **Download HTML** button is the photocopier: it makes a complete copy of one document that you can take out of the building and pin up anywhere.

```mermaid
flowchart LR
    V([Visitor]) -->|any request| P{proxy.ts<br/>valid session cookie?}
    P -->|no| L[Login page]
    L -->|POST passcode| A[api/login<br/>compare with ABHYASA_PASSCODE]
    A -->|match: set signed cookie| P
    A -->|no match| L
    P -->|yes| R[Notes]
    R --> S["/subject<br/>subject page"]
    R --> N["/subject/note<br/>document or notebook"]
    R --> D["/download/subject/note<br/>.html or .ipynb"]
```

### The passcode gate

1. Every request passes through `proxy.ts` (Next.js 16's name for middleware) before any page is rendered or served from cache. Only `/login`, `/api/login`, `/api/logout` and the framework's static bundles are open.
2. Without a valid session cookie, a page request is redirected to `/login?next=<where you were going>`. Any other request gets `401`.
3. `/api/login` compares the submitted passcode with `ABHYASA_PASSCODE` in constant time. A wrong guess waits ¾ s before answering.
4. A correct passcode sets an `HttpOnly`, `Secure`, `SameSite=Lax` cookie that lasts 30 days, signed with HMAC-SHA-256. The signing key is derived from **both** `ABHYASA_COOKIE_SECRET` and `ABHYASA_PASSCODE`, so **changing either one signs everyone out**.
5. If `ABHYASA_PASSCODE` isn't set, nobody gets in (the site fails closed) and the login page says why.

The passcode never reaches the browser. Every response also carries `X-Robots-Tag: noindex, nofollow`.

### How a note becomes a page

```mermaid
flowchart TD
    F["content/subject/…/note.mdx"] --> M[MDX + GFM + math<br/>KaTeX · Shiki]
    M --> W[Site page<br/>Mermaid and p5 as React components]
    M --> H[Download<br/>one .html file, scripts from jsDelivr]
    NB["content/subject/…/note.ipynb"] --> V[Notebook view<br/>cells rendered, nothing executed]
    NB --> O[Download<br/>original .ipynb]
```

Pages and downloads are built once at `next build` (with Cache Components and `"use cache"`), so they're served as static files behind the gate.

---

## Organizing notes: subjects, chapters and sections

Each subject reads like a book. Every top-level folder in `content/` is a **subject**, each folder inside a subject is a **chapter**, and each note is a **section**. A section can have a **document** and any number of **notebooks**: give them the same file name and they become one section. Extra notebooks add a name after a dot (`gradient-descent.momentum.ipynb`).

```text
content/
└── machine-learning/                            → /machine-learning
    ├── _subject.yml                               (optional: title, description, order)
    └── optimization/                              Chapter 1
        ├── _chapter.yml                           (optional: title, order)
        ├── gradient-descent.mdx                 → /machine-learning/optimization/gradient-descent           (1.1, document)
        ├── gradient-descent.ipynb               → /machine-learning/optimization/gradient-descent/notebook  (1.1, notebook)
        └── gradient-descent.momentum.ipynb      → …/gradient-descent/notebook/momentum                       (1.1, second notebook)
```

- The home page, **Notes**, shows the subjects as a grid of large folder icons, each with its name and the date it was last modified. A **Sort** switch shows them by **Categories** (the default) or by **Name**; the browser remembers the choice. The page has no contents menu, since the folders are the contents.
- **Categories** group the subjects into six titled rows (Mathematics and Science; Computing; AI and Machine Learning; AI in Practice; Humanities, Business and Life; Research), set in [`content/_categories.yml`](content/_categories.yml): each category has a title, a short description, and its subjects in order. A subject in no category is shown last, under "Other". To regroup, edit that file; each name is a folder in `content/`.
- A subject's page lists its chapters in order ("Chapter 1 · Optimization"), each with a numbered list of sections (1.1, 1.2, …). Next to each section title are icons: a page for its **document** and one notebook icon per **notebook** (hover for the notebook's title); a missing document or notebook is shown greyed. The left menu numbers chapters and sections the same way.
- The left menu shows only the subject you're in: its chapters and sections, with the headings of the note you're reading under its section. A subject's page has no right-hand margin, so its table of contents uses the full width.
- **Order:** chapters follow `order:` in their `_chapter.yml`, then title. Sections follow `order:` in the document's frontmatter (or `metadata.abhyasa.order` in a notebook-only section), then title. A section takes its title, description and order from its document when it has one.
- A section's address shows its document, or its first notebook if it has no document; `…/notebook` shows its main notebook and `…/notebook/<name>` the notebook `<section>.<name>.ipynb`. Notebooks are listed main one first, then by `order` and title. "notebook" therefore can't be a note's or folder's name.
- **Collections** group related subjects, like a shelf of books: a folder with a `_group.yml` (title, description, and `subjects:` for their order) whose own folders are subjects, e.g. `content/mathematics-for-ml/calculus/`. A collection shows on the Notes page as a blue, stacked folder with its subject count, and opens to its own page of subjects. Its subjects keep short addresses (`/calculus`), and the address bar reads Notes / Mathematics for ML / Calculus. In `content/_categories.yml`, list the collection rather than its subjects.
- Notes placed directly in a subject folder are sections without a chapter, listed first.
- A chapter can have its own text, not part of any section: put it in `_intro.mdx` (or `_intro.md`) in the chapter folder. It appears under the chapter's heading on the subject page, with math, diagrams and sidenotes as in notes. In edit mode, each chapter has an **Edit introduction** or **+ Add introduction** link.
- A chapter can be added before it has any notes: a folder with just a `_chapter.yml` shows as that chapter, with "No sections yet".
- "Modified" is the date of the last git commit that touched the folder. Vercel clones only recent history, so for a folder untouched in a while the date can be missing from that history. The site then shows the newest `date` among the folder's notes. For exact dates on Vercel, set the environment variable `VERCEL_DEEP_CLONE=true`, which makes Vercel clone the full history.
- `_subject.yml` is optional. Without it the title comes from the folder name (`machine-learning` → "Machine learning").

  ```yaml
  title: Machine Learning
  description: Optimization, models and the maths underneath them.
  order: 1 # lower comes first; subjects without an order sort by title
  ```

- Files and folders whose names start with `.` or `_` are skipped. Use `_drafts/` for work in progress; Jupyter's `.ipynb_checkpoints/` is ignored automatically.
- `api`, `login`, `download`, `edit` and `help` can't be subject names, because the app uses those paths.
- A document can't be both `.mdx` and `.md` (for example `attention.mdx` and `attention.md` in one folder), since they'd share a URL. The build stops and names both.

---

## Writing an interactive document

Create `content/<subject>/<chapter>/<name>.mdx`. Frontmatter is optional; without a `title`, a leading `# Heading` is used.

````mdx
---
title: Gradient descent
author: Shashank Bangalore Lakshman # optional; this name is the default
description: Finding the bottom of a valley by feel, one step at a time.
date: 2026-12-16
tags: [optimization, calculus]
order: 1 # optional; its position in the chapter
---

Gradient descent is old.[^cauchy] Inline math $\eta > 0$, display math:

$$
\theta_{t+1} = \theta_t - \eta \, \nabla L(\theta_t)
$$

```mermaid
flowchart LR
    A[Guess] --> B[Measure slope] --> C[Step downhill] --> B
```

```p5
// The fence body receives `p` (the sketch, in instance mode) and `width` (px available).
p.setup = () => p.createCanvas(width, 200);
p.draw = () => {
  p.background(245);
  p.circle(p.mouseX, p.mouseY, 24);
};
```

```python
theta = theta - lr * grad(theta)  # highlighted with Shiki
```

[^cauchy]: Cauchy described it in 1847. This note appears in the right margin.
````

| Feature | How to write it |
| --- | --- |
| Sidenotes | Markdown footnotes: `text[^name]` and, anywhere in the file, `[^name]: the note`. Each one is numbered and written in the right margin beside its line; on a phone, tapping the number opens it under the line. Keep them to a paragraph or two of plain text. |
| Author | `author:` in the frontmatter, shown under the title. Without it, the default in [`lib/site.ts`](lib/site.ts) is used. |
| Diagrams | A fenced block tagged `mermaid`, drawn with thin black lines and Lato labels. |
| Sketches | A fenced block tagged `p5`, written as a function body using `p`, `width` and `theme`. `theme` holds the page's colours as `[r, g, b]`: `theme.paper`, `theme.ink`, `theme.soft`, `theme.accent`, plus `theme.dark`. It updates when the reader switches themes, so read it inside `draw()`, as in `p.background(...theme.paper)`. Errors are shown under the sketch. |
| Math | `$inline$` and `$$display$$` (display delimiters on their own lines), rendered by KaTeX. |
| Code | Fenced blocks with a language (`python`, `ts`, `bash`, `sql`, `rust`, `cpp`, `verilog`, …). |
| Sections | `##` and `###` headings are numbered automatically (1, 1.1, …) and listed, with the same numbers, under the note in the left menu. |
| Tables, task lists, strikethrough | GitHub-flavoured Markdown. |
| JSX and `{expressions}` | Allowed in `.mdx`. Use `.md` for plain Markdown, where `<` and `{` are just text. |

The sample note at [`content/machine-learning/optimization/gradient-descent.mdx`](content/machine-learning/optimization/gradient-descent.mdx) uses all of these.

### Downloading a document as standalone HTML

Each document page has a **Download HTML** button, served from `/download/<subject>/<chapter>/<section>`. The file:

- has the same layout: numbered contents on the left, text in the centre, sidenotes in the margin, author under the title;
- contains the text, highlighted code, rendered math and the styles, inlined;
- loads the Lato and JetBrains Mono typefaces, Mermaid, p5.js and the KaTeX stylesheet from [jsDelivr](https://www.jsdelivr.com), pinned to the exact versions the site runs, and only the scripts the note uses;
- works opened from disk, or uploaded as-is to GitHub Pages, S3, Netlify or any static host.

In a download, plain HTML tags in MDX (`<details>`, `<div className="…">`) are kept, custom components keep only their children, and `{expressions}` and `import`/`export` lines are dropped.

## Academic typesetting

Notes are set like a paper: Source Serif 4 for the text (Lato stays for menus and labels), justified and hyphenated, indented paragraphs, old-style numerals, the description as an **Abstract**, and a **Cite as** line at the end. In the text you can write numbered figures (every diagram, sketch and image is "Figure N."; a `Figure: …` paragraph after it adds a caption), tables (`Table: …` before a table), definitions and theorems (`> **Definition** (Name). …`), lettered lists (`(a) …`, `a. …` lines), pointers to other notes in the margin (a paragraph starting `More in …`, `More on …` or `See also …` gets a bulb icon) and citations (`[@key]`, resolved from a `## References` list of `- [@key] …` entries); display equations are numbered automatically. The user guide has the full table; [`lib/academic.ts`](lib/academic.ts) does the work.

## User guide

The **?** button in the header opens the user guide, a tour of reading, sorting, editing, chapter introductions and AI prompts. Its text is [`docs/user-guide.md`](docs/user-guide.md).

## Editing on the site

Documents (`.mdx`, `.md`) can be edited from the deployed site. The site can't change its own files, so **Save** commits the file to GitHub, and Vercel then rebuilds `main`: the page shows the change a minute or two later.

```mermaid
flowchart LR
    A["Edit on /edit"] --> B["Save: a commit to main"]
    B --> C["Vercel rebuilds"]
    C --> D["Page updated"]
```

- An **Edit** button in the header (beside the theme switch and **Sign out**) switches between **view mode** and **edit mode**; the browser remembers which. In view mode the editing controls are hidden. In edit mode they appear: a pencil beside each document on a subject page, **Edit** in a note's margin, and **+ Section** and **+ Chapter** buttons side by side at the top of the left menu.
- **Edit** (or the pencil) opens a document's source beside a live preview, drawn by the same renderer as the site (diagrams, sketches, math and sidenotes included). <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>S</kbd> saves.
- **+ Section** and **+ Chapter**, at the top of the left menu, start a new document from a template; its file name follows the title unless you change it. A new section starts in the chapter you're reading (or the subject's last chapter); the editor has a chapter menu to put it elsewhere.
- If the note changed on GitHub since you opened it, the save is refused rather than overwriting it; reload and redo the change.
- Notebooks aren't edited here: edit them in Jupyter and commit them.

To turn it on, set these in Vercel (Production), then redeploy:

| Variable | |
| --- | --- |
| `ABHYASA_GITHUB_TOKEN` | A [fine-grained token](https://github.com/settings/personal-access-tokens/new): **Repository access** → only this repository; **Permissions** → **Contents: Read and write**. Without it, the Edit links don't appear. |
| `ABHYASA_EDITOR_PASSCODE` | Recommended. A second passcode, asked for once per browser before saving, so the reading passcode can be shared without letting others edit. Without it, anyone signed in can edit. |
| `ABHYASA_GITHUB_REPO`, `ABHYASA_GITHUB_BRANCH` | Optional; default `shashankbl/ABHYASA` and `main`. |

## Prompts for an AI code editor

To leave instructions for an AI code editor (such as Claude Code) inside a note, put them in an `agent` block where the result should go:

````markdown
```agent
Add an interactive p5 sketch here: a ball rolling down the loss curve,
with a slider for the learning rate.
```
````

- Readers don't see it: the block shows (dashed, labelled **AI prompt**) only in edit mode and in the editor's preview, and it's left out of downloads.
- In the editor, **+ AI prompt** inserts one at the cursor.
- Later, ask the code editor to "work on the AI prompts in the notes". [`CLAUDE.md`](CLAUDE.md) tells it how to find them, what conventions to follow (p5, Mermaid, math, sidenotes), and to replace each prompt with its result.

## Adding a notebook

Drop the `.ipynb` into a chapter folder. To pair it with a document, give it the same name (`gradient-descent.mdx` and `gradient-descent.ipynb`). For more notebooks in the same section, add a name after a dot: `gradient-descent.momentum.ipynb`. **Save it with its outputs**: the site shows the notebook as it was saved and never runs it.

- **Title:** taken from `metadata.abhyasa.title`, else `metadata.title`, else the first `# Heading` in the first Markdown cell, else the file name.
- **Author, description, date, tags, order:** optional, under `metadata.abhyasa`. Jupyter's own `metadata.authors` list also sets the author; without either, the default in [`lib/site.ts`](lib/site.ts) is used.

  ```json
  "metadata": {
    "abhyasa": { "author": "…", "description": "…", "date": "2026-12-16", "tags": ["optimization", "numpy"] }
  }
  ```

  In JupyterLab, edit these under **Property Inspector → Advanced Tools → Notebook metadata**.
- **What's shown:** Markdown cells (with math, sidenotes, Mermaid fences and pasted image attachments), highlighted code with `[n]` prompts, stdout and stderr, tracebacks, PNG/JPEG/SVG images, HTML tables (such as pandas DataFrames), and Markdown or LaTeX outputs. Raw cells are skipped. Scripts inside HTML outputs don't run, so interactive widgets such as Plotly charts need a static image saved alongside them.
- **Download:** the button returns the original `.ipynb`, from `/download/<subject>/<chapter>/<section>/notebook` (or `…/notebook/<name>`), under its own file name.

---

## Configuration

Set these in **Vercel → Project → Settings → Environment Variables** for Production and Preview, and in `.env.local` for development (see [`.env.example`](.env.example)). Never commit them.

| Variable | Required | Purpose |
| --- | --- | --- |
| `ABHYASA_PASSCODE` | Yes | The passcode visitors must enter. Without it, nobody gets in. |
| `ABHYASA_COOKIE_SECRET` | Recommended | Extra secret mixed into the cookie signature. Generate one with `openssl rand -base64 32`. |

**To revoke everyone's access**, change either variable and redeploy.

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
| `npm run build` | Production build; renders every note and download |
| `npm start` | Serves the production build |
| `npm run lint` | ESLint |

## Deployment

`main` is the production branch: every push to it deploys the live site, and every other branch gets its own preview URL behind the same passcode.

### First deploy

1. In Vercel, choose **Add New… → Project** and import `shashankbl/ABHYASA`.
2. Leave the build settings as they are. [`vercel.json`](vercel.json) pins the framework to **Next.js**, the build command to `next build` and the output to `.next`, and those win over whatever the dashboard shows.
3. Before clicking **Deploy**, open **Environment Variables** on the same screen and add the passcode (next section). If you deploy first, the site works but nobody can sign in until you add it and redeploy.
4. Click **Deploy**.

### Setting the passcode

**In the dashboard:** Project → **Settings** → **Environment Variables** → add:

| Key | Value | Environments |
| --- | --- | --- |
| `ABHYASA_PASSCODE` | the passcode you'll type to get in | Production, Preview |
| `ABHYASA_COOKIE_SECRET` | output of `openssl rand -base64 32` | Production, Preview |

Mark both as **Sensitive**, so their values can't be read back from the dashboard. You can use a different passcode for Preview than for Production.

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

Edit `ABHYASA_PASSCODE` in **Settings → Environment Variables** and redeploy. Because the cookie signature depends on the passcode, every open session is signed out and everyone needs the new passcode. To sign everyone out but keep the same passcode, change `ABHYASA_COOKIE_SECRET` instead.

### Preview deployments

Vercel's **Deployment Protection** asks for a Vercel login on preview URLs by default, in front of ABHYASA's own passcode. That's harmless; turn it off under **Settings → Deployment Protection** if you want previews to show only the passcode page.

---

## Project layout

```text
ABHYASA/
├── app/
│   ├── (notes)/                      # everything behind the gate
│   │   ├── page.tsx                  # home (Notes): a grid of subject folders, with modified dates
│   │   ├── [subject]/page.tsx        # one subject: chapters and their numbered sections
│   │   └── [subject]/[...slug]/      # one note (document or notebook)
│   ├── download/[subject]/[...slug]/ # .html / .ipynb downloads
│   ├── login/                        # landing page: identity and passcode, two columns
│   └── api/{login,logout}/           # sets / clears the session cookie
├── components/
│   ├── page-frame.tsx                # address bar + the three columns
│   ├── side-menu.tsx                 # left column: the open subject's chapters, sections and headings
│   ├── notebook-view.tsx             # renders a saved .ipynb
│   └── mermaid-diagram.tsx, p5-sketch.tsx, copy-link.tsx
├── content/                          # the notes, one folder per subject
├── lib/
│   ├── site.ts                       # site title and default author
│   ├── theme.ts                      # light/dark: default, storage, sketch palettes
│   ├── modified.ts                   # a folder's modified date (git, then note dates)
│   ├── auth.ts                       # passcode check and signed cookies
│   ├── content.ts                    # finds subjects and notes on disk
│   ├── mdx.tsx                       # renders notes on the site
│   ├── export.ts                     # builds standalone HTML downloads
│   ├── markdown-plugins.ts           # shared remark/rehype plugins
│   ├── sidenotes.ts                  # footnotes → margin sidenotes
│   ├── toc.ts                        # section headings for the menu
│   ├── highlight.ts                  # Shiki syntax highlighting
│   ├── fonts.ts                      # typefaces for downloads (jsDelivr)
│   └── mermaid-theme.ts              # Mermaid colours, matching the page
├── styles/prose.css                  # paper, type, margin layout; shared with downloads
├── proxy.ts                          # the passcode gate
├── next.config.ts
└── vercel.json                       # pins the Vercel framework preset to Next.js
```

## Troubleshooting a Vercel build

- **`No Output Directory named "public" found after the Build completed`:** Vercel built the app as a static site instead of a Next.js app. That happens when the project's Framework Preset is **Other**, typically because it was imported before the app existed on `main`. `vercel.json` now overrides it; to tidy the dashboard too, set **Settings → Build and Deployment → Framework Preset** to **Next.js** and turn off any **Output Directory** override.
- **Signed out right after entering the passcode, or "no passcode set":** the environment variables are missing for that environment (Production or Preview), or were added after the deployment was built. Add them and redeploy.
- **`npm warn Unknown env config "cache-dir"`** in the build log comes from Vercel's build machine, not this project, and is harmless.

## Known quirks

- An unknown note URL shows the "not found" page but with HTTP status `200`, not `404`. With Cache Components the page shell is streamed before the note lookup finishes. Nothing is exposed.
- p5.js asks for optional translation files of its error messages (`en-US.json`) and logs a `404` in the browser console when they're missing. It falls back to English; sketches are unaffected.

---

## License

[MIT](LICENSE) © 2026 Shashank Bangalore Lakshman
