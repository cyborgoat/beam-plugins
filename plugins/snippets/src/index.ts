import {
  defineCommand,
  definePlugin,
  libraryFilter,
  matchesQuery,
  readListPreference,
  saveListPreference,
  shortcuts,
  type CommandContext,
  type DetailView,
  type ActionItem,
} from "@x21labs/beam-plugin-sdk";

interface Snippet {
  id: string;
  version: 1;
  title: string;
  body: string;
  category: string;
  format: string;
  language: string;
  pinned: boolean;
}
interface State {
  unreadable: number;
  items: Snippet[];
  query: string;
  filter: string;
  selected?: string;
  draft?: Snippet;
  original?: string;
  full?: Snippet;
  prompt?: { item: Snippet; values: Record<string, string> };
  error?: string;
}
const create: ActionItem = {
  id: "snippet.new",
  label: "New Snippet",
  icon: "plus-circle",
  keybinding: shortcuts.new,
};
const copy = { id: "copy", label: "Copy Snippet", icon: "copy", keybinding: shortcuts.copy };
const editAction = { id: "snippet.edit", label: "Edit Snippet", icon: "pencil", keybinding: shortcuts.edit };
const pinAction = (pinned: boolean) => ({
  id: "pin", label: pinned ? "Unpin" : "Pin", icon: pinned ? "star-filled" : "star", showOnHover: !pinned,
});
const blank = (title = "", format = "Text"): Snippet => ({
  version: 1,
  id: "snippet-" + crypto.randomUUID(),
  title,
  body: "",
  category: "",
  language: "",
  format,
  pinned: false,
});
function edit(s: State, draft: Snippet) {
  s.draft = draft;
  s.original = JSON.stringify(draft);
  s.full = undefined;
}
function detail(item: Snippet): DetailView {
  return {
    kind: "detail",
    title: item.title,
    body: item.body,
    bodyFormat: item.format === "Code" ? "code" : "text",
    language: item.language?.trim().toLowerCase() || undefined,
    metadataStyle: "inline",
    metadata: [
      { label: "Format", value: item.format },
      ...(item.category ? [{ label: "Category", value: item.category }] : []),
    ],
    primaryAction: copy,
  };
}
const token = /\{([a-zA-Z][a-zA-Z0-9_]*)\}/g;
async function copySnippet(item: Snippet, s: State, ctx: CommandContext) {
  let text = item.body;
  if (item.format === "Template") {
    const now = new Date();
    const builtins = new Map([
      ["date", now.toLocaleDateString()],
      ["time", now.toLocaleTimeString()],
      ["datetime", now.toLocaleString()],
    ]);
    const names = [
      ...new Set(Array.from(text.matchAll(token), (m) => m[1]).filter((name) => !builtins.has(name))),
    ];
    const values = s.prompt?.values ?? Object.fromEntries(names.map((name) => [name, ""]));
    if (names.length && (!s.prompt || names.some((name) => !values[name].trim()))) {
      if (s.prompt) s.error = "Fill in every value before copying.";
      s.prompt = { item, values };
      return;
    }
    text = text.replace(token, (_, name) => builtins.get(name) ?? values[name]);
  }
  await ctx.copyText(text);
  s.prompt = undefined;
  await ctx.showToast("Copied");
}
async function save(s: State, item: Snippet, ctx: CommandContext) {
  await ctx.storage.setJson(item.id, item);
  s.items = [item, ...s.items.filter((x) => x.id !== item.id)];
}
function decode(key: string, raw: string | null): Snippet | undefined {
  if (!raw) return;
  let item;
  try { item = JSON.parse(raw); } catch { return; }
  if (item?.version !== 1 || item.id !== key || typeof item.title !== "string" || typeof item.body !== "string" ||
      !["Text", "Code", "Template"].includes(item.format ?? "Text")) return;
  return { ...item, format: item.format ?? "Text", pinned: item.pinned === true,
    category: typeof item.category === "string" ? item.category : "",
    language: typeof item.language === "string" ? item.language : "" };
}

