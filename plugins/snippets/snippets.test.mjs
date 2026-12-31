import assert from "node:assert/strict";
import test from "node:test";
import { validMessage } from "@x21labs/beam-plugin-sdk";

async function snippets(t, overrides = {}, preferences = {}) {
  let item = { version: 1, id: "snippet-a", title: "Greeting", body: "Hello", format: "Text",
    category: "Work", pinned: false, tags: "legacy-only", language: "", ...overrides };
  const calls = [];
  let view;
  const send = data => globalThis.onmessage({ data });
  globalThis.postMessage = message => {
    if (message.type === "render") {
      assert.ok(validMessage(message));
      view = message.view;
    } else if (message.type === "rpc") {
      let value;
      if (message.method === "storage.list") value = ["started-v1", item.id];
      if (message.method === "storage.get") value = JSON.stringify(item);
      if (message.method === "storage.set") item = JSON.parse(message.params.value);
      if (!message.method.startsWith("storage.")) calls.push([message.method, message.params]);
      send({ type: "rpc_result", id: message.id, ok: true, value });
    }
  };
  t.after(() => { delete globalThis.postMessage; delete globalThis.onmessage; });
  await import("./src/index.ts?test=" + encodeURIComponent(t.name));
  async function update(event) {
    view = undefined;
    send(event ? { type: "event", event } : { type: "mount", commandId: "list", preferences });
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(view);
    return view;
  }
  return { update, calls, get item() { return item; } };
}

test("an older code snippet opens with editable defaults and validates before leaving", async t => {
  const w = await snippets(t, { format: "Code", language: undefined, category: undefined });
  const row = (await w.update()).sections[0].items[0];
  assert.equal(row.actions[0].id, "copy");
  assert.equal(row.openAction.id, "snippet.edit");
  assert.equal(row.trailingAction.id, "pin");
  const edit = await w.update({ type: "action", actionId: row.openAction.id, itemId: w.item.id });
  assert.ok(edit.confirmLeave);
  assert.equal(edit.dirty, false);
  for (const id of ["language", "category"]) assert.equal(edit.fields.find(f => f.id === id).value, "");
  assert.ok(edit.fields.find(f => f.id === "body").rows >= 10);
  await w.update({ type: "form_change", fieldId: "title", value: "" });
  const invalid = await w.update({ type: "form_submit", actionId: "save" });
  assert.ok(invalid.dirty && invalid.notice);
  assert.equal(w.item.title, "Greeting");
});

test("legacy tags stay stored but aren't searchable, displayed or editable", async t => {
  const worker = await snippets(t);
  const { update, item } = worker;
  const list = await update();
  assert.equal(list.preview.detail.metadataStyle, "inline");
  assert.ok(!list.sections[0].items[0].actions.some(a => a.id === "view"));
  assert.doesNotMatch(JSON.stringify(list), /legacy-only/);
  assert.equal((await update({ type: "search_change", value: "legacy-only" })).sections.length, 0);
  assert.equal((await update({ type: "search_change", value: "work" })).sections.length, 1);
  const form = await update({ type: "action", actionId: "snippet.edit", itemId: item.id });
  assert.ok(!form.fields.some(f => f.id === "tags"));
  await update({ type: "form_change", fieldId: "title", value: "Welcome" });
  await update({ type: "form_submit", actionId: "save" });
  assert.equal(worker.item.title, "Welcome");
  assert.equal(worker.item.tags, "legacy-only");
});

test("repeated copies keep the filtered list open even with an old hide preference", async t => {
  const { update, item, calls } = await snippets(t, {}, { hide_after_copy: "true" });
  await update();
  await update({ type: "search_change", value: "greet" });
  const list = await update({ type: "filter_change", value: "group:Work" });
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(await update({ type: "action", actionId: "copy", itemId: item.id }), list);
    assert.deepEqual(calls.splice(0), [
      ["clipboard.copy", { text: "Hello", hide: false }],
      ["toast.show", { message: "Copied" }],
    ]);
  }
});

test("copying a filled template returns to its detail view", async t => {
  const { update, item, calls } = await snippets(t, { format: "Template", body: "Hi {name}" }, { side_preview: "false" });
  assert.ok((await update()).sections[0].items[0].actions.some(a => a.id === "view"));
  const detail = await update({ type: "action", actionId: "view", itemId: item.id });
  assert.equal((await update({ type: "action", actionId: "copy" })).kind, "form");
  await update({ type: "form_change", fieldId: "name", value: "Alex" });
  assert.deepEqual(await update({ type: "form_submit", actionId: "copy" }), detail);
  assert.deepEqual(calls, [
    ["clipboard.copy", { text: "Hi Alex", hide: false }],
    ["toast.show", { message: "Copied" }],
  ]);
});
