import { allNotes, openNote } from "./widget.ts";
import { detail, edited as hasEdits, mergeNote, folder, fromFile, groupName, invalid, stem, tagValue, type Draft } from "./draft.ts";
import { tools, mentionItems } from "./tools.ts";
import {
  defineCommand, definePlugin, parseTags, readListPreference, saveListPreference, shortcuts,
  type ActionItem, type CommandContext, type FormView,
  type ListFilter, type NoteItem, type NoteResults, type PluginEvent,
} from "@x21labs/beam-plugin-sdk";

interface Recovery {
  notebook: string;
  draft: Draft;
  original?: Draft;
  modified: number;
}
interface State {
  draftKey?: string;
  editedAt?: number;
  recovered: { key: string; title: string; modified: number }[];
  data: NoteResults | null;
  query: string;
  filter: string;
  pins: Set<string>;
  selected?: string;
  trashRevision?: { itemId: string; revision: string };
  draft?: Draft;
  original?: Draft;
  focus?: string;
  reading?: boolean;
  conflict?: boolean;
  error?: string;
  group?: { name: string; parent: string; error?: string };
}
const choose = { id: "choose", label: "Choose Folder", icon: "folder" };
const create = { id: "note.new", label: "New Note", icon: "plus-circle", keybinding: shortcuts.new };
const newGroup = { value: ":new:", label: "New Group…", icon: "plus-circle" };
const refresh = { id: "refresh", label: "Refresh Notes", keybinding: shortcuts.refresh, group: 3 };
const open = { id: "open", label: "Open in Default Editor", keybinding: shortcuts.open, group: 2 };
const reveal = { id: "reveal", label: "Reveal in Folder", icon: "folder", group: 2 };
const edit = { id: "note.edit", label: "Edit Note", keybinding: shortcuts.edit };
const toggle = { id: "preview", label: "Preview", icon: "eye" };
const editDraft = { id: "back", label: "Edit", icon: "pencil", keybinding: shortcuts.edit };
const reload = {
  id: "reload", label: "Reload",
  confirmation: { title: "Reload from disk?", description: "Your edits in Beam will be discarded.", confirmLabel: "Reload" },
};
const duplicate = { id: "duplicate", label: "Save a Copy", keybinding: shortcuts.duplicate };
const selectedFolder = (s: State) => s.filter.startsWith("group:") ? s.filter.slice(6) : "";
const find = (s: State, id?: string) => s.data?.items.find(item => item.id === id);
const dirty = (s: State) => hasEdits(s.draft, s.original);
function start(s: State, draft?: Draft, focus?: string) {
  s.draftKey = draft ? "draft:" + s.data!.notebook + ":" + crypto.randomUUID() : undefined;
  s.editedAt = Date.now();
  s.draft = s.original = draft;
  s.focus = focus;
  s.conflict = s.reading = false;
  s.error = undefined;
}
function add(s: State, title: string) {
  const tags = s.filter.startsWith("tag:") ? [s.filter.slice(4)] : [];
  start(s, { title, folder: selectedFolder(s), body: "", extension: "", header: "", tags: tagValue(tags) });
}
function copyDraft(s: State, d: Draft) {
  const key = s.draftKey;
  start(s, { ...d, id: undefined, revision: undefined, modified: undefined, title: d.title + " copy" }, "title");
  if (key) s.draftKey = key;
  s.original = undefined;
}
const explorer = (ctx: Pick<CommandContext, "capabilities">) => ctx.capabilities.includes("notebookExplorer");
const sharedTab = (ctx: CommandContext) => ctx.presentation === "tab" && explorer(ctx);
const fileRevision = (item?: NoteItem) =>
  item && "revision" in item && typeof item.revision === "string" ? item.revision : undefined;

// Trash must still confirm the revision selected by the user, even in a list-only view.
async function rememberRevision(s: State, ctx: CommandContext) {
  s.trashRevision = undefined;
  const item = find(s, s.selected);
  if (!item || item.problem || item.metadataError) return;
  try {
    const revision = fileRevision(item) ?? (await ctx.notes.readDocument(item.id)).revision;
    s.trashRevision = { itemId: item.id, revision };
  } catch {
    // A stale or unreadable selection cannot authorize deletion.
  }
}

