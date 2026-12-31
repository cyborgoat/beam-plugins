import { parseChecklist, parseTags, type CommandContext, type PluginEvent } from "@x21labs/beam-plugin-sdk";
import { completionConfirmation, manageListsOption, newListOption } from "./actions.ts";
import { todayIso, inToday, scheduledDate, repeats, type Repeat, createDraft, editDraft, draftGroup, sortOrder, toggleFilter, validFilters, isDraftDirty, mergeTaskDraft, newId, normalizePriority, showsCompleted, type ListManager, type TodoDraft, type TodoItem, type TodoState } from "./model.ts";
import { anchor, scheduleErrors, toggleTask } from "./schedule.ts";
import { handleBatch } from "./batch.ts";
import { loadTodos, saveTodos } from "./storage.ts";

async function refreshAfterAgent(state: TodoState, ctx: CommandContext, created?: string[]): Promise<TodoState> {
  const data = await loadTodos(ctx);
  const next = { ...state, ...data };
  const hasList = (id: string) => data.lists.some(list => list.id === id);
  next.filters = validFilters(state.filters, data);

  if (state.batch) {
    const batch = state.batch;
    const before = new Map(state.todos.map(task => [task.id, task]));
    const after = new Map(data.todos.map(task => [task.id, task]));
    const key = batch.field === "list" ? "listId" : batch.field === "date" ? "dueDate" :
      batch.field === "addTags" || batch.field === "removeTags" ? "tags" : batch.field;
    if (batch.ids.some(id => {
      const a = before.get(id), b = after.get(id);
      return !a || !b || JSON.stringify(a[key]) !== JSON.stringify(b[key]) ||
        (key === "reminder" && b.completed);
    })) next.batch = { ...batch, conflict: true };
    return next;
  }
  // Only leave an unfiltered date view when a new task would be hidden.
  if (created?.length && !state.draft && !state.manager && !state.search && !next.filters.length && state.mode !== "all") {
    const today = todayIso();
    if (data.todos.some(todo => {
      if (!created.includes(todo.id) || (todo.completed && !showsCompleted(next, ctx))) return false;
      return state.mode === "upcoming" ? scheduledDate(todo) < state.calendarDate : !inToday(todo, today);
    })) next.mode = "all";
  }

  const manager = state.manager;
  if (manager?.draft?.id) {
    const rename = manager.draft;
    const old = state.lists.find(list => list.id === rename.id);
    const current = data.lists.find(list => list.id === rename.id);
    if (old?.name !== current?.name) {
      next.manager = {
        ...manager,
        draft: rename.name === old?.name || rename.name === current?.name
          ? current && { ...current }
          : { name: rename.name, error: "Group changed. Create a new group or cancel." },
      };
    }
  }
  const draft = state.draft;
  if (!draft) return next;
  if (draft.editingId) {
    const current = data.todos.find(todo => todo.id === draft.editingId);
    if (!current) {
      next.draft = isDraftDirty(state, draft) ? { ...draft, editingId: null, conflict: true } : null;
      next.initialDraft = null;
    } else if (state.initialDraft) {
      Object.assign(next, mergeTaskDraft(state.initialDraft, draft, current));
    } else {
      next.draft = editDraft(current);
    }
  }
  if (next.draft && !hasList(next.draft.listId)) {
    next.draft = { ...next.draft, listId: data.defaultListId };
  }
  return next;
}

async function saveChange(ctx: CommandContext, state: TodoState, message: string, editor?: TodoState): Promise<TodoState> {
  try {
    await saveTodos(ctx, state);
  } catch (error) {
    if (!editor?.draft) throw error;
    const reason = error instanceof Error ? error.message : String(error);
    return { ...editor, draft: { ...editor.draft, errors: { save: "Couldn’t save this task. " + reason } } };
  }
  await ctx.showToast(message);
  return { ...state, filters: validFilters(state.filters, state) };
}

async function closeScreen(ctx: CommandContext, state: TodoState): Promise<TodoState> {
  if (state.draft && !state.startedInForm) {
    return { ...state, draft: null, initialDraft: null };
  }
  await ctx.popToRoot();
  return state;
}

function changeDraft(draft: TodoDraft, fieldId: string, value: string): TodoDraft {
  const errors = { ...draft.errors };
  delete errors[fieldId];
  delete errors.save;
  switch (fieldId) {
    case "title":
    case "notes":
    case "tags":
    case "dueDate":
      return { ...draft, [fieldId]: value, errors };
    case "reminder":
      // Some native date-time inputs include seconds even with a minute step.
      return { ...draft, reminder: value.replace(/^(\d{4}-\d\d-\d\dT\d\d:\d\d):\d\d(?:\.\d+)?$/, "$1"), errors };
    case "repeat":
      delete errors.dueDate;
      return repeats.includes(value as Repeat) ? { ...draft, repeat: value as Repeat, errors } : draft;
    case "subtasks":
      return { ...draft, subtasks: parseChecklist(value), errors };
    case "list":
      return { ...draft, listId: value, errors };
    case "priority":
      return { ...draft, priority: normalizePriority(value), errors };
    default:
      return draft;
  }
}

