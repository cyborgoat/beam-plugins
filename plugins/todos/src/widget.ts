import { defineWidget, type WidgetDefinition } from "@x21labs/beam-plugin-sdk";
import { completionConfirmation } from "./actions.ts";
import { compareGroup, formatShortDate, inToday, scheduledDate, todayIso, type TodoItem } from "./model.ts";
import { toggleTask } from "./schedule.ts";
import { decodeTodos, snapshot } from "./storage.ts";

function todayGroup(task: TodoItem, today: string) {
  const date = scheduledDate(task);
  return !date ? 2 : date === today ? 1 : 0;
}

function taskWidget(mode: "today" | "upcoming"): WidgetDefinition {
  const upcoming = mode === "upcoming";
  const argument = "beam:" + mode;

  function visible(task: TodoItem, today: string) {
    return !task.completed && (upcoming ? scheduledDate(task) >= today : inToday(task, today));
  }

  return {
    render({ record, size, preferences, page }) {
      const today = todayIso();
      const tasks = record === null ? [] : decodeTodos(record).todos.filter(t => visible(t, today));
      tasks.sort((a, b) => {
        const group = upcoming
          ? scheduledDate(a).localeCompare(scheduledDate(b))
          : todayGroup(a, today) - todayGroup(b, today);
        return group || compareGroup(a, b, preferences.sort_order);
      });
      const { offset, limit } = page ?? { offset: 0, limit: size === "small" ? 3 : 5 };
      return {
        ...(page && { hasMore: tasks.length > offset + limit }),
        summary: tasks.length ? tasks.length + " left" : undefined,
        text: tasks.length ? undefined : upcoming ? "Nothing scheduled" : "All clear for today",
        refreshAt: new Date().setHours(24, 0, 0, 0),
        rows: tasks.slice(offset, offset + limit).map(t => {
          const date = scheduledDate(t);
          const urgent = !!date && date < today;
          const time = date && t.reminder.startsWith(date) ? t.reminder.slice(11, 16) : undefined;
          const detail = upcoming ? [formatShortDate(date), time].filter(Boolean).join(" · ")
            : !date ? "No date" : urgent ? "Overdue" : time;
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
    complete({ record }, id) {
      if (!record) throw Error("Task unavailable");
      const data = decodeTodos(record);
      const index = data.todos.findIndex(t => t.id === id && visible(t, todayIso()));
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
