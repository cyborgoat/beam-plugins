import {
  rebaseMarkdownImages, workspaceNameError, type Sidebar, type TabMetadata, type SidebarItem, type SidebarEvent, type CommandContext, type WorkspaceListing,
} from "@x21labs/beam-plugin-sdk";
import { filename, folder, newNoteFilename, noteFilename, type Draft } from "./draft.ts";
import { reveal, trashNote } from "./actions.ts";
import { manageGroup } from "./groups.ts";

const create = [
  { id: "new", label: "New Note", prompt: "Note title" },
  { id: "group", label: "New Group", icon: "folder", prompt: "Group name" },
];
export const imageTabArgument = "image-preview";
const fileTreeOptions = { moveFolders: true, copyRelativePath: true, imageTabArgument };
const folderRename = { rename: "folder" as const };
const open = { id: "open", label: "Open" };
const move = { id: "move", label: "Move to", chooseTarget: true };
const external = [
  { id: "external", label: "Open in Default Editor" },
  { id: reveal.id, label: reveal.label },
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
        actions: [
          ...create,
          { id: "group.reveal", label: reveal.label },
          { id: "group.rename", label: "Rename", prompt: "Folder name", promptValue: filename(path), ...folderRename },
          { id: "group.trash", label: "Move to Trash", style: "destructive" },
        ],
        icon: "folder",
      });
  for (const item of data.items) {
    // Bind the prompt to the version shown when it opened, even if the tree refreshes.
    const rename = {
      id: "rename:" + item.revision, label: "Rename", rename: "file" as const, workspaceRevision: item.revision,
      prompt: "File name", promptValue: filename(item.path),
    };
    groups.get(folder(item.path))?.push({
      id: item.id,
      documentId: item.id,
      previewTab: true,
      title: filename(item.path),
      icon: "file",
      draggable: true,
      actions: [open, ...external, move, rename, ...(canConfirm ? [trashNote(item.path, item.revision)] : [])],
    });
  }
  for (const children of groups.values())
    children.sort((a, b) => Number(!!b.children) - Number(!!a.children) || compare.compare(a.title, b.title));
  const sidebar: Sidebar = {
    id: data.workspace,
    title: "Files",
    rootLabel: "Root folder",
    workspaceFiles: { workspace: data.workspace, sectionId: "files", acceptDrops: true, ...fileTreeOptions,
      ...(canConfirm && { trashAttachments: true, renameAttachments: true }) },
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
    if (action === "new" && e.type === "sidebar_action") {
      const title = e.value?.trim() ?? "";
      const error = workspaceNameError(title, "note title");
      if (error) throw Error(error);
      const id = await ctx.workspace.markdown.create({
        workspace: data.workspace, folder: path, title: newNoteFilename(title), tags: [], body: "",
      });
      return ctx.tabs.open(id);
    }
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
  if (e.type === "sidebar_action" && action.startsWith("rename:")) {
    if (!item || action !== "rename:" + item.revision) throw Error("The note changed. Refresh and try again.");
    const value = e.value?.trim() ?? "";
    const error = workspaceNameError(value, "file name");
    if (error) throw Error(error);
    if (filename(item.path) !== value) await ctx.workspace.rename(item.id, item.revision, value);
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
