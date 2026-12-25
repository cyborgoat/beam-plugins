import { renderBatch } from "./batch.ts";
import { tools } from "./tools.ts";
import { defineCommand, definePlugin, readListPreference, saveListPreference } from "@x21labs/beam-plugin-sdk";
import { handleTodoEvent } from "./events.ts";
import { todayIso, createDraft, editDraft, type TodoState } from "./model.ts";
import { loadTodos } from "./storage.ts";
import { renderFormView } from "./views/form.ts";
import { renderListView } from "./views/list.ts";
import { renderManager } from "./views/manager.ts";

const command = defineCommand<TodoState>({
  async init(ctx) {
    if (!ctx.capabilities.includes("calendarAgenda")) throw Error("Update Beam to use the Todos agenda.");
    const data = await loadTodos(ctx);
    const saved = await readListPreference(ctx.storage);
    const valid = data.lists.some(l => saved.filter === "list:" + l.id) ||
      data.todos.some(t => t.tags.some(tag => saved.filter === "tag:" + tag)) ||
      ["priority:high", "priority:medium", "priority:low"].includes(saved.filter);
    const adding = ctx.commandId === "add";
    const reminder = !adding && ctx.argument?.startsWith("beam:reminder:");
    const task = reminder && data.todos.find(t => t.id === ctx.argument?.slice("beam:reminder:".length));
    return {
      ...data,
      mode: ctx.argument || adding ? "all" : "today", calendarDate: todayIso(),
      startedInForm: adding,
      search: adding || reminder ? "" : ctx.argument ?? "",
      filter: valid ? saved.filter : "all",
      showCompleted: saved.defaultCompleted === ctx.preferences.show_completed && typeof saved.showCompleted === "boolean" ? saved.showCompleted : null,
      draft: adding ? createDraft(ctx.preferences, data.defaultListId, ctx.argument ?? "") : task ? editDraft(task) : null,
    };
  },
  render(state, ctx) {
    if (state.batch) return { ...renderBatch(state, state.batch), canGoBack: true, navigationKey: "batch" };
    if (state.manager) return { ...renderManager(state, state.manager), canGoBack: true,
      navigationKey: state.manager.draft ? "edit-list" : "lists" };
    if (state.draft) return { ...renderFormView(state, state.draft, ctx.capabilities),
      canGoBack: !state.startedInForm, navigationKey: "edit-task" };
    return { ...renderListView(state, ctx), canGoBack: false, navigationKey: state.mode };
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
  tools,
  preferredHeight: 820,
  commands: { list: command, add: command },
});
