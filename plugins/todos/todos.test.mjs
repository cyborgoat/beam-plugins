import assert from "node:assert/strict";
import test from "node:test";
import { validMessage, viewError } from "@x21labs/beam-plugin-sdk";
import manifest from "./manifest.json" with { type: "json" };

test("task and tasks are exact launcher names for the main task view", () => {
  const names = [manifest.name, ...manifest.alternateNames].map(name => name.toLowerCase());
  for (const query of ["todo", "todos", "task", "tasks"]) assert.ok(names.includes(query));
  assert.equal(manifest.primaryCommand, "list");
  assert.equal(manifest.aliasGroup.alias, "td");
});

const legacy = [
  { id: "a", title: "Pick up keys", list: "Travel", priority: "high", notes: "Before lunch" },
  { id: "b", title: "Book train", list: "Travel", completed: true, completedAt: 123 },
];

async function worker(t, tasks = legacy) {
  const store = new Map([["todos:v1", JSON.stringify(tasks)]]);
  const send = data => globalThis.onmessage({ data });
  let last, saveError, toast;
  globalThis.postMessage = message => {
    if (message.type !== "rpc") {
      last = message;
      return;
    }
    const { id, method, params } = message;
    let value = null;
    if (method === "storage.get") value = store.get(params.key) ?? null;
    else if (method === "storage.set") {
      if (saveError) return send({ type: "rpc_result", id, ok: false, error: saveError });
      store.set(params.key, params.value);
    }
    else {
      assert.equal(method, "toast.show");
      toast = params.message;
    }
    send({ type: "rpc_result", id, ok: true, value });
  };
  t.after(() => { delete globalThis.postMessage; delete globalThis.onmessage; });
  await import("./src/index.ts?" + encodeURIComponent(t.name));
  async function render(data) {
    last = undefined;
    send(data);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(last?.type, "render", last?.message);
    assert.ok(validMessage(last), viewError(last.view));
    assert.equal(last.view.preferredHeight, 820);
    assert.ok(last.view.navigationKey);
    assert.equal(typeof last.view.canGoBack, "boolean");
    return last.view;
  }
  const event = event => render({ type: "event", event });
  return {
    store,
    toast: () => toast,
    failSave: reason => { saveError = reason; },
    saved: () => JSON.parse(store.get("todos:v2")),
    mount: async (commandId = "list", preferences = {}, argument = null, mode = "all") => {
      const view = await render({ type: "mount", commandId, preferences, argument, capabilities: ["sortControl", "sectionDisclosure", "enterSubmit"] });
      return (view.kind === "list" || view.kind === "calendar") && mode === "all" ? event({ type: "control_change", controlId: "mode", value: "all" }) : view;
    },
    action: (actionId, itemId, confirmed) => event({ type: "action", actionId, itemId, confirmed }),
    field: (fieldId, value) => event({ type: "form_change", fieldId, value }),
    submit: confirmed => event({ type: "form_submit", actionId: "form.submit", confirmed }),
    back: () => event({ type: "pop" }),
    event,
  };
}

test("agenda uses local dates, reminder fallback and the selected date for new tasks", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 21, 12).getTime() });
  const w = await worker(t, [
    { id: "old", title: "Old", dueDate: "2026-12-20" }, { id: "now", title: "Now" },
    { id: "later", title: "Later", dueDate: "2026-12-26" }, { id: "none", title: "None" },
  ]);
  await w.mount();
  const data = w.saved();
  data.todos.find(t => t.id === "now").reminder = "2026-12-21T16:00";
  w.store.set("todos:v2", JSON.stringify(data));
  const today = await w.mount("list", {}, null, "default");
  assert.equal(today.controls[0].value, "today");
  assert.deepEqual(today.controls[0].options.map(o => o.value), ["today", "upcoming", "all"]);
  assert.deepEqual(today.sections.map(s => s.title), ["Overdue", "Today", "Backlog"]);
  assert.deepEqual(rows(today).map(x => x.id), ["old", "now", "none"]);
  const upcoming = await w.event({ type: "control_change", controlId: "mode", value: "upcoming" });
  assert.equal(upcoming.kind, "calendar");
  assert.equal(upcoming.date, "2026-12-21");
  assert.ok(!upcoming.events.some(e => e.id === "none"));
  assert.equal(upcoming.events.find(x => x.id === "now").time, "16:00");
  await w.event({ type: "date_change", value: "2026-12-26" });
  assert.equal((await w.action("todo.new")).fields.find(f => f.id === "dueDate").value, "2026-12-26");
  assert.equal((await w.mount("list", {}, "None", "default")).controls[0].value, "all");
});

