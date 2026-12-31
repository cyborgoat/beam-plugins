import test from "node:test";
import assert from "node:assert/strict";
import { tools, mentionItems, mentionBrowser } from "./src/tools.ts";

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

test("single-note moves show the updated image link before AI review", async () => {
  const { change } = await tools.update_note.execute({ id: "a", folder: "" }, {
    workspace: req => req.kind === "read_document"
      ? { body: "![map](../assets/map.png)", revision: "v1", tags: [] } : ctx.workspace(req),
  });
  assert.equal(change.effect.body, "![map](assets/map.png)");
  assert.equal(change.review.sections.find(s => s.kind === "text").value, change.effect.body);
});

test("folder browsing, verification and recursive search stay in the chosen workspace and subtree", async () => {
  const book = {
    workspace: "book", folders: ["", "Work", "Work/Design", "Workshop", "Workshop/Design", "Empty"],
    items: [
      { id: "a", path: "Work/N.md", modified: 1 },
      { id: "b", path: "Workshop/Design/Other.md", modified: 1, tags: ["hidden"] },
      ...Array.from({length: 26}, (_, i) => ({id: String(i), path: "Work/Design/" + i + ".md", modified: 1})),
    ],
  };
  const context = { workspace(req) { assert.equal(req.kind, "search"); return book; } };
  const browse = props => mentionBrowser.page({ query: "", limit: 7, view: "folders", ...props }, context);
  const [empty, work, sibling] = (await browse({})).items.sort((a,b) => a.title.localeCompare(b.title));
  assert.equal(empty.detail, "0 notes");
  assert.equal(work.detail, "27 notes");
  assert.equal(sibling.detail, "1 note");
  assert.equal(work.kind, "folder");
  const children = await browse({ view: "children", parentId: work.id });
  assert.deepEqual(children.items.map(i => i.title), ["Work/Design", "N"]);
  assert.deepEqual((await browse({ query: "design" })).items.map(i => i.title), ["Work/Design", "Workshop/Design"]);
  const verify = () => mentionItems({ query: "", ids: [work.id, "a"] }, context);
  assert.deepEqual((await verify()).map(i => i.id), [work.id, "a"]);
  const search = cursor => tools.search_notes.execute({ id: work.id, cursor }, context);
  const { data } = await search("0");
  assert.equal(data.total, 27);
  assert.equal(data.notes.length, 25);
  assert.equal((await search(data.nextCursor)).data.notes.length, 2);
  assert.doesNotMatch(JSON.stringify(data), /Workshop|hidden/);
  book.workspace = "new";
  assert.equal((await verify()).some(i => i.kind === "folder"), false);
  await assert.rejects(search("0"), /unavailable/);
  book.workspace = "book";
  book.folders.splice(1, 1);
  await assert.rejects(browse({ view: "children", parentId: work.id }), /unavailable/);
});
