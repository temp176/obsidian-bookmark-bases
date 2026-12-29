import {
  DropdownComponent,
  Modal,
  Notice,
  Setting,
  setIcon,
  type App,
} from "obsidian";
import {
  presetError,
  sameStatuses,
  statusColors,
  type StatusChoice,
  type StatusPreset,
} from "../utils/statusPresets";

export interface PresetManager {
  track(modal: Modal): void;
  app: App;
  readonly presets: readonly StatusPreset[];
  changePreset(
    original: StatusPreset | undefined,
    draft?: StatusPreset,
  ): Promise<void>;
}

function createChip(parent: HTMLElement, item: StatusChoice) {
  const chip = parent.createSpan({
    cls: "bookmark-bases-chip",
    text: item.value.trim(),
  });
  chip.dataset.statusColor = item.color;
  return chip;
}

function action(parent: HTMLElement, text: string, run: () => void) {
  const button = parent.createEl("button", { text, attr: { type: "button" } });
  button.addEventListener("click", run);
  return button;
}

// Obsidian displays aria-label as a tooltip. Keep field names available to screen readers only.
function labelField(field: HTMLInputElement | HTMLSelectElement, text: string) {
  const label = field.parentElement?.createSpan({ text, attr: { hidden: "" } });
  if (!label) return;
  label.id = `bookmark-bases-field-${crypto.getRandomValues(new Uint32Array(2)).join("-")}`;
  field.setAttribute("aria-labelledby", label.id);
}

function iconAction(
  parent: HTMLElement,
  icon: string,
  title: string,
  run: () => void,
) {
  const button = action(parent, "", run);
  button.addClass("clickable-icon");
  button.addClass("bookmark-bases-preset-icon");
  if (icon === "trash-2" || icon === "x") button.addClass("is-destructive");
  button.setAttribute("aria-label", title);
  setIcon(button, icon);
  return button;
}

function addAction(parent: HTMLElement, text: string, run: () => void) {
  const button = action(parent, "", run);
  button.addClass("bookmark-bases-preset-add");
  setIcon(button.createSpan({ attr: { "aria-hidden": "true" } }), "plus");
  button.createSpan({ text });
}

interface PresetView {
  current: () => unknown;
  apply: (id: string) => boolean;
}

export function renderPresets(
  parent: HTMLElement,
  manager: PresetManager,
  view?: PresetView,
) {
  parent.empty();
  parent.addClass("bookmark-bases-presets");
  const refresh = () => renderPresets(parent, manager, view);
  const current = view?.current();
  for (const preset of manager.presets) {
    const card = parent.createDiv("bookmark-bases-preset-card");
    const row = card.createDiv("bookmark-bases-preset-row");
    row.createEl("strong", { text: preset.name });
    const tools = row.createDiv("bookmark-bases-preset-tools");
    iconAction(tools, "pencil", `Edit ${preset.name}`, () =>
      new PresetEditor(manager, refresh, preset).open(),
    );
    iconAction(tools, "trash-2", `Delete ${preset.name}`, () =>
      new DeletePreset(manager, refresh, preset).open(),
    );
    const footer = card.createDiv("bookmark-bases-preset-footer");
    const chips = footer.createDiv("bookmark-bases-chips");
    for (const item of preset.statuses) createChip(chips, item);
    if (!view) continue;
    if (current === preset.id)
      footer.createSpan({ cls: "bookmark-bases-in-use", text: "In use" });
    else action(footer, "Use in this view", () => view.apply(preset.id));
  }
  const bottom = parent.createDiv("bookmark-bases-preset-bottom");
  addAction(bottom, "Add preset", () =>
    new PresetEditor(manager, refresh).open(),
  );
}

export class PresetsModal extends Modal {
  constructor(
    private manager: PresetManager,
    private view?: PresetView,
  ) {
    super(manager.app);
    manager.track(this);
  }

  onOpen() {
    this.setTitle("Status presets");
    const view = this.view;
    renderPresets(
      this.contentEl,
      this.manager,
      view && {
        current: view.current,
        apply: (id) => {
          try {
            if (view.apply(id)) {
              this.close();
              return true;
            }
          } catch {
            // Keep the manager open if the target view could not be updated.
          }
          new Notice(
            "Could not apply this preset. Reopen the view and try again.",
          );
          return false;
        },
      },
    );
  }
}

abstract class PresetDialog extends Modal {
  constructor(
    protected manager: PresetManager,
    private refresh: () => void,
    protected original?: StatusPreset,
  ) {
    super(manager.app);
    manager.track(this);
  }

  protected async commit(draft?: StatusPreset) {
    if (this.contentEl.inert) return;
    this.contentEl.inert = true;
    try {
      await this.manager.changePreset(this.original, draft);
      this.refresh();
      this.close();
    } catch {
      this.contentEl.inert = false;
      new Notice(
        "Could not save presets. Check for other changes and try again.",
      );
    }
  }
}

