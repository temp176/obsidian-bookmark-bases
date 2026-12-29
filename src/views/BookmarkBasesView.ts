import {
  BasesView,
  BooleanValue,
  ListValue,
  NullValue,
  Platform,
  setIcon,
  type BasesEntry,
  type QueryController,
} from "obsidian";
import type BookmarkBasesPlugin from "../main";
import type { ExternalMode } from "../main";
import { BookmarkTagModal } from "../components/BookmarkTagModal";
import { renderFavorite } from "../components/BookmarkFavorite";
import { renderStatus, applyStatusColor } from "../components/BookmarkStatus";
import { editTarget, saveProperty } from "../utils/propertyEditing";
import { BookmarkImages } from "./images";
import { webUrl } from "../utils/links";
import {
  getEditing,
  getPropertyMapping,
  getStatusAppearance,
  visible,
  STATUS_PRESET,
} from "./viewOptions";

export const VIEW_TYPE = "bookmark-bases-bookmarks";
const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
type Mapping = ReturnType<typeof getPropertyMapping>;

export class BookmarkBasesView extends BasesView {
  type = VIEW_TYPE;
  private root: HTMLElement;
  private modal?: BookmarkTagModal;
  private release?: () => void;
  private disposed = false;
  private images = new BookmarkImages();
  constructor(
    controller: QueryController,
    parent: HTMLElement,
    private mode: ExternalMode,
    private plugin: BookmarkBasesPlugin,
  ) {
    super(controller);
    const root = (this.root = parent.createDiv("bookmark-bases-view"));
    root.tabIndex = -1;
    this.register(
      root.onWindowMigrated(() => {
        this.release?.();
        if (this.data) this.onDataUpdated();
      }),
    );
    this.register(() => {
      this.disposed = true;
      this.images.reset(root);
      this.release?.();
      this.modal?.close();
      root.remove();
    });
  }
  refreshPreset(id: string) {
    if (this.config?.get(STATUS_PRESET) === id) this.onDataUpdated();
  }
  setExternalMode(mode: ExternalMode) {
    this.mode = mode;
    // Revoke pending fallbacks even if redraw fails before resetting images.
    if (mode === "never") this.images.reset(this.root);
    if (this.data) this.onDataUpdated();
  }
  private settings = () => {
    if (this.disposed) throw new Error("Closed view");
    return getEditing(this.config, undefined, this.plugin.presets);
  };

