import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { loadModule } from "./helpers/loadModule.mjs";
import { build } from "esbuild";

const { webUrl } = await loadModule("src/utils/links.ts");
test("only strict HTTP(S) links without credentials", () => {
  for (const url of [
    "data:text/html,foo",
    "javascript:alert(1)",
    "https:///host",
    "http://a:b@host",
    "http://@host",
    "http://ho\nst",
    "file:///a",
    "https://host\\evil",
  ])
    assert.equal(webUrl(url), undefined);
  assert.equal(webUrl("https://example.org"), "https://example.org/");
});
const source = process.env.TEST_ARTIFACT
  ? readFileSync("main.js", "utf8")
  : (
      await build({
        entryPoints: ["src/main.ts"],
        bundle: true,
        external: ["obsidian"],
        format: "cjs",
        target: "es2021",
        write: false,
      })
    ).outputFiles[0].text;
function setup() {
  const { window: w } = new JSDOM("<body></body>", { pretendToBeVisual: true });
  const doc = w.document;
  Object.assign(w.HTMLElement.prototype, {
    win: w,
    createEl(name, opt = {}) {
      const child = doc.createElement(name);
      child.className = typeof opt === "string" ? opt : opt.cls || "";
      child.textContent = opt.text ?? "";
      for (const [k, v] of Object.entries(opt.attr || {}))
        child.setAttribute(k, v);
      this.append(child);
      return child;
    },
    createDiv(opts) {
      return this.createEl("div", opts);
    },
    createSpan(opts) {
      return this.createEl("span", opts);
    },
    onWindowMigrated() {
      return () => {};
    },
    addClass(cls) {
      this.classList.add(cls);
    },
    toggleClass(cls, on) {
      this.classList.toggle(cls, on);
    },
    empty() {
      this.replaceChildren();
    },
    setText(text) {
      this.textContent = text;
    },
    instanceOf(type) {
      return this instanceof type;
    },
  });
  w.DocumentFragment.prototype.createEl = w.HTMLElement.prototype.createEl;
  const module = {};
  const api = {
    Plugin: class {
      loadData() {
        return {};
      }
      addCommand() {}
      addSettingTab() {}
      registerBasesView(id, spec) {
        this.id = id;
        this.spec = spec;
        return true;
      }
    },
    PluginSettingTab: class {},
    BasesView: class {
      clean = [];
      register(cb) {
        this.clean.push(cb);
      }
      unload() {
        this.clean.forEach((cb) => cb());
      }
    },
    Modal: class {
      constructor(app) {
        this.app = app;
        this.modalEl = doc.body.createDiv();
        this.contentEl = this.modalEl.createDiv();
      }
      setTitle() {}
      open() {
        this.onOpen();
      }
      close() {
        this.onClose();
        this.modalEl.remove();
      }
    },
    Notice: class {},
    Platform: { isIosApp: true },
    setIcon(el, name) {
      el.dataset.icon = name;
    },
    getFrontMatterInfo(text) {
      return {
        contentStart: text.match(/^---\n[\s\S]*?\n---\n/u)?.[0].length ?? 0,
      };
    },
    getAllTags: () => ["#work"],
    ListValue: class {
      constructor(items) {
        this.items = items;
      }
      length() {
        return this.items.length;
      }
      get(index) {
        return this.items[index];
      }
    },
    NullValue: class {},
    BooleanValue: class {},
  };
  runInNewContext(source, {
    createFragment: () => doc.createDocumentFragment(),
    module,
    require: (name) => {
      assert.equal(name, "obsidian");
      return api;
    },
    URL,
    HTMLButtonElement: w.HTMLButtonElement,
    CSS: { escape: (x) => x },
  });
  return {
    w,
    doc,
    ListValue: api.ListValue,
    plugin: new module.exports.default(),
  };
}
const tick = () => new Promise((resolve) => setImmediate(resolve));
test("load plugin, render native groups, edit, redraw, unload", async () => {
  const { w, doc, plugin } = setup();
  const file = { path: "a.md", extension: "md", basename: "a" };
  const fm = {
    source: "javascript:void(0)",
    title: "<b>hello</b>",
    status: "inbox",
    favorite: false,
    tags: [],
    image: "https://example.org/test.png",
  };
  let writes = 0,
    opened = 0;
  plugin.app = {
    metadataCache: { getFileCache: () => ({ frontmatter: fm }) },
    vault: { getFileByPath: () => file, getMarkdownFiles: () => [file] },
    fileManager: {
      processFrontMatter: async (f, cb) => {
        cb(fm);
        writes++;
      },
    },
    workspace: { getLeaf: () => ({ openFile: () => opened++ }) },
  };
  await plugin.onload();
  assert.equal(plugin.id, "bookmark-bases-bookmarks");
  const view = plugin.spec.factory({}, doc.body);
  const values = { bookmarkStatusOptions: ["inbox", "done"] };
  view.app = plugin.app;
  view.config = {
    get: (k) => values[k],
    getAsPropertyId: (k) => values[k] ?? null,
  };
  assert.deepEqual(
    Array.from(plugin.spec.options(view.config), (group) => group.displayName),
    ["Properties", "Layout", "Visibility", "Editing", "Images", "Status"],
  );
  const group = {
    key: "Today",
    hasKey: () => true,
    entries: [{ file, getValue: (id) => fm[id.slice(5)] ?? null }],
  };
  view.data = { groupedData: [group] };
  const q = (s) => doc.querySelector(s);
  view.onDataUpdated();
  assert.equal(q("h3").textContent, "Today");
  assert.equal(q("a,img,b,select"), null);
  q(".bookmark-bases-title").click();
  assert.equal(opened, 1);
  assert.equal(writes, 0);
  fm.source = "https://example.org/";
  Object.assign(values, {
    bookmarkEnableTagEditing: true,
    bookmarkEnableStatusEditing: true,
    bookmarkEnableFavoriteEditing: true,
    bookmarkLayout: "cards",
  });
  view.onDataUpdated();
  assert.equal(q("a").href, fm.source);
  assert.ok(q(".is-cards"));
  const select = q("select");
  select.focus();
  select.value = "done";
  select.dispatchEvent(new w.Event("change"));
  select.dispatchEvent(new w.Event("change"));
  await tick();
  assert.equal(writes, 1);
  assert.equal(fm.status, "done");
  const root = q(".bookmark-bases-view");
  for (const k of ["clientHeight", "scrollHeight", "offsetHeight"])
    Object.defineProperty(root, k, { value: 320 });
  view.onDataUpdated();
  assert.equal(doc.activeElement, root);
  assert.equal(root.style.minHeight, "320px");
  q(".bookmark-bases-favorite").click();
  await tick();
  assert.equal(fm.favorite, true);
  q(".bookmark-bases-edit-tags").click();
  const input = q("input");
  input.value = "idea";
  input.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Enter" }));
  assert.equal(fm.tags.length, 0);
  view.onDataUpdated();
  q(".mod-cta").click();
  await tick();
  assert.equal(fm.tags.join(), "idea");
  assert.equal(doc.activeElement, q(".bookmark-bases-edit-tags"));
  view.setExternalMode("automatic");
  assert.equal(q("img").src, fm.image);
  fm.image = "http://example.org/p.png";
  view.onDataUpdated();
  assert.equal(q("img"), null);
  values.bookmarkField_status = "formula.state";
  view.onDataUpdated();
  assert.equal(q("select"), null);
  const scroll = doc.body;
  scroll.style.overflowY = "auto";
  Object.defineProperty(scroll, "clientHeight", { value: 100 });
  Object.defineProperty(scroll, "scrollHeight", { value: 600 });
  scroll.scrollTop = 90;
  q("article").getBoundingClientRect = () => ({ top: -25, bottom: 40 });
  view.onDataUpdated();
  assert.equal(scroll.scrollTop, 115);
  group.entries = [];
  view.onDataUpdated();
  assert.equal(q("article"), null);
  plugin.onunload();
  assert.equal(root.style.minHeight, "");
  assert.equal(root.isConnected, false);
  w.close();
});