const time = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const date = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
function modifiedLabel(modified: number, today: Date) {
  const day = new Date(modified);
  if (day.toDateString() === today.toDateString()) return time.format(day);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (day.toDateString() === yesterday.toDateString()) return "Yesterday";
  return day.getFullYear() === today.getFullYear() ? date.format(day) : day.toLocaleDateString();
}

function recoveryFor(s: State) {
  if (!s.draftKey || !s.draft || !s.data || (!dirty(s) && (s.draft.id || !s.draft.title))) return;
  const value: Recovery = { notebook: s.data.notebook, draft: s.draft, original: s.original, modified: s.editedAt! };
  return { key: s.draftKey, value: JSON.stringify(value) };
}

async function removeCopy(s: State, ctx: CommandContext) {
  if (s.draftKey) await ctx.storage.remove(s.draftKey);
}

async function readRecoveries(s: State, ctx: CommandContext) {
  s.recovered = [];
  if (!s.data || ctx.presentation !== "inline" || ctx.commandId !== "list") return;
  const prefix = "draft:" + s.data.notebook + ":";
  for (const key of await ctx.storage.list()) {
    if (!key.startsWith(prefix)) continue;
    try {
      const copy = await ctx.storage.getJson<Recovery>(key);
      if (!copy || copy.notebook !== s.data.notebook || typeof copy.draft?.title !== "string" ||
          typeof copy.draft.body !== "string" || !Number.isFinite(copy.modified)) continue;
      s.recovered.push({ key, title: copy.draft.title.trim() || "Untitled note", modified: copy.modified });
    } catch { s.error = "A recovery copy could not be loaded."; }
  }
  s.recovered.sort((a, b) => b.modified - a.modified);
}

const reconnect = "Reconnect the original notes folder before saving.";
async function load(s: State, ctx: CommandContext, rescan = true) {
  const data = await ctx.notes.search(s.query, rescan && !sharedTab(ctx));
  if (s.draft && s.data && s.data.notebook !== data?.notebook) {
    s.error = reconnect;
    return false;
  }
  s.data = data;
  if (!s.draft && rescan) await readRecoveries(s, ctx);
  if (s.data && s.filter !== "all") s.filter = filterFor(s.data, s.filter).value;
  if (!s.data || !find(s, s.selected)) s.trashRevision = undefined;
  if (s.error === reconnect) s.error = undefined;
  if (ctx.presentation !== "picker" && !s.draft && (rescan || !s.trashRevision)) await rememberRevision(s, ctx);
  return true;
}
type DocumentChanges = Record<string, string | null>;

