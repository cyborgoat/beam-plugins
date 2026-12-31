import {
  shortcuts, type GeneratorOptions, type ActionItem, type DetailView, type FormField, type FormView, type GridView, type ListView,
} from "@x21labs/beam-plugin-sdk";
import type { VaultRef } from "./directory.ts";
import { categories, fields, kinds, primaryField, valueOf, type Item, type Kind } from "./items.ts";

const generator: GeneratorOptions = {
  length: 20,
  groups: ["Uppercase", "Lowercase", "Numbers", "Symbols"],
  excludeSimilar: false,
};
const lock = { id: "lock", label: "Lock Vault", icon: "lock", keybinding: "mod+KeyL", group: 4 };
const create = { id: "new", label: "New Item", icon: "plus-circle", keybinding: shortcuts.new };
const edit = { id: "edit", label: "Edit Item", icon: "pencil", keybinding: shortcuts.edit };
const change = { id: "change", label: "Change Mastercode", group: 4 };
const settings = { id: "settings", label: "Vault Settings", group: 4 };
const switchVault = { id: "switch", label: "Switch Vault", group: 4 };
const addVault = { id: "create-vault", label: "Create New Vault", group: 4 };
const removeVault: ActionItem = { id: "delete-vault", label: "Delete Vault", style: "destructive", group: 5 };
const wipe: ActionItem = { id: "wipe", label: "Reset Vault", style: "destructive", group: 5 };
const open = { id: "open", label: "View Item" };
const clear = { id: "clear", label: "Clear Search and Filters", icon: "arrow-left-right" };

export type Feedback = { reveal?: string; copied?: string };
export type FormError = { field: string; message: string };
const groups: Record<Kind, string[][][]> = {
  login: [[["username"], ["password"]], [["website"]]],
  api: [[["provider"], ["endpoint"]], [["key"], ["expiration"]]],
  note: [[["body"]]],
  card: [[["holder"], ["number"]], [["expiration", "cvv"], ["pin"]]],
  account: [[["bank"], ["holder"]], [["account"], ["routing"], ["iban", "swift"]]],
  server: [[["host", "port"]], [["username"], ["password"]], [["privateKey"]]],
  wifi: [[["ssid"], ["security"], ["password"]]],
  database: [[["engine", "database"], ["host", "port"]], [["username"], ["password"], ["connection"]]],
};

function masked(id: string, label: string, value = ""): FormField & { masked: true } {
  return { kind: "text", id, label, value, masked: true };
}

export const minimumLength = 8;
function itemCount(count: number) {
  return count === 1 ? "1 item" : count + " items";
}

export function vaultSettings(name: string, count: number): DetailView {
  const metadata = [
    { label: "Mastercode", value: "Keep your items and recovery token.",
      actions: [{ ...change, label: "Change…" }] },
    { label: "Reset Vault", value: "Delete all items and replace your recovery token.",
      actions: [{ ...wipe, label: "Reset…" }] },
    { label: "Other vaults", value: "Lock this vault to switch or create another.",
      actions: [{ ...switchVault, label: "Switch…" }, { ...addVault, label: "Create…" }] },
    { label: "Delete Vault", value: "Remove this vault and all its items.",
      actions: [{ ...removeVault, label: "Delete…" }] },
  ];
  return {
    kind: "detail", title: settings.label, subtitle: name + " · " + itemCount(count),
    composition: { kind: "inspector", icon: "settings" },
    metadata, primaryAction: change, actions: [change, switchVault, addVault, lock, wipe, removeVault],
  };
}

export function wipeForm(name: string, count: number, error?: FormError): FormView {
  return {
    kind: "form", title: "Reset Vault", submitActionId: "wipe", submitLabel: "Continue",
    composition: { kind: "centered", icon: "trash" },
    notice: `This will permanently delete ${itemCount(count)} in “${name}” and invalidate your recovery token. Choose a new Mastercode of at least ${minimumLength} characters.`,
    fields: [masked("current", "Current Mastercode"), masked("master", "New Mastercode"), masked("confirm", "Confirm Mastercode")],
    errors: error ? { [error.field]: error.message } : undefined,
    actions: [lock],
  };
}