  onDataUpdated() {
    if (this.disposed) return;
    const { root, config } = this;
    const active = root.ownerDocument.activeElement;
    const focused = active && root.contains(active) ? active : null;
    const key = focused?.closest("article")?.dataset.key;
    const control =
      focused?.tagName === "SELECT" ? "select" : focused?.classList.item(0);
    const iosSelect = Platform.isIosApp && control === "select";
    if (iosSelect) root.focus({ preventScroll: true });
    let scroller: HTMLElement | null = root;
    while (
      scroller &&
      (scroller.clientHeight >= scroller.scrollHeight ||
        !/auto|scroll/.test(scroller.win.getComputedStyle(scroller).overflowY))
    )
      scroller = scroller.parentElement;
    // Anchor to a nearby surviving item even if filtering removes the first row.
    const edge = Math.max(
      0,
      root.getBoundingClientRect().top,
      scroller?.getBoundingClientRect().top ?? 0,
    );
    const previous = Array.from(root.querySelectorAll("article"));
    const index = previous.findIndex(
      (row) => row.getBoundingClientRect().bottom > edge,
    );
    const anchors =
      index < 0
        ? []
        : [previous[index], previous[index + 1], previous[index - 1]].map(
            (row) => ({
              id: row?.dataset.key,
              top: row?.getBoundingClientRect().top,
            }),
          );
    this.release?.();
    if (
      Platform.isIosApp &&
      root.childElementCount &&
      root.clientHeight > 0 &&
      root.scrollHeight === root.clientHeight
    ) {
      root.style.minHeight = root.offsetHeight + "px";
      const win = root.win;
      const frame = win.requestAnimationFrame(() => this.release?.());
      this.release = () => {
        win.cancelAnimationFrame(frame);
        root.style.removeProperty("min-height");
        this.release = undefined;
      };
    }
    this.images.reset(root);
    const mapping = getPropertyMapping(config);
    const editing = this.settings();
    const appearance = getStatusAppearance(
      config,
      editing.options,
      this.plugin.presets,
    );
    const fragment = createFragment();
    if (fragment.ownerDocument !== root.ownerDocument)
      root.ownerDocument.adoptNode(fragment);
    const rows = new Map<string, HTMLElement>();
    for (const group of this.data.groupedData) {
      const section = fragment.createEl("section");
      if (group.hasKey())
        section.createEl("h3", { text: group.key?.toString() || "Unassigned" });
      const grid = section.createDiv("bookmark-bases-grid");
      for (const entry of group.entries) {
        if (entry.file.extension.toLowerCase() !== "md") continue;
        const row = grid.createEl("article");
        row.dataset.key = JSON.stringify([
          group.key?.toString(),
          entry.file.path,
        ]);
        rows.set(row.dataset.key, row);
        this.renderRow(row, entry, mapping, editing, appearance);
      }
      if (!grid.childElementCount) section.remove();
    }
    root.toggleClass("is-cards", config.get("bookmarkLayout") === "cards");
    root.toggleClass("is-compact", config.get("bookmarkCompact") === true);
    for (const name of [
      "Columns",
      "Size",
      "Fit",
      "CardHeight",
      "DescriptionLines",
    ]) {
      const value = config.get("bookmark" + name);
      root.dataset[name.toLowerCase()] = typeof value === "string" ? value : "";
    }
    root.replaceChildren(fragment);
    if (!rows.size) root.createDiv({ text: "No bookmarks" });
    if (focused && !iosSelect) {
      const row = key ? rows.get(key) : undefined;
      const next =
        control && row
          ? row.querySelector<HTMLElement>(
              control === "select" ? control : "." + CSS.escape(control),
            )
          : null;
      (next ?? root).focus({ preventScroll: true });
    }
    if (scroller)
      for (const { id, top } of anchors) {
        const replacement = id && rows.get(id);
        if (!replacement || top === undefined) continue;
        scroller.scrollTop += replacement.getBoundingClientRect().top - top;
        break;
      }
  }

  private async save(...args: Parameters<typeof saveProperty>) {
    try {
      await saveProperty(...args);
    } catch (error) {
      if (!this.disposed) this.onDataUpdated();
      throw error;
    }
  }

