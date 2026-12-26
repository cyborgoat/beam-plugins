import { shortcuts, type ActionItem, type FormView, type ListItem, type ListView } from "@x21labs/beam-plugin-sdk";
import { listColor, type ListManager, type TodoData } from "../model.ts";
import { formActions } from "./form.ts";

const newList: ActionItem = {
  id: "lists.new",
  label: "New List",
  icon: "plus-circle",
  keybinding: shortcuts.new,
};

export function renderManager(data: TodoData, { search, draft }: ListManager): ListView | FormView {
  if (draft) {
    const title = draft.id ? "Rename List" : "New List";
    const submitLabel = draft.id ? "Save Changes" : "Create List";
    const original = data.lists.find(list => list.id === draft.id)?.name ?? "";
    const dirty = draft.name !== original;
    return {
      kind: "form",
      title,
      badge: { icon: "folder", label: title },
      fields: [{
        kind: "text", id: "name", label: "List name", value: draft.name,
        placeholder: "e.g. Groceries", required: true, autoFocus: true,
      }],
      errors: draft.error ? { name: draft.error } : {},
      dirty,
      submitActionId: "form.submit",
      submitLabel,
      actions: formActions(submitLabel, dirty),
    };
  }

  const destination = data.lists.find(list => list.id === data.defaultListId)!;
  const counts = new Map<string, number>();
  for (const { listId } of data.todos) counts.set(listId, (counts.get(listId) ?? 0) + 1);
  const items = data.lists.filter(list => list.name.toLowerCase().includes(search.trim().toLowerCase()))
    .map(({ id, name }): ListItem => {
      const isDefault = id === data.defaultListId;
      const count = counts.get(id) ?? 0;
      const taskCount = count + (count === 1 ? " task" : " tasks");
      const rename: ActionItem = { id: "lists.rename", label: "Rename List", icon: "tag", keybinding: shortcuts.edit };
      const actions = [rename];
      if (!isDefault) {
        actions.push(
          { id: "lists.default", label: "Set as Default", icon: "star" },
          {
            id: "lists.delete", label: "Delete List", icon: "trash", style: "destructive",
            keybinding: shortcuts.delete, group: 2,
            confirmation: {
              title: `Delete “${name}”?`,
              description: count ? `Move ${taskCount} to “${destination.name}” and delete this list.` : "This list is empty.",
              confirmLabel: count ? "Move and Delete" : "Delete List",
            },
          },
        );
      }
      return {
        id, title: name, meta: taskCount,
        leading: { kind: "icon", icon: "folder", color: listColor(name) },
        accessories: isDefault ? [{ text: "Default", color: "blue" }] : [],
        primaryAction: rename, actions,
      };
    });
  return {
    kind: "list",
    title: "Manage Lists",
    badge: { icon: "folder", label: "Manage Lists" },
    searchValue: search,
    searchPlaceholder: "Search lists…",
    sections: items.length ? [{ id: "lists", title: "Lists", items }] : [],
    emptyState: { title: "No matching lists", description: "Try another name or create a list.", action: newList },
    primaryAction: newList,
    actions: [newList],
  };
}
