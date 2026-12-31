import test from "node:test";
import assert from "node:assert/strict";
import { tools, mentionItems, mentionBrowser } from "./src/tools.ts";
import { checkArguments } from "@x21labs/beam-plugin-sdk";

test("search reads legacy tasks without saving or exposing notes", async () => {
  const legacy = [{ id: "one", title: "Report", list: "Reports", notes: "private" }];
  const ctx = {
    preferences: { default_list: "Reports" },
    get: async (key) => (key === "todos:v1" ? JSON.stringify(legacy) : null),
  };
  const result = await tools.search_tasks.execute({}, ctx);
  assert.equal(result.data.defaultList, "Reports");
  assert.equal(result.data.tasks[0].list, "Reports");
  assert.equal(result.change, undefined);
  assert.doesNotMatch(JSON.stringify(result), /private/);
});

test("each proposed task change depends on its reviewed snapshot", async () => {
  let data = null;
  const ctx = { preferences: {}, get: async (key) => (key === "todos:v2" ? data : null) };
  const plan = async (name, args) => {
    const tool = tools[name];
    checkArguments(tool, args);
    const { change } = await tool.execute(args, ctx);
    assert.equal(change.effect.before, data);
    assert.doesNotMatch(change.detail, /"(listId|id|createdAt|notes)":/);
    if (name === "create_task") {
      assert.equal(change.review.title, "Send update");
      assert.deepEqual(change.review.sections.find(s => s.kind === "tags").values, ["one"]);
      assert.equal(change.review.sections.find(s => s.kind === "text").value, "private");
    }
    if (name === "delete_list") {
      assert.match(change.review.warnings[0], /Moves 1 task to “Inbox”/);
      assert.deepEqual(change.review.sections[0].items, [{ label: "Send update" }]);
    }
    data = change.effect.after;
    return JSON.parse(data);
  };
  await plan("create_list", { name: "Launch" });
  const id = (
    await plan("create_task", {
      title: "Send update",
      list: "Launch",
      notes: "private",
      tags: ["one", "One"],
      dueDate: "2026-12-24",
    })
  ).todos[0].id;
  assert.doesNotMatch(JSON.stringify(await tools.search_tasks.execute({}, ctx)), /private/);
  assert.equal((await tools.read_task.execute({ id }, ctx)).data.notes, "private");
  const { change } = await tools.update_task.execute({ id, notes: "" }, ctx);
  assert.deepEqual(change.review.sections, [{ kind: "text", title: "Notes", previous: "private", value: "" }]);
  assert.equal((await plan("update_task", { id, completed: true })).todos[0].completed, true);
  await assert.rejects(plan("update_task", { id, dueDate: "2026-02-30" }));
  await assert.rejects(plan("delete_list", { list: "Inbox" }));
  await assert.rejects(plan("update_task", { id, unexpected: true }));
  const moved = await plan("delete_list", { list: "Launch" });
  assert.equal(moved.todos[0].listId, moved.defaultListId);
  assert.equal((await plan("delete_task", { id })).todos.length, 0);
});

test("reviewed completion proposes one atomic change including the next occurrence and reminder", async () => {
  let saved = null;
  const ctx = { preferences: {}, get: async key => key === "todos:v2" ? saved : null };
  const create = args => tools.create_task.execute({ title: "Prepare", ...args }, ctx);
  await assert.rejects(create({ repeat: "weekly" }), /due date/);
  await assert.rejects(create({ reminder: "2030-02-30T10:00" }), /local date/);
  const { change, data } = await create({
    dueDate: "2096-01-31", reminder: "2096-01-30T15:00", repeat: "monthly", subtasks: ["[x] Pack", "Send"],
  });
  saved = change.effect.after;
  const { change: proposal } = await tools.update_task.execute({ id: data.id, completed: true }, ctx);
  assert.match(proposal.detail, /unfinished subtask/);
  assert.deepEqual(proposal.review.sections.find(s => s.title === "Subtasks"), {
    kind: "text", title: "Subtasks", previous: "☑ Pack\n☐ Send", value: "☑ Pack\n☑ Send",
  });
  const due = new Intl.DateTimeFormat(undefined, {
    weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  }).format(new Date("2096-02-29T12:00Z"));
  assert.ok(proposal.detail.includes(due));
  assert.ok(proposal.review.warnings.some(w => w.includes(due)));
  assert.equal(proposal.review.sections.find(s => s.title === "Next occurrence").fields[0].value, due);
  const deletion = await tools.delete_task.execute({ id: data.id }, ctx);
  assert.match(deletion.change.review.warnings.join(" "), /monthly.*reminder/);
  assert.equal(proposal.effect.undoable, true);
  assert.equal(proposal.effect.before, saved);
  const after = JSON.parse(proposal.effect.after);
  assert.equal(after.todos.length, 2);
  assert.equal(after.$beamReminders[0].at, "2096-02-28T15:00");
  assert.equal(after.$beamReminders[0].id, after.todos[0].id);
  assert.equal(JSON.parse(saved).todos[0].completed, false);
});

test("mention lookup includes completed tasks and verifies identities outside search results", async () => {
  const items = Array.from({length: 45}, (_, i) => ({
    id: "item-" + i, title: "Report " + i, completed: true, list: "Work", notes: "private",
  }));
  const ctx = { preferences: {}, get: async key => key === "todos:v1" ? JSON.stringify(items) : null };
  const page = await mentionBrowser.page({ view: "items", query: "", cursor: "42", limit: 7 }, ctx);
  assert.equal(page.items.length, 3);
  assert.equal(page.nextCursor, undefined);
  const matches = await mentionItems({query:"Work 44"}, ctx);
  assert.deepEqual(matches, [{id:"item-44",title:"Report 44",detail:"Work · Completed"}]);
  assert.deepEqual(await mentionItems({query:"",ids:["item-44"]}, ctx), matches);
});
