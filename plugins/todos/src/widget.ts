import { defineWidget, type WidgetContext, type WidgetDefinition } from "@x21labs/beam-plugin-sdk";
import { completionConfirmation } from "./actions.ts";
import { groupFilters, matchesSelection, sortOptions, sortOrder, compareGroup, formatShortDate, inToday, scheduledDate, todayIso, type TodoItem } from "./model.ts";
import { toggleTask } from "./schedule.ts";
import { decodeTodos, snapshot } from "./storage.ts";

// Older hosts render the same tasks as a flat list.
type TaskWidgetContext = WidgetContext & { trailingSection?: boolean };

// Keep legacy names within the host menu limit without changing saved data.
function menuLabel(name: string) {
  return name.length <= 256 ? name : name.slice(0, 255).replace(/[\uD800-\uDBFF]$/, "") + "…";
}

function taskWidget(mode: "today" | "upcoming"): WidgetDefinition {
  const upcoming = mode === "upcoming";
  const argument = "beam:" + mode;

  function visible(task: TodoItem, today: string) {
    const date = scheduledDate(task);
    return !task.completed && (!date || (upcoming ? date >= today : inToday(task, today)));
  }

  return {
    render({ record, size, preferences, page, selections, trailingSection }: TaskWidgetContext) {
      const today = todayIso();
      const { lists, todos } = record === null ? { lists: [], todos: [] } : decodeTodos(record);
      const filters = groupFilters(selections?.groups, lists);
      const order = sortOrder(selections?.sort?.[0], preferences.sort_order);
      const dated: TodoItem[] = [];
      const undated: TodoItem[] = [];
      for (const task of todos) {
        if (!visible(task, today) || !matchesSelection(task, filters)) continue;
        (scheduledDate(task) ? dated : undated).push(task);
      }
      dated.sort((a, b) => {
        const byDate = upcoming ? scheduledDate(a).localeCompare(scheduledDate(b)) : 0;
        return byDate || compareGroup(a, b, order);
      });
      undated.sort((a, b) => compareGroup(a, b, order));
      const tasks = dated.concat(undated);
      const { offset, limit } = page ?? { offset: 0, limit: size === "small" ? 3 : 5 };
      return {
        ...(selections && { controls: [
          { id: "groups", kind: "filter" as const, label: "Groups", allLabel: "All Groups",
            options: lists.map(l => ({ value: l.id, label: menuLabel(l.name) })), selected: filters.map(v => v.slice(5)) },
          { id: "sort", kind: "sort" as const, label: "Sort by", options: sortOptions, selected: [order] },
        ] }),
        ...(trailingSection && undated.length > 0 && {
          trailingSection: { label: "Undated (" + undated.length + ")", start: dated.length },
        }),
        ...(page && { hasMore: tasks.length > offset + limit }),
        summary: tasks.length ? tasks.length + " left" : undefined,
        text: tasks.length ? undefined : filters.length ? "No matching tasks" : upcoming ? "Nothing scheduled" : "All clear for today",
        refreshAt: new Date().setHours(24, 0, 0, 0),
        rows: tasks.slice(offset, offset + limit).map(t => {
          const date = scheduledDate(t);
          const urgent = !!date && date < today;
          const time = date && t.reminder.startsWith(date) ? t.reminder.slice(11, 16) : undefined;
          const detail = !date ? undefined : upcoming ? [formatShortDate(date), time].filter(Boolean).join(" · ")
            : urgent ? "Overdue" : time;
          return {
            id: t.id, title: t.title, urgent, detail,
            complete: { label: "Complete", confirm: completionConfirmation(t.title, t.subtasks)?.description },
            open: { label: "Edit", commandId: "list", argument: "beam:task:" + t.id },
          };
        }),
        primary: { label: "Add task", commandId: "add", argument },
        secondary: { label: "View all", commandId: "list", argument },
      };
    },
    complete({ record, selections }: TaskWidgetContext, id) {
      if (!record) throw Error("Task unavailable");
      const data = decodeTodos(record);
      const filters = groupFilters(selections?.groups, data.lists);
      const index = data.todos.findIndex(t => t.id === id && visible(t, todayIso()) && matchesSelection(t, filters));
      if (index < 0) throw Error("Task changed");
      const { item, next } = toggleTask(data.todos[index], Date.now());
      data.todos[index] = item;
      if (next) data.todos.unshift(next);
      return JSON.stringify(snapshot(data));
    },
  };
}

export const todayWidget = taskWidget("today");
export const upcomingWidget = taskWidget("upcoming");

defineWidget("today", todayWidget);
defineWidget("upcoming", upcomingWidget);
