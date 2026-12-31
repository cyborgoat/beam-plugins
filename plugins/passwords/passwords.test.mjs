import test from "node:test";
import assert from "node:assert/strict";
import { validMessage } from "@x21labs/beam-plugin-sdk";
import { command } from "./src/command.ts";
import { slot, personal } from "./src/directory.ts";
import { fields, kinds } from "./src/items.ts";
import { copyToken, finish, prepare, recover, save, unlock, VaultFull, VaultChanged } from "./src/vault.ts";

const master = "fictional passphrase for tests";
const capabilities = ["maskedFields", "temporaryClipboard", "sensitiveSession", "passwordGenerator"];
function fixture() {
  const records = new Map();
  const data = {
    records, copies: [], messages: [], writes: 0,
    get raw() { return records.values().next().value ?? null; },
    set raw(value) { records.set(personal.key, value); },
  };
  const ctx = {
    capabilities, storage: {
      list: async () => [...records.keys()],
      get: async key => records.get(key) ?? null,
      remove: async key => {
        if (data.fail) throw Error("Delete failed");
        records.delete(key);
      },
      set: async (key, value) => {
        if (data.fail) throw Error("Write failed");
        assert.ok(Buffer.byteLength(key) <= 128);
        records.set(key, value);
        data.writes++;
      },
    },
    copyText: async value => {
      if (data.copyFail) throw Error("Copy failed");
      data.copies.push(value);
    },
    showToast: async text => data.messages.push(text), rerender() {},
  };
  let state;
  function view() {
    const result = command.render(state, ctx);
    assert.ok(validMessage({ type: "render", view: result }));
    return result;
  }
  async function send(event) {
    state = (await command.onEvent(event, state, ctx)) ?? state;
    return view();
  }
  return {
    ctx, data, view, send, legacy: slot(ctx.storage, personal), state: () => state,
    start: async () => { state = await command.init(ctx); return view(); },
    action: (actionId, itemId, confirmed) => send({ type: "action", actionId, itemId, confirmed }),
    submit: (actionId, maskedValues, confirmed) => send({ type: "form_submit", actionId, maskedValues, confirmed }),
    change: (fieldId, value) => send({ type: "form_change", fieldId, value }),
  };
}

async function copyAndContinue(f, confirmed) {
  await f.action("copy-token");
  return f.action("finish-token", undefined, confirmed);
}

async function seedVault(f, items = []) {
  const pending = await prepare(master, null, items);
  await copyToken(pending, f.ctx.copyText);
  return finish(f.legacy, pending);
}

test("unsupported hosts and unreadable storage fail closed", async () => {
  const f = fixture();
  f.ctx.capabilities = [];
  assert.match((await f.start()).body, /Update Beam/);
  f.ctx.capabilities = capabilities;
  f.data.raw = '{"version":2}';
  assert.match((await f.start()).body, /Cannot read/);
  f.ctx.storage.get = async () => { throw Error("Read failed"); };
  assert.match((await f.start()).body, /Cannot read/);
  await f.submit("create", { master, confirm: master });
  assert.equal(f.data.writes, 0);
});

