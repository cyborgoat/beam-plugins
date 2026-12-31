import assert from "node:assert/strict";
import test from "node:test";
import { todayWidget, upcomingWidget } from "./src/widget.ts";
import { addDaysIso, todayIso } from "./src/model.ts";

function context(...tasks) {
  return {
    record: JSON.stringify({
      lists: [{ id: "work", name: "Work" }], defaultListId: "work",
      todos: tasks.map(task => ({ title: task.id, listId: "work", ...task })),
    }),
    size: "medium", preferences: { sort_order: "Title" },
  };
}

test("Today sorts the whole list before paging, keeps overdue labels and refreshes at local midnight", () => {
  const ctx = context(
    ...["A","B","C","D","E"].map(id => ({ id, dueDate: todayIso() })),
    { id: "Z", dueDate: addDaysIso(-1) }, { id: "0", reminder: todayIso() + "T08:30" },
    { id: "later", dueDate: addDaysIso(1) }, { id: "none" },
    { id: "done", completed: true, dueDate: todayIso() },
  );
  const card = todayWidget.render(ctx);
  assert.equal(card.summary, "8 left");
  const rest = todayWidget.render({ ...ctx, page: { offset: 5, limit: 5 } }).rows;
  assert.deepEqual(rest.map(row => row.id), ["E", "none", "Z"]);
  assert.equal(rest[1].detail, "No date");
  assert.equal(rest[1].urgent, false);
  assert.equal(rest[2].detail, "Overdue");
  assert.equal(rest[2].urgent, true);
  const record = todayWidget.complete(ctx, "none");
  assert.equal(todayWidget.render({ ...ctx, record }).summary, "7 left");
  assert.equal(card.refreshAt, new Date().setHours(24, 0, 0, 0));
  assert.deepEqual(card.rows.map(row => row.id), ["0", "A", "B", "C", "D"]);
  assert.equal(card.rows[0].detail, "08:30");
  assert.equal(card.rows[0].open.argument, "beam:task:0");
  assert.equal(todayWidget.render({ ...ctx, size: "small" }).rows.length, 3);
  assert.equal(todayWidget.render({ ...ctx, record: null }).text, "All clear for today");
  assert.throws(() => todayWidget.complete(ctx, "later"));
  assert.throws(() => todayWidget.render({ ...ctx, record: "{}" }));
});

test("Today applies the selected sort across overdue, current and undated tasks", () => {
  const ctx = context(
    { id: "c", dueDate: addDaysIso(-1), priority: "low", createdAt: 2 },
    { id: "a", dueDate: todayIso(), priority: "medium", createdAt: 1 },
    { id: "b", priority: "high", createdAt: 3 },
  );
  for (const [order, expected] of Object.entries({
    "Due date": "cab", Priority: "bac", "Title A–Z": "abc", "Newest first": "bca", "Oldest first": "acb",
  })) {
    const card = todayWidget.render({ ...ctx, selections: { sort: [order] } });
    assert.equal(card.rows.map(row => row.id).join(""), expected, order);
  }
});

test("Upcoming starts today, pages in date order and shares completion with Today", () => {
  const ctx = context(
    { id: "previous", dueDate: addDaysIso(-1) }, { id: "unscheduled" },
    { id: "finished", dueDate: todayIso(), completed: true },
    { id: "A", reminder: addDaysIso(1) + "T12:30" }, { id: "Z", dueDate: todayIso() },
  );
  const card = upcomingWidget.render(ctx);
  assert.deepEqual(card.rows.map(r => r.detail), ["Today", "Tomorrow · 12:30"]);
  assert.equal(card.primary.argument, "beam:upcoming");
  assert.equal(card.secondary.argument, "beam:upcoming");
  assert.equal(card.refreshAt, new Date().setHours(24, 0, 0, 0));
  assert.equal(upcomingWidget.render({ ...ctx, page: {offset: 1, limit: 1} }).rows[0].id, "A");
  assert.throws(() => upcomingWidget.complete(ctx, "previous"));
  assert.throws(() => upcomingWidget.complete(ctx, "unscheduled"));
  const record = upcomingWidget.complete(ctx, "Z");
  assert.deepEqual(todayWidget.render({ ...ctx, record }).rows.map(r => r.id), ["previous", "unscheduled"]);
  assert.deepEqual(upcomingWidget.render({ ...ctx, record }).rows.map(r => r.id), ["A"]);
});

