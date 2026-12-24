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

test("both commands use the same generator version", t => {
  const { cwd, run } = project(t);
  const readPackage = path => JSON.parse(readFileSync(join(import.meta.dirname, path, "package.json"), "utf8"));
  const generator = readPackage(".");
  const wrapper = readPackage("../create-beam-plugin-wrapper");
  assert.equal(wrapper.dependencies[generator.name], generator.version);
  for (const flag of ["--version", "-v"]) {
    const result = run(flag);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), generator.version);
  }
  assert.deepEqual(readdirSync(cwd), []);
});

test("generate an independent plugin and preserve user edits on rerun", t => {
  const { cwd, run } = project(t);
  const first = run("my-plugin");
  assert.equal(first.status, 0, first.stderr);
  const root = join(cwd, "my-plugin");
  const read = file => readFileSync(join(root, file), "utf8");
  const manifest = JSON.parse(read("manifest.json"));
  assert.equal(manifest.id, "my-plugin");
  assert.equal(manifest.name, "My Plugin");
  assert.equal(manifest.primaryCommand, manifest.commands[0].id);
  assert.equal(manifest.commands[0].alias, "my-plugin");
  assert.match(read("src/index.ts"), /defineCommand/);
  const sdk = JSON.parse(read("package.json")).devDependencies["@x21labs/beam-plugin-sdk"];
  assert.match(sdk, /^\d+\.\d+\.\d+$/);
  const pin = `@x21labs/beam-plugin-sdk@${sdk}`;
  assert.ok(read("pnpm-lock.yaml").includes(pin));
  assert.ok(read("pnpm-workspace.yaml").includes(pin));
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
