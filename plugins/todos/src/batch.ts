import { parseTags, shortcuts, type ActionItem, type FormField, type FormView, type PluginEvent } from "@x21labs/beam-plugin-sdk";
import { addDaysIso, listColor, normalizePriority, PRIORITY_LABEL, taskTags, todayIso,
  type BatchDraft, type BatchField, type TodoItem, type TodoState } from "./model.ts";
import { anchor, scheduleErrors, toggleTask } from "./schedule.ts";
import { deleteTaskShortcut } from "./actions.ts";
import { formActions } from "./views/form.ts";

const labels = {
  list: "Move to Group", date: "Reschedule", priority: "Set Priority",
  addTags: "Add Tags", removeTags: "Remove Tags", reminder: "Set Reminder",
};
const fields = Object.keys(labels) as BatchField[];

// The published v1 SDK forwards optional host fields unchanged.
export const batchActions: (ActionItem & { completed?: boolean })[] = [
  { id: "batch.complete", label: "Complete ({count})", icon: "check-square", keybinding: shortcuts.submit,
    completed: false, confirmation: { title: "Complete selected tasks?",
      description: "This also completes unfinished subtasks and schedules the next occurrence of each repeating task.",
      confirmLabel: "Complete ({count})" } },
  { id: "batch.reopen", label: "Reopen ({count})", icon: "check-square", completed: true, keybinding: shortcuts.submit },
  ...fields.map(field => ({ id: "batch." + field, label: labels[field] + "…", group: 1,
    completed: field === "reminder" ? false : undefined })),
  { id: "batch.clearReminder", label: "Clear Reminders", completed: false, group: 1,
    confirmation: { title: "Clear reminders?", description: "Cancel reminders for the selected open tasks.", confirmLabel: "Clear Reminders" } },
  { id: "batch.delete", label: "Delete Selected", style: "destructive", icon: "trash", group: 2,
    keybinding: deleteTaskShortcut, confirmation: { title: "Delete selected tasks?",
      description: "This permanently deletes the tasks and their subtasks. Deleting a repeating task stops future occurrences.",
      confirmLabel: "Delete ({count})" } },
];

function batchField(state: TodoState, { field, value = "" }: BatchDraft): FormField {
  const base = { id: field, value, label: labels[field] };
  switch (field) {
    case "list": return { ...base, kind: "select", style: "dropdown",
      options: [{ label: "Choose a group…", value: "" }, ...state.lists.map(list => ({
        label: list.name, value: list.id, color: listColor(list.name),
      }))] };
    case "date": return { ...base, kind: "date", label: "Due Date", presets: [
      { label: "Today", value: todayIso() }, { label: "Tomorrow", value: addDaysIso(1) },
      { label: "Next Week", value: addDaysIso(7) }, { label: "No Date", value: "" },
    ] };
    case "priority": return { ...base, kind: "select", style: "dropdown",
      options: [{ label: "Choose a priority…", value: "" }, ...Object.entries(PRIORITY_LABEL).map(([value, label]) => ({ value, label }))] };
    case "reminder": return { ...base, kind: "datetime", label: "Reminder" };
    default: return { ...base, kind: "tags", autoFocus: true, suggestions: taskTags(state.todos).map(tag => tag.name) };
  }
}

export function renderBatch(state: TodoState, draft: BatchDraft): FormView {
  const { field, ids, value, error } = draft;
  const submitLabel = field === "date" && value === "" ? "Clear Due Dates" : "Apply Changes";
  const dirty = value !== undefined;
  return {
    kind: "form", title: labels[field] + " · " + ids.length + (ids.length === 1 ? " task" : " tasks"),
    notice: draft.conflict ? "Selected tasks changed. Cancel and select them again to apply these edits." : field === "date" ? "Existing reminders keep their date and time." : undefined,
    fields: [batchField(state, draft)], errors: error ? { [field]: error } : undefined,
    dirty, submitLabel, submitActionId: "form.submit", actions: formActions(submitLabel, dirty),
  };
}

