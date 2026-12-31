import assert from "node:assert/strict";
import test from "node:test";
import { validMessage, viewError, validToolReview } from "@x21labs/beam-plugin-sdk";
import { blank, load, write, encode, range, resolve, date } from "./src/model.ts";
import { card } from "./src/widgets.ts";
import { tools } from "./src/tools.ts";
import { readCalendar } from "./src/import.ts";

test("month-end repeats, exceptions, overnight overlap and alerts", () => {
  const data = load(null);
  const e = {
    ...blank("personal", "2024-01-31", "Review"),
    start: "2024-01-31T23:45",
    end: "2024-02-01T00:30",
    repeat: "monthly",
    until: "2024-05-31",
    reminder: "15",
  };
  write(data, undefined, e);
  assert.equal(range(data, "2024-02-01", "2024-02-29").length, 1);
  const id = e.id + "@2024-03-31";
  write(data, id, { ...resolve(data, id), title: "Exception" });
  assert.deepEqual(
    range(data, "2024-01-01", "2024-08-01").map((e) => e.title),
    ["Review", "Exception", "Review"],
  );
  const raw = encode(data);
  assert.deepEqual(JSON.parse(raw).$beamReminders[0].repeat.except, ["2024-03-31"]);
  const month = card(true).render({ record: raw, month: "2024-02", size: "small", preferences: {} });
  assert.equal(month.month.days.length, 29);
  assert.equal(month.month.days[0].colors.length, 1);
  assert.equal(month.month.days[0].open.argument, "widget:2024-02-01");
  write(data, e.id);
  assert.deepEqual(data.events, []);
});
test("import ignores unsupported recurrences, preserves dates and skips duplicate UIDs", () => {
  const data = load(null);
  const text = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "UID:test",
    "SUMMARY:Day trip",
    "DTSTART;VALUE=DATE:20260214",
    "DTEND;VALUE=DATE:20260215",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const { events } = readCalendar(text, data);
  assert.equal(events[0].start, "2026-02-14T00:00");
  data.events = events;
  assert.equal(readCalendar(text, data).duplicates, 1);
  assert.equal(
    readCalendar(text.replace("UID:test", "UID:two\r\nRRULE:FREQ=WEEKLY;BYDAY=MO,WE"), data).skipped,
    1,
  );
});
test("AI proposals are reviewable and availability merges overlapping intervals", async () => {
  const data = load(null);
  for (const [start, end] of [
    ["10:00", "11:00"],
    ["10:30", "11:30"],
  ])
    data.events.push({
      ...blank("personal"),
      start: "2026-03-01T" + start,
      end: "2026-03-01T" + end,
      title: "Busy",
    });
  const before = encode(data),
    ctx = { get: async () => before };
  const {
    data: { free },
  } = await tools.availability.execute({ start: "2026-03-01T09:00", end: "2026-03-01T12:00" }, ctx);
  assert.equal(free.length, 2);
  assert.equal(free[1].start, "2026-03-01T11:30");
  const { change } = await tools.create.execute(
    { title: "Test", start: "2026-03-01T10:30", end: "2026-03-01T11:00" },
    ctx,
  );
  assert.equal(change.effect.before, before);
  assert.ok(validToolReview(change.review));
  assert.ok(change.review.warnings.length);
});
test("launcher forms validate, persist and open an event", async (t) => {
  let last,
    record = null;
  const send = (data) => globalThis.onmessage({ data });
  globalThis.postMessage = (m) => {
    if (m.type === "rpc") {
      if (m.method === "storage.set") record = m.params.value;
      send({ type: "rpc_result", ok: true, id: m.id, value: m.method === "storage.get" ? record : null });
    } else last = m;
  };
  t.after(() => {
    delete globalThis.onmessage;
    delete globalThis.postMessage;
  });
  await import("./src/index.ts");
  const update = async (event) => {
    last = null;
    send(event ? { type: "event", event } : { type: "mount", commandId: "open", preferences: {} });
    await new Promise((r) => setImmediate(r));
    assert.equal(last.type, "render", last.message);
    assert.ok(validMessage(last), viewError(last.view));
    return last.view;
  };
  assert.equal((await update()).date, date());
  const form = await update({ type: "action", actionId: "new" });
  assert.equal(form.actions.find(a => a.id === form.submitActionId).keybinding, "mod+KeyS");
  assert.ok((await update({ type: "form_submit", actionId: "save" })).notice);
  await update({ type: "form_change", fieldId: "title", value: "Demo" });
  const saved = await update({ type: "form_submit", actionId: "save" });
  assert.equal(saved.events[0].title, "Demo");
  assert.equal(saved.actions.find(a => a.id === "search").keybinding, "mod+KeyF");
  const bindings = Object.fromEntries(saved.events[0].actions.map(a => [a.id, a.keybinding]));
  assert.equal(bindings.edit, "mod+KeyE");
  assert.equal(bindings.copy, "mod+KeyD");
  assert.equal(bindings.delete, /Mac/.test(navigator.platform) ? "mod+Backspace" : "Delete");
  assert.equal((await update({ type: "action", itemId: saved.events[0].id, actionId: "details" })).title, "Demo");
});

test("agenda separates the calendar marker and time while older hosts keep the time", () => {
  const data = load(null);
  data.events.push({ ...blank("personal", date(), "Demo"), start: date() + "T08:30", end: date() + "T09:30" });
  const ctx = { record: encode(data), preferences: {}, size: "small" };
  const agenda = card(false);
  const row = agenda.render({ ...ctx, rowLeading: true }).rows[0];
  assert.equal(row.leading.label, "08:30");
  assert.match(row.leading.color, /^#[0-9a-f]{6}$/i);
  assert.match(agenda.render(ctx).rows[0].detail, /08:30$/);
});

test("overnight proposals check conflicts on the next day", async () => {
  const data = load(null);
  data.events.push({ ...blank("personal", "2030-05-15", "Breakfast"),
    start: "2030-05-15T06:30", end: "2030-05-15T07:30" });
  const { change } = await tools.create.execute(
    { title: "Flight", start: "2030-05-14T23:00", end: "2030-05-15T07:00" },
    { get: async () => encode(data) },
  );
  assert.match(change.review.warnings[0], /Breakfast/);
});

test("agenda refreshes at a status change or midnight instead of polling", t => {
  t.mock.timers.enable({ apis: ["Date"], now: +new Date("2030-05-14T08:30") });
  const view = card(false);
  const data = load(null);
  const render = () => view.render({ record: encode(data), rowLeading: true });
  const midnight = +new Date("2030-05-15T00:00");
  assert.equal(render().refreshAt, midnight);
  const item = { ...blank("personal"), title: "Sync", start: "2030-05-14T09:00", end: "2030-05-14T10:00" };
  data.events.push(item);
  assert.equal(render().refreshAt, Date.parse(item.start));
  assert.equal(render().rows[0].detail, "Next");
  t.mock.timers.setTime(Date.parse(item.start));
  assert.equal(render().rows[0].detail, "Now");
  assert.equal(render().refreshAt, Date.parse(item.end));
  t.mock.timers.setTime(Date.parse(item.end));
  assert.equal(render().refreshAt, midnight);
});
