import {
  rebaseMarkdownImages, type Sidebar, type TabMetadata, type SidebarItem, type SidebarEvent, type CommandContext, type WorkspaceListing,
} from "@x21labs/beam-plugin-sdk";
import { filename, folder, noteFilename, type Draft } from "./draft.ts";
import { groupActions, reveal, trashNote } from "./actions.ts";
import { manageGroup } from "./groups.ts";

const create = [
  { id: "new", label: "New Note", icon: "plus" },
  { id: "group", label: "New Group", icon: "folder", prompt: "Group name" },
];
const open = { id: "open", label: "Open" };
const move = { id: "move", label: "Move to", chooseTarget: true };
const external = [
  { id: reveal.id, label: reveal.label },
  { id: "external", label: "Open in Default Editor" },
];
export const tabArgument = (workspace: string, folder: string) => JSON.stringify({ workspace, folder });

export function draftRow(draft: Draft): TabMetadata["sidebarDraft"] {
  if (draft.id) return;
  return {
    sectionId: "files",
    parentId: draft.folder ? "group:" + draft.folder : undefined,
    folder: draft.folder,
    filename: draft.title.trim() ? noteFilename(draft) : undefined,
    untitledSuffix: ".md",
  };
}
const compare = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const cache = new WeakMap<WorkspaceListing, { sidebar: Sidebar; canConfirm: boolean }>();

export function fileSidebar(
  data: WorkspaceListing, selected?: string, remappedIds?: Sidebar["remappedIds"], canConfirm = false,
): Sidebar {
  const previous = cache.get(data);
  if (previous?.canConfirm === canConfirm && previous.sidebar.selected === selected &&
      previous.sidebar.remappedIds === remappedIds) return previous.sidebar;
  const { folders } = data;
  const groups = new Map(folders.map((path) => [path, [] as SidebarItem[]]));
  for (const path of folders)
    if (path)
      groups.get(folder(path))?.push({
        id: "group:" + path,
        title: filename(path),
        children: groups.get(path),
        dropTarget: true,
        workspaceFolder: path,
        actions: [...create, ...groupActions.map(({id, label, style}) => id === "group.rename"
          ? { id, label, prompt: "Group name", promptValue: filename(path) }
          : { id, label: id === "group.trash" ? "Move to Trash" : reveal.label, style })],
        icon: "folder",
      });
  for (const item of data.items) {
    groups.get(folder(item.path))?.push({
      id: item.id,
      documentId: item.id,
      previewTab: true,
      title: filename(item.path),
      icon: "file",
      draggable: true,
      actions: [open, move, ...external, ...(canConfirm ? [trashNote(item.path, item.revision)] : [])],
    });
  }
  for (const children of groups.values())
    children.sort((a, b) => Number(!!b.children) - Number(!!a.children) || compare.compare(a.title, b.title));
  const sidebar: Sidebar = {
    id: data.workspace,
    title: "Files",
    rootLabel: "Root folder",
    workspaceFiles: { workspace: data.workspace, sectionId: "files", acceptDrops: true, ...(canConfirm && { trashAttachments: true }) },
    selected,
    remappedIds,
    actions: create,
    sections: [{ kind: "tree", id: "files", items: groups.get("") ?? [] }],
  };
  cache.set(data, { sidebar, canConfirm });
  return sidebar;
}

export async function handleSidebar(e: SidebarEvent, data: WorkspaceListing, ctx: CommandContext) {
  if (e.type === "sidebar_expand" || e.type === "sidebar_search") return;
  const item = data.items.find((i) => i.id === e.itemId);
  if (e.type === "sidebar_select") return item && ctx.tabs.open(item.id);
  const action = e.type === "sidebar_drop" ? "move" : e.actionId;
  const target = e.type === "sidebar_drop" ? e.targetId : action === "move" ? e.value : e.itemId;
  const path = target?.replace(/^group:/, "") ?? "";
  if (e.type === "sidebar_action" && (action === "group" || action.startsWith("group."))) {
    await manageGroup(ctx, data, action, path, e.value);
    return;
  }
  if (action === "new" || action === "move") {
    if (!data.folders.includes(path)) throw Error("This group no longer exists.");
    if (action === "new") return ctx.tabs.create(tabArgument(data.workspace, path));
    if (item && folder(item.path) !== path) {
      const destination = { workspace: data.workspace, folder: path };
      if (!item.problem && !item.metadataError) {
        const doc = await ctx.workspace.markdown.read(item.id);
        if (doc.revision !== item.revision) throw Error("The note changed. Refresh and try again.");
        const body = rebaseMarkdownImages(doc.body, folder(item.path), path);
        if (body !== doc.body) {
          await ctx.workspace.markdown.update(item.id, item.revision, {
            ...destination, title: filename(item.path), tags: doc.tags, body,
          });
          return;
        }
      }
      await ctx.workspace.move(item.id, item.revision, destination);
    }
    return;
  }
  if (e.type === "sidebar_action" && action === "trash") {
    if (!("confirmed" in e) || e.confirmed !== true) return;
    if (!item || !e.value || e.value !== item.revision) throw Error("The note changed. Refresh and try again.");
    return ctx.workspace.trash(item.id, e.value);
  }
  if (!item) return;
  if (action === "open") return ctx.tabs.open(item.id);
  if (action === "external") return ctx.workspace.markdown.open(item.id);
  if (action === "reveal") return ctx.workspace.reveal(item.id);
}
