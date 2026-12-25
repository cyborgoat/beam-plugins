import test from "node:test";
import assert from "node:assert/strict";
import { formats } from "./src/colors.ts";

test("converts opaque colors and rejects invalid channels", () => {
  assert.equal(formats("#0F766E").RGB, "rgb(15, 118, 110)");
  assert.equal(formats("hsl(-120, 100%, 50%)").HEX, "#0000FF");
  assert.equal(formats("#fff").HSL, "hsl(0, 0%, 100%)");
  assert.equal(formats("rgb(256, 0, 0)"), undefined);
  assert.equal(formats("hsl(30 70% 101%)"), undefined);
  for (const hex of ["#FFFFFF", "#000000", "#18345E", "#A609E3"]) {
    assert.equal(formats(formats(hex).HSL).HEX, hex);
  }
});

test("HEX capitalization preserves the other output formats", () => {
  const values = formats("rgb(255, 0, 171)");
  assert.deepEqual(formats("#FF00AB", true), { ...values, HEX: "#ff00ab" });
  assert.equal(formats("#fe00"), undefined);
});

test("launch text never replaces the configured color, even on older hosts", async t => {
  let view, copied;
  globalThis.postMessage = message => {
    if (message.type === "render") view = message.view;
    if (message.type === "rpc") {
      if (message.method === "clipboard.copy") copied = message.params.text;
      globalThis.onmessage({ data: { type: "rpc_result", id: message.id, ok: true } });
    }
  };
  t.after(() => { delete globalThis.postMessage; delete globalThis.onmessage; });
  await import("./src/index.ts");
  const send = async data => {
    view = undefined;
    globalThis.onmessage({ data });
    await new Promise(resolve => setImmediate(resolve));
    return view;
  };
  for (const argument of [undefined, "pi", "picker", "#fff"]) {
    const form = await send({ type: "mount", commandId: "open", capabilities: ["screenColor"], argument, preferences: { start_color: "#abc" } });
    assert.equal(form.canGoBack, false);
    assert.equal(form.fields[0].value, "#AABBCC");
    assert.equal(form.fields[1].value, "#AABBCC");
    assert.equal(form.errors, undefined);
  }
  const edit = value => send({ type: "event", event: { type: "form_change", fieldId: "input", value } });
  const invalid = await edit("pi");
  assert.ok(invalid.errors.input);
  assert.equal(invalid.submitActionId, "sample");
  assert.deepEqual(invalid.actions.map(a => a.id), ["sample"]);
  assert.equal((await edit("#fff")).fields[1].value, "#FFFFFF");
  const pick = await send({ type: "mount", commandId: "pick", capabilities: ["screenColor"], preferences: { default_format: "RGB" } });
  assert.equal(pick.fields[0].pickColor.launchCommand, "pick");
  assert.equal(pick.submitLabel, "Copy RGB");
  assert.deepEqual(pick.actions.map(a => a.id), ["sample", "HEX", "HSL"]);
  const sample = payload => send({ type: "event", event: { type: "action", actionId: "sample", payload } });
  assert.equal((await sample(null)).fields[0].value, "#0F766E");
  assert.equal(copied, undefined);
  assert.equal((await sample("#FF00AB")).fields[0].value, "#FF00AB");
  assert.equal(copied, "rgb(255, 0, 171)");
});
