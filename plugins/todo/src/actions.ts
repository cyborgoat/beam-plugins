import { shortcuts, type ActionItem } from "@x21labs/beam-plugin-sdk";
import type { TodoItem } from "./model.ts";

export const addTaskAction: ActionItem = {
  id: "todo.new",
  label: "Add Todo",
  icon: "plus-circle",
  keybinding: shortcuts.new,
};

export const newListOption = { value: "lists.new", label: "New List…", icon: "plus-circle" };

export const manageListsOption = { value: "lists.manage", label: "Manage Lists…", icon: "folder" };

export function completionConfirmation(title: string, subtasks: TodoItem["subtasks"]): ActionItem["confirmation"] {
  const remaining = subtasks.filter(step => step.title.trim() && !step.completed).length;
  return remaining ? {
    title: "Complete “" + title + "”?",
    description: "This also completes " + remaining + " unfinished subtask" + (remaining === 1 ? "." : "s."),
    confirmLabel: "Complete All",
  } : undefined;
}

export function taskActions(todo: TodoItem, toggleFirst: boolean) {
  const toggle: ActionItem = {
    confirmation: todo.completed ? undefined : completionConfirmation(todo.title, todo.subtasks),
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
    id: "todo.copy",
    label: "Copy Title",
    keybinding: shortcuts.copy,
    icon: "file",
    group: 1,
    payload: { id: todo.id },
  });
  actions.push(deleteTaskAction(todo));

  return { actions, openAction: edit, primaryAction: actions[0], toggle };
}

export function deleteTaskAction(todo: TodoItem, editing = false): ActionItem {
  return {
    id: "todo.delete",
    label: "Delete Task",
    icon: "trash",
    style: "destructive",
    group: 2,
    keybinding: editing ? undefined : shortcuts.delete,
    confirmation: {
      title: `Delete “${todo.title}”?`,
      description: todo.repeat !== "never" ? "This deletes the task and stops future occurrences. Completed tasks stay in history." : "This permanently removes the task from your lists.",
      confirmLabel: "Delete Task",
    },
    payload: { id: todo.id },
  };
}
