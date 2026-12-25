import { defineCommand, definePlugin, iconPicker, type SearchItem } from "@x21labs/beam-plugin-sdk";
import { destination, linkFields } from "./links";
import { templates } from "./templates";

type Draft = SearchItem & { url: string; prompt: string };
type State = { items: SearchItem[]; query: string; draft?: Draft; error?: string };
const blank = (): Draft => ({
  id: crypto.randomUUID(), name: "", alias: "", enabled: true, icon: "link",
  version: 0, data: "", url: "https://", prompt: "",
});
const edit = { id: "edit", label: "Edit" };
const add = { id: "add", label: "Add Quicklink" };

const editor = defineCommand<State>({
  async init(ctx) { return { items: await ctx.searchItems.list(), query: "" }; },
  render({ items, query, draft, error }) {
    if (draft) {
      let value = "";
      let errors;
      try { value = destination(draft.url.trim(), "beam")!; }
      catch (e) { errors = { url: (e as Error).message }; }
      return {
        kind: "form", canGoBack: true, navigationKey: "editor", title: items.some(i => i.id === draft.id) ? "Edit Quicklink" : "New Quicklink",
        submitActionId: "save", submitLabel: "Save Quicklink", notice: error, errors,
        fields: [
          { kind: "text", id: "name", label: "Name", value: draft.name, required: true, maxLength: 100 },
          { kind: "text", id: "url", label: "Destination URL", value: draft.url, placeholder: "https://example.com?q={query}" },
          { kind: "text", id: "alias", label: "Alias", value: draft.alias, maxLength: 32 },
          { ...iconPicker("icon", "Icon", draft.icon), allowUpload: true },
          { kind: "text", id: "prompt", label: "Search prompt", value: draft.prompt, maxLength: 80 },
          { kind: "checkbox", id: "enabled", label: "Enabled", value: draft.enabled ? "true" : "false" },
        ],
        outputs: [{ label: "Preview", value }],
        actions: [{ id: "cancel", label: "Cancel" }],
      };
    }
    const filtered = items.filter(item => [item.name, item.alias, item.data].some(s =>
      s.toLowerCase().includes(query.toLowerCase()))).sort((a,b) => a.name.localeCompare(b.name));
    return {
      kind: "list", canGoBack: false, navigationKey: "links", title: "Saved links", searchPlaceholder: "Search Quicklinks", searchValue: query,
      headerActions: [add], actions: [add], emptyState: { title: "No matching links", action: add },
      sections: [
        { id: "links", title: "Saved links", items: filtered.map(item => ({
          id: item.id, title: item.name, subtitle: JSON.parse(item.data).url, meta: item.enabled ? item.alias : "Disabled",
          leading: { kind: "icon" as const, icon: item.icon }, openAction: edit,
          actions: [edit, { id: "duplicate", label: "Duplicate" },
            { id: "toggle", label: item.enabled ? "Disable" : "Enable" },
            { id: "delete", label: "Delete", style: "destructive" as const,
              confirmation: { title: "Delete " + item.name + "?", description: "Remove this link and its alias.", confirmLabel: "Delete" } }],
        })) },
        { id: "templates", title: "Templates", items: templates.filter(site =>
          !query && !items.some(item => JSON.parse(item.data).url === site.url)).map(site => ({
          id: "template:" + site.alias, title: site.name, subtitle: site.url, meta: site.alias,
          actions: [{ id: "template", label: "Use template" }],
        })) },
      ].filter(section => section.items.length),
    };
  },
  async onEvent(event, state, ctx) {
    const { draft } = state;
    state.error = undefined;
    if (event.type === "search_change") state.query = event.value;
    if (event.type === "form_change" && draft) {
      const field = event.fieldId;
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
        const url = draft.url.trim();
        if (!name.trim()) throw Error("Enter a name.");
        state.items = await ctx.searchItems.save({ id, name: name.trim(), alias: alias.trim().toLowerCase(), icon, version, enabled,
          ...linkFields(url, draft.prompt.trim()) });
        state.draft = undefined;
        state.query = "";
      } catch (error) { state.error = (error as Error).message; }
    }
    if (event.type !== "action") return;
    if (event.actionId === "cancel") state.draft = undefined;
    if (event.actionId === "add") state.draft = blank();
    if (event.actionId === "template") {
      const site = templates.find(s => "template:" + s.alias === event.itemId);
      if (site) state.draft = { ...blank(), ...site };
    }
    const item = state.items.find(i => i.id === event.itemId);
    if (!item) return;
    if (event.actionId === "toggle") state.items = await ctx.searchItems.save({ ...item, enabled: !item.enabled });
    if (event.actionId === "delete" && event.confirmed) state.items = await ctx.searchItems.remove(item);
    if (event.actionId === "edit" || event.actionId === "duplicate") {
      const copy = event.actionId === "duplicate" ? { id: crypto.randomUUID(), version: 0, alias: "" } : {};
      state.draft = { ...item, ...JSON.parse(item.data), ...copy };
    }
  },
});

const open = defineCommand<void>({
  async init(ctx) {
    const { data, argument } = JSON.parse(ctx.argument ?? "{}");
    const { url } = JSON.parse(data);
    const target = destination(url, argument);
    if (!target) throw Error("This link needs a search term. Edit and save it in Manage Quicklinks.");
    await ctx.openUrl(target);
    await ctx.closeLauncher();
  },
  render: () => ({ kind: "detail", title: "Opening Quicklink", metadata: [] }),
  onEvent() {},
});

definePlugin({ commands: { manage: editor, settings: editor, open } });
