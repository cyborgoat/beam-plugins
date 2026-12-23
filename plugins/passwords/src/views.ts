import {
  shortcuts, type ActionItem, type DetailView, type FormField, type FormView, type GridView, type ListView,
} from "@x21labs/beam-plugin-sdk";
import type { VaultRef } from "./directory.ts";
import { categories, fields, kinds, primaryField, valueOf, type Item, type Kind } from "./items.ts";

const lock = { id: "lock", label: "Lock Vault", keybinding: "mod+KeyL", group: 4 };
const create = { id: "new", label: "New Item", icon: "plus-circle", keybinding: shortcuts.new };
const edit = { id: "edit", label: "Edit Item", keybinding: shortcuts.edit };
const change = { id: "change", label: "Change Mastercode", group: 4 };
const settings = { id: "settings", label: "Vault Settings", group: 4 };
const switchVault = { id: "switch", label: "Switch Vault", group: 4 };
const addVault = { id: "create-vault", label: "Create New Vault", group: 4 };
const removeVault: ActionItem = { id: "delete-vault", label: "Delete Vault", style: "destructive", group: 5 };
const wipe: ActionItem = { id: "wipe", label: "Reset Vault", style: "destructive", group: 5 };
const open = { id: "open", label: "View Item" };
const clear = { id: "clear", label: "Clear Search and Filters", icon: "arrow-left-right" };

// Protocol v1 additions supported by Beam 0.1.13 but absent from the catalog’s pinned SDK.
type Form = FormView & { composition?:
  { kind: "centered"; icon: string } |
  { kind: "grouped"; icon: string; titleField: string; toggle: { field: string; icon: string }; groups: string[][][] }
};
type Detail = DetailView & {
  composition?: { kind: "centered" | "inspector"; icon: string; actions?: ActionItem[]; footnote?: string };
};
type List = ListView & { headerActions?: ActionItem[] };
export type Feedback = { reveal?: string; copied?: string };
export type FormError = { field: string; message: string };
const icons: Record<Kind, string> = {
  login: "globe", api: "key", note: "notebook", card: "credit-card", account: "landmark",
  server: "server", wifi: "wifi", database: "database",
};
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

export function vaultSettings(name: string, count: number, compact: boolean): Detail {
  const metadata = [
    { label: "Mastercode", value: "Keep your items and recovery token.",
      actions: compact ? [{ ...change, label: "Change…" }] : undefined },
    { label: "Reset Vault", value: "Delete all items and replace your recovery token.",
      actions: compact ? [{ ...wipe, label: "Reset…" }] : undefined },
    { label: "Other vaults", value: "Lock this vault to switch or create another.",
      actions: compact ? [{ ...switchVault, label: "Switch…" }, { ...addVault, label: "Create…" }] : undefined },
    { label: "Delete Vault", value: "Remove this vault and all its items.",
      actions: compact ? [{ ...removeVault, label: "Delete…" }] : undefined },
  ];
  return {
    kind: "detail", title: settings.label, subtitle: name + " · " + itemCount(count),
    composition: compact ? { kind: "inspector", icon: "settings" } : undefined,
    metadata, primaryAction: change, actions: [change, switchVault, addVault, lock, wipe, removeVault],
  };
}

export function wipeForm(name: string, count: number, compact: boolean, error?: FormError): Form {
  return {
    kind: "form", title: "Reset Vault", submitActionId: "wipe", submitLabel: "Continue",
    composition: compact ? { kind: "centered", icon: "trash" } : undefined,
    notice: `This will permanently delete ${itemCount(count)} in “${name}” and invalidate your recovery token. Choose a new Mastercode of at least ${minimumLength} characters.`,
    fields: [masked("current", "Current Mastercode"), masked("master", "New Mastercode"), masked("confirm", "Confirm Mastercode")],
    errors: error ? { [error.field]: error.message } : undefined,
    actions: [lock],
  };
}

const forgot = { id: "forgot", label: "Forgot Mastercode?" };
export function deletionForm(ref: VaultRef, recoverable: boolean, compact: boolean, error?: FormError): Form {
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
    composition: compact ? { kind: "centered", icon: "trash" } : undefined,
    notice: `Enter the ${label} for “${ref.name}”. Deleting this vault permanently removes all its items.`,
    fields: [masked("credential", label)], actions: [submit],
    errors: error ? { credential: error.message } : undefined,
  };
}

