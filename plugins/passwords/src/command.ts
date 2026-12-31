import { defineCommand, type CommandContext, type PluginEvent, type PluginView } from "@x21labs/beam-plugin-sdk";
import { fields, isKind, kinds, valueOf, type Item } from "./items.ts";
import { directory, nameError, newVault, slot, type VaultRef } from "./directory.ts";
import { changeMaster, copyToken, deleteVault, discardToken, finish, InvalidMaster, load, prepare, prepareWipe, recover, save, tokenText, unlock,
  VaultChanged, VaultFull, type Pending, type Vault } from "./vault.ts";
import { chooser, detail, editor, deletionForm, gate, list, minimumLength, tokenPrompt, vaultSettings, wipeForm,
  type Feedback, type FormError, type TokenMode } from "./views.ts";

type Screen = { kind: "list" } | { kind: "choose"; query: string } | { kind: "change" } |
  { kind: "settings" } | { kind: "wipe" } |
  { kind: "detail"; itemId: string } |
  { kind: "edit"; draft: Item; concealed?: string[]; dirty?: boolean; from: "choose" | "detail" | "list" };
type Open = Feedback & {
  revealTimer?: ReturnType<typeof setTimeout>;
  copyTimer?: ReturnType<typeof setTimeout>;
  ref: VaultRef;
  vault: Vault;
  screen: Screen;
  query: string;
  filter: string;
  selected?: string;
  error?: FormError;
};
type Locked = {
  vaults: VaultRef[];
  ref?: VaultRef;
  stored: string | null;
  recoverable: boolean;
  manage: boolean;
  route?: "reset" | "create" | "delete";
  draftName: string;
  attempt: number;
  error?: FormError;
};
type Issuing = { pending: Pending; ref: VaultRef; mode: TokenMode; backId?: string; manage?: boolean; error?: string };
type State = { blocked: string } | Locked | Issuing | Open;
type Submit = Extract<PluginEvent, { type: "form_submit" }> & { maskedValues?: Record<string, string> };

async function locked(ctx: CommandContext, id?: string, manage = false): Promise<Locked | { blocked: string }> {
  let vaults: VaultRef[] = [];
  let ref: VaultRef | undefined;
  try {
    vaults = await directory(ctx.storage);
    ref = id ? vaults.find(v => v.id === id) : vaults[0];
    if (id && !ref) throw new VaultChanged();
    const data = ref ? await load(slot(ctx.storage, ref)) : { stored: null, recoverable: false };
    if (ref && !data.stored) throw new VaultChanged();
    return { ...data, vaults, ref, manage, attempt: 0, draftName: ref ? "" : "Personal" };
  } catch {
    // Keep other vaults accessible without treating an unreadable record as empty.
    if (ref && vaults.length > 1) {
      return { vaults, ref, stored: null, recoverable: false, manage, attempt: 0, draftName: "",
        error: { field: "master", message: "Cannot read this vault. Select another vault." } };
    }
    return { blocked: "Cannot read this vault. Its data may be damaged or from a newer version. Nothing was changed." };
  }
}

function gateMode(state: Locked) {
  return state.route ?? (state.ref ? "unlock" : "create");
}

function opened(vault: Vault, ref: VaultRef, manage = false): Open {
  return { vault, ref, screen: { kind: manage ? "settings" : "list" }, query: "", filter: "all" };
}

function conceal(state: Open) {
  clearTimeout(state.revealTimer);
  clearTimeout(state.copyTimer);
  state.reveal = state.copied = undefined;
}

function navigate(state: Open, screen: Screen) {
  conceal(state);
  state.screen = screen;
  state.error = undefined;
}

