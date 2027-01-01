/**
 * Shows a note, or a subject's chapters and their introductions, as slides.
 * The element marked `data-slides` inside `host` (a `.margin-host`) is what's
 * shown. Three modes:
 *
 * - "page": the default view. Every slide in its own frame, one after another
 *   down the page; each frame fills the window between the site's header and
 *   footer, so scrolling goes slide by slide.
 * - "window": the slides cover the browser window.
 * - "full": the slides fill the screen.
 *
 * Leaving "window" or "full" goes back to the mode the slides started in.
 *
 * Nothing in a slide scrolls. A part that is too tall for the space is split
 * between blocks into more slides (a heading never ends a slide), and a single
 * block that is still too tall (a long table, a big figure) is shrunk to fit.
 * Like cutting a long scroll into pages: the cut marks move with the window
 * size, so slides are worked out again when it changes.
 *
 * The note isn't rebuilt: its own blocks (the title header, then each
 * paragraph, figure, table, heading, notebook cell) are grouped into slides,
 * and placed in frames (on the page) or shown one at a time (presenting, with
 * the other slides' blocks hidden). Diagrams and sketches are
 * the same live elements as on the page, so they stay interactive, and
 * numbering (sections, sidenotes, equations, figures) matches the page.
 *
 * A part (and so a slide) starts at the title, at every `##` and `###` heading and at a `---`
 * rule; on a subject page also at every chapter and at its list of sections.
 * A heading with nothing under it yet keeps the next block on its slide.
 *
 * Every slide carries "© <owner>" in its bottom-left corner and its number in
 * the bottom-right one.
 *
 * Downloads run this same function: lib/export.ts inlines its source with
 * `String(startPresentation)`. So it must stay self-contained: no imports and
 * nothing from outside its own body.
 */
