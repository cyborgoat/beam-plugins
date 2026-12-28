import { parseTags, shortcuts, type ActionItem, type ListFilter, type WorkspaceItem, type WorkspaceListing } from "@x21labs/beam-plugin-sdk";
import { groupName } from "./draft.ts";
import type { State } from "./state.ts";
import { newGroup, open, reveal, edit, duplicate } from "./actions.ts";

const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
export function modifiedLabel(modified: number, today: Date) {
  const day = new Date(modified);
  if (day.toDateString() === today.toDateString()) return time.format(day);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (day.toDateString() === yesterday.toDateString()) return "Yesterday";
  return day.getFullYear() === today.getFullYear() ? date.format(day) : day.toLocaleDateString();
}

export function hasTag(tags: string[] | string, value: string) {
  return (typeof tags === "string" ? parseTags(tags) : tags).some(tag => tag.toLowerCase() === value.toLowerCase());
}
export function actions(s: State, item: WorkspaceItem): ActionItem[] {
  const pinned = s.pins.has(item.id);
  const pinAction = { id: "pin", label: pinned ? "Unpin" : "Pin", icon: "star", group: 1 };
  if (item.problem || item.metadataError) return [open, reveal, pinAction];
  return [
    edit,
    { id: "title", label: "Rename", keybinding: shortcuts.rename },
    pinAction,
    { id: "copy", label: "Copy Markdown", keybinding: shortcuts.copy, group: 2 },
    { ...duplicate, label: "Duplicate", group: 2 }, open, reveal,
    {
      id: "trash", keybinding: shortcuts.delete, label: "Move to Trash", group: 4, style: "destructive",
      payload: s.trashRevision?.itemId === item.id ? s.trashRevision.revision : undefined,
      confirmation: { title: "Move to Trash?", description: item.path, confirmLabel: "Move to Trash" },
    },
  ];
}
// The SDK's default image folder should only appear as a group if it has notes.
export function noteFolders(data: WorkspaceListing) {
  const assets = (path: string) => /^assets(?:[\\/]|$)/.test(path);
  return data.items.some(item => assets(item.path)) ? data.folders : data.folders.filter(path => !assets(path));
}
export function groupOptions(data: WorkspaceListing) {
  return noteFolders(data).map(value => ({ value, label: groupName(value), icon: "folder" }));
}
export function filterFor(data: WorkspaceListing, value: string): ListFilter {
  const groups = [
    { options: [{ value: "all", label: "All Notes" }, { value: "pinned", label: "Pinned", icon: "star" },
      { value: "group:", label: "Ungrouped", icon: "inbox" }, newGroup] },
    { title: "Groups", options: noteFolders(data).filter(Boolean).map(path => ({
      value: "group:" + path, label: groupName(path), icon: "folder",
    })) },
    { title: "Tags", options: (data.tags ?? []).map(tag => ({ value: "tag:" + tag, label: "#" + tag, icon: "tag" })) },
  ].filter(group => group.options.length);
  const option = groups.flatMap(g => g.options).find(o => o.value === value) ?? groups[0].options[0];
  return {
    id: "library", ...option, searchable: true, placeholder: "Find a group or tag…",
    groups: groups.map(group => ({ ...group, options: group.options.map(o => ({ ...o, checked: o.value === option.value })) })),
  };
}
