import { readListPreference, saveListPreference } from "../../../shared/listPreference.ts";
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
    const saved = await readListPreference(ctx.storage);
    const valid = data.lists.some(l => saved.filter === "list:" + l.id) ||
      data.todos.some(t => t.tags.some(tag => saved.filter === "tag:" + tag)) ||
      ["priority:high", "priority:medium", "priority:low"].includes(saved.filter);
    const adding = ctx.commandId === "add";
    return {
      ...data,
      startedInForm: adding,
      search: adding ? "" : ctx.argument ?? "",
      filter: valid ? saved.filter : "all",
      showCompleted: saved.defaultCompleted === ctx.preferences.show_completed && typeof saved.showCompleted === "boolean" ? saved.showCompleted : null,
      draft: adding ? createDraft(ctx.preferences, data.defaultListId, ctx.argument ?? "") : null,
    };
  },
  // Beam 0.1.8 duplicates keyed list and form views. Use its default view identity.
  render(state, ctx) {
    if (state.manager) return renderManager(state, state.manager);
    if (state.draft) return renderFormView(state, state.draft, ctx.capabilities);
    return renderListView(state, ctx);
  },
  async onEvent(event, state, ctx) {
    const next = await handleTodoEvent(event, state, ctx);
    if (next.filter !== state.filter || next.showCompleted !== state.showCompleted) {
      await saveListPreference(ctx.storage, { filter: next.filter, showCompleted: next.showCompleted,
        defaultCompleted: ctx.preferences.show_completed });
    }
    return next;
  },
});

definePlugin({
  preferredHeight: 820,
  commands: { list: command, add: command },
});

registerTools(tools);