test("render 500 synthetic entries and retain standalone reading position", async () => {
  const { w, doc, plugin } = setup();
  plugin.app = { metadataCache: { getFileCache: () => ({}) } };
  await plugin.onload();
  const view = plugin.spec.factory({}, doc.body);
  view.app = plugin.app;
  view.config = { get: () => null, getAsPropertyId: () => null };
  const entries = Array.from({ length: 500 }, (_, i) => ({
    file: { path: i + ".md", extension: "md", basename: String(i) },
    getValue: () => null,
  }));
  view.data = { groupedData: [{ hasKey: () => false, entries }] };
  view.onDataUpdated();
  const root = doc.querySelector(".bookmark-bases-view");
  root.style.overflowY = "auto";
  Object.defineProperty(root, "clientHeight", { value: 400 });
  Object.defineProperty(root, "scrollHeight", { value: 50000 });
  root.scrollTop = 300;
  const rows = root.querySelectorAll("article");
  assert.equal(rows.length, 500);
  rows[3].getBoundingClientRect = () => ({ top: -10, bottom: 50 });
  entries.splice(0, 1);
  view.onDataUpdated();
  assert.equal(root.scrollTop, 310);
  plugin.onunload();
  w.close();
});

async function singleBookmark(t, fm, values = {}) {
  const { w, doc, plugin, ListValue } = setup();
  const file = {
    path: "examples/Garden.md",
    extension: "md",
    basename: "Garden",
  };
  let writes = 0;
  plugin.app = {
    metadataCache: { getFileCache: () => ({ frontmatter: fm }) },
    vault: { getFileByPath: () => file },
    fileManager: {
      processFrontMatter: async (target, change) => {
        assert.equal(target, file);
        writes++;
        change(fm);
      },
    },
  };
  await plugin.onload();
  const view = plugin.spec.factory({}, doc.body);
  view.app = plugin.app;
  view.config = {
    get: (k) => values[k],
    getAsPropertyId: (k) => values[k] ?? null,
  };
  view.data = {
    groupedData: [
      {
        hasKey: () => false,
        entries: [
          {
            file,
            getValue(id) {
              const value = fm[id.slice(5)];
              return Array.isArray(value)
                ? new ListValue(value)
                : (value ?? null);
            },
          },
        ],
      },
    ],
  };
  t.after(() => {
    plugin.onunload();
    w.close();
  });
  return {
    app: plugin.app,
    view,
    plugin,
    file,
    w,
    writes: () => writes,
    render(selector) {
      view.onDataUpdated();
      return doc.querySelector(selector);
    },
  };
}

test("Never allows local sample PNG in both layouts, hides images on request and blocks HTTPS", async (t) => {
  const image = readFileSync("examples/Garden.md", "utf8").match(
    /^image: (.+)$/m,
  )[1];
  assert.equal(readFileSync(image).readUInt32BE(0), 0x89504e47);
  const fm = { image },
    values = {};
  const { app, render } = await singleBookmark(t, fm, values);
  const asset = { extension: "png", path: image, vault: app.vault };
  app.metadataCache.getFirstLinkpathDest = (path, from) => {
    assert.equal(path, image);
    assert.equal(from, "examples/Garden.md");
    return asset;
  };
  app.vault.getResourcePath = (f) => {
    assert.equal(f, asset);
    return "app://local/herbs.png";
  };
  assert.equal(render("img").src, "app://local/herbs.png");
  values.bookmarkLayout = "cards";
  fm.image = "[[examples/herbs.png]]";
  assert.equal(render(".is-cards img").src, "app://local/herbs.png");
  values.bookmarkShow_image = false;
  assert.equal(render("img"), null);
  values.bookmarkShow_image = true;
  fm.image = "https://example.org/herbs.png";
  assert.equal(render("img"), null);
});

