import type { TransferHandler, TransferField, TransferRow } from "@x21labs/beam-plugin-sdk";
import { blank, day, encode, frequencies, load, range, validate, write, type Event } from "./model.ts";

const origin = (id: string) => "beam:scheduled-event-v1:" + id;
const fingerprint = (title: string, start: string) => JSON.stringify([title.trim().toLowerCase(), start]);

// Check proposed intervals together, retaining the original review order.
function warnOverlaps(rows: TransferRow[]) {
  const ordered = rows.filter(r => !r.disabled).sort((a, b) => a.values.start.localeCompare(b.values.start));
  let latest: TransferRow | undefined;
  const conflicts = new Set<TransferRow>();
  for (const row of ordered) {
    if (latest && row.values.start < latest.values.end) {
      conflicts.add(latest);
      conflicts.add(row);
    }
    if (!latest || latest.values.end < row.values.end) latest = row;
  }
  for (const row of conflicts) {
    row.warning = [row.warning, "Overlaps another proposed event"].filter(Boolean).join(" · ");
  }
}

export const transfer: TransferHandler = (request, before) => {
  if (request.phase !== "preview" && request.phase !== "create") throw Error("Invalid phase");
  const data = load(before);
  const origins = new Set(data.events.map(e => e.uid));
  const seen = new Set<string>();
  const windows = new Map<string, Event[]>();
  const fields: TransferField[] = [
    { key: "title", label: "Title", type: "text" },
    { key: "start", label: "Start", type: "datetime-local" },
    { key: "end", label: "End", type: "datetime-local" },
    { key: "calendar", label: "Calendar", type: "select", options: data.calendars.map(c => ({ label: c.name, value: c.id })) },
    { key: "repeat", label: "Repeat", type: "select", options: frequencies.map(value => ({ value, label: value })) },
    { key: "reminder", label: "Reminder", type: "select", options: ["", "0", "5", "10", "15", "30", "60", "1440"]
      .map(value => ({ value, label: !value ? "None" : value === "0" ? "At start" : value + " min before" })) },
    { key: "notes", label: "Notes", type: "textarea" },
  ];
  const affectedIds: string[] = [];
  const rows = request.rows.map((row): TransferRow => {
    const { id, values } = row;
    const { title, start, end, repeat, reminder, notes = "", calendar = data.primary } = values;
    const event: Event = { ...blank(calendar), uid: origin(id), title, start, end, notes, repeat: repeat as Event["repeat"], reminder };
    try { validate(event, data); }
    catch {
      if (request.phase === "create") throw Error("Invalid event");
      return { ...row, disabled: true, warning: "Check title or time" };
    }
    const span = day(start) + "/" + day(end);
    if (!windows.has(span)) windows.set(span, range(data, day(start), day(end)));
    const existing = windows.get(span)!;
    const key = fingerprint(title, start);
    const duplicate = origins.has(event.uid) || seen.has(key) || existing.some(e => fingerprint(e.title, e.start) === key);
    seen.add(key);
    origins.add(event.uid);
    if (request.phase === "create") {
      if (duplicate) throw Error("Already saved");
      write(data, undefined, event);
      affectedIds.push(event.id);
    }
    const overlap = existing.some(e => e.start < end && e.end > start);
    return { id, values: { ...values, calendar }, disabled: duplicate,
      warning: duplicate ? "Already scheduled" : overlap ? "Overlaps an existing event" : undefined };
  });
  if (request.phase === "preview") {
    warnOverlaps(rows);
    return { rows, fields };
  }
  return { after: encode(data), affectedIds };
};
