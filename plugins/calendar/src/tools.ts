import { reviewField, toolReview, type ToolDefinition, type MentionItems, mentionPage, type MentionBrowser, type ToolContext } from "@x21labs/beam-plugin-sdk";
import {
  blank,
  date,
  days,
  encode,
  key,
  load,
  local,
  range,
  resolve,
  validDate,
  validTime,
  when,
  write,
  frequencies,
} from "./model.ts";

const str = { type: "string" } as const;
const time = { ...str, description: "Local YYYY-MM-DDTHH:mm. End is exclusive." };
const change = {
  title: str,
  calendar: { ...str, description: "Exact calendar name" },
  start: time,
  end: time,
  allDay: { type: "boolean" } as const,
  notes: str,
  location: str,
  repeat: { ...str, enum: [...frequencies] },
  until: { ...str, description: "Inclusive YYYY-MM-DD" },
  reminder: {
    ...str,
    description: "Minutes before start, empty for none",
    enum: ["", "0", "5", "10", "15", "30", "60", "1440"],
  },
};
const id = { ...str, description: "Use the occurrence id for one event or series id for all dates." };
function mutation(op: "create" | "edit" | "delete"): ToolDefinition {
  return {
    description:
      op + " a calendar event after review. Use local time. For all-day events use midnight boundaries.",
    properties: op === "delete" ? { id } : op === "edit" ? { id, ...change } : change,
    required: op === "create" ? ["title", "start", "end"] : ["id"],
    access: op === "delete" ? "destructive" : "write",
    async execute(args, ctx) {
      const before = await ctx.get(key),
        data = load(before);
      const { id, calendar, ...patch } = args as Record<string, string>;
      const old = id ? resolve(data, id) : undefined;
      if (id && !old) throw Error("Event unavailable.");
      const group = data.calendars.find((c) =>
        calendar ? c.name === calendar : c.id === (old?.calendar ?? data.primary),
      );
      if (!group) throw Error("Choose an existing calendar.");
      const draft = { ...(old ?? blank(group.id)), ...patch, calendar: group.id };
      if (draft.allDay && (draft.start.slice(11) !== "00:00" || draft.end.slice(11) !== "00:00"))
        throw Error("Use midnight boundaries.");
      if (draft.repeat === "never") draft.until = "";
      const next = write(data, id, op === "delete" ? undefined : draft);
      const e = next ?? old!;
      const occurrence = id?.includes("@");
      const scope = occurrence
        ? "This occurrence"
        : old?.repeat && old.repeat !== "never"
          ? "Entire series"
          : "Event";
      const overlaps = next
        ? range(data, next.start.slice(0, 10), next.end.slice(0, 10)).filter(
            (o) => o.id.split("@")[0] !== e.id && o.end > e.start && o.start < e.end,
          )
        : [];
      const action = op[0].toUpperCase() + op.slice(1) + " · " + scope;
      const review = toolReview({
        action,
        title: e.title,
        summary: [when(e), group.name],
        warnings: overlaps.length
          ? [
              "Overlaps " +
                overlaps
                  .map((o) => o.title)
                  .slice(0, 3)
                  .join(", "),
            ]
          : undefined,
        sections: [
          {
            kind: "fields",
            fields: [
              reviewField("Title", e.title, old?.title),
              reviewField("When", when(e), old && when(old)),
              reviewField("Calendar", group.name, data.calendars.find((c) => c.id === old?.calendar)?.name),
              ...(["location", "notes", "repeat", "until", "reminder"] as const).map((k) =>
                reviewField(k, e[k], old?.[k]),
              ),
            ],
          },
        ],
      });
      return {
        data: { id: e.id, title: e.title },
        change: {
          label: action + " · " + e.title,
          ...review,
          effect: {
            kind: "storage",
            key,
            before,
            after: encode(data),
            undoable: true,
            changeType: op === "edit" ? "update" : op,
            affectedIds: [e.id],
          },
        },
      };
    },
  };
}
export const tools: Record<string, ToolDefinition> = {
  search: {
    access: "search",
    description:
      "Find events and calendars, including occurrences in a local date range up to a year. Without dates, searches titles across all series or shows today if no query.",
    properties: { cursor: str, query: str, from: str, to: str },
    async execute({ query = "", from, to, cursor }, ctx) {
      const offset = Number(cursor ?? 0);
      if (!Number.isSafeInteger(offset) || offset < 0) throw Error("Invalid cursor");
      const a = String(from ?? date()),
        b = String(to ?? a);
      if (!validDate(a) || !validDate(b) || b < a || days(a, b) > 366)
        throw Error("Use YYYY-MM-DD dates up to a year apart.");
      const data = load(await ctx.get(key));
      const list = (query && !from && !to ? data.events : range(data, a, b)).filter((e) =>
        e.title.toLowerCase().includes(String(query).toLowerCase()),
      );
      return {
        data: {
          calendars: data.calendars.map((c) => c.name),
          total: list.length,
          nextCursor: offset + 80 < list.length ? String(offset + 80) : undefined,
          events: list.slice(offset, offset + 80).map((e) => ({
            id: e.id,
            series: e.id.split("@")[0],
            title: e.title,
            start: e.start,
            end: e.end,
            allDay: e.allDay,
            repeat: e.repeat,
            calendar: data.calendars.find((c) => c.id === e.calendar)?.name,
          })),
        },
      };
    },
  },
  read: {
    access: "private",
    description: "Read event details including location and notes.",
    properties: { id },
    required: ["id"],
    async execute(args, ctx) {
      const e = resolve(load(await ctx.get(key)), String(args.id));
      if (!e) throw Error("Event unavailable.");
      return { data: e };
    },
  },
  availability: {
    access: "search",
    description: "Find free time between local times over up to 31 days. Defaults to all calendars.",
    properties: { start: time, end: time, calendars: { type: "array", items: str } },
    required: ["start", "end"],
    async execute(args, ctx) {
      const a = String(args.start),
        b = String(args.end),
        data = load(await ctx.get(key));
      if (!validTime(a) || !validTime(b) || a >= b || days(a, b) > 31)
        throw Error("Choose a valid interval up to 31 days.");
      const ids = ((args.calendars ?? []) as string[]).map((name) => {
        const group = data.calendars.find((c) => c.name === name);
        if (!group) throw Error("Unknown calendar.");
        return group.id;
      });
      const free = [];
      let cursor = a;
      for (const e of range(data, a.slice(0, 10), b.slice(0, 10), ids)) {
        if (e.start >= b) break;
        if (cursor < e.start) free.push({ start: cursor, end: e.start });
        if (e.end > cursor) cursor = e.end;
      }
      if (cursor < b) free.push({ start: cursor, end: b });
      return { data: { free, now: local(new Date()) } };
    },
  },
  create: mutation("create"),
  edit: mutation("edit"),
  delete: mutation("delete"),
};
async function references(ctx: ToolContext, query: string, ids?: string[]) {
  const data = load(await ctx.get(key));
  const events = ids
    ? ids.map((id) => resolve(data, id)).filter((e) => !!e)
    : data.events.filter(e => [e.title, e.location, when(e)].some(value => value.toLowerCase().includes(query.toLowerCase())));
  // Events have a scheduled time but no modification timestamp.
  const now = Date.now();
  if (!ids) events.sort((a, b) => Math.abs(Date.parse(a.start) - now) - Math.abs(Date.parse(b.start) - now));
  return events.map((e) => ({ id: e.id, title: e.title, detail: when(e) }));
}

export const mentionItems: MentionItems = async ({ query, ids }, ctx) =>
  (await references(ctx, query, ids)).slice(0, ids?.length ?? 40);

export const mentionBrowser: MentionBrowser = {
  async page(request, ctx) {
    return mentionPage(await references(ctx, request.query), request);
  },
};
