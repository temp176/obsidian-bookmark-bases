import {
  type Modal,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
} from "obsidian";
import { BookmarkBasesView, VIEW_TYPE } from "./views/BookmarkBasesView";
import {
  PresetStore,
  sameStatuses,
  type StatusPreset,
} from "./utils/statusPresets";
import { PresetsModal, renderPresets } from "./components/StatusPresets";
import { getViewOptions } from "./views/viewOptions";

export type ExternalMode = "never" | "automatic";

function readMode(value: unknown): ExternalMode {
  return value === "automatic" ? value : "never";
}

export default class BookmarkBasesPlugin extends Plugin {
  private readonly views = new Set<BookmarkBasesView>();
  private dialogs = new Set<Modal>();
  track(modal: Modal) {
    this.dialogs.add(modal);
    const close = modal.onClose.bind(modal);
    modal.onClose = () => {
      this.dialogs.delete(modal);
      close();
    };
  }
  onunload() {
    for (const modal of this.dialogs) modal.close();
    for (const view of this.views) view.unload();
  }
  mode: ExternalMode = "never";

  private store!: PresetStore;

  get presets() {
    return this.store.presets;
  }

  async changePreset(
    original: StatusPreset | undefined,
    draft?: StatusPreset,
  ): Promise<void> {
    await this.store.change(original, draft);
    // A rename only affects the next options panel, not the rendered cards.
    if (original && draft && sameStatuses(original, draft)) return;
    const id = original?.id ?? draft?.id;
    if (!id) return;
    for (const view of this.views) {
      try {
        view.refreshPreset(id);
      } catch {
        new Notice("Preset saved. Reopen the view to refresh it.");
      }
    }
  }

  async onload(): Promise<void> {
    let data: unknown;
    try {
      data = await this.loadData();
      this.store = new PresetStore(data, (next) => this.saveData(next));
    } catch {
      data = undefined;
      this.mode = "never";
      this.store = new PresetStore({}, () =>
        Promise.reject(new Error("Settings unavailable")),
      );
      new Notice(
        "Could not load plugin settings. External images and settings changes are disabled until reload.",
      );
    }
    this.addCommand({
      id: "manage-status-presets",
      name: "Manage status presets",
      callback: () => new PresetsModal(this).open(),
    });
    if (data && typeof data === "object" && "externalImages" in data) {
      this.mode = readMode(data.externalImages);
    }
    this.addSettingTab(new BookmarksSettings(this));
    const registered = this.registerBasesView(VIEW_TYPE, {
      name: "Bookmarks",
      icon: "lucide-layout-grid",
      options: (config) => getViewOptions(config, this.presets),
      factory: (controller, containerEl) => {
        const view = new BookmarkBasesView(
          controller,
          containerEl,
          this.mode,
          this,
        );
        this.views.add(view);
        view.register(() => this.views.delete(view));
        return view;
      },
    });

    if (!registered) {
      new Notice(
        `Bases is disabled. Enable it, then disable and re-enable ${this.manifest.name}.`,
      );
    }
  }

  async changeMode(mode: ExternalMode): Promise<void> {
    await this.store.update({ externalImages: mode });
    this.mode = mode;
    let failed = false;
    for (const view of this.views) {
      try {
        view.setExternalMode(mode);
      } catch {
        failed = true;
      }
    }
    if (failed) new Notice("Image policy saved. Reopen affected views to refresh them.");
  }
}

class BookmarksSettings extends PluginSettingTab {
  constructor(private readonly bookmarks: BookmarkBasesPlugin) {
    super(bookmarks.app, bookmarks);
  }

  private readonly nameLabel = "External images";
  private readonly description =
    "Applies to all views of this plugin in this vault. Automatic contacts HTTPS image hosts for enabled thumbnails, note body images and favicons. Hosts receive your IP address and the requested URL, including query parameters.";

  private readonly presetLabel = "Status presets";
  private readonly presetDescription =
    "Create reusable sets of status values and colors.";

  getSettingDefinitions() {
    return [
      {
        name: this.nameLabel,
        desc: this.description,
        render: (setting: Setting) => this.addModeControl(setting),
      },
      {
        name: this.presetLabel,
        desc: this.presetDescription,
        render: (setting: Setting) => {
          setting.settingEl.addClass("bookmark-bases-preset-setting");
          renderPresets(setting.controlEl.createDiv(), this.bookmarks);
        },
      },
    ];
  }

  // Obsidian 1.12 uses the imperative settings API.
  display(): void {
    this.containerEl.empty();
    this.addModeControl(
      new Setting(this.containerEl)
        .setName(this.nameLabel)
        .setDesc(this.description),
    );
    new Setting(this.containerEl)
      .setName(this.presetLabel)
      .setDesc(this.presetDescription)
      .setHeading();
    renderPresets(this.containerEl.createDiv(), this.bookmarks);
  }

  private addModeControl(setting: Setting): void {
    setting.addDropdown((dropdown) =>
      dropdown
        .addOptions({ never: "Never", automatic: "Automatic" })
        .setValue(this.bookmarks.mode)
        .onChange(async (value) => {
          dropdown.setDisabled(true);
          try {
            await this.bookmarks.changeMode(readMode(value));
          } catch {
            dropdown.setValue(this.bookmarks.mode);
            new Notice("Could not update external image settings.");
          } finally {
            dropdown.setDisabled(false);
          }
        }),
    );
  }
}
