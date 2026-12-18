import type { CommandContext, DetailView, PluginEvent } from "@x21labs/beam-plugin-sdk";

export function unavailable(title: string): DetailView {
  return { kind: "detail", title, metadata: [], body: "Update Beam to 0.1.0 or later to try this view." };
}

// Use a stable ID so filtering, sorting and pagination keep actions on the same row.
export function item(title: string) {
  return { id: title, title, primaryAction: { id: "pick", label: "Select" } };
}

export function handleItem(event: PluginEvent, ctx: CommandContext) {
  if (event.type === "pop") return ctx.popToRoot();
  if (event.type === "action" && event.actionId === "pick" && event.itemId) {
    return ctx.showToast("Selected " + event.itemId);
  }
}