function view(state: State): PluginView {
  if ("blocked" in state) return { kind: "detail", title: "Passwords", metadata: [], body: state.blocked };
  if ("pending" in state) return tokenPrompt(state.mode, state.ref.name, tokenText(state.pending.token), state.pending.copied, state.error);
  if ("stored" in state) {
    const mode = gateMode(state);
    const form = mode === "delete" ? deletionForm(state.ref!, state.recoverable, state.error)
      : gate(mode, state.error, state);
    // Remount masked inputs on every vault switch so another vault never inherits a credential.
    return { ...form, navigationKey: [mode, state.ref?.id, state.manage, state.attempt].join("-") };
  }
  const { screen, vault, ref, error } = state;
  switch (screen.kind) {
    case "list": return list(ref.name, vault.items, state.query, state.filter, state.selected, state);
    case "settings": return vaultSettings(ref.name, vault.items.length);
    case "wipe": return wipeForm(ref.name, vault.items.length, error);
    case "change": return gate("change", error, { ref });
    case "choose": return chooser(screen.query);
    case "edit": return { ...editor(screen.draft, screen.from !== "choose", error, screen.concealed), dirty: screen.dirty };
    case "detail": return detail(vault.items.find(i => i.id === screen.itemId)!, false, state);
  }
}

function masterError(values: Record<string, string>) {
  if (!values.master?.trim() || [...values.master].length < minimumLength) return { field: "master", message: `Use at least ${minimumLength} characters.` };
  if (values.master !== values.confirm) return { field: "confirm", message: "The Mastercodes don’t match." };
}

function writeError(reason: unknown) {
  if (reason instanceof InvalidMaster) return "Unable to verify your current Mastercode.";
  if (reason instanceof VaultFull) return "Vault exceeds Beam’s 2 MiB storage limit. Shorten the entry and retry.";
  if (reason instanceof VaultChanged) return "Vault changed elsewhere. Reopen Passwords before editing.";
  return "Could not save your vault. Check local storage and retry.";
}

async function enter(state: Locked, event: Submit, ctx: CommandContext): Promise<State | void> {
  const values = event.maskedValues ?? {};
  const mode = gateMode(state);
  if (event.actionId !== (mode === "delete" ? "confirm-delete-vault" : mode)) return;
  const { ref, stored, manage } = state;
  if (mode === "create") {
    const name = state.draftName.trim().normalize("NFC");
    const message = nameError(name, await directory(ctx.storage));
    state.error = message ? { field: "name", message } : masterError(values);
    if (state.error) return;
    return { mode, ref: newVault(name), backId: ref?.id, manage, pending: await prepare(values.master) };
  }
  if (!stored || !ref) return;
  if (mode === "delete") {
    if (event.confirmed !== true) return;
    try {
      await deleteVault(slot(ctx.storage, ref), stored, values.credential ?? "");
    } catch (reason) {
      state.attempt++;
      state.error = { field: "credential", message: reason instanceof InvalidMaster
        ? "Could not verify this vault’s credentials." : writeError(reason) };
      return;
    }
    void ctx.showToast("Vault deleted").catch(() => {});
    return locked(ctx, undefined, manage);
  }
  if (mode === "unlock") state.attempt++;
  else {
    state.error = masterError(values);
    if (state.error) return;
  }
  try {
    if (mode === "reset") {
      return { mode, ref, manage, pending: await recover(stored, values.token ?? "", values.master) };
    }
    const result = await unlock(stored, values.master ?? "");
    return "token" in result ? { mode: "migrate", ref, manage, pending: result } : opened(result, ref, manage);
  } catch (reason) {
    if (reason instanceof VaultFull) {
      state.error = { field: "master", message: "Recovery setup exceeds the vault storage limit. Your original vault is unchanged." };
      return;
    }
    state.error = mode === "reset"
      ? { field: "token", message: "Could not verify the recovery token or vault data." }
      : { field: "master", message: "Could not unlock. Check your Mastercode or vault data." };
  }
}

