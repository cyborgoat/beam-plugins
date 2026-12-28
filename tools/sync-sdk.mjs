import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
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
const baseline = extra[0] === "--baseline" && extra.length === 2 && /^[0-9a-f]{40}$/.test(extra[1]) ? extra[1] : null;
const target = check ? current : arg;
if ((extra.length && !baseline) || !target || semver.valid(target) !== target || semver.prerelease(target)) {
  throw new Error("Usage: node tools/sync-sdk.mjs <stable-version> [--baseline <commit-sha>] or --check");
}
const pin = sdk + "@" + target;
const files = new Map();
const archive = (root, dir) => readFileSync(join(root, dir, basename(dir) + ".beam-plugin"));
const changed = new Set();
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
    const pins = Array.from(settings.matchAll(/^  - '(@x21labs\/beam-plugin-sdk@[^'\s]+)'$/gm), match => match[1]);
    if (pins.length !== 1 || pins[0] !== previous || !read(lock).includes(previous)) {
      throw new Error("Inconsistent SDK resolution in " + dir);
    }
    if (old === target) continue;
    if (check || semver.gt(old, target)) throw new Error(dir + " pins " + old + ", expected " + target);
    const cwd = mkdtempSync(join(temp, "project-"));
    const updated = settings.replace(/  - '@x21labs\/beam-plugin-sdk@[^']+'\n/g, "") + "  - '" + pin + "'\n";
    const manifest = read(pkg).replace('"' + sdk + '": "' + old + '"', '"' + sdk + '": "' + target + '"');
    if (JSON.parse(manifest).devDependencies[sdk] !== target) throw new Error("Cannot update " + pkg);
    writeFileSync(join(cwd, "package.json"), manifest.replaceAll("{{id}}", "check"));
    writeFileSync(join(cwd, "pnpm-lock.yaml"), read(lock));
    writeFileSync(join(cwd, "pnpm-workspace.yaml"), updated.trimEnd() + "\n  - '" + previous + "'\n");
    if (dir === ".") {
      for (const entry of ["scripts", "tsconfig.base.json", ...plugins]) {
        cpSync(entry, join(cwd, entry), {
          recursive: true,
          filter: source => !/(^|[/\\])(node_modules|dist)$|\.beam-plugin$/.test(source),
        });
      }
    }
    execFileSync("pnpm", ["install", "--lockfile-only", "--no-frozen-lockfile", "--ignore-scripts"], { cwd, stdio: "inherit" });
    const resolved = read(join(cwd, "pnpm-lock.yaml"));
    if (!resolved.includes(pin) || resolved.includes(previous + "'")) throw new Error("Unexpected SDK in " + lock);
    if (dir === ".") {
      // Compare deterministic packages at the same version. Build the candidate
      // in isolation so a type or packaging failure leaves the checkout intact.
      const run = (args, cwd) => execFileSync("pnpm", args, { cwd, stdio: "inherit" });
      // Breaking API changes require the previous plugin sources for the old SDK.
      const before = baseline ? mkdtempSync(join(temp, "baseline-")) : ".";
      if (baseline) {
        const tar = join(temp, "base.tar");
        execFileSync("git", ["archive","--output",tar,baseline]);
        execFileSync("tar", ["-xf",tar,"-C",before]);
        run(["install","--frozen-lockfile","--ignore-scripts"],before);
      }
      run(["build"], before);
      writeFileSync(join(cwd, "pnpm-workspace.yaml"), updated);
      run(["install", "--frozen-lockfile"], cwd);
      run(["build"], cwd);
      for (const plugin of plugins) {
        const oldManifest = join(before,plugin,"manifest.json");
        if (!existsSync(oldManifest)) continue;
        const prior = json(oldManifest).version;
        const next = json(join(plugin,"manifest.json")).version;
        if (semver.lt(next, prior)) throw Error("Plugin downgrade: " + plugin);
        if (prior === next && !archive(before, plugin).equals(archive(cwd, plugin))) changed.add(plugin);
      }
    }
    files.set(lock, resolved);
    files.set(pkg, manifest);
    files.set(workspace, updated);
  }
  for (const dir of plugins) {
    const spec = json(join(dir, "manifest.json"));
    const pkg = json(join(dir, "package.json"));
    if (spec.apiVersion !== 1 || spec.version !== pkg.version || pkg.dependencies?.[sdk] || pkg.devDependencies?.[sdk]) {
      throw new Error("Check worker API, workspace SDK and archive version in " + dir);
    }
    // The SDK is bundled in every catalog worker. A published archive is immutable.
    if (changed.has(dir)) {
      const next = semver.inc(spec.version, "patch");
      if (!next) throw new Error("Invalid version in " + dir);
      for (const file of ["manifest.json", "package.json"]) {
        const path = join(dir, file);
        const text = (files.get(path) ?? read(path)).replace('"version": "' + spec.version + '"', '"version": "' + next + '"');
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