import { parseTags, type MarkdownDocument, type NoteResults } from "@x21labs/beam-plugin-sdk";
import type { ToolDefinition, ToolField } from "../../../shared/tools.ts";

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
      const book = await ctx.notes<NoteResults | null>({
        kind: "search",
        query: str("query"),
        refresh: true,
      });
      if (!book) throw Error("Connect a notes folder in Quick Notes.");
      const { notebook, folders, items } = book;
      const change = (label: string, detail: string, effect: Record<string, unknown>) => ({
        data: { action: label },
        change: { label, detail, effect: { ...effect,
          undoable: ["create", "update", "duplicate", "pin"].includes(op),
          ...(op === "pin" && { affectedIds: [args.id], changeType: "update" }),
        } },
      });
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
        return change("Create folder · " + name, "In " + (parent || "notebook root"), {
          kind: "create_folder",
          notebook,
          parent,
          name,
        });
      }
      if (op === "moveFolder" || op === "trashFolder") {
        const folder = str("folder");
        if (!folder || !folders.includes(folder)) throw Error("Choose an existing subfolder.");
        const { items: affected, revision } = await ctx.notes<{ items: string[]; revision: string }>({
          kind: "inspect_folder",
          notebook,
          folder,
        });
        const trash = op === "trashFolder";
        const name = trash ? "" : valid(str("name"));
        const destination = [parent, name].filter(Boolean).join("/");
        return change(
          (trash ? "Trash folder · " : "Move folder · ") + folder,
          (trash ? "Move to Trash" : "Destination: " + destination) +
            "\n" +
            affected.length +
            " notes\n" +
            affected.join("\n"),
          { kind: "folder", action: trash ? "trash" : "move", notebook, folder, parent, name, revision },
        );
      }
      const note = items.find((n) => n.id === args.id);
      if (op !== "create" && !note) throw Error("Choose an existing note ID.");
      if (op === "pin" && note) {
        const key = "pin-" + note.id;
        return change((args.pinned ? "Pin · " : "Unpin · ") + note.path, note.path, {
          kind: "storage",
          key,
          before: await ctx.get(key),
          after: args.pinned ? "1" : null,
        });
      }
      const doc = note
        ? await ctx.notes<MarkdownDocument>({ kind: "read_document", id: note.id })
        : undefined;
      if (op === "read")
        return { data: { id: note!.id, path: note!.path, tags: doc!.tags, body: doc!.body } };
      if (op === "trash")
        return change("Trash note · " + note!.path, "Move to Trash", {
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
      const body =
        args.append !== undefined
          ? [doc?.body, args.append].filter(Boolean).join("\n\n")
          : String(args.body ?? doc?.body ?? "");
      const tags = Array.isArray(args.tags) ? parseTags(args.tags.join(",")) : (doc?.tags ?? []);
      const input = { folder, title, body, tags, notebook };
      const create = op === "create" || op === "duplicate";
      return change(
        (create ? "Create" : "Update") + " note · " + [folder, title].filter(Boolean).join("/"),
        (doc ? "Source: " + path + "\nBefore\n" + doc.body + "\nAfter\n" : "") +
          body +
          "\nTags: " +
          tags.join(", "),
        create
          ? { kind: "create_document", ...input, header: doc?.header ?? "" }
          : { kind: "update_document", ...input, id: note!.id, revision: doc!.revision },
      );
    },
  };
}

export const tools = {
  search_notes: tool(
    "search",
    "List notes",
    ["find notes", "search notes"],
    "Search Markdown, titles or #tags. Returns folders and recent matching note IDs.",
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
