import { createRequire } from "node:module";
import { validateManifest as sdkValidateManifest } from "@x21labs/beam-plugin-sdk/manifest";

export { packageFiles } from "@x21labs/beam-plugin-sdk/manifest";

export function validateManifest(manifest, folder) {
  // A plugin may adopt a newer SDK ahead of the next catalog-wide upgrade.
  // Use its own installed validator, including its supported permissions.
  const fromPlugin = createRequire(new URL("../plugins/" + folder + "/package.json", import.meta.url));
  if (fromPlugin("./package.json").devDependencies?.["@x21labs/beam-plugin-sdk"]) {
    return fromPlugin("./node_modules/@x21labs/beam-plugin-sdk/manifest.mjs").validateManifest(manifest, folder);
  }
  return sdkValidateManifest(manifest, folder);
}