export function startPresentation(
  host: HTMLElement,
  mode: "page" | "window" | "full",
  owner: string,
): { setMode: (mode: "page" | "window" | "full") => void; stop: () => void } | null {
  type Mode = "page" | "window" | "full";
  type Controller = { setMode: (mode: Mode) => void; stop: () => void };
  const running = (host as HTMLElement & { abhyasaSlides?: Controller }).abhyasaSlides;
  if (running) {
    running.setMode(mode);
    return running;
  }
  const root = host.querySelector<HTMLElement>("[data-slides]") ?? host.querySelector<HTMLElement>(".with-margin");
  if (!root) return null;
  const doc = host.ownerDocument;
  const win = doc.defaultView ?? window;

  /* Blocks and parts ------------------------------------------------------- */

  // Boxes whose children are the blocks: a note's text and notebook cells, a
  // subject page's chapters and their introductions.
  // A chapter's References list too: its entries are blocks, so a long list
  // runs on to "References (continued)" instead of being shrunk to fit.
  const CONTAINERS = ".prose, .notebook, .nb-markdown, section.chapter, .chapter-intro, .deck-part, .deck-references ol.references";
  const units: HTMLElement[] = [];
  const containers: HTMLElement[] = [];
  const collect = (parent: HTMLElement) => {
    for (const child of Array.from(parent.children) as HTMLElement[]) {
      if (child.matches(CONTAINERS)) {
        containers.push(child);
        collect(child);
      } else {
        units.push(child);
      }
    }
  };
  collect(root);

  // Headings, and what readers don't see (edit-mode links, the Present buttons, presenter notes).
  const minor = (el: HTMLElement) => /^H[1-6]$/.test(el.tagName) || el.matches(".edit-only, .present-row, .presenter-notes");
  // Parts follow the source (lib/slide-source.ts cuts the file at the same places).
  const parts: HTMLElement[][] = [];
  let current: HTMLElement[] = [];
  for (const unit of units) {
    if (unit.matches("hr, ol:empty, ul:empty")) {
      if (unit.tagName === "HR" && current.length > 0) {
        parts.push(current);
        current = [];
      }
      continue;
    }
    const starts = unit.matches("header.note-header, h2, h3, ol.sections");
    // A chapter always opens a part; other breaks wait for something to show.
    const hard = unit.matches("h2.chapter-heading");
    if (starts && current.length > 0 && (hard || !current.every(minor))) {
      parts.push(current);
      current = [];
    }
    current.push(unit);
  }
  if (current.length > 0) parts.push(current);
  if (parts.length === 0) return null;

  // In edit mode each slide links to the editor on its part of the file: the
  // nearest `data-edit-path` box (a chapter's introduction) or
  // `data-edit-targets` box (a note's article: the editor's address for each
  // of its parts, one file per slide for a `.slides` folder), and which of
  // that box's parts it is.
  type EditLinks = { edit: string; add?: string };
  const editHrefs = parts.map((part, i): EditLinks | null => {
    const holder = part
      .map((unit) => unit.closest<HTMLElement>("[data-edit-path], [data-edit-targets]"))
      .find((el) => el && root.contains(el));
    if (!holder) return null;
    const n = parts.slice(0, i).filter((earlier) => earlier.some((unit) => holder.contains(unit))).length;
    if (holder.dataset.editTargets) {
      const targets = JSON.parse(holder.dataset.editTargets) as EditLinks[];
      return targets[Math.min(n, targets.length - 1)] ?? null;
    }
    if (!holder.dataset.editPath) return null;
    const file = encodeURIComponent(holder.dataset.editPath);
    return { edit: `/edit?path=${file}&slide=${n}`, add: `/edit?path=${file}&insert=${n}` };
  });

  /* Slides: parts cut to the space ------------------------------------------ */

  type Slide = { part: number; units: HTMLElement[] };
  let slides: Slide[] = parts.map((part, i) => ({ part: i, units: part }));
  let index = 0;

  const render = (on: Set<HTMLElement>) => {
    for (const unit of units) unit.classList.toggle("slide-off", !on.has(unit));
    for (const box of containers) {
      let any = false;
      for (const unit of on) if (box.contains(unit)) any = true;
      box.classList.toggle("slide-off", !any);
    }
  };

  const base: Mode = mode;
  // Always laid out on the page first; presenting shows that layout's frames.
  let now: Mode = "page";

  /* The stack (page mode): every slide in its own frame, one after another */

  // Frames are drawn behind the text (`back`), their footers in front
  // (`front`); spacers push each slide's first block down to its frame.
  // Nothing is moved: the note's blocks stay where React put them.
  const GAP = 16; // between frames, and above the first
  const PAD_TOP = 36; // room for the slide's header line
  const HEAD = 26;
  const PAD_BOTTOM = 8;
  const FOOT = 34; // a frame's footer: copyright, actions, number
  const back = doc.createElement("div");
  back.className = "slide-frames";
  back.setAttribute("aria-hidden", "true");
  const front = doc.createElement("div");
  front.className = "slide-frames front";
  let frames: { top: number; el: HTMLElement }[] = [];
  // The slide the reader picked on the page (by its first block), to present from.
  let selected: HTMLElement | null = null;
  const selectedIndex = () => (selected ? slides.findIndex((slide) => slide.units.includes(selected!)) : -1);
  const select = (i: number) => {
    selected = slides[i]?.units.find((unit) => !unit.matches(".slide-title-gen")) ?? null;
    frames.forEach((frame, k) => frame.el.classList.toggle("selected", k === i));
  };
  let spacers: HTMLElement[] = [];
  let laidHeight = 0;

  // Every slide is 16:9 widescreen at one fixed size, SLIDE_W by SLIDE_H in
  // the host's own pixels, and the host is scaled (CSS zoom) so a slide fits
  // the space: the same slides, cut the same way, on every screen. Like a
  // projector: the picture keeps its shape and only gets bigger or smaller.
  const SLIDE_W = 1024;
  const SLIDE_H = (SLIDE_W * 9) / 16;
  // The host's zoom in the stack: frame sizes and positions are in its own
  // (unzoomed) pixels, getBoundingClientRect in on-screen ones.
  const pz = () => parseFloat(host.style.getPropertyValue("zoom")) || 1;

  // A frame fills the window between the site's sticky header and footer, in
  // the host's own pixels (a fixed height on small screens).
  let frozenHeight: number | undefined;
  const frameHeight = () => {
    // Presenting keeps the page's frames exactly, whatever the window does.
    return frozenHeight ?? SLIDE_H;
  };
  // The on-screen room for a frame: the window between the site's sticky header and footer.
  const roomOnScreen = () => {
    const chrome = doc.querySelector(".address-bar");
    const sticky = chrome && win.getComputedStyle(chrome).position === "sticky";
    const top = sticky ? Math.max(0, chrome.getBoundingClientRect().bottom) : 0;
    const footer = doc.querySelector(".site-footer");
    const below = footer ? footer.getBoundingClientRect().height : 0;
    return Math.max(200, win.innerHeight - top - below - 2 * GAP);
  };
  const scrollTop = () => {
    const chrome = doc.querySelector(".address-bar");
    const sticky = chrome && win.getComputedStyle(chrome).position === "sticky";
    return sticky ? Math.max(0, chrome.getBoundingClientRect().bottom) : 0;
  };

  // Side notes and margin notes, put back where they were.
  const marginNotes = () => Array.from(root.querySelectorAll<HTMLElement>(".sidenote, .marginnote"));
  const unstackNotes = () => {
    for (const note of marginNotes()) {
      note.style.removeProperty("top");
      note.classList.remove("fn-first", "fn-right");
    }
  };
  // On slides, notes are footnotes: set across the slide's foot, out of the
  // flow (styles/prose.css). The ones inside some blocks, and the room they
  // take (with the short rule over the first), in on-screen pixels.
  const notesIn = (blocks: HTMLElement[]) =>
    blocks.flatMap((unit) => (unit.matches(".sidenote, .marginnote") ? [unit] : Array.from(unit.querySelectorAll<HTMLElement>(".sidenote, .marginnote"))))
      // (Not an empty one, such as the overview's margin block with only edit-mode links in it.)
      .filter((note) => win.getComputedStyle(note).display !== "none" && note.getBoundingClientRect().height > 0.5);
  const NOTE_GAP = 3, NOTE_RULE = 8;
  // Footnotes are set in two columns, read down the first, then the second:
  // the split that makes the taller column shortest. Returns where the
  // second column starts and the height of the taller one.
  const splitNotes = (heights: number[]) => {
    const total = heights.reduce((sum, h) => sum + h + NOTE_GAP, 0);
    let best = { at: heights.length, tall: total };
    let left = 0;
    for (let at = 1; at <= heights.length; at++) {
      left += heights[at - 1] + NOTE_GAP;
      const tall = Math.max(left, total - left);
      if (tall < best.tall) best = { at, tall };
    }
    return best;
  };
  const notesHeight = (blocks: HTMLElement[]) => {
    const notes = notesIn(blocks);
    if (notes.length === 0) return 0;
    const zoom = pz();
    return (splitNotes(notes.map((note) => note.getBoundingClientRect().height / zoom)).tall + NOTE_RULE + 4) * zoom;
  };

  const clearStack = () => {
    unstackNotes();
    for (const spacer of spacers) spacer.remove();
    spacers = [];
    frames = [];
    back.replaceChildren();
    front.replaceChildren();
    back.remove();
    front.remove();
  };

  const layoutStack = () => {
    clearStack();
    render(new Set(slides.flatMap((slide) => slide.units)));
    host.prepend(back);
    host.append(front);
    const height = frameHeight();
    const zoom = pz();
    const y = (el: Element) => (el.getBoundingClientRect().top - host.getBoundingClientRect().top) / zoom;
    slides.forEach((slide, i) => {
      // The first block that shows: hidden ones (presenter notes, edit-only
      // blocks in view mode) have no position to place the frame by.
      const first = slide.units.find((unit) => unit.getClientRects().length > 0) ?? slide.units[0];
      if (i > 0) {
        // Push this slide's first block below the previous frame.
        const want = frames[i - 1].top + height + GAP + PAD_TOP;
        const short = want - y(first);
        if (short > 0.5) {
          const spacer = doc.createElement("div");
          spacer.className = "slide-gap";
          spacer.setAttribute("aria-hidden", "true");
          spacer.style.height = `${short}px`;
          first.before(spacer);
          spacers.push(spacer);
          // Margins no longer collapse across the spacer: correct once.
          const off = want - y(first);
          if (Math.abs(off) > 0.5) spacer.style.height = `${Math.max(0, short + off)}px`;
        }
      }
      const top = y(first) - PAD_TOP;
      const frame = doc.createElement("div");
      frame.className = "slide-frame";
      // A cover slide's frame gets the cover's background pattern (styles in app/globals.css).
      if (slide.units.some((unit) => unit.matches(".deck-cover"))) frame.classList.add("cover");
      // The notes' own cover is set in the opposite theme: its frame, header
      // line and footer get `inverse` (colours in app/globals.css).
      const inverse = slide.units.some((unit) => unit.matches(".notes-cover"));
      if (inverse) frame.classList.add("inverse");
      frame.style.top = `${top}px`;
      frame.style.height = `${height}px`;
      back.append(frame);
      const foot = doc.createElement("div");
      foot.className = inverse ? "slide-foot inverse" : "slide-foot";
      foot.style.top = `${top + height - FOOT}px`;
      foot.style.height = `${FOOT}px`;
      const edit = editHrefs[slide.part];
      // + Slide on the last slide of a part: the new slide file goes right after it.
      const add = edit?.add && slides[i + 1]?.part !== slide.part ? edit.add : undefined;
      foot.innerHTML =
        `<span class="slide-copyright">© ${owner.replace(/</g, "&lt;")}</span>` +
        `<span class="slide-end">` +
        (edit ? `<a class="slide-edit edit-only" href="${edit.edit}">✎ Edit slide</a>` : "") +
        (add ? `<a class="slide-edit slide-add edit-only" href="${add}" title="Add a slide after this one">+ Slide</a>` : "") +
        `<span class="slide-number">${i + 1}/${slides.length}</span></span>`;
      foot.dataset.slide = String(i);
      // The header line: notes · chapter · section, from the nearest
      // `data-slide-crumbs` box (a note's article, a deck section, the deck).
      const crumbs = slide.units
        .find((unit) => !unit.matches(".slide-title-gen"))
        ?.closest<HTMLElement>("[data-slide-crumbs]")?.dataset.slideCrumbs;
      if (crumbs) {
        const head = doc.createElement("div");
        head.className = inverse ? "slide-head inverse" : "slide-head";
        head.style.top = `${top}px`;
        head.style.height = `${HEAD}px`;
        head.textContent = crumbs;
        front.append(head);
      }
      front.append(foot);
      frames.push({ top, el: frame });
      if (selected && slide.units.includes(selected)) frame.classList.add("selected");
    });
    // Room under the last frame.
    const last = frames[frames.length - 1];
    const end = doc.createElement("div");
    end.className = "slide-gap";
    end.setAttribute("aria-hidden", "true");
    const rootBottom = (root.getBoundingClientRect().bottom - host.getBoundingClientRect().top) / zoom;
    end.style.height = `${Math.max(0, last.top + height + GAP - rootBottom)}px`;
    root.after(end);
    spacers.push(end);
    stackNotes(y);
    laidHeight = root.getBoundingClientRect().height;
  };

  // A slide's side notes (and margin notes) are its footnotes: listed at the
  // foot of its frame, over the footer, in the order they're referenced, the
  // first under a short rule. Each note keeps its place in the text and is
  // only drawn there (absolutely placed), so nothing reflows; the cut left
  // room for them (paginate counts notesHeight).
  const stackNotes = (y: (el: Element) => number) => {
    const zoom = pz();
    slides.forEach((slide, i) => {
      const frame = frames[i];
      if (!frame) return;
      const notes = notesIn(slide.units).filter((note) => win.getComputedStyle(note).position === "absolute");
      if (notes.length === 0) return;
      const heights = notes.map((note) => note.getBoundingClientRect().height / zoom);
      const { at, tall } = splitNotes(heights);
      const top = frame.top + frameHeight() - FOOT - PAD_BOTTOM - tall + NOTE_GAP;
      let cursor = top;
      notes.forEach((note, n) => {
        if (n === at) cursor = top; // the second column
        if (n === 0 || n === at) note.classList.add("fn-first");
        note.classList.toggle("fn-right", n >= at);
        note.style.top = `${cursor - y(note.offsetParent ?? host)}px`;
        cursor += heights[n] + NOTE_GAP;
      });
    });
  };

  // A slide in the stack that has grown past its frame, or the stack out of line.
  const stackOff = () =>
    Math.abs(root.getBoundingClientRect().height - laidHeight) > 1 ||
    slides.some((slide, i) => {
      const lastUnit = slide.units[slide.units.length - 1];
      const bottom = (lastUnit.getBoundingClientRect().bottom - host.getBoundingClientRect().top) / pz();
      return frames[i] && bottom > frames[i].top + frameHeight() - FOOT - PAD_BOTTOM + 1;
    });

  // The slide nearest the top of the window, in the stack.
  const currentInStack = () => {
    const line = (scrollTop() - host.getBoundingClientRect().top) / pz() + frameHeight() / 3;
    let at = 0;
    frames.forEach((frame, i) => {
      if (frame.top <= line) at = i;
    });
    return at;
  };
  const scrollToSlide = (i: number, smooth = true) => {
    index = Math.max(0, Math.min(slides.length - 1, i));
    const frame = frames[index];
    if (!frame) return;
    const top = host.getBoundingClientRect().top + win.scrollY + (frame.top - GAP) * pz() - scrollTop();
    win.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
  };

  // The height a slide's blocks may take, in the same (zoomed, on-screen)
  // pixels as getBoundingClientRect.
  const available = () => {
    return (frameHeight() - PAD_TOP - PAD_BOTTOM - FOOT) * pz();
  };
  const tall = () => root.getBoundingClientRect().height;

  let paginating = false;
  // When the slides were last cut: a re-cut that something else asks for
  // (a slide that grew) waits a moment, so cutting can never loop.
  let cutAt = 0;
  const regrown = () =>
    // (Not while presenting: the shown frame is moved and scaled, and its cuts stay as they were.)
    !paginating && !stopped && now === "page" && Date.now() - cutAt > 400 && stackOff();
  // Every slide opens with a title. A slide that starts with a heading (or a
  // note's title block) has one; any other gets "<the heading it continues>
  // (continued)", added in front of its first block while the slides are cut.
  const titles: HTMLElement[] = [];
  const isTitle = (el: HTMLElement) => el.matches("header.note-header, h1, h2, h3, h4, .slide-title-gen");
  const unseen = (el: HTMLElement) => el.matches(".edit-only, .present-row, .presenter-notes");
  const continuedTitle = (unit: HTMLElement, part: HTMLElement[]) => {
    const isHeading = (el: HTMLElement) => /^H[2-4]$/.test(el.tagName);
    const box = unit.closest(".deck-part, .chapter-intro, [data-slides]");
    const before = part.slice(0, part.indexOf(unit)).reverse();
    // A part opened by a rule (---) has no heading of its own: it continues the
    // nearest heading of an earlier part in the same box.
    const at = units.indexOf(unit);
    const earlier = at > 0 ? units.slice(0, at).reverse() : [];
    const heading =
      before.find(isHeading) ??
      earlier.find((el) => isHeading(el) && el.closest(".deck-part, .chapter-intro, [data-slides]") === box);
    // Else the part's own title: a chapter's introduction continues its overview.
    const h1 = box?.matches(".chapter-intro") ? root.querySelector(".deck-title h1") : box?.querySelector("h1");
    const text = (heading ?? h1)?.textContent?.trim() ?? "";
    // A div, not a p: the paragraph rules (indent after a paragraph) mustn't touch it.
    const title = doc.createElement("div");
    title.className = "slide-title-gen";
    title.setAttribute("aria-hidden", "true");
    title.innerHTML = `${text.replace(/</g, "&lt;")} <span class="slide-title-cont">(continued)</span>`;
    unit.before(title);
    titles.push(title);
    units.push(title);
    return title;
  };
  const clearTitles = () => {
    for (const title of titles) {
      title.remove();
      units.splice(units.indexOf(title), 1);
    }
    titles.length = 0;
  };

  const paginate = () => {
    paginating = true;
    const anchor = slides[index]?.units.find((unit) => !unit.matches(".slide-title-gen"));
    clearStack();
    clearTitles();
    // Measure the slides as they are on the page, not as moved and scaled for presenting.
    for (const property of ["transform", "clip-path"]) host.style.removeProperty(property);
    for (const unit of units) unit.style.removeProperty("zoom");
    render(new Set());
    const room = available();
    const next: Slide[] = [];
    parts.forEach((part, p) => {
      let page: HTMLElement[] = [];
      const on = new Set<HTMLElement>();
      for (const unit of part) {
        on.add(unit);
        render(on);
        // (A slide of headings only takes the next block whatever its size.)
        if (page.length > 0 && !page.every(minor) && tall() + notesHeight([...page, unit]) > room) {
          // Doesn't fit: close the slide, but don't leave its headings behind.
          const carried: HTMLElement[] = [];
          while (page.length > 1 && minor(page[page.length - 1])) carried.unshift(page.pop()!);
          next.push({ part: p, units: page });
          page = [...carried, unit];
          // A slide that doesn't start with a heading continues one: title it so.
          // (Carried presenter notes don't show, so they don't count as its title.)
          if (carried.every(unseen) && !isTitle(unit) && !unseen(unit)) page.unshift(continuedTitle(unit, part));
          on.clear();
          for (const kept of page) on.add(kept);
          render(on);
        } else {
          // The first block that shows on a new slide: is there a title above it?
          if (!unseen(unit) && !isTitle(unit) && page.every(unseen)) {
            const title = continuedTitle(page[0] ?? unit, part);
            page.unshift(title);
            on.add(title);
            render(on);
          }
          page.push(unit);
        }
        // One block (under its headings) taller than the space: shrink it to fit.
        const left = () => room - notesHeight(page); // the room above the slide's footnotes
        if (page.filter((kept) => !minor(kept)).length === 1 && !minor(unit) && tall() > left()) {
          for (let tries = 0; tries < 4 && tall() > left(); tries++) {
            const zoom = (parseFloat(unit.style.getPropertyValue("zoom")) || 1) * (left() / tall()) * 0.98;
            unit.style.setProperty("zoom", String(Math.max(0.2, zoom)));
          }
        }
      }
      if (page.length > 0) next.push({ part: p, units: page });
    });
    slides = next;
    const at = anchor ? slides.findIndex((slide) => slide.units.includes(anchor)) : -1;
    index = Math.max(0, at);
    // The page and the presentation share one layout: the stack of frames.
    layoutStack();
    if (now === "page") {
      // Keep the reader's place (but don't move a page that's just opened).
      if (index > 0 || win.scrollY > 0) scrollToSlide(index, false);
    } else {
      stage();
    }
    paginating = false;
    cutAt = Date.now();
    syncPresenter(true);
  };

  // The slide holding an element, or the first slide inside it (a deck's section article).
  const slideOf = (el: Element) =>
    slides.findIndex((slide) => slide.units.some((unit) => unit.contains(el) || el.contains(unit)));
  const targetOf = (hash: string) => {
    const id = decodeURIComponent(hash.replace(/^#/, ""));
    const el = id ? doc.getElementById(id) : null;
    return el && root.contains(el) ? el : null;
  };

  /* Showing a slide ------------------------------------------------------- */

  // Presenting shows one frame of the stack, exactly as it is on the page: the
  // host keeps its width (so nothing reflows) and is pinned over a plain
  // backdrop, moved so the frame sits in the middle of the window, and
  // clipped to that frame. Like holding one slide of the strip up to the light.
  const backdrop = doc.createElement("div");
  backdrop.className = "slide-stage";
  backdrop.setAttribute("aria-hidden", "true");
  // Presenting has no buttons of its own: Esc, or a click or tap beside the slide, goes back.
  backdrop.addEventListener("click", () => leave());
  const stage = () => {
    const frame = frames[index];
    if (!frame) return;
    const zoom = pz();
    const height = frameHeight();
    // The host's on-screen width, before any scaling of ours.
    const width = (parseFloat(win.getComputedStyle(host).width) || 0) * zoom;
    // The same slide, scaled whole to fit the window (or, full screen, the screen).
    const scale = Math.min(win.innerWidth / width, win.innerHeight / (height * zoom));
    const x = (win.innerWidth - width * scale) / 2 / zoom;
    const y = (win.innerHeight - height * zoom * scale) / 2 / zoom - frame.top * scale;
    const own = parseFloat(win.getComputedStyle(host).height) || 0;
    host.style.transformOrigin = "0 0";
    host.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
    host.style.clipPath = `inset(${frame.top}px 0 ${Math.max(0, own - frame.top - height)}px 0)`;
  };
  const freeze = () => {
    frozenHeight = frameHeight();
    doc.body.append(backdrop);
  };
  const unfreeze = () => {
    frozenHeight = undefined;
    for (const property of ["transform", "transform-origin", "clip-path"]) host.style.removeProperty(property);
    backdrop.remove();
  };

  // On the page, scroll to a slide; presenting, show its frame.
  function show(i: number, scroll = true) {
    if (now === "page") return scrollToSlide(i, scroll);
    index = Math.max(0, Math.min(slides.length - 1, i));
    stage();
    // Something grew since the slides were cut (a diagram drawn, an image loaded): cut again.
    if (regrown()) paginate();
    syncPresenter();
  }

  // The host is SLIDE_W wide in its own pixels, scaled to fit both the
  // column's width and the window's height. (Presenting keeps the page's scale.)
  const zoomHost = () => {
    if (now !== "page") return;
    host.style.removeProperty("zoom");
    host.style.removeProperty("width");
    const column = host.getBoundingClientRect().width;
    const zoom = Math.min(column / SLIDE_W, roomOnScreen() / SLIDE_H);
    host.style.width = `${SLIDE_W}px`;
    host.style.setProperty("zoom", String(Math.floor(zoom * 1000) / 1000));
  };

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (stopped) return;
      // Presenting: the same frame, re-centred. On the page: cut again.
      if (now !== "page") return stage();
      zoomHost();
      paginate();
    }, 120);
  };
  // The note changing size (fonts, a diagram drawn, an image loaded) may need
  // new cuts: checked once things have been quiet for a moment.
  let checkTimer: ReturnType<typeof setTimeout> | undefined;
  const watcher = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
    clearTimeout(checkTimer);
    checkTimer = setTimeout(() => {
      if (!stopped && !paginating && now === "page" && stackOff()) paginate();
    }, 450);
  });
  // In the stack, the slide being read follows the scroll.
  let scrollFrame = 0;
  const onScroll = () => {
    if (now !== "page" || scrollFrame) return;
    scrollFrame = win.requestAnimationFrame(() => {
      scrollFrame = 0;
      if (!paginating && frames.length > 0) {
        index = currentInStack();
        syncPresenter();
      }
    });
  };

  // Full screen is the whole page's (so the host keeps its width); the browser's
  // own Esc leaves it, and the slides carry on in the window.
  // Full screen ended while still in "full": the reader left it (Esc, or the
  // browser's own control), so go straight back to the page. Switching to the
  // window with F changes the mode first, so it doesn't land here.
  const syncFullscreen = () => {
    if (!doc.fullscreenElement && now === "full") leave();
    else if (now !== "page") stage();
  };

  const html = doc.documentElement;
  const overflow = html.style.overflow;
  let started = false;

  function setMode(next: Mode) {
    const was = now;
    // Leaving the stack: present from the slide being read.
    // Leaving the stack: present from the selected slide, else the one being read.
    if (was === "page" && frames.length > 0) {
      const chosen = selectedIndex();
      index = chosen >= 0 ? chosen : currentInStack();
    }
    now = next;
    const presenting = next !== "page";
    // Measure the page's frame and width before the host is pinned.
    if (started && presenting && was === "page") freeze();
    host.classList.add("slides", "slides-page");
    host.classList.toggle("presenting", presenting);
    if (presenting) win.getSelection()?.removeAllRanges();
    html.style.overflow = presenting ? "hidden" : overflow;
    if (next === "full" && !doc.fullscreenElement && doc.fullscreenEnabled) {
      void html.requestFullscreen().catch(() => setMode("window"));
    } else if (next !== "full" && doc.fullscreenElement) {
      void doc.exitFullscreen().catch(() => {});
    }
    if (!started) {
      started = true;
      zoomHost();
      paginate();
    } else if (presenting) {
      stage();
    } else if (was !== "page") {
      unfreeze();
      scrollToSlide(index, false);
    }
    host.dispatchEvent(new CustomEvent("abhyasa-slides", { detail: next }));
    syncPresenter(true);
  }

  // From the window or full screen, back to where the slides started.
  const leave = () => (base === "page" ? setMode("page") : stop());

  /* The presenter tab ------------------------------------------------------ */

  // P opens (or brings back) a tab of presenter notes: what was written for
  // the slide on screen (```notes fences, hidden on the slides; a slide cut
  // from a longer part shares that part's notes), its title, the next slide's
  // and a clock. It follows the slides, and its own arrow keys drive them, so
  // it can sit on a second screen. The tab is kept on the window, so the next
  // page's slides pick it up after a client-side navigation.
  type Shared = { abhyasaPresenter?: Window | null; abhyasaPresenterKey?: (key: string) => boolean };
  const shared = win as Window & Shared;
  const presenter = () => {
    const pw = shared.abhyasaPresenter;
    return pw && !pw.closed && pw.document.getElementById("presenter") ? pw : null;
  };
  const textOf = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
  const slideTitle = (i: number) => {
    for (const unit of slides[i]?.units ?? []) {
      if (unit.matches(".presenter-notes, .edit-only, .present-row")) continue;
      const heading = unit.matches("h1, h2, h3, h4, .slide-title-gen") ? unit : unit.querySelector("h1, h2, h3");
      if (heading) return textOf(heading);
    }
    return "";
  };
  const PRESENTER_STYLE = `
    :root { color-scheme: light; --paper: #f5f8fc; --ink: #111; --soft: #555; --accent: #1f5fa8; --rule: #d5dde8; }
    :root[data-theme="dark"] { color-scheme: dark; --paper: #121822; --ink: #ddd; --soft: #9b9b95; --accent: #7fb0ea; --rule: #2a3442; }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--paper); color: var(--ink); font: 18px/1.5 Lato, "Noto Sans", -apple-system, "Segoe UI", Roboto, sans-serif; }
    #presenter { display: flex; flex-direction: column; min-height: 100vh; padding: 1.4rem 2rem; gap: 1rem; }
    header, footer { display: flex; gap: 1.5rem; align-items: baseline; color: var(--soft); font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.06em; }
    header { border-bottom: 1px solid var(--rule); padding-bottom: 0.6rem; }
    #count { color: var(--accent); font-weight: 700; }
    #clock { margin-left: auto; font-variant-numeric: tabular-nums; font-size: 1.1rem; color: var(--ink); }
    h1 { margin: 0; font-size: 1.7rem; line-height: 1.25; }
    #notes { flex: 1; font-size: 1.45rem; line-height: 1.55; max-width: 60rem; }
    #notes p, #notes ul, #notes ol { margin: 0 0 0.8rem; }
    #notes li { margin: 0.25rem 0; }
    #notes strong { color: var(--accent); }
    #notes .none { color: var(--soft); font-style: italic; }
    footer { border-top: 1px solid var(--rule); padding-top: 0.6rem; text-transform: none; letter-spacing: 0; font-size: 1rem; }
    footer b { text-transform: uppercase; letter-spacing: 0.06em; font-size: 0.8rem; }
    #next { color: var(--ink); }
    .keys { margin-left: auto; font-size: 0.8rem; }`;
  // The covers a deck draws itself (no Markdown to write notes in) get notes
  // made from what they show.
  const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const coverNotes = (i: number) => {
    const units = slides[i]?.units ?? [];
    const cover = units.find((unit) => unit.matches("header.deck-cover, header.deck-title"));
    const inReferences = units.some((unit) => unit.closest(".deck-references"));
    const lede = textOf(cover?.querySelector(".deck-cover-lede"));
    const title = textOf(cover?.querySelector("h1, h2"));
    const sectionTitles = Array.from(root.querySelectorAll("header.deck-section"), (h) => textOf(h.querySelector("h1, h2"))).filter(Boolean);
    const list = (items: string[]) => (items.length ? `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>` : "");
    if (inReferences) return "<p>The chapter's sources, numbered in the order they are first cited.</p><ul><li>Each title opens its paper in a new tab.</li><li>Point out one or two worth reading first.</li></ul>";
    if (!cover) return "";
    if (cover.matches(".deck-end")) {
      const next = textOf(cover.querySelector("a"));
      return `<p>${esc(textOf(cover.querySelector(".deck-cover-subject")) || "The end")}: thank the audience and take questions.</p>` +
        (sectionTitles.length ? `<p>Recap the sections:</p>${list(sectionTitles)}` : "") + (next ? `<p>Next time: ${esc(next)}.</p>` : "");
    }
    if (cover.matches(".notes-cover")) return `<p>Welcome. These are the notes on <strong>${esc(title)}</strong>.</p>${lede ? `<p>${esc(lede)}</p>` : ""}`;
    if (cover.matches(".deck-section")) return `<p>${esc(textOf(cover.querySelector(".deck-cover-chapter")))}: <strong>${esc(title)}</strong>.</p>${lede ? `<p>${esc(lede)}</p>` : ""}`;
    if (cover.matches(".deck-title")) return "";
    return `<p>${esc(textOf(cover.querySelector(".deck-cover-chapter")))}: <strong>${esc(title)}</strong>. Say what this chapter covers:</p>${list(sectionTitles)}`;
  };
  let inPresenter = -1;
  const syncPresenter = (force = false) => {
    const pw = presenter();
    if (!pw || (!force && inPresenter === index)) return;
    inPresenter = index;
    const d = pw.document;
    d.documentElement.dataset.theme = html.dataset.theme === "dark" ? "dark" : "light";
    const slide = slides[index];
    const own = slides.filter((s) => s.part === slide?.part);
    const k = own.indexOf(slide!) + 1;
    d.getElementById("count")!.textContent = `Slide ${index + 1} of ${slides.length}`;
    d.getElementById("part")!.textContent = own.length > 1 ? `notes shared by ${own.length} slides (${k} of ${own.length})` : "";
    d.getElementById("title")!.textContent = slideTitle(index) || "Untitled slide";
    const notes = slide ? parts[slide.part].filter((unit) => unit.matches(".presenter-notes")) : [];
    d.getElementById("notes")!.innerHTML = notes.length
      ? notes.map((note) => note.innerHTML).join("")
      : coverNotes(index) || '<p class="none">No presenter notes for this slide.</p>';
    d.getElementById("next")!.textContent = index + 1 < slides.length ? slideTitle(index + 1) || "Untitled slide" : "End of the slides";
    d.title = `Notes: ${slideTitle(index) || "slide " + (index + 1)}`;
  };
  // The clock: time since the tab was opened.
  const clock = win.setInterval(() => {
    const pw = presenter();
    const started = Number(pw?.document.body.dataset.started);
    if (!pw || !started) return;
    const s = Math.floor((Date.now() - started) / 1000);
    const pad = (n: number) => String(n).padStart(2, "0");
    pw.document.getElementById("clock")!.textContent = `${s >= 3600 ? `${Math.floor(s / 3600)}:` : ""}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }, 1000);
  // Keys pressed in the presenter tab move the slides.
  const presenterKey = (key: string) => {
    if (!host.isConnected || stopped) return false;
    const at = now === "page" ? currentInStack() : index;
    let to: number;
    if (key === "ArrowRight" || key === "PageDown" || key === " " || key === "n") to = at + 1;
    else if (key === "ArrowLeft" || key === "PageUp" || key === "Backspace") to = at - 1;
    else if (key === "Home") to = 0;
    else if (key === "End") to = slides.length - 1;
    else return false;
    show(to);
    syncPresenter();
    return true;
  };
  shared.abhyasaPresenterKey = presenterKey;
  const openPresenter = () => {
    let pw = presenter();
    if (!pw) {
      pw = win.open("", "abhyasa-presenter");
      if (!pw) return;
      shared.abhyasaPresenter = pw;
      const d = pw.document;
      d.open();
      d.write(
        `<!doctype html><html lang="en" translate="no"><head><meta charset="utf-8"><title>Presenter notes</title><style>${PRESENTER_STYLE}</style></head>` +
          `<body><div id="presenter"><header><span id="count"></span><span id="part"></span><span id="clock">00:00</span></header>` +
          `<h1 id="title"></h1><main id="notes"></main>` +
          `<footer><b>Next</b><span id="next"></span><span class="keys">← → move the slides</span></footer></div></body></html>`,
      );
      d.close();
      d.body.dataset.started = String(Date.now());
      // Whichever page's slides are running now answers the keys.
      d.addEventListener("keydown", (event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (shared.abhyasaPresenterKey?.(event.key)) event.preventDefault();
      });
    }
    syncPresenter(true);
    pw.focus();
  };

  /* Input ------------------------------------------------------------------ */

  const onKey = (event: KeyboardEvent) => {
    if (!host.isConnected) return stop();
    // Presenting: no Select All either (selection is off while presenting).
    if (now !== "page" && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
      event.preventDefault();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, [contenteditable]")) return;
    const key = event.key;
    if (key === "p" || key === "P") openPresenter();
    else if (now === "page") {
      // In the stack the page scrolls as usual; the arrow keys go slide by slide.
      if (key === "ArrowRight") show(currentInStack() + 1);
      else if (key === "ArrowLeft") show(currentInStack() - 1);
      else return;
    } else if (key === "ArrowRight" || key === "PageDown" || key === " " || key === "n") show(index + 1);
    else if (key === "ArrowLeft" || key === "PageUp" || key === "Backspace") show(index - 1);
    else if (key === "Home") show(0);
    else if (key === "End") show(slides.length - 1);
    else if (key === "f" && doc.fullscreenEnabled) setMode(now === "full" ? "window" : "full");
    else if (key === "Escape" && !doc.fullscreenElement) leave();
    else return;
    event.preventDefault();
  };

  const onClick = (event: MouseEvent) => {
    if (!host.isConnected) return stop();
    const target = event.target as HTMLElement;
    const link = target.closest<HTMLAnchorElement>("a[href]");
    if (!link) {
      // A click on a slide (not on a link or a control) selects it: Present and
      // Full screen then start there.
      if (now === "page" && host.contains(target) && !target.closest("button, input, select, textarea, label, summary")) {
        const y = (event.clientY - host.getBoundingClientRect().top) / pz();
        const at = frames.findIndex((frame) => y >= frame.top && y < frame.top + frameHeight());
        if (at >= 0) select(at);
      }
      return;
    }
    const url = new URL(link.href, win.location.href);
    const samePage = url.origin === win.location.origin && url.pathname === win.location.pathname;
    const destination = samePage && url.hash ? targetOf(url.hash) : null;
    if (destination && now === "page") {
      // A menu entry, heading, citation or footnote link on the page: bring its
      // whole slide into view (frame and all, not just the line), select it so
      // Present starts there, and keep the address.
      const at = slideOf(destination);
      if (at >= 0) {
        event.preventDefault();
        if (win.location.hash !== url.hash) win.history.pushState(null, "", url.hash);
        select(at);
        show(at);
      }
    } else if (destination) {
      // Presenting: go to its slide.
      event.preventDefault();
      show(slideOf(destination), false);
    } else if (now !== "page" && host.contains(link) && !link.hasAttribute("download") && link.target !== "_blank") {
      // Leaving the page from a presentation: put the page back first.
      leave();
    }
  };

  let touch: { x: number; y: number } | null = null;
  const onTouchStart = (event: TouchEvent) => {
    const t = event.touches[0];
    touch =
      event.touches.length === 1 && !(event.target as Element).closest("canvas, pre, .table-scroll")
        ? { x: t.clientX, y: t.clientY }
        : null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    if (!touch || now === "page") return;
    const t = event.changedTouches[0];
    const dx = t.clientX - touch.x;
    const dy = t.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.5 * Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
  };

  /* Start and stop ----------------------------------------------------- */

  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    delete (host as HTMLElement & { abhyasaSlides?: Controller }).abhyasaSlides;
    if (doc.fullscreenElement) void doc.exitFullscreen().catch(() => {});
    unfreeze();
    doc.removeEventListener("keydown", onKey);
    doc.removeEventListener("click", onClick, true);
    host.removeEventListener("touchstart", onTouchStart);
    host.removeEventListener("touchend", onTouchEnd);
    doc.removeEventListener("fullscreenchange", syncFullscreen);
    win.removeEventListener("resize", onResize);
    win.removeEventListener("hashchange", openAtHash);
    clearTimeout(resizeTimer);
    clearTimeout(checkTimer);
    win.clearInterval(clock);
    if (shared.abhyasaPresenterKey === presenterKey) delete shared.abhyasaPresenterKey;
    win.removeEventListener("scroll", onScroll);
    watcher?.disconnect();
    clearStack();
    host.classList.remove("slides", "presenting", "slides-page");
    host.style.removeProperty("zoom");
    host.style.removeProperty("width");
    host.removeAttribute("aria-roledescription");
    clearTitles();
    for (const el of [...units, ...containers]) el.classList.remove("slide-off");
    for (const unit of units) unit.style.removeProperty("zoom");
    html.style.overflow = overflow;
  }

  const controller: Controller = { setMode, stop };
  (host as HTMLElement & { abhyasaSlides?: Controller }).abhyasaSlides = controller;
  host.setAttribute("aria-roledescription", "slides");
  doc.addEventListener("keydown", onKey);
  doc.addEventListener("click", onClick, true);
  host.addEventListener("touchstart", onTouchStart, { passive: true });
  host.addEventListener("touchend", onTouchEnd);
  doc.addEventListener("fullscreenchange", syncFullscreen);
  win.addEventListener("resize", onResize);
  win.addEventListener("scroll", onScroll, { passive: true });
  setMode("page");
  if (mode !== "page") setMode(mode);
  // Open at the slide a link points to (…#section-…, …#heading), and come back
  // to it on Back and Forward.
  const openAtHash = () => {
    const target = now === "page" ? targetOf(win.location.hash) : null;
    const at = target ? slideOf(target) : -1;
    if (at < 0) return;
    select(at);
    show(at, false);
  };
  const openedAt = Date.now();
  if (mode === "page") openAtHash();
  win.addEventListener("hashchange", openAtHash);
  watcher?.observe(root);
  // Text set in the web fonts is a different size: cut again once they're in.
  void doc.fonts?.ready.then(() => {
    if (stopped) return;
    paginate();
    // The cut moved the slides: land on the linked one again, if the page just opened.
    if (Date.now() - openedAt < 3000) openAtHash();
  });
  return controller;
}
