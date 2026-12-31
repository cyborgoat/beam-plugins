import { readListPreference, type CommandContext } from "@x21labs/beam-plugin-sdk";
import type { State, Recovery } from "./state.ts";
import { manager } from "./vaults.ts";
import { filterFor } from "./library.ts";

export const find = (s: State, id?: string) => s.data?.items.find(item => item.id === id);
export const sharedTab = (ctx: Pick<CommandContext, "presentation">) => ctx.presentation === "tab";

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

const reconnect = "Reopen the original vault before saving.";
export async function load(s: State, ctx: CommandContext, rescan = true) {
  const data = await ctx.workspace.search(s.query, rescan && !sharedTab(ctx));
  if (s.draft && s.data && s.data.workspace !== data?.workspace) {
    s.error = reconnect;
    return false;
  }
  if (data && data.workspace !== s.data?.workspace && ctx.presentation === "inline" && ctx.commandId === "list") {
    const key = "view:list:" + data.workspace;
    const stored = await ctx.storage.getJson<{filter:string}>(key);
    s.filter = stored?.filter ?? "all";
    if (!stored && await ctx.storage.get("view:list")) {
      s.filter = (await readListPreference(ctx.storage)).filter;
      await ctx.storage.setJson(key, {filter: s.filter});
      await ctx.storage.remove("view:list");
    }
  }
  s.data = data;
  s.setup = data ? undefined : s.setup ?? await manager.init(ctx);
  if (!s.draft && rescan) await readRecoveries(s, ctx);
  if (s.data && s.filter !== "all") s.filter = filterFor(s.data, s.filter).value;
  if (s.error === reconnect) s.error = undefined;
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
