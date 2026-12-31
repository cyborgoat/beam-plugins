import { defineCommand, definePlugin, iconPicker, shortcuts, type SearchItem } from "@x21labs/beam-plugin-sdk";
import { destination, linkFields } from "./links.ts";
import { presetOptions, presets } from "./presets.ts";

type Draft = SearchItem & { url: string; prompt: string };
type State = { items: Draft[]; preset?: string; unreadable: boolean; query: string; draft?: Draft; original?: string; editing?: boolean;
  error?: string; urlEdited?: boolean };

function decode(data: string) {
  try {
    const parsed = JSON.parse(data);
    if (typeof parsed?.url === "string") {
      return { url: parsed.url, prompt: typeof parsed.prompt === "string" ? parsed.prompt : "" };
    }
  } catch { /* A damaged payload must not block the other links. */ }
}

function links(items: SearchItem[]) {
  const valid = items.flatMap(item => {
    const data = decode(item.data);
    return data ? [{ ...item, ...data }] : [];
  });
  return { items: valid, unreadable: valid.length !== items.length };
}

function edit(state: State, draft: Draft, preset?: string) {
  state.preset = preset;
  state.draft = draft;
  state.editing = state.items.some(item => item.id === draft.id);
  state.original = JSON.stringify(draft);
  state.urlEdited = false;
}

// Registered commands only accept the native search item fields.
function record({ url, prompt, ...item }: Draft): SearchItem {
  return item;
}

const blank = (): Draft => ({
  id: crypto.randomUUID(), name: "", alias: "", enabled: true, icon: "link",
  version: 0, data: "", url: "https://", prompt: "",
});
const editAction = { id: "edit", label: "Edit Quicklink", icon: "pencil", keybinding: shortcuts.edit };
const add = { id: "add", label: "Add Quicklink", icon: "plus", keybinding: shortcuts.new };
const save = { id: "save", label: "Save Quicklink", keybinding: shortcuts.save };
const toggle = (enabled: boolean) => ({ id: "toggle", label: enabled ? "Disable" : "Enable" });

