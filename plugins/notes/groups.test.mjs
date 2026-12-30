import assert from "node:assert/strict";
import test from "node:test";
import { fileSidebar, handleSidebar } from "./src/sidebar.ts";
import { changed, dirty, recoveryFor } from "./src/session.ts";

test("group menus use the selected folder and only submit valid single names", async () => {
  const data = {workspace:"w", folders:["", "Team", "Team/UI"], items:[{id:"f",path:"Team/UI/A.md"}]};
  const sidebar = fileSidebar(data);
  const team = sidebar.sections[0].items[0];
  const ui = team.children[0];
  assert.equal(ui.actions.find(a => a.id === "group.rename").promptValue, "UI");
  assert.equal(ui.actions.find(a => a.id === "group.trash").style,"destructive");
  assert.ok(!sidebar.actions.some(a => a.id.startsWith("group.")));
  assert.match(ui.children[0].actions.find(a => a.id === "reveal").label,/Finder|File Explorer/);
  const calls = [];
  const ctx = {workspace: Object.fromEntries(["renameFolder","trashFolder","createFolder","revealFolder","reveal"]
    .map(action => [action,(...args) => calls.push([action,...args])]))};
  const run = (actionId, value, itemId = ui.id) => handleSidebar({type:"sidebar_action", actionId, itemId, value}, data, ctx);
  await assert.rejects(run("group","UI/UX"), /group name.*UI-UX/);
  await assert.rejects(run("group.rename"," "), /Enter a group name/);
  await assert.rejects(run("group.trash",undefined,"group:"), /existing group/);
  await run("group.rename","  UX 🎨 ");
  await run("group.reveal");
  await run("reveal",undefined,"f");
  await run("group.trash");
  assert.deepEqual(calls, [
    ["renameFolder","w","Team/UI","UX 🎨"], ["revealFolder","w","Team/UI"], ["reveal","f"], ["trashFolder","w","Team/UI"],
  ]);
});

test("renaming and trashing a subtree preserves pending edits, inactive recovery, filters and siblings", async () => {
  const original = {id:"a",revision:"r",folder:"Work/Web",title:"Home",body:"![icon](icon.png)",tags:"",header:"",extension:".md"};
  const draft = {...original,body:original.body+" local"};
  const state = {data:{workspace:"w",folders:["","Work","Work/Web","Workshops"],items:[]},draftKey:"draft:w:open",
    draft,original,filter:"group:Work/Web",selected:"a",query:"",editedAt:22};
  const saved = new Map([
    ["draft:w:closed",{workspace:"w",draft,original,modified:1}],
    ["draft:w:other",{workspace:"w",draft:{...draft,id:undefined,folder:"Workshops"},modified:2}],
    ["view:list",{filter:state.filter}],
  ]);
  let listing = {workspace:"w",folders:["","Studio","Studio/Web","Workshops"],items:[{id:"b",path:"Studio/Web/Home.md",revision:"r"}]};
  const ctx = {presentation:"tab",workspace:{search:async()=>listing},storage:{
    getJson:async key=>saved.get(key), setJson:async (key,value)=>saved.set(key,value), list:async()=>[...saved.keys()],
  }};
  await changed(state,ctx,{a:"b"},{workspace:"w",from:"Work",to:"Studio"});
  assert.equal(state.draft.id,"b");
  assert.equal(state.draft.folder,"Studio/Web");
  assert.equal(state.original.folder,"Studio/Web");
  assert.equal(state.draft.body,draft.body);
  assert.equal(state.selected,"b");
  assert.equal(state.conflict,undefined);
  assert.equal(state.remappedIds["group:Work/Web"],"group:Studio/Web");
  assert.equal(saved.get("view:list").filter,"group:Studio/Web");
  assert.equal(saved.get("draft:w:closed").draft.id,"b");
  assert.equal(saved.get("draft:w:other").draft.folder,"Workshops");
  listing = {workspace:"w",folders:["","Workshops"],items:[]};
  await changed(state,ctx,{b:null},{workspace:"w",from:"Studio",to:null});
  assert.equal(state.draft.id,undefined);
  assert.equal(state.draft.revision,undefined);
  assert.equal(state.draft.folder,"");
  assert.equal(state.original,undefined);
  assert.equal(state.filter,"all");
  assert.equal(state.selected,undefined);
  assert.equal(state.conflict,false);
  assert.equal(dirty(state),true);
  assert.match(state.draft.body,/local/);
  assert.equal(JSON.parse(recoveryFor(state).value).draft.body,state.draft.body);
  assert.equal(saved.get("draft:w:closed").original,undefined);
  assert.equal(saved.get("draft:w:closed").draft.id,undefined);
  assert.match(state.error,/Trash/);
});
