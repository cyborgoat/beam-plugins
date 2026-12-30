import test from "node:test";
import assert from "node:assert/strict";
import { inFolder, mergeNote } from "./src/draft.ts";
import { fileSidebar, handleSidebar } from "./src/sidebar.ts";

test("the sidebar creates a saved note before opening it and binds moves to revisions", async () => {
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
    tabs: { open: (id) => calls.push(id) },
    workspace: {
      move: (...args) => calls.push(args),
      markdown: {
        read: () => ({ revision: "r1", body: "No links" }),
        async create(input) {
          if (input.title === "Plan.md") throw Error("Already exists");
          calls.push(input);
          return "saved-" + input.title;
        },
      },
    },
  };
  const create = { type: "sidebar_action", actionId: "new", itemId: "group:Team" };
  assert.equal(group.actions.find(a => a.id === "new").prompt, "Note title");
  await assert.rejects(handleSidebar({ ...create, value: "UI/UX" }, files, ctx), /note title/);
  await assert.rejects(handleSidebar({ ...create, value: " " }, files, ctx), /note title/);
  const root = { type: "sidebar_action", actionId: "new" };
  await assert.rejects(handleSidebar({ ...root, value: "Plan.md" }, files, ctx), /Already exists/);
  await handleSidebar({ ...root, value: "Log.markdown" }, files, ctx);
  await handleSidebar({ ...create, value: " Brief " }, files, ctx);
  await handleSidebar({ type: "sidebar_select", itemId: "doc" }, files, ctx);
  await handleSidebar({ type: "sidebar_drop", itemId: "doc", targetId: "group:Team" }, files, ctx);
  assert.deepEqual(calls, [
    { workspace: "w", folder: "", title: "Log.markdown", tags: [], body: "" },
    "saved-Log.markdown",
    { workspace: "w", folder: "Team", title: "Brief.md", tags: [], body: "" },
    "saved-Brief.md",
    "doc",
    ["doc", "r1", { workspace: "w", folder: "Team" }],
  ]);
  await assert.rejects(handleSidebar({ type: "sidebar_drop", itemId: "doc", targetId: "group:gone" }, files, ctx));
});

test("trash requires confirmation for the exact saved row and revision", async () => {
  const file = { id: "doc", path: "Team/Plan.md", revision: "r1" };
  const data = { workspace: "w", folders: ["", "Team"], items: [file] };
  const row = tree => tree.sections[0].items[0].children[0];
  assert.ok(!row(fileSidebar(data)).actions.some(a => a.id === "trash"));
  const tree = fileSidebar(data, "other", undefined, true);
  assert.equal(tree.workspaceFiles.trashAttachments, true);
  const trash = row(tree).actions.at(-1);
  assert.equal(trash.id, "trash");
  assert.equal(trash.style, "destructive");
  assert.equal(trash.confirmation.description, file.path);
  const calls = [];
  const ctx = { workspace: { trash: (...args) => calls.push(args) } };
  const event = { type: "sidebar_action", actionId: trash.id, itemId: file.id, value: trash.confirmation.value };
  await handleSidebar(event, data, ctx);
  await assert.rejects(handleSidebar({ ...event, confirmed: true, value: "stale" }, data, ctx));
  await assert.rejects(handleSidebar({ ...event, confirmed: true, itemId: "gone" }, data, ctx));
  assert.deepEqual(calls, []);
  await handleSidebar({ ...event, confirmed: true }, data, ctx);
  assert.deepEqual(calls, [["doc", "r1"]]);
});

test("a file that cannot be edited can still be moved by its listing revision", async () => {
  const file = { id: "raw", path: "Archive.md", problem: "Unsupported encoding", revision: "stat:123" };
  const data = { workspace: "w", folders: ["", "Team"], items: [file] };
  const row = fileSidebar(data).sections[0].items.find(item => item.id === file.id);
  assert.equal(row.draggable, true);
  assert.ok(row.actions.some(action => action.id === "move"));
  let moved;
  await handleSidebar({ type: "sidebar_drop", itemId: file.id, targetId: "group:Team" }, data, {
    workspace: { move: (...args) => { moved = args; } },
  });
  assert.deepEqual(moved, ["raw", file.revision, { workspace: "w", folder: "Team" }]);
});

test("the Files tree binds every real folder and opts into host-managed attachments and drops", () => {
  const data = { workspace: "w", folders: ["", "assets", "assets/images"], items: [] };
  const sidebar = fileSidebar(data);
  assert.deepEqual(sidebar.workspaceFiles, { workspace: "w", sectionId: "files", acceptDrops: true, moveFolders: true, copyRelativePath: true, imageTabArgument: "image-preview" });
  const group = sidebar.sections[0].items[0];
  assert.equal(group.workspaceFolder, "assets");
  assert.equal(group.children[0].workspaceFolder, "assets/images");
  const note = { id: "note", path: "assets/images/README.md" };
  const tree = fileSidebar({ ...data, items: [note] });
  assert.equal(tree.sections[0].items[0].children[0].children[0].title, "README.md");
});

test("a move rebases image paths on disk and preserves unsaved edits in their tab", async () => {
  const data = { workspace: "w", folders: ["", "Team"], items: [{id: "n", path: "Design.md", revision: "a"}] };
  const doc = { body: "![A](a.png)", tags: ["one"], revision: "a" };
  let update;
  const ctx = { workspace: { markdown: { read: () => doc, update: (...args) => { update = args; } } } };
  await handleSidebar({type: "sidebar_drop", itemId: "n", targetId: "group:Team"}, data, ctx);
  const body = "![A](../a.png)";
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

test("rename uses the full filename and rejects stale or unsafe edits", async () => {
  const file = { id: "doc", path: "Design.v1.Markdown", revision: "stat:1", problem: "Unsupported encoding" };
  const data = { workspace: "w", folders: [""], items: [file] };
  const tree = fileSidebar(data, "other", undefined, true);
  const rename = tree.sections[0].items[0].actions.find(a => a.rename === "file");
  assert.equal(rename.promptValue, file.path);
  assert.equal(rename.workspaceRevision, file.revision);
  assert.ok(tree.workspaceFiles.renameAttachments);
  const calls = [];
  const ctx = { workspace: { rename: (...args) => calls.push(args) } };
  const run = value => handleSidebar({ type: "sidebar_action", actionId: rename.id, itemId: file.id, value }, data, ctx);
  await assert.rejects(run("../escape"));
  await assert.rejects(run(" "));
  await run("Design.v1.Markdown");
  await run("Design.v2.md");
  await run("Design.txt");
  file.revision = "stat:2";
  await assert.rejects(run("stale"));
  assert.deepEqual(calls, [["doc", "stat:1", "Design.v2.md"], ["doc", "stat:1", "Design.txt"]]);
});