test("setup, manual lock, failed unlock and changing Mastercode", async () => {
  const f = fixture();
  const setup = await f.start();
  assert.equal(setup.fields[0].value, "Personal");
  assert.ok(setup.fields.slice(1).every(field => field.masked));
  assert.ok((await f.submit("create", { master: "short", confirm: "short" })).errors);
  assert.ok((await f.submit("create", { master, confirm: "different" })).errors);
  assert.equal(f.data.writes, 0);
  await f.submit("create", { master, confirm: master });
  await copyAndContinue(f);
  const stored = f.data.raw;
  assert.equal((await f.action("lock")).submitActionId, "unlock");
  assert.ok((await f.submit("unlock", { master: "incorrect" })).errors);
  assert.equal((await f.submit("unlock", { master })).kind, "list");
  await f.action("settings");
  await f.action("change");
  const replacement = master + " new";
  const values = { master: replacement, confirm: replacement };
  assert.ok((await f.submit("change", { master: "1234567", confirm: "1234567", current: master })).errors);
  assert.ok((await f.submit("change", { ...values, current: "invalid" })).errors);
  assert.equal(f.data.raw, stored);
  await f.submit("change", { ...values, current: master });
  assert.notEqual(JSON.parse(f.data.raw).salt, JSON.parse(stored).salt);
  await assert.rejects(unlock(f.data.raw, master));
  assert.deepEqual((await unlock(f.data.raw, replacement)).items, []);
  assert.equal(f.data.copies.length, 1);
  assert.equal(JSON.parse(stored).recovery.ciphertext, JSON.parse(f.data.raw).recovery.ciphertext);
  await f.action("lock");
  await f.action("forgot");
  assert.equal((await f.submit("reset", { token: f.data.copies[0], master, confirm: master })).primaryAction.id, "finish-token");
});

test("ordinary notes are readable and selectable without exposing protected values or changing search", async t => {
  const f = fixture();
  const notes = "Fictional first line\nsecond line";
  await seedVault(f, [
    { kind: "api", id: "api", title: "API", favorite: false, createdAt: 1, updatedAt: 1,
      values: { provider: "Sample", key: "hidden-key", notes } },
    { kind: "note", id: "note", title: "Note", favorite: false, createdAt: 1, updatedAt: 1,
      values: { body: "private-body", notes } },
  ]);
  await f.start();
  const list = await f.submit("unlock", { master });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  function check(detail) {
    const field = detail.metadata.find(field => field.label === "Notes");
    assert.equal(field.value, notes);
    assert.ok(field.selectable);
    assert.deepEqual(field.actions.map(a => a.id), ["copy.notes"]);
    assert.doesNotMatch(JSON.stringify(detail), /hidden-key|private-body/);
  }
  check(list.preview.detail);
  assert.equal(list.preview.detail.metadata[0].value, "Sample");
  const detail = await f.action("open", "api");
  check(detail);
  assert.equal(detail.primaryAction.id, "copy.key");
  await f.action("copy.notes");
  assert.equal(f.data.copies.at(-1), notes);
  const editor = await f.action("edit");
  assert.equal(editor.fields.find(field => field.id === "notes").collapsed, false);
  assert.ok(editor.fields.find(field => field.id === "key").masked);
  await f.send({ type: "pop" });
  await f.send({ type: "pop" });
  assert.equal((await f.send({ type: "search_change", value: "second line" })).sections.length, 0);
  await f.send({ type: "search_change", value: "" });
  const note = await f.action("open", "note");
  check(note);
  assert.ok(!note.metadata[0].selectable);
  assert.ok((await f.action("reveal.body")).metadata[0].selectable);
  t.mock.timers.tick(15000);
  check(f.view());
  assert.ok(!f.view().metadata[0].selectable);
  assert.ok(!JSON.stringify(await f.action("lock")).includes("Fictional first line"));
});

