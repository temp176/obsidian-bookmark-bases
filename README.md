# Bookmark Bases

English · [日本語](README.ja.md)

![Obsidian 1.12.4+](https://img.shields.io/badge/Obsidian-1.12.4%2B-7C3AED?logo=obsidian&logoColor=white) [![MIT License](https://img.shields.io/badge/License-MIT-green)](LICENSE) [![GitHub Release](https://img.shields.io/github/v/release/temp176/obsidian-bookmark-bases?label=Release)](https://github.com/temp176/obsidian-bookmark-bases/releases/latest) [![CI](https://github.com/temp176/obsidian-bookmark-bases/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/temp176/obsidian-bookmark-bases/actions/workflows/check.yml)

Bookmark Bases adds the **Bookmarks** layout to Obsidian Bases. Browse saved links as a list or cards, using your existing Markdown notes.

[Install](#install-manually) · [Sample](#try-the-sample-bookmarks) · [Properties](#map-properties) · [Layout](#layout) · [Editing](#edit-bookmarks) · [Images](#images) · [Privacy](#external-images-and-privacy) · [Build](#build-from-source)

![Two sample bookmark cards](docs/preview.png)

*Static preview using synthetic notes and substitute icons. This is not an Obsidian screenshot.*

Titles with an external-link icon open HTTP(S) URLs without embedded credentials. Other titles and the file button open the note. Use Bases for search, filters, sorting and grouping. No specific folder or note type is required.

## Install manually

1. In Obsidian 1.12.4 or later, enable **Bases** under **Settings → Core plugins**.
2. Download `main.js`, `manifest.json` and `styles.css` from **Assets** in the [latest release](https://github.com/temp176/obsidian-bookmark-bases/releases/latest).
3. Create `.obsidian/plugins/bookmark-bases/` in your vault and put all three files directly inside it.
4. Reload Obsidian and enable **Bookmark Bases** under **Settings → Community plugins**.
5. Open a base and add a view with the **Bookmarks** layout.

## Try the sample bookmarks

Copy the entire [examples](examples/) folder to the root of a test vault. Open `examples/Bookmarks.base` to compare **Reading list**, **Cards**, **Compact reading** and **Natural cards**. Open `examples/Embed.md` to see embedded views.

Garden uses herbs.png for its cover and favicon. 図書室 embeds the image in the note body. Offline has no image.

## Map properties

Under **Properties**, map your own fields or disable the defaults. The default keys are `title`, `source`, `site`, `domain`, `author`, `description`, `image`, `favicon`, `created`, `published`, `tags`, `status`, `favorite`.

Use **Visibility** to choose fields. Hiding source opens the note from the title. Hiding title shows the filename. Site falls back to domain and then the source host even when Show domain is off.

## Layout

**List arrangement** defaults to Normal. Compact puts the title first, combines site, domain, author and dates into a wrapping line, then shows the description. **Compact spacing** still only reduces spacing in either layout. The external-link icon marks valid web titles.

In Cards, **Card height** defaults to Equal within each row. Natural lets each card end after its content. The next row still starts below the tallest card. **Description lines** offers 1, 2, 3 (default), 5 and Unlimited. Use Visibility to hide the description.

**Maximum columns** is available only in Cards and keeps its value in List. Pane width limits the actual column count. Each group starts a new row, so two notes leave one slot empty in a three-column grid.

## Edit bookmarks

**Back up your notes first.** Saving can reformat YAML and remove comments. Editing is off by default. Enable each field separately under **Editing** for the current view.

- **Tags** — Press **+**, select a suggestion or type a tag and press Enter. Choose **Save** to apply or **Cancel** to discard.
- **Status** — Define options in the view or manage shared presets in plugin settings. Choose Dot or Colored pill for colors. **No status** clears a value even with no custom options. Preset **None** disables editing.
- **Favorite** — Select the star to save immediately.

Only compatible Markdown frontmatter fields are editable (tag list, text status, boolean favorite). Missing fields are created on save. File and formula mappings are read-only. Tag changes merge with the latest list. Conflicting status or favorite edits are rejected. Reopen the editor after a conflict.

## Images

Set size and cropping in **Images**. Use a vault path or wiki link for local images. Hide images to skip thumbnail processing.

**Image source** defaults to Property. Note body looks for indexed local embeds such as `![[herbs.png]]` or `![Herbs](herbs.png)`. Property or note body tries the property first and falls back on missing, blocked or failed images. A working property skips body scanning. Body candidates are tried in document order, skipping blocked or failed images. With **Never**, only local embeds indexed by Obsidian are eligible. Automatic merges these with inline HTTPS Markdown images outside frontmatter, code and comments. If the read fails, indexed local images remain available.

External body images support single-line Markdown such as `![Cover]( <https://example.org/a%20b.jpg> "Title" )`, whitespace around the destination and optional single-quoted, double-quoted or parenthesized titles. Encode spaces inside URLs. Use angle brackets for deeply nested parentheses. Reference-style external images, nested alt text, multiline markup, HTML and plain URLs are outside this parser's scope. No image is written back.

**Favicon** uses the mapped favicon property. It accepts local raster files (including ICO) and permitted HTTPS URLs. A missing, blocked or broken icon falls back to a globe beside site information. Hide favicon to remove both. No domain lookup is performed.

## External images and privacy

External images default to **Never**. **Automatic** applies across this vault and allows HTTPS image requests to hosts specified by visible image or favicon properties and eligible note body images when selected, potentially including redirects. Hosts can see your IP, request path and query string. Use only trusted sources. Opening a title sends you to its destination. No page extraction, automatic favicon discovery, analytics, registration or separate sync.

## Build from source

Use Node.js 24.

```sh
npm ci
npm run lint
npm run typecheck
npm run build
TEST_ARTIFACT=1 npm test
npm audit
```

Tests use jsdom and simulated Obsidian APIs. See the [device checklist](QA.md).

## License and acknowledgments

Independent project for saved links. With the author's explicit permission, editing, preset, settings, styling and test code was adapted from [Post Bases 1.1.3](https://github.com/temp176/obsidian-post-bases/tree/1.1.3) by contributor temp176. See [MIT license](LICENSE). Post Bases is not required to run Bookmark Bases.
