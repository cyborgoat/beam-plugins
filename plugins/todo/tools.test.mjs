import test from "node:test";
import assert from "node:assert/strict";
import { tools } from "./src/tools.ts";
import { checkArguments } from "../../shared/tools.ts";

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
  assert.equal((await plan("update_task", { id, completed: true })).todos[0].completed, true);
  await assert.rejects(plan("update_task", { id, dueDate: "2026-02-30" }));
  await assert.rejects(plan("delete_list", { list: "Inbox" }));
  await assert.rejects(plan("update_task", { id, unexpected: true }));
  const moved = await plan("delete_list", { list: "Launch" });
  assert.equal(moved.todos[0].listId, moved.defaultListId);
  assert.equal((await plan("delete_task", { id })).todos.length, 0);
});