test("all item types, protected fields, favorites, search, editing and confirmed deletion", async t => {
  const f = fixture();
  await f.start();
  await f.submit("create", { master, confirm: master });
  await copyAndContinue(f);
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const kind of kinds) {
    await f.action("new");
    const editor = await f.action("choose", kind);
    assert.equal(editor.preferredHeight, 820);
    const longField = editor.fields.find(field => field.id === (kind === "note" ? "body" : "notes"));
    assert.ok(longField.rows >= 10 && !longField.collapsed);
    assert.deepEqual(editor.composition.groups.flat(2).sort(), fields(kind).map(field => field.id).sort());
    assert.deepEqual(editor.fields.filter(field => field.generator).map(field => field.id),
      ["login", "server", "wifi", "database"].includes(kind) ? ["password"] : []);
    const title = "Fictional " + kind;
    const protectedFields = fields(kind).filter(field => field.secret);
    const secret = "000123-private-" + kind;
    const masked = {};
    await f.change("title", title);
    for (const field of protectedFields) {
      if (field.multiline) await f.change(field.id, secret);
      else masked[field.id] = secret;
    }
    const saved = await f.submit("save", masked);
    assert.equal(saved.title, title);
    assert.ok(!JSON.stringify(saved).includes(secret));
    assert.ok(!f.data.raw.includes(secret) && !f.data.raw.includes(title) && !f.data.raw.includes(master));
    const id = protectedFields[0].id;
    await f.action("copy." + id);
    assert.equal(f.data.copies.at(-1), secret);
    assert.ok((await f.action("reveal." + id)).metadata.some(field => field.value === secret));
    t.mock.timers.tick(15000);
    assert.ok(!JSON.stringify(f.view()).includes(secret));
    await f.action("favorite");
    await f.action("edit");
    await f.change("title", title + " edited");
    await f.submit("save", masked);
    await f.send({ type: "pop" });
    await f.send({ type: "filter_change", value: "favorites" });
    assert.equal((await f.send({ type: "search_change", value: secret })).sections.length, 0);
    const list = await f.send({ type: "search_change", value: title });
    assert.equal(list.sections[0].items[0].title, title + " edited");
    assert.ok(!JSON.stringify(list).includes(secret));
    const row = list.sections[0].items[0];
    assert.equal(row.primaryAction.id, "open");
    assert.equal(row.actions[0].id, "copy." + id);
    assert.deepEqual(list.preview.detail.composition.actions.map(a => a.id), ["favorite", "edit"]);
    const copy = await f.action("copy." + id, row.id);
    assert.equal(copy.preview.detail.metadata[0].actions.at(-1).icon, "check");
    assert.equal(f.data.copies.at(-1), secret);
    const preview = await f.action("reveal." + id, row.id);
    assert.equal(preview.preview.detail.metadata[0].value, secret);
    const opened = await f.action("open", row.id);
    assert.ok(!JSON.stringify(opened).includes(secret));
    assert.equal((await f.action("delete")).kind, "detail");
    assert.equal((await f.action("delete", row.id, true)).sections.length, 0);
  }
});

test("tamper detection, fresh IVs, storage limit, stale vault and failed writes", async () => {
  const f = fixture();
  const first = await seedVault(f);
  const second = await save(f.legacy, first, []);
  assert.equal(second.key.extractable, false);
  const envelope = JSON.parse(second.stored);
  assert.notEqual(JSON.parse(first.stored).iv, envelope.iv);
  envelope.ciphertext = (envelope.ciphertext[0] === "B" ? "C" : "B") + envelope.ciphertext.slice(1);
  await assert.rejects(unlock(JSON.stringify(envelope), master));
  const altered = JSON.parse(second.stored);
  altered.recovery.iv = altered.master.iv;
  await assert.rejects(unlock(JSON.stringify(altered), master));
  await assert.rejects(save(f.legacy, first, []), VaultChanged);
  await assert.rejects(save(f.legacy, second, [{ kind: "note", id: "a", title: "Large", favorite: false,
    createdAt: 1, updatedAt: 1, values: { body: "x".repeat(1600000) } }]), VaultFull);
  await f.start();
  await f.submit("unlock", { master });
  await f.action("new");
  await f.action("choose", "note");
  await f.change("title", "Draft");
  await f.change("body", "Unsaved");
  f.data.fail = true;
  const edit = await f.submit("save", {});
  assert.match(edit.notice, /Could not save/);
  assert.equal(edit.fields.find(field => field.id === "body").value, "Unsaved");
  assert.equal(f.data.raw, second.stored);
  f.data.fail = false;
  await f.submit("save", {});
  const locked = await f.action("lock");
  assert.doesNotMatch(JSON.stringify(locked), /Unsaved|Draft/);
  assert.equal((await unlock(f.data.raw, master)).items[0].values.body, "Unsaved");
});

