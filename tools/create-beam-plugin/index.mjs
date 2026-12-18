#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const usage = "Usage: pnpm create @x21labs/beam-plugin <plugin-id> | --help | --version";
const [id, ...extra] = process.argv.slice(2);
if (id === "--version" || id === "-v") {
  const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
  console.log(version);
  process.exit(0);
}
if (id === "--help" || id === "-h") {
  console.log(usage + "\nExample: pnpm create @x21labs/beam-plugin my-plugin");
  process.exit(0);
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!id || extra.length || !/^[a-z][a-z0-9_-]{0,39}$/.test(id)) {
  fail(usage + "\nStart with a lowercase letter. Use up to 40 lowercase letters, digits, underscores or hyphens.");
}
if (/^(core|calculator|quicklinks|con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(id)) {
  fail('"' + id + '" is reserved by Beam or Windows. Choose a different plugin ID.');
}

const title = id.split(/[-_]+/).filter(Boolean).map(word => word[0].toUpperCase() + word.slice(1)).join(" ");
const alias = id.slice(0, 32);
const template = join(import.meta.dirname, "template");
const files = [
  "package.json", "manifest.json", "tsconfig.json", "pnpm-workspace.yaml",
  "lock.yaml", "src/index.ts", "vite.config.ts", "package-plugin.mjs", "README.md", "gitignore.txt",
];
const output = files.map(file => {
  const name = file === "gitignore.txt" ? ".gitignore" : file === "lock.yaml" ? "pnpm-lock.yaml" : file;
  const content = readFileSync(join(template, file), "utf8")
    .replaceAll("{{id}}", id).replaceAll("{{title}}", title).replaceAll("{{alias}}", alias);
  return [name, content];
});

try {
  mkdirSync(id);
} catch (error) {
  if (error.code === "EEXIST") fail('"' + id + '" already exists. Choose a new folder name.');
  fail(error.message);
}
mkdirSync(join(id, "src"));
for (const [name, content] of output) writeFileSync(join(id, name), content, { flag: "wx" });

console.log(`Created ${title} in ./${id}

  cd ${id}
  pnpm install --frozen-lockfile
  pnpm build

In Beam, open Settings → Plugins → Install from File… and choose ${id}.beam-plugin.
Type "${alias} Ada" in the launcher and open the greeting.`);
