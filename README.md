# ABHYASA

> **अभ्यास** (*abhyāsa*): Sanskrit for "steady practice", the repeated effort that turns what you've studied into what you understand.

Shashank's study notes, kept as a small website and organized by subject. ABHYASA holds two kinds of material:

- **Interactive documents** (`.mdx` / `.md`): explainers with live [Mermaid](https://mermaid.js.org) diagrams, [p5.js](https://p5js.org) sketches, KaTeX math and highlighted code. Each one can be **downloaded as a single, self-contained HTML file** and hosted anywhere.
- **Jupyter notebooks** (`.ipynb`): shown as readable pages with code, tables, plots and errors as they were saved, and downloadable as the original notebook.

The site is a [Next.js](https://nextjs.org) 16 app hosted on **Vercel**. A **passcode** keeps it private, and that passcode lives in a Vercel environment variable, never in the code.

| Interactive document | Notebook | Downloaded HTML (dark mode) |
| --- | --- | --- |
| ![An interactive document with a Mermaid flowchart, math, a table and a p5 sketch](docs/screenshots/document.png) | ![A notebook page with highlighted code, a pandas table and a matplotlib figure](docs/screenshots/notebook.png) | ![The same document opened as a standalone HTML file in dark mode](docs/screenshots/download-standalone-dark.png) |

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

## Organizing notes by subject

Every top-level folder in `content/` is a **subject**. Inside a subject, documents and notebooks sit side by side, and sub-folders become **topics**, as deep as you like. The URL follows the path:

```text
content/
└── machine-learning/                          → /machine-learning
    ├── _subject.yml                             (optional: title, description, order)
    └── optimization/                            (topic)
        ├── gradient-descent.mdx               → /machine-learning/optimization/gradient-descent
        └── linear-regression.ipynb            → /machine-learning/optimization/linear-regression
```

- The home page lists subjects, and each subject page lists its notes grouped by topic.
- `_subject.yml` is optional. Without it the title comes from the folder name (`machine-learning` → "Machine learning").

  ```yaml
  title: Machine Learning
  description: Optimization, models and the maths underneath them.
  order: 1 # lower comes first; subjects without an order sort by title
  ```

- Files and folders whose names start with `.` or `_` are skipped. Use `_drafts/` for work in progress; Jupyter's `.ipynb_checkpoints/` is ignored automatically.
- `api`, `login` and `download` can't be subject names, because the app uses those paths.
- Two notes can't share a URL (for example `attention.mdx` and `attention.ipynb` in the same folder). The build stops and names both.

---

## Writing an interactive document

Create `content/<subject>/<topic>/<name>.mdx`. Frontmatter is optional; without a `title`, a leading `# Heading` is used.

````mdx
---
title: Gradient descent
description: Finding the bottom of a valley by feel, one step at a time.
date: 2026-12-16
tags: [optimization, calculus]
---

Inline math $\eta > 0$, display math:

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
````

| Feature | How to write it |
| --- | --- |
| Diagrams | A fenced block tagged `mermaid`. It follows light and dark mode. |
| Sketches | A fenced block tagged `p5`, written as a function body using `p` and `width`. Errors are shown under the sketch. |
| Math | `$inline$` and `$$display$$` (display delimiters on their own lines), rendered by KaTeX. |
| Code | Fenced blocks with a language (`python`, `ts`, `bash`, `sql`, `rust`, `cpp`, `verilog`, …). |
| Tables, task lists, strikethrough | GitHub-flavoured Markdown. |
| JSX and `{expressions}` | Allowed in `.mdx`. Use `.md` for plain Markdown, where `<` and `{` are just text. |

The sample note at [`content/machine-learning/optimization/gradient-descent.mdx`](content/machine-learning/optimization/gradient-descent.mdx) uses all of these.

### Downloading a document as standalone HTML

Each document page has a **Download HTML** button, served from `/download/<subject>/<note>`. The file:

- contains the text, highlighted code, rendered math and the note styles, inlined;
- loads Mermaid, p5.js and the KaTeX stylesheet from [jsDelivr](https://www.jsdelivr.com), pinned to the exact versions the site runs, and only the ones the note uses;
- follows the reader's light or dark mode;
- works opened from disk, or uploaded as-is to GitHub Pages, S3, Netlify or any static host.

In a download, plain HTML tags in MDX (`<details>`, `<div className="…">`) are kept, custom components keep only their children, and `{expressions}` and `import`/`export` lines are dropped.

## Adding a notebook

Drop the `.ipynb` into a subject folder. **Save it with its outputs**: the site shows the notebook as it was saved and never runs it.

- **Title:** taken from `metadata.abhyasa.title`, else `metadata.title`, else the first `# Heading` in the first Markdown cell, else the file name.
- **Description, date, tags:** optional, under `metadata.abhyasa`:

  ```json
  "metadata": {
    "abhyasa": { "description": "…", "date": "2026-12-16", "tags": ["optimization", "numpy"] }
  }
  ```

  In JupyterLab, edit these under **Property Inspector → Advanced Tools → Notebook metadata**.
- **What's shown:** Markdown cells (with math, Mermaid fences and pasted image attachments), highlighted code with `[n]` prompts, stdout and stderr, tracebacks, PNG/JPEG/SVG images, HTML tables (such as pandas DataFrames), and Markdown or LaTeX outputs. Raw cells are skipped. Scripts inside HTML outputs don't run, so interactive widgets such as Plotly charts need a static image saved alongside them.
- **Download:** the button returns the original `.ipynb`.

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

1. Import the repository into Vercel. It detects Next.js; no build settings are needed.
2. Add the environment variables above for **Production** and **Preview**.
3. Push to `main` and Vercel deploys. Other branches get their own preview URLs, behind the same passcode.

---

## Project layout

```text
ABHYASA/
├── app/
│   ├── (notes)/                      # everything behind the gate
│   │   ├── page.tsx                  # home: subjects
│   │   ├── [subject]/page.tsx        # one subject, notes grouped by topic
│   │   └── [subject]/[...slug]/      # one note (document or notebook)
│   ├── download/[subject]/[...slug]/ # .html / .ipynb downloads
│   ├── login/                        # passcode page
│   └── api/{login,logout}/           # sets / clears the session cookie
├── components/                       # Mermaid, p5 and notebook views
├── content/                          # the notes, one folder per subject
├── lib/
│   ├── auth.ts                       # passcode check and signed cookies
│   ├── content.ts                    # finds subjects and notes on disk
│   ├── mdx.tsx                       # renders notes on the site
│   ├── export.ts                     # builds standalone HTML downloads
│   ├── markdown-plugins.ts           # shared remark/rehype plugins
│   └── highlight.ts                  # Shiki syntax highlighting
├── styles/prose.css                  # note typography, shared with downloads
├── proxy.ts                          # the passcode gate
└── next.config.ts
```

## Known quirks

- An unknown note URL shows the "not found" page but with HTTP status `200`, not `404`. With Cache Components the page shell is streamed before the note lookup finishes. Nothing is exposed.
- p5.js asks for optional translation files of its error messages (`en-US.json`) and logs a `404` in the browser console when they're missing. It falls back to English; sketches are unaffected.

---

## License

[MIT](LICENSE) © 2026 Shashank Bangalore Lakshman
