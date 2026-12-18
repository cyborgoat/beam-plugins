import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { unzipSync } from "fflate";
import { validMessage } from "@x21labs/beam-plugin-sdk";

const files = unzipSync(readFileSync(new URL("./views.beam-plugin", import.meta.url)));
const manifest = JSON.parse(Buffer.from(files["manifest.json"]).toString());
async function open(commandId, capabilities = []) {
  assert.ok(manifest.commands.some(command => command.id === commandId));
  const messages = [];
  const scope = { postMessage: message => messages.push(message) };
  runInNewContext(Buffer.from(files[manifest.entry]).toString(), scope);
  assert.equal(messages.shift().type, "ready");
  async function send(message) {
    scope.onmessage({ data: message });
    await new Promise(resolve => setImmediate(resolve));
    const reply = messages.shift();
    assert.equal(reply.type, "render", reply.message);
    assert.ok(validMessage(reply));
    return reply.view;
  }
  const view = await send({ type: "mount", commandId, preferences: {}, capabilities });
  return { view, event: event => send({ type: "event", event }) };
}

test("list actions follow the selected ID across filters", async () => {
  const { view, event } = await open("list");
  assert.equal(view.sections.length, 2);
  await event({ type: "action", actionId: "save", itemId: "island" });
  const result = await event({ type: "search_change", value: "island" });
  assert.equal(result.sections[0].items[0].meta, "Saved");
  assert.equal((await event({ type: "filter_change", filterId: "genre", value: "Classics" })).sections.length, 0);
});

test("form rejects a blank title and previews edits", async () => {
  const { event } = await open("form");
  const submit = { type: "form_submit", actionId: "preview" };
  assert.ok((await event(submit)).errors.title);
  for (const [fieldId, value] of Object.entries({ title: "The Secret Garden", genre: "Classics", favorite: "Yes" })) {
    await event({ type: "form_change", fieldId, value });
  }
  assert.equal((await event(submit)).notice, "★ The Secret Garden · Classics");
});

test("detail toggles with a plain text fallback", async () => {
  for (const capabilities of [[], ["markdown"]]) {
    const { view, event } = await open("detail", capabilities);
    const toggle = { type: "action", actionId: view.primaryAction.id };
    assert.equal((await event(toggle)).bodyFormat, capabilities.length ? "markdown" : "text");
    assert.equal((await event(toggle)).body, view.body);
  }
});
