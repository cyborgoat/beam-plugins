import { folder as parentFolder, stem, groupName, rebaseMarkdownImages } from "./draft.ts";
import {
  workspaceFlagKey, parseTags, reviewField, toolReview, type WorkspaceEffect,
  type ReviewSection, type MentionItems, type ToolDefinition, type ToolField, type ToolReview,
} from "@x21labs/beam-plugin-sdk";

const text = { type: "string" } as const;
const folder = { ...text, description: "Relative group path as listed, empty for notebook root." };
const fields = { title: text, folder, body: text, tags: { type: "array", items: text } } satisfies Record<
  string,
  ToolField
>;
function valid(name: string) {
  if (!name || /^\.|\.$|[\\/:*?"<>|\x00-\x1f]/.test(name)) throw Error("Invalid name.");
  return name;
}
function tool(
  op: string,
  title: string,
  aliases: string[],
  description: string,
  properties: Record<string, ToolField>,
  required: string[],
  access: ToolDefinition["access"] = "write",
): ToolDefinition {
  return {
    title,
    aliases,
    progress: ({ search: "Searching notes", read: "Reading notes", create: "Creating {count} notes",
      update: "Updating {count} notes", duplicate: "Duplicating notes", pin: "Updating pins", trash: "Trashing notes",
      createFolder: "Creating folders", moveFolder: "Moving folders", trashFolder: "Trashing folders" } as Record<string,string>)[op],
    description,
    properties,
    required,
    access,
    async execute(args, ctx) {
      const str = (key: string) => String(args[key] ?? "").trim();
      const book = await ctx.workspace({
        kind: "search",
        query: str("query"),
        refresh: true,
      });
      if (!book) throw Error("Connect a notes folder in Notebook.");
      const { workspace, folders, items } = book;
      const change = (preview: ToolReview, effect: WorkspaceEffect | {kind:"storage";key:string;before:string|null;after:string|null}) => {
        const label = preview.action + " · " + preview.title;
        return {
          data: { action: label },
          change: { label, ...toolReview(preview), effect: { ...effect,
            undoable: ["create", "update", "duplicate", "pin"].includes(op),
            ...(op === "pin" && { affectedIds: [args.id], changeType: "update" }),
          } },
        };
      };
      if (op === "search")
        return {
          data: {
            folders: folders.slice(0, 100),
            tags: book.tags?.slice(0, 100),
            total: items.length,
            notes: items
              .slice(0, 25)
              .map(({ id, path, tags, modified }) => ({
                id,
                path,
                tags,
                modified: new Date(modified).toISOString(),
              })),
          },
        };
      const parent = str("parent");
      if (args.parent !== undefined && !folders.includes(parent))
        throw Error("Choose a listed parent folder.");
      if (op === "createFolder") {
        const name = valid(str("name"));
        return change({ action: "Create folder", title: name, summary: ["In " + (parent || "notebook root")] }, {
          kind: "create_folder",
          workspace,
          parent,
          name,
        });
      }
      if (op === "moveFolder" || op === "trashFolder") {
        const folder = str("folder");
        if (!folder || !folders.includes(folder)) throw Error("Choose an existing subfolder.");
        const { items: affected, revision } = await ctx.workspace({
          kind: "inspect_folder",
          workspace,
          folder,
        });
        const trash = op === "trashFolder";
        const name = trash ? "" : valid(str("name"));
        const destination = [parent, name].filter(Boolean).join("/");
        return change({
          action: trash ? "Trash folder" : "Move folder", title: folder,
          summary: [trash ? "Move to Trash" : "To " + destination, affected.length + (affected.length === 1 ? " note" : " notes")],
          sections: [{ kind: "list", title: "Affected notes", items: affected.map(label => ({ label })) }],
        }, { kind: "folder", action: trash ? "trash" : "move", workspace, folder, parent, name, revision });
      }
      const note = items.find((n) => n.id === args.id);
      if (op !== "create" && !note) throw Error("Choose an existing note ID.");
      if (op === "pin" && note) {
        const key = workspaceFlagKey(note.id,"pinned");
        return change({ action: args.pinned ? "Pin note" : "Unpin note", title: note.path }, {
          kind: "storage",
          key,
          before: await ctx.get(key),
          after: args.pinned ? "1" : null,
        });
      }
      const doc = note
        ? await ctx.workspace({ kind: "read_document", id: note.id })
        : undefined;
      if (op === "read")
        return { data: { id: note!.id, path: note!.path, tags: doc!.tags, body: doc!.body } };
      if (op === "trash")
        return change({ action: "Trash note", title: note!.path, warnings: ["Moves this note to Trash."] }, {
          kind: "trash",
          id: note!.id,
          revision: doc!.revision,
        });
      const path = note?.path ?? "",
        filename = path.split(/[\\/]/).pop()!;
      const folder =
        args.folder === undefined
          ? path.slice(0, Math.max(0, path.length - filename.length - 1))
          : str("folder");
      if (!folders.includes(folder)) throw Error("Create or choose a folder first.");
      let title = valid(args.title === undefined ? filename : str("title"));
      const suffix = filename.match(/\.(md|markdown)$/i)?.[0] ?? ".md";
      if (!/\.(md|markdown)$/i.test(title)) title += suffix;
      if (args.body !== undefined && args.append !== undefined) throw Error("Choose body or append.");
      const previousBody = doc && rebaseMarkdownImages
        ? rebaseMarkdownImages(doc.body, parentFolder(path), folder) : doc?.body;
      const body =
        args.append !== undefined
          ? [previousBody, args.append].filter(Boolean).join("\n\n")
          : String(args.body ?? previousBody ?? "");
      const tags = Array.isArray(args.tags) ? parseTags(args.tags.join(",")) : (doc?.tags ?? []);
      const input = { folder, title, body, tags, workspace };
      const create = op === "create" || op === "duplicate";
      const sections: ReviewSection[] = [];
      const destination = [folder, title].filter(Boolean).join("/");
      if (op === "duplicate") sections.push({ kind: "fields", fields: [reviewField("Source", path)] });
      if (!create) sections.push({ kind: "fields", fields: [reviewField("Path", destination, path)] });
      if (tags.length || doc?.tags.length)
        sections.push({ kind: "tags", title: "Tags", values: tags, previous: create ? undefined : doc?.tags });
      sections.push({ kind: "text", title: "Content", value: body, previous: create ? undefined : doc?.body });
      return change({
        action: op === "duplicate" ? "Duplicate note" : create ? "Create note" : "Update note",
        title, summary: [folder || "Notebook root", ...tags.slice(0, 2).map(tag => "#" + tag)], sections,
      },
        create
          ? { kind: "create_document", ...input, header: doc?.header ?? "" }
          : { kind: "update_document", ...input, id: note!.id, revision: doc!.revision },
      );
    },
  };
}

export const mentionItems: MentionItems = async ({ query, ids }, ctx) => {
  const book = await ctx.workspace({ kind: "search", query: "", refresh: !!ids });
  const terms = query.trim().toLowerCase().split(/\s+/);
  const notes = (book?.items ?? []).filter(item => !item.problem &&
    (ids ? ids.includes(item.id) : terms.every(term => item.path.toLowerCase().includes(term))));
  if (!ids) notes.sort((a, b) => Number(stem(b.path).toLowerCase().startsWith(query.toLowerCase())) -
    Number(stem(a.path).toLowerCase().startsWith(query.toLowerCase())));
  return notes.slice(0, ids?.length ?? 40).map(({ id, path }) => ({
    id, title: stem(path), detail: groupName(parentFolder(path)),
  }));
};

export const tools = {
  search_notes: tool(
    "search",
    "List notes",
    ["find notes", "search notes"],
    "Search Markdown, titles or #tags. Returns folders and recent matching notes.",
    { query: text },
    [],
    "search",
  ),
  read_note: tool("read","Read note",["show note"], "Read the selected private Markdown body.", { id: text }, ["id"], "private"),
  create_note: tool("create","Add note",["new note", "create note"], "Create a Markdown note in an existing folder.", fields, ["title", "body"]),
  update_note: tool(
    "update",
    "Update note",
    ["edit note", "move note", "rename note", "append note"],
    "Edit, append, rename, retag or move. Use append for additions. Omit unchanged fields.",
    { id: text, ...fields, append: text },
    ["id"],
  ),
  duplicate_note: tool(
    "duplicate",
    "Duplicate note",
    ["copy note"],
    "Copy an existing note under a new title.",
    { id: text, title: text, folder },
    ["id", "title"],
  ),
  pin_note: tool("pin","Pin note",["unpin note"], "Pin or unpin.", { id: text, pinned: { type: "boolean" } }, ["id", "pinned"]),
  trash_note: tool("trash","Trash note",["delete note"], "Move a note to Trash.", { id: text }, ["id"], "destructive"),
  create_folder: tool("createFolder","Add folder",["new folder"], "Create a notes group.", { parent: folder, name: text }, ["name"]),
  move_folder: tool(
    "moveFolder",
    "Move folder",
    ["rename folder"],
    "Move or rename a note-only folder. Specify destination parent and new name.",
    { folder, parent: folder, name: text },
    ["folder", "parent", "name"],
  ),
  trash_folder: tool(
    "trashFolder",
    "Trash folder",
    ["delete folder"],
    "Move a note-only folder and all its notes to Trash.",
    { folder },
    ["folder"],
    "destructive",
  ),
};
