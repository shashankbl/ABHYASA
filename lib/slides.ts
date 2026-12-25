/**
 * Presents a note as slides, in the window or full screen.
 *
 * The note isn't rebuilt: its own blocks (the title header, then each
 * paragraph, figure, table, heading, notebook cell) are grouped into slides,
 * and all but the current slide's blocks are hidden. Diagrams and sketches are
 * the same live elements as on the page, so they stay interactive, and
 * numbering (sections, sidenotes, equations, figures) matches the page.
 *
 * A slide starts at the title, at every `##` and `###` heading (a `###` right
 * after a `##` stays with it) and at a `---` rule.
 *
 * Every slide carries "© <owner>" in its bottom-left corner and its number in
 * the bottom-right one.
 *
 * Downloads run this same function: lib/export.ts inlines its source with
 * `String(startPresentation)`. So it must stay self-contained: no imports and
 * nothing from outside its own body.
 */
export function startPresentation(host: HTMLElement, fullscreen: boolean, owner: string): void {
  const article = host.querySelector<HTMLElement>(".with-margin");
  if (!article || host.classList.contains("presenting")) return;
  const doc = host.ownerDocument;
  const win = doc.defaultView ?? window;

  /* Blocks and slides ------------------------------------------------------ */

  const CONTAINERS = ".prose, .notebook, .nb-markdown";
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
  collect(article);

  const isHeading = (el: HTMLElement) => /^H[1-6]$/.test(el.tagName);
  const slides: HTMLElement[][] = [];
  let current: HTMLElement[] = [];
  for (const unit of units) {
    const starts = unit.matches("header.note-header, h2, h3, hr");
    const keepWithHeading = unit.tagName === "H3" && current.length > 0 && current.every(isHeading);
    if (starts && current.length > 0 && !keepWithHeading) {
      slides.push(current);
      current = [];
    }
    if (unit.tagName !== "HR") current.push(unit);
  }
  if (current.length > 0) slides.push(current);
  if (slides.length === 0) return;

  const slideOf = (el: Element) => slides.findIndex((slide) => slide.some((unit) => unit.contains(el)));

  // Begin where the reader is: the last slide that starts above a third of the window.
  let index = 0;
  if (win.scrollY > 0) {
    slides.forEach((slide, i) => {
      if (slide[0].getBoundingClientRect().top <= win.innerHeight / 3) index = i;
    });
  }

  /* Controls ------------------------------------------------------------- */

  const icon = (paths: string) =>
    `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const ICONS = {
    prev: icon('<path d="M15 5l-7 7 7 7"/>'),
    next: icon('<path d="M9 5l7 7-7 7"/>'),
    expand: icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
    shrink: icon('<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>'),
    close: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
  };
  const controls = doc.createElement("div");
  controls.className = "slide-controls";
  controls.setAttribute("role", "toolbar");
  controls.setAttribute("aria-label", "Slides");
  controls.innerHTML =
    `<button type="button" data-act="prev" aria-label="Previous slide" title="Previous (←)">${ICONS.prev}</button>` +
    `<span class="slide-count" aria-live="polite"></span>` +
    `<button type="button" data-act="next" aria-label="Next slide" title="Next (→ or space)">${ICONS.next}</button>` +
    (doc.fullscreenEnabled ? `<button type="button" data-act="full"></button>` : "") +
    `<button type="button" data-act="exit" aria-label="End the presentation" title="End (Esc)">${ICONS.close}</button>`;
  const progress = doc.createElement("div");
  progress.className = "slide-progress";
  progress.setAttribute("aria-hidden", "true");
  const copyright = doc.createElement("p");
  copyright.className = "slide-copyright";
  copyright.textContent = `© ${owner}`;
  const number = doc.createElement("p");
  number.className = "slide-number";
  number.setAttribute("aria-hidden", "true");
  const count = controls.querySelector<HTMLElement>(".slide-count")!;
  const fullButton = controls.querySelector<HTMLButtonElement>('[data-act="full"]');

  /* Showing a slide ------------------------------------------------------- */

  const show = (i: number) => {
    index = Math.max(0, Math.min(slides.length - 1, i));
    const on = new Set(slides[index]);
    for (const unit of units) unit.classList.toggle("slide-off", !on.has(unit));
    for (const box of containers) {
      box.classList.toggle("slide-off", !slides[index].some((unit) => box.contains(unit)));
    }
    count.textContent = `${index + 1} / ${slides.length}`;
    number.textContent = String(index + 1);
    progress.style.width = `${((index + 1) / slides.length) * 100}%`;
    host.scrollTop = 0;
  };

  // Larger type on large screens: lay the slide out as on a window about
  // 1150 by 650 pixels, then scale it to fill the screen.
  const fit = () => {
    const zoom = Math.min(2.4, Math.max(1, Math.min(win.innerWidth / 1150, win.innerHeight / 650)));
    host.style.setProperty("zoom", String(Math.round(zoom * 100) / 100));
  };

  const syncFullscreen = () => {
    if (!fullButton) return;
    const on = doc.fullscreenElement === host;
    fullButton.innerHTML = on ? ICONS.shrink : ICONS.expand;
    fullButton.setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
    fullButton.title = on ? "Leave full screen (F)" : "Full screen (F)";
  };
  const toggleFullscreen = () => {
    if (doc.fullscreenElement) void doc.exitFullscreen().catch(() => {});
    else void host.requestFullscreen?.().catch(() => {});
  };

  /* Input ------------------------------------------------------------------ */

  const onKey = (event: KeyboardEvent) => {
    if (!host.isConnected) return stop();
    if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, [contenteditable]")) return;
    const key = event.key;
    if (key === "ArrowRight" || key === "PageDown" || key === " " || key === "n") show(index + 1);
    else if (key === "ArrowLeft" || key === "PageUp" || key === "Backspace" || key === "p") show(index - 1);
    else if (key === "Home") show(0);
    else if (key === "End") show(slides.length - 1);
    else if (key === "f" && fullButton) toggleFullscreen();
    else if (key === "Escape" && !doc.fullscreenElement) stop();
    else return;
    event.preventDefault();
  };

  const onClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    const act = target.closest<HTMLElement>(".slide-controls [data-act]")?.dataset.act;
    if (act === "prev") show(index - 1);
    else if (act === "next") show(index + 1);
    else if (act === "full") toggleFullscreen();
    else if (act === "exit") stop();
    if (act) return;
    const link = target.closest<HTMLAnchorElement>("a[href]");
    if (!link) return;
    const href = link.getAttribute("href") ?? "";
    if (href.startsWith("#")) {
      // A citation, footnote or heading link: go to the slide that holds it.
      const id = decodeURIComponent(href.slice(1));
      const destination = id && doc.getElementById(id);
      const slide = destination ? slideOf(destination) : -1;
      if (slide >= 0) {
        event.preventDefault();
        show(slide);
        if (destination) destination.scrollIntoView({ block: "center" });
      }
    } else if (!link.hasAttribute("download") && link.target !== "_blank") {
      // Leaving the page: put it back first.
      stop();
    }
  };

  let touch: { x: number; y: number } | null = null;
  const onTouchStart = (event: TouchEvent) => {
    const t = event.touches[0];
    touch = event.touches.length === 1 && !(event.target as Element).closest("canvas") ? { x: t.clientX, y: t.clientY } : null;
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

  const html = doc.documentElement;
  const overflow = html.style.overflow;
  let stopped = false;

  function stop() {
    if (stopped) return;
    stopped = true;
    if (doc.fullscreenElement === host) void doc.exitFullscreen().catch(() => {});
    doc.removeEventListener("keydown", onKey);
    host.removeEventListener("click", onClick, true);
    host.removeEventListener("touchstart", onTouchStart);
    host.removeEventListener("touchend", onTouchEnd);
    doc.removeEventListener("fullscreenchange", syncFullscreen);
    win.removeEventListener("resize", fit);
    controls.remove();
    progress.remove();
    copyright.remove();
    number.remove();
    host.classList.remove("presenting");
    host.style.removeProperty("zoom");
    host.removeAttribute("aria-roledescription");
    for (const el of [...units, ...containers]) el.classList.remove("slide-off");
    html.style.overflow = overflow;
    // Back on the page, at the slide that was showing.
    if (host.isConnected) slides[index][0].scrollIntoView({ block: "start" });
  }

  if (fullscreen && doc.fullscreenEnabled) void host.requestFullscreen().catch(() => {});
  html.style.overflow = "hidden";
  host.classList.add("presenting");
  host.setAttribute("aria-roledescription", "slides");
  host.append(progress, copyright, number, controls);
  doc.addEventListener("keydown", onKey);
  host.addEventListener("click", onClick, true);
  host.addEventListener("touchstart", onTouchStart, { passive: true });
  host.addEventListener("touchend", onTouchEnd);
  doc.addEventListener("fullscreenchange", syncFullscreen);
  win.addEventListener("resize", fit);
  fit();
  syncFullscreen();
  show(index);
}
