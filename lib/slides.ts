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
  const CONTAINERS = ".prose, .notebook, .nb-markdown, section.chapter, .chapter-intro, .deck-part";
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

  // Headings, and what readers don't see (edit-mode links, the Present buttons).
  const minor = (el: HTMLElement) => /^H[1-6]$/.test(el.tagName) || el.matches(".edit-only, .present-row");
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
    return holder.dataset.editPath ? { edit: `/edit?path=${encodeURIComponent(holder.dataset.editPath)}&slide=${n}` } : null;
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
  let now: Mode = mode;

  /* The stack (page mode): every slide in its own frame, one after another */

  // Frames are drawn behind the text (`back`), their footers in front
  // (`front`); spacers push each slide's first block down to its frame.
  // Nothing is moved: the note's blocks stay where React put them.
  const GAP = 16; // between frames, and above the first
  const PAD_TOP = 24;
  const PAD_BOTTOM = 8;
  const FOOT = 34; // a frame's footer: copyright, actions, number
  const back = doc.createElement("div");
  back.className = "slide-frames";
  back.setAttribute("aria-hidden", "true");
  const front = doc.createElement("div");
  front.className = "slide-frames front";
  let frames: { top: number; el: HTMLElement }[] = [];
  let spacers: HTMLElement[] = [];
  let laidHeight = 0;

  // Small screens don't reflow the slides: they are laid out at a fixed size,
  // SMALL_W by SMALL_H, and scaled down whole, like a slide on a phone.
  const SMALL_SCREEN = 960;
  const SMALL_W = 800;
  const SMALL_H = 500;
  const small = () => win.innerWidth < SMALL_SCREEN;
  // The host's zoom in the stack: frame sizes and positions are in its own
  // (unzoomed) pixels, getBoundingClientRect in on-screen ones.
  const pz = () => (now === "page" ? parseFloat(host.style.getPropertyValue("zoom")) || 1 : 1);

  // A frame fills the window between the site's sticky header and footer, in
  // the host's own pixels (a fixed height on small screens).
  const frameHeight = () => {
    if (small()) return SMALL_H;
    const chrome = doc.querySelector(".address-bar");
    const sticky = chrome && win.getComputedStyle(chrome).position === "sticky";
    const top = sticky ? Math.max(0, chrome.getBoundingClientRect().bottom) : 0;
    const footer = doc.querySelector(".site-footer");
    const below = footer ? footer.getBoundingClientRect().height : 0;
    return Math.max(320, (win.innerHeight - top - below) / pz() - 2 * GAP);
  };
  const scrollTop = () => {
    const chrome = doc.querySelector(".address-bar");
    const sticky = chrome && win.getComputedStyle(chrome).position === "sticky";
    return sticky ? Math.max(0, chrome.getBoundingClientRect().bottom) : 0;
  };

  const clearStack = () => {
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
      const first = slide.units[0];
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
      frame.style.top = `${top}px`;
      frame.style.height = `${height}px`;
      back.append(frame);
      const foot = doc.createElement("div");
      foot.className = "slide-foot";
      foot.style.top = `${top + height - FOOT}px`;
      foot.style.height = `${FOOT}px`;
      const edit = editHrefs[slide.part];
      // + Slide on the last slide of a part: the new slide file goes right after it.
      const add = edit?.add && slides[i + 1]?.part !== slide.part ? edit.add : undefined;
      foot.innerHTML =
        `<span class="slide-copyright">© ${owner.replace(/</g, "&lt;")}</span>` +
        `<span class="slide-end">` +
        button("window", "Present from this slide", "Present from this slide", ICONS.window) +
        (doc.fullscreenEnabled ? button("full", "Full screen from this slide", "Full screen from this slide", ICONS.expand) : "") +
        (edit ? `<a class="slide-edit edit-only" href="${edit.edit}">✎ Edit slide</a>` : "") +
        (add ? `<a class="slide-edit slide-add edit-only" href="${add}" title="Add a slide after this one">+ Slide</a>` : "") +
        `<span class="slide-number">${i + 1}</span></span>`;
      foot.dataset.slide = String(i);
      front.append(foot);
      frames.push({ top, el: frame });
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
    laidHeight = root.getBoundingClientRect().height;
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
    if (now === "page") return (frameHeight() - PAD_TOP - PAD_BOTTOM - FOOT) * pz();
    const box = host.getBoundingClientRect();
    const style = win.getComputedStyle(host);
    const zoom = parseFloat(host.style.getPropertyValue("zoom")) || 1;
    return box.height - (parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)) * zoom;
  };
  const tall = () => root.getBoundingClientRect().height;

  let paginating = false;
  // When the slides were last cut: a re-cut that something else asks for
  // (a slide that grew) waits a moment, so cutting can never loop.
  let cutAt = 0;
  const regrown = () =>
    !paginating && !stopped && Date.now() - cutAt > 400 && (now === "page" ? stackOff() : tall() > available() + 1);
  // Every slide opens with a title. A slide that starts with a heading (or a
  // note's title block) has one; any other gets "<the heading it continues>
  // (continued)", added in front of its first block while the slides are cut.
  const titles: HTMLElement[] = [];
  const isTitle = (el: HTMLElement) => el.matches("header.note-header, h1, h2, h3, h4, .slide-title-gen");
  const unseen = (el: HTMLElement) => el.matches(".edit-only, .present-row");
  const continuedTitle = (unit: HTMLElement, part: HTMLElement[]) => {
    const before = part.slice(0, part.indexOf(unit)).reverse();
    const heading = before.find((el) => /^H[2-4]$/.test(el.tagName));
    const text = (heading ?? unit.closest(".deck-part, [data-slides]")?.querySelector("h1"))?.textContent?.trim() ?? "";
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
        if (page.length > 0 && !page.every(minor) && tall() > room) {
          // Doesn't fit: close the slide, but don't leave its headings behind.
          const carried: HTMLElement[] = [];
          while (page.length > 1 && minor(page[page.length - 1])) carried.unshift(page.pop()!);
          next.push({ part: p, units: page });
          page = [...carried, unit];
          // A slide that doesn't start with a heading continues one: title it so.
          if (carried.length === 0 && !isTitle(unit) && !unseen(unit)) page.unshift(continuedTitle(unit, part));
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
        if (page.filter((kept) => !minor(kept)).length === 1 && !minor(unit) && tall() > room) {
          for (let tries = 0; tries < 4 && tall() > room; tries++) {
            const zoom = (parseFloat(unit.style.getPropertyValue("zoom")) || 1) * (room / tall()) * 0.98;
            unit.style.setProperty("zoom", String(Math.max(0.2, zoom)));
          }
        }
      }
      if (page.length > 0) next.push({ part: p, units: page });
    });
    slides = next;
    const at = anchor ? slides.findIndex((slide) => slide.units.includes(anchor)) : -1;
    index = Math.max(0, at);
    if (now === "page") {
      layoutStack();
      // Keep the reader's place (but don't move a page that's just opened).
      if (index > 0 || win.scrollY > 0) scrollToSlide(index, false);
    } else {
      show(index, false);
    }
    paginating = false;
    cutAt = Date.now();
  };

  const slideOf = (el: Element) => slides.findIndex((slide) => slide.units.some((unit) => unit.contains(el)));
  const targetOf = (hash: string) => {
    const id = decodeURIComponent(hash.replace(/^#/, ""));
    const el = id ? doc.getElementById(id) : null;
    return el && root.contains(el) ? el : null;
  };

  /* Controls ------------------------------------------------------------- */

  const icon = (paths: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const ICONS = {
    prev: icon('<path d="M15 5l-7 7 7 7"/>'),
    next: icon('<path d="M9 5l7 7-7 7"/>'),
    window: icon('<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>'),
    expand: icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
    shrink: icon('<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>'),
    close: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
  };
  const button = (act: string, label: string, title: string, svg: string) =>
    `<button type="button" data-act="${act}" aria-label="${label}" title="${title}">${svg}</button>`;

  const bar = doc.createElement("div");
  bar.className = "slide-bar";
  bar.innerHTML =
    `<div class="slide-progress" aria-hidden="true"></div>` +
    `<p class="slide-copyright">© ${owner.replace(/</g, "&lt;")}</p>` +
    `<div class="slide-controls" role="toolbar" aria-label="Slides">` +
    button("prev", "Previous slide", "Previous (←)", ICONS.prev) +
    `<span class="slide-count" aria-live="polite"></span>` +
    button("next", "Next slide", "Next (→)", ICONS.next) +
    button("window", "Present in the window", "Present in the window", ICONS.window) +
    (doc.fullscreenEnabled ? `<button type="button" data-act="full"></button>` : "") +
    button("close", "Back to the page", "Back to the page (Esc)", ICONS.close) +
    `</div>` +
    `<p class="slide-end"><a class="slide-edit edit-only" hidden>✎ Edit slide</a><span class="slide-number" aria-hidden="true"></span></p>`;
  const progress = bar.querySelector<HTMLElement>(".slide-progress")!;
  const count = bar.querySelector<HTMLElement>(".slide-count")!;
  const number = bar.querySelector<HTMLElement>(".slide-number")!;
  const fullButton = bar.querySelector<HTMLButtonElement>('[data-act="full"]');
  const editLink = bar.querySelector<HTMLAnchorElement>(".slide-edit")!;

  /* Showing a slide ------------------------------------------------------- */

  // One slide at a time (presenting); in the stack, scroll to it instead.
  function show(i: number, scroll = true) {
    if (now === "page") return scrollToSlide(i, scroll);
    index = Math.max(0, Math.min(slides.length - 1, i));
    render(new Set(slides[index].units));
    count.textContent = `${index + 1} / ${slides.length}`;
    number.textContent = String(index + 1);
    const edit = editHrefs[slides[index].part];
    editLink.hidden = !edit;
    if (edit) editLink.href = edit.edit;
    progress.style.width = `${((index + 1) / slides.length) * 100}%`;
    // Something grew since the slides were cut (a diagram drawn, an image loaded): cut again.
    if (regrown()) paginate();
  }

  // Presenting: lay the slide out as on a window about 1150 by 650 pixels,
  // then scale it to fill the screen (larger type on large screens). Small
  // screens: lay it out at SMALL_W by SMALL_H and scale it down to fit.
  const zoomHost = () => {
    host.style.removeProperty("zoom");
    if (now === "page") {
      if (!small()) return;
      // The host's own width becomes SMALL_W.
      const width = host.getBoundingClientRect().width;
      host.style.setProperty("zoom", String(Math.floor((width / (SMALL_W + 2 * 24)) * 1000) / 1000));
      return;
    }
    const zoom = small()
      ? Math.min(win.innerWidth / SMALL_W, win.innerHeight / (SMALL_H + 80))
      : Math.min(2.4, Math.max(1, Math.min(win.innerWidth / 1150, win.innerHeight / 650)));
    host.style.setProperty("zoom", String(Math.round(zoom * 100) / 100));
  };

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (stopped) return;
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
      if (!stopped && !paginating && (now === "page" ? stackOff() : tall() > available() + 1)) paginate();
    }, 450);
  });
  // In the stack, the slide being read follows the scroll.
  let scrollFrame = 0;
  const onScroll = () => {
    if (now !== "page" || scrollFrame) return;
    scrollFrame = win.requestAnimationFrame(() => {
      scrollFrame = 0;
      if (!paginating && frames.length > 0) index = currentInStack();
    });
  };

  const paintFullButton = () => {
    if (!fullButton) return;
    const on = doc.fullscreenElement === host;
    fullButton.innerHTML = on ? ICONS.shrink : ICONS.expand;
    fullButton.setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
    fullButton.title = on ? "Leave full screen (F)" : "Full screen (F)";
  };
  const syncFullscreen = () => {
    // The browser's own Esc leaves full screen: carry on in the window, or on the page.
    if (doc.fullscreenElement !== host && now === "full") setMode(base === "full" ? "window" : base);
    paintFullButton();
  };

  const html = doc.documentElement;
  const overflow = html.style.overflow;
  const snap = html.style.scrollSnapType;

  function setMode(next: Mode) {
    const was = now;
    // Leaving the stack: present from the slide being read.
    if (was === "page" && frames.length > 0) index = currentInStack();
    now = next;
    const presenting = next !== "page";
    host.classList.add("slides");
    host.classList.toggle("presenting", presenting);
    host.classList.toggle("slides-page", !presenting);
    html.style.overflow = presenting ? "hidden" : overflow;
    // In the stack, scrolling settles on a slide's frame.
    html.style.scrollSnapType = presenting ? snap : "y proximity";
    zoomHost();
    if (next === "full" && doc.fullscreenElement !== host && doc.fullscreenEnabled) {
      void host.requestFullscreen().catch(() => setMode("window"));
    } else if (next !== "full" && doc.fullscreenElement === host) {
      void doc.exitFullscreen().catch(() => {});
    }
    paginate();
    host.dispatchEvent(new CustomEvent("abhyasa-slides", { detail: next }));
  }

  // From the window or full screen, back to where the slides started.
  const leave = () => (base === "page" ? setMode("page") : stop());

  /* Input ------------------------------------------------------------------ */

  const onKey = (event: KeyboardEvent) => {
    if (!host.isConnected) return stop();
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, [contenteditable]")) return;
    const key = event.key;
    if (now === "page") {
      // In the stack the page scrolls as usual; the arrow keys go slide by slide.
      if (key === "ArrowRight") show(currentInStack() + 1);
      else if (key === "ArrowLeft") show(currentInStack() - 1);
      else return;
    } else if (key === "ArrowRight" || key === "PageDown" || key === " " || key === "n") show(index + 1);
    else if (key === "ArrowLeft" || key === "PageUp" || key === "Backspace" || key === "p") show(index - 1);
    else if (key === "Home") show(0);
    else if (key === "End") show(slides.length - 1);
    else if (key === "f" && fullButton) setMode(now === "full" ? "window" : "full");
    else if (key === "Escape" && !doc.fullscreenElement) leave();
    else return;
    event.preventDefault();
  };

  const onClick = (event: MouseEvent) => {
    if (!host.isConnected) return stop();
    const target = event.target as HTMLElement;
    const control = host.contains(target) ? target.closest<HTMLElement>(".slide-bar [data-act], .slide-foot [data-act]") : null;
    const act = control?.dataset.act;
    if (act) {
      // A frame's own buttons present from that frame's slide.
      const foot = control.closest<HTMLElement>(".slide-foot");
      if (foot) index = Number(foot.dataset.slide);
      if (act === "prev") show(index - 1);
      else if (act === "next") show(index + 1);
      else if (act === "window") setMode("window");
      else if (act === "full") setMode(now === "full" ? "window" : "full");
      else if (act === "close") leave();
      return;
    }
    const link = target.closest<HTMLAnchorElement>("a[href]");
    if (!link) return;
    const url = new URL(link.href, win.location.href);
    const samePage = url.origin === win.location.origin && url.pathname === win.location.pathname;
    const destination = samePage && url.hash ? targetOf(url.hash) : null;
    if (destination && now !== "page") {
      // A citation, footnote, heading or chapter link: go to its slide. (In the
      // stack every slide is on the page, so the browser just scrolls there.)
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
    if (doc.fullscreenElement === host) void doc.exitFullscreen().catch(() => {});
    doc.removeEventListener("keydown", onKey);
    doc.removeEventListener("click", onClick, true);
    host.removeEventListener("touchstart", onTouchStart);
    host.removeEventListener("touchend", onTouchEnd);
    doc.removeEventListener("fullscreenchange", syncFullscreen);
    win.removeEventListener("resize", onResize);
    clearTimeout(resizeTimer);
    clearTimeout(checkTimer);
    win.removeEventListener("scroll", onScroll);
    watcher?.disconnect();
    clearStack();
    bar.remove();
    host.classList.remove("slides", "presenting", "slides-page");
    host.style.removeProperty("zoom");
    host.removeAttribute("aria-roledescription");
    clearTitles();
    for (const el of [...units, ...containers]) el.classList.remove("slide-off");
    for (const unit of units) unit.style.removeProperty("zoom");
    html.style.overflow = overflow;
    html.style.scrollSnapType = snap;
  }

  const controller: Controller = { setMode, stop };
  (host as HTMLElement & { abhyasaSlides?: Controller }).abhyasaSlides = controller;
  host.setAttribute("aria-roledescription", "slides");
  host.append(bar);
  doc.addEventListener("keydown", onKey);
  doc.addEventListener("click", onClick, true);
  host.addEventListener("touchstart", onTouchStart, { passive: true });
  host.addEventListener("touchend", onTouchEnd);
  doc.addEventListener("fullscreenchange", syncFullscreen);
  win.addEventListener("resize", onResize);
  win.addEventListener("scroll", onScroll, { passive: true });
  paintFullButton();
  setMode(mode);
  if (mode === "page") {
    // Open at the part a link points to (…#chapter, …#heading).
    const target = targetOf(win.location.hash);
    if (target) target.scrollIntoView({ block: "start" });
  }
  watcher?.observe(root);
  // Text set in the web fonts is a different size: cut again once they're in.
  void doc.fonts?.ready.then(() => {
    if (!stopped) paginate();
  });
  return controller;
}
