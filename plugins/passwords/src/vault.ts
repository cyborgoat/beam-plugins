import type { VaultSlot } from "./directory.ts";
import { validateItems, type Item } from "./items.ts";

const limit = 2 * 1024 * 1024;
const encoder = new TextEncoder();
const iterations = 600_000;
const legacyContext = "passwords/v1/PBKDF2-SHA256/600000/AES-256-GCM";
const masterContext = "passwords/v2/master";
const recoveryContext = "passwords/v2/recovery";
type Sealed = { iv: string; ciphertext: string };
type Legacy = Sealed & { version: 1; salt: string };
type Header = { version: 2; salt: string; master: Sealed; recovery: Sealed };
type Envelope = Header & Sealed;
export type Vault = { key: CryptoKey; items: Item[]; stored: string };
export type Pending = { vault: Vault; token: Uint8Array; previous: string | null; copied: boolean };

export class VaultFull extends Error {}
export class VaultChanged extends Error {}
export class InvalidMaster extends Error {}

function encode(bytes: Uint8Array) {
  let result = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    result += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(result);
}

function decode(value: string) {
  const bytes = Uint8Array.from(atob(value), c => c.charCodeAt(0));
  if (encode(bytes) !== value) throw Error("Invalid encoding");
  return bytes;
}

export function tokenText(bytes: Uint8Array) {
  return encode(bytes).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function validSealed(value: Sealed, wrapped = false) {
  return typeof value?.iv === "string" && decode(value.iv).length === 12 &&
    typeof value.ciphertext === "string" &&
    (wrapped ? decode(value.ciphertext).length === 48 : decode(value.ciphertext).length >= 16);
}

function parse(raw: string): Legacy | Envelope {
  const data = JSON.parse(raw);
  if (!validSealed(data) || typeof data.salt !== "string" || decode(data.salt).length !== 16 ||
      !(data.version === 1 || (data.version === 2 && validSealed(data.master, true) && validSealed(data.recovery, true)))) {
    throw Error("Invalid vault");
  }
  return data;
}

export async function load(storage: VaultSlot) {
  const stored = await storage.get();
  return { stored, recoverable: stored !== null && parse(stored).version === 2 };
}

async function derive(master: string, salt: string) {
  const bytes = encoder.encode(master);
  try {
    const material = await crypto.subtle.importKey("raw", bytes, "PBKDF2", false, ["deriveKey"]);
    return await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: decode(salt), iterations, hash: "SHA-256" },
      material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
    );
  } finally {
    bytes.fill(0);
  }
}

async function recoveryKey(token: Uint8Array<ArrayBuffer>) {
  const material = await crypto.subtle.importKey("raw", token, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(32), info: encoder.encode(recoveryContext) },
    material, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
}

function dataKey(bytes: Uint8Array<ArrayBuffer>) {
  if (bytes.length !== 32) throw Error("Invalid data key");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}

async function seal(key: CryptoKey, bytes: Uint8Array<ArrayBuffer>, context: string): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: encoder.encode(context) }, key, bytes);
  return { iv: encode(iv), ciphertext: encode(new Uint8Array(encrypted)) };
}

async function decrypt(key: CryptoKey, value: Sealed, context: string) {
  return new Uint8Array(await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(value.iv), additionalData: encoder.encode(context) }, key, decode(value.ciphertext),
  ));
}

// Bind both wrapped keys to the contents so damage to either is detected on unlock.
function context(header: Header) {
  const { salt, master, recovery } = header;
  return JSON.stringify(["passwords/v2/items", salt, master.iv, master.ciphertext, recovery.iv, recovery.ciphertext]);
}

async function readItems(key: CryptoKey, data: Legacy | Envelope) {
  const bytes = await decrypt(key, data, data.version === 1 ? legacyContext : context(data));
  try {
    const items: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    validateItems(items);
    return items;
  } finally {
    bytes.fill(0);
  }
}

async function build(key: CryptoKey, header: Header, items: Item[]): Promise<Vault> {
  validateItems(items);
  const bytes = encoder.encode(JSON.stringify(items));
  try {
    if (bytes.length > limit) throw new VaultFull();
    const stored = JSON.stringify({ ...header, ...await seal(key, bytes, context(header)) });
    if (stored.length > limit) throw new VaultFull();
    return { key, items, stored };
  } finally {
    bytes.fill(0);
  }
}

async function wrapMaster(master: string, raw: Uint8Array<ArrayBuffer>) {
  const salt = encode(crypto.getRandomValues(new Uint8Array(16)));
  return { salt, master: await seal(await derive(master, salt), raw, masterContext) };
}

