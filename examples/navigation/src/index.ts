import { defineCommand, definePlugin } from "@x21labs/beam-plugin-sdk";

const items = ["Morning", "Afternoon", "Evening"].map((title) => ({ id: title, title }));
const show = defineCommand<{ query: string; selection: string }>({
  init: () => ({ query: "", selection: items[0].id }),
  render({ query, selection }) {
    return {
      kind: "detail",
      title: "Schedule",
      body: selection,
      metadata: [],
      sidebar: {
        id: "schedule",
        title: "Periods",
        selected: selection,
        search: query,
        sections: [
          {
            kind: "list",
            id: "periods",
            items: items.filter((i) => i.title.toLowerCase().includes(query.toLowerCase())),
          },
        ],
      },
    };
  },
  async onEvent(e, s, ctx) {
    if (e.type === "sidebar_select") s.selection = e.itemId;
    if (e.type === "sidebar_search") s.query = e.value;
    if (e.type === "pop") await ctx.popToRoot();
  },
});
definePlugin({ commands: { show } });