test("eight characters, repeatable copies until Next, no later access or regeneration", async () => {
  const f = fixture();
  await f.start();
  const seven = "1234567";
  assert.ok((await f.submit("create", { master: seven, confirm: seven })).errors);
  const eight = "1234567🌱";
  const prompt = await f.submit("create", { master: eight, confirm: eight });
  assert.equal(prompt.primaryAction.id, "finish-token");
  assert.equal(f.data.writes, 0);
  const bytes = f.state().pending.token;
  f.data.copyFail = true;
  const retry = await f.action("copy-token");
  assert.match(retry.body, /Try again/);
  assert.deepEqual(retry.metadata, prompt.metadata);
  assert.equal(f.data.raw, null);
  f.data.copyFail = false;
  assert.match((await f.action("finish-token")).body, /Copy the recovery token/);
  const copied = await f.action("copy-token");
  assert.equal(copied.primaryAction.label, "Next");
  assert.equal(copied.actions.find(a => a.id === "copy-token").keybinding, "mod+KeyC");
  assert.deepEqual((await f.action("copy-token")).metadata, prompt.metadata);
  assert.deepEqual(f.data.copies, [prompt.metadata[0].value, prompt.metadata[0].value]);
  assert.equal(f.data.writes, 0);
  const list = await f.action("finish-token");
  assert.equal(list.kind, "list");
  assert.ok(bytes.every(byte => byte === 0));
  const token = f.data.copies[0];
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  await f.action("copy-token");
  const locked = await f.start();
  await f.action("copy-token");
  const reopened = await f.submit("unlock", { master: eight });
  assert.equal(reopened.kind, "list");
  assert.equal(f.data.copies.length, 2);
  assert.equal(f.data.writes, 1);
  assert.equal(prompt.metadata[0].label, "Recovery token");
  assert.equal(prompt.metadata[0].value, token);
  assert.equal(prompt.metadata[0].actions[0].id, "copy-token");
  assert.ok(!JSON.stringify(prompt).includes(eight));
  const visible = JSON.stringify([list, locked, reopened, f.data.messages, f.data.raw]);
  assert.ok(!visible.includes(token) && !visible.includes(eight));
  assert.ok(!JSON.stringify([list, locked, reopened]).includes("copy-token"));
});

test("only a copied token can be committed, and only once", async () => {
  const f = fixture();
  const pending = await prepare(master);
  const commit = () => finish(f.legacy, pending);
  await assert.rejects(commit());
  await copyToken(pending, f.ctx.copyText);
  const results = await Promise.allSettled([commit(), commit()]);
  await assert.rejects(copyToken(pending, f.ctx.copyText));
  assert.deepEqual(results.map(result => result.status), ["fulfilled", "rejected"]);
  assert.equal(f.data.copies.length, 1);
  assert.equal(f.data.writes, 1);
});

