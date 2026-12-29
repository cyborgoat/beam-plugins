import { defineWidget, type WidgetDefinition } from "@x21labs/beam-plugin-sdk";
import { date, add, load, palette, range, pad } from "./model.ts";

export function card(month: boolean): WidgetDefinition {
  return {
    render({ record, selections, month: cursor, page, rowLeading }) {
      const data = load(record);
      const today = date();
      const selected = data.calendars.filter((c) => selections?.calendars?.includes(c.id)).map((c) => c.id);
      const first = month ? (cursor ?? today.slice(0, 7)) + "-01" : today;
      const last = month ? date(new Date(+first.slice(0, 4), +first.slice(5, 7), 0)) : today;
      const events = range(data, first, last, selected);
      const open = (argument: string, label: string) => ({
        commandId: "open",
        argument: "widget:" + argument,
        label,
      });
      const base = {
        refreshAt: new Date().setHours(24, 0, 0, 0),
        controls: [
          {
            kind: "filter" as const,
            id: "calendars",
            label: "Calendars",
            allLabel: "All Calendars",
            selected,
            options: data.calendars.map((c) => ({ value: c.id, label: c.name })),
          },
        ],
        primary: { commandId: "new", label: "Add Event", argument: "widget:" + today },
        secondary: open(today, "Open Calendar"),
      };
      if (month)
        return {
          ...base,
          month: {
            value: first.slice(0, 7),
            days: Array.from({ length: +last.slice(8) }, (_, i) => {
              const d = add(first, i);
              const rows = events.filter((e) => e.start < add(d, 1) + "T00:00" && e.end > d + "T00:00");
              const colors = [
                ...new Set(rows.map((e) => palette[data.calendars.find((c) => c.id === e.calendar)!.color])),
              ].slice(0, 3);
              return { date: d, open: open(d, d + " · " + rows.length + " events"), colors };
            }),
          },
        };
      const now = Date.now(),
        { offset = 0, limit = 3 } = page ?? {};
      const current = events.find((e) => !e.allDay && +new Date(e.end) > now);
      const rows = events.slice(offset, offset + limit).map((e) => {
        const time = new Date(e.start);
        const label = e.allDay
          ? "All day"
          : e.start.slice(0, 10) < today
            ? e.start.slice(5, 10).replace("-", "/")
            : pad(time.getHours()) + ":" + pad(time.getMinutes());
        const status = current === e ? (+time <= now ? "Now" : "Next") : undefined;
        const group = data.calendars.find((c) => c.id === e.calendar);
        return {
          id: e.id,
          title: e.title,
          ...(rowLeading
            ? { leading: { label, color: group && palette[group.color] }, detail: status }
            : { detail: status ? status + " · " + label : label }),
          open: open(e.id, "Open event"),
        };
      });
      return {
        ...base,
        summary: events.length ? String(events.length) : undefined,
        text: events.length ? undefined : "No events today",
        rows,
        hasMore: offset + limit < events.length,
        refreshAt: Math.min(base.refreshAt, now + 60000),
      };
    },
  };
}
defineWidget("today", card(false));
defineWidget("month", card(true));
