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

// The pinned SDK only understands static network domains. Validate the
// user-supplied endpoint mode separately, leaving all other SDK checks intact.
export function validateManifest(manifest, folder) {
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
