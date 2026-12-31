import { parseTags, type ChecklistItem, type RenderContext, type SemanticColor } from "@x21labs/beam-plugin-sdk";

export type Priority = "none" | "low" | "medium" | "high";

export const repeats = ["never", "daily", "weekdays", "weekly", "monthly", "yearly"] as const;
export type Repeat = typeof repeats[number];

interface TaskDetails {
  repeat: Repeat;
  reminder: string;
  subtasks: ChecklistItem[];
}

export interface TodoItem extends TaskDetails {
  completed: boolean;
  // Keep the original day across short months and non-leap years.
  anchorDate?: string;
  id: string;
  title: string;
  notes: string;
  tags: string[];
  priority: Priority;
  dueDate: string; // YYYY-MM-DD or ""
  listId: string;
  completedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface TodoDraft extends TaskDetails {
  editingId: string | null;
  conflict?: boolean;
  tags: string;
  title: string;
  notes: string;
  priority: Priority;
  dueDate: string;
  listId: string;
  errors: Record<string, string>;
}

const draftFields = ["title", "notes", "priority", "dueDate", "listId", "repeat", "reminder", "tags", "subtasks"] as const;
type DraftField = typeof draftFields[number];

function sameField(field: DraftField, a: TodoDraft, b: TodoDraft) {
  if (field === "tags") return parseTags(a.tags).join(",") === parseTags(b.tags).join(",");
  if (field === "subtasks") return a.subtasks.length === b.subtasks.length && a.subtasks.every((step, i) =>
    step.title === b.subtasks[i].title && step.completed === b.subtasks[i].completed);
  return a[field] === b[field];
}

export function isDraftDirty(state: TodoState, draft: TodoDraft) {
  const initial = state.initialDraft;
  return !!draft.conflict || (!!initial && draftFields.some(key => !sameField(key, initial, draft)));
}

// Rebase only actual local edits onto the most recent committed task.
// Timestamps, regenerated checklist IDs and formatting aren't user edits.
export function mergeTaskDraft(original: TodoDraft, local: TodoDraft, task: TodoItem) {
  const saved = editDraft(task);
  const draft = { ...saved };
  let conflict = false;
  for (const key of draftFields) {
    if (sameField(key, local, original) || sameField(key, local, saved)) continue;
    if (!sameField(key, saved, original) || (task.completed && (key === "reminder" || key === "repeat"))) {
      conflict = true;
    }
    Object.assign(draft, { [key]: local[key] });
    if (local.errors[key]) draft.errors[key] = local.errors[key];
  }
  return {
    draft: conflict ? { ...draft, editingId: null, conflict: true } : draft,
    initialDraft: saved,
  };
}

export interface TodoList {
  id: string;
  name: string;
}

export interface TodoData {
  todos: TodoItem[];
  lists: TodoList[];
  defaultListId: string;
}

export interface ListManager {
  search: string;
  draft?: { id?: string; name: string; error?: string; returnTo?: "tasks" | "editor" };
}

export type BatchField = "list" | "date" | "priority" | "addTags" | "removeTags" | "reminder";
export interface BatchDraft {
  field: BatchField;
  conflict?: boolean;
  ids: string[];
  value?: string;
  error?: string;
}

export interface TodoState extends TodoData {
  batch?: BatchDraft;
  mode: "today" | "upcoming" | "all";
  calendarDate: string;
  manager?: ListManager;
  startedInForm: boolean;
  search: string;
  filters: string[];
  sort?: string;
  fromWidget: boolean;
  showCompleted: boolean | null;
  completedExpanded?: boolean;
  draft: TodoDraft | null;
  initialDraft?: TodoDraft | null;
}

export function taskTags(todos: TodoItem[]) {
  const tags = new Map<string, { name: string; count: number }>();
  for (const todo of todos) {
    for (const name of todo.tags) {
      const key = name.toLowerCase();
      const tag = tags.get(key) ?? { name, count: 0 };
      if (!todo.completed) tag.count++;
      tags.set(key, tag);
    }
  }
  return [...tags.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function hasTag(todo: TodoItem, name: string): boolean {
  return todo.tags.some(tag => tag.toLowerCase() === name.toLowerCase());
}

export function showsCompleted(state: TodoState, ctx: RenderContext): boolean {
  return state.showCompleted ?? ctx.preferences.show_completed !== "false";
}

export const DEFAULT_LISTS = ["Inbox", "Work", "Personal"] as const;

export const PRIORITY_ORDER: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
  none: 3,
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  none: "None",
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const PRIORITY_COLOR: Record<Priority, SemanticColor> = {
  high: "red",
  medium: "amber",
  low: "blue",
  none: "muted",
};

const LIST_COLORS: SemanticColor[] = ["blue", "purple", "green", "amber"];

export function listColor(name: string): SemanticColor {
  if (name === "Inbox") return "blue";
  if (name === "Work") return "purple";
  if (name === "Personal") return "green";
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return LIST_COLORS[Math.abs(hash) % LIST_COLORS.length];
}

export function normalizePriority(raw?: string): Priority {
  const lower = (raw ?? "").trim().toLowerCase();
  if (lower === "high" || lower === "medium" || lower === "low") return lower;
  return "none";
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayIso(): string {
  return toIsoDate(new Date());
}

export function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function parseIsoDate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function formatShortDate(iso: string): string {
  if (!iso) return "";
  const today = todayIso();
  if (iso === today) return "Today";
  if (iso === addDaysIso(1)) return "Tomorrow";
  if (iso === addDaysIso(-1)) return "Yesterday";
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso;
  const now = new Date();
  const dayDiff = Math.round(
    (parsed.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) /
      86_400_000,
  );
  if (dayDiff > 1 && dayDiff < 7) {
    return `${WEEKDAYS[parsed.getDay()]} ${parsed.getDate()}`;
  }
  if (parsed.getFullYear() === now.getFullYear()) {
    return `${parsed.getDate()} ${MONTHS[parsed.getMonth()]}`;
  }
  return `${parsed.getDate()} ${MONTHS[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

export function formatTodayLabel(): string {
  const now = new Date();
  return `${now.getDate()} ${MONTHS[now.getMonth()]}`;
}

export type DateBucket =
  | "overdue"
  | "today"
  | "tomorrow"
  | "this_week"
  | "next_week"
  | "upcoming"
  | "no_date"
  | "completed";

// Use local calendar days, including when a week crosses a DST or year boundary.
export function dateBoundaries(now = new Date()) {
  const date = (offset: number) => toIsoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
  const sunday = (7 - now.getDay()) % 7;
  return { today: date(0), tomorrow: date(1), thisSunday: date(sunday), nextSunday: date(sunday + 7) };
}

export function scheduledDate(todo: TodoItem) {
  return todo.dueDate || todo.reminder.slice(0, 10);
}

export function inToday(todo: TodoItem, today: string) {
  const date = scheduledDate(todo);
  return todo.completed ? date === today : !date || date <= today;
}

export function bucketForTodo(todo: TodoItem, dates: ReturnType<typeof dateBoundaries>): DateBucket {
  const date = scheduledDate(todo);
  if (todo.completed) return "completed";
  if (!date) return "no_date";
  if (date < dates.today) return "overdue";
  if (date === dates.today) return "today";
  if (date === dates.tomorrow) return "tomorrow";
  if (date <= dates.thisSunday) return "this_week";
  if (date <= dates.nextSunday) return "next_week";
  return "upcoming";
}

export const sortOptions = ["Due date", "Priority", "Title A–Z", "Newest first", "Oldest first"]
  .map(label => ({ label, value: label }));

export function sortOrder(order?: string, fallback?: string) {
  for (const value of [order, fallback]) {
    if (value === "Title") return "Title A–Z";
    if (value && sortOptions.some(o => o.value === value)) return value;
  }
  return "Due date";
}

export function compareGroup(a: TodoItem, b: TodoItem, order: string) {
  const priority = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
  const newest = b.createdAt - a.createdAt;
  const primary = order === "Title A–Z" ? a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
    : order === "Priority" ? priority : order === "Newest first" ? newest : order === "Oldest first" ? -newest : 0;
  if (primary) return primary;
  const left = scheduledDate(a), right = scheduledDate(b);
  if (left !== right) return !left ? 1 : !right ? -1 : left.localeCompare(right);
  return priority || newest || a.id.localeCompare(b.id);
}

// A filter is a union of values from one category. Empty means unrestricted.
export function validFilters(values: unknown, data: TodoData): string[] {
  if (!Array.isArray(values) || !values.length) return [];
  const selected = new Set(values);
  const first = values[0];
  if (typeof first !== "string") return [];
  if (first.startsWith("list:")) return data.lists.map(l => "list:" + l.id).filter(v => selected.has(v));
  if (first.startsWith("priority:")) return ["priority:high", "priority:medium", "priority:low"].filter(v => selected.has(v));
  if (!first.startsWith("tag:")) return [];
  const tags = new Set(values.map(v => typeof v === "string" ? v.toLowerCase() : ""));
  return taskTags(data.todos).map(tag => "tag:" + tag.name).filter(v => tags.has(v.toLowerCase()));
}

export function toggleFilter(filters: string[], value: string) {
  if (value === "all") return [];
  if (filters.includes(value)) return filters.filter(v => v !== value);
  return filters[0]?.split(":")[0] === value.split(":")[0] ? [...filters, value] : [value];
}

export function matchesSelection(todo: TodoItem, filters: string[]) {
  return !filters.length || filters.some(v => v === "list:" + todo.listId || v === "priority:" + todo.priority ||
    (v.startsWith("tag:") && hasTag(todo, v.slice(4))));
}

export function groupFilters(ids: string[] | undefined, lists: TodoList[]) {
  const selected = new Set(ids);
  return lists.filter(l => selected.has(l.id)).map(l => "list:" + l.id);
}

export function draftGroup(filters: string[], defaultId: string) {
  return filters.length === 1 && filters[0].startsWith("list:") ? filters[0].slice(5) : defaultId;
}

export function createDraft(
  preferences: Record<string, string>,
  listId: string,
  initialTitle = "",
  tag = "",
): TodoDraft {
  return {
    editingId: null,
    repeat: "never", reminder: "", subtasks: [],
    title: initialTitle,
    tags: tag ? tag + "," : "",
    notes: "",
    priority: normalizePriority(preferences.default_priority),
    dueDate: preferences.default_due === "Today" ? todayIso()
      : preferences.default_due === "Tomorrow" ? addDaysIso(1)
      : preferences.default_due === "In a week" ? addDaysIso(7) : "",
    listId,
    errors: {},
  };
}

export function editDraft({ id, title, notes, tags, priority, dueDate, listId, repeat, reminder, subtasks }: TodoItem): TodoDraft {
  return { editingId: id, title, notes, tags: tags.length ? tags.join(",") + "," : "", priority, dueDate, listId, repeat, reminder, subtasks, errors: {} };
}