const editor = defineCommand<State>({
  async init(ctx) { return { ...links(await ctx.searchItems.list()), query: "" }; },
  render({ items, preset, unreadable, query, draft, original, editing, error, urlEdited }) {
    if (draft) {
      const dirty = original !== JSON.stringify(draft);
      let value = "";
      let errors;
      try { value = destination(draft.url.trim(), "beam")!; }
      catch (e) { if (urlEdited) errors = { url: (e as Error).message }; }
      return {
        kind: "form", canGoBack: true, navigationKey: "editor", title: editing ? "Edit Quicklink" : "New Quicklink",
        preferredHeight: 680, dirty,
        confirmLeave: { cancelActionId: "cancel" },
        submitActionId: save.id, submitLabel: save.label,
        notice: error === errors?.url ? undefined : error, errors,
        fields: [
          ...(preset ? [{ kind: "select" as const, id: "preset", label: "Start from preset", value: preset, options: presetOptions }] : []),
          { kind: "text", id: "name", label: "Name", value: draft.name, required: true, maxLength: 100 },
          { kind: "text", id: "url", label: "Destination URL", value: draft.url, placeholder: "https://example.com?q={query}",
            insertText: draft.url.includes("{query}") ? undefined : { label: "Insert Parameter", value: "{query}" } },
          { kind: "text", id: "alias", label: "Alias", value: draft.alias, maxLength: 32 },
          { ...iconPicker("icon", "Icon", draft.icon), allowUpload: true },
          { kind: "text", id: "prompt", label: "Search prompt", value: draft.prompt, maxLength: 80 },
          { kind: "checkbox", id: "enabled", label: "Enabled", value: draft.enabled ? "true" : "false" },
        ],
        outputs: [{ label: "Preview", value }],
        actions: [save, { id: "cancel", label: "Cancel", confirmation: dirty ? {
          title: "Discard changes?", description: "Your unsaved edits will be lost.", confirmLabel: "Discard",
        } : undefined }],
      };
    }
    const filtered = items.filter(item => [item.name, item.alias, item.data].some(s =>
      s.toLowerCase().includes(query.toLowerCase()))).sort((a,b) => a.name.localeCompare(b.name));
    return {
      kind: "list", canGoBack: false, navigationKey: "links", title: "Saved links", searchPlaceholder: "Search Quicklinks", searchValue: query,
      status: unreadable ? { kind: "error", message: "Some links could not be read. Their saved data is unchanged." } : undefined,
      settingsRowMenu: true, headerActions: [add], actions: [add], emptyState: { title: "No matching links", action: add },
      sections: [
        { id: "links", title: "Saved links", items: filtered.map(item => ({
          id: item.id, title: item.name, subtitle: item.url, meta: item.enabled ? item.alias : "Disabled",
          leading: { kind: "icon" as const, icon: item.icon }, openAction: editAction,
          trailingAction: toggle(item.enabled),
          actions: [editAction, { id: "duplicate", label: "Duplicate", icon: "copy", keybinding: shortcuts.duplicate },
            toggle(item.enabled),
            { id: "delete", label: "Delete Quicklink", icon: "trash", payload: item.version, keybinding: shortcuts.delete, style: "destructive" as const,
              confirmation: { title: "Delete " + item.name + "?", description: "Remove this link and its alias.", confirmLabel: "Delete" } }],
        })) },
      ].filter(section => section.items.length),
    };
  },
  async onEvent(event, state, ctx) {
    if (event.type === "preferences_change") {
      // Keep the filter and any open draft, including its original version for conflict detection.
      Object.assign(state, links(await ctx.searchItems.list()));
      return;
    }
    const { draft } = state;
    state.error = undefined;
    if (event.type === "search_change") state.query = event.value;
    if (event.type === "form_change" && draft) {
      const field = event.fieldId;
      if (field === "preset" && state.preset) {
        const preset = presets.find(p => p.alias === event.value);
        if (!preset && event.value !== "blank") return;
        state.preset = event.value;
        const { name, url, icon, alias } = preset ?? blank();
        Object.assign(draft, { name, url, icon, alias: state.items.some(i => i.alias === alias) ? "" : alias });
        state.urlEdited = false;
      }
      if (field === "url") state.urlEdited = true;
      if (field === "enabled") draft.enabled = event.value === "true";
      if (field === "name" || field === "url" || field === "alias" || field === "prompt" || field === "icon")
        draft[field] = event.value;
    }
    if (event.type === "pop") {
      if (draft) state.draft = undefined;
      else if (ctx.presentation !== "settings") return ctx.popToRoot();
      return;
    }
    if (event.type === "form_submit" && draft) {
      try {
        const { id, name, alias, icon, version, enabled } = draft;
        if (state.editing && !state.items.some(item => item.id === id && item.version === version))
          throw Error("This Quicklink changed or was deleted in another window. Copy your edits before reopening it.");
        state.urlEdited = true;
        const url = draft.url.trim();
        if (!name.trim()) throw Error("Enter a name.");
        const fields = linkFields(url, draft.prompt.trim());
        // Keep any extra payload metadata when editing an older link.
        if (draft.data) fields.data = JSON.stringify({ ...JSON.parse(draft.data), url, prompt: draft.prompt.trim() });
        const items = await ctx.searchItems.save({ id, name: name.trim(), alias: alias.trim().toLowerCase(),
          icon, version, enabled, ...fields });
        Object.assign(state, links(items));
        state.draft = undefined;
        state.query = "";
        void ctx.showToast("Quicklink saved").catch(() => {});
      } catch (error) { state.error = (error as Error).message; }
    }
    if (event.type !== "action") return;
    if (event.actionId === "cancel") state.draft = undefined;
    if (event.actionId === "add") edit(state, blank(), "blank");
    const item = state.items.find(i => i.id === event.itemId);
    if (!item) return;
    if (event.actionId === "toggle") Object.assign(state, links(await ctx.searchItems.save({ ...record(item), enabled: !item.enabled })));
    if (event.actionId === "delete" && event.confirmed) {
      if (event.payload !== item.version) throw Error("This Quicklink changed. Review it before deleting.");
      Object.assign(state, links(await ctx.searchItems.remove(record(item))));
    }
    if (event.actionId === "edit" || event.actionId === "duplicate") {
      const copy = event.actionId === "duplicate" ? { id: crypto.randomUUID(), version: 0, alias: "" } : {};
      edit(state, { ...item, ...copy });
    }
  },
});

const open = defineCommand<void>({
  async init(ctx) {
    const { data, argument } = JSON.parse(ctx.argument ?? "{}");
    const link = decode(data);
    if (!link) throw Error("This Quicklink could not be read.");
    const { url } = link;
    const target = destination(url, argument);
    if (!target) throw Error("This link needs a search term. Edit and save it in Manage Quicklinks.");
    await ctx.openUrl(target);
    await ctx.closeLauncher();
  },
  render: () => ({ kind: "detail", title: "Opening Quicklink", metadata: [] }),
  onEvent() {},
});

definePlugin({ commands: { manage: editor, settings: editor, open } });
