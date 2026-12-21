import test from "node:test";
import assert from "node:assert/strict";

test("a draft survives detaching, repeated saves, a rename and an external edit", async t => {
  const messages = [];
  let item, doc, writes = 0;
  const send = data => globalThis.onmessage({ data });
  globalThis.postMessage = message => {
    if (message.type !== "rpc") return messages.push(message);
    let value = [];
    if (message.method === "notes.request") {
      const r = JSON.parse(message.params.request);
      if (r.kind === "search") value = { notebook: "test", items: item ? [item] : [], folders: ["", "Work"], watching: true };
      else if (r.kind === "read_document") value = doc;
      else {
        assert.equal(r.kind, writes ? "update_document" : "create_document");
        if (writes) assert.equal(r.revision, doc.revision);
        doc = { body: r.body, tags: r.tags, header: "", revision: String(++writes) };
        item = { id: String(writes), path: "Work/" + r.title, modified: 1, tags: r.tags };
        value = item.id;
      }
      value = JSON.stringify(value);
    } else assert.equal(message.method, "storage.list");
    send({ type: "rpc_result", id: message.id, ok: true, value });
  };
  t.after(() => { delete globalThis.postMessage; delete globalThis.onmessage; });
  await import("./src/index.ts");
  const mount = { type: "mount", commandId: "new", preferences: {}, capabilities: ["standaloneWindow"] };
  const event = event => send({ type: "event", event });
  const field = (fieldId, value) => event({ type: "form_change", fieldId, value });
  const last = async () => {
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(messages.at(-1).type, "render", messages.at(-1).message);
    return messages.at(-1).view;
  };
  send(mount);
  assert.equal((await last()).preferredHeight, 820);
  field("title", "First");
  field("folder", "Work");
  field("tags", "planning,");
  field("body", "Final keystroke");
  send({ type: "checkpoint", id: 1, exportState: true });
  await new Promise(resolve => setImmediate(resolve));
  const snapshot = messages.at(-1).snapshot;
  assert.ok(snapshot);
  send({ ...mount, presentation: "tab", snapshot });
  assert.equal((await last()).tab.dirty, true);
  event({ type: "form_submit", actionId: "save" });
  assert.equal((await last()).tab.documentId, "test/1");
  assert.equal(doc.body, "Final keystroke");
  assert.deepEqual(doc.tags, ["planning"]);
  field("title", "Second");
  event({ type: "tab_save" });
  assert.deepEqual((await last()).tab, { title: "Second", dirty: false, documentId: "test/2" });
  field("body", "My edits");
  doc = { ...doc, revision: "external", body: "External edits" };
  event({ type: "notes_change" });
  const conflict = await last();
  assert.equal(conflict.tab.dirty, true);
  assert.equal(conflict.fields.find(f => f.id === "body").value, "My edits");
  assert.equal(conflict.submitLabel, "Save a Copy");
  event({ type: "agent_data_change" });
  const refreshed = await last();
  assert.equal(refreshed.fields.find(f => f.id === "body").value, "My edits");
  assert.equal(refreshed.submitLabel, "Save a Copy");
  event({ type: "agent_data_change", documents: { "2": null } });
  assert.equal((await last()).fields.find(f => f.id === "body").value, "My edits");
  send({ ...mount, commandId: "list", presentation: "picker", openDocuments: ["test/2"] });
  assert.equal((await last()).sections[0].items[0].accessories[0].text, "Open");
  send({ ...mount, capabilities: [] });
  assert.equal((await last()).tab, undefined);

  // Keep one launcher worker open through a sequence of committed edits.
  item = undefined;
  send({ ...mount, commandId: "list", presentation: "inline" });
  assert.equal((await last()).sections.length, 0);
  item = { id: "3", path: "Work/New.md", modified: 3 };
  doc = { body: "Created", header: "", tags: [], revision: "3" };
  event({ type: "agent_data_change" });
  assert.equal((await last()).sections[0].items[0].title, "New");
  event({ type: "selection_change", itemId: "3" });
  assert.equal((await last()).preview.detail.body, "Created");
  doc = { ...doc, body: "Edited", revision: "4" };
  event({ type: "agent_data_change", documents: { "3": "3" } });
  assert.equal((await last()).preview.detail.body, "Edited");
  event({ type: "action", actionId: "note.edit", itemId: "3" });
  assert.equal((await last()).kind, "form");
  item = { ...item, id: "4", path: "Moved.md" };
  event({ type: "agent_data_change", documents: { "3": "4" } });
  const moved = await last();
  assert.equal(moved.tab.documentId, "test/4");
  assert.equal(moved.fields.find(f => f.id === "title").value, "Moved");
  item = undefined;
  event({ type: "agent_data_change", documents: { "4": null } });
  const empty = await last();
  assert.equal(empty.kind, "list");
  assert.equal(empty.sections.length, 0);
  assert.equal(empty.preview, undefined);
});
