import { shortcuts, type ActionItem } from "@x21labs/beam-plugin-sdk";
import { addDaysIso, todayIso, type TodoItem } from "./model.ts";

export const addTaskAction: ActionItem = {
  id: "todo.new",
  label: "Add Todo",
  icon: "plus-circle",
  keybinding: shortcuts.new,
};

export function completedVisibilityAction(showCompleted: boolean): ActionItem {
  return {
    id: "todo.toggle_show_completed",
    label: showCompleted ? "Hide Completed" : "Show Completed",
    icon: "check-square",
    group: 1,
  };
}

export const newListOption = { value: "lists.new", label: "New List…", icon: "plus-circle" };

export const manageListsAction: ActionItem = {
  id: "lists.manage",
  label: "Manage Lists",
  icon: "folder",
  group: 1,
};

export function taskActions(todo: TodoItem, toggleFirst: boolean) {
  const toggle: ActionItem = {
    id: "todo.toggle",
    label: todo.completed ? "Mark as Incomplete" : "Mark as Completed",
    icon: "check-square",
    keybinding: shortcuts.submit,
    payload: { id: todo.id },
  };
  const edit: ActionItem = {
    id: "todo.edit",
    label: "Edit Todo",
    icon: "tag",
    keybinding: shortcuts.edit,
    payload: { id: todo.id },
  };
  const actions = toggleFirst ? [toggle, edit] : [edit, toggle];
  actions.push({
    id: "todo.delete",
    label: "Delete Task",
    icon: "trash",
    style: "destructive",
    keybinding: shortcuts.delete,
    confirmation: {
      title: `Delete “${todo.title}”?`,
      description: "This permanently removes the task from your lists.",
      confirmLabel: "Delete Task",
    },
    payload: { id: todo.id },
  });

  for (const [priority, label] of [
    ["high", "Set Priority: High"],
    ["medium", "Set Priority: Medium"],
    ["low", "Set Priority: Low"],
    ["none", "Set Priority: None"],
  ] as const) {
    if (todo.priority !== priority) {
      actions.push({
        id: "todo.set_priority",
        label,
        icon: "flag",
        group: 2,
        payload: { id: todo.id, priority },
      });
    }
  }

  actions.push(
    {
      id: "todo.set_due",
      label: "Due Today",
      icon: "calendar",
      group: 3,
      payload: { id: todo.id, dueDate: todayIso() },
    },
    {
      id: "todo.set_due",
      label: "Due Tomorrow",
      icon: "calendar",
      group: 3,
      payload: { id: todo.id, dueDate: addDaysIso(1) },
    },
    {
      id: "todo.set_due",
      label: "Due Next Week",
      icon: "calendar",
      group: 3,
      payload: { id: todo.id, dueDate: addDaysIso(7) },
    },
  );
  if (todo.dueDate) {
    actions.push({
      id: "todo.set_due",
      label: "Clear Due Date",
      icon: "clock",
      group: 3,
      payload: { id: todo.id, dueDate: "" },
    });
  }

  actions.push({
    id: "todo.copy",
    label: "Copy Title",
    keybinding: shortcuts.copy,
    icon: "file",
    group: 4,
    payload: { id: todo.id },
  });
  return { actions, openAction: edit, primaryAction: actions[0], toggle };
}
