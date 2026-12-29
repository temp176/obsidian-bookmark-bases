import {
  statusColors,
  validColor,
  type StatusPreset,
} from "../utils/statusPresets";
import type {
  BasesAllOptions,
  BasesPropertyId,
  BasesViewConfig,
} from "obsidian";

const ENABLE_TAG_EDITING = "bookmarkEnableTagEditing";
const ENABLE_STATUS_EDITING = "bookmarkEnableStatusEditing";
const ENABLE_FAVORITE_EDITING = "bookmarkEnableFavoriteEditing";
const STATUS_APPEARANCE = "bookmarkStatusAppearance";
export const STATUS_PRESET = "bookmarkStatusPreset";
const STATUS_OPTIONS = "bookmarkStatusOptions";
const USE_DEFAULTS = "bookmarkUseDefaults";
function presetId(config: BasesViewConfig): string {
  const id = config.get(STATUS_PRESET);
  return id == null ? "custom" : typeof id === "string" ? id : "none";
}
export const fields = [
  "title",
  "source",
  "site",
  "domain",
  "author",
  "description",
  "image",
  "favicon",
  "created",
  "published",
  "tags",
  "status",
  "favorite",
] as const;
type Field = (typeof fields)[number];
export function getPropertyMapping(config: BasesViewConfig) {
  const result = {} as Record<Field, BasesPropertyId | null>;
  for (const field of fields) {
    const key = "bookmarkField_" + field;
    const selected = config.getAsPropertyId(key);
    result[field] =
      selected === null &&
      config.get(key) == null &&
      config.get(USE_DEFAULTS) !== false
        ? `note.${field}`
        : selected;
  }
  return result;
}
export function visible(config: BasesViewConfig, field: Field) {
  return config.get("bookmarkShow_" + field) !== false;
}
export function getViewOptions(
  config: BasesViewConfig,
  presets: readonly StatusPreset[] = [],
): BasesAllOptions[] {
  return [
    {
      type: "group",
      displayName: "Properties",
      items: [
        {
          type: "toggle",
          key: USE_DEFAULTS,
          displayName: "Use default properties when unassigned",
          default: true,
        },
        ...fields.map((field) => ({
          type: "property" as const,
          key: "bookmarkField_" + field,
          displayName: field[0]?.toUpperCase() + field.slice(1),
          placeholder: "Default: " + field,
        })),
      ],
    },
    {
      type: "group",
      displayName: "Layout",
      items: [
        {
          type: "dropdown",
          key: "bookmarkLayout",
          displayName: "Layout",
          options: { list: "List", cards: "Cards" },
          default: "list",
        },
        {
          type: "dropdown",
          key: "bookmarkColumns",
          shouldHide: () => config.get("bookmarkLayout") !== "cards",
          displayName: "Maximum columns",
          options: { one: "1", two: "2", three: "3", four: "4" },
          default: "three",
        },
        {
          type: "dropdown",
          key: "bookmarkCardHeight",
          displayName: "Card height",
          options: { equal: "Equal", natural: "Natural" },
          default: "equal",
          shouldHide: () => config.get("bookmarkLayout") !== "cards",
        },
        {
          type: "dropdown",
          key: "bookmarkListArrangement",
          displayName: "List arrangement",
          options: { normal: "Normal", compact: "Compact (title first)" },
          default: "normal",
          shouldHide: () => config.get("bookmarkLayout") === "cards",
        },
        {
          type: "dropdown",
          key: "bookmarkDescriptionLines",
          displayName: "Description lines",
          options: {
            one: "1",
            two: "2",
            three: "3",
            five: "5",
            unlimited: "Unlimited",
          },
          default: "three",
        },
        {
          type: "toggle",
          key: "bookmarkCompact",
          displayName: "Compact spacing",
          default: false,
        },
      ],
    },
    {
      type: "group",
      displayName: "Visibility",
      items: fields.map((field) => ({
        type: "toggle" as const,
        key: "bookmarkShow_" + field,
        displayName: "Show " + field,
        default: true,
      })),
    },
    {
      type: "group",
      displayName: "Editing",
      items: ["Tag", "Status", "Favorite"].map((label) => ({
        type: "toggle" as const,
        key: "bookmarkEnable" + label + "Editing",
        displayName: "Enable " + label.toLowerCase() + " editing",
        default: false,
      })),
    },
    {
      type: "group",
      displayName: "Images",
      items: [
        {
          type: "dropdown",
          key: "bookmarkImageSource",
          displayName: "Image source",
          options: {
            property: "Property",
            body: "Note body",
            fallback: "Property or note body",
          },
          default: "property",
        },
        {
          type: "dropdown",
          key: "bookmarkSize",
          displayName: "Size",
          options: { small: "Small", medium: "Medium", large: "Large" },
          default: "medium",
        },
        {
          type: "dropdown",
          key: "bookmarkFit",
          displayName: "Fit",
          options: { cover: "Cover", contain: "Contain" },
          default: "cover",
        },
      ],
    },
    statusGroup(config, presets),
  ];
}
function statusGroup(
  config: BasesViewConfig,
  presets: readonly StatusPreset[],
): BasesAllOptions {
  const id = presetId(config);
  const choices: Record<string, string> = {
    none: "None",
    ...Object.fromEntries(presets.map((p) => [p.id, p.name])),
    custom: "Custom (this view)",
  };
  if (!Object.prototype.hasOwnProperty.call(choices, id) && id !== "__proto__")
    choices[id] = `Missing preset (${id})`;
  const hideCustom = () => presetId(config) !== "custom";
  return {
    type: "group",
    displayName: "Status",
    items: [
      {
        type: "dropdown",
        key: STATUS_PRESET,
        displayName: "Status preset",
        options: choices,
        default: "custom",
      },
      {
        type: "dropdown",
        key: STATUS_APPEARANCE,
        displayName: "Appearance",
        options: { default: "Default", dot: "Dot", pill: "Colored pill" },
        default: "default",
      },
      {
        type: "multitext",
        key: STATUS_OPTIONS,
        displayName: "Status options",
        default: [],
        shouldHide: hideCustom,
      },
      ...getStatusOptions(config).map((name) => ({
        type: "dropdown" as const,
        key: colorKey(name),
        displayName: name,
        options: statusColors,
        default: "default",
        shouldHide: hideCustom,
      })),
    ],
  };
}

