import { defineCommand } from "@x21labs/beam-plugin-sdk";

export const detail = defineCommand<{ expanded: boolean }>({
  init: () => ({ expanded: false }),
  render({ expanded }, ctx) {
    const markdown = expanded && ctx.capabilities.includes("markdown");
    const summary = "A mysterious map sends Jim Hawkins to sea.";
    const action = { id: "toggle", label: expanded ? "Show summary" : "Read more" };
    return {
      kind: "detail",
      title: "Treasure Island",
      metadata: [
        { label: "Author", value: "Robert Louis Stevenson" },
        { label: "Published", value: "1883" },
      ],
      bodyFormat: markdown ? "markdown" : "text",
      body: expanded
        ? (markdown ? "## Adventure" : "Adventure") + "\n\n" + summary + " Who can he trust aboard the ship?"
        : summary,
      primaryAction: action,
      actions: [action],
    };
  },
  onEvent(event, state, ctx) {
    if (event.type === "pop") return ctx.popToRoot();
    if (event.type === "action" && event.actionId === "toggle") return { expanded: !state.expanded };
  },
});
