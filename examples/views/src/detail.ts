import { defineCommand } from "@x21labs/beam-plugin-sdk";

export const detail = defineCommand<{ expanded: boolean }>({
  init: () => ({ expanded: false }),
  render({ expanded }) {
    const summary = "A mysterious map sends Jim Hawkins to sea.";
    const action = { id: "toggle", label: expanded ? "Show summary" : "Read more" };
    return {
      canGoBack: false,
      kind: "detail",
      title: "Treasure Island",
      metadata: [
        { label: "Author", value: "Robert Louis Stevenson" },
        { label: "Published", value: "1883" },
      ],
      bodyFormat: expanded ? "markdown" : "text",
      body: expanded
        ? "## Adventure\n\n" + summary + " Who can he trust aboard the ship?"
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