async function saveToggle(ctx: CommandContext, state: TodoState, todo: TodoItem, confirmed?: boolean) {
  if (!confirmed && !todo.completed && completionConfirmation(todo.title, todo.subtasks)) return state;
  const { item, next } = toggleTask(todo, Date.now());
  const todos = state.todos.map(t => t.id === todo.id ? item : t);
  if (next) todos.unshift(next);
  // Continue editing the saved occurrence, including any completed steps and schedule changes.
  const draft = state.draft?.editingId === item.id ? editDraft(item) : null;
  return saveChange(ctx, { ...state, todos, draft, initialDraft: null },
    next ? "Next occurrence · " + next.dueDate : item.completed ? "Task completed" : "Task reopened", state);
}

async function submitDraft(ctx: CommandContext, state: TodoState, toggle = false, confirmed?: boolean): Promise<TodoState> {
  const { draft } = state;
  if (!draft) return state;
  if (!toggle && draft.editingId && !isDraftDirty(state, draft)) return closeScreen(ctx, state);
  const errors = scheduleErrors(draft);
  const title = draft.title.trim();
  if (!title) errors.title = "Enter a task title.";
  if (Object.keys(errors).length) return { ...state, draft: { ...draft, errors } };

  if (!state.lists.some(list => list.id === draft.listId)) return state;
  const editing = draft.editingId !== null;
  const previous = state.todos.find(todo => todo.id === draft.editingId);
  if ((editing || toggle) && !previous) return state;
  const now = Date.now();
  const changes = {
    title,
    notes: draft.notes.trim(),
    tags: parseTags(draft.tags),
    priority: draft.priority,
    dueDate: draft.dueDate,
    repeat: draft.repeat,
    reminder: draft.reminder,
    anchorDate: anchor(previous, draft.dueDate, draft.repeat),
    subtasks: draft.subtasks.map(step => ({ ...step, title: step.title.trim() })).filter(step => step.title),
    listId: draft.listId,
    updatedAt: now,
  };
  if (previous && toggle) {
    return saveToggle(ctx, state, { ...previous, ...changes }, confirmed);
  }
  const list = { ...state, startedInForm: false, draft: null, initialDraft: null };
  const todos = editing
    ? state.todos.map((todo) => todo.id === draft.editingId ? { ...todo, ...changes } : todo)
    : [{ ...changes, id: newId(), completed: false, completedAt: null, createdAt: now }, ...state.todos];
  return saveChange(ctx, { ...list, todos }, editing ? "Task updated" : "Task added", state);
}

async function handleManagerEvent(
  event: PluginEvent, state: TodoState, manager: ListManager, ctx: CommandContext,
): Promise<TodoState> {
  const { draft, search } = manager;
  const action = event.type === "action" ? event.actionId : undefined;
  if (event.type === "pop" || action === "form.cancel") {
    return { ...state, manager: draft && !draft.returnTo ? { search } : undefined };
  }
  if (draft) {
    if (event.type === "form_change" && event.fieldId === "name") {
      return { ...state, manager: { search, draft: { ...draft, name: event.value, error: undefined } } };
    }
    if (event.type !== "form_submit" && action !== "form.submit") return state;
    const name = draft.name.trim();
    const duplicate = state.lists.some(list => list.id !== draft.id && list.name.toLowerCase() === name.toLowerCase());
    if (!name || duplicate) {
      const error = duplicate ? "A group with this name already exists." : "Enter a group name.";
      return { ...state, manager: { search, draft: { ...draft, error } } };
    }
    if (draft.id) {
      const lists = state.lists.map(list => list.id === draft.id ? { ...list, name } : list);
      return saveChange(ctx, { ...state, lists, manager: { search: "" } }, "Group renamed");
    }
    const list = { id: newId(), name };
    const next: TodoState = { ...state, lists: [...state.lists, list], manager: undefined };
    if (draft.returnTo === "editor" && state.draft) {
      // Persist the new list now, but leave the task untouched until the user saves.
      next.initialDraft = state.initialDraft ?? state.draft;
      next.draft = { ...state.draft, listId: list.id };
    } else if (draft.returnTo === "tasks") {
      next.search = "";
      next.filters = ["list:" + list.id];
    } else {
      next.manager = { search: "" };
    }
    return saveChange(ctx, next, "Group created");
  }
  if (event.type === "search_change") return { ...state, manager: { search: event.value } };
  if (event.type !== "action") return state;
  if (action === "lists.new") return { ...state, manager: { search, draft: { name: "" } } };
  const list = state.lists.find(item => item.id === event.itemId);
  if (!list) return state;
  if (action === "lists.rename") return { ...state, manager: { search, draft: { ...list } } };
  if (list.id === state.defaultListId) return state;
  if (action === "lists.default") {
    return saveChange(ctx, { ...state, defaultListId: list.id }, "Default group updated");
  }
  if (action === "lists.delete" && event.confirmed) {
    const todos = state.todos.map(todo => todo.listId === list.id ? { ...todo, listId: state.defaultListId } : todo);
    const lists = state.lists.filter(item => item.id !== list.id);
    return saveChange(ctx, { ...state, todos, lists }, "Group deleted");
  }
  return state;
}

