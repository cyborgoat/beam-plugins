import type { FormView } from "@x21labs/beam-plugin-sdk";
import { type Draft, edited as hasEdits } from "./draft.ts";
import type { State } from "./state.ts";
import { groupOptions } from "./library.ts";
import { newGroup, open, reveal, duplicate, editDraft, toggle, reload } from "./actions.ts";

export function editor(s: State, d: Draft): FormView {
  const options = groupOptions(s.data!);
  options.push(newGroup);
  const edited = hasEdits(s.draft,s.original);
  const modeAction = s.reading ? editDraft : toggle;
  return {
    kind: "form", editor: true, layout: "document",
    badge: { icon: "book", label: "Notebook" }, dirty: edited,
    title: s.reading ? "Preview Note" : d.id ? "Edit Note" : "New Note",
    submitLabel: s.conflict ? "Save a Copy" : "Save Note", submitActionId: s.conflict ? "duplicate" : "save",
    notice: s.conflict ? "File changed or moved. Save a copy to keep your edits, or reload to discard them."
      : s.error,
    toolbar: s.conflict && !s.reading ? [reload] : [modeAction],
    actions: [
      modeAction, ...(d.id ? [duplicate, open, reveal] : []),
      ...(d.id && (edited || s.conflict) ? [{ ...reload, group: 3 }] : []),
    ],
    fields: [
      {
        kind: "text", id: "title", label: "Note title", value: d.title,
        autoFocus: s.focus === "title" || !d.title, placeholder: "Note title", required: true,
      },
      {
        kind: "tags",
        id: "tags", label: "Tags", value: d.tags, suggestions: s.data!.tags,
        placeholder: "Add a tag…",
      },
      { kind: "textarea", id: "body", label: "Markdown", placeholder: "Start writing in Markdown…", rows: 8, value: d.body },
      {
        kind: "select", id: "folder", label: "Group", value: d.folder, options,
      },
    ],
  };
}
