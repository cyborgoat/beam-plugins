import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import path from "node:path";
import semver from "semver";
import { zipSync } from "fflate";
import { build, normalizePath } from "vite";
import { packageFiles, validateManifest } from "@x21labs/beam-plugin-sdk/manifest";

const root = path.resolve(import.meta.dirname, "..");
const sdkRoot = path.dirname(fileURLToPath(import.meta.resolve("@x21labs/beam-plugin-sdk/manifest")));
const plugins = path.join(root, "plugins");
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
const [target, ...extra] = process.argv.slice(2);
const selected = target === "." ? process.cwd() : target && path.resolve(plugins, target);
const sources = readdirSync(plugins, { withFileTypes: true })
  .filter((item) => item.isDirectory() && !item.name.startsWith("."))
  .map((item) => path.join(plugins, item.name))
  .filter((dir) => (!selected || selected === dir) && existsSync(path.join(dir, "manifest.json")))
  .sort();
if (extra.length || !sources.length) {
  throw new Error("Use pnpm build for all plugins or pnpm build <folder> for one directory under plugins/.");
}

const ids = new Set();
for (const dir of sources) {
  const read = (file) => readFileSync(path.join(dir, file));
  const folder = path.basename(dir);
  const manifest = validateManifest(JSON.parse(read("manifest.json")), folder);
  const { id, version, entry } = manifest;
  if (folder !== id && (folder !== manifest.name.toLowerCase() || !/^[a-z][a-z0-9_-]{0,63}$/.test(folder))) {
    throw new Error("Expected a plugin ID or filename-safe display name for " + folder);
  }
  if (!semver.valid(version) || version.startsWith("v")) throw new Error(id + " requires a semantic version.");
  if (ids.has(id)) throw new Error("Duplicate plugin ID: " + id);
  ids.add(id);
  const showcase = manifest.showcase && JSON.parse(read(manifest.showcase));
  const files = packageFiles(manifest, showcase);

  execFileSync(process.execPath, [tsc, "--noEmit", "--project", dir], { stdio: "inherit" });
  await build({
    root: dir,
    configFile: false,
    publicDir: false,
    logLevel: "warn",
    plugins: [{
      name: "beam-plugin-boundary",
      moduleParsed({ id: file }) {
        if (path.isAbsolute(file) && !file.includes("/node_modules/") &&
            !file.startsWith(normalizePath(dir) + "/") && !file.startsWith(normalizePath(sdkRoot) + "/")) {
          this.error("A worker may import only its package, the SDK and installed dependencies: " + file);
        }
        if (file.startsWith(normalizePath(plugins) + "/") && !file.startsWith(normalizePath(dir) + "/")) {
          this.error(`Plugin ${id} cannot import another plugin's source: ${file}`);
        }
      },
    }],
    build: {
      target: "es2022",
      minify: false,
      lib: {
        entry: path.join(dir, "src/index.ts"),
        formats: ["iife"],
        name: "__beamPluginBundle",
        fileName: () => "index.js",
      },
    },
  });

  const contents = Object.fromEntries(files.map((file) => [file, read(file)]));
  const size = Object.values(contents).reduce((sum, bytes) => sum + bytes.length, 0);
  if (contents[entry].length > 4 * 1024 * 1024) throw new Error(id + " exceeds Beam's 4 MiB worker limit.");
  if (size > 32 * 1024 * 1024) throw new Error(id + " exceeds Beam's 32 MiB unpacked size limit.");
  // Fixed ZIP timestamps keep a rebuild of the same inputs byte-identical.
  const archive = zipSync(contents, { mtime: new Date(2000, 0, 1) });
  if (archive.length > 32 * 1024 * 1024) throw new Error(id + " exceeds Beam's 32 MiB archive limit.");
  const output = path.join(dir, folder + ".beam-plugin");
  writeFileSync(output, archive);
  console.log(`Built ${id} ${version} → ${output}`);
}

console.log("Open Beam → Settings → Plugins → Install from File… and select the .beam-plugin file.");
