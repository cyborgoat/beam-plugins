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
  let view;
  globalThis.postMessage = message => {
    if (message.type === "render") view = message.view;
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
    const form = await send({ type: "mount", commandId: "open", argument, preferences: { start_color: "#abc" } });
    assert.equal(form.fields[0].value, "#AABBCC");
    assert.equal(form.fields[1].value, "#AABBCC");
    assert.equal(form.errors, undefined);
  }
  const edit = value => send({ type: "event", event: { type: "form_change", fieldId: "input", value } });
  assert.ok((await edit("pi")).errors.input);
  assert.equal((await edit("#fff")).fields[1].value, "#FFFFFF");
});
