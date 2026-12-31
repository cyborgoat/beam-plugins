import { transfer } from "./transfer.ts";
import "./widget.ts";
import { renderBatch } from "./batch.ts";
import { tools, mentionItems, mentionBrowser } from "./tools.ts";
import { defineCommand, definePlugin, readListPreference, saveListPreference } from "@x21labs/beam-plugin-sdk";
import { handleTodoEvent } from "./events.ts";
import { isDraftDirty, todayIso, draftGroup, groupFilters, validFilters, createDraft, editDraft, type TodoState } from "./model.ts";
import { loadTodos } from "./storage.ts";
import { renderFormView } from "./views/form.ts";
import { renderListView } from "./views/list.ts";
import { renderManager } from "./views/manager.ts";

const command = defineCommand<TodoState>({
  async init(ctx) {
    const data = await loadTodos(ctx);
    const saved: Awaited<ReturnType<typeof readListPreference>> & { filters?: string[]; sort?: string } =
      await readListPreference(ctx.storage);
    const adding = ctx.commandId === "add";
    const mode = ctx.commandId === "today" || ctx.commandId === "upcoming" || ctx.commandId === "all"
      ? ctx.commandId : null;
    const widgetMode = ctx.argument === "beam:today" ? "today" : ctx.argument === "beam:upcoming" ? "upcoming" : null;
    const selections: Record<string, string[]> = widgetMode && ctx.preferences["widget.selections"]
      ? JSON.parse(ctx.preferences["widget.selections"]) : {};
    const filters = widgetMode ? groupFilters(selections.groups, data.lists)
      : validFilters(saved.filters ?? [saved.filter], data);
    const openId = !adding && ctx.argument?.match(/^beam:(?:reminder|task):(.+)$/)?.[1];
    const task = openId && data.todos.find(t => t.id === openId);
    const draft = adding
      ? createDraft(ctx.preferences, widgetMode ? draftGroup(filters, data.defaultListId) : data.defaultListId, widgetMode ? "" : ctx.argument ?? "")
      : task ? editDraft(task) : null;
    if (adding && widgetMode && draft) draft.dueDate = todayIso();
    return {
      ...data,
      mode: mode ?? widgetMode ?? (!ctx.argument && !adding ? "today" : "all"), calendarDate: todayIso(),
      startedInForm: adding,
      search: adding || openId || widgetMode || mode ? "" : ctx.argument ?? "",
      filters, fromWidget: !!widgetMode,
      sort: widgetMode ? selections.sort?.[0] : saved.sort,
      showCompleted: widgetMode ? false : saved.defaultCompleted === ctx.preferences.show_completed && typeof saved.showCompleted === "boolean" ? saved.showCompleted : null,
      draft,
    };
  },
  render(state, ctx) {
    const confirmLeave = { cancelActionId: "form.cancel" };
    if (state.batch) return { confirmLeave, ...renderBatch(state, state.batch), canGoBack: true, navigationKey: "batch" };
    if (state.manager) return { ...renderManager(state, state.manager), canGoBack: true,
      ...(state.manager.draft && { confirmLeave: {
        ...confirmLeave, parentDirty: !!state.draft && isDraftDirty(state, state.draft),
      } }),
      navigationKey: state.manager.draft ? "edit-list" : "lists" };
    if (state.draft) return { confirmLeave, ...renderFormView(state, state.draft, ctx.capabilities.includes("enterSubmit")),
      canGoBack: !state.startedInForm, navigationKey: "edit-task" };
    return { ...renderListView(state, ctx), canGoBack: false, navigationKey: state.mode };
  },
  async onEvent(event, state, ctx) {
    const next = await handleTodoEvent(event, state, ctx);
    const changed = next.filters.length !== state.filters.length || next.filters.some((v, i) => v !== state.filters[i]);
    if (!next.fromWidget && (changed || next.sort !== state.sort || next.showCompleted !== state.showCompleted)) {
      const preference = {
        filter: next.filters.length === 1 ? next.filters[0] : "all", filters: next.filters, sort: next.sort,
        showCompleted: next.showCompleted, defaultCompleted: ctx.preferences.show_completed,
      };
      await saveListPreference(ctx.storage, preference);
    }
    return next;
  },
});

definePlugin({
  transfer,
  tools, mentionItems, mentionBrowser,
  preferredHeight: 820,
  commands: { list: command, add: command, today: command, upcoming: command, all: command },
});
