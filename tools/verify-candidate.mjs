// Exercise an unreleased SDK without changing any installed packages or lockfiles.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(import.meta.dirname, "..");
const sdk = "@x21labs/beam-plugin-sdk";
if (process.argv.length !== 3) throw Error("Usage: pnpm verify:candidate <built SDK directory>");
const dist = resolve(process.argv[2]);
const pkg = JSON.parse(readFileSync(join(dist, "package.json"), "utf8"));
assert.equal(pkg.name, sdk);
assert.ok(pkg.beamSdkHash && existsSync(join(dist, "index.d.ts")), "Build the SDK before verifying it.");
const tsc = fileURLToPath(import.meta.resolve("typescript/bin/tsc"));
const vite = resolve(fileURLToPath(import.meta.resolve("vite/package.json")), "../bin/vite.js");
const node = (cwd, ...args) => execFileSync(process.execPath, args, { cwd, stdio: "inherit" });
const projects = (parent) =>
  readdirSync(parent)
    .map((entry) => join(parent, entry))
    .filter((dir) => existsSync(join(dir, "manifest.json")));
const tests = (dir) =>
  readdirSync(dir)
    .filter((file) => file.endsWith(".test.mjs"))
    .map((file) => join(dir, file));

// Build below the checkout so tools resolve from the locked root install. Only
// the SDK is supplied by the candidate. Normal builds always use the pinned SDK.
const output = join(root, "dist", "candidate");
mkdirSync(output, { recursive: true });
const temp = mkdtempSync(join(output, "build-"));
try {
  for (const file of ["package.json", "tsconfig.base.json", "plugins", "scripts", "examples"]) {
    cpSync(join(root, file), join(temp, file), {
      recursive: true,
      filter: (source) => !/(^|[/\\])(node_modules|dist|\.git)$|\.beam-plugin$/.test(source),
    });
  }
  cpSync(dist, join(temp, "node_modules", sdk), { recursive: true });
  node(temp, "scripts/build.mjs");
  const plugins = projects(join(temp, "plugins"));
  node(temp, "--test", ...plugins.flatMap(tests), "scripts/archives.test.mjs");

  node(temp, join(root, "tools/create-beam-plugin/index.mjs"), "starter-check");
  const examples = [...projects(join(temp, "examples")), join(temp, "starter-check")];
  for (const dir of examples) {
    node(dir, tsc, "--noEmit");
    node(dir, vite, "build");
    node(dir, "package-plugin.mjs");
    if (tests(dir).length) node(dir, "--test", ...tests(dir));
  }
  for (const dir of [...plugins, ...examples]) {
    const archives = readdirSync(dir).filter((file) => file.endsWith(".beam-plugin"));
    assert.equal(archives.length, 1, dir);
    cpSync(join(dir, archives[0]), join(output, archives[0]));
  }
  console.log("Verified SDK " + pkg.version + " (" + pkg.beamSdkHash.slice(0, 12) + "). Archives in " + output);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
