import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

const root = resolve(import.meta.dirname, "..");
const sdk = "@x21labs/beam-plugin-sdk";
const read = path => JSON.parse(readFileSync(path, "utf8"));
const installed = join(root, "node_modules", sdk);
const version = read(join(root, "package.json")).devDependencies[sdk];
const run = (program, args, cwd = root) => execFileSync(program, args, { cwd, stdio: "inherit" });
const node = (...args) => run(process.execPath, args);
node("tools/sync-sdk.mjs", "--check");
assert.equal(read(join(installed, "package.json")).version, version);
for (const entry of readdirSync(join(root, "plugins"), { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const dir = join(root, "plugins", entry.name);
  const pin = read(join(dir, "package.json")).devDependencies?.[sdk];
  if (pin === "file:../../tools/sdk-preview.tgz") continue; // pnpm checks the tarball integrity
  if (pin) assert.equal(read(join(dir, "node_modules", sdk, "package.json")).version, pin, entry.name);
}
if (process.argv[2]) {
  const dist = resolve(process.argv[2]);
  // Compare the actual runtime, types and manifest helpers with the tagged host.
  assert.equal(read(join(dist, "package.json")).version, version);
  for (const file of readdirSync(dist).filter(file => /\.(?:m?js|[m]?ts|json)$/.test(file) && file !== "package.json")) {
    assert.deepEqual(readFileSync(join(installed, file)), readFileSync(join(dist, file)), file);
  }
}
run("pnpm", ["test"]);
run("pnpm", ["build"]);
node("--test", "scripts/archives.test.mjs", "tools/create-beam-plugin/cli.test.mjs");
function build(dir) {
  run("pnpm", ["install", "--frozen-lockfile"], dir);
  run("pnpm", ["build"], dir);
  const tests = readdirSync(dir).filter(file => file.endsWith(".test.mjs"));
  if (tests.length) run(process.execPath, ["--test", ...tests], dir);
}
for (const dir of readdirSync(join(root, "examples"), { withFileTypes: true })) {
  if (dir.isDirectory()) build(join(root, "examples", dir.name));
}
const temp = mkdtempSync(join(tmpdir(), "beam-starter-"));
try {
  run(process.execPath, [join(root, "tools/create-beam-plugin/index.mjs"), "starter-check"], temp);
  build(join(temp, "starter-check"));
  assert.ok(readFileSync(join(temp, "starter-check/starter-check.beam-plugin")).length);
} finally {
  rmSync(temp, { recursive: true, force: true });
}