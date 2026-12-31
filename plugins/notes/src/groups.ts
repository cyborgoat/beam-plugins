import {
  readListPreference, saveListPreference, workspaceNameError,
  type CommandContext, type WorkspaceFolderChange, type WorkspaceListing,
} from "@x21labs/beam-plugin-sdk";
import { edited, folder, inFolder, type Draft } from "./draft.ts";
import type { Recovery, State } from "./state.ts";

export const message = (error: unknown) => error instanceof Error ? error.message : String(error);

export async function manageGroup(
  ctx: CommandContext, data: WorkspaceListing, action: string, path: string, value = "",
) {
  if (!data.folders.includes(path) || (!path && action !== "group")) throw Error("Choose an existing group.");
  if (action === "group.reveal") return ctx.workspace.revealFolder(data.workspace, path);
  if (action === "group.trash") return ctx.workspace.trashFolder(data.workspace, path);
  const error = workspaceNameError(value, "group name");
  if (error) throw Error(error);
  if (action === "group.rename") return ctx.workspace.renameFolder(data.workspace, path, value.trim());
  if (action === "group") return ctx.workspace.createFolder(data.workspace, path, value.trim());
  throw Error("Unknown group action.");
}

function under(path: string, group: string) {
  return path === group || path.startsWith(group + "/") || path.startsWith(group + "\\");
}

function remap(path: string, { from, to }: WorkspaceFolderChange) {
  if (!under(path, from)) return path;
  return to === null ? null : to + path.slice(from.length);
}

function remapFilter(value: string, change: WorkspaceFolderChange) {
  if (!value.startsWith("group:")) return value;
  const path = remap(value.slice(6), change);
  return path === null ? "all" : "group:" + path;
}

type Changes = Record<string, string | null>;
type Copy = Pick<Recovery, "draft" | "original">;

function remapDraft(draft: Draft, change: WorkspaceFolderChange, ids: Changes): Draft {
  const path = remap(draft.folder, change);
  const id = draft.id && Object.hasOwn(ids, draft.id) ? ids[draft.id] : draft.id;
  // Moving a whole directory preserves the relative layout inside it. Only
  // rebase image links when rescuing an orphaned draft into its parent.
  const next = path === null ? inFolder(draft, folder(change.from)) : { ...draft, folder: path };
  return id === null ? { ...next, id: undefined, revision: undefined, modified: undefined } : { ...next, id };
}

export function remapCopy(copy: Copy, change: WorkspaceFolderChange, ids: Changes): Copy {
  const draft = remapDraft(copy.draft, change, ids);
  const original = copy.original && remapDraft(copy.original, change, ids);
  return { draft, original: copy.draft.id && !draft.id ? undefined : original };
}

// Active recovery keys are hidden from storage.list and get updated by their
// owning tab's next render. Only update inactive copies in this workspace.
async function updateStored(ctx: CommandContext, change: WorkspaceFolderChange, ids: Changes) {
  const filterKey = "view:list:" + change.workspace;
  const current = await ctx.storage.getJson<{filter:string}>(filterKey);
  const preference = current ?? await readListPreference(ctx.storage);
  const filter = remapFilter(preference.filter, change);
  if (filter !== preference.filter) {
    if (current) await ctx.storage.setJson(filterKey, {filter});
    else await saveListPreference(ctx.storage, { ...preference, filter });
  }
  for (const key of await ctx.storage.list()) {
    if (!key.startsWith("draft:" + change.workspace + ":")) continue;
    const copy = await ctx.storage.getJson<Recovery>(key);
    if (copy?.workspace !== change.workspace || !copy.draft ||
        ![copy.draft, copy.original].some(d => d && (under(d.folder, change.from) || (d.id && Object.hasOwn(ids, d.id))))) continue;
    await ctx.storage.setJson(key, { ...copy, ...remapCopy(copy, change, ids) });
  }
}

export async function groupChanged(s: State, ctx: CommandContext, change: WorkspaceFolderChange, ids: Changes) {
  if (!s.data || s.data.workspace !== change.workspace) return;
  s.remappedIds = {};
  for (const path of s.data.folders) {
    const next = remap(path, change);
    if (next !== path) s.remappedIds["group:" + path] = next === null ? null : "group:" + next;
  }
  s.filter = remapFilter(s.filter, change);
  if (s.group) {
    s.group.parent = remap(s.group.parent, change) ?? folder(change.from);
    if (s.group.path) {
      const next = remap(s.group.path, change);
      if (next === null) s.group = undefined;
      else s.group.path = next;
    }
  }
  const d = s.draft;
  const removed = d?.id && ids[d.id] === null;
  // The normal document change handler dismisses clean, trashed notes.
  if (d && (!removed || edited(d, s.original) || s.conflict)) {
    const lostGroup = remap(d.folder, change) === null;
    Object.assign(s, remapCopy({ draft: d, original: s.original }, change, ids));
    if (removed || lostGroup) {
      if (removed) s.conflict = false;
      s.error = "This group was moved to Trash. Your edits are still here. Choose a group and save.";
    }
  }
  try { await updateStored(ctx, change, ids); }
  catch { s.error = "The group changed, but a recovery copy could not be updated."; }
}
