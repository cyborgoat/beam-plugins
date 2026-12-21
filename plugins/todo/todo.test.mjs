import assert from "node:assert/strict";
import test from "node:test";
import { validMessage, viewError } from "@x21labs/beam-plugin-sdk";

const legacy = [
  { id: "a", title: "Pick up keys", list: "Travel", priority: "high", notes: "Before lunch" },
  { id: "b", title: "Book train", list: "Travel", completed: true, completedAt: 123 },
];

async function worker(t, tasks = legacy) {
  const store = new Map([["todos:v1", JSON.stringify(tasks)]]);
  const send = data => globalThis.onmessage({ data });
  let last;
  globalThis.postMessage = message => {
    if (message.type !== "rpc") {
      last = message;
      return;
    }
    const { id, method, params } = message;
    let value = null;
    if (method === "storage.get") value = store.get(params.key) ?? null;
    else if (method === "storage.set") store.set(params.key, params.value);
    else assert.equal(method, "toast.show");
    send({ type: "rpc_result", id, ok: true, value });
  };
  t.after(() => { delete globalThis.postMessage; delete globalThis.onmessage; });
  await import("./src/index.ts?" + encodeURIComponent(t.name));
  async function render(data) {
    last = undefined;
    send(data);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(last?.type, "render", last?.message);
    assert.ok(validMessage(last), viewError(last.view));
    assert.equal(last.view.preferredHeight, 700);
    assert.equal(last.view.navigationKey, undefined, "Keep list and form renders compatible with Beam 0.1.8");
    return last.view;
  }
  const event = event => render({ type: "event", event });
  return {
    store,
    saved: () => JSON.parse(store.get("todos:v2")),
    mount: (commandId = "list", preferences = {}) => render({ type: "mount", commandId, preferences }),
    action: (actionId, itemId, confirmed) => event({ type: "action", actionId, itemId, confirmed }),
    field: (fieldId, value) => event({ type: "form_change", fieldId, value }),
    submit: () => event({ type: "form_submit", actionId: "form.submit" }),
    back: () => event({ type: "pop" }),
    event,
  };
}

const rows = view => view.sections.flatMap(section => section.items);
const listField = view => view.fields.find(field => field.id === "list");

test("migrates once and opens the editor directly, preserving task context", async t => {
  const w = await worker(t);
  const view = await w.mount("list", { default_list: "Travel", primary_action: "Open Details" });
  const data = w.saved();
  assert.deepEqual(data.lists.map(l => l.name), ["Inbox", "Work", "Personal", "Travel"]);
  assert.equal(data.todos[0].listId, data.defaultListId);
  assert.equal(w.store.get("todos:v1"), JSON.stringify(legacy));
  const row = rows(view)[0];
  assert.equal(row.primaryAction.id, "todo.edit");
  assert.equal(row.openAction.id, "todo.edit");
  assert.equal(row.actions.filter(a => a.id === "todo.edit").length, 1);
  await w.event({ type: "search_change", value: "keys" });
  const edit = await w.action(row.openAction.id, row.id);
  assert.equal(edit.title, "Edit Todo");
  assert.equal(listField(edit).value, data.defaultListId);
  assert.equal((await w.field("notes", "Tomorrow")).dirty, true);
  assert.equal((await w.back()).searchValue, "keys");
  await w.action("todo.edit", row.id);
  await w.field("notes", "This afternoon");
  assert.equal((await w.submit()).title, "Todos");
  const reopened = await w.mount("list", { primary_action: "Toggle Complete" });
  assert.equal(rows(reopened)[0].subtitle, "This afternoon");
  assert.equal(rows(reopened)[0].primaryAction.id, "todo.toggle");
  assert.equal(rows(reopened)[0].openAction.id, "todo.edit");
  assert.equal(listField(await w.mount("add")).value, data.defaultListId);
});

test("manages empty lists, validates names and remembers the new default", async t => {
  const w = await worker(t, []);
  assert.ok((await w.mount()).actions.some(a => a.id === "lists.manage"));
  await w.action("lists.manage");
  await w.action("lists.new");
  for (const name of ["  ", " work "]) {
    await w.field("name", name);
    assert.ok((await w.submit()).errors.name);
  }
  await w.field("name", " Garden ");
  const garden = rows(await w.submit()).find(row => row.title === "Garden");
  assert.equal(garden.meta, "0 tasks");
  await w.action("lists.default", garden.id);
  await w.action("lists.delete", garden.id, true);
  assert.equal(listField(await w.mount("add")).value, garden.id);
  assert.ok(w.saved().lists.some(list => list.id === garden.id));
});

test("renames in place, preselects the filter and moves all tasks only on confirmed deletion", async t => {
  const w = await worker(t);
  await w.mount();
  const { lists, defaultListId } = w.saved();
  const { id } = lists.find(l => l.name === "Travel");
  await w.event({ type: "filter_change", value: "list:" + id });
  await w.action("lists.manage");
  await w.action("lists.rename", id);
  await w.field("name", "Trips");
  await w.submit();
  assert.equal((await w.back()).filter.label, "Trips");
  assert.equal(listField(await w.action("todo.new")).value, id);
  await w.back();
  const trips = rows(await w.action("lists.manage")).find(row => row.id === id);
  assert.match(trips.actions.find(a => a.id === "lists.delete").confirmation.description, /2 tasks.*Inbox/);
  await w.action("lists.delete", id);
  assert.equal(w.saved().todos[0].listId, id);
  await w.action("lists.delete", id, true);
  assert.equal((await w.back()).filter.value, "all");
  await w.mount();
  const saved = w.saved();
  assert.equal(saved.lists.some(l => l.id === id), false);
  assert.deepEqual(saved.todos.map(task => task.listId), [defaultListId, defaultListId]);
  assert.equal(saved.todos[1].completedAt, 123);
  assert.equal(saved.todos[1].completed, true);
});
