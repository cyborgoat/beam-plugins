import assert from "node:assert/strict";
import test from "node:test";
import { recentNotes } from "./src/widget.ts";

const render = (index, offset = 0) => recentNotes.render({
  record: index && JSON.stringify(index), preferences: {}, size: "small", page: { offset, limit: 2 },
});

test("Recent Notes puts pins first, pages by modification time and opens exact note IDs", () => {
  const index = { connected: true, watching: true, items: [
    { id: "one", title: "Notes", modified: 3000, flags: [] },
    { id: "two", title: "Notes", modified: 1000, flags: ["pinned"] },
    { id: "three", title: "Project", modified: 2000, flags: ["pinned"] },
    { id: "four", title: "Next", modified: 4000, flags: [] },
  ] };
  const first = render(index);
  assert.deepEqual(first.rows.map(row => row.id), ["three", "two"]);
  assert.ok(first.rows.every(row => row.detail.startsWith("★") && !row.complete));
  assert.equal(first.hasMore, true);
  assert.equal(first.rows[1].open.argument, "beam:note:two");
  assert.equal(first.primary.commandId, "new");
  assert.equal(first.secondary.argument, "beam:notes");
  assert.equal(first.refreshAt, undefined);
  const last = render(index, 2);
  assert.deepEqual(last.rows.map(row => row.id), ["four", "one"]);
  assert.equal(last.hasMore, false);
  assert.equal(last.rows[1].open.argument, "beam:note:one");
});

test("Recent Notes handles disconnected, empty and unwatched workspaces", () => {
  assert.match(render(null).text, /unavailable/);
  assert.match(render({ connected: false, items: [] }).text, /Connect/);
  const empty = render({ connected: true, watching: false, items: [] });
  assert.match(empty.text, /No notes/);
  assert.ok(empty.refreshAt > Date.now());
  assert.equal(empty.primary.commandId, "new");
});
