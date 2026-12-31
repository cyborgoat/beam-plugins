import { manager, vaultSidebar, vaultEvent, vaults } from "./vaults.ts";
import type { State, Recovery } from "./state.ts";
import { groupActions, newGroup, edit } from "./actions.ts";
import { filterFor, groupOptions, actions, pinAction, hasTag, modifiedLabel } from "./library.ts";
import { editor } from "./editor.ts";
import { sharedTab, find, load, readRecoveries, pin, readPins } from "./workspace.ts";
import { draftRow, fileSidebar, handleSidebar, imageTabArgument, tabArgument } from "./sidebar.ts";
import { manageGroup, message } from "./groups.ts";
import { dirty, start, add, copyDraft, recoveryFor, removeCopy, changed, beginGroup, saveGroup, save } from "./session.ts";
import { allNotes, openNote } from "./widget.ts";
import { inFolder, filename, folder, fromFile, groupName, stem, tagValue } from "./draft.ts";
import { tools, mentionItems, mentionBrowser } from "./tools.ts";
import {
  defineCommand, definePlugin, shortcuts, workspaceNameError,
  type ActionItem, type CommandContext,
  type PluginEvent, type SidebarEvent,
} from "@x21labs/beam-plugin-sdk";

const create = { id: "note.new", label: "New Note", icon: "plus-circle", keybinding: shortcuts.new };
const refresh = { id: "refresh", label: "Refresh Notes", keybinding: shortcuts.refresh, group: 3 };

type Snapshot = Pick<State, "draftKey" | "editedAt" | "draft" | "original" | "focus" | "conflict" | "error"> & { workspace: string };

async function initialize(ctx: CommandContext): Promise<State> {
  const widget = ctx.commandId === "list" && (ctx.argument === allNotes || ctx.argument?.startsWith(openNote));
  const s: State = {
    recovered: [],
    query: !widget && ctx.commandId === "list" ? (ctx.argument ?? "") : "",
    filter: "all",
    pins: sharedTab(ctx) ? new Set() : await readPins(ctx),
    data: null,
  };
  await load(s, ctx);
  if (widget) s.filter = "all";
  if (sharedTab(ctx) && ctx.capabilities.includes("workspaceSwitching")) s.vaults = await vaults(ctx);
  if (ctx.presentation === "tab" && !s.data) throw new Error("Choose a vault before opening a tab.");
  return s;
}

async function resumeDraft(s: State, ctx: CommandContext, key: string) {
  if (!key.startsWith("draft:" + s.data?.workspace + ":")) throw Error("This draft is unavailable.");
  const copy = await ctx.storage.getJson<Recovery>(key);
  if (!copy || !s.data || copy.workspace !== s.data.workspace) throw Error("This draft is unavailable.");
  s.draftKey = key;
  s.editedAt = copy.modified;
  s.draft = copy.draft;
  s.original = copy.original;
  s.selected = copy.draft.id;
  // A conflict can share the latest revision while retaining an older field base.
  s.conflict = !!copy.draft.id && !!copy.conflict;
  if (copy.draft.id) await changed(s, ctx);
}

