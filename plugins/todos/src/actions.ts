import { shortcuts, type ActionItem } from "@x21labs/beam-plugin-sdk";
import type { TodoItem } from "./model.ts";

export const deleteTaskShortcut = /Win/.test(navigator.platform) ? "mod+KeyD" : shortcuts.delete;

export const addTaskAction: ActionItem = {
  id: "todo.new",
  label: "Add Todo",
  icon: "plus-circle",
  keybinding: shortcuts.new,
};

export const newListOption = { value: "lists.new", label: "New Group…", icon: "plus-circle" };

export const manageListsOption = { value: "lists.manage", label: "Manage Groups…", icon: "folder" };

export function completionLabel(completed: boolean) {
  return completed ? "Reopen" : "Complete";
}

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
    label: completionLabel(todo.completed),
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

export function deleteCompletedAction(ids: string[]): ActionItem {
  const count = ids.length;
  return {
    id: "todo.deleteCompleted",
    label: "Clear all completed",
    icon: "trash",
    style: "destructive",
    group: 3,
    confirmation: {
      title: `Delete ${count} completed task${count === 1 ? "" : "s"}?`,
      description: "This permanently deletes completed tasks and their subtasks across all groups and dates, including hidden and filtered tasks.",
      confirmLabel: `Delete (${count})`,
    },
    payload: ids,
  };
}

export function deleteTaskAction(todo: TodoItem, editing = false): ActionItem {
  return {
    id: "todo.delete",
    label: "Delete Task",
    icon: "trash",
    style: "destructive",
    group: 2,
    keybinding: editing ? undefined : deleteTaskShortcut,
    confirmation: {
      title: `Delete “${todo.title}”?`,
      description: todo.repeat !== "never" ? "This deletes the task and stops future occurrences. Completed tasks stay in history." : "This permanently deletes the task.",
      confirmLabel: "Delete Task",
    },
    payload: { id: todo.id },
  };
}