test("widget links open Today, the selected task or a draft due today", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 21, 12).getTime() });
  const w = await worker(t, [{ id: "task", title: "Review", dueDate: "2026-12-21" }]);
  const list = await w.mount("list", {}, "beam:today", "default");
  assert.equal(list.controls[0].value, "today");
  assert.equal(rows(list)[0].title, "Review");
  const upcoming = await w.mount("list", {}, "beam:upcoming", "default");
  assert.equal(upcoming.kind, "calendar");
  assert.equal(upcoming.date, "2026-12-21");
  assert.equal(upcoming.events[0].title, "Review");
  const edit = await w.mount("list", {}, "beam:task:task");
  assert.equal(edit.fields[0].value, "Review");
  const add = await w.mount("add", { default_due: "Tomorrow" }, "beam:upcoming");
  assert.equal(add.fields[0].value, "");
  assert.equal(add.fields.find(f => f.id === "dueDate").value, "2026-12-21");
});

const rows = view => view.sections.flatMap(section => section.items);
const listField = view => view.fields.find(field => field.id === "list");

test("launcher suggestions open the matching view with launcher preferences", async t => {
  const w = await worker(t);
  await w.mount();
  await w.event({ type: "filter_change", value: "toggle:priority:high" });
  for (const [id, name] of [["today", "Today's Tasks"], ["upcoming", "Upcoming Tasks"], ["all", "All Tasks"]]) {
    const command = manifest.commands.find(c => c.id === id);
    assert.equal(command.name, name);
    assert.equal(command.acceptsArgument, false);
    assert.deepEqual(manifest.aliasGroup.subcommands[id], [id]);
    const view = await w.mount(id, {}, null, "default");
    assert.equal(view.controls[0].value, id);
    assert.equal(view.kind, id === "upcoming" ? "calendar" : "list");
    assert.equal(view.filter.value, "toggle:priority:high");
    if (view.kind === "list") assert.equal(view.searchValue, "");
  }
});

test("single, batch and group deletion use the platform shortcut", async t => {
  const w = await worker(t);
  const list = await w.mount();
  const expected = /Mac/.test(navigator.platform) ? "mod+Backspace" : "Delete";
  assert.ok(![...rows(list)[0].actions, ...list.batchActions, ...list.actions].some(action => action.keybinding === "mod+KeyD"));
  for (const action of [rows(list)[0].actions.find(a => a.id === "todo.delete"), list.batchActions.find(a => a.id === "batch.delete")]) {
    assert.equal(action.keybinding, expected);
    assert.ok(action.confirmation);
  }
  const groups = await w.event({ type: "filter_change", value: "lists.manage" });
  const remove = rows(groups).flatMap(row => row.actions).find(a => a.id === "lists.delete");
  assert.equal(remove.keybinding, expected);
});

function completedSection(view) {
  assert.ok(!view.actions.some(a => a.id === "todo.deleteCompleted"));
  return view.kind === "calendar" ? view.completedSection?.disclosure
    : view.sections.find(s => s.id === "completed")?.disclosure;
}

test("completed sections start collapsed and only offer cleanup while expanded", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 21, 12).getTime() });
  const w = await worker(t, [{ id: "a", title: "Done", completed: true, dueDate: "2026-12-21" }]);
  for (const mode of ["today", "upcoming", "all"]) {
    const section = completedSection(await w.mount(mode, {}, null, "default"));
    assert.equal(section.expanded, false);
    assert.equal(section.action, undefined);
    const open = completedSection(await w.action(section.toggleActionId));
    assert.equal(open.expanded, true);
    assert.equal(open.action.label, "Clear all completed");
    assert.equal(completedSection(await w.action(section.toggleActionId)).expanded, false);
  }
  assert.equal(completedSection(await w.event({ type: "filter_change", value: "toggle:completed" })), undefined);
});

test("cleanup confirms the global count from a filtered view and preserves open repeats", async t => {
  const w = await worker(t, [...legacy,
    { id: "c", list: "Work", title: "Report", dueDate: "2099-05-19", repeat: "weekly", reminder: "2099-05-19T09:00" },
  ]);
  await w.mount();
  await w.action("todo.toggle", "c");
  const before = w.saved();
  const travel = "toggle:list:" + before.lists.find(group => group.name === "Travel").id;
  await w.event({ type: "filter_change", value: travel });
  const filtered = await w.event({ type: "search_change", value: "train" });
  assert.deepEqual(rows(filtered).map(row => row.id), ["b"]);
  const open = await w.action(completedSection(filtered).toggleActionId);
  const { id, payload, confirmation, keybinding } = completedSection(open).action;
  assert.equal(keybinding, undefined);
  assert.match(confirmation.title, /2 completed tasks/);
  const event = { type: "action", actionId: id, payload, itemId: "a" };
  await w.event(event);
  assert.deepEqual(w.saved(), before);
  const after = await w.event({ ...event, confirmed: true });
  assert.equal(completedSection(after), undefined);
  assert.equal(after.searchValue, "train");
  assert.equal(after.filter.value, travel);
  assert.equal(after.controls[0].value, "all");
  assert.equal(w.toast(), "2 completed tasks deleted");
  assert.deepEqual(w.saved(), { ...before, todos: before.todos.filter(task => !task.completed) });
});