async function changed(s: State, ctx: CommandContext, documents?: DocumentChanges) {
  const d = s.draft;
  if (s.selected && documents && Object.hasOwn(documents, s.selected)) {
    s.selected = documents[s.selected] ?? undefined;
  }
  if (!d) { await load(s, ctx); return; }
  if (!await load(s, ctx, !!documents)) return;
  if (!d.id) return;
  const nextId = documents?.[d.id];
  if (nextId === null && dirty(s)) { s.conflict = true; return; }
  if (nextId === null) {
    if (ctx.presentation === "tab" || ctx.commandId === "new") {
      add(s, "");
      s.error = "The previous note was moved to Trash.";
    } else {
      start(s);
      await rememberRevision(s, ctx);
    }
    return;
  }
  try {
    const id = nextId ?? d.id;
    if (id === d.id && d.revision && !s.conflict && fileRevision(find(s, id)) === d.revision) return;
    const doc = await ctx.notes.readDocument(id);
    if (id === d.id && doc.revision === d.revision && !s.conflict && !dirty(s)) return;
    // A move may take the note out of the current search.
    const item = find(s, id) ?? (await ctx.notes.search("", false))?.items.find(note => note.id === id);
    if (!item || !s.original) { s.conflict = true; return; }
    const hadEdits = dirty(s);
    const changedOnDisk = id !== d.id || doc.revision !== d.revision;
    Object.assign(s, mergeNote(s.original, d, fromFile(item, doc)));
    // A failed save can re-read the very same file. Keep its error visible.
    if (changedOnDisk) s.error = undefined;
    if (hadEdits && !dirty(s)) {
      await removeCopy(s, ctx).catch(() => ctx.showToast("Could not remove the old recovery copy."));
    }
  } catch {
    // Keep the in-memory draft if the note moves or disappears.
    s.conflict = true;
  }
}
async function pin(s: State, ctx: CommandContext, id: string, on: boolean) {
  const key = "pin-" + id;
  if (on) {
    await ctx.storage.set(key, "1");
    s.pins.add(id);
  } else {
    await ctx.storage.remove(key);
    s.pins.delete(id);
  }
}
function beginGroup(s: State) {
  s.group = { name: "", parent: s.draft?.folder ?? selectedFolder(s) };
}
async function saveGroup(s: State, ctx: CommandContext) {
  const g = s.group!;
  if (invalid(g.name)) {
    g.error = "Enter a group name without slashes, reserved characters or leading or trailing dots.";
    return;
  }
  try {
    const path = await ctx.notes.createFolder(s.data!.notebook, g.parent, g.name);
    if (s.draft) s.draft = { ...s.draft, folder: path };
    else { s.filter = "group:" + path; s.query = ""; }
    s.group = undefined;
    await load(s, ctx);
  } catch (error) {
    if (!s.group) throw error;
    g.error = String(error);
  }
}
async function save(s: State, ctx: CommandContext) {
  const d = s.draft;
  if (!d || s.conflict) return;
  if (d.id && !dirty(s)) {
    if (ctx.presentation === "tab") return;
    start(s);
    await load(s, ctx);
    return;
  }
  if (invalid(d.title)) {
    s.error = "Enter a title without slashes, reserved characters or leading or trailing dots.";
    return;
  }
  const name = d.title.trim();
  const title = d.extension && name !== s.original?.title && /\.(md|markdown)$/i.test(name)
    ? name.replace(/\.(md|markdown)$/i, d.extension) : name + d.extension;
  let id = d.id;
  try {
    const input = { notebook: s.data!.notebook, folder: d.folder, title, tags: parseTags(d.tags), body: d.body };
    id = d.id ? await ctx.notes.updateDocument(d.id, d.revision!, input)
      : await ctx.notes.createDocument(input, d.header);
  } catch (error) {
    s.error = String(error);
    if (d.id) await changed(s, ctx);
    return;
  }
  await removeCopy(s, ctx).catch(() => ctx.showToast("Note saved. A recovery copy could not be removed."));
  if (ctx.presentation !== "tab") start(s);
  if (!explorer(ctx) && d.id && id && id !== d.id && s.pins.has(d.id)) {
    try {
      await pin(s, ctx, id, true);
      await pin(s, ctx, d.id, false);
    } catch { await ctx.showToast("Saved note, but could not transfer its pin."); }
  }
  if (ctx.presentation === "tab") {
    // Notes use path-based IDs. Reindex before reading a new or renamed file.
    s.query = "";
    s.error = undefined;
    s.selected = id;
    try {
      await load(s, ctx);
      const item = find(s, id);
      if (!item || !id || s.error) throw new Error("Could not reload the saved note.");
      const doc = await ctx.notes.readDocument(id);
      const saved = fromFile(item, doc);
      if (JSON.stringify(parseTags(d.tags)) !== JSON.stringify(doc.tags) ||
          doc.body.replaceAll("\r\n", "\n") !== d.body.replaceAll("\r\n", "\n")) {
        s.draft = { ...d, id };
        s.conflict = true;
        return;
      }
      const reading = s.reading;
      start(s, saved);
      s.reading = reading;
    } catch (error) {
      s.draft = { ...d, id };
      s.conflict = true;
      s.error = String(error);
    }
    return;
  }
  if (ctx.commandId === "new") return ctx.popToRoot();
  if (id !== d.id) {
    s.query = "";
    if (s.filter.startsWith("group:")) s.filter = "group:" + d.folder;
    else if (s.filter === "pinned" && !d.id) s.filter = "all";
  }
  if (s.filter.startsWith("tag:") && !hasTag(d.tags, s.filter.slice(4))) s.filter = "all";
  s.selected = id;
  await load(s, ctx);
}
function hasTag(tags: string[] | string, value: string) {
  return (typeof tags === "string" ? parseTags(tags) : tags).some(tag => tag.toLowerCase() === value.toLowerCase());
}
function actions(s: State, item: NoteItem, previewFirst: boolean): ActionItem[] {
  const pinned = s.pins.has(item.id);
  const pinAction = { id: "pin", label: pinned ? "Unpin" : "Pin", icon: "star", group: 1 };
  if (item.problem || item.metadataError) return [open, reveal, pinAction];
  const view = { id: "view", label: "Preview Note", icon: "eye" };
  return [
    ...(previewFirst ? [view, edit] : [edit, view]),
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
function groupOptions(data: NoteResults) {
  return data.folders.map(value => ({ value, label: groupName(value), icon: "folder" }));
}
function filterFor(data: NoteResults, value: string): ListFilter {
  const groups = [
    { options: [{ value: "all", label: "All Notes" }, { value: "pinned", label: "Pinned", icon: "star" },
      { value: "group:", label: "Ungrouped", icon: "inbox" }, newGroup] },
    { title: "Groups", options: data.folders.filter(Boolean).map(path => ({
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
function editor(s: State, d: Draft): FormView {
  const options = groupOptions(s.data!);
  options.push(newGroup);
  const edited = dirty(s);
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

const documentKey = (data: NoteResults, id: string) => data.notebook + "/" + id;
type Snapshot = Pick<State, "draftKey" | "editedAt" | "draft" | "original" | "focus" | "reading" | "conflict" | "error"> & { notebook: string };

async function readPins(ctx: CommandContext) {
  return new Set((await ctx.storage.list()).filter(key => key.startsWith("pin-")).map(key => key.slice(4)));
}

async function initialize(ctx: CommandContext): Promise<State> {
  const widget = ctx.commandId === "list" && (ctx.argument === allNotes || ctx.argument?.startsWith(openNote));
  const s: State = {
    recovered: [],
    query: !widget && ctx.commandId === "list" ? (ctx.argument ?? "") : "",
    filter: widget || ctx.presentation === "picker" ? "all" : (await readListPreference(ctx.storage)).filter,
    pins: sharedTab(ctx) ? new Set() : await readPins(ctx),
    data: null,
  };
  await load(s, ctx);
  if (ctx.presentation === "tab" && !s.data) throw new Error("Connect your notes folder before opening a tab.");
  return s;
}

const command = defineCommand<State>({
  async init(ctx) {
    const s = await initialize(ctx);
    if (s.data && ctx.documentId) {
      const item = s.data.items.find(item => documentKey(s.data!, item.id) === ctx.documentId);
      if (!item) throw new Error("This note is no longer available.");
      start(s, fromFile(item, await ctx.notes.readDocument(item.id)));
    } else if (s.data && ctx.commandId === "list" && ctx.argument?.startsWith(openNote)) {
      const item = find(s, ctx.argument.slice(openNote.length));
      if (item && !item.problem && !item.metadataError) {
        try {
          start(s, fromFile(item, await ctx.notes.readDocument(item.id)));
          s.selected = item.id;
        } catch { s.error = "This note is no longer available."; }
      } else s.error = "This note is no longer available.";
    } else if (s.data && ctx.commandId === "new") {
      if (sharedTab(ctx) && ctx.argument) {
        const { notebook, folder } = JSON.parse(ctx.argument);
        if (notebook !== s.data.notebook || !s.data.folders.includes(folder)) throw Error("This group is no longer available.");
        s.filter = "group:" + folder;
        add(s, "");
      } else add(s, ctx.argument ?? "");
    }
    return s;
  },
  exportState({ draftKey, editedAt, draft, original, focus, reading, conflict, error, data }) {
    if (!draft || !data) throw new Error("No note is open.");
    return { notebook: data.notebook, draftKey, editedAt, draft, original, focus, reading, conflict, error } satisfies Snapshot;
  },
  async restoreState(snapshot, ctx) {
    const s = await initialize(ctx);
    const { notebook, draftKey, editedAt, draft, original, focus, reading, conflict, error } = snapshot as Snapshot;
    if (!draft || notebook !== s.data?.notebook) throw new Error("The notes folder changed while opening this tab.");
    Object.assign(s, { draftKey, editedAt, draft, original, focus, reading, conflict, error });
    if (draft.id) await changed(s, ctx);
    return s;
  },
  render(s, ctx) {
    const data = s.data;
    if (!data) return {
      kind: "list", canGoBack: false, navigationKey: "notes", title: "Notebook", searchValue: s.query, sections: [], primaryAction: choose,
      emptyState: { title: "Connect a notes folder", action: choose,
        description: "Choose a folder to browse Markdown files and use its subfolders as groups." },
    };
    const tab = s.draft && ctx.capabilities.includes("standaloneWindow") ? {
      ...(ctx.presentation === "inline" ? { openInWindow: true } : {}),
      ...(explorer(ctx) ? { notebook: data.notebook } : {}),
      documentId: s.draft.id ? documentKey(data, s.draft.id) : undefined,
      title: s.draft.title, dirty: dirty(s) || !!s.group?.name || !!s.conflict || (!s.draft.id && !!s.draft.title),
    } : undefined;
    const recovery = recoveryFor(s);
    if (s.group) return {
      recovery, tab: ctx.presentation === "tab" ? tab : undefined,
      kind: "form", canGoBack: true, navigationKey: "group", title: "New Group", submitLabel: "Create Group", submitActionId: "createGroup",
      notice: s.group.error, dirty: !!s.group.name,
      fields: [
        { kind: "text", id: "name", label: "Group name", value: s.group.name, placeholder: "Design", required: true },
        { kind: "select", id: "parent", label: "Create inside", value: s.group.parent,
          options: groupOptions(data).map(option => option.value ? option : { ...option, label: "Notes folder" }) },
      ],
    };
    if (s.draft) {
      const context = { aiPlaceholder: "Type @ to reference a saved note…", recovery, tab };
      if (s.reading && !ctx.capabilities.includes("markdownPreview")) {
        return { ...detail(s.draft), ...context, canGoBack: true, navigationKey: "read",
          toolbar: [editDraft], primaryAction: editDraft, actions: [editDraft, ...(s.draft.id ? [open, reveal] : [])] };
      }
      return { ...editor(s, s.draft), ...context, markdownDocument: true,
        ...(s.reading && { markdownPreview: true }),
        canGoBack: !!s.reading || (ctx.presentation !== "tab" && ctx.commandId !== "new"), navigationKey: "editor" };
    }
    if (ctx.presentation === "picker") {
      const candidates = data.items.filter(item => !item.problem && !item.metadataError);
      const select = { id: "pick", label: "Open Note" };
      return {
        kind: "list", canGoBack: false, title: "Open Note", searchValue: s.query, searchPlaceholder: "Search notes, groups, or #tags…",
        emptyState: { title: "No matching notes" },
        sections: [true, false].map(pinned => ({
          id: String(pinned), title: pinned ? "Pinned" : "Recently modified",
          items: candidates.filter(item => s.pins.has(item.id) === pinned).map(item => ({
            id: item.id, title: stem(item.path), subtitle: groupName(folder(item.path)),
            accessories: ctx.openDocuments.includes(documentKey(data, item.id)) ? [{ text: "Open" }] : [],
            actions: [select],
          })),
        })).filter(section => section.items.length),
      };
    }
    const filter = filterFor(data, s.filter);
    const matches = data.items.filter(item => {
      if (filter.value === "pinned") return s.pins.has(item.id);
      if (filter.value.startsWith("tag:")) return hasTag(item.tags ?? [], filter.value.slice(4));
      return filter.value === "all" || filter.value === "group:" + folder(item.path);
    });
    const alphabetical = ctx.preferences.sort_order === "Title";
    if (alphabetical) matches.sort((a, b) => stem(a.path).localeCompare(stem(b.path)));
    const today = new Date();
    const warning = s.error || (data.warning ? "Some folders could not be read"
      : !data.watching ? "Use Refresh Notes to check for external changes" : undefined);
    const filtered = s.query || filter.value !== "all";
    const copies = filtered ? [] : s.recovered;
    const restore = { id: "recover", label: "Restore Draft" };
    const discard: ActionItem = { id: "forget", label: "Discard Draft", style: "destructive", group: 4,
      confirmation: { title: "Discard this draft?", description: "Only the unsaved recovery copy will be removed.", confirmLabel: "Discard" } };
    return {
      kind: "list", canGoBack: false, navigationKey: "notes", title: "Notebook", searchValue: s.query,
      aiPlaceholder: "Ask about your notes…",
      searchPlaceholder: "Search notes, groups, or #tags…", filter,
      trackSelection: true,
      header: warning ? { title: warning } : undefined,
      actions: [create, refresh], primaryAction: create,
      emptyState: {
        title: filtered ? "No matching notes" : "No Markdown notes yet",
        description: filtered ? "Create a note here or switch to All Notes." : "Create your first note or add Markdown files to your folder.",
        action: create,
      },
      sections: [...(copies.length ? [{ id: "recovery", title: "Recovered Drafts", items: copies.map(copy => ({
        id: copy.key, title: copy.title, meta: new Date(copy.modified).toLocaleString(),
        leading: { kind: "icon" as const, icon: "history" }, primaryAction: restore, actions: [restore, discard],
      })) }] : []), ...[true, false].map(pinned => ({
        id: String(pinned), title: pinned ? "Pinned" : alphabetical ? "Notes" : "Recently modified",
        items: matches.filter(item => s.pins.has(item.id) === pinned).map(item => {
          const tags = item.tags ?? [];
          return {
            id: item.id, title: stem(item.path),
            subtitle: groupName(folder(item.path)) + (item.problem || item.metadataError ? " · Read only" : ""),
            meta: modifiedLabel(item.modified, today),
            leading: { kind: "icon" as const, icon: pinned ? "star" : "file", color: pinned ? "amber" as const : "muted" as const },
            accessories: tags.length ? [
              { text: "#" + tags[0] + (tags.length > 1 ? " +" + (tags.length - 1) : ""), color: "muted" as const, tooltip: tags.join(", ") },
            ] : undefined,
            actions: actions(s, item, ctx.preferences.primary_action === "Preview Note"),
          };
        }),
      })).filter(section => section.items.length)],
    };
  },
  async onEvent(e: PluginEvent, s, ctx) {
    if (e.type === "agent_data_change" || e.type === "notes_change") {
      if (!sharedTab(ctx)) s.pins = await readPins(ctx);
      return changed(s, ctx, e.type === "agent_data_change" ? e.documents ?? {} : undefined);
    }
    if (e.type === "tab_save") {
      if (s.group?.name) await saveGroup(s, ctx);
      else s.group = undefined;
      if (!s.group) {
        s.reading = false;
        await save(s, ctx);
      }
      return;
    }
    if (e.type === "action" && e.actionId === "pick" && e.itemId && s.data) {
      return ctx.tabs.open(documentKey(s.data, e.itemId));
    }
    if (e.type === "pop") {
      if (s.group) { s.group = undefined; return; }
      if (s.reading) { s.reading = false; return; }
      if (ctx.presentation === "tab") return ctx.tabs.close();
      if (s.draft) await removeCopy(s, ctx);
      if (!s.draft || ctx.commandId === "new") return ctx.popToRoot();
      start(s);
      await load(s, ctx);
      return;
    }
    if (e.type === "selection_change" && !s.draft && !s.group) {
      s.selected = e.itemId;
      if (ctx.presentation !== "picker") return rememberRevision(s, ctx);
      return;
    }
    if (e.type === "search_change") {
      s.query = e.value;
      await load(s, ctx, false);
      return;
    }
    if (e.type === "filter_change") {
      if (e.value === newGroup.value) return beginGroup(s);
      s.filter = e.value;
      await saveListPreference(ctx.storage, { filter: s.filter });
      return;
    }
    if (e.type === "form_change") {
      if (s.group) {
        s.group = { ...s.group, [e.fieldId]: e.value, error: undefined };
      } else if (s.draft) {
        if (e.fieldId === "folder" && e.value === newGroup.value) return beginGroup(s);
        s.error = undefined;
        s.editedAt = Date.now();
        s.draft = { ...s.draft, [e.fieldId]: e.value };
        if (!dirty(s) && (s.draft.id || !s.draft.title)) await removeCopy(s, ctx);
      }
      return;
    }
    if (e.type === "form_submit") {
      if (s.group) return saveGroup(s, ctx);
      if (e.actionId === "duplicate" && s.draft) return copyDraft(s, s.draft);
      return save(s, ctx);
    }
    if (e.type !== "action") return;
    const d = s.draft;
    switch (e.actionId) {
      case "transferred":
        // A launcher with an active AI conversation stays mounted after opening a tab.
        if (ctx.presentation === "inline" && s.draft) {
          start(s);
          await load(s, ctx);
        }
        return;
      case "recover":
      case "forget": {
        const key = e.itemId;
        if (!key || !s.recovered.some(r => r.key === key) || !(await ctx.storage.list()).includes(key)) {
          await load(s, ctx);
          return;
        }
        if (e.actionId === "forget") {
          if (e.confirmed) { await ctx.storage.remove(key); await readRecoveries(s, ctx); }
          return;
        }
        const copy = await ctx.storage.getJson<Recovery>(key);
        if (!copy || !s.data || copy.notebook !== s.data.notebook) throw Error("This draft is unavailable.");
        s.draftKey = key;
        s.editedAt = copy.modified;
        s.draft = copy.draft;
        s.original = copy.original;
        s.selected = copy.draft.id;
        s.conflict = false;
        if (copy.draft.id) await changed(s, ctx);
        return;
      }
      case "choose":
        if (await ctx.notes.choose()) {
          await load(s, ctx);
          if (ctx.commandId === "new") add(s, ctx.argument ?? "");
        }
        return;
      case create.id:
        return add(s, s.query.includes("#") || invalid(s.query) || /\.(md|markdown)$/i.test(s.query) ? "" : s.query);
      case "refresh":
        await load(s, ctx);
        return;
      case "preview":
        s.reading = true;
        return;
      case "back":
        s.reading = false;
        return;
      case "reload":
        if (d?.id && e.confirmed) {
          const doc = await ctx.notes.readDocument(d.id);
          await removeCopy(s, ctx);
          start(s, { ...s.original!, ...doc, tags: tagValue(doc.tags) });
        }
        return;
      case "duplicate":
        if (d) return copyDraft(s, d);
    }
    const id = d?.id ?? e.itemId ?? s.selected;
    if (!id) return;
    if (e.actionId === "open" || e.actionId === "reveal") return ctx.notes.open(id, e.actionId === "reveal");
    if (e.actionId === "pin") return pin(s, ctx, id, !s.pins.has(id));
    const item = find(s, id);
    if (!item) return;
    if (e.actionId === "trash") {
      if (e.confirmed) {
        if (typeof e.payload !== "string") throw new Error("Refresh the note before moving it to Trash.");
        await ctx.notes.trash(id, e.payload);
        if (s.pins.has(id)) await pin(s, ctx, id, false);
        await load(s, ctx);
      }
      return;
    }
    s.selected = id;
    const doc = await ctx.notes.readDocument(id);
    if (e.actionId === "copy") return ctx.copyText(doc.body);
    const draft = fromFile(item, doc);
    if (e.actionId === "duplicate") return copyDraft(s, draft);
    if (e.actionId === edit.id || e.actionId === "title" || e.actionId === "view") {
      start(s, draft, e.actionId);
      s.reading = e.actionId === "view";
    }
  },
});
definePlugin({ tools, mentionItems, preferredHeight: 540, commands: { list: command, new: command } });
