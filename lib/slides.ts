/**
 * Shows a note, or a subject's chapters and their introductions, as slides.
 * The element marked `data-slides` inside `host` (a `.margin-host`) is what's
 * shown. Three modes:
 *
 * - "page": the default view. Slides in place, inside the page, between the
 *   site's header and footer, with a bar of controls under them.
 * - "window": the slides cover the browser window.
 * - "full": the slides fill the screen.
 *
 * Leaving "window" or "full" goes back to the mode the slides started in.
 *
 * The note isn't rebuilt: its own blocks (the title header, then each
 * paragraph, figure, table, heading, notebook cell) are grouped into slides,
 * and all but the current slide's blocks are hidden. Diagrams and sketches are
 * the same live elements as on the page, so they stay interactive, and
 * numbering (sections, sidenotes, equations, figures) matches the page.
 *
 * A slide starts at the title, at every `##` and `###` heading and at a `---`
 * rule; on a subject page also at every chapter and at its list of sections.
 * A heading with nothing under it yet keeps the next block on its slide.
 *
 * Every slide carries "© <owner>" in its bottom-left corner and its number in
 * the bottom-right one.
 *
 * The host fires `abhyasa-slides` (detail: the mode, or null when the slides
 * stop) so buttons elsewhere can follow along.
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

  /* Blocks and slides ------------------------------------------------------ */

  // Boxes whose children are the blocks: a note's text and notebook cells, a
  // subject page's chapters and their introductions.
  const CONTAINERS = ".prose, .notebook, .nb-markdown, section.chapter, .chapter-intro";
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

  // Headings, and what readers don't see (edit-mode links, the Slides buttons).
  const minor = (el: HTMLElement) => /^H[1-6]$/.test(el.tagName) || el.matches(".edit-only, .present-row");
  const slides: HTMLElement[][] = [];
  let current: HTMLElement[] = [];
  for (const unit of units) {
    if (unit.matches("hr, ol:empty, ul:empty")) {
      if (unit.tagName === "HR" && current.length > 0) {
        slides.push(current);
        current = [];
      }
      continue;
    }
    const starts = unit.matches("header.note-header, h2, h3, ol.sections");
    // A chapter always opens a slide; other breaks wait for something to show.
    const hard = unit.matches("h2.chapter-heading");
    if (starts && current.length > 0 && (hard || !current.every(minor))) {
      slides.push(current);
      current = [];
    }
    current.push(unit);
  }
  if (current.length > 0) slides.push(current);
  if (slides.length === 0) return null;

  // In edit mode each slide links to the editor on its own part of the file:
  // the nearest `data-edit-path` box (a note's article, a chapter's
  // introduction), and which of that file's slides it is (lib/slide-source.ts
  // cuts the source the same way).
  const editHrefs = slides.map((slide, i) => {
    const holder = slide.map((unit) => unit.closest<HTMLElement>("[data-edit-path]")).find((el) => el && root.contains(el));
    if (!holder?.dataset.editPath) return null;
    const part = slides.slice(0, i).filter((earlier) => earlier.some((unit) => holder.contains(unit))).length;
    return `/edit?path=${encodeURIComponent(holder.dataset.editPath)}&slide=${part}`;
  });

  const slideOf = (el: Element) => slides.findIndex((slide) => slide.some((unit) => unit.contains(el)));
  const targetOf = (hash: string) => {
    const id = decodeURIComponent(hash.replace(/^#/, ""));
    const el = id ? doc.getElementById(id) : null;
    return el && root.contains(el) ? el : null;
  };

  let index = 0;
  const base: Mode = mode;
  let now: Mode = mode;
  if (mode === "page") {
    // Open at the part a link points to (…#chapter, …#heading).
    const target = targetOf(win.location.hash);
    if (target) index = Math.max(0, slideOf(target));
  } else if (win.scrollY > 0) {
    // Begin where the reader is: the last slide that starts above a third of the window.
    slides.forEach((slide, i) => {
      if (slide[0].getBoundingClientRect().top <= win.innerHeight / 3) index = i;
    });
  }

  /* Controls ------------------------------------------------------------- */

  const icon = (paths: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const ICONS = {
    prev: icon('<path d="M15 5l-7 7 7 7"/>'),
    next: icon('<path d="M9 5l7 7-7 7"/>'),
    window: icon('<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>'),
    expand: icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
    shrink: icon('<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>'),
    page: icon('<path d="M6 3h8l4 4v14H6z"/><path d="M9 11h6M9 14h6M9 17h4"/>'),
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
    button("page", "Show as one page", "Show as one page", ICONS.page) +
    button("close", "Back to the page", "Back to the page (Esc)", ICONS.close) +
    `</div>` +
    `<p class="slide-end"><a class="slide-edit edit-only" hidden>✎ Edit slide</a><span class="slide-number" aria-hidden="true"></span></p>`;
  const progress = bar.querySelector<HTMLElement>(".slide-progress")!;
  const count = bar.querySelector<HTMLElement>(".slide-count")!;
  const number = bar.querySelector<HTMLElement>(".slide-number")!;
  const fullButton = bar.querySelector<HTMLButtonElement>('[data-act="full"]');
  const editLink = bar.querySelector<HTMLAnchorElement>(".slide-edit")!;

  /* Showing a slide ------------------------------------------------------- */

  const show = (i: number, scroll = true) => {
    index = Math.max(0, Math.min(slides.length - 1, i));
    const on = new Set(slides[index]);
    for (const unit of units) unit.classList.toggle("slide-off", !on.has(unit));
    for (const box of containers) {
      box.classList.toggle("slide-off", !slides[index].some((unit) => box.contains(unit)));
    }
    count.textContent = `${index + 1} / ${slides.length}`;
    number.textContent = String(index + 1);
    const edit = editHrefs[index];
    editLink.hidden = !edit;
    if (edit) editLink.href = edit;
    progress.style.width = `${((index + 1) / slides.length) * 100}%`;
    if (now !== "page") host.scrollTop = 0;
    else if (scroll && host.getBoundingClientRect().top < 0) host.scrollIntoView({ block: "start" });
  };

  // Larger type on large screens when presenting: lay the slide out as on a
  // window about 1150 by 650 pixels, then scale it to fill the screen.
  const fit = () => {
    if (now === "page") return;
    const zoom = Math.min(2.4, Math.max(1, Math.min(win.innerWidth / 1150, win.innerHeight / 650)));
    host.style.setProperty("zoom", String(Math.round(zoom * 100) / 100));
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

  function setMode(next: Mode) {
    const was = now;
    now = next;
    const presenting = next !== "page";
    host.classList.add("slides");
    host.classList.toggle("presenting", presenting);
    host.classList.toggle("slides-page", !presenting);
    html.style.overflow = presenting ? "hidden" : overflow;
    if (presenting) fit();
    else host.style.removeProperty("zoom");
    if (next === "full" && doc.fullscreenElement !== host && doc.fullscreenEnabled) {
      void host.requestFullscreen().catch(() => setMode("window"));
    } else if (next !== "full" && doc.fullscreenElement === host) {
      void doc.exitFullscreen().catch(() => {});
    }
    show(index, false);
    if (was !== "page" && next === "page") host.scrollIntoView({ block: "start" });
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
      // On the page only the arrow keys turn slides; the rest scroll as usual.
      if (key === "ArrowRight") show(index + 1);
      else if (key === "ArrowLeft") show(index - 1);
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
    const act = host.contains(target) ? target.closest<HTMLElement>(".slide-bar [data-act]")?.dataset.act : undefined;
    if (act) {
      if (act === "prev") show(index - 1);
      else if (act === "next") show(index + 1);
      else if (act === "window") setMode("window");
      else if (act === "full") setMode(now === "full" ? "window" : "full");
      else if (act === "page") {
        // Remembered, as SLIDES_STORAGE_KEY (a literal here: this function can't import).
        try {
          win.localStorage.setItem("abhyasa-view", "one-page");
        } catch {}
        stop();
      }
      else if (act === "close") leave();
      return;
    }
    const link = target.closest<HTMLAnchorElement>("a[href]");
    if (!link) return;
    const url = new URL(link.href, win.location.href);
    const samePage = url.origin === win.location.origin && url.pathname === win.location.pathname;
    const destination = samePage && url.hash ? targetOf(url.hash) : null;
    if (destination) {
      // A citation, footnote, heading or chapter link (here or in the menu): go to its slide.
      event.preventDefault();
      show(slideOf(destination), false);
      if (now === "page") win.history.replaceState(win.history.state, "", url.hash);
      destination.scrollIntoView({ block: now === "page" ? "start" : "center" });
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
    if (!touch) return;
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
    win.removeEventListener("resize", fit);
    bar.remove();
    host.classList.remove("slides", "presenting", "slides-page");
    host.style.removeProperty("zoom");
    host.removeAttribute("aria-roledescription");
    for (const el of [...units, ...containers]) el.classList.remove("slide-off");
    html.style.overflow = overflow;
    // Back on the whole page, at the slide that was showing.
    if (host.isConnected) {
      slides[index][0].scrollIntoView({ block: "start" });
      host.dispatchEvent(new CustomEvent("abhyasa-slides", { detail: null }));
    }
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
  win.addEventListener("resize", fit);
  paintFullButton();
  setMode(mode);
  return controller;
}

/** localStorage: "one-page" when the reader chose to read notes as one page. */
export const SLIDES_STORAGE_KEY = "abhyasa-view";