test("reset preserves items, rejects invalid credentials, rotates both credentials and supports cancellation", async () => {
  const f = fixture();
  await f.start();
  await f.submit("create", { master, confirm: master });
  await copyAndContinue(f);
  await f.action("new");
  await f.action("choose", "note");
  await f.change("title", "Note");
  await f.change("body", "Preserve this");
  await f.submit("save", {});
  const original = f.data.raw;
  const token = f.data.copies[0];
  const next = "new-code";
  const values = { token, master: next, confirm: next };
  assert.equal((await f.action("lock")).toolbar[0].id, "forgot");
  const reset = await f.action("forgot");
  assert.equal(reset.fields.length, 3);
  assert.ok(reset.fields.every(field => field.masked && !field.value));
  for (const invalid of [{ token: "x" }, { token: "A".repeat(43) }, { confirm: "wrong" },
    { master: "1234567", confirm: "1234567" }]) {
    const result = await f.submit("reset", { ...values, ...invalid });
    assert.ok(result.errors);
    assert.ok(!JSON.stringify(result).includes(token));
  }
  const pending = await f.submit("reset", values);
  assert.equal(pending.primaryAction.id, "finish-token");
  assert.ok(!JSON.stringify(pending).includes("Preserve this"));
  const bytes = f.state().pending.token;
  assert.equal((await f.send({ type: "pop" })).submitActionId, "unlock");
  assert.ok(bytes.every(byte => byte === 0));
  assert.equal(f.data.raw, original);
  assert.equal(f.data.copies.length, 1);
  await f.action("forgot");
  const newToken = await f.submit("reset", values);
  const afterReset = await copyAndContinue(f);
  assert.equal(afterReset.kind, "list");
  const replacement = f.data.copies[1];
  assert.equal(newToken.metadata[0].value, replacement);
  assert.ok(!JSON.stringify(afterReset).includes(replacement));
  assert.notEqual(token, replacement);
  assert.equal((await unlock(f.data.raw, next)).items[0].values.body, "Preserve this");
  await assert.rejects(unlock(f.data.raw, master));
  await assert.rejects(recover(f.data.raw, token, master));
  await f.start();
  await f.action("forgot");
  assert.equal((await f.submit("reset", { token: replacement, master, confirm: master })).primaryAction.id, "finish-token");
  assert.ok(!JSON.stringify([f.data.raw, f.data.messages, f.view()]).includes(replacement));
});

test("a failed reset write discards the copied token and leaves both old credentials valid", async () => {
  const f = fixture();
  const vault = await seedVault(f);
  await f.start();
  await f.action("forgot");
  const reset = { token: f.data.copies[0], master: "new-code", confirm: "new-code" };
  await f.submit("reset", reset);
  f.data.fail = true;
  assert.match((await copyAndContinue(f)).body, /Discard/);
  await f.action("copy-token");
  assert.equal(f.data.copies.length, 2);
  assert.equal(f.data.raw, vault.stored);
  assert.deepEqual((await unlock(f.data.raw, master)).items, []);
  await assert.rejects(recover(f.data.raw, f.data.copies[1], master));
  f.data.fail = false;
  await f.start();
  await f.action("forgot");
  await f.submit("reset", reset);
  await copyAndContinue(f);
  assert.notEqual(f.data.copies[2], f.data.copies[1]);
  await assert.rejects(recover(f.data.raw, f.data.copies[1], master));
});

test("version 1 migrates in place only after unlock, copy and Next", async () => {
  const f = fixture();
  // Fictional fixture encrypted independently using the original pre-release vault format.
  const legacy = JSON.stringify({ version: 1, salt: "9zvz+Zbna1+YTr4INlhNDw==", iv: "OrXgyELoSt/M0zc5",
    ciphertext: "Qud7WY875nDYCiXZdzvJ/+UW+d2r/SeTJnFIRV2AGUTqTclTbjWkH+hlp7XhmHYYjr6kKUCCeyYLgkzQSpOBKvnxcZqCqdR2PuzcX1O+mvq1QOie7+3W8UTVpZ1TtODrLOCltZWS2Nk+SNypjwl8vCUPMTbdr++WIe3dl3oZYejVTl3CIiqj/vP+" });
  f.data.raw = legacy;
  assert.ok(!(await f.start()).toolbar.some(a => a.id === "forgot"));
  assert.ok((await f.submit("unlock", { master: "wrong" })).errors);
  assert.equal((await f.submit("unlock", { master })).primaryAction.id, "finish-token");
  await f.action("cancel");
  assert.equal(f.data.raw, legacy);
  const migration = await f.submit("unlock", { master });
  await copyAndContinue(f);
  assert.equal(migration.metadata[0].value, f.data.copies[0]);
  assert.equal(JSON.parse(f.data.raw).version, 2);
  assert.deepEqual((await unlock(f.data.raw, master)).items, [
    { kind: "note", id: "n1", title: "Legacy", favorite: true, createdAt: 1, updatedAt: 2, values: { body: "Legacy sample" } },
  ]);
  await f.start();
  assert.equal((await f.submit("unlock", { master })).kind, "list");
  assert.equal(f.data.copies.length, 1);
});