export type Gate = "create" | "unlock" | "change" | "reset";
export function gate(mode: Gate, compact: boolean, error?: FormError, options: {
  ref?: VaultRef; vaults?: VaultRef[]; recoverable?: boolean; manage?: boolean; draftName?: string;
} = {}): Form {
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
    composition: compact ? { kind: "centered", icon: reset ? "key" : "lock" } : undefined,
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
    actions: change ? [lock] : unlock && !manage ? [...links, { id: "manage", label: "Manage Vaults" }, removeVault] : links,
  };
}

export type TokenMode = "create" | "migrate" | "reset" | "wipe";
export function tokenPrompt(mode: TokenMode, name: string, token: string, compact: boolean, copied: boolean, error?: string): Detail {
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
    : (compact ? "Copy the token" : "Choose Actions → Copy Recovery Token") +
      " and save it outside Beam. You won’t see it again after this step.";
  const field = { label: "Recovery token", value: token, monospace: true, actions: compact ? [copy] : undefined };
  return {
    kind: "detail", subtitle: name, title: mode === "wipe" ? "Save Your New Recovery Token" : "Save Your Recovery Token", navigationKey: "token",
    composition: compact ? { kind: "centered", icon: "key" } : undefined,
    metadata: [field], metadataStyle: "inline", bodyFormat: "text",
    body: (error ? error + "\n\n" : "") + intro + " " + instruction,
    primaryAction: next, actions: [copy, { id: "cancel", label: "Cancel" }, lock],
  };
}

export function editor(item: Item, existing: boolean, compact: boolean, error?: FormError): Form {
  return {
    kind: "form", title: (existing ? "Edit " : "New ") + categories[item.kind].label,
    composition: compact ? {
      kind: "grouped", icon: icons[item.kind], titleField: "title", toggle: { field: "favorite", icon: "star" },
      groups: [...groups[item.kind], [["notes"]]],
    } : undefined,
    submitActionId: "save", submitLabel: "Save Item",
    actions: [{ id: "save", label: "Save Item", keybinding: shortcuts.save }, lock],
    notice: error?.field === "form" ? error.message : undefined,
    errors: error && error.field !== "form" ? { [error.field]: error.message } : undefined,
    fields: [
      { kind: "text", id: "title", label: "Title", placeholder: "Item title", value: item.title, autoFocus: true, maxLength: 180, required: true },
      ...fields(item.kind).map(({ id, label, secret, multiline }) => {
        const value = valueOf(item, id);
        if (multiline) return { kind: "textarea" as const, id, label, value, rows: id === "notes" ? 3 : 5,
          collapsed: compact && (id !== "body" || existing) };
        return secret ? { ...masked(id, label, value), generator: id === "password" || undefined } : { kind: "text" as const, id, label, value };
      }),
      { kind: "checkbox", id: "favorite", label: "Favorite", value: item.favorite ? "true" : "false" },
    ],
  };
}

export function chooser(query: string, compact: boolean): ListView | (GridView & { compact: boolean }) {
  const items = kinds.filter(k => categories[k].label.toLowerCase().includes(query.trim().toLowerCase()))
    .map(id => ({
      id, title: categories[id].label, leading: { kind: "icon" as const, icon: compact ? icons[id] : categories[id].icon },
      primaryAction: { id: "choose", label: "Create " + categories[id].label },
    }));
  const common = {
    title: "New Item", searchPlaceholder: "Choose an item type…", searchValue: query,
    sections: [{ id: "types", title: compact ? "" : "Item Type", items }], actions: [lock],
  };
  return compact ? { ...common, kind: "grid", compact, columns: 4,
    status: items.length ? undefined : { kind: "empty", message: "No matching item types" } }
    : { ...common, kind: "list" };
}

function fieldActions(id: string, label: string, secret: boolean, main: boolean, feedback: Feedback, compact: boolean) {
  const shown = feedback.reveal === id;
  const copy = { id: "copy." + id, label: "Copy " + label, icon: compact && feedback.copied === id ? "check" : "copy",
    keybinding: main ? shortcuts.copy : undefined, group: main ? 0 : 1 };
  return secret ? [{ id: "reveal." + id, label: (shown ? "Hide " : "Reveal ") + label,
    icon: compact && shown ? "eye-off" : "eye", group: 1 }, copy] : [copy];
}

function favorite(item: Item, compact: boolean) {
  return { id: "favorite", icon: compact && item.favorite ? "star-filled" : "star",
    label: item.favorite ? "Remove from Favorites" : "Add to Favorites" };
}
const remove: ActionItem = { id: "delete", label: "Delete Item", style: "destructive",
  icon: "trash", keybinding: shortcuts.delete, group: 3,
  confirmation: { title: "Delete this item?", description: "This permanently removes it from your vault.", confirmLabel: "Delete" } };