function toggleCompleted(state: TodoState, ctx: CommandContext): TodoState {
  return { ...state, showCompleted: !showsCompleted(state, ctx), completedExpanded: false };
}

export async function handleTodoEvent(event: PluginEvent, state: TodoState, ctx: CommandContext): Promise<TodoState> {
  if (event.type === "agent_data_change") return refreshAfterAgent(state, ctx,
    event.changeType === "create" ? event.affectedIds : undefined);
  if (state.batch || (event.type === "action" && event.actionId.startsWith("batch."))) {
    const result = handleBatch(state, event);
    return result.message ? saveChange(ctx, result.state, result.message) : result.state;
  }
  if (state.manager) return handleManagerEvent(event, state, state.manager, ctx);
  switch (event.type) {
    case "control_change":
      if (event.controlId === "sort") return { ...state, sort: sortOrder(event.value) };
      if (event.controlId === "mode" && (event.value === "today" || event.value === "upcoming" || event.value === "all")) {
        return { ...state, mode: event.value, completedExpanded: false, search: event.value === "upcoming" ? "" : state.search };
      }
      return state;
    case "date_change":
      return { ...state, calendarDate: event.value };
    case "search_change":
      return { ...state, search: event.value };
    case "filter_change":
      if (event.value === newListOption.value) {
        return { ...state, manager: { search: "", draft: { name: "", returnTo: "tasks" } } };
      }
      if (event.value === manageListsOption.value) return { ...state, manager: { search: "" } };
      if (event.value === "toggle:completed") return toggleCompleted(state, ctx);
      return { ...state, filters: toggleFilter(state.filters, event.value.replace(/^toggle:/, "")) };
    case "pop":
      return closeScreen(ctx, state);
    case "form_change":
      if (!state.draft) return state;
      if (event.fieldId === "list" && event.value === newListOption.value) {
        return { ...state, manager: { search: "", draft: { name: "", returnTo: "editor" } } };
      }
      return {
        ...state,
        initialDraft: state.initialDraft ?? state.draft,
        draft: changeDraft(state.draft, event.fieldId, event.value),
      };
    case "form_submit":
      return submitDraft(ctx, state);
    case "action":
      break;
    default:
      return state;
  }

  switch (event.actionId) {
    case "todo.toggleCompletedSection":
      return { ...state, completedExpanded: !state.completedExpanded };
    case "todo.deleteCompleted": {
      if (!event.confirmed || state.draft || !Array.isArray(event.payload)) return state;
      // A refresh can change completion while the confirmation is open.
      const ids = new Set(event.payload);
      const todos = state.todos.filter(todo => !todo.completed || !ids.has(todo.id));
      const count = state.todos.length - todos.length;
      if (!count) return state;
      return saveChange(ctx, { ...state, todos, completedExpanded: false }, `${count} completed task${count === 1 ? "" : "s"} deleted`);
    }
    case "todo.new": {
      const listId = draftGroup(state.filters, state.defaultListId);
      const tag = state.filters.length === 1 && state.filters[0].startsWith("tag:") ? state.filters[0].slice(4) : "";
      const draft = createDraft(ctx.preferences, listId, state.search.trim(), tag);
      if (state.mode === "upcoming") draft.dueDate = state.calendarDate;
      if (state.mode === "today") draft.dueDate = todayIso();
      return { ...state, draft };
    }
    case "form.toggle":
      return submitDraft(ctx, state, true, event.confirmed);
    case "form.submit":
      return submitDraft(ctx, state);
    case "form.cancel":
      return closeScreen(ctx, state);
  }

  const payload = event.payload as { id?: string } | undefined;
  const targetId = payload?.id ?? event.itemId;
  const todo = state.todos.find((item) => item.id === targetId);
  if (!todo) return state;

  switch (event.actionId) {
    case "todo.edit":
      return { ...state, draft: editDraft(todo) };
    case "todo.toggle":
      return saveToggle(ctx, state, todo, event.confirmed);
    case "todo.copy":
      await ctx.copyText(todo.title);
      await ctx.showToast("Title copied");
      return state;
    case "todo.delete": {
      if (!event.confirmed || (state.draft && state.draft.editingId !== todo.id)) return state;
      const todos = state.todos.filter((item) => item.id !== todo.id);
      return saveChange(ctx, { ...state, todos, draft: null, initialDraft: null }, "Task deleted", state);
    }
    default:
      return state;
  }
}
