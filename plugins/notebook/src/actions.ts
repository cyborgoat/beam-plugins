import { shortcuts } from "@x21labs/beam-plugin-sdk";

export const newGroup = { value: ":new:", label: "New Group…", icon: "plus-circle" };
export const open = { id: "open", label: "Open in Default Editor", keybinding: shortcuts.open, group: 2 };
export const reveal = { id: "reveal", label: "Reveal in Folder", icon: "folder", group: 2 };
export const edit = { id: "note.edit", label: "Edit Note", keybinding: shortcuts.edit };
export const toggle = { id: "preview", label: "Preview", icon: "eye" };
export const editDraft = { id: "back", label: "Edit", icon: "pencil", keybinding: shortcuts.edit };
export const reload = {
  id: "reload", label: "Reload",
  confirmation: { title: "Reload from disk?", description: "Your edits in Beam will be discarded.", confirmLabel: "Reload" },
};
export const duplicate = { id: "duplicate", label: "Save a Copy", keybinding: shortcuts.duplicate };
