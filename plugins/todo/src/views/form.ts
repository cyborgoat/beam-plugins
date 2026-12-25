import { shortcuts, type FormView, type ActionItem } from "@x21labs/beam-plugin-sdk";
import { completionConfirmation, deleteTaskAction, newListOption } from "../actions.ts";
import {
  addDaysIso,
  isDraftDirty,
  listColor,
  PRIORITY_COLOR,
  repeats,
  taskTags,
  todayIso,
  type TodoDraft,
  type TodoState,
} from "../model.ts";

export function formActions(submitLabel: string, dirty: boolean): ActionItem[] {
  return [
    { id: "form.submit", label: submitLabel, keybinding: shortcuts.save },
    {
      id: "form.cancel",
      label: "Cancel",
      group: 2,
      shortcut: ["Esc"],
      confirmation: dirty ? {
        title: "Discard changes?",
        description: "Your unsaved edits will be lost.",
        confirmLabel: "Discard",
      } : undefined,
    },
  ];
}

export function renderFormView(state: TodoState, draft: TodoDraft, capabilities: readonly string[]): FormView {
  const saved = !draft.conflict && state.todos.find(item => item.id === draft.editingId);
  const isEditing = draft.editingId !== null;
  const submitLabel = draft.conflict ? "Save a Copy" : isEditing ? "Save Changes" : "Add Todo";
  const dirty = isDraftDirty(state, draft);
  const actions = formActions(submitLabel, dirty);
  if (saved) {
    actions.push({
      id: "form.toggle",
      label: saved.completed ? "Reopen" : "Mark as Done",
      icon: saved.completed ? "undo" : "check",
      keybinding: shortcuts.submit,
      confirmation: saved.completed ? undefined : completionConfirmation(draft.title.trim(), draft.subtasks),
    }, deleteTaskAction(saved, true));
  }

  return {
    kind: "form",
    ...(saved && { aiCurrent: { id: saved.id, title: saved.title }, aiPlaceholder: "Ask about this task…" }),
    layout: capabilities.includes("composer") ? "composer" : undefined,
    dirty,
    notice: draft.conflict ? "This task changed or was removed. Save your edits as a copy or cancel to discard them." : undefined,
    title: isEditing ? "Edit Todo" : "Add Todo",
    statusBadge: saved ? (saved.completed
      ? { label: "Completed", icon: "circle-check", color: "green" }
      : { label: "Open", icon: "circle", color: "blue" }) : undefined,
    badge: { icon: "check-square", label: isEditing ? "Edit Todo" : "Add Todo" },
    submitLabel,
    actions,
    footerActionIds: saved ? ["form.toggle", "todo.delete"] : undefined,
    submitActionId: "form.submit",
    errors: draft.errors.save ? { title: draft.errors.save } : draft.errors,
    fields: [
      {
        kind: "text",
        id: "title",
        label: "Title",
        value: draft.title,
        placeholder: "What needs to get done?",
        required: true,
        maxLength: 200,
        autoFocus: true,
      },
      capabilities.includes("tags") ? {
        kind: "tags", id: "tags", label: "Tags", value: draft.tags,
        placeholder: "Add a tag…", suggestions: taskTags(state.todos).map(tag => tag.name),
      } : {
        kind: "text", id: "tags", label: "Tags", value: draft.tags, placeholder: "Separate tags with commas",
      },
      {
        kind: "select",
        id: "priority",
        label: "Priority",
        value: draft.priority,
        style: "dropdown",
        options: [
          { value: "none", label: "None", color: PRIORITY_COLOR.none },
          { value: "low", label: "Low", color: PRIORITY_COLOR.low },
          { value: "medium", label: "Medium", color: PRIORITY_COLOR.medium },
          { value: "high", label: "High", color: PRIORITY_COLOR.high },
        ],
      },
      {
        kind: "select",
        id: "list",
        label: "List",
        value: draft.listId,
        style: "dropdown",
        options: [
          ...state.lists.map(({ id, name }) => ({
            value: id,
            label: name,
            color: listColor(name),
          })),
          newListOption,
        ],
      },
      {
        kind: "date",
        id: "dueDate",
        label: "Due Date",
        value: draft.dueDate,
        presets: [
          { label: "Today", value: todayIso() },
          { label: "Tomorrow", value: addDaysIso(1) },
          { label: "Next Week", value: addDaysIso(7) },
          { label: "No Date", value: "" },
        ],
      },
      ...(!saved || !saved.completed ? [
        {
          kind: "select" as const, id: "repeat", label: "Repeat", style: "dropdown" as const,
          value: draft.repeat,
          options: repeats.map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) })),
        },
        { kind: "datetime" as const, id: "reminder", label: "Reminder", value: draft.reminder },
      ] : []),
      {
        kind: "checklist", id: "subtasks", label: "Subtasks", placeholder: "Add subtask",
        value: JSON.stringify(draft.subtasks),
      },
      {
        kind: "textarea",
        id: "notes",
        label: "Notes",
        value: draft.notes,
        placeholder: "Add notes…",
        rows: 5,
        maxLength: 4000,
      },
    ],
  };
}
