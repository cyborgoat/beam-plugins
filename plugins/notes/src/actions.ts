import { shortcuts } from "@x21labs/beam-plugin-sdk";

export const newGroup = { value: ":new:", label: "New Group…", icon: "plus-circle" };
export const open = { id: "open", label: "Open in Default Editor", keybinding: shortcuts.open, group: 2 };
const manager = /Mac/.test(navigator.platform) ? "Finder" : "File Explorer";
const revealLabel = "Reveal in " + manager;
export const reveal = { id: "reveal", label: revealLabel, icon: "folder", group: 2 };
export const trashNote = (path: string, revision?: string) => ({
  id: "trash", label: "Move to Trash", style: "destructive" as const,
  confirmation: { title: "Move to Trash?", description: path, confirmLabel: "Move to Trash", ...(revision && { value: revision }) },
});
export const groupActions = [
  { id: "group.rename", label: "Rename Group", group: 3 },
  { id: "group.reveal", label: "Reveal Group in " + manager, group: 3 },
  { id: "group.trash", label: "Move Group to Trash", style: "destructive" as const, group: 4 },
];
export const edit = { id: "note.edit", label: "Edit Note", keybinding: shortcuts.edit };
export const reload = {
  id: "reload", label: "Reload",
  confirmation: { title: "Reload from disk?", description: "Your edits in Beam will be discarded.", confirmLabel: "Reload" },
};
export const duplicate = { id: "duplicate", label: "Save a Copy", keybinding: shortcuts.duplicate };
