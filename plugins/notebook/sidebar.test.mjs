import test from "node:test";
import assert from "node:assert/strict";
import { inFolder, mergeNote, rebaseMarkdownImages } from "./src/draft.ts";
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
    workspace: { move: (...args) => calls.push(args), markdown: { read: () => ({ revision: "r1", body: "No links" }) } },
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

test("asset-only folders stay out of the tree without hiding notes", () => {
  const data = { workspace: "w", folders: ["", "assets", "assets/images"], items: [] };
  assert.deepEqual(fileSidebar(data).sections[0].items, []);
  const note = { id: "note", path: "assets/images/README.md" };
  const tree = fileSidebar({ ...data, items: [note] });
  assert.equal(tree.sections[0].items[0].children[0].children[0].title, "README.md");
});

test("a move rebases image paths on disk and preserves unsaved edits in their tab",
  { skip: !rebaseMarkdownImages }, async () => {
    const data = { workspace: "w", folders: ["", "Team"], items: [{id: "n", path: "Design.md", revision: "a"}] };
    const doc = { body: "![A](assets/a.png)", tags: ["one"], revision: "a" };
    let update;
    const ctx = { workspace: { markdown: { read: () => doc, update: (...args) => { update = args; } } } };
    await handleSidebar({type: "sidebar_drop", itemId: "n", targetId: "group:Team"}, data, ctx);
    const body = "![A](../assets/a.png)";
    assert.deepEqual(update, ["n", "a", { workspace: "w", folder: "Team", title: "Design.md", tags: ["one"], body }]);
    const original = { ...doc, folder: "", title: "Design", tags: "one," };
    const local = { ...original, body: doc.body + " plus text" };
    const saved = { ...original, folder: "Team", body, revision: "b" };
    const merged = mergeNote(original, local, saved);
    assert.equal(merged.conflict, false);
    assert.equal(merged.draft.body, body + " plus text");
    assert.equal(merged.draft.folder, "Team");
    assert.equal(inFolder(merged.draft, "").body, local.body);
    assert.equal(mergeNote(original, local, { ...saved, body: body + " disk edit" }).conflict, true);
  });
