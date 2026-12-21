import { parseTags, type CommandContext, type PluginEvent } from "@x21labs/beam-plugin-sdk";
import { manageListsAction, newListOption } from "./actions.ts";
import { createDraft, editDraft, hasTag, isDraftDirty, newId, normalizePriority, showsCompleted, type ListManager, type TodoDraft, type TodoItem, type TodoState } from "./model.ts";
import { loadTodos, saveTodos } from "./storage.ts";

async function refreshAfterAgent(state: TodoState, ctx: CommandContext): Promise<TodoState> {
  const data = await loadTodos(ctx);
  const next = { ...state, ...data };
  const hasList = (id: string) => data.lists.some(list => list.id === id);
  if ((state.filter.startsWith("list:") && !hasList(state.filter.slice(5))) ||
      (state.filter.startsWith("tag:") && !data.todos.some(item => hasTag(item, state.filter.slice(4))))) {
    next.filter = "all";
  }

  const manager = state.manager;
  if (manager?.draft?.id) {
    const rename = manager.draft;
    const old = state.lists.find(list => list.id === rename.id);
    const current = data.lists.find(list => list.id === rename.id);
    if (old?.name !== current?.name) {
      next.manager = {
        ...manager,
        draft: rename.name === old?.name
          ? current && { ...current }
          : { name: rename.name, error: "List changed. Create a new list or cancel." },
      };
    }
  }
  const draft = state.draft;
  if (!draft) return next;
  if (draft.editingId) {
    const old = state.todos.find(todo => todo.id === draft.editingId);
    const current = data.todos.find(todo => todo.id === draft.editingId);
    if (!current || JSON.stringify(old) !== JSON.stringify(current)) {
      if (!isDraftDirty(state, draft)) {
        next.initialDraft = null;
        next.draft = current ? editDraft(current) : null;
        return next;
      }
      next.draft = { ...draft, editingId: null, conflict: true };
    }
  }
  if (next.draft && !hasList(next.draft.listId)) {
    next.draft = { ...next.draft, listId: data.defaultListId };
  }
  return next;
}

async function saveChange(ctx: CommandContext, state: TodoState, message: string): Promise<TodoState> {
  await saveTodos(ctx, state);
  await ctx.showToast(message);
  if (state.filter.startsWith("tag:") && !state.todos.some(todo => hasTag(todo, state.filter.slice(4)))) {
    return { ...state, filter: "all" };
  }
  return state;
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
  switch (fieldId) {
    case "title":
    case "notes":
    case "tags":
    case "dueDate":
      return { ...draft, [fieldId]: value, errors };
    case "list":
      return { ...draft, listId: value, errors };
    case "priority":
      return { ...draft, priority: normalizePriority(value), errors };
    default:
      return draft;
  }
}

async function submitDraft(ctx: CommandContext, state: TodoState): Promise<TodoState> {
  const { draft } = state;
  if (!draft) return state;
  const title = draft.title.trim();
  if (!title) {
    return { ...state, draft: { ...draft, errors: { ...draft.errors, title: "Enter a task title." } } };
  }

  if (!state.lists.some(list => list.id === draft.listId)) return state;
  const now = Date.now();
  const changes = {
    title,
    notes: draft.notes.trim(),
    tags: parseTags(draft.tags),
    priority: draft.priority,
    dueDate: draft.dueDate,
    listId: draft.listId,
    updatedAt: now,
  };
  const editing = draft.editingId !== null;
  if (editing && !state.todos.some((todo) => todo.id === draft.editingId)) return state;
  const todos = editing
    ? state.todos.map((todo) => todo.id === draft.editingId ? { ...todo, ...changes } : todo)
    : [{ ...changes, id: newId(), completed: false, completedAt: null, createdAt: now }, ...state.todos];
  return saveChange(ctx, {
    ...state, todos, startedInForm: false, draft: null, initialDraft: null,
  }, editing ? "Task updated" : "Task added");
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
      const error = duplicate ? "A list with this name already exists." : "Enter a list name.";
      return { ...state, manager: { search, draft: { ...draft, error } } };
    }
    if (draft.id) {
      const lists = state.lists.map(list => list.id === draft.id ? { ...list, name } : list);
      return saveChange(ctx, { ...state, lists, manager: { search: "" } }, "List renamed");
    }
    const list = { id: newId(), name };
    const next: TodoState = { ...state, lists: [...state.lists, list], manager: undefined };
    if (draft.returnTo === "editor" && state.draft) {
      // Persist the new list now, but leave the task untouched until the user saves.
      next.initialDraft = state.initialDraft ?? state.draft;
      next.draft = { ...state.draft, listId: list.id };
    } else if (draft.returnTo === "tasks") {
      next.search = "";
      next.filter = "list:" + list.id;
    } else {
      next.manager = { search: "" };
    }
    return saveChange(ctx, next, "List created");
  }
  if (event.type === "search_change") return { ...state, manager: { search: event.value } };
  if (event.type !== "action") return state;
  if (action === "lists.new") return { ...state, manager: { search, draft: { name: "" } } };
  const list = state.lists.find(item => item.id === event.itemId);
  if (!list) return state;
  if (action === "lists.rename") return { ...state, manager: { search, draft: { ...list } } };
  if (list.id === state.defaultListId) return state;
  if (action === "lists.default") {
    return saveChange(ctx, { ...state, defaultListId: list.id }, "Default list updated");
  }
  if (action === "lists.delete" && event.confirmed) {
    const todos = state.todos.map(todo => todo.listId === list.id ? { ...todo, listId: state.defaultListId } : todo);
    const lists = state.lists.filter(item => item.id !== list.id);
    const filter = state.filter === `list:${list.id}` ? "all" : state.filter;
    return saveChange(ctx, { ...state, todos, lists, filter }, "List deleted");
  }
  return state;
}