test("the item type grid and grouped editor are available on protected surfaces", async () => {
  const f = fixture();
  assert.equal((await f.start()).composition.kind, "centered");
  const token = await f.submit("create", { master, confirm: master });
  assert.ok(token.metadata[0].value);
  await copyAndContinue(f);
  assert.equal((await f.action("new")).kind, "grid");
  assert.equal((await f.action("choose", "login")).composition.kind, "grouped");
  await f.action("lock");
});

async function vaultWithNote() {
  const f = fixture();
  const note = { kind: "note", id: "n", title: "Original note", favorite: true, createdAt: 1, updatedAt: 1,
    values: { body: "Original content" } };
  await seedVault(f, [note]);
  await f.start();
  return f;
}

test("vault settings require reauthentication, confirmation and one successful token copy to wipe", async () => {
  const f = await vaultWithNote();
  const original = f.data.raw;
  const oldToken = f.data.copies[0];
  const values = { current: master, master: "next code", confirm: "next code" };
  assert.equal((await f.action("settings")).submitActionId, "unlock");
  const list = await f.submit("unlock", { master });
  assert.ok(list.headerActions.some(a => a.id === "settings"));
  assert.deepEqual(list.actions.map(a => a.id), ["new", "settings", "lock"]);
  assert.equal((await f.submit("wipe", values)).kind, "list");
  await f.send({ type: "search_change", value: "Original" });
  const settings = await f.action("settings");
  assert.equal(settings.metadata[1].actions[0].style, "destructive");
  assert.equal((await f.action("change")).submitActionId, "change");
  assert.equal((await f.send({ type: "pop" })).title, settings.title);
  const form = await f.action("wipe");
  assert.match(form.notice, /permanently delete 1 item/);
  assert.ok(form.fields.every(field => field.masked && !field.value));
  assert.ok((await f.submit("wipe", { ...values, master: "short" })).errors.master);
  assert.ok((await f.submit("wipe", { ...values, confirm: "other" })).errors.confirm);
  assert.ok((await f.submit("wipe", { ...values, current: "wrong" })).errors.current);
  const pending = await f.submit("wipe", values);
  const token = pending.metadata[0].value;
  assert.equal(pending.metadata[0].actions[0].confirmation, undefined);
  assert.notEqual(token, oldToken);
  assert.doesNotMatch(JSON.stringify(pending), /Original|next code/);
  await f.action("finish-token", undefined, true);
  assert.equal(f.data.copies.length, 1);
  f.data.copyFail = true;
  const retry = await f.action("copy-token");
  assert.equal(retry.metadata[0].value, token);
  assert.equal(f.data.raw, original);
  f.data.copyFail = false;
  const bytes = f.state().pending.token;
  const copied = await f.action("copy-token");
  assert.ok(copied.primaryAction.confirmation);
  await f.action("copy-token");
  await f.action("finish-token");
  assert.equal(f.data.raw, original);
  const empty = await f.action("finish-token", undefined, true);
  assert.equal(empty.sections.length, 0);
  assert.equal(empty.searchValue, "");
  assert.ok(bytes.every(byte => byte === 0));
  assert.ok(!JSON.stringify(empty).includes(token));
  await f.action("copy-token", undefined, true);
  assert.deepEqual(f.data.copies, [oldToken, token, token]);
  assert.equal(f.data.writes, 2);
  assert.deepEqual((await unlock(f.data.raw, values.master)).items, []);
  assert.deepEqual((await recover(f.data.raw, token, master)).vault.items, []);
  await assert.rejects(unlock(f.data.raw, master));
  await assert.rejects(recover(f.data.raw, oldToken, master));
});

