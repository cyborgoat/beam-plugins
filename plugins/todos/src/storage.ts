import { parseChecklist, withReminders, parseTags, type CommandContext } from "@x21labs/beam-plugin-sdk";
import { scheduleErrors, validDate } from "./schedule.ts";
import { DEFAULT_LISTS, newId, type TodoData, type TodoItem, type TodoList } from "./model.ts";

export const STORAGE_KEY = "todos:v2";

function readTasks(items: unknown, resolveList: (raw: Record<string, unknown>) => string): TodoItem[] {
  if (!Array.isArray(items)) throw new Error("Saved tasks could not be read.");
  return items.map((item) => {
    if (!item || typeof item.id !== "string" || typeof item.title !== "string") {
      throw new Error("One or more saved tasks could not be read.");
    }
    const schedule = {
      dueDate: typeof item.dueDate === "string" && validDate(item.dueDate) ? item.dueDate : "",
      repeat: item.repeat ?? "never",
      reminder: item.reminder ?? "",
    };
    if (typeof schedule.reminder !== "string" || Object.keys(scheduleErrors(schedule)).length)
      throw Error("A saved task has an invalid schedule.");
    return {
      id: item.id,
      ...schedule,
      anchorDate: item.anchorDate && validDate(item.anchorDate) ? item.anchorDate : undefined,
      subtasks: parseChecklist(JSON.stringify(item.subtasks ?? [])),
      title: item.title,
      tags: Array.isArray(item.tags) ? parseTags(item.tags.filter((tag: unknown) => typeof tag === "string").join(",")) : [],
      notes: typeof item.notes === "string" ? item.notes : "",
      priority: ["high", "medium", "low"].includes(item.priority) ? item.priority : "none",
      listId: resolveList(item),
      completed: Boolean(item.completed),
      completedAt: typeof item.completedAt === "number" ? item.completedAt : null,
      createdAt: typeof item.createdAt === "number" ? item.createdAt : Date.now(),
      updatedAt: typeof item.updatedAt === "number" ? item.updatedAt : Date.now(),
    };
  });
}

function migrate(items: unknown, defaultName: string): TodoData {
  const lists: TodoList[] = [];
  function ensureList(value: string) {
    const name = value.trim() || "Inbox";
    const existing = lists.find(list => list.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing.id;
    const id = newId();
    lists.push({ id, name });
    return id;
  }
  DEFAULT_LISTS.forEach(ensureList);
  const defaultListId = ensureList(defaultName);
  const todos = readTasks(items, item => ensureList(typeof item.list === "string" ? item.list : ""));
  return { lists, defaultListId, todos };
}

// Tool previews can read legacy tasks without writing a migration before approval.
export async function readTodoSnapshot(storage: Pick<CommandContext["storage"], "get">, defaultList: string) {
  const before = await storage.get(STORAGE_KEY);
  const data = before === null
    ? migrate(JSON.parse((await storage.get("todos:v1")) ?? "[]"), defaultList)
    : decodeTodos(before);
  return { before, data };
}

export async function loadTodos(ctx: CommandContext): Promise<TodoData> {
  const { before, data } = await readTodoSnapshot(ctx.storage, ctx.preferences.default_list ?? "");
  if (before === null) await saveTodos(ctx, data);
  return data;
}

export function decodeTodos(raw: string): TodoData {
  // Never fall back to a stale v1 snapshot if the current record is damaged.
  const saved = JSON.parse(raw);
  if (!Array.isArray(saved?.lists) || saved.lists.some((list: TodoList) =>
    !list || typeof list.id !== "string" || !list.id || typeof list.name !== "string" || !list.name.trim())) {
    throw new Error("Saved groups could not be read.");
  }
  const lists: TodoList[] = saved.lists;
  const ids = new Set(lists.map(list => list.id));
  if (ids.size !== lists.length || !ids.has(saved.defaultListId)) throw new Error("Invalid saved groups.");
  const todos = readTasks(saved.todos, item => {
    if (typeof item.listId !== "string" || !ids.has(item.listId)) throw new Error("Missing group for a saved task.");
    return item.listId;
  });
  return { lists, defaultListId: saved.defaultListId, todos };
}

export function snapshot({ todos, lists, defaultListId }: TodoData) {
  const names = new Map(lists.map(list => [list.id, list.name]));
  return withReminders({ todos, lists, defaultListId }, todos
    .filter(task => !task.completed && task.reminder)
    .map(task => ({
      id: task.id, commandId: "list", title: task.title, at: task.reminder,
      subtitle: [names.get(task.listId), task.dueDate && "Due " + task.dueDate].filter(Boolean).join(" · "),
    })));
}

export async function saveTodos(ctx: CommandContext, data: TodoData): Promise<void> {
  await ctx.storage.setJson(STORAGE_KEY, snapshot(data));
}