async function issue(state: Issuing, event: PluginEvent, ctx: CommandContext): Promise<State | void> {
  const { pending, mode } = state;
  if (event.type === "pop" || (event.type === "action" && ["cancel", "lock"].includes(event.actionId))) {
    discardToken(pending);
    return locked(ctx, mode === "create" ? state.backId : state.ref.id, state.manage);
  }
  if (event.type !== "action") return;
  if (event.actionId === "copy-token") {
    try {
      await copyToken(pending, text => ctx.copyText(text));
      state.error = undefined;
      void ctx.showToast("Token copied · Paste within 30s").catch(() => {});
    } catch {
      state.error = "Could not copy the token. Try again or cancel.";
    }
    return;
  }
  if (event.actionId !== "finish-token") return;
  if (!pending.copied) {
    state.error = "Copy the recovery token before continuing.";
    return;
  }
  if (mode === "wipe" && event.confirmed !== true) return;
  let vault: Vault;
  try {
    if (mode === "create" && nameError(state.ref.name, await directory(ctx.storage))) {
      discardToken(pending);
      return { blocked: "This name is already in use. Reopen Passwords and choose another name." };
    }
    vault = await finish(slot(ctx.storage, state.ref), pending);
  } catch {
    discardToken(pending);
    return { blocked: "Could not finish saving. Discard any newly copied token and reopen Passwords to try again." };
  }
  if (mode === "wipe") void ctx.showToast("Vault reset").catch(() => {});
  return opened(vault, state.ref, state.manage && mode !== "create");
}

async function submit(state: Open, event: Submit, ctx: CommandContext): Promise<State | void> {
  const values = event.maskedValues ?? {};
  const { screen, vault } = state;
  if ((screen.kind === "change" || screen.kind === "wipe") && event.actionId === screen.kind) {
    state.error = masterError(values);
    if (state.error) return;
    if (screen.kind === "wipe") {
      return { mode: "wipe", ref: state.ref, pending: await prepareWipe(vault, values.current ?? "", values.master) };
    }
    state.vault = await changeMaster(slot(ctx.storage, state.ref), vault, values.current ?? "", values.master);
    navigate(state, { kind: "settings" });
    return;
  }
  if (screen.kind !== "edit" || event.actionId !== "save") return;
  const item = screen.draft;
  if (!item.title.trim()) {
    state.error = { field: "title", message: "Enter a title." };
    return;
  }
  const data = { ...item.values };
  for (const field of fields(item.kind)) {
    if (field.secret && !field.multiline) {
      if (typeof values[field.id] !== "string") {
        state.error = { field: field.id, message: "Reopen the editor to update this field." };
        return;
      }
      Object.assign(data, { [field.id]: values[field.id] });
    }
  }
  const next = { ...item, title: item.title.trim(), values: data, updatedAt: Date.now() };
  state.vault = await save(slot(ctx.storage, state.ref), vault, [...vault.items.filter(i => i.id !== item.id), next]);
  if (screen.from === "choose") {
    state.filter = "all";
    state.query = "";
  }
  state.selected = item.id;
  navigate(state, { kind: "detail", itemId: item.id });
}

