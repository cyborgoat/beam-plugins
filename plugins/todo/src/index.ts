import { registerTools } from "../../../shared/tools.ts";
import { tools } from "./tools.ts";
import { defineCommand, definePlugin } from "@x21labs/beam-plugin-sdk";
import { handleTodoEvent } from "./events.ts";
import { createDraft, type TodoState } from "./model.ts";
import { loadTodos } from "./storage.ts";
import { renderFormView } from "./views/form.ts";
import { renderListView } from "./views/list.ts";
import { renderManager } from "./views/manager.ts";

const command = defineCommand<TodoState>({
  async init(ctx) {
    const data = await loadTodos(ctx);
    const adding = ctx.commandId === "add";
    return {
      ...data,
      startedInForm: adding,
      search: adding ? "" : ctx.argument ?? "",
      filter: "all",
      showCompleted: null,
      draft: adding ? createDraft(ctx.preferences, data.defaultListId, ctx.argument ?? "") : null,
    };
  },
  // Beam 0.1.8 duplicates keyed list and form views. Use its default view identity.
  render(state, ctx) {
    if (state.manager) return renderManager(state, state.manager);
    if (state.draft) return renderFormView(state, state.draft, ctx.capabilities);
    return renderListView(state, ctx);
  },
  onEvent: handleTodoEvent,
});

definePlugin({
  preferredHeight: 820,
  commands: { list: command, add: command },
});

registerTools(tools);
