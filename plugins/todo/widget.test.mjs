import assert from "node:assert/strict";
import test from "node:test";
import { todayWidget } from "./src/widget.ts";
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

test("Today groups overdue tasks first, respects size and refreshes at local midnight", () => {
  const ctx = context(
    ...["A","B","C","D","E"].map(id => ({ id, dueDate: todayIso() })),
    { id: "Z", dueDate: addDaysIso(-1) }, { id: "0", reminder: todayIso() + "T08:30" },
    { id: "later", dueDate: addDaysIso(1) }, { id: "none" },
    { id: "done", completed: true, dueDate: todayIso() },
  );
  const card = todayWidget.render(ctx);
  assert.equal(card.summary, "7 left");
  assert.equal(card.refreshAt, new Date().setHours(24, 0, 0, 0));
  assert.deepEqual(card.rows.map(row => row.id), ["Z","0","A","B","C"]);
  assert.equal(card.rows[0].urgent, true);
  assert.equal(card.rows[1].detail, "08:30");
  assert.equal(card.rows[1].open.argument, "beam:task:0");
  assert.equal(todayWidget.render({ ...ctx, size: "small" }).rows.length, 3);
  assert.equal(todayWidget.render({ ...ctx, record: null }).text, "All clear for today");
  assert.throws(() => todayWidget.complete(ctx, "later"));
  assert.throws(() => todayWidget.render({ ...ctx, record: "{}" }));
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
