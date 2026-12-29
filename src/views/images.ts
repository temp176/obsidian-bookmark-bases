import { ListValue, setIcon, type App, type TFile, type Value } from "obsidian";
import { webUrl } from "../utils/links";
import { externalImages, type BodyImage } from "../utils/externalImages";

function resolve(
  app: App,
  file: TFile,
  raw: string,
  automatic: boolean,
): string | undefined {
  if (!raw || /[\p{Cc}\\]/u.test(raw)) return;
  const text = raw.trim();
  const target =
    /^!?\[\[([^|\]]+)(?:\|[^\]]*)?\]\]$/.exec(text)?.[1] ??
    /^!\[[^\]]*\]\(([^()]+)\)$/.exec(text)?.[1] ??
    text;
  const remote = webUrl(target);
  if (remote)
    return automatic && remote.startsWith("https://") ? remote : undefined;
  try {
    const path = decodeURIComponent(target);
    if (!path || /[:\\?#|\p{Cc}]/u.test(path) || /^[~/]/.test(path)) return;
    const asset = app.metadataCache.getFirstLinkpathDest(path, file.path);
    if (
      asset &&
      asset.vault === app.vault &&
      /^(png|jpe?g|gif|webp|avif|bmp|ico)$/i.test(asset.extension)
    ) {
      return app.vault.getResourcePath(asset);
    }
  } catch {
    /* A malformed path must not prevent the rest of the row rendering. */
  }
  return;
}

function* values(value: Value | null) {
  if (value instanceof ListValue) {
    for (let i = 0; i < value.length(); i++) yield value.get(i).toString();
  } else if (value) yield value.toString();
}

// Only compensate for a collapsed slot above the reader. Measure at the time
// of the failure, so scrolling during a pending read is never undone.
function removeThumbnail(img: HTMLImageElement) {
  const row = img.closest("article");
  let scroller: HTMLElement | null = img.closest(".bookmark-bases-view");
  while (
    scroller &&
    (scroller.scrollHeight <= scroller.clientHeight ||
      !/auto|scroll/.test(scroller.win.getComputedStyle(scroller).overflowY))
  ) {
    scroller = scroller.parentElement;
  }
  const grid = row?.parentElement;
  if (
    !grid ||
    !scroller ||
    !row ||
    row.getBoundingClientRect().bottom >
      Math.max(0, scroller.getBoundingClientRect().top)
  ) {
    img.remove();
    return;
  }
  const before = grid.getBoundingClientRect().bottom;
  img.remove();
  scroller.scrollTop += grid.getBoundingClientRect().bottom - before;
}

// One observer per redraw. Keep the read limit across generations, even though
// cachedRead itself cannot be aborted.
export class BookmarkImages {
  private generation = 0;
  private observer?: IntersectionObserver;
  private waiting = new Map<Element, () => Promise<void>>();
  private queue: (() => Promise<void>)[] = [];
  private active = 0;
  // Remember empty scans only. Never retain note text or external URLs.
  private emptyScans = new WeakMap<TFile, number>();
  reset(root: HTMLElement) {
    this.generation++;
    this.observer?.disconnect();
    this.observer = undefined;
    this.waiting.clear();
    this.queue = [];
    for (const img of Array.from(root.querySelectorAll("img"))) {
      img.onerror = null;
      img.removeAttribute("src");
    }
  }
  private pump() {
    while (this.active < 3 && this.queue.length) {
      const job = this.queue.shift();
      if (!job) break;
      this.active++;
      void job().finally(() => {
        this.active--;
        this.pump();
      });
    }
  }
  private enqueue(element: HTMLElement, job: () => Promise<void>) {
    const Observer = element.ownerDocument.defaultView?.IntersectionObserver;
    if (!Observer) {
      this.queue.push(job);
      this.pump();
      return;
    }
    if (!this.observer) {
      const generation = this.generation;
      this.observer = new Observer(
        (entries) => {
          if (this.generation !== generation) return;
          for (const item of entries) {
            if (!item.isIntersecting) continue;
            const task = this.waiting.get(item.target);
            if (task) this.queue.push(task);
            this.waiting.delete(item.target);
            this.observer?.unobserve(item.target);
          }
          this.pump();
        },
        { rootMargin: "250px" },
      );
    }
    this.waiting.set(element, job);
    this.observer.observe(element);
  }
  favicon(
    parent: HTMLElement,
    app: App,
    file: TFile,
    value: Value | null,
    automatic: boolean,
  ) {
    const icon = parent.createSpan({
      cls: "bookmark-bases-site-icon",
      attr: { "aria-hidden": "true" },
    });
    const generation = this.generation;
    for (const raw of values(value)) {
      const src = resolve(app, file, raw, automatic);
      if (!src) continue;
      const img = icon.createEl("img");
      img.alt = "";
      img.referrerPolicy = "no-referrer";
      img.loading = "lazy";
      img.onerror = () => {
        if (generation !== this.generation) return;
        img.remove();
        setIcon(icon, "globe");
      };
      img.src = src;
      return;
    }
    setIcon(icon, "globe");
  }
  thumbnail(
    parent: HTMLElement,
    app: App,
    file: TFile,
    property: Value | null,
    source: unknown,
    automatic: boolean,
  ) {
    const generation = this.generation;
    const path = file.path;
    const current = () => generation === this.generation && path === file.path;
    const useBody = source === "body" || source === "fallback";
    const modified = file.stat?.mtime;
    let scan =
      automatic &&
      useBody &&
      (modified === undefined || this.emptyScans.get(file) !== modified);

    function* bodyCandidates(external: BodyImage[]) {
      // Only the parser can authorize an external URL. Metadata supplies
      // local wiki and Markdown embeds, possibly in a different order.
      const embeds = app.metadataCache.getFileCache(file)?.embeds ?? [];
      let index = 0;
      for (const embed of [...embeds].sort(
        (a, b) => a.position.start.offset - b.position.start.offset,
      )) {
        while (index < external.length) {
          const item = external[index];
          if (!item || item.offset > embed.position.start.offset) break;
          index++;
          yield item.url;
        }
        const src = resolve(app, file, embed.link, false);
        if (src) yield src;
      }
      for (const item of external.slice(index)) yield item.url;
    }

    function* candidates() {
      if (source !== "body") {
        for (const raw of values(property)) {
          const src = resolve(app, file, raw, automatic);
          if (src) yield src;
        }
      }
      // Never and cached negative scans need no body read. Otherwise wait
      // until we know if an HTTPS image precedes the first local embed.
      if (useBody && !scan) yield* bodyCandidates([]);
    }
    let choices = candidates();
    const seen = new Set<string>();
    let img: HTMLImageElement | undefined;
    const stale = () =>
      app.vault.getFileByPath(path) !== file || file.stat?.mtime !== modified;
    const next = () => {
      if (!current()) return;
      if (img && stale()) {
        img.onerror = null;
        removeThumbnail(img);
        return;
      }
      let src: string | undefined;
      do {
        src = choices.next().value || undefined;
      } while (src && seen.has(src));
      if (!src && !scan) {
        if (img) removeThumbnail(img);
        return;
      }
      if (!img) {
        img = parent.createEl("img", { cls: "bookmark-bases-thumbnail" });
        img.alt = "";
        img.loading = "lazy";
        img.referrerPolicy = "no-referrer";
        img.onerror = next;
      }
      if (src) {
        seen.add(src);
        img.src = src;
        return;
      }
      scan = false;
      img.removeAttribute("src");
      const pending = img;
      this.enqueue(parent, async () => {
        if (!current()) return;
        if (stale()) {
          removeThumbnail(pending);
          return;
        }
        let body: string | undefined;
        try {
          body = await app.vault.cachedRead(file);
        } catch {
          // A read failure still leaves indexed local embeds available.
        }
        if (!current()) return;
        if (stale()) {
          removeThumbnail(pending);
          return;
        }
        const external = body === undefined ? [] : externalImages(body);
        if (body !== undefined && !external.length && modified !== undefined)
          this.emptyScans.set(file, modified);
        choices = bodyCandidates(external);
        next();
      });
    };
    next();
  }
}
