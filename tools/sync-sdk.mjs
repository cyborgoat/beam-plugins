import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import semver from "semver";

process.chdir(join(import.meta.dirname, ".."));
const sdk = "@x21labs/beam-plugin-sdk";
const read = path => readFileSync(path, "utf8");
const json = path => JSON.parse(read(path));
const folders = parent => readdirSync(parent).map(name => join(parent, name))
  .filter(dir => existsSync(join(dir, "package.json")));
const plugins = folders("plugins");
const template = "tools/create-beam-plugin/template";
const current = json("package.json").devDependencies[sdk];
const [arg, ...extra] = process.argv.slice(2);
const check = arg === "--check";
const target = check ? current : arg;
if (extra.length || !target || semver.valid(target) !== target || semver.prerelease(target)) {
  throw new Error("Usage: node tools/sync-sdk.mjs <stable-version> or --check");
}
const pin = sdk + "@" + target;
const files = new Map();
const temp = mkdtempSync(join(tmpdir(), "beam-sdk-"));
try {
  // Resolve in isolation. Keep every original file intact until all lockfiles succeed.
  for (const dir of [".", ...folders("examples"), template]) {
    const pkg = join(dir, "package.json");
    const workspace = join(dir, "pnpm-workspace.yaml");
    const lock = join(dir, dir === template ? "lock.yaml" : "pnpm-lock.yaml");
    const old = json(pkg).devDependencies[sdk];
    const previous = sdk + "@" + old;
    const settings = read(workspace);
    const pins = settings.match(/@x21labs\/beam-plugin-sdk@[^'\s]+/g);
    if (pins?.length !== 1 || pins[0] !== previous || !read(lock).includes(previous)) {
      throw new Error("Inconsistent SDK resolution in " + dir);
    }
    if (old === target) continue;
    if (check || semver.gt(old, target)) throw new Error(dir + " pins " + old + ", expected " + target);
    const cwd = mkdtempSync(join(temp, "project-"));
    const updated = settings.replace(previous, pin);
    const manifest = read(pkg).replace('"' + sdk + '": "' + old + '"', '"' + sdk + '": "' + target + '"');
    if (JSON.parse(manifest).devDependencies[sdk] !== target) throw new Error("Cannot update " + pkg);
    writeFileSync(join(cwd, "package.json"), manifest.replaceAll("{{id}}", "check"));
    writeFileSync(join(cwd, "pnpm-lock.yaml"), read(lock));
    writeFileSync(join(cwd, "pnpm-workspace.yaml"), updated.trimEnd() + "\n  - '" + previous + "'\n");
    if (dir === ".") {
      for (const plugin of plugins) {
        mkdirSync(join(cwd, plugin), { recursive: true });
        writeFileSync(join(cwd, plugin, "package.json"), read(join(plugin, "package.json")));
      }
    }
    execFileSync("pnpm", ["install", "--lockfile-only", "--no-frozen-lockfile", "--ignore-scripts"], { cwd, stdio: "inherit" });
    const resolved = read(join(cwd, "pnpm-lock.yaml"));
    if (!resolved.includes(pin) || resolved.includes(previous + "'")) throw new Error("Unexpected SDK in " + lock);
    files.set(lock, resolved);
    files.set(pkg, manifest);
    files.set(workspace, updated);
  }
  for (const dir of plugins) {
    const spec = json(join(dir, "manifest.json"));
    const pkg = json(join(dir, "package.json"));
    if (spec.apiVersion !== 1 || spec.version !== pkg.version || pkg.devDependencies?.[sdk] || pkg.dependencies?.[sdk]) {
      throw new Error("Check worker API, workspace SDK and archive version in " + dir);
    }
    // The SDK is bundled in every catalog worker. A published archive is immutable.
    if (target !== current) {
      const next = semver.inc(spec.version, "patch");
      if (!next) throw new Error("Invalid version in " + dir);
      for (const file of ["manifest.json", "package.json"]) {
        const path = join(dir, file);
        const text = read(path).replace('"version": "' + spec.version + '"', '"version": "' + next + '"');
        if (JSON.parse(text).version !== next) throw new Error("Cannot update " + path);
        files.set(path, text);
      }
    }
  }
  for (const [path, text] of files) writeFileSync(path, text);
  console.log(pin + " • " + files.size + " files updated");
} finally {
  rmSync(temp, { recursive: true, force: true });
}