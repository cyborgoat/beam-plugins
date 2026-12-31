import { shortcuts, type ActionItem, type FormView, type ListItem, type ListView } from "@x21labs/beam-plugin-sdk";
import { listColor, type ListManager, type TodoData } from "../model.ts";
import { formActions } from "./form.ts";

const newList: ActionItem = {
  id: "lists.new",
  label: "New Group",
  icon: "plus-circle",
  keybinding: shortcuts.new,
};

export function renderManager(data: TodoData, { search, draft }: ListManager): ListView | FormView {
  if (draft) {
    const title = draft.id ? "Rename Group" : "New Group";
    const submitLabel = draft.id ? "Save Changes" : "Create Group";
    const original = data.lists.find(list => list.id === draft.id)?.name ?? "";
    const dirty = draft.name !== original;
    return {
      kind: "form",
      title,
      badge: { icon: "folder", label: title },
      fields: [{
        kind: "text", id: "name", label: "Group name", value: draft.name,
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
      const rename: ActionItem = { id: "lists.rename", label: "Rename Group", icon: "pencil", keybinding: shortcuts.edit };
      const actions = [rename];
      if (!isDefault) {
        actions.push(
          { id: "lists.default", label: "Set as Default", icon: "star" },
          {
            id: "lists.delete", label: "Delete Group", icon: "trash", style: "destructive",
            keybinding: shortcuts.delete, group: 2,
            confirmation: {
              title: `Delete “${name}”?`,
              description: count ? `Move ${taskCount} to “${destination.name}” and delete this group.` : "This group is empty.",
              confirmLabel: count ? "Move and Delete" : "Delete Group",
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
    title: "Manage Groups",
    badge: { icon: "folder", label: "Manage Groups" },
    searchValue: search,
    searchPlaceholder: "Search groups…",
    sections: items.length ? [{ id: "lists", title: "Groups", items }] : [],
    emptyState: { title: "No matching groups", description: "Try another name or create a group.", action: newList },
    primaryAction: newList,
    actions: [newList],
  };
}