test("canceling a wipe or failing to store it preserves the original vault and credentials", async () => {
  const f = await vaultWithNote();
  const original = f.data.raw;
  const values = { current: master, master: "next code", confirm: "next code" };
  for (const cancel of [true, false]) {
    await f.submit("unlock", { master });
    await f.action("settings");
    await f.action("wipe");
    const pending = await f.submit("wipe", values);
    const bytes = f.state().pending.token;
    if (cancel) {
      await f.action("copy-token");
      const locked = await f.action("cancel");
      assert.equal(locked.toolbar[0].id, "forgot");
      assert.equal(f.data.copies.length, 2);
    } else {
      f.data.fail = true;
      assert.match((await copyAndContinue(f, true)).body, /Discard/);
    }
    assert.ok(bytes.every(byte => byte === 0));
    assert.equal(f.data.raw, original);
    await assert.rejects(recover(original, pending.metadata[0].value, master));
  }
  assert.equal((await unlock(f.data.raw, master)).items[0].title, "Original note");
  assert.equal((await recover(f.data.raw, f.data.copies[0], master)).vault.items[0].values.body, "Original content");
});

test("existing Personal stays intact while creating, editing, switching, recovering and wiping Work", async () => {
  const f = await vaultWithNote();
  const original = f.data.raw;
  const personalToken = f.data.copies[0];
  const first = f.view();
  assert.equal(first.fields[0].options[0].label, "Personal");
  const id = first.fields[0].value;
  const next = "work master";
  const values = { master: next, confirm: next };
  assert.equal((await f.action("create-vault")).submitActionId, "create");
  for (const name of ["", "  ", "personal", "PERSONAL ", "a".repeat(41)]) {
    await f.change("name", name);
    assert.ok((await f.submit("create", values)).errors.name);
  }
  await f.change("name", "Work");
  await f.submit("create", values);
  await f.action("cancel");
  assert.equal(f.data.records.size, 1);
  await f.action("create-vault");
  await f.change("name", "Work");
  const prompt = await f.submit("create", values);
  assert.equal(prompt.subtitle, "Work");
  const empty = await copyAndContinue(f);
  assert.equal(empty.sections.length, 0);
  assert.equal(f.data.records.size, 2);
  const token = f.data.copies[1];
  assert.notEqual(token, personalToken);
  await f.action("new");
  await f.action("choose", "note");
  await f.change("title", "Work note");
  await f.change("body", "Work secret");
  await f.submit("save", {});
  await f.send({ type: "pop" });
  await f.action("settings");
  const chooser = await f.action("switch");
  const work = chooser.fields[0].value;
  assert.notEqual(work, id);
  assert.deepEqual(chooser.fields[0].options.map(v => v.label), ["Personal", "Work"]);
  assert.doesNotMatch(JSON.stringify(chooser), /Work note|Work secret|Original note/);
  assert.ok((await f.submit("unlock", { master })).errors);
  const personalView = await f.change("vault", id);
  assert.notEqual(chooser.navigationKey, personalView.navigationKey);
  assert.ok((await f.submit("unlock", values)).errors);
  const restored = await f.submit("unlock", { master });
  assert.equal(restored.sections[0].items[0].title, "Original note");
  assert.doesNotMatch(JSON.stringify(restored), /Work note/);
  await f.start();
  await f.change("vault", work);
  await f.action("forgot");
  const replacement = { master: "replacement", confirm: "replacement" };
  assert.ok((await f.submit("reset", { ...replacement, token: personalToken })).errors.token);
  await f.submit("reset", { ...replacement, token });
  const recovered = await copyAndContinue(f);
  assert.equal(recovered.sections[0].items[0].title, "Work note");
  await f.action("settings");
  await f.action("wipe");
  await f.submit("wipe", { current: replacement.master, ...values });
  assert.equal((await copyAndContinue(f, true)).sections.length, 0);
  assert.equal(f.data.records.get(personal.key), original);
  assert.equal((await recover(original, personalToken, master)).vault.items[0].title, "Original note");
});

