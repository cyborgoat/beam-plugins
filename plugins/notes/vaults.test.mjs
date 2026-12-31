import assert from "node:assert/strict";
import test from "node:test";
import { manager, vaults, vaultSidebar, vaultEvent } from "./src/vaults.ts";

test("vault menu uses local names and activates only the selected workspace", async () => {
  const calls = [];
  const ctx = {
    workspace: {
      hasLocation: async () => true,
      choices: async () => [{id:"a", active:true, name:"Root", available:true}, {id:"b", name:"Work", available:true}],
      activate: id => calls.push(id),
    },
    storage: { get: key => key === "vault:name:a" ? "Home" : null },
  };
  const state = { vaults: await vaults(ctx) };
  const tree = {id:"a", title:"Files", sections:[]};
  assert.equal(vaultSidebar(tree, state.vaults).title, "Home");
  await vaultEvent({type:"sidebar_action", actionId:"vault.toggle"}, state, ctx);
  const items = vaultSidebar(tree, state.vaults, state.expanded).sections[0].items;
  assert.equal(items.length, 2);
  await vaultEvent({type:"sidebar_select", itemId:items[1].id}, state, ctx);
  assert.deepEqual(calls, ["b"]);
  assert.equal(state.expanded, false);
});

test("settings shows compact vault rows and keeps search for larger lists and launcher", async () => {
  const ctx = { presentation: "settings" };
  const state = { vaults: { configured:true, items: [{id:"a", name:"Home", label:"Home", active:true, available:true}] }, query:"" };
  const view = manager.render(state, ctx);
  assert.equal(view.settingsRowMenu, true);
  assert.equal(view.searchPlaceholder, undefined);
  assert.deepEqual(view.headerActions.map(a => a.id), ["create"]);
  const row = view.sections[0].items[0];
  assert.equal(row.accessories[0].text, "Active");
  assert.deepEqual(row.actions.map(a => a.id), ["reveal", "rename"]);
  assert.ok(manager.render(state, {presentation:"inline"}).searchPlaceholder);
  assert.ok(manager.render({...state, vaults:{configured:true, items:Array(6).fill(state.vaults.items[0])}}, ctx).searchPlaceholder);
  await manager.onEvent({type:"action", actionId:"rename", itemId:"a"}, state, ctx);
  assert.equal(manager.render(state, ctx).kind, "form");
  await manager.onEvent({type:"action", actionId:"cancel"}, state, ctx);
  assert.equal(manager.render(state, ctx).kind, "list");
  const empty = manager.render({...state, query:"missing"}, ctx);
  assert.equal(empty.sections.length, 0);
  assert.ok(empty.searchPlaceholder);
  assert.equal(empty.emptyState.action, undefined);
});

test("one location picker and inline creation under the chosen location", async () => {
  const calls = [];
  const ctx = { presentation: "inline", workspace: {
    choices: async () => [], hasLocation: async () => calls.length > 0,
    choose: async () => calls.push("choose"), create: async name => calls.push(name),
  }};
  const state = await manager.init(ctx);
  const settings = { ...ctx, presentation: "settings" };
  assert.equal(manager.render(state, settings).headerActions, undefined);
  assert.equal(manager.render(state, ctx).primaryAction.id, "location");
  await manager.onEvent({type:"action", actionId:"location"}, state, ctx);
  assert.equal(manager.render(state, ctx).primaryAction.id, "create");
  await manager.onEvent({type:"action", actionId:"create"}, state, ctx);
  await manager.onEvent({type:"form_change", fieldId:"name", value:"Personal"}, state, ctx);
  await manager.onEvent({type:"form_submit", actionId:"create"}, state, ctx);
  assert.deepEqual(calls, ["choose","Personal"]);
});