const command = defineCommand<State>({
  async init(ctx) {
    const s = await initialize(ctx);
    if (s.data && ctx.documentId) {
      const item = s.data.items.find(item => item.id === ctx.documentId);
      if (!item) throw new Error("This note is no longer available.");
      start(s, fromFile(item, await ctx.workspace.markdown.read(item.id)));
    } else if (s.data && ctx.commandId === "list" && ctx.argument?.startsWith(openNote)) {
      const item = find(s, ctx.argument.slice(openNote.length));
      if (item && !item.problem && !item.metadataError) {
        try {
          start(s, fromFile(item, await ctx.workspace.markdown.read(item.id)));
          s.selected = item.id;
        } catch { s.error = "This note is no longer available."; }
      } else s.error = "This note is no longer available.";
    } else if (s.data && ctx.commandId === "new") {
      if (sharedTab(ctx) && ctx.argument === imageTabArgument) return { ...s, imagePreview: true };
      if (sharedTab(ctx) && ctx.argument?.startsWith("draft:")) {
        await resumeDraft(s, ctx, ctx.argument);
        return s;
      }
      if (sharedTab(ctx) && ctx.argument) {
        const { workspace, folder } = JSON.parse(ctx.argument);
        if (workspace !== s.data.workspace || !s.data.folders.includes(folder)) throw Error("This group is no longer available.");
        s.filter = "group:" + folder;
        add(s, "");
      } else add(s, ctx.argument ?? "");
    }
    return s;
  },
  exportState({ draftKey, editedAt, draft, original, focus, conflict, error, data }) {
    if (!draft || !data) throw new Error("No note is open.");
    return { workspace: data.workspace, draftKey, editedAt, draft, original, focus, conflict, error } satisfies Snapshot;
  },
  async restoreState(snapshot, ctx) {
    const s = await initialize(ctx);
    const { workspace, draftKey, editedAt, draft, original, focus, conflict, error } = snapshot as Snapshot;
    if (!draft || workspace !== s.data?.workspace) throw new Error("The active vault changed while opening this tab.");
    Object.assign(s, { draftKey, editedAt, draft, original, focus, conflict, error });
    if (draft.id) await changed(s, ctx);
    return s;
  },
  render(s, ctx) {
    const data = s.data;
    if (!data) return manager.render(s.setup!, ctx);
    const recovery = recoveryFor(s);
    const tab = s.draft && ctx.capabilities.includes("standaloneWindow") ? {
      ...(ctx.presentation === "inline" ? { openInWindow: true } : {}),
      workspace: data.workspace,
      documentId: s.draft.id,
      ...(recovery && {resumeArgument: recovery.key}),
      newTabArgument: tabArgument(data.workspace, s.draft.folder),
      ...(!s.draft.id && { sidebarDraft: draftRow(s.draft) }),
      title: s.draft.title, dirty: dirty(s) || !!s.group?.name || !!s.conflict || (!s.draft.id && !!s.draft.title),
    } : undefined;
    const tree = sharedTab(ctx) ? fileSidebar(data, s.draft?.id, s.remappedIds, ctx.capabilities.includes("sidebarConfirmation")) : undefined;
    const sidebar = tree && s.vaults ? vaultSidebar(tree, s.vaults, s.expanded, ctx.locale) : tree;
    // The host owns the image and its path. This tab only supplies the shared file tree.
    if (s.imagePreview) return {
      kind: "detail", title: "Image", body: "", metadata: [], canGoBack: false, sidebar,
      tab: { workspace: data.workspace, title: "Image", dirty: false },
      ...(s.error && { status: { kind: "error" as const, message: s.error } }),
      aiPlaceholder: "Type @ to reference a note or folder…",
    };
    if (s.group) {
      const submit = { id: s.group.path ? "renameGroup" : "createGroup",
        label: s.group.path ? "Rename Group" : "Create Group", keybinding: shortcuts.save };
      return {
        recovery, sidebar, tab: ctx.presentation === "tab" ? tab : undefined,
        kind: "form", canGoBack: true, navigationKey: "group", title: s.group.path ? "Rename Group" : "New Group",
        submitLabel: submit.label, submitActionId: submit.id, actions: [submit],
        confirmLeave: s.draft || recovery ? undefined : {},
        errors: s.group.error ? { name: s.group.error } : undefined,
        dirty: s.group.name !== (s.group.path ? filename(s.group.path) : ""),
        fields: [
          { kind: "text", id: "name", label: "Group name", value: s.group.name, placeholder: "Design", required: true },
          ...(s.group.path ? [] : [{ kind: "select" as const, id: "parent", label: "Create inside", value: s.group.parent,
            options: groupOptions(data).map(option => option.value ? option : { ...option, label: "Vault root" }) }]),
        ],
      };
    }
    if (s.draft) return {
      ...editor(s, s.draft), sidebar, recovery, tab, aiPlaceholder: "Type @ to reference a note or folder…",
      markdownDocument: true, markdownImages: { workspace: data.workspace, folder: s.draft.folder },
      canGoBack: ctx.presentation !== "tab" && ctx.commandId !== "new", navigationKey: "editor",
    };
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
            accessories: ctx.openDocuments.includes(item.id) ? [{ text: "Open" }] : [],
            actions: [select],
          })),
        })).filter(section => section.items.length),
      };
    }
    const filter = filterFor(data, s.filter);
    const selectedGroup = filter.value.startsWith("group:") && filter.value.slice(6);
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
      kind: "list", canGoBack: false, navigationKey: "notes", title: "Notes", searchValue: s.query,
      aiPlaceholder: "Ask about your notes…",
      searchPlaceholder: "Search notes, groups, or #tags…", filter,
      trackSelection: true,
      header: warning ? { title: warning } : undefined,
      actions: [create, refresh, ...(selectedGroup ? groupActions.map(action => ({ ...action, payload: selectedGroup })) : [])],
      primaryAction: create,
      emptyState: {
        title: filtered ? "No matching notes" : "No Markdown notes yet",
        description: filtered ? "Create a note here or switch to All Notes." : "Create your first note or add Markdown files to your vault.",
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
            leading: { kind: "icon" as const, icon: "file" },
            trailingAction: pinAction(pinned),
            accessories: tags.length ? [
              { text: "#" + tags[0] + (tags.length > 1 ? " +" + (tags.length - 1) : ""), color: "muted" as const, tooltip: tags.join(", ") },
            ] : undefined,
            actions: actions(s, item),
          };
        }),
      })).filter(section => section.items.length)],
    };
  },
  async onEvent(e: PluginEvent, s, ctx) {
    if (!s.data && s.setup) {
      if (e.type === "pop" && !s.setup.edit) return ctx.popToRoot();
      await manager.onEvent(e, s.setup, ctx);
      if (s.setup.vaults.items.some(v => v.active && v.available)) {
        await load(s, ctx);
        if (s.data && ctx.commandId === "new") add(s, ctx.argument ?? "");
      }
      return;
    }
    if (e.type.startsWith("sidebar_") && s.data && sharedTab(ctx)) {
      try {
        if (s.vaults && await vaultEvent(e as SidebarEvent, s, ctx)) return;
        await handleSidebar(e as SidebarEvent, s.data, ctx);
      }
      catch (error) {
        // Prompt failures go back to the still-mounted field via the event acknowledgement.
        if (e.type === "sidebar_action" && (e.actionId.startsWith("vault.") || e.actionId === "new" || e.actionId === "group" || e.actionId === "group.rename" || e.actionId.startsWith("rename:"))) throw error;
        s.error = message(error);
      }
      return;
    }
    if (e.type === "agent_data_change" || e.type === "workspace_change") {
      if (s.vaults && (e.type === "workspace_change" || !e.folder)) s.vaults = await vaults(ctx);
      if (!sharedTab(ctx)) s.pins = await readPins(ctx);
      return e.type === "agent_data_change" ? changed(s, ctx, e.documents ?? {}, e.folder) : changed(s, ctx);
    }
    if (e.type === "tab_save") {
      if (s.group?.name) await saveGroup(s, ctx);
      else s.group = undefined;
      if (!s.group) await save(s, ctx);
      return;
    }
    if (e.type === "action" && e.actionId === "pick" && e.itemId && s.data) {
      return ctx.tabs.open(e.itemId);
    }
    if (e.type === "pop") {
      if (s.group) { s.group = undefined; return; }
      if (ctx.presentation === "tab") return ctx.tabs.close();
      if (s.draft) await removeCopy(s, ctx);
      if (!s.draft || ctx.commandId === "new") return ctx.popToRoot();
      start(s);
      await load(s, ctx);
      return;
    }
    if (e.type === "selection_change" && !s.draft && !s.group) {
      s.selected = e.itemId;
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
      if (s.data) await ctx.storage.setJson("view:list:" + s.data.workspace, {filter: s.filter});
      return;
    }
    if (e.type === "form_change") {
      if (s.group) {
        s.group = { ...s.group, [e.fieldId]: e.value, error: undefined };
      } else if (s.draft) {
        if (e.fieldId === "folder" && e.value === newGroup.value) return beginGroup(s);
        s.error = undefined;
        if (e.fieldId === "title" || e.fieldId === "folder") s.titleError = undefined;
        s.editedAt = Date.now();
        s.draft = e.fieldId === "folder" ? inFolder(s.draft, e.value) : { ...s.draft, [e.fieldId]: e.value };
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
    if (e.actionId.startsWith("group.") && s.data) {
      const path = e.payload;
      if (typeof path !== "string" || !path || s.filter !== "group:" + path || !s.data.folders.includes(path)) {
        s.error = "Select an existing group first.";
        return;
      }
      if (e.actionId === "group.rename") return beginGroup(s, path);
      s.error = undefined;
      try { await manageGroup(ctx, s.data, e.actionId, path); }
      catch (error) { s.error = message(error); }
      return;
    }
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
        await resumeDraft(s, ctx, key);
        return;
      }
      case create.id:
        return add(s, s.query.includes("#") || workspaceNameError(s.query) || /\.(md|markdown)$/i.test(s.query) ? "" : s.query);
      case "refresh":
        await load(s, ctx);
        return;
      case "reload":
        if (d?.id && e.confirmed) {
          const doc = await ctx.workspace.markdown.read(d.id);
          await removeCopy(s, ctx);
          start(s, { ...s.original!, ...doc, tags: tagValue(doc.tags) });
        }
        return;
      case "duplicate":
        if (d) return copyDraft(s, d);
    }
    const id = d?.id ?? e.itemId ?? s.selected;
    if (!id) return;
    if (e.actionId === "open" || e.actionId === "reveal") return e.actionId === "reveal" ? ctx.workspace.reveal(id) : ctx.workspace.markdown.open(id);
    if (e.actionId === "pin") return pin(s, ctx, id, !s.pins.has(id));
    const item = find(s, id);
    if (!item) return;
    if (e.actionId === "trash") {
      if (e.confirmed) {
        if (typeof e.payload !== "string") throw new Error("Refresh the note before moving it to Trash.");
        await ctx.workspace.trash(id, e.payload);
        s.pins.delete(id);
        await load(s, ctx);
      }
      return;
    }
    s.selected = id;
    const doc = await ctx.workspace.markdown.read(id);
    if (e.actionId === "copy") return ctx.copyText(doc.body);
    const draft = fromFile(item, doc);
    if (e.actionId === "duplicate") return copyDraft(s, draft);
    if (e.actionId === edit.id || e.actionId === "title") start(s, draft, e.actionId);
  },
});
definePlugin({ tools, mentionItems, mentionBrowser, preferredHeight: 540, commands: { list: command, new: command, vaults: manager, settings: manager } });
