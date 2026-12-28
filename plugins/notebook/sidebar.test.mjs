import test from "node:test";
import assert from "node:assert/strict";
import { fileSidebar, handleSidebar } from "./src/sidebar.ts";

test("the plugin owns the hierarchy, tab arguments and revision-bound moves", async () => {
  const files = { workspace: "w", folders: ["", "Team"], items: [{ id: "doc", path: "Plan.md", revision: "r1" }] };
  const tree = fileSidebar(files, "doc");
  assert.equal(fileSidebar(files, "doc"), tree);
  const [group, file] = tree.sections[0].items;
  assert.equal(group.title, "Team");
  assert.equal(group.previewTab, undefined);
  assert.equal(file.documentId, "doc");
  assert.equal(file.previewTab, true);
  const calls = [];
  const ctx = {
    tabs: { create: (arg) => calls.push(JSON.parse(arg)), open: (id) => calls.push(id) },
    workspace: { move: (...args) => calls.push(args) },
  };
  await handleSidebar({ type: "sidebar_action", actionId: "new", itemId: "group:Team" }, files, ctx);
  await handleSidebar({ type: "sidebar_select", itemId: "doc" }, files, ctx);
  await handleSidebar({ type: "sidebar_drop", itemId: "doc", targetId: "group:Team" }, files, ctx);
  assert.deepEqual(calls, [
    { workspace: "w", folder: "Team" },
    "doc",
    ["doc", "r1", { workspace: "w", folder: "Team" }],
  ]);
  await assert.rejects(handleSidebar({ type: "sidebar_drop", itemId: "doc", targetId: "group:gone" }, files, ctx));
});