test("completion confirms unfinished steps and rolls the reminder forward exactly once", () => {
  const ctx = context({
    id: "daily", dueDate: addDaysIso(-1), repeat: "daily", reminder: addDaysIso(-1) + "T09:00",
    subtasks: [{ id: "step", title: "Read", completed: false }],
  });
  assert.ok(todayWidget.render(ctx).rows[0].complete.confirm);
  const record = todayWidget.complete(ctx, "daily");
  const { todos: [next, done], $beamReminders } = JSON.parse(record);
  assert.ok(done.completed && done.subtasks[0].completed);
  assert.equal(next.dueDate, addDaysIso(1));
  assert.equal(next.subtasks[0].completed, false);
  assert.deepEqual($beamReminders.map(r => [r.id, r.at]), [[next.id, addDaysIso(1) + "T09:00"]]);
  assert.throws(() => todayWidget.complete({ ...ctx, record }, "daily"));
});

test("paged widget keeps inline completion and editing on later pages", () => {
  const ctx = context(...Array.from({length: 9}, (_, i) => ({
    id: "Task " + i, repeat: "daily", reminder: todayIso() + "T08:30", dueDate: todayIso(),
  })));
  const page = offset => todayWidget.render({...ctx, page: {offset, limit: 5}});
  assert.equal(page(0).hasMore, true);
  assert.equal(page(5).hasMore, false);
  const row = page(5).rows.at(-1);
  assert.equal(row.id, "Task 8");
  assert.equal(row.open.label, "Edit");
  assert.equal(row.complete.label, "Complete");
  assert.equal(page(5).rows.length, 4);
});

test("widget filters precede counts, completion and paging, with stable date sections in all five orders", () => {
  const today = todayIso();
  const ctx = context(
    { id: "a", title: "Zebra", dueDate: today, priority: "medium", createdAt: 3 },
    { id: "b", title: "Alpha", dueDate: today, priority: "low", createdAt: 1 },
    { id: "c", title: "Paper", dueDate: today, priority: "high", createdAt: 2 },
    { id: "d", dueDate: addDaysIso(1), priority: "high", createdAt: 4 },
    { id: "x", dueDate: today, listId: "home" },
  );
  const data = JSON.parse(ctx.record);
  data.lists.push({ id: "home", name: "Home".repeat(80) });
  ctx.record = JSON.stringify(data);
  for (const [order, expected] of Object.entries({
    "Due date": "cabd", Priority: "cabd", "Title A–Z": "bcad", "Newest first": "acbd", "Oldest first": "bcad",
  })) {
    const selections = { groups: ["work", "deleted"], sort: [order] };
    const view = upcomingWidget.render({ ...ctx, selections });
    assert.equal(view.rows.map(r => r.id).join(""), expected);
    assert.equal(view.summary, "4 left");
    assert.deepEqual(view.controls.map(c => c.selected), [["work"], [order]]);
    assert.throws(() => upcomingWidget.complete({ ...ctx, selections }, "x"));
  }
  const selections = { groups: ["home"] };
  const single = todayWidget.render({ ...ctx, selections, page: { offset: 0, limit: 1 } });
  assert.equal(single.hasMore, false);
  assert.equal(single.controls[0].options[1].label.length, 256);
  assert.equal(single.rows[0].id, "x");
  for (const groups of [["work", "home"], ["deleted"], []]) {
    assert.equal(todayWidget.render({ ...ctx, selections: { groups } }).summary, "4 left");
  }
  assert.equal(todayWidget.render(ctx).controls, undefined);
});