async function load(ctx: CommandContext) {
  const keys = await ctx.storage.list();
  const ids = keys.filter(k => k.startsWith("snippet-"));
  const rows = await Promise.all(ids.map(async key => decode(key, await ctx.storage.get(key))));
  const items = rows.filter((item): item is Snippet => !!item);
  return { keys, items, unreadable: ids.length - items.length };
}

const command = defineCommand<State>({
  async init(ctx) {
    const { keys, items, unreadable } = await load(ctx);
    const s: State = {
      items, unreadable, query: ctx.commandId === "list" ? (ctx.argument ?? "") : "",
      filter: (await readListPreference(ctx.storage)).filter,
    };
    if (!unreadable && !keys.includes("started-v1")) {
      if (!items.length) {
        await save(
          s,
          {
            ...blank("Meeting follow-up"),
            body: "Hi {name},\n\nThanks for meeting on {date}. Here are the next steps we discussed.",
            category: "Work",
            format: "Template",
          },
          ctx,
        );
        await save(
          s,
          { ...blank("Signature"), body: "Best regards,\nAlex", category: "Work" },
          ctx,
        );
      }
      await ctx.storage.set("started-v1", "1");
    }
    if (ctx.commandId === "new") edit(s, blank(ctx.argument ?? "", ctx.preferences.default_format));
    return s;
  },
  render(s, ctx) {
    if (s.prompt)
      return {
        kind: "form", canGoBack: true, navigationKey: "fill",
        title: s.prompt.item.title,
        submitLabel: "Copy Snippet",
        submitActionId: "copy",
        notice: s.error || "Fill in the template, then copy the finished text.",
        fields: Object.entries(s.prompt.values).map(([id, value]) => ({
          kind: "text",
          id,
          label: id.replaceAll("_", " ").replace(/^./, c => c.toUpperCase()),
          placeholder: "Value for {" + id + "}",
          value,
          required: true,
        })),
      };
    if (s.full) return { ...detail(s.full), canGoBack: true, navigationKey: "preview" };
    const d = s.draft;
    if (d)
      return {
        kind: "form", canGoBack: ctx.commandId !== "new", navigationKey: "edit",
        editor: true, preferredHeight: 820, confirmLeave: {},
        layout: "composer",
        dirty: s.original !== JSON.stringify(d),
        title: s.items.some((x) => x.id === d.id) ? "Edit Snippet" : "New Snippet",
        submitActionId: "save",
        submitLabel: "Save Snippet",
        notice:
          s.error ||
          (d.format === "Template" ? "Use {date}, {time}, {datetime} or a prompt like {name}." : undefined),
        fields: [
          {
            kind: "text", id: "title", label: "Title", placeholder: "Snippet title",
            value: d.title, autoFocus: !d.title.trim(), required: true, maxLength: 150,
          },
          {
            kind: "textarea", id: "body", label: "Content", value: d.body, rows: 12,
            placeholder: d.format === "Code" ? "Paste your code…" : d.format === "Template" ? "Hi {name}, …" : "Text to copy…",
          },
          {
            kind: "select",
            id: "format",
            label: "Format",
            style: "segmented",
            value: d.format,
            options: [
              { label: "Text", value: "Text", icon: "file" },
              { label: "Code", value: "Code", icon: "code" },
              { label: "Template", value: "Template", icon: "copy" },
            ],
          },
          ...(d.format === "Code"
            ? [
                {
                  kind: "text" as const,
                  id: "language",
                  label: "Language",
                  placeholder: "e.g. javascript",
                  suggestions: ["javascript", "typescript", "python", "rust", "go", "bash", "json", "sql", "css", "xml", "yaml"],
                  value: d.language,
                },
              ]
            : []),
          { kind: "text", id: "category", label: "Category", placeholder: "e.g. Work", value: d.category },
        ],
      };
    const filter = libraryFilter(
      s.filter,
      "All Snippets",
      [...new Set(s.items.map((x) => x.category).filter(Boolean))].sort(),
    );
    const matches = s.items.filter(
      (x) =>
        (filter.value === "all" ||
          (filter.value === "pinned" ? x.pinned : filter.value === "group:" + x.category)) &&
        matchesQuery(s.query, x.title, x.category, x.body, x.language),
    );
    if (ctx.preferences.sort_order === "Title") matches.sort((a, b) => a.title.localeCompare(b.title));
    const sidePreview = ctx.preferences.side_preview !== "false";
    const selected = matches.find((x) => x.id === s.selected) ?? matches.find(x => x.pinned) ?? matches[0];
    return {
      kind: "list", canGoBack: false, navigationKey: "list",
      title: "Snippets",
      status: s.unreadable ? { kind: "error", message: "Some snippets could not be read. Their saved data is unchanged." } : undefined,
      searchPlaceholder: "Search snippets, categories or content…",
      searchValue: s.query,
      filter,
      split: sidePreview,
      preview: sidePreview && selected ? { itemId: selected.id, detail: detail(selected) } : undefined,
      actions: [create],
      primaryAction: create,
      emptyState: {
        title: s.items.length ? "No matching snippets" : "Save your first snippet",
        description: s.items.length ? "Try a different filter or create a snippet." : "Keep text, code and templates ready to copy.",
        action: create,
      },
      sections: [true, false]
        .map((pinned) => ({
          id: String(pinned),
          title: pinned ? "Pinned" : "Snippets",
          items: matches
            .filter((x) => x.pinned === pinned)
            .map((x) => ({
              id: x.id,
              title: x.title,
              subtitle: x.category || undefined,
              leading: {
                kind: "icon" as const,
                icon: x.format === "Code" ? "code" : x.format === "Template" ? "copy" : "file",
              },
              openAction: editAction,
              trailingAction: pinAction(pinned),
              actions: [
                copy,
                editAction,
                ...(sidePreview ? [] : [{ id: "view", label: "View Snippet" }]),
                { id: "duplicate", label: "Duplicate", keybinding: shortcuts.duplicate },
                pinAction(pinned),
                {
                  id: "delete",
                  keybinding: shortcuts.delete,
                  label: "Delete Snippet",
                  style: "destructive" as const,
                  group: 2,
                  confirmation: { title: "Delete snippet?", description: x.title, confirmLabel: "Delete" },
                },
              ],
            })),
        }))
        .filter((section) => section.items.length),
    };
  },
  async onEvent(e, s, ctx) {
    s.error = undefined;
    if (e.type === "pop") {
      if (s.prompt) s.prompt = undefined;
      else if (s.full) s.full = undefined;
      else if (s.draft && ctx.commandId !== "new") s.draft = undefined;
      else await ctx.popToRoot();
    } else if (e.type === "selection_change") s.selected = e.itemId;
    else if (e.type === "filter_change") {
      s.filter = e.value;
      await saveListPreference(ctx.storage, { filter: s.filter });
    }
    else if (e.type === "search_change") s.query = e.value;
    else if (e.type === "form_change") {
      if (s.prompt) s.prompt.values[e.fieldId] = e.value;
      else if (s.draft) s.draft = { ...s.draft, [e.fieldId]: e.value };
    } else if (e.type === "form_submit") {
      if (s.prompt) return copySnippet(s.prompt.item, s, ctx);
      const d = s.draft;
      if (!d) return;
      if (!d.title.trim() || !d.body.trim()) {
        s.error = "Enter a title and content.";
        return;
      }
      await save(s, { ...d, title: d.title.trim(), category: d.category.trim() }, ctx);
      s.draft = undefined;
      s.query = "";
      s.filter = "all";
      if (ctx.commandId === "new") await ctx.popToRoot();
    } else if (e.type === "action") {
      if (e.actionId === create.id) return edit(s, blank(s.query, ctx.preferences.default_format));
      const x = s.full ?? s.items.find((x) => x.id === e.itemId);
      if (!x) return;
      switch (e.actionId) {
        case "copy":
          return copySnippet(x, s, ctx);
        case "snippet.edit":
          return edit(s, { ...x });
        case "view":
          s.full = x;
          break;
        case "duplicate":
          return edit(s, { ...x, id: blank().id, title: x.title + " copy", pinned: false });
        case "pin":
          return save(s, { ...x, pinned: !x.pinned }, ctx);
        case "delete":
          if (e.confirmed) {
            await ctx.storage.remove(x.id);
            s.items = s.items.filter((item) => item.id !== x.id);
          }
          break;
      }
    }
  },
});
definePlugin({ preferredHeight: 560, commands: { list: command, new: command } });
