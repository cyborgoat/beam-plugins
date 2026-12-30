import { parseTags, workspaceNameError, type CommandContext, type WorkspaceFolderChange } from "@x21labs/beam-plugin-sdk";
import { edited as hasEdits, filename, folder, mergeNote, fromFile, inFolder, noteFilename, tagValue, type Draft } from "./draft.ts";
import { groupChanged, manageGroup, message } from "./groups.ts";
import { hasTag } from "./library.ts";
import type { State, Recovery } from "./state.ts";
import { find, load } from "./workspace.ts";

const selectedFolder = (s: State) => s.filter.startsWith("group:") ? s.filter.slice(6) : "";
export const dirty = (s: State) => hasEdits(s.draft, s.original);
export function start(s: State, draft?: Draft, focus?: string) {
  s.draftKey = draft ? "draft:" + s.data!.workspace + ":" + crypto.randomUUID() : undefined;
  s.editedAt = Date.now();
  s.draft = s.original = draft;
  s.focus = focus;
  s.conflict = false;
  s.error = undefined;
  s.titleError = undefined;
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
  const value: Recovery = { workspace: s.data.workspace, draft: s.draft, original: s.original, conflict: s.conflict, modified: s.editedAt! };
  return { key: s.draftKey, value: JSON.stringify(value) };
}

export async function removeCopy(s: State, ctx: CommandContext) {
  if (s.draftKey) await ctx.storage.remove(s.draftKey);
}

type DocumentChanges = Record<string, string | null>;

export async function changed(s: State, ctx: CommandContext, documents?: DocumentChanges, group?: WorkspaceFolderChange) {
  s.remappedIds = undefined;
  if (group) await groupChanged(s, ctx, group, documents ?? {});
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
      s.error = "The previous file is no longer a note in this workspace.";
    } else {
      start(s);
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
export function beginGroup(s: State, path?: string) {
  s.group = path ? { name: filename(path), parent: folder(path), path }
    : { name: "", parent: s.draft?.folder ?? selectedFolder(s) };
}
export async function saveGroup(s: State, ctx: CommandContext) {
  const g = s.group!;
  try {
    const path = await manageGroup(ctx, s.data!, g.path ? "group.rename" : "group", g.path ?? g.parent, g.name);
    if (typeof path !== "string") return;
    if (s.draft) s.draft = inFolder(s.draft, path);
    else { s.filter = "group:" + path; s.query = ""; }
    s.group = undefined;
    await load(s, ctx);
  } catch (error) {
    if (!s.group) throw error;
    g.error = message(error);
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
  s.titleError = workspaceNameError(d.title, "note title");
  if (s.titleError) return;
  const title = noteFilename(d, s.original);
  let id = d.id;
  try {
    const input = { workspace: s.data!.workspace, folder: d.folder, title, tags: parseTags(d.tags), body: d.body };
    id = d.id ? await ctx.workspace.markdown.update(d.id, d.revision!, input)
      : await ctx.workspace.markdown.create(input, d.header);
  } catch (error) {
    const reason = message(error);
    if (/name|path is too long/i.test(reason)) s.titleError = reason;
    else s.error = reason;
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
      start(s, saved);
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
