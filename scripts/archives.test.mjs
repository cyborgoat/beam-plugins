import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { unzipSync } from "fflate";
import { packageFiles, validateManifest } from "@x21labs/beam-plugin-sdk/manifest";

for (const folder of readdirSync("plugins")) {
  const root = join("plugins", folder);
  if (!existsSync(join(root, "manifest.json"))) continue;
  test("archive matches " + folder, () => {
    const read = file => readFileSync(join(root, file));
    const spec = validateManifest(JSON.parse(read("manifest.json")), folder);
    const showcase = spec.showcase && JSON.parse(read(spec.showcase));
    const files = packageFiles(spec, showcase);
    const archive = unzipSync(read(spec.id + ".beam-plugin"));
    assert.deepEqual(Object.keys(archive).sort(), files.sort());
    for (const file of files) assert.deepEqual(Buffer.from(archive[file]), read(file));
  });
}