// Every replacement vault gets an independent data key and recovery token.
export async function prepare(master: string, previous: string | null = null, items: Item[] = []): Promise<Pending> {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const token = crypto.getRandomValues(new Uint8Array(32));
  try {
    const header: Header = {
      version: 2, ...await wrapMaster(master, raw),
      recovery: await seal(await recoveryKey(token), raw, recoveryContext),
    };
    const vault = await build(await dataKey(raw), header, items);
    return { vault, token, previous, copied: false };
  } catch (error) {
    token.fill(0);
    throw error;
  } finally {
    raw.fill(0);
  }
}

async function unwrap(key: CryptoKey, data: Envelope, method: "master" | "recovery") {
  const bytes = await decrypt(key, data[method], method === "master" ? masterContext : recoveryContext);
  try {
    return await dataKey(bytes);
  } finally {
    bytes.fill(0);
  }
}

export async function unlock(stored: string, master: string): Promise<Vault | Pending> {
  const data = parse(stored);
  const credential = await derive(master, data.salt);
  if (data.version === 1) return prepare(master, stored, await readItems(credential, data));
  const key = await unwrap(credential, data, "master");
  return { key, items: await readItems(key, data), stored };
}

async function unwrapRecovery(data: Legacy | Envelope, input: string) {
  const text = input.trim();
  if (data.version !== 2 || !/^[A-Za-z0-9_-]{43}$/.test(text)) throw Error("Invalid token");
  const token = decode(text.replaceAll("-", "+").replaceAll("_", "/") + "=");
  try {
    return await unwrap(await recoveryKey(token), data, "recovery");
  } finally {
    token.fill(0);
  }
}

export async function recover(stored: string, input: string, master: string) {
  const data = parse(stored);
  const key = await unwrapRecovery(data, input);
  return prepare(master, stored, await readItems(key, data));
}

// Verify against this exact vault. Deleting with a token must never perform
// a recovery, generate a replacement credential or write an intermediate vault.
export async function deleteVault(storage: VaultSlot, stored: string, credential: string) {
  if (!credential) throw new InvalidMaster();
  const data = parse(stored);
  try {
    const derived = await derive(credential, data.salt);
    const key = data.version === 1 ? derived :
      await unwrap(derived, data, "master").catch(() => unwrapRecovery(data, credential));
    const bytes = await decrypt(key, data, data.version === 1 ? legacyContext : context(data));
    bytes.fill(0);
  } catch {
    throw new InvalidMaster();
  }
  await checkStored(storage, stored);
  await storage.remove();
}

async function checkStored(storage: VaultSlot, previous: string | null) {
  if (await storage.get() !== previous) throw new VaultChanged();
}

async function commit(storage: VaultSlot, previous: string | null, next: Vault) {
  await checkStored(storage, previous);
  await storage.set(next.stored);
  return next;
}

export async function copyToken(pending: Pending, copy: (text: string) => Promise<void>) {
  if (!pending.token.length) throw Error("Recovery setup has ended");
  await copy(tokenText(pending.token));
  pending.copied = true;
}

export function discardToken(pending: Pending) {
  pending.token.fill(0);
  pending.token = new Uint8Array();
}

export async function finish(storage: VaultSlot, pending: Pending) {
  if (!pending.copied || !pending.token.length) throw Error("Recovery setup is not ready");
  // Consume the pending setup before yielding so it cannot be committed twice.
  discardToken(pending);
  return commit(storage, pending.previous, pending.vault);
}

async function verifyMaster(vault: Vault, current: string) {
  const data = parse(vault.stored);
  if (data.version !== 2) throw Error("Invalid vault");
  const raw = await decrypt(await derive(current, data.salt), data.master, masterContext)
    .catch(() => { throw new InvalidMaster(); });
  return { raw, recovery: data.recovery };
}

export async function prepareWipe(vault: Vault, current: string, master: string) {
  const { raw } = await verifyMaster(vault, current);
  raw.fill(0);
  return prepare(master, vault.stored, []);
}

export async function changeMaster(storage: VaultSlot, vault: Vault, current: string, master: string) {
  const { raw, recovery } = await verifyMaster(vault, current);
  try {
    const header: Header = { version: 2, ...await wrapMaster(master, raw), recovery };
    return await commit(storage, vault.stored, await build(vault.key, header, vault.items));
  } finally {
    raw.fill(0);
  }
}

export async function save(storage: VaultSlot, vault: Vault, items: Item[]) {
  const data = parse(vault.stored);
  if (data.version !== 2) throw Error("Invalid vault");
  const { version, salt, master, recovery } = data;
  return commit(storage, vault.stored, await build(vault.key, { version, salt, master, recovery }, items));
}
