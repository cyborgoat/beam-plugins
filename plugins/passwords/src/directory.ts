import type { StorageApi } from "@x21labs/beam-plugin-sdk";

export type VaultRef = { id: string; name: string; key: string };

// One storage record per vault. Listing the keys works while locked and avoids
// a second index that could get out of sync with a save or deletion.
export const personal: VaultRef = { id: "v1", name: "Personal", key: "vault.v1" };

export function nameError(name: string, vaults: VaultRef[]) {
  if (!name || /[\p{Cc}\p{Cf}]/u.test(name)) return "Enter a vault name without control characters.";
  if ([...name].length > 40 || new TextEncoder().encode(name).length > 84) return "Use a shorter vault name.";
  if (vaults.some(v => v.name.toLowerCase() === name.toLowerCase())) return "That vault name is already in use.";
}

export function newVault(name: string): VaultRef {
  const id = crypto.randomUUID();
  return { id, name, key: "vault." + id + "." + name };
}

export async function directory(storage: StorageApi): Promise<VaultRef[]> {
  const vaults: VaultRef[] = [];
  for (const key of await storage.list()) {
    if (key === personal.key) {
      // Keep the old encrypted record exactly where it is. No re-encryption or token rotation.
      vaults.push(personal);
    } else if (key.startsWith("vault.")) {
      const match = /^vault\.([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\.(.+)$/.exec(key);
      if (!match || nameError(match[2], []) || vaults.some(v => v.id === match[1])) throw Error("Invalid vault reference");
      vaults.push({ id: match[1], name: match[2], key });
    }
  }
  return vaults.sort((a, b) => Number(b.name === "Personal") - Number(a.name === "Personal") ||
    a.name.localeCompare(b.name));
}

export function slot(storage: StorageApi, ref: VaultRef) {
  return {
    get: () => storage.get(ref.key),
    set: (value: string) => storage.set(ref.key, value),
    remove: () => storage.remove(ref.key),
  };
}
export type VaultSlot = ReturnType<typeof slot>;
