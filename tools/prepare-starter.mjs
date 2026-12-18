import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const version = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error("Usage: node tools/prepare-starter.mjs <sdk-version>");
const sdk = "@x21labs/beam-plugin-sdk";
const cli = join(import.meta.dirname, "create-beam-plugin");
const template = join(cli, "template");
const temp = mkdtempSync(join(tmpdir(), "beam-starter-"));
try {
  execFileSync(process.execPath, [join(cli, "index.mjs"), "starter-check"], { cwd: temp });
  const cwd = join(temp, "starter-check");
  const pkg = JSON.parse(readFileSync(join(template, "package.json"), "utf8"));
  const workspace = "pnpm-workspace.yaml";
  const oldPin = sdk + "@" + pkg.devDependencies[sdk];
  const settings = readFileSync(join(template, workspace), "utf8");
  if (!settings.includes(oldPin)) throw new Error("Check the starter's SDK release age exception.");
  pkg.devDependencies[sdk] = version;
  const newPin = sdk + "@" + version;
  const updated = settings.replace(oldPin, newPin);
  // pnpm checks the existing lockfile before resolving the replacement.
  const transition = oldPin === newPin ? updated : updated.trimEnd() + "\n  - '" + oldPin + "'\n";
  writeFileSync(join(cwd, workspace), transition);
  // Resolve the published tarball and build a real project before touching the template.
  const pnpm = args => execFileSync("pnpm", args, { cwd, stdio: "inherit" });
  pnpm(["add", "-D", "--save-exact", "--lockfile-only", sdk + "@" + version]);
  writeFileSync(join(cwd, workspace), updated);
  pnpm(["install", "--frozen-lockfile"]);
  pnpm(["build"]);
  const lock = readFileSync(join(cwd, "pnpm-lock.yaml"), "utf8");
  if (!lock.includes(newPin)) throw new Error("Unexpected SDK resolution.");
  writeFileSync(join(template, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
  writeFileSync(join(template, workspace), updated);
  writeFileSync(join(template, "lock.yaml"), lock);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
