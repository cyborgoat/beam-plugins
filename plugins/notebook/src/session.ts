import { parseTags, type CommandContext } from "@x21labs/beam-plugin-sdk";
import { edited as hasEdits, mergeNote, fromFile, invalid, tagValue, type Draft } from "./draft.ts";
import { hasTag } from "./library.ts";
import type { State, Recovery } from "./state.ts";
import { find, load, rememberRevision } from "./workspace.ts";

const selectedFolder = (s: State) => s.filter.startsWith("group:") ? s.filter.slice(6) : "";
export const dirty = (s: State) => hasEdits(s.draft, s.original);
export function start(s: State, draft?: Draft, focus?: string) {
  s.draftKey = draft ? "draft:" + s.data!.workspace + ":" + crypto.randomUUID() : undefined;
  s.editedAt = Date.now();
  s.draft = s.original = draft;
  s.focus = focus;
  s.conflict = s.reading = false;
  s.error = undefined;
}
export function add(s: State, title: string) {
  const tags = s.filter.startsWith("tag:") ? [s.filter.slice(4)] : [];
  start(s, { title, folder: selectedFolder(s), body: "", extension: "", header: "", tags: tagValue(tags) });
}
export function copyDraft(s: State, d: Draft) {
  const key = s.draftKey;
  start(s, { ...d, id: undefined, revision: undefined, modified: undefined, title: d.title + " copy" }, "title");
  if (key) s.draftKey = key;
  s.original = undefined;
}
export function recoveryFor(s: State) {
  if (!s.draftKey || !s.draft || !s.data || (!dirty(s) && (s.draft.id || !s.draft.title))) return;
  const value: Recovery = { workspace: s.data.workspace, draft: s.draft, original: s.original, modified: s.editedAt! };
  return { key: s.draftKey, value: JSON.stringify(value) };
}

export async function removeCopy(s: State, ctx: CommandContext) {
  if (s.draftKey) await ctx.storage.remove(s.draftKey);
}

type DocumentChanges = Record<string, string | null>;

export async function changed(s: State, ctx: CommandContext, documents?: DocumentChanges) {
  const d = s.draft;
  if (s.selected && documents && Object.hasOwn(documents, s.selected)) {
    s.selected = documents[s.selected] ?? undefined;
  }
  if (!d) { await load(s, ctx); return; }
  if (!await load(s, ctx, !!documents)) return;
  if (!d.id) return;
  const nextId = documents?.[d.id];
  if (nextId === null && dirty(s)) { s.conflict = true; return; }
  if (nextId === null) {
    if (ctx.presentation === "tab" || ctx.commandId === "new") {
      add(s, "");
      s.error = "The previous note was moved to Trash.";
    } else {
      start(s);
      await rememberRevision(s, ctx);
    }
    return;
  }
  try {
    const id = nextId ?? d.id;
    if (id === d.id && d.revision && !s.conflict && find(s, id)?.revision === d.revision) return;
    const doc = await ctx.workspace.markdown.read(id);
    if (id === d.id && doc.revision === d.revision && !s.conflict && !dirty(s)) return;
    // A move may take the note out of the current search.
    const item = find(s, id) ?? (await ctx.workspace.search("", false))?.items.find(note => note.id === id);
    if (!item || !s.original) { s.conflict = true; return; }
    const hadEdits = dirty(s);
    const changedOnDisk = id !== d.id || doc.revision !== d.revision;
    Object.assign(s, mergeNote(s.original, d, fromFile(item, doc)));
    // A failed save can re-read the very same file. Keep its error visible.
    if (changedOnDisk) s.error = undefined;
    if (hadEdits && !dirty(s)) {
      await removeCopy(s, ctx).catch(() => ctx.showToast("Could not remove the old recovery copy."));
    }
  } catch {
    // Keep the in-memory draft if the note moves or disappears.
    s.conflict = true;
  }
}
export function beginGroup(s: State) {
  s.group = { name: "", parent: s.draft?.folder ?? selectedFolder(s) };
}
export async function saveGroup(s: State, ctx: CommandContext) {
  const g = s.group!;
  if (invalid(g.name)) {
    g.error = "Enter a group name without slashes, reserved characters or leading or trailing dots.";
    return;
  }
  try {
    const path = await ctx.workspace.createFolder(s.data!.workspace, g.parent, g.name);
    if (s.draft) s.draft = { ...s.draft, folder: path };
    else { s.filter = "group:" + path; s.query = ""; }
    s.group = undefined;
    await load(s, ctx);
  } catch (error) {
    if (!s.group) throw error;
    g.error = String(error);
  }
}
export async function save(s: State, ctx: CommandContext) {
  const d = s.draft;
  if (!d || s.conflict) return;
  if (d.id && !dirty(s)) {
    if (ctx.presentation === "tab") return;
    start(s);
    await load(s, ctx);
    return;
  }
  if (invalid(d.title)) {
    s.error = "Enter a title without slashes, reserved characters or leading or trailing dots.";
    return;
  }
  const name = d.title.trim();
  const title = d.extension && name !== s.original?.title && /\.(md|markdown)$/i.test(name)
    ? name.replace(/\.(md|markdown)$/i, d.extension) : name + d.extension;
  let id = d.id;
  try {
    const input = { workspace: s.data!.workspace, folder: d.folder, title, tags: parseTags(d.tags), body: d.body };
    id = d.id ? await ctx.workspace.markdown.update(d.id, d.revision!, input)
      : await ctx.workspace.markdown.create(input, d.header);
  } catch (error) {
    s.error = String(error);
    if (d.id) await changed(s, ctx);
    return;
  }
  await removeCopy(s, ctx).catch(() => ctx.showToast("Note saved. A recovery copy could not be removed."));
  if (ctx.presentation !== "tab") start(s);
  if (ctx.presentation === "tab") {
    // Notes use path-based IDs. Reindex before reading a new or renamed file.
    s.query = "";
    s.error = undefined;
    s.selected = id;
    try {
      await load(s, ctx);
      const item = find(s, id);
      if (!item || !id || s.error) throw new Error("Could not reload the saved note.");
      const doc = await ctx.workspace.markdown.read(id);
      const saved = fromFile(item, doc);
      if (JSON.stringify(parseTags(d.tags)) !== JSON.stringify(doc.tags) ||
          doc.body.replaceAll("\r\n", "\n") !== d.body.replaceAll("\r\n", "\n")) {
        s.draft = { ...d, id };
        s.conflict = true;
        return;
      }
      const reading = s.reading;
      start(s, saved);
      s.reading = reading;
    } catch (error) {
      s.draft = { ...d, id };
      s.conflict = true;
      s.error = String(error);
    }
    return;
  }
  if (ctx.commandId === "new") return ctx.popToRoot();
  if (id !== d.id) {
    s.query = "";
    if (s.filter.startsWith("group:")) s.filter = "group:" + d.folder;
    else if (s.filter === "pinned" && !d.id) s.filter = "all";
  }
  if (s.filter.startsWith("tag:") && !hasTag(d.tags, s.filter.slice(4))) s.filter = "all";
  s.selected = id;
  await load(s, ctx);
}