test("cleanup skips reopened tasks and tasks completed after the dialog opened", async t => {
  const w = await worker(t);
  const section = completedSection(await w.mount());
  const { id, payload, confirmation } = completedSection(await w.action(section.toggleActionId)).action;
  assert.match(confirmation.title, /1 completed task\?/);
  await w.action("todo.toggle", "b");
  await w.action("todo.toggle", "a");
  const before = w.saved();
  await w.event({ type: "action", actionId: id, payload, confirmed: true });
  assert.deepEqual(w.saved(), before);
});

test("AI creates appear immediately even when the date view would hide them", async t => {
  const w = await worker(t, []);
  await w.mount("list", {}, null, "default");
  const { tools } = await import("./src/tools.ts");
  async function create(title, dueDate) {
    const { change } = await tools.create_task.execute({ title, dueDate }, { preferences: {}, get: async key => w.store.get(key) });
    const { key, after, changeType, affectedIds } = change.effect;
    w.store.set(key, after);
    return w.event({ type: "agent_data_change", changeType, affectedIds });
  }
  await w.event({ type: "control_change", controlId: "mode", value: "upcoming" });
  const added = await create("Backlog", "");
  assert.equal(added.controls[0].value, "all");
  assert.equal(rows(added)[0].title, "Backlog");
  await w.event({ type: "control_change", controlId: "mode", value: "upcoming" });
  const agenda = await create("Scheduled", "2099-01-01");
  assert.equal(agenda.kind, "calendar");
  assert.ok(agenda.batchActions.length);
  assert.equal(agenda.events[0].title, "Scheduled");
  await w.event({ type: "control_change", controlId: "mode", value: "today" });
  const undated = await create("Remember this", "");
  assert.equal(undated.controls[0].value, "today");
  assert.ok(rows(undated).some(row => row.title === "Remember this"));
  await w.event({ type: "search_change", value: "specific" });
  const filtered = await create("Other", "");
  assert.equal(filtered.controls[0].value, "today");
  assert.equal(filtered.searchValue, "specific");
});

test("batch edits affect only selected rows and validate the entire selection before saving", async t => {
  const w = await worker(t, [{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }]);
  const list = await w.mount();
  const act = (key, confirmed, itemIds = ["a", "b"]) => w.event({ type: "action", actionId: "batch." + key, confirmed, itemIds });
  const edit = async (key, value) => {
    const form = await act(key);
    assert.equal(form.kind, "form");
    assert.equal(form.confirmLeave.cancelActionId, "form.cancel");
    assert.equal((await w.field(key, value)).dirty, true);
    return w.submit();
  };
  assert.ok(list.batchActions.find(a => a.id === "batch.delete").confirmation);
  const work = w.saved().lists.find(l => l.name === "Work").id;
  await edit("list", work);
  await edit("priority", "high");
  await edit("addTags", "release,Design");
  await edit("removeTags", "design");
  await edit("date", "2090-01-03");
  await edit("reminder", "2090-01-03T10:30");
  const saved = w.saved();
  assert.equal(saved.$beamReminders.length, 2);
  for (const task of saved.todos.slice(0, 2)) {
    assert.equal(task.listId, work);
    assert.equal(task.priority, "high");
    assert.deepEqual(task.tags, ["release"]);
    assert.equal(task.dueDate, "2090-01-03");
  }
  assert.equal(saved.todos[2].dueDate, "");
  saved.todos[0].repeat = "daily";
  saved.todos[0].subtasks = [{ id: "s", title: "Step", completed: false }];
  w.store.set("todos:v2", JSON.stringify(saved));
  await w.event({ type: "agent_data_change" });
  assert.ok((await edit("date", "")).errors.date);
  assert.equal(w.saved().todos[1].dueDate, "2090-01-03");
  await w.back();
  await act("complete");
  assert.equal(w.saved().todos[0].completed, false);
  await act("complete", true);
  assert.equal(w.saved().todos.filter(t => t.completed).length, 2);
  assert.equal(w.saved().todos.find(t => t.id === "a").subtasks[0].completed, true);
  assert.equal(w.saved().$beamReminders.length, 1);
  await act("reopen");
  assert.equal(w.saved().todos.filter(t => t.completed).length, 0);
  await act("delete");
  await act("delete", true, ["a", "missing"]);
  assert.equal(w.saved().todos.length, 4);
  await act("delete", true);
  assert.equal(w.saved().todos.length, 2);
  assert.ok(w.saved().todos.some(t => t.id === "c"));
});

