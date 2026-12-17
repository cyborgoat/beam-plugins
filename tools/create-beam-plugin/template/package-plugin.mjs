import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { packageFiles, validateManifest } from "@x21labs/beam-plugin-sdk/manifest";
import { zipSync } from "fflate";

const readJson = file => JSON.parse(readFileSync(file, "utf8"));
const manifest = validateManifest(readJson("manifest.json"), process.cwd());
const showcase = manifest.showcase && readJson(manifest.showcase);
const files = packageFiles(manifest, showcase);
const entries = Object.fromEntries(files.map(file => [file, readFileSync(file)]));
const archive = zipSync(entries);
const size = files.reduce((total, file) => total + entries[file].length, 0);
if (entries[manifest.entry].length > 4 * 1024 * 1024) throw new Error("Worker exceeds 4 MiB.");
if (Math.max(size, archive.length) > 32 * 1024 * 1024) throw new Error("Package exceeds 32 MiB.");
const output = resolve(manifest.id + ".beam-plugin");
writeFileSync(output, archive);
console.log("In Beam, open Settings → Plugins → Install from File… and select\n" + output);