async function handle(state: Open, event: PluginEvent, ctx: CommandContext) {
  const { screen, vault } = state;
  if (event.type === "pop") {
    if (screen.kind === "list") return ctx.popToRoot();
    if (screen.kind === "wipe" || screen.kind === "change") return navigate(state, { kind: "settings" });
    if (screen.kind === "edit" && screen.from === "choose") navigate(state, { kind: "choose", query: "" });
    else if (screen.kind === "edit" && screen.from === "detail") navigate(state, { kind: "detail", itemId: screen.draft.id });
    else navigate(state, { kind: "list" });
  }
  if (event.type === "search_change") {
    if (screen.kind === "list") {
      conceal(state);
      state.query = event.value;
    }
    if (screen.kind === "choose") screen.query = event.value;
  }
  if (screen.kind === "list" && event.type === "filter_change" && ["all", "favorites", ...kinds].includes(event.value)) {
    conceal(state);
    state.filter = event.value;
  }
  if (screen.kind === "list" && event.type === "selection_change" && state.selected !== event.itemId) {
    conceal(state);
    state.selected = event.itemId;
  }
  if (screen.kind === "edit" && event.type === "form_change") {
    const { draft } = screen;
    if (event.fieldId === "title") draft.title = event.value;
    else if (event.fieldId === "favorite") draft.favorite = event.value === "true";
    else if (fields(draft.kind).some(f => f.id === event.fieldId && (!f.secret || f.multiline))) {
      Object.assign(draft.values, { [event.fieldId]: event.value });
    }
    state.error = undefined;
  }
  if (event.type !== "action") return;
  const { actionId, itemId } = event;
  if (actionId === "lock" || (screen.kind === "settings" && ["switch", "create-vault", "delete-vault"].includes(actionId))) {
    conceal(state);
    const next = await locked(ctx, state.ref.id);
    if ("blocked" in next) return next;
    if (actionId === "create-vault") next.route = "create";
    if (actionId === "delete-vault") next.route = "delete";
    return next;
  }
  if (screen.kind === "list" && actionId === "settings") return navigate(state, { kind: "settings" });
  if (screen.kind === "settings" && actionId === "wipe") return navigate(state, { kind: "wipe" });
  if (screen.kind === "settings" && actionId === "change") return navigate(state, { kind: "change" });
  if (screen.kind === "choose" && actionId === "choose" && isKind(itemId)) {
    const now = Date.now();
    navigate(state, { kind: "edit", from: "choose", draft: {
      kind: itemId, id: crypto.randomUUID(), title: "", values: {}, favorite: false, createdAt: now, updatedAt: now,
    } });
    return;
  }
  if (screen.kind !== "list" && screen.kind !== "detail") return;
  if (actionId === "clear" && screen.kind === "list") {
    conceal(state);
    state.query = "";
    state.filter = "all";
    return;
  }
  if (actionId === "new") return navigate(state, { kind: "choose", query: "" });
  const item = vault.items.find(i => i.id === (screen.kind === "detail" ? screen.itemId : itemId));
  if (!item) return;
  if (state.selected !== item.id) conceal(state);
  state.selected = item.id;
  if (actionId === "open") return navigate(state, { kind: "detail", itemId: item.id });
  if (actionId === "edit") return navigate(state, { kind: "edit", draft: structuredClone(item), from: screen.kind });
  if (actionId === "favorite") {
    conceal(state);
    state.vault = await save(slot(ctx.storage, state.ref), vault, vault.items.map(i => i === item ?
      { ...item, favorite: !item.favorite, updatedAt: Date.now() } : i));
  }
  if (actionId === "delete" && event.confirmed) {
    state.vault = await save(slot(ctx.storage, state.ref), vault, vault.items.filter(i => i !== item));
    navigate(state, { kind: "list" });
  }
  const [action, id] = actionId.split(".");
  const field = fields(item.kind).find(f => f.id === id);
  if (!field || !valueOf(item, id)) return;
  if (action === "copy") {
    try {
      await ctx.copyText(valueOf(item, id));
      clearTimeout(state.copyTimer);
      state.copied = id;
      state.copyTimer = setTimeout(() => {
        state.copied = undefined;
        ctx.rerender();
      }, 1600);
      await ctx.showToast("Copied · Clears in 30s");
    } catch {
      await ctx.showToast("Could not copy this field.");
    }
  }
  if (action === "reveal" && field.secret) {
    clearTimeout(state.revealTimer);
    state.reveal = state.reveal === id ? undefined : id;
    if (state.reveal) state.revealTimer = setTimeout(() => {
      state.reveal = undefined;
      ctx.rerender();
    }, 15_000);
  }
}

// Only the item editor may retain unsubmitted masked input. Authentication,
// token issuance and destructive prompts never qualify for a warm return.
function privateMode(state: State): "locked" | "open" | "draft" | undefined {
  if ("stored" in state && !state.route) return "locked";
  if (!("vault" in state)) return;
  if (state.screen.kind === "edit") return "draft";
  if (state.screen.kind !== "wipe" && state.screen.kind !== "change") return "open";
}

