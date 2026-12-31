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
  compareGroup,
  sortOptions, sortOrder, matchesSelection,
  formatShortDate,
  formatTodayLabel,
  hasTag,
  inToday,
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
import { addTaskAction, deleteCompletedAction, manageListsOption, newListOption, taskActions } from "../actions.ts";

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
  const [filter = ""] = state.filters;
  if (state.filters.length > 1) {
    const category = filter.startsWith("list:") ? "Groups" : filter.startsWith("tag:") ? "Tags" : "Priorities";
    return state.filters.length + " " + category;
  }
  if (filter.startsWith("tag:")) return "#" + filter.slice(4);
  if (filter.startsWith("list:")) return state.lists.find(list => list.id === filter.slice(5))?.name ?? "All Tasks";
  if (filter.startsWith("priority:")) {
    const p = filter.slice(9) as Priority;
    return `${PRIORITY_LABEL[p] ?? "Priority"} Priority`;
  }
  return "All Groups";
}

function matchesFilter(todo: TodoItem, state: TodoState, showCompleted: boolean, names: Map<string, string>): boolean {
  if (!showCompleted && todo.completed) return false;
  if (!matchesSelection(todo, state.filters)) return false;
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
  const completedIds = state.todos.filter(t => t.completed).map(t => t.id);
  const filter = state.filters.length === 1 ? state.filters[0] : "all";
  const order = sortOrder(state.sort, ctx.preferences.sort_order);
  const filtered = state.todos.filter((t) => matchesFilter(t, state, showCompleted, names));
  const grouped = new Map<DateBucket, TodoItem[]>();
  for (const todo of filtered) {
    if (state.mode === "today" && !inToday(todo, today)) continue;
    if (state.mode === "upcoming" && !scheduledDate(todo)) continue;
    const bucket = bucketForTodo(todo, dates);
    const list = grouped.get(bucket) ?? [];
    list.push(todo);
    grouped.set(bucket, list);
  }

  const disclosure = ctx.capabilities.includes("sectionDisclosure") && grouped.has("completed") ? {
    expanded: !!state.completedExpanded,
    toggleActionId: "todo.toggleCompletedSection",
    action: state.completedExpanded ? deleteCompletedAction(completedIds) : undefined,
  } : undefined;
  const sections: ListSection[] = [];
  for (const bucket of BUCKET_ORDER) {
    const items = grouped.get(bucket);
    if (!items || items.length === 0) continue;
    items.sort((a, b) => compareGroup(a, b, order));
    const heading = bucketHeading(bucket);
    sections.push({
      id: bucket,
      title: heading.title,
      subtitle: heading.subtitle,
      ...(bucket === "completed" && disclosure && { disclosure }),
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
        if (todo.priority !== "none" && !todo.completed && !filter.startsWith("priority:")) {
          accessories.push({
            text: PRIORITY_LABEL[todo.priority],
            color: PRIORITY_COLOR[todo.priority],
          });
        }
        const name = names.get(todo.listId);
        if (!filter.startsWith("list:") && name) {
          accessories.push({
            text: name,
            color: listColor(name),
          });
        }

        const visibleTags = todo.tags.filter(tag => filter.toLowerCase() !== "tag:" + tag.toLowerCase());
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
            todo.subtasks.some(step => !step.completed) && "Unfinished subtasks"].filter(Boolean).join(" · ") || undefined },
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
      options: [state.filters.length
        ? { value: "all", label: "Clear Filter", icon: "undo" }
        : { value: "all", label: "All Groups", count: openTodos.length, checked: true }],
    },
    {
      title: "Groups",
      options: state.lists.map(({ id, name }) => ({
        value: `toggle:list:${id}`,
        label: name,
        color: listColor(name),
        count: openTodos.filter((t) => t.listId === id).length,
        checked: state.filters.includes(`list:${id}`),
      })),
    },
    ...(tags.length ? [{
      title: "Tags",
      options: tags.map(({ name: tag, count }) => ({
        value: "toggle:tag:" + tag,
        label: "#" + tag,
        icon: "tag",
        count,
        checked: state.filters.includes("tag:" + tag),
      })),
    }] : []),
    {
      title: "Priority",
      options: (["high", "medium", "low"] as const).map((p) => ({
        value: `toggle:priority:${p}`,
        label: `${PRIORITY_LABEL[p]} Priority`,
        color: PRIORITY_COLOR[p],
        count: openTodos.filter((t) => t.priority === p).length,
        checked: state.filters.includes(`priority:${p}`),
      })),
    },
    {
      options: [
        {
          value: "toggle:completed",
          label: "Show Completed",
          count: completedIds.length,
          checked: showCompleted,
        },
      ],
    },
    { options: [newListOption, manageListsOption] },
  ];

  const controls = [{ kind: "segmented" as const, id: "mode", label: "View", value: state.mode,
    options: [{ value: "today", label: "Today" }, { value: "upcoming", label: "Upcoming" }, { value: "all", label: "All Tasks" }] },
    ...(ctx.capabilities.includes("sortControl") ? [{
      kind: "combobox" as const, style: "sort" as const, id: "sort", label: "Sort by", value: order, options: sortOptions,
    }] : [])];
  const emptyToday = state.mode === "today" && !state.search && !state.filters.length;
  const list: ListView = {
    batchActions,
    kind: "list", controls,
    ...{ aiPlaceholder: "Ask about your tasks…" },
    title: "Todos",
    badge: { icon: "check-square", label: "Todos" },
    searchPlaceholder: "Search tasks, groups or #tags…",
    searchValue: state.search,
    filter: {
      id: "todo-filter",
      label: activeFilterLabel(state),
      value: state.filters.length ? "toggle:" + state.filters[0] : "all",
      icon: "list-todo",
      searchable: true,
      placeholder: "Find a group, tag or priority…",
      groups: filterGroups,
    },
    sections,
    emptyState: {
      title: emptyToday ? "Nothing due today" : state.todos.length ? "No matching tasks" : "No tasks yet",
      description: emptyToday ? "View upcoming tasks or add one for today." : state.todos.length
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
    batchActions,
    kind: "calendar" as const, title: "Upcoming", date: state.calendarDate, agenda: true, showCounts: true,
    controls, filter: list.filter, actions: list.actions, primaryAction: addTaskAction,
    completedSection: disclosure && { title: bucketHeading("completed").title, disclosure },
    events: sections.flatMap(section => section.items.map(row => {
      const task = tasks.get(row.id)!;
      const date = scheduledDate(task);
      return { ...row, date, time: task.reminder.startsWith(date) ? task.reminder.slice(11, 16) : undefined };
    })),
  };
  return calendar;
}
