import { Notice, setIcon } from "obsidian";
import { EditError } from "../utils/propertyEditing";

export function renderFavorite(
  parent: HTMLElement,
  bookmark: { favorite: boolean; notePath: string; noteLabel: string },
  save?: (value: boolean) => Promise<void>,
): void {
  const cls = "bookmark-bases-favorite";
  if (!save) {
    if (!bookmark.favorite) return;
    const star = parent.createSpan({
      cls,
      attr: { role: "img", "aria-label": "Favorite" },
    });
    setIcon(star, "star");
    return;
  }
  const button = parent.createEl("button", {
    cls,
    attr: { type: "button", "data-note-path": bookmark.notePath },
  });
  setIcon(button, "star");
  let active = bookmark.favorite === true;
  function update() {
    const action = active ? "Remove from favorites" : "Add to favorites";
    button.setAttribute("aria-label", `${action} — ${bookmark.noteLabel}`);
    button.setAttribute("aria-pressed", String(active));
  }
  update();
  button.addEventListener("click", () => {
    if (button.hasAttribute("aria-busy")) return;
    button.setAttribute("aria-busy", "true");
    void save(!active)
      .then(() => {
        active = !active;
        update();
      })
      .catch((error) => {
        new Notice(
          error instanceof EditError
            ? error.message
            : "Could not save the favorite.",
        );
      })
      .finally(() => button.removeAttribute("aria-busy"));
  });
}