test("clean AI edits use Finish Editing and Back without another write, including repeated updates and undo", async t => {
  const w = await worker(t);
  await w.mount();
  const initial = await w.action("todo.edit", "a");
  assert.equal(initial.submitLabel, "Finish Editing");
  const saved = w.saved();
  const refresh = async title => {
    saved.todos[0].title = title;
    saved.todos[0].updatedAt++;
    w.store.set("todos:v2", JSON.stringify(saved));
    const form = await w.event({ type: "agent_data_change", changeType: "update", affectedIds: ["a"] });
    assert.equal(form.fields[0].value, title);
    assert.equal(form.dirty, false);
    assert.equal(form.submitLabel, "Finish Editing");
    assert.equal(form.actions.find(a => a.id === "form.cancel").confirmation, undefined);
  };
  await refresh("After one edit");
  await refresh("After two edits");
  w.failSave("A clean form must not write");
  assert.equal(rows(await w.submit())[0].title, "After two edits");
  await w.action("todo.edit", "a");
  await refresh("After one edit");
  assert.equal(rows(await w.back())[0].title, "After one edit");
  assert.deepEqual(w.saved(), saved);
});

test("local edits survive independent AI changes and become clean when the values match", async t => {
  const w = await worker(t);
  await w.mount();
  await w.action("todo.edit", "a");
  await w.field("title", "Local title");
  const saved = w.saved();
  const refresh = () => {
    w.store.set("todos:v2", JSON.stringify(saved));
    return w.event({ type: "agent_data_change", affectedIds: ["a"], changeType: "update" });
  };
  saved.todos[0].notes = "AI notes";
  saved.todos[0].priority = "low";
  for (let n = 0; n < 2; n++) {
    const form = await refresh();
    assert.equal(form.fields[0].value, "Local title");
    assert.equal(form.fields.find(f => f.id === "notes").value, "AI notes");
    assert.equal(form.fields.find(f => f.id === "priority").value, "low");
    assert.equal(form.dirty, true);
    assert.equal(form.submitLabel, "Finish Editing");
    assert.equal(form.notice, undefined);
  }
  saved.todos[0].title = "Local title";
  const matched = await refresh();
  assert.equal(matched.dirty, false);
  assert.equal(matched.submitLabel, "Finish Editing");
  await w.field("notes", "Local notes");
  saved.todos.shift();
  const deleted = await refresh();
  assert.equal(deleted.submitLabel, "Save a Copy");
  assert.equal(deleted.fields.find(f => f.id === "notes").value, "Local notes");
});

test("agent edits refresh filtered tasks and never overwrite an open draft", async t => {
  const w = await worker(t);
  await w.mount();
  await w.event({ type: "search_change", value: "keys" });
  const saved = w.saved();
  const task = saved.todos.find(item => item.id === "a");
  const refresh = () => {
    w.store.set("todos:v2", JSON.stringify(saved));
    return w.event({ type: "agent_data_change" });
  };
  task.title = "New keys";
  const list = await refresh();
  assert.equal(list.searchValue, "keys");
  assert.deepEqual(rows(list).map(item => item.title), ["New keys"]);
  await w.action("todo.edit", "a");
  task.title = "Current keys";
  assert.equal((await refresh()).fields[0].value, task.title);
  await w.field("title", "My draft");
  task.title = "Updated keys";
  const conflict = await refresh();
  assert.equal(conflict.fields[0].value, "My draft");
  assert.equal(conflict.submitLabel, "Save a Copy");
  assert.equal(conflict.statusBadge, undefined);
  assert.equal(conflict.footerActionIds, undefined);
  await w.submit();
  assert.equal(w.saved().todos.find(item => item.id === "a").title, "Updated keys");
  assert.equal(w.saved().todos[0].title, "My draft");
});

test("migrates once and opens the editor directly, preserving task context", async t => {
  const w = await worker(t);
  const view = await w.mount("list", { default_list: "Travel", primary_action: "Open Details" });
  const data = w.saved();
  assert.deepEqual(data.lists.map(l => l.name), ["Inbox", "Work", "Personal", "Travel"]);
  assert.equal(data.todos[0].listId, data.defaultListId);
  assert.equal(w.store.get("todos:v1"), JSON.stringify(legacy));
  const row = rows(view)[0];
  assert.equal(row.primaryAction.id, "todo.edit");
  assert.equal(row.openAction.id, "todo.edit");
  assert.deepEqual(row.actions.map(a => a.id), ["todo.edit", "todo.toggle", "todo.copy", "todo.delete"]);
  await w.event({ type: "search_change", value: "keys" });
  const edit = await w.action(row.openAction.id, row.id);
  assert.equal(edit.title, "Edit Todo");
  assert.deepEqual(edit.statusBadge, { checkbox: { actionId: "form.toggle", checked: false }, label: "Open", icon: "circle", color: "blue" });
  assert.equal(listField(edit).value, data.defaultListId);
  const changed = await w.field("notes", "Tomorrow");
  assert.equal(changed.dirty, true);
  assert.equal(changed.confirmLeave.cancelActionId, "form.cancel");
  assert.equal(changed.submitLabel, "Finish Editing");
  assert.equal(changed.actions.find(a => a.id === changed.submitActionId).keybinding, "Enter");
  assert.equal((await w.back()).searchValue, "keys");
  await w.action("todo.edit", row.id);
  await w.field("notes", "This afternoon");
  const returned = await w.submit();
  assert.equal(returned.title, "Todos");
  assert.equal(returned.searchValue, "keys");
  assert.equal(w.saved().todos[0].completed, false);
  const reopened = await w.mount("list", { primary_action: "Toggle Complete" });
  assert.equal(rows(reopened)[0].subtitle, "This afternoon");
  assert.equal(rows(reopened)[0].primaryAction.id, "todo.toggle");
  assert.equal(rows(reopened)[0].openAction.id, "todo.edit");
  assert.equal(listField(await w.mount("add")).value, data.defaultListId);
});