test("site label falls back to domain then host independently of domain visibility", async (t) => {
  const fm = { source: "https://example.org/path" };
  const values = { bookmarkShow_domain: false };
  const { render } = await singleBookmark(t, fm, values);
  const meta = () => render(".bookmark-bases-meta")?.textContent;
  assert.equal(meta(), "example.org");
  fm.domain = "custom.example";
  assert.equal(meta(), "custom.example");
  fm.site = "Herbs";
  assert.equal(meta(), "Herbs");
  values.bookmarkShow_site = false;
  assert.equal(meta(), undefined);
  values.bookmarkShow_domain = true;
  assert.equal(meta(), "custom.example");
  values.bookmarkShow_site = true;
  delete fm.site;
  assert.equal(meta(), "custom.example");
  values.bookmarkShow_source = false;
  assert.ok(render("button.bookmark-bases-title"));
});

test("empty status choices allow explicit clearing only, while None stays read-only", async (t) => {
  const fm = { status: "legacy", keep: true };
  const values = {
    bookmarkEnableStatusEditing: true,
    bookmarkStatusOptions: [],
    bookmarkStatusPreset: "none",
  };
  const { render, w, writes } = await singleBookmark(t, fm, values);
  assert.equal(render("select"), null);
  values.bookmarkStatusPreset = "custom";
  const select = render("select");
  assert.equal(select.value, "legacy");
  assert.equal(select.options[1].textContent, "No status");
  assert.equal(writes(), 0);
  select.value = "";
  select.dispatchEvent(new w.Event("change"));
  await tick();
  assert.deepEqual(fm, { keep: true });
  assert.equal(render("select"), null);
  assert.equal(writes(), 1);
});

for (const layout of ["list", "cards"]) {
  test(
    layout +
      " groups tags separately from ordered actions across visibility changes",
    async (t) => {
      const tags = ["one", "long".repeat(40), "three", "four", "five"];
      const status = "pending".repeat(20);
      const fm = { tags, status, favorite: false };
      const values = {
        bookmarkLayout: layout,
        bookmarkEnableTagEditing: true,
        bookmarkEnableStatusEditing: true,
        bookmarkEnableFavoriteEditing: true,
        bookmarkStatusOptions: [status, "done"],
      };
      const { render, w, writes } = await singleBookmark(t, fm, values);
      const footer = () => render(".bookmark-bases-footer");
      let row = footer();
      assert.equal(row.children.length, 2);
      const [labels, actions] = row.children;
      const style = w.document.createElement("style");
      style.textContent = readFileSync("styles.css", "utf8");
      w.document.head.append(style);
      assert.deepEqual(
        [...row.querySelectorAll("*")].filter(
          (el) => w.getComputedStyle(el).marginInlineStart === "auto",
        ),
        [actions],
      );
      assert.equal(labels.className, "bookmark-bases-tags");
      assert.equal(actions.className, "bookmark-bases-actions");
      assert.deepEqual(
        [...labels.querySelectorAll(".bookmark-bases-tag")].map(
          (el) => el.textContent,
        ),
        tags.map((tag) => "#" + tag),
      );
      assert.deepEqual(
        [...row.querySelectorAll("button,select")].map((el) =>
          el.tagName === "SELECT" ? "select" : el.className,
        ),
        [
          "bookmark-bases-edit-tags",
          "select",
          "bookmark-bases-favorite",
          "bookmark-bases-note",
        ],
      );
      assert.equal(actions.querySelector("select").value, status);
      assert.equal(actions.lastElementChild.className, "bookmark-bases-note");
      assert.equal(row.closest("article").querySelector("img"), null);
      actions.querySelector(".bookmark-bases-favorite").focus();
      row = footer();
      assert.equal(
        w.document.activeElement,
        row.querySelector(".bookmark-bases-favorite"),
      );
      values.bookmarkShow_tags = false;
      values.bookmarkShow_status = false;
      values.bookmarkShow_favorite = false;
      row = footer();
      assert.equal(row.children.length, 1);
      assert.equal(row.firstElementChild.className, "bookmark-bases-actions");
      assert.equal(row.firstElementChild.children.length, 1);
      assert.equal(
        row.querySelector("button").className,
        "bookmark-bases-note",
      );
      values.bookmarkShow_status = true;
      values.bookmarkEnableStatusEditing = false;
      row = footer();
      assert.equal(
        row.querySelector(
          ".bookmark-bases-actions > .bookmark-bases-status-pill",
        ).textContent,
        status,
      );
      assert.equal(row.querySelector("select"), null);
      assert.equal(writes(), 0);
    },
  );
}

