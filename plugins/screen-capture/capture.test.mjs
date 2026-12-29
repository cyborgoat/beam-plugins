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