const forgot = { id: "forgot", label: "Forgot Mastercode?" };
export function deletionForm(ref: VaultRef, recoverable: boolean, error?: FormError): FormView {
  const label = recoverable ? "Mastercode or recovery token" : "Mastercode";
  const submit: ActionItem = {
    ...removeVault, id: "confirm-delete-vault",
    confirmation: {
      title: `Delete “${ref.name}” permanently?`,
      description: "This removes the vault and every item in it. Other vaults are unaffected. You can’t undo this.",
      confirmLabel: "Delete Vault",
    },
  };
  return {
    kind: "form", title: "Delete Vault", submitActionId: submit.id, submitLabel: submit.label,
    composition: { kind: "centered", icon: "trash" },
    notice: `Enter the ${label} for “${ref.name}”. Deleting this vault permanently removes all its items.`,
    fields: [masked("credential", label)], actions: [submit],
    errors: error ? { credential: error.message } : undefined,
  };
}

export type Gate = "create" | "unlock" | "change" | "reset";
export function gate(mode: Gate, error?: FormError, options: {
  ref?: VaultRef; vaults?: VaultRef[]; recoverable?: boolean; manage?: boolean; draftName?: string;
} = {}): FormView {
  const { ref, vaults, recoverable, manage, draftName } = options;
  const unlock = mode === "unlock";
  const change = mode === "change";
  const reset = mode === "reset";
  const title = { create: "Create New Vault", unlock: manage ? "Manage Vaults" : "Unlock Passwords",
    change: "Change Mastercode", reset: "Reset Mastercode" }[mode];
  const links = unlock ? [...(recoverable ? [forgot] : []), addVault, ...(manage ? [removeVault] : [])]
    : reset ? [addVault] : [];
  const selector: FormField[] = unlock && ref && vaults ? [{
    kind: "select", id: "vault", label: "Vault", style: "dropdown", value: ref.id,
    options: vaults.map(v => ({ value: v.id, label: v.name })),
  }] : [];
  return {
    kind: "form", title, submitLabel: unlock ? (manage ? "Unlock Settings" : "Unlock") : change ? title : "Continue", submitActionId: mode,
    composition: { kind: "centered", icon: reset ? "key" : "lock" },
    notice: unlock ? undefined : mode === "create"
      ? `Vault names are visible while locked. Use at least ${minimumLength} characters for your Mastercode.`
      : `“${ref?.name}” · Use at least ${minimumLength} characters for your Mastercode.`,
    toolbar: links.length ? links : undefined,
    fields: [
      ...selector,
      ...(mode === "create" ? [{ kind: "text" as const, id: "name", label: "Vault name", placeholder: "Vault name",
        value: draftName ?? "", maxLength: 40, autoFocus: !draftName }] : []),
      ...(change ? [masked("current", "Current Mastercode")] : []),
      ...(reset ? [masked("token", "Recovery token")] : []),
      masked("master", change || reset ? "New Mastercode" : "Mastercode"),
      ...(!unlock ? [masked("confirm", "Confirm Mastercode")] : []),
    ],
    errors: error ? { [error.field]: error.message } : undefined,
    actions: change ? [lock] : unlock && !manage ? [...links, { id: "manage", label: "Manage Vaults" }] : links,
  };
}

export type TokenMode = "create" | "migrate" | "reset" | "wipe";
export function tokenPrompt(mode: TokenMode, name: string, token: string, copied: boolean, error?: string): DetailView {
  const intro = {
    create: "Keep this token to reset a forgotten Mastercode.",
    migrate: "Set up recovery for your existing vault. Your items will stay intact.",
    reset: "Continuing replaces your old token and Mastercode.",
    wipe: "Confirming the reset deletes every item and replaces your old token.",
  }[mode];
  const copy: ActionItem = { id: "copy-token", label: "Copy Recovery Token", icon: "copy", keybinding: shortcuts.copy };
  const next: ActionItem = { id: "finish-token", label: "Next" };
  if (mode === "wipe" && copied) {
    next.label = "Reset Vault…";
    next.style = "destructive";
    next.confirmation = {
      title: `Permanently reset “${name}”?`,
      description: "This deletes every item and invalidates the old token. You can’t undo this.",
      confirmLabel: "Reset Vault",
    };
  }
  const instruction = copied
    ? "Token copied. Paste it somewhere safe within 30 seconds. You can copy it again until you leave this screen."
    : "Copy the token and save it outside Beam. You won’t see it again after this step.";
  const field = { label: "Recovery token", value: token, monospace: true, actions: [copy] };
  return {
    kind: "detail", subtitle: name, title: mode === "wipe" ? "Save Your New Recovery Token" : "Save Your Recovery Token", navigationKey: "token",
    composition: { kind: "centered", icon: "key" },
    metadata: [field], metadataStyle: "inline", bodyFormat: "text",
    body: (error ? error + "\n\n" : "") + intro + " " + instruction,
    primaryAction: next, actions: [copy, { id: "cancel", label: "Cancel" }, lock],
  };
}