test("card column setting follows layout without resetting the saved limit", async (t) => {
  const { w, doc, plugin } = setup();
  plugin.app = { metadataCache: { getFileCache: () => ({}) } };
  await plugin.onload();
  t.after(() => {
    plugin.onunload();
    w.close();
  });
  const view = plugin.spec.factory({}, doc.body);
  const values = { bookmarkColumns: "four" };
  view.app = plugin.app;
  view.config = { get: (k) => values[k], getAsPropertyId: () => null };
  const options = plugin.spec.options(view.config);
  assert.equal(options[0].displayName, "Properties");
  const columns = options[1].items.find(
    (item) => item.key === "bookmarkColumns",
  );
  assert.equal(columns.default, "three");
  assert.equal(columns.shouldHide(), true);
  view.data = {
    groupedData: ["inbox", "organized"].map((key, index) => ({
      key,
      hasKey: () => true,
      entries: Array.from({ length: 2 - index }, (_, i) => ({
        file: { extension: "md", path: key + i + ".md", basename: key + i },
        getValue: () => null,
      })),
    })),
  };
  for (const layout of ["cards", "list", "cards"]) {
    values.bookmarkLayout = layout;
    assert.equal(columns.shouldHide(), layout !== "cards");
    view.onDataUpdated();
    const root = doc.querySelector(".bookmark-bases-view");
    assert.equal(root.dataset.columns, "four");
    assert.equal(root.classList.contains("is-cards"), layout === "cards");
    assert.deepEqual(
      [...root.querySelectorAll(".bookmark-bases-grid")].map(
        (grid) => grid.childElementCount,
      ),
      [2, 1],
    );
  }
});

test("new layout options preserve old defaults and keep card and list choices separate", async (t) => {
  const cfg = {};
  const fm = {
    source: "https://example.org",
    title: "Long".repeat(40),
    site: "Garden",
    created: "2026-01-01",
    author: "Editor",
    description: "Text ".repeat(120),
  };
  const { view, plugin, render, w } = await singleBookmark(t, fm, cfg);
  const controls = plugin.spec.options(view.config).flatMap((g) => g.items);
  const option = (key) => controls.find((o) => o.key === "bookmark" + key);
  assert.equal(option("CardHeight").default, "equal");
  assert.equal(option("CardHeight").shouldHide(), true);
  assert.equal(option("ListArrangement").default, "normal");
  assert.equal(option("DescriptionLines").default, "three");
  assert.equal(option("ImageSource").default, "property");
  assert.equal(option("Show_favicon").default, true);
  assert.ok(option("Field_favicon"));
  const order = () =>
    [...render(".bookmark-bases-copy").children].map((el) =>
      el.className.replace("bookmark-bases-", ""),
    );
  assert.deepEqual(order(), ["meta", "title", "description", "meta"]);
  cfg.bookmarkCompact = true;
  assert.deepEqual(order(), ["meta", "title", "description", "meta"]);
  cfg.bookmarkListArrangement = "compact";
  assert.deepEqual(order(), ["title", "meta", "description"]);
  assert.match(
    w.document.querySelector(".bookmark-bases-meta").textContent,
    /Garden.*Editor.*2026/,
  );
  assert.equal(
    w.document.querySelector("a .bookmark-bases-external").dataset.icon,
    "external-link",
  );
  assert.ok(
    w.document.querySelector(".bookmark-bases-site-icon[data-icon=globe]"),
  );
  cfg.bookmarkLayout = "cards";
  cfg.bookmarkCardHeight = "natural";
  assert.equal(option("CardHeight").shouldHide(), false);
  assert.equal(option("ListArrangement").shouldHide(), true);
  assert.deepEqual(order(), ["meta", "title", "description", "meta"]);
  assert.equal(
    w.document.querySelector(".is-cards").dataset.cardheight,
    "natural",
  );
  cfg.bookmarkLayout = "list";
  assert.deepEqual(order(), ["title", "meta", "description"]);
  cfg.bookmarkLayout = "cards";
  for (const lines of ["one", "two", "three", "five", "unlimited"]) {
    cfg.bookmarkDescriptionLines = lines;
    const root = render(".is-cards");
    assert.equal(root.dataset.cardheight, "natural");
    assert.equal(root.dataset.descriptionlines, lines);
    assert.equal(
      root.querySelector(".bookmark-bases-description").textContent,
      fm.description.trim(),
    );
  }
  cfg.bookmarkShow_description = false;
  fm.source = "https://user@host/path";
  assert.equal(
    render(".bookmark-bases-description, .bookmark-bases-external, a"),
    null,
  );
  assert.ok(w.document.querySelector("button.bookmark-bases-title"));
});

test("favicon mapping respects visibility, external policy, errors and fallback", async (t) => {
  const fm = { site: "Example", favicon: "https://example.org/icon.png" };
  const cfg = {};
  const { app, view, render, w } = await singleBookmark(t, fm, cfg);
  const icon = () => w.document.querySelector(".bookmark-bases-site-icon");
  assert.equal(render("img"), null);
  assert.equal(icon().dataset.icon, "globe");
  view.setExternalMode("automatic");
  const img = icon().querySelector("img");
  assert.equal(img.src, fm.favicon);
  assert.equal(img.referrerPolicy, "no-referrer");
  img.dispatchEvent(new w.Event("error"));
  assert.equal(icon().dataset.icon, "globe");
  fm.favicon = "https://bad@host/path";
  assert.equal(render("img"), null);
  cfg.bookmarkField_favicon = "note.logo";
  fm.logo = "[[stamp.ico]]";
  app.metadataCache.getFirstLinkpathDest = () => ({
    vault: app.vault,
    extension: "ico",
  });
  app.vault.getResourcePath = () => "app://local/stamp.ico";
  view.setExternalMode("never");
  assert.equal(icon().querySelector("img").src, "app://local/stamp.ico");
  cfg.bookmarkShow_favicon = false;
  assert.equal(render(".bookmark-bases-site-icon"), null);
  assert.equal(
    w.document.querySelector(".bookmark-bases-meta").textContent,
    "Example",
  );
});

