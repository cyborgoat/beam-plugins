import { defineCommand } from "@x21labs/beam-plugin-sdk";
import { handleItem, item } from "./shared";

const icons = [
  ["Tree", "🌲"], ["Flower", "🌸"], ["Sun", "☀️"], ["Moon", "🌙"],
  ["Ocean", "🌊"], ["Leaf", "🍃"], ["Apple", "🍎"], ["Cloud", "☁️"],
].map(([title, emoji]) => ({ ...item(title), emoji }));

export const grid = defineCommand<{ query: string }>({
  init: ctx => ({ query: ctx.argument ?? "" }),
  render({ query }) {
    const items = icons.filter(icon => icon.title.toLowerCase().includes(query.trim().toLowerCase()));
    return {
      canGoBack: false,
      kind: "grid",
      title: "Emoji",
      columns: 4,
      searchValue: query,
      searchPlaceholder: "Search emoji by name…",
      sections: [{ id: "nature", title: "Nature", items }],
    };
  },
  onEvent(event, state, ctx) {
    if (event.type === "search_change") state.query = event.value;
    return handleItem(event, ctx);
  },
});
