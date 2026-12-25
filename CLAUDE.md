@AGENTS.md

# ABHYASA

Shashank's private study notes: a Next.js 16 app (App Router, Cache Components, TypeScript) on Vercel, behind a passcode. Notes are files in `content/`; there is no database and no CMS.

## Commands

- `npm run dev`: dev server on :3000. Needs `ABHYASA_PASSCODE` in `.env.local` (copy `.env.example`), or nobody can sign in.
- `npm run build`: production build. It renders every note and every download, so it is the real test: a broken note, a duplicate URL or a Cache Components violation fails here.
- `npm run lint`: ESLint 9 (flat config). Stay on 9: `eslint-config-next`'s plugins don't support 10.
- There is no unit-test suite. Verify changes with build + lint, then look at the pages in a browser (`npm start` with `ABHYASA_PASSCODE` set; sign in at `/login`).

## Next.js 16 specifics that bite

Read `node_modules/next/dist/docs/` before using an API you remember from older versions.

- Middleware is `proxy.ts` (Node runtime). It is the passcode gate for every route except `/login`, `/api/login`, `/api/logout`, `/_next/static`, `favicon.ico`, `icon.svg`, `apple-icon.png` (the site icons in `app/`: an open book under a lamp's flame), `robots.txt`.
- `cacheComponents: true`: async work in a page must be in a `"use cache"` function with `cacheLife("max")` (see `NoteBody` and `getHeadings` in `app/(notes)/[subject]/[...slug]/page.tsx`). Arguments of a cached function are its cache key, so pass plain strings, never components or functions.
- `generateStaticParams` must return at least one entry, so `content/` must always contain at least one note.
- Route handlers can't import `react-dom/server` (the build refuses). That's why downloads are built with unified, not React.
- `notFound()` on a streamed page answers with status 200 (the shell is already sent). Known and accepted.

## Content model (`lib/content.ts`)

- A subject is a book: `content/<subject>/<chapter>/<section>.{mdx,md,ipynb}`. Top-level folders are subjects, their folders are chapters (`_chapter.yml`: title, order; a chapter folder with only `_chapter.yml` is listed as "No sections yet"; `_intro.mdx`/`.md` in a chapter folder is the chapter's own text, not a section, rendered under its heading on the subject page by `readChapterIntro`, and editable at `content/<subject>/<chapter>/_intro.mdx`), and each file is a section. A same-named document and notebooks are one section (`listChapters`/`getSection` in `lib/content.ts`): the document is at `/<subject>/<chapter>/<section>`, the main notebook `<section>.ipynb` at `…/<section>/notebook` (`NOTEBOOK_SEGMENT`), and extra notebooks `<section>.<name>.ipynb` at `…/<section>/notebook/<name>` (`variant`). `Section.notebooks` is a list, main one first. A section without a document renders its first notebook at the section address. "notebook" can't be a note's or folder's name. Section order is `order:` (frontmatter or `metadata.abhyasa.order`), then title; a section takes title, description and order from its document. `notePaths()` lists every page and download URL for `generateStaticParams`. Pages that look a note up must pass the URL path, not `note.slug`, or `…/notebook` would render the document. The left menu (`SideMenu`) shows only the open subject: its chapters and sections, and on a note page the current section's headings under it. The subject page has no right-hand margin; its table of contents takes the full width. Section links are icons (`components/section-links.tsx`).
- Collections ("super-notes"): a top-level folder with `_group.yml` (title, description, `subjects:` order) holds subjects as its folders, e.g. `content/mathematics-for-ml/calculus/`. Subjects keep a flat address (`/calculus`); the collection's page is `/mathematics-for-ml` (same `[subject]` route, `GroupPage`), and crumbs read Notes / Collection / Subject. `layout()` in `lib/content.ts` maps slugs to folders, so always use `subjectRoot(slug)` / `subjectRepoPath(slug)` / `note.repoPath` / `hrefForRepoPath()`, never `content/<subject>`. Every subject and collection needs a unique name. The Notes page shows collections (accent, stacked folder, subject count) and subjects outside them (`listShelf`); `_categories.yml` lists collections, not their subjects.
- `_subject.yml` (title, description, order) is optional. Names starting with `.` or `_` are skipped. `api`, `login`, `download`, `edit` and `help` are reserved subject names.
- Docs: YAML frontmatter `title`, `author`, `description`, `date`, `tags`. Notebooks: `metadata.abhyasa.{title,author,description,date,tags}`, or Jupyter's `metadata.authors`. The site title (`SITE_TITLE`, "Abhyasa") and the default author (`DEFAULT_AUTHOR`) are in `lib/site.ts`; use `SITE_TITLE` rather than writing the name out. The header's **?** opens `/help`, the user guide: `docs/user-guide.md` rendered like a note (`app/(notes)/help/page.tsx`). Update the guide when you change what readers or editors can do. Every signed-in page ends with a footer (`app/(notes)/layout.tsx`): the one-line description of the site and "© `SITE_OWNER`". The masthead, address bar and footer are sticky, so they never scroll away; their heights are CSS variables at the top of `app/globals.css` (`--masthead-h`, `--address-h`, `--footer-h`), which also place the left menu and offset links to headings (`scroll-padding`). Change them together.
- The home page ("Notes") shows subjects as a grid of large folder icons with their modified date, and no left menu (`PageFrame` without `menu`). `components/folder-grid.tsx` shows them by category (default: the titled rows of `content/_categories.yml`, read by `listCategories`; anything unlisted goes under "Other") or by name, switched by the reader and kept in localStorage (`abhyasa-notes-sort`). `_subject.yml`'s `order` no longer affects that page. Add each new subject (or collection) to a category in `content/_categories.yml`; the owner has six (the sixth is Research; an empty category shows "No subjects yet"). Modified comes from `lib/modified.ts` (an ISO timestamp from git, or a date; show `slice(0, 10)`): the last git commit touching the folder, unless the clone is shallow and that commit is at the cut-off (Vercel clones shallowly), then the newest note `date`. Don't use file mtimes: a fresh clone sets every file's to the clone time.
- A leading `# Title` that repeats the title is dropped from the body (the page header shows it).
- Notebooks are rendered as saved and never executed.

## Rendering: three pipelines, one plugin list

`lib/markdown-plugins.ts` is the single list of remark/rehype plugins: GFM, math → KaTeX, heading ids (rehype-slug), footnotes → sidenotes (`lib/sidenotes.ts`), Shiki (`lib/highlight.ts`). It is used by:

1. `lib/mdx.tsx`: the site, via next-mdx-remote. ```` ```mermaid ```` and ```` ```p5 ```` fences become the client components in `components/`.
2. `lib/export.ts`: `/download/<subject>/<chapter>/<section>` builds one self-contained HTML file with unified + rehype-stringify. Fences become plain markup plus a module script that loads Mermaid/p5 from jsDelivr. MDX JSX is flattened to HTML, and expressions are dropped.
3. `lib/toc.ts`: the section headings listed in the left menu. It must produce the same ids as the page, so it uses the same plugins.

When you change how Markdown renders, change it in the shared list (or in all three places) and check the site page, a download and the menu links.

CDN versions in downloads (Mermaid, p5, KaTeX, @fontsource fonts) are read from `node_modules` in `next.config.ts` and exposed as `ABHYASA_*_VERSION`, so they always match what the site bundles. Adding a CDN dependency means adding it there too.

## Academic apparatus (`lib/academic.ts`, end of `styles/prose.css`)

Notes are set like a paper: `--font-serif` (Source Serif 4, `@fontsource/source-serif-4`, also in `FONT_FILES`) for `.prose`/`.nb-markdown` and note titles, at IEEE/ACM paper sizes (text 10pt, abstract 9pt, captions/sidenotes/references/code 8pt, title 24pt), justified + hyphenated, `p + p` indented, old-style numerals; Lato stays for chrome. `rehypeAcademic` (in the shared plugin list, after sidenotes, before KaTeX) does lettered lists (`(a)`/`a.`/`a)` lines), margin pointers (a paragraph starting `More in`/`More on`/`See also` becomes a `.marginnote.pointer` with a bulb, moved into the paragraph it follows, past lists/tables/figures), figure labels (every diagram/sketch/image is "Figure N.", numbered through the note; a `Figure:` paragraph after a ```` ```mermaid ````/```` ```p5 ````/image or a download's `figure.live-block`; `Table:` before/after a table), environments (`> **Definition** …` etc.) and citations (`[@key]` → `[n]` from the `## References` list). Display equations are numbered by a CSS counter (reset on `.with-margin`). The description is the **Abstract**; `citation()` in `lib/site.ts` writes the **Cite as** line (page and download). Numbers count per rendered text, so per notebook cell. Mermaid labels and sidenotes are exempt from justification.

## Slides (`lib/slides.ts`, `lib/slide-source.ts`)

A subject is a collection of chapters; each chapter is one deck at `/<subject>/<chapter>` (`chapterHref`), served by the `[...slug]` route when the path is a chapter and not a section (`getChapter`, `chapterPaths()` in `generateStaticParams`). `components/chapter-deck.tsx` renders it: a title slide (`.deck-part`), the chapter's `.chapter-intro`, then each section as its own `article.with-margin.deck-part#section-…` (`sectionAnchor`) with its header and `NoteBody` (shared with the section page in `components/note-parts.tsx`), so each section keeps its own numbering. The subject page is the list of decks (no slides, no introductions); the menu and subject page link chapters to decks and sections to `sectionDeckHref` (their anchor in the deck). `hrefForRepoPath` sends an introduction to its deck. Only one `PresentButtons` per page (`Marginalia present={false}` in decks).

Notes and notebooks are slides by default too. `startPresentation(host, mode, owner)` runs on the page's `.margin-host` and shows the element marked `data-slides` (the note's article; a subject page's `section.subject-contents`). Modes: `"page"` (the default view, `.slides-page`: every slide in its own frame, one after another down the page; `layoutStack()` draws `.slide-frame`s behind the text and `.slide-foot`ers in front, absolutely positioned in the host, and inserts `.slide-gap` spacers before each slide's first block so it starts in its frame; nothing is moved; the page scroll-snaps to frames), `"window"` and `"full"` (`.presenting`: one slide at a time with the `.slide-bar`, a fixed overlay scaled with CSS `zoom`, full screen through the Fullscreen API); leaving them returns to the starting mode. There is no one-page view: `components/present-buttons.tsx` always starts page mode on mount (and stops it on unmount), and its buttons present. The controller is kept on `host.abhyasaSlides`. Downloads inline the same function with `String(startPresentation)` in `lib/export.ts`, so keep it self-contained: no imports, nothing from outside its body.

Nothing scrolls inside a slide. A frame is the window's height between the sticky address bar and the site footer; `paginate()` cuts each part (see below) into slides that fit, measuring the real layout: blocks are added until the slide overflows, a slide never ends on a heading (headings carry over; a headings-only slide takes the next block anyway), and a block too tall on its own is shrunk with CSS `zoom`. It re-cuts (and re-lays the stack) on resize, once fonts load, and when the note changes size (a debounced ResizeObserver; `stackOff()` checks the stack is still in line, so it can't loop). Below 960px of window width slides are not responsive: the host is laid out at a fixed `SMALL_W` × `SMALL_H` (800 × 500) and scaled with CSS `zoom` (frame sizes and positions are in the host's own pixels; `pz()` converts). Elsewhere slide numbers depend on the window; the edit link uses the part, not the slide.

Nothing is re-rendered: blocks (the header, children of `.prose`/`.notebook`/`.nb-markdown`/`section.chapter`/`.chapter-intro`) are grouped into parts at the header, `h2`, `h3`, `ol.sections` and `hr`; a chapter heading always starts a slide; otherwise a slide holding only headings and edit-only blocks keeps the next block. Blocks off the current slide get `.slide-off`: hidden with zero height but their width and a box (never `display: none`), so CSS counters still count them and sketches drawn while hidden get the right width. Each frame's footer (and, presenting, the bar) holds "© `SITE_OWNER`", present buttons (in the bar: the controls), and the slide number with **✎ Edit slide** (`.edit-only`). Styles are at the end of `styles/prose.css`.

Slide-level editing: in edit mode, a slide inside a `data-edit-path` box (the note's article, a chapter's `.chapter-intro`; set only when `editingEnabled()`) links to `/edit?path=…&slide=N`, N counting that file's parts (a part split over several slides opens the same part). `sourceSlides()` in `lib/slide-source.ts` cuts the Markdown at the same places (a note's frontmatter and opening text are its slide 0; an introduction's opening text shares the chapter's slide), and the editor (`components/note-editor.tsx`) shows only that range of the file and splices it back on save. If you change where slides break, change both.

## Design: Tufte, for engineering

- After Tufte's handouts and tufte-css, with Lato for the site's chrome and a serif for the text of notes (see Academic apparatus): `#fffff8` paper and `#111` ink in light, `#151515` and `#ddd` in dark, Lato, bold upright `h2`/`h3`, sidenotes in the margin, booktabs tables, no decoration. Lato has no small capitals, so labels use small letter-spaced uppercase (`text-transform: uppercase`) instead of `font-variant: small-caps`; don't reintroduce small caps. The engineering additions are automatic section numbers (CSS counters `h2`/`h3`; `sectionNumbers` in `lib/toc.ts` numbers the menu and downloads the same way), a language label on code blocks (`data-language`, set in `lib/highlight.ts`), JetBrains Mono with ligatures off, and tabular figures in tables. Use the one accent, `--accent` blue, sparingly: the current place, focus, and actions.
- Two themes, **light by default**, switched by the icon button at the top right (`components/theme-toggle.tsx`; in downloads, a plain button and script in `lib/export.ts`). The theme is `<html data-theme>`: the root layout renders `light`, and `THEME_INIT_SCRIPT` (`lib/theme.ts`) applies a saved choice from localStorage before paint. Don't use `prefers-color-scheme`; the reader's toggle decides. Colours are CSS variables in `styles/prose.css` (`:root` for light, `:root[data-theme="dark"]` for dark). Keep three copies in step: `lib/mermaid-theme.ts` (diagrams, redrawn on toggle), `SKETCH_PALETTES` in `lib/theme.ts` (p5 sketches get a live `theme` argument), and Shiki's dual `github-light`/`github-dark` output (`--shiki-light`/`--shiki-dark`). In dark, notebook plots are inverted (`.nb-image`).
- `styles/prose.css` is inlined into downloads, so keep it self-contained (no imports, no site navigation). Site-only chrome lives in `app/globals.css`.
- Layout: `.leaf` (the sheet, 90% of the window) → `PageFrame` (address bar + columns) → left `SideMenu` + `.margin-host` (a size container). Inside it, children of `.with-margin` stop short of a right-hand margin, where `.sidenote` and `.marginnote` float. Below a 42rem container width, notes fold into the text (tap to open); below 60rem of window width, the menu folds behind a "Contents" toggle. Both use CSS only (checkbox toggles), no JS.
- The sidenote counter is reset on `.with-margin`, not `.margin-host`: a size container has style containment, which hides its own counters from its children.
- Typefaces, all from `@fontsource/*` and imported in `app/layout.tsx`: Lato (text: 400 and 700 only; it has no 600, so use 700 for bold), Noto Sans's Greek subset (Lato has no Greek; the font stack falls back to it for θ, η, …), JetBrains Mono (code) and Noto Sans Devanagari (अभ्यास). Downloads load the same files from jsDelivr via `FONT_FILES` in `lib/fonts.ts`; keep the two lists in step. Shiki emits both GitHub themes.

## Auth (`lib/auth.ts`, `proxy.ts`, `app/api/*`)

- The cookie is `v1.<expiry>.<HMAC-SHA256>`, lasts 30 days, and is keyed on `ABHYASA_COOKIE_SECRET` + `ABHYASA_PASSCODE`, so changing either signs everyone out. Without `ABHYASA_PASSCODE` it fails closed.
- Never log, render or bundle the passcode or secret; only server code reads `process.env.ABHYASA_*`. Keep `safeNextPath` for any redirect target taken from user input.

## Editing (`/edit`, `lib/editor.ts`, `app/(notes)/edit/actions.ts`)

- Saving is a commit through GitHub's contents API with `ABHYASA_GITHUB_TOKEN` (fine-grained, Contents read/write on this repo); Vercel redeploys `main`. Without the token, `editingEnabled()` is false (read at build time) and no Edit/New links render. Only `.mdx`/`.md` under `content/` pass `editablePath`; keep every path going through it.
- Each server action re-checks the session cookie and, when `ABHYASA_EDITOR_PASSCODE` is set, the editor cookie (`EDITOR_COOKIE`, signed like the session in `lib/auth.ts`). Never trust that the UI was shown.
- View/edit mode: the header's `EditModeToggle` (rendered only when `editingEnabled()`) sets `<html data-edit-mode="on">` and localStorage (`lib/edit-mode.ts`, init script in `app/layout.tsx` beside the theme's). Mark every editing control `.edit-only`; CSS hides it in view mode. + Section / + Chapter are buttons side by side at the top of `SideMenu` (`.menu-actions`); the editor's chapter picker gets each subject's chapters as a prop from `app/(notes)/edit/page.tsx`. This is presentation only, not access control.
- Saves send the sha the edit started from, so a changed file is refused (409) rather than overwritten.
- The preview is `renderMarkdown` output returned from a server action. MDX's client components must be imported by `app/(notes)/edit/page.tsx` to be in that route's client manifest; add any new one there too.
- `ABHYASA_GITHUB_API_URL` points the editor at a stand-in API for local testing.