test("fallback uses local body embeds in order after invalid or failed properties, without reading note text", async (t) => {
  const fm = { image: "cover.png" };
  const cfg = { bookmarkImageSource: "fallback" };
  const { app, w, render, writes } = await singleBookmark(t, fm, cfg);
  const embed = (link, offset) => ({ link, position: { start: { offset } } });
  app.metadataCache.getFileCache = () => ({
    frontmatter: fm,
    embeds: [
      embed("last.jpg", 40),
      embed("first%20image.png", 12),
      embed("note.md", 0),
    ],
  });
  app.metadataCache.getFirstLinkpathDest = (path) => ({
    path,
    extension: path.split(".").pop(),
    vault: app.vault,
  });
  app.vault.getResourcePath = (f) => "app://local/" + f.path;
  let reads = 0;
  app.vault.cachedRead = async () => {
    reads++;
    return "";
  };
  const img = render("img");
  assert.equal(img.src, "app://local/cover.png");
  img.dispatchEvent(new w.Event("error"));
  assert.equal(img.src, "app://local/first%20image.png");
  img.dispatchEvent(new w.Event("error"));
  assert.equal(img.src, "app://local/last.jpg");
  img.dispatchEvent(new w.Event("error"));
  assert.equal(w.document.querySelector("img"), null);
  fm.image = "https://example.org/x";
  assert.equal(render("img").src, "app://local/first%20image.png");
  fm.image = "![alt](cover.png)";
  assert.equal(render("img").src, "app://local/cover.png");
  cfg.bookmarkImageSource = "body";
  assert.equal(render("img").src, "app://local/first%20image.png");
  cfg.bookmarkShow_image = false;
  assert.equal(render("img"), null);
  assert.equal(reads, 0);
  assert.equal(writes(), 0);
});

test("only permitted HTTPS inline body images outside YAML, comments and code are requested", async (t) => {
  const cfg = { bookmarkImageSource: "body" };
  const { app, view, w, render, writes } = await singleBookmark(
    t,
    { image: "https://example.org/property.png" },
    cfg,
  );
  let reads = 0;
  app.vault.cachedRead = async () => {
    reads++;
    return [
      "---",
      "key: ![](https://example.org/yaml)",
      "---",
      "~~~",
      "![](https://example.org/fence)",
      "~~~",
      "<!-- ![](https://example.org/comment) -->",
      "\x60![](https://example.org/code)\x60",
      "![](https://user:secret@example.org/test)",
      "![](http://example.org/insecure)",
      "![photo](https://example.org/ok.jpg)",
    ].join("\n");
  };
  assert.equal(render("img"), null);
  assert.equal(reads, 0);
  view.setExternalMode("automatic");
  const pending = w.document.querySelector("img");
  assert.equal(pending.hasAttribute("src"), false);
  await tick();
  assert.equal(pending.src, "https://example.org/ok.jpg");
  assert.equal(reads, 1);
  cfg.bookmarkShow_image = false;
  assert.equal(render("img"), null);
  assert.equal(reads, 1);
  assert.equal(writes(), 0);
});

test("defer scans until visible and discard stale reads on redraw, permission change and unload", async (t) => {
  const cfg = { bookmarkImageSource: "body" };
  const { app, view, w, render } = await singleBookmark(t, {}, cfg);
  let target,
    callback,
    finish,
    disconnected = 0,
    reads = 0;
  w.IntersectionObserver = class {
    constructor(cb) {
      callback = cb;
    }
    observe(el) {
      target = el;
    }
    unobserve() {}
    disconnect() {
      disconnected++;
    }
  };
  app.vault.cachedRead = () =>
    new Promise((resolve) => {
      finish = resolve;
      reads++;
    });
  view.setExternalMode("automatic");
  for (const change of [
    () => render("article"),
    () => view.setExternalMode("never"),
    () => view.unload(),
  ]) {
    view.setExternalMode("automatic");
    const img = w.document.querySelector("img");
    const before = reads;
    callback([{ isIntersecting: false, target }]);
    assert.equal(reads, before);
    callback([{ isIntersecting: true, target }]);
    assert.equal(reads, before + 1);
    change();
    finish("![](https://example.org/stale.png)");
    await tick();
    assert.equal(img.hasAttribute("src"), false);
    assert.equal(w.document.querySelector("img[src]"), null);
  }
  assert.ok(disconnected >= 3);
});

test("empty body slots collapse, retain scroll above the reader and invalidate on edit", async (t) => {
  const { app, view, w, file, render } = await singleBookmark(
    t,
    {},
    { bookmarkImageSource: "body" },
  );
  file.stat = { mtime: 10 };
  let count = 0;
  app.vault.cachedRead = async () => {
    count++;
    return count === 1 ? "nothing" : "![](https://example.org/image.png)";
  };
  render("article");
  const root = w.document.querySelector(".bookmark-bases-view");
  root.style.overflowY = "auto";
  Object.defineProperty(root, "clientHeight", { value: 300 });
  Object.defineProperty(root, "scrollHeight", { value: 1500 });
  root.scrollTop = 600;
  view.setExternalMode("automatic");
  const grid = root.querySelector(".bookmark-bases-grid");
  grid.getBoundingClientRect = () => ({
    bottom: grid.querySelector("img") ? 900 : 840,
  });
  grid.querySelector("article").getBoundingClientRect = () => ({ bottom: -5 });
  await tick();
  assert.equal(root.scrollTop, 540);
  assert.equal(render("img"), null);
  assert.equal(count, 1);
  file.stat.mtime++;
  const next = render("img");
  await tick();
  assert.equal(next.src, "https://example.org/image.png");
});

