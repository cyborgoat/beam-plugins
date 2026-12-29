import { reviewField, type ReviewSection, type ToolReview } from "@x21labs/beam-plugin-sdk";
import { PRIORITY_COLOR, PRIORITY_LABEL, type TodoItem, type TodoList } from "./model.ts";

// Treat dates and reminder wall times as civil values even during a daylight-saving transition.
const day = new Intl.DateTimeFormat(undefined, {
  weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});
const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
const date = (value: string) => value ? day.format(new Date(value + "T12:00Z")) : "No date";
const time = (value: string) => value ? date(value.slice(0, 10)) + " · " + clock.format(new Date(value + "Z")) : "";
const repeat = (value: string) => value[0].toUpperCase() + value.slice(1);
const status = (item: TodoItem) => item.completed ? "Completed" : "Open";

export function taskReview(
  lists: TodoList[], item: TodoItem, previous?: TodoItem, next?: TodoItem, remaining = 0,
): ToolReview {
  const list = (task: TodoItem) => lists.find(l => l.id === task.listId)!.name;
  const summary = [list(item), date(item.dueDate)];
  if (item.priority !== "none") summary.push(PRIORITY_LABEL[item.priority] + " priority");
  const fields = [
    ...(previous ? [reviewField("Title", item.title, previous.title)] : []),
    reviewField("Group", list(item), previous && list(previous)),
    reviewField("Due date", previous && !item.dueDate ? "" : date(item.dueDate),
      previous && previous.dueDate && date(previous.dueDate)),
  ];
  if (item.reminder || previous?.reminder)
    fields.push(reviewField("Reminder", time(item.reminder), previous && time(previous.reminder)));
  if (item.repeat !== "never" || previous && previous.repeat !== "never")
    fields.push(reviewField("Repeat", repeat(item.repeat), previous && repeat(previous.repeat)));
  if (item.priority !== "none" || previous && previous.priority !== "none")
    fields.push(reviewField("Priority", PRIORITY_LABEL[item.priority], previous && PRIORITY_LABEL[previous.priority], PRIORITY_COLOR[item.priority]));
  if (item.completed || previous?.completed) fields.push(reviewField("Status", status(item), previous && status(previous)));

  const sections: ReviewSection[] = [{ kind: "fields", fields }];
  if (item.tags.length || previous?.tags.length)
    sections.push({ kind: "tags", title: "Tags", values: item.tags, previous: previous?.tags });
  if (item.notes || previous?.notes)
    sections.push({ kind: "text", title: "Notes", value: item.notes, previous: previous?.notes });

  const before = previous?.subtasks ?? [];
  const changed = before.length !== item.subtasks.length || before.some((step, i) =>
    step.title !== item.subtasks[i].title || step.completed !== item.subtasks[i].completed);
  if (changed && previous) {
    const checklist = (steps: TodoItem["subtasks"]) =>
      steps.map(step => (step.completed ? "☑ " : "☐ ") + step.title).join("\n");
    sections.push({ kind: "text", title: "Subtasks", previous: checklist(before), value: checklist(item.subtasks) });
  } else if (item.subtasks.length && !previous) {
    sections.push({ kind: "list", title: "Subtasks",
      items: item.subtasks.map(step => ({ label: step.title, checked: step.completed })) });
  }
  const warnings: string[] = [];
  if (remaining) warnings.push("Also completes " + remaining + " unfinished subtask" + (remaining === 1 ? "." : "s."));
  if (next) {
    warnings.push("Creates the next occurrence on " + date(next.dueDate) + ".");
    const upcoming = [reviewField("Due date", date(next.dueDate)), reviewField("Repeat", repeat(next.repeat))];
    if (next.reminder) upcoming.push(reviewField("Reminder", time(next.reminder)));
    if (next.subtasks.length) upcoming.push(reviewField("Subtasks", "All reset to open"));
    sections.push({ kind: "fields", title: "Next occurrence", fields: upcoming });
  } else if (previous && previous.repeat !== "never" && item.repeat === "never") {
    warnings.push("Stops future occurrences.");
  }
  return { title: item.title, action: previous ? "Update task" : "Create task", summary, sections, warnings };
}

export function deletionReview(item: TodoItem, list: string): ToolReview {
  const warnings = ["Permanently deletes this task" + (item.subtasks.length ? " and its subtasks." : ".")];
  if (item.repeat !== "never") warnings.push("Stops the " + item.repeat + " repeat.");
  if (item.reminder) warnings.push("Cancels the reminder for " + time(item.reminder) + ".");
  return {
    action: "Delete task", title: item.title, summary: [list, date(item.dueDate), status(item)], warnings,
    sections: [{ kind: "list", title: "Subtasks", items: item.subtasks.map(step => ({ label: step.title, checked: step.completed })) }],
  };
}