test("manages empty groups, validates names and remembers the new default", async t => {
  const w = await worker(t, []);
  const list = await w.mount();
  assert.deepEqual(list.actions.map(a => a.id), ["todo.new"]);
  const options = list.filter.groups.flatMap(g => g.options);
  assert.ok(options.some(o => o.value === "lists.manage"));
  assert.ok(options.some(o => o.value === "toggle:completed"));
  await w.event({ type: "filter_change", value: "lists.manage" });
  await w.action("lists.new");
  for (const name of ["  ", " work "]) {
    await w.field("name", name);
    assert.ok((await w.submit()).errors.name);
  }
  await w.field("name", " Garden ");
  const garden = rows(await w.submit()).find(row => row.title === "Garden");
  assert.equal(garden.meta, "0 tasks");
  await w.action("lists.default", garden.id);
  await w.action("lists.delete", garden.id, true);
  assert.equal(listField(await w.mount("add")).value, garden.id);
  assert.ok(w.saved().lists.some(list => list.id === garden.id));
});

test("renames in place, preselects the filter and moves all tasks only on confirmed deletion", async t => {
  const w = await worker(t);
  await w.mount();
  const { lists, defaultListId } = w.saved();
  const { id } = lists.find(l => l.name === "Travel");
  await w.event({ type: "filter_change", value: "list:" + id });
  await w.event({ type: "filter_change", value: "lists.manage" });
  await w.action("lists.rename", id);
  await w.field("name", "Trips");
  await w.submit();
  assert.equal((await w.back()).filter.label, "Trips");
  assert.equal(listField(await w.action("todo.new")).value, id);
  await w.back();
  const trips = rows(await w.event({ type: "filter_change", value: "lists.manage" })).find(row => row.id === id);
  assert.match(trips.actions.find(a => a.id === "lists.delete").confirmation.description, /2 tasks.*Inbox/);
  await w.action("lists.delete", id);
  assert.equal(w.saved().todos[0].listId, id);
  await w.action("lists.delete", id, true);
  assert.equal((await w.back()).filter.value, "all");
  await w.mount();
  const saved = w.saved();
  assert.equal(saved.lists.some(l => l.id === id), false);
  assert.deepEqual(saved.todos.map(task => task.listId), [defaultListId, defaultListId]);
  assert.equal(saved.todos[1].completedAt, 123);
  assert.equal(saved.todos[1].completed, true);
});

test("older v2 tasks accept tags, suggest them and combine #tags with search and filters", async t => {
  const w = await worker(t);
  await w.mount();
  const data = w.saved();
  for (const item of data.todos) delete item.tags;
  w.store.set("todos:v2", JSON.stringify(data));
  await w.mount();
  const editor = await w.action("todo.edit", "a");
  const tags = form => form.fields.find(f => f.id === "tags");
  assert.equal(editor.layout, "composer");
  assert.equal(tags(editor).kind, "tags");
  assert.equal(tags(editor).value, "");
  assert.equal((await w.field("tags", " #Train, ,train, #Plans")).dirty, true);
  const updated = await w.submit();
  assert.deepEqual(w.saved().todos[0].tags, ["Train", "Plans"]);
  assert.equal(rows(updated)[0].accessories.at(-1).text, "#Train +1");
  const filter = updated.filter.groups.find(g => g.title === "Tags");
  assert.equal(filter.options.find(o => o.label === "#Train").count, 1);
  await w.mount();
  const search = value => w.event({ type: "search_change", value });
  assert.deepEqual(rows(await search("keys #TRAIN #plans")).map(r => r.id), ["a"]);
  assert.equal(rows(await search("#tra")).length, 0);
  assert.equal(rows(await search("train")).length, 2);
  await search("");
  await w.event({ type: "filter_change", value: "tag:Train" });
  const draft = tags(await w.action("todo.new"));
  assert.equal(draft.value, "Train,");
  assert.deepEqual(draft.suggestions, ["Plans", "Train"]);
  await w.back();
  await w.action("todo.edit", "a");
  await w.field("tags", "");
  assert.equal((await w.submit()).filter.value, "all");
  assert.deepEqual(w.saved().todos[0].tags, []);
});

