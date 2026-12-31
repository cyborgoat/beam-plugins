import test from "node:test";
import { validMessage } from "@x21labs/beam-plugin-sdk";
import assert from "node:assert/strict";
import { destination, linkFields } from "./src/links.ts";
import spec from "./manifest.json" with { type: "json" };

test("only expand one complete HTTP query value", () => {
  for (const url of ["file:///tmp/test","https://{query}.test","https://a.test/{query}","https://a.test?q={query}&b={query}","https://u:p@example.com"])
    assert.throws(() => destination(url));
  assert.equal(destination("https://example.com?q={query}", "a&b #"), "https://example.com?q=a%26b%20%23");
});

test("saved links and starter commands use the same metadata without query access", () => {
  assert.deepEqual(spec.permissions, ["storage", "open_url"]);
  const [item] = spec.registeredCommands.initial;
  const { url, prompt } = JSON.parse(item.data);
  assert.deepEqual(linkFields(url, prompt), {
    data: item.data, subtitle: item.subtitle, keywords: item.keywords, argumentPrompt: item.argumentPrompt,
  });
  assert.equal(linkFields(url, "Find").argumentPrompt, "Find");
  assert.equal(linkFields("https://example.com", "").argumentPrompt, undefined);
  assert.throws(() => linkFields("file:///tmp/test", ""));
});

test("Manage keeps older links editable alongside unreadable entries", async t => {
  const [first, second] = spec.registeredCommands.initial;
  const items = [{ ...first, data: JSON.stringify({ url: "https://example.com", extra: 1 }) },
    { ...second, data: "invalid" }];
  let last, saved;
  const send = data => globalThis.onmessage({ data });
  globalThis.postMessage = message => {
    if (message.type !== "rpc") { last = message; return; }
    assert.equal(message.method, "search.items");
    if (message.params.change) saved = JSON.parse(message.params.change).save;
    send({ type: "rpc_result", id: message.id, ok: true, value: items });
  };
  t.after(() => { delete globalThis.postMessage; delete globalThis.onmessage; });
  await import("./src/index.ts");
  async function update(event) {
    last = undefined;
    send(event ? { type: "event", event } : { type: "mount", commandId: "manage", preferences: {} });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(last?.type, "render", last?.message);
    assert.ok(validMessage(last));
    return last.view;
  }
  const list = await update();
  assert.equal(list.status.kind, "error");
  assert.equal(list.sections[0].items.length, 1);
  const row = list.sections[0].items[0];
  assert.equal(list.actions[0].keybinding, "mod+KeyN");
  assert.equal(row.openAction.keybinding, "mod+KeyE");
  assert.equal(row.trailingAction.id, "toggle");
  assert.equal(row.actions.find(a => a.id === "duplicate").keybinding, "mod+KeyD");
  assert.ok(row.actions.find(a => a.id === "delete").confirmation);
  const form = await update({ type: "action", actionId: "edit", itemId: first.id });
  assert.equal(form.actions.find(a => a.id === form.submitActionId).keybinding, "mod+KeyS");
  assert.equal(form.fields.find(f => f.id === "prompt").value, "");
  assert.equal(form.dirty, false);
  assert.equal(form.confirmLeave.cancelActionId, "cancel");
  assert.ok((await update({ type: "form_change", fieldId: "name", value: "Edited" })).dirty);
  await update({ type: "form_submit", actionId: "save" });
  assert.equal(saved.name, "Edited");
  assert.equal(JSON.parse(saved.data).extra, 1);
  assert.equal((await update({ type: "action", actionId: "add" })).errors, undefined);
});
