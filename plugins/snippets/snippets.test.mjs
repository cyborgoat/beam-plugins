import assert from "node:assert/strict";
import test from "node:test";
import { validMessage } from "@x21labs/beam-plugin-sdk";

test("legacy tags stay stored but aren't searchable, displayed or editable", async t => {
  let item = { version: 1, id: "snippet-a", title: "Greeting", body: "Hello", format: "Text",
    category: "Work", pinned: false, tags: "legacy-only", language: "" };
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
      send({ type: "rpc_result", id: message.id, ok: true, value });
    }
  };
  t.after(() => { delete globalThis.postMessage; delete globalThis.onmessage; });
  await import("./src/index.ts");
  async function update(event) {
    view = undefined;
    send(event ? { type: "event", event } : { type: "mount", commandId: "list", preferences: {} });
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(view);
    return view;
  }
  const list = await update();
  assert.equal(list.preview.detail.metadataStyle, "inline");
  assert.doesNotMatch(JSON.stringify(list), /legacy-only/);
  assert.equal((await update({ type: "search_change", value: "legacy-only" })).sections.length, 0);
  assert.equal((await update({ type: "search_change", value: "work" })).sections.length, 1);
  const form = await update({ type: "action", actionId: "snippet.edit", itemId: item.id });
  assert.ok(!form.fields.some(f => f.id === "tags"));
  await update({ type: "form_change", fieldId: "title", value: "Welcome" });
  await update({ type: "form_submit", actionId: "save" });
  assert.equal(item.title, "Welcome");
  assert.equal(item.tags, "legacy-only");
});