test("only three body reads per view and no queued reads survive an unload", async (t) => {
  const { app, view } = await singleBookmark(
    t,
    {},
    { bookmarkImageSource: "body" },
  );
  const jobs = [];
  app.vault.cachedRead = () => new Promise((resolve) => jobs.push(resolve));
  const group = view.data.groupedData[0];
  group.entries = Array.from({ length: 9 }, (_, i) => ({
    ...group.entries[0],
    file: { path: i + ".md", extension: "md", basename: String(i) },
  }));
  app.vault.getFileByPath = path => group.entries.find(e => e.file.path === path)?.file;
  view.setExternalMode("automatic");
  assert.equal(jobs.length, 3);
  jobs[0]("");
  await tick();
  assert.equal(jobs.length, 4);
  view.unload();
  for (const finish of jobs) finish("");
  await tick();
  assert.equal(jobs.length, 4);
});

test("do not use results for replaced files or retry body scans after a read error", async (t) => {
  const { app, view, w, render, file } = await singleBookmark(
    t,
    {},
    { bookmarkImageSource: "fallback" },
  );
  let done;
  app.vault.cachedRead = () =>
    new Promise((resolve) => {
      done = resolve;
    });
  view.setExternalMode("automatic");
  app.vault.getFileByPath = () => ({ ...file });
  done("![](https://example.org/stale.png)");
  await tick();
  assert.equal(w.document.querySelector("img"), null);
  app.vault.getFileByPath = () => file;
  app.vault.cachedRead = async () => {
    throw new Error("gone");
  };
  render("article");
  await tick();
  assert.equal(w.document.querySelector("img"), null);
});

test("theme-independent site icon and thumbnail rules stay separate in each layout", async (t) => {
  const cfg = { bookmarkFit: "contain", bookmarkDescriptionLines: "two" };
  const { app, w, render } = await singleBookmark(
    t,
    {
      site: "Very long site name ".repeat(14),
      image: "cover.png",
      favicon: "icon.png",
      description: "details",
    },
    cfg,
  );
  app.metadataCache.getFirstLinkpathDest = (path) => ({
    path,
    extension: "png",
    vault: app.vault,
  });
  app.vault.getResourcePath = (f) => "app://local/" + f.path;
  const style = w.document.createElement("style");
  style.textContent = readFileSync("styles.css", "utf8");
  w.document.head.append(style);
  for (const theme of ["theme-dark", "theme-light"]) {
    w.document.body.className = theme;
    for (const layout of ["list", "cards"]) {
      cfg.bookmarkLayout = layout;
      cfg.bookmarkCardHeight = "natural";
      const root = render(".bookmark-bases-view");
      assert.equal(
        w.getComputedStyle(root).getPropertyValue("--bb-lines"),
        "2",
      );
      const icon = root.querySelector(".bookmark-bases-site-icon");
      assert.equal(w.getComputedStyle(icon).height, "1.4em");
      assert.equal(
        w.getComputedStyle(icon.querySelector("img")).width,
        "1.1em",
      );
      assert.equal(
        w.getComputedStyle(root.querySelector(".bookmark-bases-thumbnail"))
          .objectFit,
        "contain",
      );
      assert.equal(
        w.getComputedStyle(root.querySelector(".bookmark-bases-grid"))
          .alignItems === "start",
        layout === "cards",
      );
    }
  }
});

async function mixedBody(t, body, values = {}, fm = {}) {
  const fixture = await singleBookmark(t, fm, {
    bookmarkImageSource: "body",
    ...values,
  });
  const { app, view } = fixture;
  let reads = 0;
  app.vault.cachedRead = async () => {
    reads++;
    return body;
  };
  // Simulate a cache with out-of-order local wiki and Markdown embeds.
  const embeds = [
    ["![[second.png]]", "second.png"],
    ['![local](first%20image.jpg "caption")', "first%20image.jpg"],
  ]
    .filter(([markup]) => body.includes(markup))
    .map(([markup, link]) => ({
      original: markup,
      link,
      position: { start: { offset: body.indexOf(markup) } },
    }));
  app.metadataCache.getFileCache = () => ({ frontmatter: fm, embeds });
  app.metadataCache.getFirstLinkpathDest = (path) => ({
    path,
    vault: app.vault,
    extension: path.split(".").pop(),
  });
  app.vault.getResourcePath = (file) => "app://local/" + file.path;
  return {
    ...fixture,
    reads: () => reads,
    async automatic() {
      view.setExternalMode("automatic");
      await tick();
      return fixture.w.document.querySelector(".bookmark-bases-thumbnail");
    },
  };
}

const localMarkdown = '![local](first%20image.jpg "caption")';
const externalMarkdown =
  '![cover](  <https://example.org/img(1).png>  "A title" )';

test("merge allowed HTTPS, indexed Markdown and wiki images by source offset, skipping failures", async (t) => {
  const body = [
    "---",
    "title: demo",
    "---",
    "前文🌿",
    externalMarkdown,
    localMarkdown,
    "![](https://example.org/b(2).png 'caption')",
    "![[second.png]]",
  ].join("\r\n");
  const { automatic, w, reads, writes } = await mixedBody(t, body);
  const img = await automatic();
  assert.equal(img.src, "https://example.org/img(1).png");
  for (const next of [
    "app://local/first%20image.jpg",
    "https://example.org/b(2).png",
    "app://local/second.png",
  ]) {
    img.dispatchEvent(new w.Event("error"));
    assert.equal(img.src, next);
  }
  img.dispatchEvent(new w.Event("error"));
  assert.equal(img.isConnected, false);
  assert.equal(reads(), 1);
  assert.equal(writes(), 0);
});

