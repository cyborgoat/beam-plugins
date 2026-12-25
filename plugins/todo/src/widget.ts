import { defineWidget, type WidgetDefinition } from "@x21labs/beam-plugin-sdk";
import { completionConfirmation } from "./actions.ts";
import { compareGroup, scheduledDate, todayIso, type TodoItem } from "./model.ts";
import { toggleTask } from "./schedule.ts";
import { decodeTodos, snapshot } from "./storage.ts";

function due(task: TodoItem, today: string) {
  const date = scheduledDate(task);
  return !task.completed && !!date && date <= today;
}

export const todayWidget: WidgetDefinition = {
  render({ record, size, preferences }) {
    const today = todayIso();
    const tasks = record === null ? [] : decodeTodos(record).todos.filter(t => due(t, today));
    tasks.sort((a, b) => {
      const group = Number(scheduledDate(a) === today) - Number(scheduledDate(b) === today);
      return group || compareGroup(a, b, preferences.sort_order);
    });
    return {
      summary: tasks.length ? tasks.length + " left" : undefined,
      text: tasks.length ? undefined : "All clear for today",
      refreshAt: new Date().setHours(24, 0, 0, 0),
      rows: tasks.slice(0, size === "small" ? 3 : 5).map(t => {
        const urgent = scheduledDate(t) < today;
        return {
          id: t.id, title: t.title, urgent,
          detail: urgent ? "Overdue" : t.reminder.startsWith(today) ? t.reminder.slice(11,16) : undefined,
          complete: { label: "Complete", confirm: completionConfirmation(t.title, t.subtasks)?.description },
          open: { label: "Edit", commandId: "list", argument: "beam:task:" + t.id },
        };
      }),
      primary: { label: "Add task", commandId: "add", argument: "beam:today" },
      secondary: { label: "View all", commandId: "list", argument: "beam:today" },
    };
  },
  complete({ record }, id) {
    if (!record) throw Error("Task unavailable");
    const data = decodeTodos(record);
    const index = data.todos.findIndex(t => t.id === id && due(t, todayIso()));
    if (index < 0) throw Error("Task changed");
    const { item, next } = toggleTask(data.todos[index], Date.now());
    data.todos[index] = item;
    if (next) data.todos.unshift(next);
    return JSON.stringify(snapshot(data));
  },
};

defineWidget("today", todayWidget);
