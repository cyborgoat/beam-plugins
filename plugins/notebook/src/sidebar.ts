import type { Sidebar, SidebarItem, SidebarEvent, CommandContext, WorkspaceListing } from "@x21labs/beam-plugin-sdk";
import { folder, rebaseMarkdownImages } from "./draft.ts";
import { noteFolders } from "./library.ts";

const create = [
  { id: "new", label: "New Note", icon: "plus" },
  { id: "group", label: "New Group", icon: "folder", prompt: "Group name" },
];
const open = { id: "open", label: "Open" };
const move = { id: "move", label: "Move to", chooseTarget: true };
const external = [
  { id: "reveal", label: "Reveal in Folder" },
  { id: "external", label: "Open in Default Editor" },
];
const name = (path: string) => path.split(/[\\/]/).pop()!;
const compare = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const cache = new WeakMap<WorkspaceListing, Sidebar>();

export function fileSidebar(data: WorkspaceListing, selected?: string): Sidebar {
  const previous = cache.get(data);
  if (previous && previous.selected === selected) return previous;
  const folders = noteFolders(data);
  const groups = new Map(folders.map((path) => [path, [] as SidebarItem[]]));
  for (const path of folders)
    if (path)
      groups.get(folder(path))?.push({
        id: "group:" + path,
        title: name(path),
        children: groups.get(path),
        dropTarget: true,
        actions: create,
        icon: "folder",
      });
  for (const item of data.items)
    groups.get(folder(item.path))?.push({
      id: item.id,
      documentId: item.id,
      previewTab: true,
      title: name(item.path),
      icon: "file",
      draggable: !!item.revision,
      actions: [open, ...(item.revision ? [move] : []), ...external],
    });
  for (const children of groups.values())
    children.sort((a, b) => Number(!!b.children) - Number(!!a.children) || compare.compare(a.title, b.title));
  const sidebar: Sidebar = {
    id: data.workspace,
    title: "Files",
    rootLabel: "Root folder",
    selected,
    actions: create,
    sections: [{ kind: "tree", id: "files", items: groups.get("") ?? [] }],
  };
  cache.set(data, sidebar);
  return sidebar;
}

export async function handleSidebar(e: SidebarEvent, data: WorkspaceListing, ctx: CommandContext) {
  if (e.type === "sidebar_expand" || e.type === "sidebar_search") return;
  const item = data.items.find((i) => i.id === e.itemId);
  if (e.type === "sidebar_select") return item && ctx.tabs.open(item.id);
  const action = e.type === "sidebar_drop" ? "move" : e.actionId;
  const target = e.type === "sidebar_drop" ? e.targetId : action === "move" ? e.value : e.itemId;
  const path = target?.replace(/^group:/, "") ?? "";
  if (action === "new" || action === "group" || action === "move") {
    if (!data.folders.includes(path)) throw Error("This group no longer exists.");
    if (action === "new") return ctx.tabs.create(JSON.stringify({ workspace: data.workspace, folder: path }));
    if (action === "group" && e.type === "sidebar_action" && e.value) {
      await ctx.workspace.createFolder(data.workspace, path, e.value);
    } else if (action === "move" && item?.revision && folder(item.path) !== path) {
      const destination = { workspace: data.workspace, folder: path };
      if (rebaseMarkdownImages && !item.problem && !item.metadataError) {
        const doc = await ctx.workspace.markdown.read(item.id);
        if (doc.revision !== item.revision) throw Error("The note changed. Refresh and try again.");
        const body = rebaseMarkdownImages(doc.body, folder(item.path), path);
        if (body !== doc.body) {
          await ctx.workspace.markdown.update(item.id, item.revision, {
            ...destination, title: name(item.path), tags: doc.tags, body,
          });
          return;
        }
      }
      await ctx.workspace.move(item.id, item.revision, destination);
    }
    return;
  }
  if (!item) return;
  if (action === "open") return ctx.tabs.open(item.id);
  if (action === "external") return ctx.workspace.markdown.open(item.id);
  if (action === "reveal") return ctx.workspace.reveal(item.id);
}
