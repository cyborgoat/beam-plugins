import { deletionReview, taskReview } from "./review.ts";
import { parseTags, reviewField, toolReview, mentionPage, type MentionBrowser, type MentionItems, type ToolContext, type ToolDefinition, type ToolField, type ToolReview } from "@x21labs/beam-plugin-sdk";
import { createDraft, newId, repeats, type Repeat, type TodoItem } from "./model.ts";
import { anchor, scheduleErrors, toggleTask } from "./schedule.ts";
import { STORAGE_KEY, readTodoSnapshot, snapshot } from "./storage.ts";

const text = { type: "string" } as const;
const list = { ...text, description: "Exact group name" };
const fields = {
  title: text,
  notes: text,
  list,
  tags: { type: "array", items: text },
  dueDate: { ...text, description: "YYYY-MM-DD in local time, or empty to clear" },
  priority: { ...text, enum: ["none", "low", "medium", "high"] },
  repeat: { ...text, enum: [...repeats], description: "Repeats require a due date." },
  reminder: { ...text, description: "Local YYYY-MM-DDTHH:mm or empty to clear." },
  subtasks: { type: "array", items: text, description: "Entire ordered checklist. Prefix finished steps with [x] and open steps with [ ]. Omit to keep." },
  completed: { type: "boolean", description: "Completes all unfinished steps and creates the next occurrence when repeating." },
} satisfies Record<string, ToolField>;

