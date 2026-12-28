import { defineCommand, definePlugin, type SidebarItem } from "@x21labs/beam-plugin-sdk";

const show = defineCommand<{ items: SidebarItem[]; body: string }>({
  async init(ctx) {
    if (!(await ctx.workspace.status())) await ctx.workspace.choose();
    const files = await ctx.workspace.list();
    return { items: files?.items.map((i) => ({ id: i.id, title: i.path })) ?? [], body: "Select a text file." };
  },
  render({ items, body }) {
    return {
      kind: "detail",
      title: "Reader",
      body,
      bodyFormat: "text",
      metadata: [],
      sidebar: {
        id: "files",
        title: "Files",
        sections: [{ kind: "list", id: "files", items }],
      },
    };
  },
  async onEvent(e, s, ctx) {
    if (e.type === "sidebar_select") s.body = (await ctx.workspace.readText(e.itemId)).body;
    if (e.type === "workspace_change")
      s.items = (await ctx.workspace.list())?.items.map((i) => ({ id: i.id, title: i.path })) ?? [];
    if (e.type === "pop") await ctx.popToRoot();
  },
});
definePlugin({ commands: { show } });