export function getEditing(
  config: BasesViewConfig,
  mapping = getPropertyMapping(config),
  presets: readonly StatusPreset[] = [],
) {
  const id = presetId(config);
  const preset = presets.find((p) => p.id === id);
  function writableName(id: BasesPropertyId | null) {
    if (!id?.startsWith("note.")) return;
    const name = id.slice("note.".length);
    if (
      !name ||
      name !== name.trim() ||
      /[\p{Cc}]/u.test(name) ||
      name in Object.prototype
    )
      return;
    return name;
  }

  const tags =
    visible(config, "tags") && config.get(ENABLE_TAG_EDITING) === true
      ? writableName(mapping.tags)
      : undefined;
  const status =
    (id === "custom" || preset) &&
    visible(config, "status") &&
    config.get(ENABLE_STATUS_EDITING) === true
      ? writableName(mapping.status)
      : undefined;
  const favorite =
    visible(config, "favorite") && config.get(ENABLE_FAVORITE_EDITING) === true
      ? writableName(mapping.favorite)
      : undefined;
  // A missing property must not be initialized as two different types.
  const names = [tags, status, favorite].map((name) => name?.toLowerCase());
  function unique(name?: string) {
    if (!name) return;
    const key = name.toLowerCase();
    return names.indexOf(key) === names.lastIndexOf(key) ? name : undefined;
  }
  function scalar(name?: string) {
    return name &&
      !["tags", "aliases", "cssclasses"].includes(name.toLowerCase())
      ? unique(name)
      : undefined;
  }
  return {
    tags: unique(tags),
    status: scalar(status),
    favorite: scalar(favorite),
    options:
      id === "custom"
        ? getStatusOptions(config)
        : (preset?.statuses.map((s) => s.value) ?? []),
  };
}

function getStatusOptions(config: BasesViewConfig): string[] {
  const raw = config.get(STATUS_OPTIONS);
  const options = new Set<string>();
  if (Array.isArray(raw)) {
    for (const value of raw) {
      if (typeof value === "string" && value.trim()) options.add(value.trim());
    }
  }
  return [...options];
}

// Keep keys stable across reordering and safe for arbitrary names, including dots and underscores.
function colorKey(name: string): string {
  return (
    "bookmarkStatusColor_" +
    name.replace(
      /[^a-zA-Z0-9]/gu,
      (char) => `_${char.codePointAt(0)?.toString(16)}_`,
    )
  );
}

export interface StatusAppearance {
  style: "default" | "dot" | "pill";
  colors: ReadonlyMap<string, string>;
}

export function getStatusAppearance(
  config: BasesViewConfig,
  options: string[],
  presets: readonly StatusPreset[] = [],
): StatusAppearance {
  const style = config.get(STATUS_APPEARANCE);
  const colors = new Map<string, string>();
  if (style !== "dot" && style !== "pill") return { style: "default", colors };
  const id = presetId(config);
  if (id !== "custom") {
    for (const { value, color } of presets.find((p) => p.id === id)?.statuses ??
      []) {
      if (color !== "default") colors.set(value, color);
    }
    return { style, colors };
  }
  for (const name of options) {
    const color = config.get(colorKey(name));
    if (validColor(color) && color !== "default") {
      colors.set(name, color);
    }
  }
  return { style, colors };
}