function toggleCompleted(state: TodoState, ctx: CommandContext): TodoState {
  return { ...state, showCompleted: !showsCompleted(state, ctx) };
}

export async function handleTodoEvent(event: PluginEvent | { type: "agent_data_change" }, state: TodoState, ctx: CommandContext): Promise<TodoState> {
  if (event.type === "agent_data_change") return refreshAfterAgent(state, ctx);
  if (state.manager) return handleManagerEvent(event, state, state.manager, ctx);
  switch (event.type) {
    case "search_change":
      return { ...state, search: event.value };
    case "filter_change":
      if (event.value === newListOption.value) {
        return { ...state, manager: { search: "", draft: { name: "", returnTo: "tasks" } } };
      }
      if (event.value === manageListsAction.id) return { ...state, manager: { search: "" } };
      return event.value === "toggle:completed" ? toggleCompleted(state, ctx) : { ...state, filter: event.value };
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
    case "lists.manage":
      return { ...state, manager: { search: "" } };
    case "todo.new": {
      const listId = state.filter.startsWith("list:") ? state.filter.slice(5) : state.defaultListId;
      const tag = state.filter.startsWith("tag:") ? state.filter.slice(4) : "";
      return { ...state, draft: createDraft(ctx.preferences, listId, state.search.trim(), tag) };
    }
    case "todo.toggle_show_completed":
      return toggleCompleted(state, ctx);
    case "form.submit":
      return submitDraft(ctx, state);
    case "form.cancel":
      return closeScreen(ctx, state);
  }

  const payload = event.payload as { id?: string; priority?: string; dueDate?: string } | undefined;
  const targetId = payload?.id ?? event.itemId;
  const todo = state.todos.find((item) => item.id === targetId);
  if (!todo) return state;

  const updateTodo = (changes: Partial<Pick<TodoItem, "completed" | "completedAt" | "priority" | "dueDate">>, message: string) => {
    const todos = state.todos.map((item) => item.id === todo.id ? { ...item, ...changes, updatedAt: Date.now() } : item);
    return saveChange(ctx, { ...state, todos }, message);
  };

  switch (event.actionId) {
    case "todo.edit":
      return { ...state, draft: editDraft(todo) };
    case "todo.toggle": {
      const completed = !todo.completed;
      return updateTodo({ completed, completedAt: completed ? Date.now() : null },
        completed ? "Task completed" : "Task reopened");
    }
    case "todo.set_priority": {
      const priority = normalizePriority(payload?.priority);
      return updateTodo({ priority }, "Priority updated");
    }
    case "todo.set_due": {
      const dueDate = payload?.dueDate ?? "";
      return updateTodo({ dueDate }, dueDate ? "Due date updated" : "Due date cleared");
    }
    case "todo.copy":
      await ctx.copyText(todo.title);
      await ctx.showToast("Title copied");
      return state;
    case "todo.delete": {
      if (!event.confirmed) return state;
      const todos = state.todos.filter((item) => item.id !== todo.id);
      return saveChange(ctx, { ...state, todos }, "Task deleted");
    }
    default:
      return state;
  }
}