export function editor(item: Item, existing: boolean, error?: FormError, concealed: string[] = []): FormView {
  return {
    kind: "form", preferredHeight: 820, title: (existing ? "Edit " : "New ") + categories[item.kind].label,
    composition: {
      kind: "grouped", icon: categories[item.kind].icon, titleField: "title", toggle: { field: "favorite", icon: "star" },
      groups: [...groups[item.kind], [["notes"]]],
    },
    submitActionId: "save", submitLabel: "Save Item",
    actions: [{ id: "save", label: "Save Item", keybinding: shortcuts.save }, lock],
    notice: error?.field === "form" ? error.message : undefined,
    errors: error && error.field !== "form" ? { [error.field]: error.message } : undefined,
    fields: [
      { kind: "text", id: "title", label: "Title", placeholder: "Item title", value: item.title, autoFocus: true, maxLength: 180, required: true },
      ...fields(item.kind).map(({ id, label, secret, multiline }) => {
        const value = valueOf(item, id);
        if (multiline) return { kind: "textarea" as const, id, label, value, rows: id === "body" ? 16 : 10,
          collapsed: !!secret && (existing || concealed.includes(id) || id === "privateKey") };
        return secret ? { ...masked(id, label, value), generator: id === "password" ? generator : undefined } : { kind: "text" as const, id, label, value };
      }),
      { kind: "checkbox", id: "favorite", label: "Favorite", value: item.favorite ? "true" : "false" },
    ],
  };
}

export function chooser(query: string): GridView {
  const items = kinds.filter(k => categories[k].label.toLowerCase().includes(query.trim().toLowerCase()))
    .map(id => ({
      id, title: categories[id].label, leading: { kind: "icon" as const, icon: categories[id].icon },
      primaryAction: { id: "choose", label: "Create " + categories[id].label },
    }));
  return {
    kind: "grid", compact: true, columns: 4,
    title: "New Item", searchPlaceholder: "Choose an item type…", searchValue: query,
    sections: [{ id: "types", title: "", items }], actions: [lock],
    status: items.length ? undefined : { kind: "empty", message: "No matching item types" },
  };
}

function fieldActions(id: string, label: string, secret: boolean, main: boolean, feedback: Feedback) {
  const shown = feedback.reveal === id;
  const copy = { id: "copy." + id, label: "Copy " + label, icon: feedback.copied === id ? "check" : "copy",
    keybinding: main ? shortcuts.copy : undefined, group: main ? 0 : 1 };
  return secret ? [{ id: "reveal." + id, label: (shown ? "Hide " : "Reveal ") + label,
    icon: shown ? "eye-off" : "eye", group: 1 }, copy] : [copy];
}

function favorite(item: Item) {
  return { id: "favorite", icon: item.favorite ? "star-filled" : "star",
    label: item.favorite ? "Remove from Favorites" : "Add to Favorites" };
}
const remove: ActionItem = { id: "delete", label: "Delete Item", style: "destructive",
  icon: "trash", keybinding: shortcuts.delete, group: 5,
  confirmation: { title: "Delete this item?", description: "This permanently removes it from your vault.", confirmLabel: "Delete" } };

function updated(time: number) {
  const date = new Date(time);
  return "Updated " + (date.toDateString() === new Date().toDateString() ? "today" :
    date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }));
}

