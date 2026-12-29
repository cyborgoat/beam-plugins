import ICAL from "ical.js";
import { blank, day, frequencies, local, validate, type Data, type Event } from "./model.ts";

function convert(time: InstanceType<typeof ICAL.Time>, zone?: string) {
  if (time.isDate) return time.toString().slice(0, 10) + "T00:00";
  if (!zone || time.zone.tzid !== "floating") return local(time.toJSDate());
  // Many exporters omit VTIMEZONE for well-known IANA zone IDs.
  const format = new Intl.DateTimeFormat("sv-SE", { timeZone: zone, dateStyle: "short", timeStyle: "medium" });
  const wall = Date.parse(time.toString() + "Z");
  let instant = wall;
  for (let i = 0; i < 3; i++) {
    const shown = Date.parse(format.format(instant).replace(" ", "T") + "Z");
    if (shown === wall) return local(new Date(instant));
    instant += wall - shown;
  }
  throw Error("Unknown time zone");
}
export function readCalendar(text: string, data: Data) {
  const root = new ICAL.Component(ICAL.parse(text));
  if (root.name !== "vcalendar") throw Error("Choose an iCalendar file.");
  const events: Event[] = [];
  const known = new Set(data.events.map((e) => e.uid));
  let duplicates = 0,
    skipped = 0;
  const entries = root.getAllSubcomponents("vevent");
  const exceptions = new Set(
    entries.filter((c) => c.hasProperty("recurrence-id")).map((c) => c.getFirstPropertyValue("uid")),
  );
  for (const c of entries) {
    try {
      const item = new ICAL.Event(c, { strictExceptions: true, exceptions: [] });
      if (
        !item.uid ||
        !c.hasProperty("dtstart") ||
        exceptions.has(item.uid) ||
        c.hasProperty("rdate") ||
        c.getFirstPropertyValue("status") === "CANCELLED"
      )
        throw Error();
      if (known.has(item.uid)) {
        duplicates++;
        continue;
      }
      const zone = (key: string) => String(c.getFirstProperty(key)?.getParameter("tzid") ?? "");
      const e = blank(data.primary, undefined, item.summary || "Untitled event");
      e.uid = item.uid;
      e.start = convert(item.startDate, zone("dtstart"));
      e.end = convert(item.endDate, zone("dtend") || zone("dtstart"));
      e.notes = item.description || "";
      e.location = item.location || "";
      e.allDay = item.startDate.isDate;
      if (e.start === e.end) e.end = local(new Date(+new Date(e.start) + 3600000));
      const rules = c.getAllProperties("rrule");
      if (rules.length) {
        const rule = rules[0].getFirstValue();
        if (
          !(rule instanceof ICAL.Recur) ||
          rules.length !== 1 ||
          rule.interval !== 1 ||
          rule.count ||
          Object.keys(rule.parts).length
        )
          throw Error();
        const freq = rule.freq.toLowerCase() as Event["repeat"];
        if (!frequencies.includes(freq)) throw Error();
        e.repeat = freq;
        if (rule.until) e.until = day(convert(rule.until));
        e.except = c
          .getAllProperties("exdate")
          .flatMap((p) => p.getValues().map((t) => day(convert(t as typeof item.startDate, zone("dtstart")))));
      }
      validate(e, data);
      events.push(e);
      known.add(e.uid);
    } catch {
      skipped++;
    }
  }
  return { events, duplicates, skipped };
}
