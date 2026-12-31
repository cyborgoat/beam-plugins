import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { unzipSync } from "fflate";
import { packageFiles, validateManifest } from "@x21labs/beam-plugin-sdk/manifest";

test("registry aliases are unique and grouped examples resolve to a single command", () => {
  const owners = new Map();
  for (const folder of readdirSync("plugins")) {
    const root = join("plugins", folder);
    if (!existsSync(join(root, "manifest.json"))) continue;
    const spec = JSON.parse(readFileSync(join(root, "manifest.json")));
    const group = spec.aliasGroup;
    const items = spec.registeredCommands?.initial.filter(item => item.enabled) ?? [];
    const aliases = [group?.alias, ...spec.commands.map(c => c.alias), ...items.map(i => i.alias)];
    for (const alias of aliases.filter(Boolean)) {
      const key = alias.toLowerCase();
      assert.ok(!owners.has(key), key + " claimed by " + owners.get(key) + " and " + folder);
      owners.set(key, folder);
    }
    if (!group) continue;
    const shortcuts = spec.commands.flatMap(command => {
      const paths = [...(group.subcommands[command.id] ?? []), ...(spec.subcommandPaths?.[command.id] ?? [])];
      assert.ok(paths.length, folder + " missing shortcut for " + command.id);
      return paths.map(path => ({ text: (group.alias + " " + path).toLowerCase(), command }));
    });
    const examples = spec.showcase && JSON.parse(readFileSync(join(root, spec.showcase))).examples;
    for (const example of examples ?? []) {
      const input = example.input.toLowerCase();
      if (input.split(" ")[0] !== group.alias.toLowerCase()) continue;
      const matches = shortcuts.filter(({ text, command }) =>
        input === text || (command.acceptsArgument !== false && input.startsWith(text + " ")));
      assert.equal(matches.length, 1, input);
    }
  }
});

for (const folder of readdirSync("plugins")) {
  const root = join("plugins", folder);
  if (!existsSync(join(root, "manifest.json"))) continue;
  test("archive matches " + folder, () => {
    const read = file => readFileSync(join(root, file));
    const spec = validateManifest(JSON.parse(read("manifest.json")), folder);
    const showcase = spec.showcase && JSON.parse(read(spec.showcase));
    const files = packageFiles(spec, showcase);
    const archive = unzipSync(read(folder + ".beam-plugin"));
    assert.deepEqual(Object.keys(archive).sort(), files.sort());
    for (const file of files) assert.deepEqual(Buffer.from(archive[file]), read(file));

    // Check the actual packaged worker, including packages with no UI smoke test.
    let ready;
    runInNewContext(new TextDecoder().decode(archive[spec.entry]), {
      crypto, navigator, URL, TextDecoder, TextEncoder, addEventListener() {},
      postMessage(message) { if (message.type === "ready") ready = message; },
    }, { timeout: 1000 });
    assert.equal(ready?.protocolVersion, 1);
    assert.equal(ready?.acknowledgesEvents, true);
  });
}

for (const [id, commandId] of [["quicklinks", "manage"], ["calculator", "evaluate"]]) {
  test(id + " handles Back in the launcher and stays embedded in Settings", async () => {
    const archive = unzipSync(readFileSync(`plugins/${id}/${id}.beam-plugin`));
    let pops = 0, view, nextId = 0, acknowledged;
    const scope = {
      crypto, navigator, URL, setTimeout, clearTimeout, addEventListener() {},
      postMessage(message) {
        if (message.type === "render") {
          view = message.view;
          acknowledged = message.eventId;
        }
        if (message.type !== "rpc") return;
        if (message.method === "nav.pop") pops++;
        const value = message.method === "search.items" ? [] : undefined;
        scope.onmessage({ data: { type: "rpc_result", id: message.id, ok: true, value } });
      },
    };
    runInNewContext(new TextDecoder().decode(archive["dist/index.js"]), scope);
    async function send(data) {
      view = undefined;
      const eventId = data.type === "event" ? ++nextId : undefined;
      scope.onmessage({ data: eventId ? { ...data, eventId } : { ...data, preferences: {} } });
      await new Promise(resolve => setImmediate(resolve));
      assert.ok(view);
      assert.equal(acknowledged, eventId);
    }
    const back = { type: "event", event: { type: "pop" } };
    await send({ type: "mount", commandId });
    assert.equal(view.canGoBack, false);
    if (id === "quicklinks") {
      await send({ type: "event", event: { type: "action", actionId: "add" } });
      assert.equal(view.kind, "form");
      assert.equal(view.canGoBack, true);
      await send(back);
      assert.equal(view.kind, "list");
      assert.equal(view.canGoBack, false);
      assert.equal(pops, 0);
    }
    await send(back);
    assert.equal(pops, 1);
    await send({ type: "mount", commandId: "settings", presentation: "settings" });
    await send(back);
    assert.equal(pops, 1);
  });
}

test("Quicklinks opens only the activated command with an encoded argument", async () => {
  const archive = unzipSync(readFileSync("plugins/quicklinks/quicklinks.beam-plugin"));
  const { registeredCommands: { commandId, initial: [item] } } = JSON.parse(new TextDecoder().decode(archive["manifest.json"]));
  const calls = [];
  const scope = {
    crypto, navigator, URL, setTimeout, clearTimeout, addEventListener() {},
    postMessage(message) {
      if (message.type !== "rpc") return;
      calls.push([message.method, message.params?.url]);
      scope.onmessage({ data: { type: "rpc_result", id: message.id, ok: true } });
    },
  };
  runInNewContext(new TextDecoder().decode(archive["dist/index.js"]), scope);
  assert.deepEqual(calls, []);
  const argument = JSON.stringify({ id: item.id, data: item.data, argument: "a&b c" });
  scope.onmessage({ data: { type: "mount", commandId, argument, preferences: {} } });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(calls, [["url.open", "https://en.wikipedia.org/w/index.php?search=a%26b%20c"], ["nav.close", undefined]]);
});