test("local first stays ahead of HTTPS after YAML, emoji and CRLF", async (t) => {
  const body =
    "---\ntitle: demo\n---\n" +
    "🌿\r\n".repeat(40) +
    localMarkdown +
    " " +
    externalMarkdown;
  const { automatic, w } = await mixedBody(t, body);
  const img = await automatic();
  assert.equal(img.src, "app://local/first%20image.jpg");
  img.dispatchEvent(new w.Event("error"));
  assert.equal(img.src, "https://example.org/img(1).png");
});

test("Never ignores earlier external markup without a body read or external src", async (t) => {
  const { render, reads, w } = await mixedBody(
    t,
    [externalMarkdown, localMarkdown, "![[second.png]]"].join("\n"),
  );
  const img = render("img");
  assert.equal(img.src, "app://local/first%20image.jpg");
  img.dispatchEvent(new w.Event("error"));
  assert.equal(img.src, "app://local/second.png");
  img.dispatchEvent(new w.Event("error"));
  assert.equal(img.isConnected, false);
  assert.equal(reads(), 0);
});

test("fallback skips body reads until the property fails, then follows mixed order", async (t) => {
  const { automatic, w, reads } = await mixedBody(
    t,
    externalMarkdown + " " + localMarkdown,
    { bookmarkImageSource: "fallback" },
    { image: "cover.png" },
  );
  const img = await automatic();
  assert.equal(img.src, "app://local/cover.png");
  assert.equal(reads(), 0);
  img.dispatchEvent(new w.Event("load"));
  await tick();
  assert.equal(reads(), 0);
  img.dispatchEvent(new w.Event("error"));
  await tick();
  assert.equal(img.src, "https://example.org/img(1).png");
  assert.equal(reads(), 1);
});

test("skip blocked and commented images, even with titles or angle brackets", async (t) => {
  const { automatic } = await mixedBody(
    t,
    [
      '![](<https://user@example.org/private> "caption")',
      "![](http://example.org/test)",
      "%% " + externalMarkdown + " %%",
      "~~~",
      externalMarkdown,
      "~~~",
      "![]( https://example.org/ok.png (caption) )",
      localMarkdown,
    ].join("\n"),
  );
  assert.equal((await automatic()).src, "https://example.org/ok.png");
});

test("a failed body read can still use indexed local images", async (t) => {
  const { automatic, app } = await mixedBody(
    t,
    externalMarkdown + " " + localMarkdown,
  );
  app.vault.cachedRead = async () => {
    throw new Error("unavailable");
  };
  assert.equal((await automatic()).src, "app://local/first%20image.jpg");
});

test("revoking image access survives a broken view and cancels pending fallbacks", async (t) => {
  const { plugin, view, w } = await singleBookmark(t, { image: "https://example.org/test.png" });
  plugin.saveData = async () => {};
  const second = plugin.spec.factory({}, w.document.body);
  Object.assign(second, { app: view.app, config: view.config, data: view.data });
  await plugin.changeMode("automatic");
  const images = [...w.document.querySelectorAll("img[src]")];
  assert.equal(images.length, 2);
  view.onDataUpdated = () => { throw new Error("broken view"); };
  await plugin.changeMode("never");
  assert.equal(w.document.querySelectorAll("img[src]").length, 0);
  for (const img of images) assert.equal(img.onerror, null);
});

test("an old thumbnail error cannot start a scan of a changed note", async (t) => {
  const { app, view, w, file } = await singleBookmark(t,
    { image: "https://example.org/cover.png" }, { bookmarkImageSource: "fallback" });
  file.stat = { mtime: 1 };
  let reads = 0;
  app.vault.cachedRead = async () => { reads++; return ""; };
  view.setExternalMode("automatic");
  file.stat.mtime++;
  w.document.querySelector("img").dispatchEvent(new w.Event("error"));
  assert.equal(reads, 0);
  assert.equal(w.document.querySelector("img"), null);
});

test("distribution metadata and bundled copyright agree", () => {
  const json = path => JSON.parse(readFileSync(path, "utf8"));
  const manifest = json("manifest.json");
  const pkg = json("package.json");
  assert.equal(manifest.id, pkg.name);
  assert.equal(manifest.version, pkg.version);
  assert.equal(json("versions.json")[manifest.version], manifest.minAppVersion);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  if (process.env.TEST_ARTIFACT === "1") {
    assert.ok(readFileSync("main.js", "utf8").includes(readFileSync("LICENSE", "utf8")));
    assert.ok(readFileSync("styles.css", "utf8").trim());
  }
});