test("deletion needs confirmation and a valid credential for exactly the selected vault", async () => {
  const f = await vaultWithNote();
  const original = f.data.raw;
  await f.action("create-vault");
  await f.change("name", "Office");
  await f.submit("create", { master: "office code", confirm: "office code" });
  await copyAndContinue(f);
  f.ctx.commandId = "manage-vaults";
  const manager = await f.start();
  assert.ok(manager.toolbar.some(a => a.id === "delete-vault"));
  const id = manager.fields[0].options.find(o => o.label === "Office").value;
  await f.change("vault", id);
  const form = await f.action("delete-vault");
  const del = (credential, confirm = true) => f.submit(form.submitActionId, { credential }, confirm);
  assert.match(form.actions[0].confirmation.title, /Office/);
  assert.ok(form.fields[0].masked);
  await del("office code", false);
  for (const invalid of ["", master, f.data.copies[0], "wrong"]) {
    assert.ok((await del(invalid)).errors.credential);
  }
  f.data.fail = true;
  assert.ok((await del(f.data.copies[1])).errors.credential);
  assert.equal(f.data.records.size, 2);
  f.data.fail = false;
  const remaining = await del(f.data.copies[1]);
  assert.equal(remaining.fields[0].options.length, 1);
  assert.equal(f.data.raw, original);
  assert.equal(f.data.copies.length, 2);
  await f.submit("unlock", { master });
  await f.action("delete-vault");
  assert.equal((await del(master)).submitActionId, "create");
  assert.equal(f.data.records.size, 0);
  assert.equal((await f.start()).submitActionId, "create");
});

test("an outdated delete confirmation cannot remove an updated vault", async () => {
  const f = await vaultWithNote();
  assert.ok(!f.view().actions.some(a => a.id === "delete-vault"));
  await f.action("manage");
  const form = await f.action("delete-vault");
  const newer = await save(f.legacy, await unlock(f.data.raw, master), []);
  assert.match((await f.submit(form.submitActionId, { credential: master }, true)).errors.credential, /changed/);
  assert.equal(f.data.raw, newer.stored);
});
test("a damaged Personal vault does not block another vault or get overwritten", async () => {
  const f = fixture();
  const damaged = '{"version":2}';
  f.data.raw = damaged;
  const id = crypto.randomUUID();
  f.data.records.set("vault." + id + ".Work", (await prepare(master)).vault.stored);
  assert.match((await f.start()).errors.master, /Cannot read/);
  await f.change("vault", id);
  assert.equal((await f.submit("unlock", { master })).kind, "list");
  assert.equal(f.data.records.get(personal.key), damaged);
});

test("private sessions keep item edits concealed and recheck the same vault on return", async () => {
  const f = fixture();
  await seedVault(f);
  assert.equal((await f.start()).privateSession, undefined);
  f.ctx.capabilities = [...capabilities, "privateSession"];
  assert.equal(f.view().privateSession, "locked");
  assert.equal((await f.submit("unlock", { master })).privateSession, "open");
  await f.action("new");
  assert.equal((await f.action("choose", "database")).privateSession, "draft");
  await f.change("notes", "fictional notes");
  await f.send({ type: "action", actionId: "session.suspend",
    payload: { dirty: true, maskedValues: { password: "fictional password", master: "ignored" } } });
  const draft = await f.action("session.resume");
  assert.equal(draft.dirty, true);
  assert.equal(draft.fields.find(field => field.id === "notes").collapsed, false);
  const password = draft.fields.find(field => field.id === "password");
  assert.ok(password.masked && password.value === "fictional password");
  assert.doesNotMatch(JSON.stringify(f.state()), /ignored/);
  assert.doesNotMatch(f.data.raw, /fictional/);
  f.data.raw = (await prepare(master)).vault.stored;
  assert.equal((await f.action("session.resume")).privateSession, "locked");
  assert.ok(!("vault" in f.state()));
});
