import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

function project(t) {
  const cwd = mkdtempSync(join(tmpdir(), "beam-cli-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return {
    cwd,
    run: (...args) => spawnSync(process.execPath, [join(import.meta.dirname, "index.mjs"), ...args], {
      cwd, encoding: "utf8",
    }),
  };
}

test("generate an independent plugin and preserve user edits on rerun", t => {
  const { cwd, run } = project(t);
  const first = run("my-plugin");
  assert.equal(first.status, 0, first.stderr);
  const root = join(cwd, "my-plugin");
  const read = file => readFileSync(join(root, file), "utf8");
  const manifest = JSON.parse(read("manifest.json"));
  assert.equal(manifest.id, "my-plugin");
  assert.equal(manifest.name, "My Plugin");
  assert.equal(manifest.commands[0].alias, "my-plugin");
  assert.match(read("src/index.ts"), /defineCommand/);
  assert.match(read("pnpm-lock.yaml"), /@x21labs\/beam-plugin-sdk/);
  assert.match(read(".gitignore"), /\.beam-plugin/);
  writeFileSync(join(root, "README.md"), "preserve me");
  assert.notEqual(run("my-plugin").status, 0);
  assert.equal(read("README.md"), "preserve me");
});

test("reject invalid names, extra arguments and reserved IDs before writing", t => {
  const { cwd, run } = project(t);
  for (const args of [[], ["demo", "extra"], ["Bad Name"], ["a/b"], ["core"], ["con"], ["a".repeat(41)]]) {
    assert.notEqual(run(...args).status, 0);
  }
  assert.equal(run("--help").status, 0);
  assert.deepEqual(readdirSync(cwd), []);
});