function suspend(state: Open, payload: unknown) {
  conceal(state);
  const { screen } = state;
  if (screen.kind !== "edit") return;
  screen.concealed = fields(screen.draft.kind)
    .filter(field => field.secret && field.multiline && valueOf(screen.draft, field.id))
    .map(field => field.id);
  const input = payload as { dirty?: boolean; maskedValues?: Record<string, string> } | undefined;
  if (input?.dirty) screen.dirty = true;
  for (const field of fields(screen.draft.kind)) {
    const value = input?.maskedValues?.[field.id];
    if (field.secret && !field.multiline && typeof value === "string") {
      Object.assign(screen.draft.values, { [field.id]: value });
    }
  }
}

export const command = defineCommand<State>({
  async init(ctx) {
    if (!["maskedFields", "sensitiveSession", "temporaryClipboard", "passwordGenerator"].every(c => ctx.capabilities.includes(c))) {
      return { blocked: "Update Beam to use Passwords." };
    }
    if (!globalThis.crypto?.subtle || !globalThis.crypto.randomUUID) {
      return { blocked: "Web Crypto is unavailable. Passwords cannot open on this device." };
    }
    return locked(ctx, undefined, ctx.commandId === "manage-vaults");
  },
  render(state, ctx) {
    const content = view(state);
    const canGoBack = "pending" in state || ("vault" in state
      ? state.screen.kind !== "list" : "stored" in state && !!(state.route || state.manage));
    return { ...content, canGoBack,
      privateSession: ctx.capabilities.includes("privateSession") ? privateMode(state) : undefined,
      sensitiveSession: !("blocked" in state),
      navigationKey: "vault" in state ? state.screen.kind : content.navigationKey };
  },
  async onEvent(event, state, ctx) {
    if (event.type === "action" && "vault" in state) {
      if (event.actionId === "session.suspend") return suspend(state, event.payload);
      if (event.actionId === "session.resume") {
        conceal(state);
        const stored = await slot(ctx.storage, state.ref).get().catch(() => null);
        if (stored !== state.vault.stored) return locked(ctx, state.ref.id);
        return;
      }
    }
    if ("pending" in state) return issue(state, event, ctx);
    if (event.type === "pop" && !("vault" in state)) {
      if ("stored" in state) {
        if (state.route) return locked(ctx, state.ref?.id, state.manage);
        if (state.manage) return locked(ctx, state.ref?.id);
      }
      return ctx.popToRoot();
    }
    if ("blocked" in state) return;
    try {
      if ("stored" in state) {
        const mode = gateMode(state);
        if (event.type === "action" && state.ref && (mode === "unlock" || mode === "reset")) {
          if (event.actionId === "forgot" && state.recoverable) return { ...state, route: "reset", error: undefined };
          if (event.actionId === "create-vault") return { ...state, route: "create", error: undefined };
          if (event.actionId === "delete-vault" && mode === "unlock" && state.manage && state.stored) return { ...state, route: "delete", error: undefined };
          if (event.actionId === "manage") return { ...state, manage: true, error: undefined };
        }
        if (event.type === "form_change") {
          if (mode === "unlock" && event.fieldId === "vault" && state.vaults.some(v => v.id === event.value)) {
            return locked(ctx, event.value, state.manage);
          }
          if (mode === "create" && event.fieldId === "name") {
            state.draftName = event.value;
            state.error = undefined;
          }
        }
        if (event.type === "form_submit") return await enter(state, event, ctx);
        return;
      }
      if (event.type === "form_submit") return await submit(state, event, ctx);
      return await handle(state, event, ctx);
    } catch (reason) {
      const error = writeError(reason);
      if (event.type === "form_submit") {
        const field = reason instanceof InvalidMaster ? "current" : "screen" in state && state.screen.kind === "edit" ? "form" : "master";
        state.error = { field, message: error };
      }
      else await ctx.showToast(error);
    }
  },
});