function updated(time: number) {
  const date = new Date(time);
  return "Updated " + (date.toDateString() === new Date().toDateString() ? "today" :
    date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }));
}

export function detail(item: Item, preview: boolean, compact: boolean, feedback: Feedback): Detail {
  const primary = primaryField(item);
  const shown = fields(item.kind).filter(f => valueOf(item, f.id));
  const metadata = shown.map(f => ({
    label: f.label, monospace: f.secret,
    value: f.secret && feedback.reveal !== f.id ? "••••••••••" : valueOf(item, f.id),
    actions: fieldActions(f.id, f.label, !!f.secret, f.id === primary?.id, feedback, compact),
  }));
  const actions = metadata.flatMap(field => field.actions);
  const revealed = shown.find(f => f.secret && f.id === feedback.reveal);
  const main = actions.find(a => a.id === "copy." + primary?.id) ?? edit;
  return {
    kind: "detail", title: item.title, subtitle: categories[item.kind].label,
    composition: compact ? { kind: "inspector", icon: icons[item.kind], footnote: updated(item.updatedAt),
      actions: [favorite(item, compact), { ...edit, icon: "pencil" }] } : undefined,
    metadata: compact ? metadata : shown.map(f => ({
      label: f.label, value: f.secret ? "••••••••••" : valueOf(item, f.id),
    })),
    body: !shown.length ? "No fields saved yet." : !compact && revealed ? valueOf(item, revealed.id) : undefined,
    bodyFormat: "text",
    primaryAction: preview ? undefined : main,
    actions: preview ? [] : [main, ...actions.filter(a => a !== main), ...(main === edit ? [] : [edit]),
      favorite(item, compact), create, remove, lock],
  };
}

const identifiers: Record<Kind, string> = {
  login: "username", api: "provider", card: "holder", account: "bank", note: "", server: "host", wifi: "ssid", database: "host",
};

export function list(name: string, items: Item[], query: string, filter: string, selected: string | undefined,
  compact: boolean, feedback: Feedback): List {
  const term = query.trim().toLowerCase();
  const matches = items.filter(item => {
    if (filter === "favorites" ? !item.favorite : filter !== "all" && filter !== item.kind) return false;
    return [item.title, categories[item.kind].label,
      ...fields(item.kind).filter(f => !f.secret).map(f => valueOf(item, f.id))]
      .some(v => v.toLowerCase().includes(term));
  }).sort((a, b) => a.title.localeCompare(b.title));
  const current = matches.find(item => item.id === selected) ?? matches.find(item => item.favorite) ?? matches[0];
  const options = [
    { value: "all", label: "All Items", count: items.length },
    { value: "favorites", label: "Favorites", icon: "star", count: items.filter(i => i.favorite).length },
    ...kinds.map(value => ({ value, label: categories[value].label, icon: compact ? icons[value] : categories[value].icon,
      count: items.filter(i => i.kind === value).length })),
  ];
  const emptyState = items.length ? { icon: "search", title: "No matching items",
    description: "Try a different name or category.", action: clear } :
    { icon: "lock", title: "Your vault is empty", description: "Add your first login, key or private note.", action: create };
  return {
    kind: "list", title: "Passwords", split: !!current, searchValue: query, searchPlaceholder: `Search ${name}…`,
    headerActions: compact ? [{ ...create, icon: "plus" }, { ...settings, icon: "settings" }] : undefined,
    filter: { id: "category", value: filter, label: options.find(o => o.value === filter)!.label, groups: [{ options }] },
    sections: [true, false].map(fav => ({
      id: fav ? "favorites" : "items", title: fav ? "Favorites" : "All Items",
      items: matches.filter(item => item.favorite === fav).map(item => {
        const primary = primaryField(item);
        const identifier = valueOf(item, identifiers[item.kind]);
        return {
          id: item.id, title: item.title, subtitle: identifier && identifier !== item.title ? identifier : categories[item.kind].label,
          leading: { kind: "icon" as const, icon: compact ? icons[item.kind] : categories[item.kind].icon },
          accessories: item.favorite ? [{ icon: "star", tooltip: "Favorite" }] : undefined,
          primaryAction: open, actions: [
            ...(primary ? [{ id: "copy." + primary.id, label: "Copy " + primary.label, icon: "copy", keybinding: shortcuts.copy }] : []),
            edit, favorite(item, compact), remove,
          ],
        };
      }),
    })).filter(section => section.items.length),
    preview: current ? { itemId: current.id, detail: detail(current, true, compact, current.id === selected ? feedback : {}) } : undefined,
    emptyState, primaryAction: !current && items.length ? clear : create, actions: [create, settings, switchVault, addVault, change, lock],
  };
}