test("groups local dates by Monday–Sunday weeks and gives Tomorrow priority", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 21, 12).getTime() });
  const days = ["2026-12-22", "2026-12-24", "2026-12-27", "2026-12-28", "2027-01-03", "2027-01-04"];
  const w = await worker(t, days.map(dueDate => ({ id: dueDate, title: dueDate, dueDate })));
  const groups = async () => (await w.mount()).sections.map(s => [s.title, ...s.items.map(i => i.id)]);
  assert.deepEqual(await groups(), [
    ["Tomorrow", "2026-12-22"], ["This Week", "2026-12-24", "2026-12-27"],
    ["Next Week", "2026-12-28", "2027-01-03"], ["Upcoming", "2027-01-04"],
  ]);
  t.mock.timers.setTime(new Date(2026, 11, 27, 12).getTime());
  assert.deepEqual((await groups()).slice(-3), [
    ["Tomorrow", "2026-12-28"], ["Next Week", "2027-01-03"], ["Upcoming", "2027-01-04"],
  ]);
});

test("create a group from the editor without saving or losing the task draft", async t => {
  const w = await worker(t);
  await w.mount();
  const original = w.saved();
  const edit = await w.action("todo.edit", "a");
  const create = listField(edit).options.find(option => option.label === "New Group…");
  const open = () => w.field("list", create.value);
  const draft = await w.field("notes", "Unsaved notes");
  assert.equal(draft.confirmLeave.cancelActionId, "form.cancel");
  const group = await open();
  assert.equal(group.title, "New Group");
  assert.equal(group.confirmLeave.parentDirty, true);
  assert.equal((await w.field("name", "Trip")).dirty, true);
  assert.deepEqual((await w.back()).fields, draft.fields);
  await open();
  await w.field("name", "  work  ");
  assert.ok((await w.submit()).errors.name);
  await w.field("name", "  Road trip  ");
  const restored = await w.submit();
  const created = w.saved().lists.find(list => list.name === "Road trip");
  assert.equal(listField(restored).value, created.id);
  assert.equal(restored.fields.find(field => field.id === "notes").value, "Unsaved notes");
  assert.equal(restored.dirty, true);
  assert.deepEqual(w.saved().todos, original.todos);
  assert.equal(w.saved().defaultListId, original.defaultListId);
  await w.submit();
  await w.mount();
  assert.equal(listField(await w.action("todo.edit", "a")).value, created.id);
  await w.mount("add");
  await open();
  await w.field("name", "School");
  const add = await w.submit();
  assert.equal(add.title, "Add Todo");
  assert.equal(add.dirty, true);
  assert.equal(listField(add).value, w.saved().lists.find(list => list.name === "School").id);
});

test("All Tasks provides group creation and management without changing the default", async t => {
  const w = await worker(t, []);
  const list = await w.mount();
  const options = list.filter.groups.flatMap(group => group.options);
  const choose = label => w.event({ type: "filter_change", value: options.find(o => o.label === label).value });
  const original = w.saved().defaultListId;
  await w.event({ type: "search_change", value: "example" });
  assert.equal((await choose("New Group…")).title, "New Group");
  assert.equal((await w.back()).searchValue, "example");
  await choose("New Group…");
  await w.field("name", "Reading");
  const filtered = await w.submit();
  assert.equal(filtered.filter.label, "Reading");
  assert.equal(filtered.searchValue, "");
  assert.equal(w.saved().defaultListId, original);
  const manager = await choose("Manage Groups…");
  const id = rows(manager).find(r => r.title === "Reading").id;
  await w.back();
  assert.equal(listField(await w.action("todo.new")).value, id);
});

test("schedule, checklists, reminder navigation and repeating task history", async t => {
  const w = await worker(t, []);
  const editor = await w.mount("add");
  assert.deepEqual(editor.fields.map(f => f.id), [
    "title", "tags", "priority", "list", "dueDate", "repeat", "reminder", "subtasks", "notes",
  ]);
  assert.equal(editor.fields.at(-1).rows, 10);
  assert.equal(editor.fields.find(f => f.id === "repeat").value, "never");
  assert.equal(editor.fields.find(f => f.id === "reminder").kind, "datetime");
  await w.field("title", "Check supplies");
  await w.field("repeat", "monthly");
  assert.match((await w.submit()).errors.dueDate, /due date/);
  await w.field("dueDate", "2096-01-31");
  await w.field("reminder", "2096-01-30T09:30");
  await w.field("subtasks", JSON.stringify([
    { id: "one", title: "Inventory", completed: true },
    { id: "two", title: "Reorder", completed: false },
  ]));
  const [row] = rows(await w.submit());
  assert.equal(row.accessories[0].text, "1/2");
  assert.ok(row.actions.find(a => a.id === "todo.toggle").confirmation);
  assert.equal(w.saved().$beamReminders[0].id, row.id);
  const opened = await w.mount("list", {}, "beam:reminder:" + row.id);
  assert.equal(opened.fields[0].value, row.title);
  assert.equal(opened.fields.find(f => f.kind === "checklist").id, "subtasks");
  await w.back();
  await w.action("todo.toggle", row.id);
  assert.equal(w.saved().todos.length, 1);
  await w.action("todo.toggle", row.id, true);
  const [next, done] = w.saved().todos;
  assert.equal(done.completed, true);
  assert.ok(done.subtasks.every(s => s.completed));
  assert.equal(next.dueDate, "2096-02-29");
  assert.ok(next.subtasks.every(s => !s.completed));
  assert.deepEqual(w.saved().$beamReminders.map(r => [r.id, r.at]), [[next.id, "2096-02-28T09:30"]]);
  await w.action("todo.toggle", done.id);
  assert.equal(w.saved().todos.filter(t => t.repeat !== "never").length, 1);
  await w.action("todo.delete", next.id, true);
  assert.deepEqual(w.saved().$beamReminders, []);
  assert.equal(w.saved().todos[0].repeat, "never");
});