function applyField(state: TodoState, draft: BatchDraft, selected: TodoItem[]): TodoState {
  const { field, value = "" } = draft;
  const invalid = (error: string) => ({ ...state, batch: { ...draft, error } });
  if (field === "list" && !state.lists.some(list => list.id === value)) return invalid("Choose an existing group.");
  if (field === "priority" && !Object.hasOwn(PRIORITY_LABEL, value)) return invalid("Choose a priority.");
  if (field === "date" && draft.value === undefined) return invalid("Choose a due date or No Date.");
  if (field === "reminder" && !value) return invalid("Choose a reminder date and time.");
  const tags = parseTags(value);
  if ((field === "addTags" || field === "removeTags") && !tags.length) return invalid("Enter at least one tag.");
  const changes = new Map<string, TodoItem>();
  const now = Date.now();
  for (const task of selected) {
    const item = { ...task, updatedAt: now };
    switch (field) {
      case "list": item.listId = value; break;
      case "priority": item.priority = normalizePriority(value); break;
      case "addTags": item.tags = parseTags([...task.tags, ...tags].join(",")); break;
      case "removeTags": item.tags = task.tags.filter(t => !tags.some(tag => t.toLowerCase() === tag.toLowerCase())); break;
      case "date":
        item.dueDate = value;
        item.anchorDate = anchor(task, value, task.repeat);
        break;
      case "reminder":
        if (task.completed) return invalid("Reopen completed tasks before setting reminders.");
        item.reminder = value.replace(/^(\d{4}-\d\d-\d\dT\d\d:\d\d):\d\d(?:\.\d+)?$/, "$1");
        break;
    }
    const error = Object.values(scheduleErrors(item))[0];
    if (error) return invalid(error);
    changes.set(item.id, item);
  }
  return { ...state, batch: undefined, todos: state.todos.map(item => changes.get(item.id) ?? item) };
}

export function handleBatch(state: TodoState, event: PluginEvent): { state: TodoState; message?: string } {
  if (state.manager || state.draft) return { state };
  const draft = state.batch;
  const action = event.type === "action" ? event.actionId : "";
  if (draft) {
    if (event.type === "pop" || action === "form.cancel") return { state: { ...state, batch: undefined } };
    if (event.type === "form_change" && event.fieldId === draft.field)
      return { state: { ...state, batch: { ...draft, value: event.value, error: undefined } } };
    if (event.type !== "form_submit" && action !== "form.submit") return { state };
  }
  const targets = event as PluginEvent & { itemIds?: string[] };
  const ids = new Set(draft?.ids ?? targets.itemIds ?? []);
  const selected = state.todos.filter(task => ids.has(task.id));
  if (!ids.size || ids.size !== selected.length) return { state };
  const count = ids.size + (ids.size === 1 ? " task" : " tasks");
  if (draft) {
    if (draft.conflict) return { state };
    const next = applyField(state, draft, selected);
    return { state: next, message: next.batch ? undefined : count + " updated" };
  }
  const spec = batchActions.find(a => a.id === action);
  if (!spec || event.type !== "action" || (spec.confirmation && !event.confirmed) ||
    (spec.completed !== undefined && selected.some(t => t.completed !== spec.completed))) return { state };
  const field = fields.find(key => action === "batch." + key);
  if (field) return { state: { ...state, batch: { field, ids: [...ids] } } };
  if (action === "batch.delete")
    return { state: { ...state, todos: state.todos.filter(t => !ids.has(t.id)) }, message: count + " deleted" };
  const next: TodoItem[] = [];
  const now = Date.now();
  const todos = state.todos.map(task => {
    if (!ids.has(task.id)) return task;
    if (action === "batch.clearReminder") return { ...task, reminder: "", updatedAt: now };
    const result = toggleTask(task, now);
    if (result.next) next.push(result.next);
    return result.item;
  });
  return { state: { ...state, todos: [...next, ...todos] }, message: count + " updated" };
}
