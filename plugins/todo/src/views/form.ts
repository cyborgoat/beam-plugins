import { shortcuts, type FormView, type ActionItem } from "@x21labs/beam-plugin-sdk";
import {
  addDaysIso,
  listColor,
  PRIORITY_COLOR,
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

export function renderFormView(state: TodoState, draft: TodoDraft): FormView {
  const isEditing = draft.editingId !== null;
  const submitLabel = isEditing ? "Save Changes" : "Add Todo";
  const initial = state.initialDraft;
  const dirty = !!initial && (["title", "notes", "priority", "dueDate", "listId"] as const)
    .some(key => initial[key] !== draft[key]);

  return {
    kind: "form",
    dirty,
    title: isEditing ? "Edit Todo" : "Add Todo",
    badge: { icon: "check-square", label: isEditing ? "Edit Todo" : "Add Todo" },
    submitLabel,
    submitActionId: "form.submit",
    errors: draft.errors,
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
      {
        kind: "textarea",
        id: "notes",
        label: "Notes",
        value: draft.notes,
        placeholder: "Add details, context, or checklist notes…",
        rows: 2,
        maxLength: 4000,
      },
      {
        kind: "select",
        id: "priority",
        label: "Priority",
        value: draft.priority,
        style: "segmented",
        options: [
          { value: "none", label: "None", color: PRIORITY_COLOR.none },
          { value: "low", label: "Low", color: PRIORITY_COLOR.low },
          { value: "medium", label: "Medium", color: PRIORITY_COLOR.medium },
          { value: "high", label: "High", color: PRIORITY_COLOR.high },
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
      {
        kind: "select",
        id: "list",
        label: "List",
        value: draft.listId,
        style: "dropdown",
        options: state.lists.map(({ id, name }) => ({
          value: id,
          label: name,
          color: listColor(name),
        })),
      },
    ],
    actions: formActions(submitLabel, dirty),
  };
}
