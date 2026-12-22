import { newId, repeats, toIsoDate, type Repeat, type TodoItem } from "./model.ts";

// Use UTC day numbers for calendar arithmetic only. A reminder is a local wall time.
const day = 86_400_000;
function dateOf(ms: number) {
  const iso = new Date(ms).toISOString();
  if (iso[10] !== "T") throw Error("The next occurrence falls outside the supported calendar.");
  return iso.slice(0, 10);
}
const midnight = (date: string) => Date.parse(date + "T00:00:00Z");

export function validDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= "0100-01-01" &&
    Number.isFinite(midnight(date)) && dateOf(midnight(date)) === date;
}

export function scheduleErrors({ dueDate, repeat, reminder }: Pick<TodoItem, "dueDate" | "repeat" | "reminder">) {
  const errors: Record<string, string> = {};
  if (dueDate && !validDate(dueDate)) errors.dueDate = "Choose a valid date.";
  if (!repeats.includes(repeat)) errors.repeat = "Choose a repeat schedule.";
  if (!dueDate && repeat !== "never") errors.dueDate = "Choose a due date for a repeating task.";
  if (reminder && (!validDate(reminder.slice(0, 10)) || !/^T([01]\d|2[0-3]):[0-5]\d$/.test(reminder.slice(10))))
    errors.reminder = "Choose a valid local date and time.";
  return errors;
}

export function anchor(previous: TodoItem | undefined, dueDate: string, repeat: Repeat) {
  if (repeat === "never") return undefined;
  return previous?.repeat === repeat && previous.dueDate === dueDate ? previous.anchorDate ?? dueDate : dueDate;
}

export function nextDate(task: Pick<TodoItem, "repeat" | "dueDate" | "anchorDate">, today: string) {
  const { dueDate, repeat } = task;
  if (repeat === "never" || !validDate(dueDate) || !validDate(today)) throw Error("Invalid repeat schedule.");
  const due = midnight(dueDate);
  const after = Math.max(due, midnight(today));
  if (repeat === "weekly") {
    const week = 7 * day;
    return dateOf(due + (Math.floor((after - due) / week) + 1) * week);
  }
  if (repeat === "daily" || repeat === "weekdays") {
    let next = after + day;
    while (repeat === "weekdays" && [0, 6].includes(new Date(next).getUTCDay())) next += day;
    return dateOf(next);
  }
  const start = new Date(midnight(task.anchorDate ?? dueDate));
  const current = new Date(after);
  const yearly = repeat === "yearly";
  const year = current.getUTCFullYear();
  const month = yearly ? start.getUTCMonth() : current.getUTCMonth();
  function inMonth(index: number) {
    const last = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
    return Date.UTC(year, index, Math.min(start.getUTCDate(), last));
  }
  const candidate = inMonth(month);
  return dateOf(candidate > after ? candidate : inMonth(month + (yearly ? 12 : 1)));
}

export function toggleTask(task: TodoItem, now: number): { item: TodoItem; next?: TodoItem } {
  const item: TodoItem = {
    ...task, updatedAt: now, completed: !task.completed, completedAt: task.completed ? null : now,
    repeat: "never", reminder: "", anchorDate: undefined,
    subtasks: task.completed ? task.subtasks : task.subtasks.map(step => ({ ...step, completed: true })),
  };
  if (task.completed || task.repeat === "never") return { item };
  const dueDate = nextDate(task, toIsoDate(new Date(now)));
  const reminder = task.reminder && dateOf(midnight(task.reminder.slice(0, 10)) +
    midnight(dueDate) - midnight(task.dueDate)) + task.reminder.slice(10);
  const next: TodoItem = {
    ...task, id: newId(), createdAt: now, updatedAt: now, dueDate, reminder,
    anchorDate: task.anchorDate ?? task.dueDate,
    subtasks: task.subtasks.map(step => ({ ...step, id: newId(), completed: false })),
  };
  return { item, next };
}
