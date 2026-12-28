import type { CommandContext } from "@x21labs/beam-plugin-sdk";
import type { State, Recovery } from "./state.ts";
import { filterFor } from "./library.ts";

export const find = (s: State, id?: string) => s.data?.items.find(item => item.id === id);
export const sharedTab = (ctx: Pick<CommandContext, "presentation">) => ctx.presentation === "tab";

// Trash must still confirm the revision selected by the user, even in a list-only view.
export async function rememberRevision(s: State, ctx: CommandContext) {
  s.trashRevision = undefined;
  const item = find(s, s.selected);
  if (!item || item.problem || item.metadataError) return;
  try {
    const revision = item.revision ?? (await ctx.workspace.markdown.read(item.id)).revision;
    s.trashRevision = { itemId: item.id, revision };
  } catch {
    // A stale or unreadable selection cannot authorize deletion.
  }
}

export async function readRecoveries(s: State, ctx: CommandContext) {
  s.recovered = [];
  if (!s.data || ctx.presentation !== "inline" || ctx.commandId !== "list") return;
  const prefix = "draft:" + s.data.workspace + ":";
  for (const key of await ctx.storage.list()) {
    if (!key.startsWith(prefix)) continue;
    try {
      const copy = await ctx.storage.getJson<Recovery>(key);
      if (!copy || copy.workspace !== s.data.workspace || typeof copy.draft?.title !== "string" ||
          typeof copy.draft.body !== "string" || !Number.isFinite(copy.modified)) continue;
      s.recovered.push({ key, title: copy.draft.title.trim() || "Untitled note", modified: copy.modified });
    } catch { s.error = "A recovery copy could not be loaded."; }
  }
  s.recovered.sort((a, b) => b.modified - a.modified);
}

const reconnect = "Reconnect the original notes folder before saving.";
export async function load(s: State, ctx: CommandContext, rescan = true) {
  const data = await ctx.workspace.search(s.query, rescan && !sharedTab(ctx));
  if (s.draft && s.data && s.data.workspace !== data?.workspace) {
    s.error = reconnect;
    return false;
  }
  s.data = data;
  if (!s.draft && rescan) await readRecoveries(s, ctx);
  if (s.data && s.filter !== "all") s.filter = filterFor(s.data, s.filter).value;
  if (!s.data || !find(s, s.selected)) s.trashRevision = undefined;
  if (s.error === reconnect) s.error = undefined;
  if (ctx.presentation !== "picker" && !s.draft && (rescan || !s.trashRevision)) await rememberRevision(s, ctx);
  return true;
}
export async function pin(s: State, ctx: CommandContext, id: string, on: boolean) {
  await ctx.workspace.flags.set(id, "pinned", on);
  if (on) s.pins.add(id);
  else s.pins.delete(id);
}
export async function readPins(ctx: CommandContext) {
  return new Set(await ctx.workspace.flags.list("pinned"));
}