for (const layout of ["list", "cards"]) {
  test(layout + " keeps compact outlines inside coarse pointer targets", async (t) => {
    const fm = { tags: ["long".repeat(50)], status: "inbox" };
    const cfg = {
      bookmarkLayout: layout,
      bookmarkEnableTagEditing: true,
      bookmarkEnableStatusEditing: true,
      bookmarkStatusOptions: ["inbox", "done"],
      bookmarkStatusColor_inbox: "pink",
    };
    const { w, render, writes } = await singleBookmark(t, fm, cfg);
    const css = readFileSync("styles.css", "utf8");
    const sheet = w.document.createElement("style");
    w.document.head.append(sheet);
    const style = el => w.getComputedStyle(el);
    sheet.textContent = css;
    const desktop = render(".bookmark-bases-edit-tags");
    assert.equal(style(desktop).width, "22px");
    assert.equal(style(render(".has-status-editor")).position, "relative");

    // jsdom has no pointer media emulation or pseudo-element layout.
    sheet.textContent = css.replace(/@media \(pointer: coarse\)\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g, "$1");
    const ring = [...sheet.sheet.cssRules].find(rule =>
      rule.selectorText?.endsWith("button.bookmark-bases-edit-tags::before"),
    ).style;
    assert.equal(ring.width, "20px");
    assert.equal(ring.height, "20px");
    assert.equal(ring.getPropertyValue("inset-inline-start"), "0");
    assert.equal(ring.getPropertyValue("pointer-events"), "none");
    assert.equal(ring.getPropertyValue("box-sizing"), "border-box");
    for (const appearance of ["default", "dot", "pill"]) {
      cfg.bookmarkStatusAppearance = appearance;
      const footer = render(".bookmark-bases-footer");
      const plus = footer.querySelector(".bookmark-bases-edit-tags");
      assert.equal(style(plus).gridTemplateColumns, "20px");
      assert.equal(style(plus).justifyContent, "start");
      assert.equal(style(plus).width, "44px");
      assert.equal(style(plus).height, "44px");
      assert.equal(style(plus).minWidth, "44px");
      assert.equal(style(plus).minHeight, "44px");
      const row = footer.querySelector(".bookmark-bases-status-row");
      const pill = row.querySelector(".has-status-editor");
      const select = pill.querySelector("select");
      assert.equal(pill.dataset.statusStyle, appearance === "default" ? undefined : appearance);
      assert.equal(style(row).position, "relative");
      assert.equal(style(row).minHeight, "44px");
      assert.equal(style(pill).position, "static");
      assert.equal(style(pill).width, "max-content");
      assert.equal(style(pill).maxWidth, "100%");
      assert.equal(style(pill).minHeight, "24px");
      assert.equal(style(select).position, "absolute");
      assert.equal(style(select).height, "100%");
      assert.equal(style(select).width, "100%");
      assert.equal(style(select).opacity, "0");
      assert.ok(pill.querySelector('[data-icon="chevron-down"]'));
      select.focus();
      assert.equal(w.document.activeElement, select);
    }
    fm.status = "long".repeat(45);
    const caption = render(".bookmark-bases-status-value");
    assert.equal(style(caption).overflowWrap, "anywhere");
    assert.equal(caption.textContent, fm.status);
    cfg.bookmarkEnableStatusEditing = false;
    const readonly = render(".bookmark-bases-status-pill");
    assert.equal(style(readonly).minHeight, "24px");
    assert.equal(readonly.querySelector("select"), null);
    assert.equal(writes(), 0);
  });
}

for (const layout of ["list", "cards"]) {
  test(layout + " reduces only touch footer gaps and keeps action targets", async (t) => {
    const fm = { tags: ["web", "read"], status: "organized", favorite: false };
    const cfg = {
      bookmarkLayout: layout,
      bookmarkEnableTagEditing: true,
      bookmarkEnableFavoriteEditing: true,
      bookmarkEnableStatusEditing: true,
      bookmarkStatusOptions: ["organized", "done"],
    };
    const { w, render, writes } = await singleBookmark(t, fm, cfg);
    const sheet = w.document.createElement("style");
    w.document.head.append(sheet);
    const css = readFileSync("styles.css", "utf8");
    sheet.textContent = css;
    const style = el => w.getComputedStyle(el);
    for (const cls of ["footer", "tags", "actions"]) {
      assert.equal(style(render(".bookmark-bases-" + cls)).gap, "6px");
    }
    sheet.textContent = css.replace(/@media \(pointer: coarse\)\s*\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g, "$1");
    for (const compact of [false, true]) {
      cfg.bookmarkCompact = compact;
      for (const tags of [[], ["web", "read"], ["long".repeat(60), "two", "three", "four"]]) {
        fm.tags = tags;
        const footer = render(".bookmark-bases-footer");
        const get = cls => style(footer.querySelector(".bookmark-bases-" + cls));
        assert.equal(style(footer).gap, "2px");
        assert.equal(style(footer).flexWrap, "wrap");
        assert.equal(get("tags").gap, "4px 0");
        assert.equal(get("tags").flexWrap, "wrap");
        if (tags.length) {
          assert.equal(get("tag").padding, "1px 4px");
          assert.equal(get("tag").marginInlineEnd, "4px");
          assert.equal(get("tag").maxWidth, "calc(100% - 4px)");
        }
        assert.equal(get("actions").gap, "0");
        assert.equal(get("status-pill").padding, "0px 0.35em");
        for (const action of ["edit-tags", "favorite", "note"]) {
          const width = action === "edit-tags" ? "44px" : "36px";
          assert.equal(get(action).minWidth, width);
          assert.equal(get(action).width, width);
          assert.equal(get(action).height, "44px");
          assert.equal(get(action).minHeight, "44px");
        }
      }
    }
    assert.equal(writes(), 0);
  });
}

test("external title keeps its ending and link icon together", async (t) => {
  const fm = { source: "https://example.org", title: "" };
  const { render, w } = await singleBookmark(t, fm, {});
  const sheet = w.document.createElement("style");
  sheet.textContent = readFileSync("styles.css", "utf8");
  w.document.head.append(sheet);
  fm.title = "2026-01-17_example_2012444053405872636";
  const fileTitle = render("a.bookmark-bases-title");
  assert.equal(w.getComputedStyle(fileTitle).wordBreak, "break-all");
  assert.equal(fileTitle.textContent, fm.title);
  for (const end of ["1234", "本", "👩‍💻"]) {
    fm.title = "long_title_".repeat(6) + end;
    const link = render("a.bookmark-bases-title");
    assert.ok(!link.classList.contains("bookmark-bases-file-title"));
    const tail = link.querySelector(".bookmark-bases-title-end");
    assert.equal(link.textContent, fm.title);
    assert.equal(tail.textContent, end);
    assert.ok(tail.querySelector(".bookmark-bases-external"));
    assert.equal(w.getComputedStyle(tail).whiteSpace, "nowrap");
  }
});
