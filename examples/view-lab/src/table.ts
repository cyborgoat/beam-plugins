import { defineCommand } from "@x21labs/beam-plugin-sdk";
import { handleItem, item } from "./shared";

const rows = ["Amber", "Blue", "Coral", "Green", "Indigo", "Purple", "Red", "Yellow"]
  .map((name, i) => ({
    ...item(name),
    cells: { name, count: (i * 17 + 4) % 31 },
    trend: [3, i + 1, 8, 5, i * 2, 6],
  }));

export const table = defineCommand({
  init: () => ({}),
  render() {
    return {
      canGoBack: false,
      kind: "table",
      title: "Color samples",
      pageSize: 4,
      columns: [{ id: "name", label: "Name" }, { id: "count", label: "Count", align: "right" }],
      rows,
    };
  },
  onEvent: (event, _, ctx) => handleItem(event, ctx),
});