## AI prompts in notes (```` ```agent ````)

A note (an `.mdx`/`.md` document, a chapter's `_intro.mdx`, or a notebook's Markdown cell) can contain fenced blocks whose language is `agent`. They are the owner's instructions to an AI code editor (you), placed where the result should go: "add a p5 sketch of …", "show this in Python", "draw the pipeline as a Mermaid flowchart". Readers never see them: the site shows them only in edit mode (`.agent-prompt.edit-only`, from `lib/mdx.tsx`), downloads drop them (`lib/export.ts`), and Shiki skips them (`LIVE_LANGUAGES`).

When asked to work on the prompts:

1. Find them: `grep -rn '^```agent' content/` (notebooks too: `grep -rln '```agent' content/ --include=*.ipynb`).
2. Do what each asks, at that place in the note, in the note's own voice and with this file's conventions: fenced code with a language; ```` ```mermaid ```` (quote labels with punctuation, e.g. `A["Step (1)"]`); ```` ```p5 ```` sketches in instance mode, where the code sees `p`, `width` and a live `theme` (`theme.paper`, `ink`, `soft`, `accent` as RGB arrays, e.g. `p.fill(...theme.accent)`; `theme.dark` is a boolean), defines `p.setup` with `p.createCanvas(width, h)` and `p.draw`, uses `p.textFont("Lato")`, and ignores clicks outside the canvas; KaTeX math; footnotes for sidenotes. In MDX prose, escape `<` and `{`.
3. Replace the block with the result and delete the prompt, unless it says to keep it. Change nothing else in the note.
4. Verify: `npm run build`, then look at the page (and its download) in a browser.

## Deployment

- Vercel deploys `main` to production. `vercel.json` pins the framework to Next.js (the project was once misdetected as a static site and failed with "No Output Directory named public").
- Environment variables are set in Vercel (Production + Preview) and only take effect after a redeploy.

## Known noise (not bugs)

- p5 requests optional translation files (`en-US.json`, `…/translations/…/extracted.json`) and logs 404s; sketches work.
- Vercel's build log shows `npm warn Unknown env config "cache-dir"`; that comes from Vercel.
- A stopped `next start` keeps running as a process named `next-server`; stop it by its pid before restarting on the same port.
