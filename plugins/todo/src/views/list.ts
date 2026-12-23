import type {
  CalendarView,
  FilterGroup,
  ListAccessory,
  ListItem,
  ListSection,
  ListView,
  RenderContext,
} from "@x21labs/beam-plugin-sdk";
import {
  bucketForTodo,
  compareTodos,
  formatShortDate,
  formatTodayLabel,
  greetingTitle,
  hasTag,
  taskTags,
  listColor,
  scheduledDate,
  showsCompleted,
  PRIORITY_COLOR,
  PRIORITY_LABEL,
  dateBoundaries,
  type DateBucket,
  type Priority,
  type TodoItem,
  type TodoState,
} from "../model.ts";

import { batchActions } from "../batch.ts";
import { addTaskAction, manageListsOption, newListOption, taskActions } from "../actions.ts";

const BUCKET_ORDER: DateBucket[] = [
  "overdue",
  "today",
  "tomorrow",
  "this_week",
  "next_week",
  "upcoming",
  "no_date",
  "completed",
];

function bucketHeading(bucket: DateBucket): { title: string; subtitle?: string } {
  switch (bucket) {
    case "overdue":
      return { title: "Overdue" };
    case "today":
      return { title: "Today", subtitle: formatTodayLabel() };
    case "tomorrow":
      return { title: "Tomorrow" };
    case "this_week":
      return { title: "This Week" };
    case "next_week":
      return { title: "Next Week" };
    case "upcoming":
      return { title: "Upcoming" };
    case "no_date":
      return { title: "Backlog" };
    case "completed":
      return { title: "Completed" };
  }
}

function activeFilterLabel(state: TodoState): string {
  if (state.filter.startsWith("tag:")) return "#" + state.filter.slice(4);
  if (state.filter.startsWith("list:")) return state.lists.find(list => list.id === state.filter.slice(5))?.name ?? "All Tasks";
  if (state.filter.startsWith("priority:")) {
    const p = state.filter.slice(9) as Priority;
    return `${PRIORITY_LABEL[p] ?? "Priority"} Priority`;
  }
  return "All Lists";
}

function matchesFilter(todo: TodoItem, state: TodoState, showCompleted: boolean, names: Map<string, string>): boolean {
  if (!showCompleted && todo.completed) return false;
  if (state.filter.startsWith("list:") && todo.listId !== state.filter.slice(5)) {
    return false;
  }
  if (state.filter.startsWith("priority:") && todo.priority !== state.filter.slice(9)) {
    return false;
  }
  if (state.filter.startsWith("tag:") && !hasTag(todo, state.filter.slice(4))) return false;
  const query = state.search.trim().toLowerCase();
  if (!query) return true;
  if (query.startsWith("#") && hasTag(todo, query.slice(1))) return true;
  const text = [todo.title, todo.notes, ...todo.subtasks.map(step => step.title), names.get(todo.listId), ...todo.tags].join(" ").toLowerCase();
  return query.split(/\s+/).every(term =>
    term.startsWith("#") && term.length > 1 ? hasTag(todo, term.slice(1)) : text.includes(term));
}