test("minute precision survives a save failure, retry and reopen", async t => {
  const w = await worker(t, []);
  await w.mount("add");
  await w.field("title", "Send invoice");
  await w.field("reminder", "2030-01-28T00:07:00");
  w.failSave("Storage unavailable.");
  const unsaved = await w.submit();
  assert.match(unsaved.errors.title, /Storage unavailable/);
  assert.equal(unsaved.fields.find(f => f.id === "reminder").value, "2030-01-28T00:07");
  assert.equal(w.saved().todos.length, 0);
  w.failSave(null);
  const [row] = rows(await w.submit());
  const edit = await w.action("todo.edit", row.id);
  assert.equal(edit.fields.find(f => f.id === "reminder").value, "2030-01-28T00:07");
  assert.equal(w.saved().$beamReminders[0].at, "2030-01-28T00:07");
});

test("an independent reminder works without a due date and the last step never completes its parent", async t => {
  const w = await worker(t, []);
  await w.mount("add");
  await w.field("title", "Errands");
  await w.field("reminder", "2030-01-01T14:30");
  await w.field("subtasks", JSON.stringify([{ id: "one", title: "Pharmacy", completed: true }]));
  const [row] = rows(await w.submit());
  assert.equal(row.completed, false);
  assert.equal(row.actions.find(a => a.id === "todo.toggle").confirmation, undefined);
  assert.equal(w.saved().$beamReminders.length, 1);
  await w.action("todo.edit", row.id);
  assert.equal((await w.field("reminder", "")).dirty, true);
  await w.submit();
  assert.deepEqual(w.saved().$beamReminders, []);
});

test("editor completion saves edits, preserves failed drafts and stays open for reopening", async t => {
  const w = await worker(t);
  const footer = view => view.actions.find(a => a.id === view.footerActionIds[0]);
  await w.mount();
  const editor = await w.action("todo.edit", "a");
  assert.ok(!editor.fields.some(field => field.id === "completed"));
  assert.equal(footer(editor).label, "Complete");
  assert.equal(editor.statusBadge.checkbox.actionId, footer(editor).id);
  assert.equal(footer(editor).keybinding, "mod+Enter");
  assert.equal(editor.actions.find(a => a.id === editor.submitActionId).keybinding, "Enter");
  await w.field("notes", "Collected");
  w.failSave("Storage unavailable");
  const retry = await w.action(editor.footerActionIds[0]);
  assert.match(retry.errors.title, /Storage unavailable/);
  assert.equal(retry.statusBadge.label, "Open");
  assert.equal(retry.fields.find(field => field.id === "notes").value, "Collected");
  assert.equal(w.saved().todos[0].completed, false);
  w.failSave(null);
  const completed = await w.action(retry.statusBadge.checkbox.actionId);
  const saved = w.saved().todos[0];
  assert.equal(saved.notes, "Collected");
  assert.ok(saved.completed && saved.completedAt);
  assert.equal(completed.kind, "form");
  assert.equal(completed.navigationKey, editor.navigationKey);
  assert.equal(completed.dirty, false);
  assert.deepEqual(completed.statusBadge.checkbox, { actionId: "form.toggle", checked: true });
  assert.equal(footer(completed).label, "Reopen");
  assert.equal(completed.fields.find(field => field.id === "notes").value, "Collected");
  assert.equal((await w.field("title", "Reopened task")).dirty, true);
  const reopened = await w.action(completed.statusBadge.checkbox.actionId);
  assert.equal(reopened.kind, "form");
  assert.equal(reopened.statusBadge.checkbox.checked, false);
  assert.equal(reopened.dirty, false);
  assert.equal((await w.action(reopened.submitActionId)).kind, "list");
  assert.equal(w.saved().todos[0].title, "Reopened task");
  assert.equal(w.saved().todos[0].completed, false);
  assert.equal(w.saved().todos[0].completedAt, null);
});

