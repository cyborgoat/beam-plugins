import test from "node:test";
import assert from "node:assert/strict";
import manifest from "./manifest.json" with { type: "json" };

test("capture is limited to the bar and four direct, argument-free modes", () => {
  assert.deepEqual(
    manifest.commands.map((c) => c.capture),
    ["bar", "display", "area", "gif-display", "gif-area"],
  );
  assert.deepEqual(manifest.captureSettings.actions, manifest.commands.slice(1).map(c => c.capture));
  assert.ok(manifest.commands.every((c) => c.acceptsArgument === false));
  assert.deepEqual(manifest.permissions, ["screen:capture"]);
  assert.ok(!manifest.tools && !manifest.widgets);
});

test("capture shortcuts require a format before the target", () => {
  assert.equal(manifest.aliasGroup.alias, "cap");
  const shortcuts = Object.fromEntries(manifest.commands.map(({ id, capture }) => [
    capture, [...(manifest.aliasGroup.subcommands[id] ?? []), ...(manifest.subcommandPaths[id] ?? [])],
  ]));
  assert.deepEqual(shortcuts, {
    bar: ["show"],
    display: ["screenshot display", "screenshot full"],
    area: ["screenshot region", "screenshot area"],
    "gif-display": ["gif display", "gif full"],
    "gif-area": ["gif region", "gif area"],
  });
});
