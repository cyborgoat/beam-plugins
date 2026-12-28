import test from "node:test";
import assert from "node:assert/strict";
import { rebaseMarkdownImages } from "./src/draft.ts";
import { tools, mentionItems } from "./src/tools.ts";

const ctx = {
  workspace: async (req) => {
    if (req.kind === "search")
      return {
        workspace: "book",
        folders: ["", "Work"],
        items: [{ id: "a", path: "Work/N.md", modified: 0 }],
      };
    if (req.kind === "read_document") return { body: "private", revision: "r1", tags: ["a"] };
    if (req.kind === "inspect_folder") return { items: ["Work/N.md"], revision: "r2" };
    assert.fail("Unexpected request " + req.kind);
  },
};

test("notes offer revision-bound changes and disclose content only on read", async () => {
  assert.doesNotMatch(JSON.stringify(await tools.search_notes.execute({}, ctx)), /private/);
  const { data } = await tools.read_note.execute({ id: "a" }, ctx);
  assert.equal(data.body, "private");
  const { change } = await tools.update_note.execute({ id: "a", append: "next", folder: "" }, ctx);
  assert.deepEqual(change.review.sections, [
    { kind: "fields", fields: [{ label: "Path", previous: "Work/N.md", value: "N.md", color: undefined }] },
    { kind: "text", title: "Content", previous: "private", value: "private\n\nnext" },
  ]);
  assert.equal(change.effect.revision, "r1");
  assert.equal(change.effect.body, "private\n\nnext");
  assert.deepEqual(change.effect.tags, ["a"]);
  const trash = await tools.trash_folder.execute({ folder: "Work" }, ctx);
  assert.match(trash.change.detail, /Work\/N.md/);
  assert.deepEqual(trash.change.review.sections[0].items, [{ label: "Work/N.md" }]);
  assert.equal(trash.change.effect.revision, "r2");
  await assert.rejects(tools.trash_folder.execute({ folder: "" }, ctx));
  await assert.rejects(tools.create_note.execute({ title: "../bad", body: "" }, ctx));
});

test("mention suggestions distinguish groups without reading note contents", async () => {
  assert.deepEqual(await mentionItems({query:"Work N"}, ctx), [{id:"a",title:"N",detail:"Work"}]);
  assert.deepEqual(await mentionItems({query:"",ids:["missing"]}, ctx), []);
});

test("single-note moves show the updated image link before AI review", { skip: !rebaseMarkdownImages }, async () => {
  const { change } = await tools.update_note.execute({ id: "a", folder: "" }, {
    workspace: req => req.kind === "read_document"
      ? { body: "![map](../assets/map.png)", revision: "v1", tags: [] } : ctx.workspace(req),
  });
  assert.equal(change.effect.body, "![map](assets/map.png)");
  assert.equal(change.review.sections.find(s => s.kind === "text").value, change.effect.body);
});