test("footer deletion requires confirmation and removes only the edited task", async t => {
  const w = await worker(t);
  await w.mount();
  const add = await w.action("todo.new");
  assert.equal(add.actions.find(a => a.id === add.submitActionId).keybinding, "Enter");
  assert.equal(add.statusBadge, undefined);
  assert.equal(add.footerActionIds, undefined);
  await w.back();
  const editor = await w.action("todo.edit", "a");
  const remove = editor.actions.find(a => a.id === editor.footerActionIds[1]);
  assert.equal(remove.style, "destructive");
  assert.equal(remove.keybinding, undefined);
  assert.match(remove.confirmation.title, /Pick up keys/);
  await w.field("title", "My draft");
  const run = confirmed => w.event({ type: "action", actionId: remove.id, payload: remove.payload, confirmed });
  assert.equal((await run()).fields[0].value, "My draft");
  assert.equal(w.saved().todos.length, 2);
  w.failSave("Storage unavailable");
  assert.equal((await run(true)).fields[0].value, "My draft");
  w.failSave(null);
  assert.equal((await run(true)).kind, "list");
  assert.deepEqual(w.saved().todos.map(task => task.id), ["b"]);
});

test("completing from a reminder confirms edited steps and advances the edited schedule once", async t => {
  const w = await worker(t, [{ id: "a", title: "Order" }]);
  await w.mount("list", {}, "beam:reminder:a");
  await w.field("title", "Order supplies");
  await w.field("dueDate", "2096-01-31");
  await w.field("repeat", "monthly");
  await w.field("reminder", "2096-01-30T10:00");
  const editor = await w.field("subtasks", JSON.stringify([{ id: "one", title: "Count stock", completed: false }]));
  const prompt = editor.actions.find(a => a.id === editor.footerActionIds[0]).confirmation;
  assert.match(prompt.title, /Order supplies/);
  assert.match(prompt.description, /1 unfinished subtask/);
  assert.equal((await w.action(editor.footerActionIds[0])).kind, "form");
  assert.equal(w.saved().todos.length, 1);
  assert.equal(w.saved().todos[0].title, "Order");
  const completed = await w.action(editor.footerActionIds[0], undefined, true);
  const [next, done] = w.saved().todos;
  assert.ok(done.completed && done.subtasks[0].completed);
  assert.equal(done.title, "Order supplies");
  assert.equal(next.dueDate, "2096-02-29");
  assert.equal(next.subtasks[0].completed, false);
  assert.deepEqual(w.saved().$beamReminders.map(r => r.at), ["2096-02-28T10:00"]);
  assert.equal(completed.kind, "form");
  assert.equal(completed.statusBadge.checkbox.checked, true);
  assert.equal(JSON.parse(completed.fields.find(f => f.id === "subtasks").value)[0].completed, true);
  const reopened = await w.action(completed.footerActionIds[0]);
  assert.equal(reopened.kind, "form");
  assert.equal(reopened.statusBadge.checkbox.checked, false);
  assert.equal(w.saved().todos.length, 2);
  assert.equal(w.saved().todos.filter(todo => todo.repeat !== "never").length, 1);
});

test("shared filters toggle within a category, replace other categories and survive widget launches", async t => {
  const w = await worker(t, [
    { id: "a", title: "Write", list: "Work", tags: ["red"], priority: "low" },
    { id: "b", title: "Shop", list: "Personal", tags: ["blue"], priority: "medium" },
    { id: "c", title: "Call", list: "Inbox", priority: "high" },
  ]);
  const initial = await w.mount();
  const options = initial.filter.groups.flatMap(g => g.options);
  const select = label => w.event({ type: "filter_change", value: options.find(o => o.label === label).value });
  const ids = v => rows(v).map(r => r.id).sort();
  const work = w.saved().lists.find(l => l.name === "Work").id;
  await select("Work");
  assert.equal(listField(await w.action("todo.new")).value, work);
  await w.back();
  assert.deepEqual(ids(await select("Personal")), ["a", "b"]);
  assert.equal(listField(await w.action("todo.new")).value, w.saved().defaultListId);
  await w.back();
  assert.deepEqual(ids(await select("High Priority")), ["c"]);
  assert.deepEqual(ids(await select("Medium Priority")), ["b", "c"]);
  await select("#red");
  assert.deepEqual(ids(await select("#blue")), ["a", "b"]);
  assert.deepEqual(ids(await select("#blue")), ["a"]);
  await w.event({ type: "control_change", controlId: "sort", value: "Oldest first" });
  const prefs = { "widget.selections": JSON.stringify({ groups: [work, "gone"], sort: ["Priority"] }) };
  const fromWidget = await w.mount("list", prefs, "beam:today", "today");
  assert.equal(fromWidget.filter.label, "Work");
  assert.equal(fromWidget.controls[1].value, "Priority");
  await select("Personal");
  assert.equal(listField(await w.mount("add", prefs, "beam:today")).value, work);
  const restored = await w.mount();
  assert.equal(restored.filter.label, "#red");
  assert.equal(restored.controls[1].value, "Oldest first");
  assert.equal((await select("#red")).filter.label, "All Groups");
});
