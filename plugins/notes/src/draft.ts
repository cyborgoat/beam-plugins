import { parseTags, rebaseMarkdownImages, type MarkdownDocument, type WorkspaceItem } from "@x21labs/beam-plugin-sdk";

export interface Draft {
  id?: string;
  revision?: string;
  title: string;
  extension: string;
  body: string;
  header: string;
  folder: string;
  tags: string;
  modified?: number;
}
export const filename = (path: string) => path.split(/[\\/]/).pop()!;
export const folder = (path: string) => path.slice(0, Math.max(0, path.length - filename(path).length - 1));
export const stem = (path: string) => filename(path).replace(/\.(md|markdown)$/i, "");
export const groupName = (path: string) => path.replaceAll("\\", "/") || "Ungrouped";
export const tagValue = (tags: string[]) => tags.length ? tags.join(",") + "," : "";
export const newNoteFilename = (title: string) => /\.(md|markdown)$/i.test(title) ? title : title + ".md";

// Use exactly the same name for the proposed destination and the first save.
export function noteFilename(d: Draft, original?: Draft) {
  const title = d.title.trim();
  if (!d.extension) return newNoteFilename(title);
  return title !== original?.title && /\.(md|markdown)$/i.test(title)
    ? title.replace(/\.(md|markdown)$/i, d.extension) : title + d.extension;
}

export function inFolder(draft: Draft, folder: string): Draft {
  return { ...draft, folder, body: rebaseMarkdownImages(draft.body, draft.folder, folder) };
}

export function fromFile(item: WorkspaceItem, doc: MarkdownDocument): Draft {
  const title = stem(item.path);
  return {
    id: item.id, title, extension: filename(item.path).slice(title.length), folder: folder(item.path),
    modified: item.modified, ...doc, tags: tagValue(doc.tags),
  };
}
const fields = ["title", "folder", "tags", "body"] as const;
function sameField(field: typeof fields[number], a: Draft, b: Draft) {
  if (field === "tags") return parseTags(a.tags).join(",") === parseTags(b.tags).join(",");
  if (field === "body") return a.body.replaceAll("\r\n", "\n") === b.body.replaceAll("\r\n", "\n");
  return a[field] === b[field];
}

export function edited(draft?: Draft, original?: Draft) {
  if (!draft || !original) return draft !== original;
  return fields.some(field => !sameField(field, draft, original));
}

// Keep the old base for conflicting fields so a repeated notification or
// recovered draft cannot silently convert a conflict into an ordinary save.
export function mergeNote(original: Draft, local: Draft, saved: Draft) {
  // A sidebar move rewrites saved links. Bring pending edits to the same
  // directory before comparing, so that a path-only change isn't a conflict.
  if (original.folder !== saved.folder && (local.folder === original.folder || local.folder === saved.folder)) {
    const moved = inFolder(original, saved.folder);
    if (sameField("body", moved, saved)) {
      original = moved;
      local = inFolder(local, saved.folder);
    }
  }
  const draft = { ...saved };
  const base = { ...saved };
  let conflict = false;
  for (const key of fields) {
    if (sameField(key, original, local) || sameField(key, local, saved)) continue;
    draft[key] = local[key];
    if (!sameField(key, saved, original)) {
      conflict = true;
      base[key] = original[key];
    }
  }
  return { draft, original: base, conflict };
}
