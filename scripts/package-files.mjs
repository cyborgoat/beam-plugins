import { createRequire } from "node:module";
import workspace from "../package.json" with { type: "json" };
import { packageFiles as sdkPackageFiles, validateManifest as sdkValidateManifest } from "@x21labs/beam-plugin-sdk/manifest";

// The pinned SDK predates optional packaged artwork.
export function packageFiles(manifest, showcase) {
  const files = sdkPackageFiles(manifest, showcase);
  if (manifest.iconFile !== undefined) {
    if (manifest.iconFile !== "icon.webp") throw new Error("Invalid iconFile for " + manifest.id);
    if (!files.includes(manifest.iconFile)) files.push(manifest.iconFile);
  }
  return files;
}

export function validateManifest(manifest, folder) {
  // A plugin may adopt a newer SDK ahead of the next catalog-wide upgrade.
  // Use its own installed validator, including its supported permissions.
  const fromPlugin = createRequire(new URL("../plugins/" + folder + "/package.json", import.meta.url));
  if (fromPlugin("./package.json").devDependencies?.["@x21labs/beam-plugin-sdk"]) {
    return fromPlugin("./node_modules/@x21labs/beam-plugin-sdk/manifest.mjs").validateManifest(manifest, folder);
  }
  // Only 0.1.4 needs the compatibility checks below. Newer validators must
  // see the complete permissions for plugins with configurable endpoints.
  if (workspace.devDependencies["@x21labs/beam-plugin-sdk"] !== "0.1.4") {
    return sdkValidateManifest(manifest, folder);
  }
  if (manifest?.tools !== undefined && typeof manifest.tools !== "boolean") throw new Error("Invalid tools in " + folder);
  // Settings-only commands must stay out of launcher search.
  const action = manifest?.settingsAction;
  if (action !== undefined) {
    const line = (s, max) => typeof s === "string" && s.trim() && [...s].length <= max && !/[\x00-\x1f\x7f-\x9f]/.test(s);
    if (typeof action?.commandId !== "string" || !/^[a-z][a-z0-9_-]{0,39}$/.test(action.commandId) ||
        !Array.isArray(manifest.commands) || manifest.commands.some(c => c?.id === action.commandId) ||
        !line(action.label, 48) || !line(action.description, 160) ||
        Object.keys(action).some(k => !["commandId", "label", "description"].includes(k))) {
      throw new Error("Invalid settingsAction in " + folder);
    }
  }
  // The pinned SDK predates open-only commands.
  if (Array.isArray(manifest?.commands)) {
    for (const command of manifest.commands) {
      if (command?.acceptsArgument !== undefined && typeof command.acceptsArgument !== "boolean") {
        throw new Error("Invalid command acceptsArgument in " + folder);
      }
      if (command?.acceptsArgument === false && manifest.searchExample?.commandId === command.id &&
          manifest.searchExample.argument !== undefined) {
        throw new Error("Invalid searchExample.argument in " + folder);
      }
    }
  }
  const key = manifest?.networkEndpointPreference;
  if (key === undefined) return sdkValidateManifest(manifest, folder);
  const field = manifest.preferences?.find(item => item.key === key);
  if (typeof key !== "string" || field?.type !== "text" || field.default !== "" ||
      manifest.networkDomains !== undefined || manifest.oauth !== undefined ||
      !Array.isArray(manifest.permissions) || !manifest.permissions.includes("network")) {
    throw new Error("Invalid user-configured endpoint in " + folder);
  }
  const permissions = manifest.permissions.filter(permission => permission !== "network");
  sdkValidateManifest({ ...manifest, permissions }, folder);
  return manifest;
}
