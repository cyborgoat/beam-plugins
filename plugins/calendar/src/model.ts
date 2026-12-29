import { withReminders, type Reminder } from "@x21labs/beam-plugin-sdk";

export const key = "events:v1";
export const palette = { blue: "#508ef5", purple: "#a677e8", green: "#32b480", amber: "#dc972c", red: "#e45a5a" };
export type Group = { id: string; name: string; color: keyof typeof palette };
export const frequencies = ["never", "daily", "weekly", "monthly", "yearly"] as const;
export type Event = {
  id: string;
  title: string;
  calendar: string;
  location: string;
  notes: string;
  allDay: boolean;
  start: string;
  end: string;
  repeat: (typeof frequencies)[number];
  until: string;
  reminder: string;
  except: string[];
  parent?: string;
  uid?: string;
};
export type Data = { calendars: Group[]; primary: string; events: Event[] };
export const uid = () => crypto.randomUUID();
export const pad = (n: number) => String(n).padStart(2, "0");
export const date = (d = new Date()) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
export const local = (d: Date) => date(d) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
export const day = (s: string) => s.slice(0, 10);
export const add = (s: string, n: number) => {
  const d = new Date(day(s) + "T12:00");
  d.setDate(d.getDate() + n);
  return date(d);
};
export const days = (a: string, b: string) => (Date.parse(day(b)) - Date.parse(day(a))) / 86400000;
export const validDate = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && date(new Date(s + "T12:00")) === s;
export const validTime = (s: string) => validDate(day(s)) && local(new Date(s)) === s;
export function load(raw: string | null): Data {
  if (raw === null)
    return { calendars: [{ id: "personal", name: "Personal", color: "blue" }], primary: "personal", events: [] };
  const { calendars, primary, events } = JSON.parse(raw);
  if (!Array.isArray(calendars) || !calendars.some((c) => c.id === primary) || !Array.isArray(events))
    throw Error("Saved calendars could not be read.");
  return { calendars, primary, events };
}
export function blank(calendar: string, when = date(), title = ""): Event {
  const hour = when === date() ? Math.min(new Date().getHours() + 1, 22) : 9;
  return {
    id: uid(),
    calendar,
    title,
    notes: "",
    location: "",
    start: when + "T" + pad(hour) + ":00",
    end: when + "T" + pad(hour + 1) + ":00",
    allDay: false,
    repeat: "never",
    until: "",
    reminder: "",
    except: [],
  };
}
export function validate(e: Event, data: Data) {
  if (!e.title.trim() || e.title.length > 200) throw Error("Enter a title of up to 200 characters.");
  if (!data.calendars.some((c) => c.id === e.calendar)) throw Error("Choose an existing calendar.");
  if (!validTime(e.start) || !validTime(e.end) || e.start >= e.end)
    throw Error("Enter a valid start and a later end.");
  if (e.repeat !== "never" && days(e.start, e.end) > 366)
    throw Error("A repeating event must last at most one year.");
  if (!frequencies.includes(e.repeat) || (e.until && (!validDate(e.until) || e.until < day(e.start))))
    throw Error("Check the repeat schedule and end date.");
  if (!["", "0", "5", "10", "15", "30", "60", "1440"].includes(e.reminder)) throw Error("Choose a reminder time.");
}
export function occurrence(e: Event, d: string): Event | undefined {
  const first = day(e.start),
    n = days(first, d);
  if (n < 0 || (e.until && d > e.until) || e.except.includes(d)) return;
  if (
    n &&
    (e.repeat === "never" ||
      (e.repeat === "weekly" && n % 7) ||
      (e.repeat === "monthly" && d.slice(8) !== first.slice(8)) ||
      (e.repeat === "yearly" && d.slice(5) !== first.slice(5)))
  )
    return;
  const start = d + e.start.slice(10),
    end = add(e.end, n) + e.end.slice(10);
  if (!validTime(start) || !validTime(end)) return;
  return { ...e, id: e.repeat === "never" ? e.id : e.id + "@" + d, start, end };
}
export function resolve(data: Data, id: string) {
  const [base, d] = id.split("@"),
    e = data.events.find((x) => x.id === base);
  return d ? (e && e.repeat !== "never" && validDate(d) ? occurrence(e, d) : undefined) : e;
}
// Expand only the requested window, including events that started before it.
export function range(data: Data, from: string, to: string, filter: string[] = []) {
  const result: Event[] = [];
  for (const e of data.events) {
    if ((filter.length && !filter.includes(e.calendar)) || day(e.start) > to) continue;
    if (e.repeat === "never") {
      if (e.end > from + "T00:00") result.push(e);
      continue;
    }
    const lower = add(from, -days(e.start, e.end));
    for (
      let d = day(e.start) > lower ? day(e.start) : lower;
      d.length === 10 && d <= to && (!e.until || d <= e.until);
      d = add(d, 1)
    ) {
      const row = occurrence(e, d);
      if (row && row.end > from + "T00:00") result.push(row);
      if (result.length > 10000) throw Error("Choose a smaller range or fewer calendars.");
    }
  }
  return result.sort(
    (a, b) =>
      a.start.localeCompare(b.start) || Number(b.allDay) - Number(a.allDay) || a.title.localeCompare(b.title),
  );
}
export function write(data: Data, id: string | undefined, next?: Event) {
  const [base, d] = id?.split("@") ?? [];
  const old = data.events.find((e) => e.id === base);
  if (id && (!old || !resolve(data, id))) throw Error("This event has changed. Reopen it to continue.");
  if (d && old) {
    old.except.push(d);
    if (next) next = { ...next, id: uid(), repeat: "never", until: "", except: [], parent: base, uid: undefined };
  } else if (old) {
    data.events = data.events.filter((e) => e.id !== base && (!!next || e.parent !== base));
  }
  if (next) {
    next.title = next.title.trim();
    validate(next, data);
    data.events.push(next);
  }
  return next;
}
export function encode(data: Data) {
  const alerts: Reminder[] = [];
  for (const e of data.events) {
    if (e.reminder === "") continue;
    const start = e.allDay ? day(e.start) + "T09:00" : e.start;
    const at = new Date(start + "Z");
    at.setUTCMinutes(at.getUTCMinutes() - Number(e.reminder));
    alerts.push({
      id: e.id,
      commandId: "open",
      title: e.title,
      at: at.toISOString().slice(0, 16),
      subtitle: e.location.slice(0, 160),
      ...(e.repeat !== "never" && {
        repeat: { frequency: e.repeat, start, until: e.until || undefined, except: e.except },
      }),
    });
  }
  const raw = JSON.stringify(withReminders(data, alerts));
  if (new TextEncoder().encode(raw).length > 2097152 || alerts.length > 2000)
    throw Error("Calendar storage is full. Remove events or reduce the import.");
  return raw;
}
export const when = (e: Event) =>
  e.allDay
    ? day(e.start) + (days(e.start, e.end) > 1 ? " – " + add(e.end, -1) : "") + " · All day"
    : e.start.replace("T", " ") +
      " – " +
      (day(e.start) === day(e.end) ? e.end.slice(11) : e.end.replace("T", " "));
export const matches = (e: Event, q: string) =>
  [e.title, e.notes, e.location].some((s) => s.toLowerCase().includes(q.toLowerCase()));
