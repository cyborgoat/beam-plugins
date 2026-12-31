import { test } from "node:test";
import assert from "node:assert/strict";
import { mentionBrowser } from "./src/tools.ts";

test("events page by proximity without exposing private descriptions", async () => {
  const events = Array.from({ length: 10 }, (_, i) => ({
    id: String(i), title: "Review " + i, start: "209" + i + "-01-01T10:00", end: "209" + i + "-01-01T11:00",
    notes: "private", location: "",
  })).reverse();
  const ctx = { get: async () => JSON.stringify({ events, calendars: [{id:"c"}], primary: "c" }) };
  const page = cursor => mentionBrowser.page({ view: "search", query: "review", limit: 7, cursor }, ctx);
  const first = await page();
  assert.equal(first.items.length, 7);
  assert.equal(first.items[0].id, "0");
  assert.doesNotMatch(JSON.stringify(first), /private/);
  assert.deepEqual((await page(first.nextCursor)).items.map(i => i.id), ["7","8","9"]);
});