class DeletePreset extends PresetDialog {
  onOpen() {
    this.setTitle("Delete status preset?");
    this.contentEl.createEl("p", {
      text: `Views may still use “${this.original?.name}”. They will show a missing preset until you select another one. Note values will stay unchanged.`,
    });
    new Setting(this.contentEl)
      .addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()))
      .addButton((b) =>
        b
          .setButtonText("Delete")
          .setWarning()
          .onClick(() => this.commit()),
      );
  }
}

function renderStatusFields(
  row: HTMLElement,
  item: StatusChoice,
  index: number,
  chip: HTMLElement,
  validate: () => void,
) {
  const value = row.createEl("input", {
    type: "text",
    placeholder: "Status value",
  });
  labelField(value, `Status value ${index + 1}`);
  value.value = item.value;
  value.addEventListener("input", () => {
    item.value = value.value;
    chip.setText(item.value.trim());
    validate();
  });
  const colorField = row.createDiv("bookmark-bases-preset-color");
  colorField.dataset.statusColor = item.color;
  const colorPicker = new DropdownComponent(colorField)
    .addOptions(statusColors)
    .setValue(item.color)
    .onChange((color) => {
      item.color = color;
      colorField.dataset.statusColor = color;
      chip.dataset.statusColor = color;
      validate();
    });
  labelField(colorPicker.selectEl, `Color ${index + 1}`);
  return value;
}

function renderRowTools(
  row: HTMLElement,
  statuses: StatusChoice[],
  index: number,
  renderRows: (focus: number) => void,
) {
  const tools = row.createDiv("bookmark-bases-preset-tools");
  function tool(icon: string, label: string, run: () => void) {
    const button = iconAction(tools, icon, label, run);
    button.setAttribute("aria-description", `Status row ${index + 1}`);
    return button;
  }

  function move(target: number) {
    const [item] = statuses.splice(index, 1);
    if (item) statuses.splice(target, 0, item);
    renderRows(target);
  }

  tool("arrow-up", "Move up", () => move(index - 1)).disabled = index === 0;
  tool("arrow-down", "Move down", () => move(index + 1)).disabled =
    index === statuses.length - 1;
  tool("x", "Remove status", () => {
    statuses.splice(index, 1);
    renderRows(Math.min(index, statuses.length - 1));
  });
}

class PresetEditor extends PresetDialog {
  onOpen() {
    const { contentEl, original, manager } = this;
    const draft: StatusPreset = {
      id:
        original?.id ??
        `preset-${crypto.getRandomValues(new Uint32Array(4)).join("-")}`,
      name: original?.name ?? "",
      statuses: original?.statuses.map((s) => ({ ...s })) ?? [
        { value: "", color: "default" },
      ],
    };
    this.setTitle(original ? "Edit status preset" : "New status preset");
    contentEl.addClass("bookmark-bases-presets");
    const name = contentEl
      .createEl("label", { text: "Preset name" })
      .createEl("input", { type: "text" });
    name.value = draft.name;
    name.addEventListener("input", () => {
      draft.name = name.value;
      validate();
    });
    contentEl.createEl("strong", { text: "Status values and colors" });
    const list = contentEl.createDiv("bookmark-bases-preset-values");
    addAction(contentEl, "Add status", () => {
      draft.statuses.push({ value: "", color: "default" });
      renderRows(draft.statuses.length - 1);
    });
    contentEl.createEl("strong", { text: "Preview" });
    const chips = contentEl.createDiv("bookmark-bases-chips");
    const hint = contentEl.createDiv({
      cls: "bookmark-bases-preset-error",
      attr: { role: "status" },
    });
    const actions = contentEl.createDiv("bookmark-bases-preset-row");
    action(actions, "Cancel", () => this.close());
    const save = action(actions, "Save", () => void this.commit(draft));
    save.addClass("mod-cta");

    function validate() {
      const message = presetError(draft, manager.presets);
      hint.setText(message);
      save.disabled =
        !!message ||
        (!!original &&
          draft.name.trim() === original.name &&
          sameStatuses(original, draft));
    }
    function renderRows(focus = -1) {
      list.empty();
      chips.empty();
      const labels = list.createDiv("bookmark-bases-preset-labels");
      labels.createSpan({ text: "Status value" });
      labels.createSpan({ text: "Color" });
      draft.statuses.forEach((item, index) => {
        const row = list.createDiv("bookmark-bases-preset-row");
        const chip = createChip(chips, item);
        const value = renderStatusFields(row, item, index, chip, validate);
        renderRowTools(row, draft.statuses, index, renderRows);
        if (index === focus) value.focus();
      });
      validate();
    }
    renderRows();
    name.focus();
  }
}
