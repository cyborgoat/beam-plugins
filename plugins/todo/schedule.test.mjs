import assert from "node:assert/strict";
import test from "node:test";
import { nextDate, toggleTask } from "./src/schedule.ts";

test("advance past missed dates, including weekends, short months and leap years", () => {
  const cases = [
    ["daily", "2020-01-01", "2026-12-31", "2027-01-01"],
    ["weekdays", "2026-12-18", "2026-12-19", "2026-12-21"],
    ["weekly", "2026-12-01", "2026-12-22", "2026-12-29"],
    ["weekly", "2026-12-01", "2026-12-20", "2026-12-22"],
    ["monthly", "2025-01-31", "2025-01-31", "2025-02-28"],
    ["monthly", "2025-02-28", "2025-02-28", "2025-03-31", "2025-01-31"],
    ["yearly", "2024-02-29", "2024-02-29", "2025-02-28"],
    ["yearly", "2025-02-28", "2027-03-01", "2028-02-29", "2024-02-29"],
  ];
  for (const [repeat, dueDate, today, expected, anchorDate] of cases) {
    assert.equal(nextDate({ repeat, dueDate, anchorDate }, today), expected);
  }
});

test("preserves the local reminder time and day offset across daylight-saving changes", () => {
  const task = { dueDate: "2026-03-07", reminder: "2026-03-06T08:15", repeat: "weekly", subtasks: [] };
  const { next } = toggleTask(task, new Date(2026, 2, 7, 18).getTime());
  assert.equal(next.dueDate, "2026-03-14");
  assert.equal(next.reminder, "2026-03-13T08:15");
});
