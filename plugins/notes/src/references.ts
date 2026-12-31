import {
  mentionPage, type MentionBrowser, type MentionPageRequest, type MentionItem, type MentionItems, type WorkspaceListing,
} from "@x21labs/beam-plugin-sdk";
import { folder, groupName, stem } from "./draft.ts";

// Bind a group to its workspace and exact relative path. Never accept a free-form path from the model.
const folderId = (book: WorkspaceListing, path: string) => "folder:" + book.workspace + ":" + path;
export function resolveFolder(book: WorkspaceListing, id: unknown) {
  const path = book.folders.find(path => path && folderId(book, path) === id);
  if (!path) throw Error("This folder is unavailable. Select it again.");
  return path;
}

export function within(path: string, parent: string) {
  return groupName(path).startsWith(groupName(parent) + "/");
}

function references(book: WorkspaceListing, query: string, ids?: string[], parentId?: string, view: MentionPageRequest["view"] = "search") {
  const parent = parentId ? resolveFolder(book, parentId) : "";
  const needle = query.trim().toLowerCase();
  const terms = needle.split(/\s+/);
  const children = !needle && (view === "children" || view === "folders");
  const matches = (id: string, path: string) => {
    if (ids) return ids.includes(id);
    if (children) return folder(path) === parent;
    if (parent && !within(path, parent)) return false;
    const lower = groupName(path).toLowerCase();
    return terms.every(term => lower.includes(term));
  };
  const items: MentionItem[] = [];
  const counts = new Map<string, number>();
  for (const note of book.items) {
    if (note.problem) continue;
    const path = folder(note.path);
    if (view !== "recent" && view !== "items") {
      for (let p = path; p; p = folder(p)) counts.set(p, (counts.get(p) ?? 0) + 1);
    }
    if (view === "folders" || !matches(note.id, note.path)) continue;
    items.push({ id: note.id, title: stem(note.path), detail: groupName(path) });
  }
  if (ids || view === "folders" || view === "children" || view === "search") {
    for (const path of book.folders) {
      if (!path) continue;
      const id = folderId(book, path);
      if (!matches(id, path)) continue;
      const count = counts.get(path) ?? 0;
      items.push({ id, kind: "folder", title: groupName(path), detail: count + (count === 1 ? " note" : " notes") });
    }
  }
  // Workspace notes are already ordered by last modification.
  const rank = (item: MentionItem) => {
    const title = item.title.toLowerCase();
    return Number(item.kind === "folder") + (title === needle ? 4 : title.startsWith(needle) ? 2 : 0);
  };
  return items.sort((a, b) => rank(b) - rank(a));
}

export const mentionItems: MentionItems = async ({ query, ids }, ctx) => {
  const book = await ctx.workspace({ kind: "search", query: "", refresh: !!ids });
  return book ? references(book, query, ids, undefined, "items").slice(0, ids?.length ?? 40) : [];
};

export const mentionBrowser: MentionBrowser = {
  folders: true,
  async page(request, ctx) {
    const book = await ctx.workspace({ kind: "search", query: "" });
    if (!book) return { items: [] };
    return mentionPage(references(book, request.query, undefined, request.parentId, request.view), request);
  },
};