  private renderRow(
    row: HTMLElement,
    entry: BasesEntry,
    map: Mapping,
    editing: ReturnType<typeof getEditing>,
    appearance: ReturnType<typeof getStatusAppearance>,
  ) {
    const { file } = entry;
    const mapped = (field: keyof Mapping) => {
      const id = map[field];
      const item = id ? entry.getValue(id) : null;
      return item instanceof NullValue ? null : item;
    };
    const value = (field: keyof Mapping) =>
      visible(this.config, field) ? mapped(field) : null;
    const text = (field: keyof Mapping) =>
      value(field)?.toString().trim() ?? "";
    const url = webUrl(value("source")?.toString() ?? "");
    const openNote = () => {
      void this.app.workspace.getLeaf(false).openFile(file);
    };
    const body = row.createDiv("bookmark-bases-summary");
    const automatic = this.mode === "automatic";
    if (visible(this.config, "image")) {
      const source = this.config.get("bookmarkImageSource");
      this.images.thumbnail(
        body,
        this.app,
        file,
        source === "body" ? null : value("image"),
        source,
        automatic,
      );
    }
    const copy = body.createDiv("bookmark-bases-copy");
    // Visibility controls the two labels independently of the fallback chain.
    const domain =
      mapped("domain")?.toString().trim() || (url ? new URL(url).hostname : "");
    const site = [
      ...new Set(
        [
          visible(this.config, "site") ? text("site") || domain : "",
          visible(this.config, "domain") ? domain : "",
          text("author"),
        ].filter(Boolean),
      ),
    ].join(" · ");
    const compact =
      this.config.get("bookmarkLayout") !== "cards" &&
      this.config.get("bookmarkListArrangement") === "compact";
    const dates = [text("created"), text("published")]
      .filter(Boolean)
      .join(" · ");
    const favicon = value("favicon");
    const line = [site, compact ? dates : ""].filter(Boolean).join(" · ");
    const metadata = () => {
      if (!line && !favicon) return;
      const meta = copy.createDiv("bookmark-bases-meta");
      if (visible(this.config, "favicon") && (site || favicon))
        this.images.favicon(meta, this.app, file, favicon, automatic);
      if (line) meta.createSpan({ text: line });
    };
    if (!compact) metadata();
    const title = text("title") || file.basename;
    const titleClass = /^\d{4}-\d{2}-\d{2}_\S+$/.test(title)
      ? "bookmark-bases-title bookmark-bases-file-title"
      : "bookmark-bases-title";
    if (url) {
      // Keep the last grapheme (or a short numeric suffix) with the icon.
      const end = title.match(/[0-9]{2,4}$/)?.[0] ??
        graphemes.segment(title).containing(title.length - 1)?.segment ?? "";
      const link = copy.createEl("a", {
        cls: titleClass,
        text: title.slice(0, title.length - end.length),
        attr: { href: url, target: "_blank", rel: "noopener noreferrer" },
      });
      const tail = link.createSpan({ cls: "bookmark-bases-title-end", text: end });
      setIcon(
        tail.createSpan({
          cls: "bookmark-bases-external",
          attr: { "aria-hidden": "true" },
        }),
        "external-link",
      );
    } else {
      copy.createEl("button", {
        cls: titleClass,
        text: title,
      }).onclick = openNote;
    }
    if (compact) metadata();
    const description = text("description");
    if (description)
      copy.createDiv({ cls: "bookmark-bases-description", text: description });
    if (!compact && dates)
      copy.createDiv({ cls: "bookmark-bases-meta", text: dates });
    const footer = row.createDiv("bookmark-bases-footer");
    const tagGroup = footer.createDiv("bookmark-bases-tags");
    const cache = this.app.metadataCache.getFileCache(file);
    const props = cache?.frontmatter ?? {};
    const tags = value("tags");
    const tag = (name: string) =>
      tagGroup.createSpan({
        cls: "bookmark-bases-tag",
        text: "#" + name.replace(/^#/, ""),
      });
    if (tags instanceof ListValue) {
      for (let i = 0; i < tags.length(); i++) tag(tags.get(i).toString());
    } else if (tags) tag(tags.toString());
    const target =
      cache &&
      visible(this.config, "tags") &&
      editTarget(file, props, editing, "tags");
    if (target) {
      const add = tagGroup.createEl("button", {
        cls: "bookmark-bases-edit-tags",
        attr: { "aria-label": "Edit tags for " + title },
      });
      setIcon(add, "plus");
      add.onclick = () => {
        this.modal = new BookmarkTagModal(
          this.app,
          target,
          this.settings,
          () => {
            this.modal = undefined;
            if (this.disposed) return;
            const current = Array.from(
              this.root.querySelectorAll("article"),
            ).find((r) => r.dataset.key === row.dataset.key);
            (
              current?.querySelector<HTMLElement>(
                ".bookmark-bases-edit-tags",
              ) ?? this.root
            ).focus({ preventScroll: true });
          },
        );
        this.modal.open();
      };
    }
    if (!tagGroup.childElementCount) tagGroup.remove();

    const actions = footer.createDiv("bookmark-bases-actions");
    const status =
      cache &&
      visible(this.config, "status") &&
      editTarget(file, props, editing, "status");
    if (status)
      renderStatus(
        actions,
        {
          target: status,
          save: (v) => this.save(this.app, status, v, this.settings),
        },
        appearance,
      );
    else if (text("status"))
      applyStatusColor(
        actions.createSpan({
          cls: "bookmark-bases-status-pill",
          text: text("status"),
        }),
        text("status"),
        appearance,
      );
    const fav =
      cache &&
      visible(this.config, "favorite") &&
      editTarget(file, props, editing, "favorite");
    const flag = value("favorite");
    renderFavorite(
      actions,
      {
        favorite: fav
          ? fav.initial === true
          : flag instanceof BooleanValue && flag.isTruthy(),
        notePath: file.path,
        noteLabel: title,
      },
      fav
        ? async (v) => {
            await this.save(this.app, fav, v, this.settings);
            fav.initial = v;
          }
        : undefined,
    );
    const note = actions.createEl("button", {
      cls: "bookmark-bases-note",
      attr: { "aria-label": "Open note " + file.path },
    });
    setIcon(note, "file-text");
    note.onclick = openNote;
  }
}