export function detail(item: Item, preview: boolean, feedback: Feedback): DetailView {
  const primary = primaryField(item);
  const shown = fields(item.kind).filter(f => valueOf(item, f.id));
  const metadata = shown.map(f => ({
    label: f.label, monospace: f.secret,
    selectable: f.id === "notes" || (f.id === "body" && feedback.reveal === f.id),
    value: f.secret && feedback.reveal !== f.id ? "••••••••••" : valueOf(item, f.id),
    actions: fieldActions(f.id, f.label, !!f.secret, f.id === primary?.id, feedback),
  }));
  const actions = metadata.flatMap(field => field.actions);
  const main = actions.find(a => a.id === "copy." + primary?.id) ?? edit;
  return {
    kind: "detail", title: item.title, subtitle: categories[item.kind].label,
    composition: { kind: "inspector", icon: categories[item.kind].icon, footnote: updated(item.updatedAt),
      actions: [favorite(item), edit] },
    metadata,
    body: !shown.length ? "No fields saved yet." : undefined,
    bodyFormat: "text",
    primaryAction: preview ? undefined : main,
    actions: preview ? [] : [main, ...actions.filter(a => a !== main), ...(main === edit ? [] : [edit]),
      favorite(item), create, remove, lock],
  };
}

const identifiers: Record<Kind, string> = {
  login: "username", api: "provider", card: "holder", account: "bank", note: "", server: "host", wifi: "ssid", database: "host",
};

export function list(name: string, items: Item[], query: string, filter: string, selected: string | undefined,
  feedback: Feedback): ListView {
  const term = query.trim().toLowerCase();
  const matches = items.filter(item => {
    if (filter === "favorites" ? !item.favorite : filter !== "all" && filter !== item.kind) return false;
    return [item.title, categories[item.kind].label,
      ...fields(item.kind).filter(f => !f.secret && !f.multiline).map(f => valueOf(item, f.id))]
      .some(v => v.toLowerCase().includes(term));
  }).sort((a, b) => a.title.localeCompare(b.title));
  const current = matches.find(item => item.id === selected) ?? matches.find(item => item.favorite) ?? matches[0];
  const options = [
    { value: "all", label: "All Items", count: items.length },
    { value: "favorites", label: "Favorites", icon: "star", count: items.filter(i => i.favorite).length },
    ...kinds.map(value => ({ value, label: categories[value].label, icon: categories[value].icon,
      count: items.filter(i => i.kind === value).length })),
  ];
  const emptyState = items.length ? { icon: "search", title: "No matching items",
    description: "Try a different name or category.", action: clear } :
    { icon: "lock", title: "Your vault is empty", description: "Add your first login, key or private note.", action: create };
  return {
    kind: "list", title: "Passwords", split: !!current, searchValue: query, searchPlaceholder: `Search ${name}…`,
    headerActions: [{ ...create, icon: "plus" }, { ...settings, icon: "settings" }],
    filter: { id: "category", value: filter, label: options.find(o => o.value === filter)!.label, groups: [{ options }] },
    sections: [true, false].map(fav => ({
      id: fav ? "favorites" : "items", title: fav ? "Favorites" : "All Items",
      items: matches.filter(item => item.favorite === fav).map(item => {
        const primary = primaryField(item);
        const identifier = valueOf(item, identifiers[item.kind]);
        return {
          id: item.id, title: item.title, subtitle: identifier && identifier !== item.title ? identifier : categories[item.kind].label,
          leading: { kind: "icon" as const, icon: categories[item.kind].icon },
          accessories: item.favorite ? [{ icon: "star", tooltip: "Favorite" }] : undefined,
          primaryAction: open, actions: [
            ...(primary ? [{ id: "copy." + primary.id, label: "Copy " + primary.label, icon: "copy", keybinding: shortcuts.copy }] : []),
            edit, favorite(item), remove,
          ],
        };
      }),
    })).filter(section => section.items.length),
    preview: current ? { itemId: current.id, detail: detail(current, true, current.id === selected ? feedback : {}) } : undefined,
    emptyState, primaryAction: !current && items.length ? clear : create, actions: [create, settings, lock],
  };
}