function tool(
  op: string,
  title: string,
  aliases: string[],
  description: string,
  properties: Record<string, ToolField>,
  required: string[],
  access: ToolDefinition["access"] = "write",
): ToolDefinition {
  return {
    title,
    aliases,
    progress: ({ search: "Searching tasks", read: "Reading tasks", create: "Creating {count} tasks",
      edit: "Updating {count} tasks", delete: "Deleting {count} tasks", default: "Changing default group",
      newList: "Creating groups", renameList: "Renaming groups", removeList: "Deleting groups" } as Record<string,string>)[op],
    description,
    properties,
    required,
    access,
    async execute(args, ctx) {
      const { before, data } = await readTodoSnapshot(ctx, ctx.preferences.default_list ?? "");
      const str = (key: string) => String(args[key] ?? "").trim();
      const lookup = (name: string) => data.lists.find((l) => l.name.toLowerCase() === name.toLowerCase());
      const current = data.lists.find((l) => l.id === data.defaultListId)!;
      const target = str("list") ? lookup(str("list")) : current;
      if (!target || (required.includes("list") && !str("list")))
        throw Error("Choose an existing group by name.");
      const task = data.todos.find((t) => t.id === args.id);
      const change = (preview: ToolReview, result: Record<string, unknown>) => ({
        data: result,
        change: {
          label: preview.action + " · " + preview.title,
          ...toolReview(preview),
          effect: { kind: "storage", key: STORAGE_KEY, before, after: JSON.stringify(snapshot(data)),
            undoable: access === "write",
            changeType: access === "destructive" ? "delete" : ["create", "newList"].includes(op) ? "create" : "update",
            affectedIds: result.id ? [result.id, result.nextId].filter(Boolean) : result.deleted ? [result.deleted] : [],
          },
        },
      });
      if (op === "search") {
        const offset = Number(args.cursor ?? 0);
        if (!Number.isSafeInteger(offset) || offset < 0) throw Error("Invalid cursor");
        const tasks = data.todos.filter(
          (t) =>
            (!str("list") || t.listId === target.id) &&
            (args.completed === undefined || t.completed === args.completed) &&
            (!str("priority") || t.priority === args.priority) &&
            (!str("dueDate") || t.dueDate === args.dueDate) &&
            [t.title, ...t.tags, ...t.subtasks.map(s => s.title)].join(" ").toLowerCase().includes(str("query").toLowerCase()),
        );
        return {
          data: {
            lists: data.lists.map((l) => l.name),
            defaultList: current.name,
            total: tasks.length,
            nextCursor: offset + 30 < tasks.length ? String(offset + 30) : undefined,
            tasks: tasks.slice(offset, offset + 30).map(({ id, title, dueDate, priority, tags, listId, completed, repeat, reminder, subtasks }) => ({
              id,
              title,
              dueDate,
              priority,
              tags,
              completed, repeat, reminder,
              progress: [subtasks.filter(s => s.completed).length, subtasks.length],
              list: data.lists.find((l) => l.id === listId)?.name,
            })),
          },
        };
      }
      if (op === "read") {
        if (!task) throw Error("Task no longer available.");
        const { id, title, dueDate, priority, tags, completed, repeat, reminder, notes, subtasks } = task;
        return { data: { id, title, dueDate, priority, tags, completed, repeat, reminder, notes,
          list: data.lists.find(l => l.id === task.listId)?.name,
          subtasks: subtasks.map(({ title, completed }) => ({ title, completed })) } };
      }
      if (op === "newList" || op === "renameList") {
        const name = str("name");
        if (!name || name.length > 80 || lookup(name)) throw Error("Choose a unique, nonempty group name.");
        const old = target.name;
        if (op === "newList") data.lists.push({ id: newId(), name });
        else target.name = name;
        return change(op === "newList" ? { action: "Create group", title: name } : {
          action: "Rename group", title: name,
          sections: [{ kind: "fields", fields: [reviewField("Name", name, old)] }],
        }, { list: name });
      }
      if (op === "default") {
        data.defaultListId = target.id;
        return change({
          action: "Set default group", title: target.name,
          sections: [{ kind: "fields", fields: [reviewField("Default group", target.name, current.name)] }],
        }, { list: target.name });
      }
      if (op === "removeList") {
        if (target.id === current.id) throw Error("Set a different default before deleting this group.");
        const moved = data.todos.filter((t) => t.listId === target.id);
        for (const t of moved) t.listId = current.id;
        data.lists = data.lists.filter((l) => l.id !== target.id);
        return change({
          action: "Delete group", title: target.name,
          warnings: [moved.length ? "Moves " + moved.length + (moved.length === 1 ? " task" : " tasks") +
            " to “" + current.name + "” before deleting the group." : "Deletes this empty group."],
          sections: [{ kind: "list", title: "Tasks to move", items: moved.map(t => ({ label: t.title })) }],
        }, { moved: moved.length });
      }
      if (op !== "create" && !task) throw Error("Choose a task ID from search.");
      if (op === "delete" && task) {
        data.todos = data.todos.filter((t) => t !== task);
        return change(deletionReview(task, data.lists.find(l => l.id === task.listId)!.name), { deleted: task.id });
      }
      const now = Date.now();
      const draft = createDraft(ctx.preferences, target.id);
      let item: TodoItem = task ? { ...task } : {
        repeat: "never", reminder: "", subtasks: [],
        id: newId(),
        title: "",
        listId: target.id,
        tags: [],
        notes: "",
        dueDate: draft.dueDate,
        priority: draft.priority,
        completed: false,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      if (args.title !== undefined) item.title = str("title");
      if (args.notes !== undefined) item.notes = str("notes");
      if (!item.title || item.title.length > 200 || item.notes.length > 4000)
        throw Error("Invalid title or notes length.");
      if (args.list !== undefined) item.listId = target.id;
      if (Array.isArray(args.tags)) item.tags = parseTags(args.tags.join(","));
      if (args.priority !== undefined) item.priority = args.priority as TodoItem["priority"];
      if (args.dueDate !== undefined) item.dueDate = str("dueDate");
      if (args.repeat !== undefined) item.repeat = str("repeat") as Repeat;
      if (args.reminder !== undefined) item.reminder = str("reminder");
      const error = Object.values(scheduleErrors(item))[0];
      if (error) throw Error(error);
      if (task?.completed && (item.repeat !== "never" || item.reminder))
        throw Error("Reopen this task before scheduling it.");
      item.anchorDate = anchor(task, item.dueDate, item.repeat);
      if (Array.isArray(args.subtasks)) {
        const available = [...item.subtasks];
        item.subtasks = args.subtasks.map(value => {
          const raw = String(value).trim();
          const title = raw.replace(/^\[[x ]\]\s*/i, "").trim();
          if (!title || title.length > 200) throw Error("Subtasks need a title of 1–200 characters.");
          const index = available.findIndex(s => s.title === title);
          const existing = index < 0 ? undefined : available.splice(index, 1)[0];
          const completed = /^\[x\]/i.test(raw) || (!raw.startsWith("[ ]") && !!existing?.completed);
          return { id: existing?.id ?? newId(), title, completed };
        });
      }
      item.updatedAt = now;
      let next: TodoItem | undefined;
      const finishing = args.completed === true && !item.completed;
      const remaining = finishing ? item.subtasks.filter(s => !s.completed).length : 0;
      if (typeof args.completed === "boolean" && args.completed !== item.completed)
        ({ item, next } = toggleTask(item, now));
      if (!task) data.todos.unshift(item);
      else data.todos[data.todos.indexOf(task)] = item;
      if (next) data.todos.unshift(next);
      const name = data.lists.find((l) => l.id === item.listId)!.name;
      return change(taskReview(data.lists, item, task, next, remaining),
        { id: item.id, title: item.title, list: name, nextId: next?.id },
      );
    },
  };
}

async function references(ctx: ToolContext, query: string, ids?: string[]) {
  const { data } = await readTodoSnapshot(ctx, ctx.preferences.default_list ?? "");
  const names = new Map(data.lists.map(list => [list.id, list.name]));
  const terms = query.trim().toLowerCase().split(/\s+/);
  const items = [...data.todos].sort((a, b) => b.updatedAt - a.updatedAt).map(task => ({
    id: task.id, title: task.title,
    detail: [names.get(task.listId), task.dueDate || task.reminder.slice(0, 10), task.completed && "Completed"].filter(Boolean).join(" · "),
  }));
  if (ids) return items.filter(item => ids.includes(item.id));
  return items.filter(item => terms.every(term => (item.title + " " + item.detail).toLowerCase().includes(term)))
    .sort((a, b) => Number(b.title.toLowerCase().startsWith(query.toLowerCase())) -
      Number(a.title.toLowerCase().startsWith(query.toLowerCase())));
}

export const mentionItems: MentionItems = async ({ query, ids }, ctx) =>
  (await references(ctx, query, ids)).slice(0, ids?.length ?? 40);

export const mentionBrowser: MentionBrowser = {
  async page(request, ctx) {
    return mentionPage(await references(ctx, request.query), request);
  },
};

export const tools = {
  search_tasks: tool(
    "search",
    "List todos",
    ["find todos", "search todos", "list tasks"],
    "Show available groups and find tasks by title, tag or filters. Returns up to 30 matching tasks.",
    { cursor: text, query: text, list, completed: fields.completed, dueDate: text, priority: fields.priority },
    [],
    "search",
  ),
  read_task: tool("read","Read todo",["show todo"], "Read a task including private notes.", { id: text }, ["id"], "private"),
  create_task: tool("create","Add todo",["new todo", "create todo", "add task"], "Create a task. Use a group name or omit for default.", fields, ["title"]),
  update_task: tool(
    "edit",
    "Update todo",
    ["edit todo", "move todo", "complete todo"],
    "Edit fields, move, complete or reopen a task. Omitted fields stay unchanged.",
    { id: text, ...fields },
    ["id"],
  ),
  delete_task: tool("delete","Delete todo",["remove todo"], "Permanently delete a task. For multiple tasks, submit all independent delete calls together for review.", { id: text }, ["id"], "destructive"),
  create_list: tool("newList","Add group",["new group", "new list"], "Create a named group.", { name: text }, ["name"]),
  rename_list: tool("renameList","Rename group",["edit group", "edit list"], "Rename an existing group.", { list, name: text }, ["list", "name"]),
  set_default_list: tool("default","Set default group",[], "Change the default group.", { list }, ["list"]),
  delete_list: tool(
    "removeList",
    "Delete group",
    ["remove group", "remove list"],
    "Move tasks to the default group and remove a non-default group.",
    { list },
    ["list"],
    "destructive",
  ),
};