export function renderListView(state: TodoState, ctx: RenderContext): ListView | CalendarView {
  const toggleFirst = ctx.preferences.primary_action === "Toggle Complete";
  const names = new Map(state.lists.map(list => [list.id, list.name]));
  const showCompleted = showsCompleted(state, ctx);
  const dates = dateBoundaries();
  const { today } = dates;
  const tags = taskTags(state.todos);

  const openTodos = state.todos.filter((t) => !t.completed);
  const dueTodayCount = openTodos.filter((t) => scheduledDate(t) === today).length;
  const overdueCount = openTodos.filter((t) => scheduledDate(t) && scheduledDate(t) < today).length;

  const subtitle = overdueCount || dueTodayCount
    ? [overdueCount && `${overdueCount} overdue`, dueTodayCount && `${dueTodayCount} due today`].filter(Boolean).join(" · ")
    : openTodos.length ? `${openTodos.length} open` : "All done";

  const nextUp = [...openTodos].sort(compareTodos)[0];
  const secondarySubtitle = nextUp
    ? `${nextUp.title}${nextUp.dueDate ? ` · ${formatShortDate(nextUp.dueDate)}` : ""}`
    : undefined;

  const filtered = state.todos.filter((t) => matchesFilter(t, state, showCompleted, names)).sort(compareTodos);
  const grouped = new Map<DateBucket, TodoItem[]>();
  for (const todo of filtered) {
    const date = scheduledDate(todo);
    if (state.mode === "today" && (!date || date > today || (todo.completed && date !== today))) continue;
    if (state.mode === "upcoming" && !date) continue;
    const bucket = bucketForTodo(todo, dates);
    const list = grouped.get(bucket) ?? [];
    list.push(todo);
    grouped.set(bucket, list);
  }

  const sections: ListSection[] = [];
  for (const bucket of BUCKET_ORDER) {
    const items = grouped.get(bucket);
    if (!items || items.length === 0) continue;
    if (ctx.preferences.sort_order === "Title") items.sort((a, b) => a.title.localeCompare(b.title));
    if (ctx.preferences.sort_order === "Newest first") items.sort((a, b) => b.createdAt - a.createdAt);
    const heading = bucketHeading(bucket);
    sections.push({
      id: bucket,
      title: heading.title,
      subtitle: heading.subtitle,
      items: items.map((todo): ListItem => {
        const date = scheduledDate(todo);
        const accessories: ListAccessory[] = [];
        if (todo.subtasks.length) accessories.push({
          icon: "check-square", text: todo.subtasks.filter(s => s.completed).length + "/" + todo.subtasks.length,
          tooltip: "Subtasks", color: "muted",
        });
        if (!todo.completed && todo.repeat !== "never")
          accessories.push({ icon: "repeat", tooltip: "Repeats " + todo.repeat, color: "muted" });
        if (!todo.completed && todo.reminder)
          accessories.push({ icon: "bell", tooltip: todo.reminder.replace("T", " "), color: "muted" });
        if (todo.priority !== "none" && !todo.completed && !state.filter.startsWith("priority:")) {
          accessories.push({
            text: PRIORITY_LABEL[todo.priority],
            color: PRIORITY_COLOR[todo.priority],
          });
        }
        const name = names.get(todo.listId);
        if (!state.filter.startsWith("list:") && name) {
          accessories.push({
            text: name,
            color: listColor(name),
          });
        }

        const visibleTags = todo.tags.filter(tag => state.filter.toLowerCase() !== "tag:" + tag.toLowerCase());
        if (visibleTags.length) {
          const extra = visibleTags.length - 1;
          accessories.push({
            text: "#" + visibleTags[0] + (extra ? " +" + extra : ""),
            color: "muted",
            tooltip: todo.tags.map(tag => "#" + tag).join("  "),
          });
        }

        const { actions, openAction, primaryAction, toggle } = taskActions(todo, toggleFirst);
        return {
          id: todo.id,
          ...{ batchNote: [todo.repeat !== "never" && "Repeats " + todo.repeat,
            todo.subtasks.some(step => !step.completed) && "Unfinished subtasks"].filter(Boolean).join(" · ") || undefined,
            aiCurrent: { id: todo.id, title: todo.title } },
          title: todo.title,
          subtitle: todo.notes ? todo.notes.split("\n")[0] : undefined,
          meta: state.mode === "upcoming" ? undefined : date && bucket !== "today" && bucket !== "tomorrow" ? formatShortDate(date) : undefined,
          metaColor:
            !todo.completed && date && date < today
              ? "red"
              : date === today
                ? "blue"
                : "muted",
          completed: todo.completed,
          leading: {
            kind: "check",
            color: todo.completed ? "green" : PRIORITY_COLOR[todo.priority],
            checked: todo.completed,
            label: `Completion for ${todo.title}`,
            actionId: toggle.id,
            payload: toggle.payload,
          },
          accessories,
          openAction,
          primaryAction,
          actions,
        };
      }),
    });
  }

  const filterGroups: FilterGroup[] = [
    {
      options: [
        {
          value: "all",
          label: "All Tasks",
          icon: "inbox",
          count: openTodos.length,
          checked: state.filter === "all",
        },
        newListOption,
        manageListsOption,
      ],
    },
    {
      title: "Lists",
      options: state.lists.map(({ id, name }) => ({
        value: `list:${id}`,
        label: name,
        color: listColor(name),
        count: openTodos.filter((t) => t.listId === id).length,
        checked: state.filter === `list:${id}`,
      })),
    },
    ...(tags.length ? [{
      title: "Tags",
      options: tags.map(({ name: tag, count }) => ({
        value: "tag:" + tag,
        label: "#" + tag,
        icon: "tag",
        count,
        checked: state.filter.toLowerCase() === "tag:" + tag.toLowerCase(),
      })),
    }] : []),
    {
      title: "Priority",
      options: (["high", "medium", "low"] as const).map((p) => ({
        value: `priority:${p}`,
        label: `${PRIORITY_LABEL[p]} Priority`,
        color: PRIORITY_COLOR[p],
        count: openTodos.filter((t) => t.priority === p).length,
        checked: state.filter === `priority:${p}`,
      })),
    },
    {
      title: "View",
      options: [
        {
          value: "toggle:completed",
          label: "Show Completed",
          icon: "check-square",
          count: state.todos.filter((t) => t.completed).length,
          checked: showCompleted,
        },
      ],
    },
  ];

  const controls = [{ kind: "segmented" as const, id: "mode", label: "View", value: state.mode,
    options: [{ value: "today", label: "Today" }, { value: "upcoming", label: "Upcoming" }, { value: "all", label: "All Tasks" }] }];
  const selection = ctx.capabilities.includes("batchActions") ? { batchActions } : {};
  const list: ListView = {
    ...selection,
    kind: "list", controls,
    ...{ aiPlaceholder: "Ask about your tasks…" },
    title: "Todos",
    badge: { icon: "check-square", label: "Todos" },
    searchPlaceholder: "Search tasks, lists or #tags…",
    searchValue: state.search,
    header: state.mode !== "all" || !sections.length || state.search.trim()
      ? undefined
      : {
          title: greetingTitle(),
          subtitle,
          secondaryTitle: nextUp ? "Next up" : undefined,
          secondarySubtitle,
        },
    filter: {
      id: "todo-filter",
      label: activeFilterLabel(state),
      value: state.filter,
      icon: "list-todo",
      searchable: true,
      placeholder: "Find a list, tag or priority…",
      groups: filterGroups,
    },
    sections,
    emptyState: {
      title: state.mode === "today" && !state.search ? "Nothing due today" : state.todos.length ? "No matching tasks" : "No tasks yet",
      description: state.mode === "today" && !state.search ? "View upcoming tasks or add one for today." : state.todos.length
        ? "Try a different filter or create a new task."
        : "Add your first task, then set a priority or a due date.",
      action: addTaskAction,
    },
    primaryAction: addTaskAction,
    actions: [addTaskAction],
  };
  if (state.mode !== "upcoming") return list;
  const tasks = new Map(filtered.map(todo => [todo.id, todo]));
  const calendar = {
    ...selection,
    kind: "calendar" as const, title: "Upcoming", date: state.calendarDate, agenda: true, showCounts: true,
    controls, filter: list.filter, actions: list.actions, primaryAction: addTaskAction,
    events: sections.flatMap(section => section.items.map(row => {
      const task = tasks.get(row.id)!;
      const date = scheduledDate(task);
      return { ...row, date, time: task.reminder.startsWith(date) ? task.reminder.slice(11, 16) : undefined };
    })),
  };
  return calendar;
}
