import { defineWidget, type WorkspaceWidgetIndex, type WidgetDefinition } from "@x21labs/beam-plugin-sdk";

export const openNote = "beam:note:";
export const allNotes = "beam:notes";
const viewAll = { label: "View All", commandId: "list", argument: allNotes };

export const recentNotes: WidgetDefinition = {
  render({ record, page, size }) {
    if (record === null) return { text: "Recent notes are unavailable.", secondary: viewAll };
    const index: WorkspaceWidgetIndex = JSON.parse(record);
    if (!index.connected) return {
      text: "Connect a notes folder in Notebook.",
      secondary: { label: "Open Notebook", commandId: "list" },
    };
    const notes = index.items.sort((a, b) =>
      Number(b.flags.includes("pinned")) - Number(a.flags.includes("pinned")) || b.modified - a.modified || a.id.localeCompare(b.id));
    const { offset, limit } = page ?? { offset: 0, limit: size === "small" ? 3 : 5 };
    const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
    return {
      text: notes.length ? undefined : "No notes yet",
      rows: notes.slice(offset, offset + limit).map(note => ({
        id: note.id,
        title: note.title,
        detail: (note.flags.includes("pinned") ? "★  " : "") + date.format(note.modified),
        open: { label: "Edit Note", commandId: "list", argument: openNote + note.id },
      })),
      ...(page && { hasMore: offset + limit < notes.length }),
      refreshAt: index.watching ? undefined : Date.now() + 60000,
      primary: { label: "New Note", commandId: "new" },
      secondary: viewAll,
    };
  },
};

defineWidget("recent", recentNotes);
