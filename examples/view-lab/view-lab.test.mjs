import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { validMessage } from "@x21labs/beam-plugin-sdk";
import { unzipSync } from "fflate";

const files = unzipSync(readFileSync(new URL("./view-lab.beam-plugin", import.meta.url)));
const manifest = JSON.parse(new TextDecoder().decode(files["manifest.json"]));
const worker = new TextDecoder().decode(files[manifest.entry]);
const views = ["chat", "transform", "grid", "calendar", "table", "viewControls"];

// Exercise the actual archive. Advance the chat timer one word at a time.
async function open(commandId, argument) {
  let tick;
  const messages = [];
  const scope = {
    postMessage: message => messages.push(structuredClone(message)),
    setInterval(callback) { tick = callback; return 1; },
    clearInterval() { tick = undefined; },
  };
  runInNewContext(worker, scope);
  assert.equal(messages.shift().type, "ready");

  function read() {
    const reply = messages.shift();
    assert.equal(reply.type, "render", reply.message);
    assert.ok(validMessage(reply), commandId);
    return reply.view;
  }
  async function send(data) {
    scope.onmessage({ data });
    await new Promise(resolve => setImmediate(resolve));
    return read();
  }
  const view = await send({ type: "mount", commandId, argument, preferences: {}, capabilities: views });
  return { view, event: event => send({ type: "event", event }), nextWord: () => {
    if (!tick) return;
    tick();
    return read();
  } };
}

test("all six subcommands open their declared views", async () => {
  const { alias, subcommands } = manifest.aliasGroup;
  assert.equal(alias, "vl");
  assert.equal(manifest.commands.length, 6);
  assert.deepEqual(manifest.permissions, []);
  for (const command of manifest.commands) {
    assert.ok(!command.alias && subcommands[command.id].length);
    assert.equal((await open(command.id)).view.kind, command.id === "translator" ? "transform" : command.id);
  }
});

test("chat streams into one message and stops on demand", async () => {
  const { view, event, nextWord } = await open("chat");
  assert.equal(view.kind, "chat");
  const started = await event({ type: "chat_submit", value: "Hello" });
  const first = nextWord().messages[1];
  const second = nextWord().messages[1];
  assert.equal(first.id, second.id);
  assert.ok(second.body.length > first.body.length);
  const stopped = await event({ type: "action", actionId: started.stopAction.id });
  assert.equal(stopped.stopAction, undefined);
  assert.equal(nextWord(), undefined);
});

test("translator swaps a translated phrase and honors both selectors", async () => {
  const { view, event } = await open("translator", "Good morning");
  assert.equal(view.kind, "transform");
  assert.equal(view.result.body, "早上好");
  const swapped = await event({ type: "action", actionId: "swap" });
  assert.equal(swapped.value, "早上好");
  assert.equal(swapped.result.body, "Good morning");
  await event({ type: "control_change", controlId: "source", value: "en" });
  await event({ type: "control_change", controlId: "target", value: "zh" });
  assert.equal((await event({ type: "transform_change", value: "Hello" })).result.body, "你好");
});

test("transform changes case without replacing the input", async () => {
  const { view, event } = await open("transform", "Mixed");
  assert.equal(view.result.body, "MIXED");
  const lower = await event({ type: "control_change", controlId: "mode", value: "lower" });
  assert.equal(lower.value, "Mixed");
  assert.equal(lower.result.body, "mixed");
});

test("grid filtering retains item IDs", async () => {
  const { view, event } = await open("grid");
  const moon = view.sections[0].items.find(item => item.title === "Moon");
  const filtered = await event({ type: "search_change", value: "moon" });
  assert.deepEqual(filtered.sections[0].items, [moon]);
});

test("calendar selection leaves sample events on their original date", async () => {
  const { view, event } = await open("calendar");
  const changed = await event({ type: "date_change", value: "2028-02-29" });
  assert.equal(changed.date, "2028-02-29");
  assert.equal(view.events.length, 3);
  assert.ok(changed.events.every(event => event.date === view.date));
});

test("table supplies two pages of sortable data", async () => {
  const { view } = await open("table");
  assert.equal(view.rows.length, 2 * view.pageSize);
  assert.ok(view.rows.every(row => Number.isFinite(row.cells.count) && row.trend.length));
});
