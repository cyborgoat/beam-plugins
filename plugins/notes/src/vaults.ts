import {
  defineCommand, workspaceNameError,
  type ActionItem, type CommandContext, type Sidebar, type SidebarEvent, type WorkspaceChoice,
} from "@x21labs/beam-plugin-sdk";

type Vault = WorkspaceChoice & { label: string };
type Vaults = { items: Vault[]; configured: boolean };
const key = (id: string) => "vault:name:" + id;

export async function vaults(ctx: CommandContext): Promise<Vaults> {
  const [choices, configured] = await Promise.all([ctx.workspace.choices(), ctx.workspace.hasLocation()]);
  const items = await Promise.all(choices.map(async item => ({
    ...item, label: await ctx.storage.get(key(item.id)) || item.name,
  })));
  return { items, configured };
}

function controls(zh: boolean) {
  const choose = { id: "location", label: zh ? "选择笔记库位置" : "Choose Vault Location", icon: "folder" };
  const create = { id: "create", label: zh ? "新建笔记库" : "New Vault", icon: "plus" };
  const rename = { id: "rename", label: zh ? "重命名笔记库" : "Rename Vault" };
  const reveal = { id: "reveal", label: zh ? "显示文件夹" : "Reveal Folder" };
  const activate = { id: "activate", label: zh ? "切换笔记库" : "Switch Vault" };
  function actions(v: Vault): ActionItem[] {
    if (!v.available) return [];
    return v.active ? [reveal, rename] : [activate, reveal, rename];
  }
  return { choose, create, rename, activate, actions };
}

async function run(ctx: CommandContext, action: string, vault?: Vault, value = "") {
  if (action === "location") return ctx.workspace.choose();
  if (action === "create") {
    const error = workspaceNameError(value, "vault name");
    if (error) throw Error(error);
    return ctx.workspace.create(value.trim());
  }
  if (!vault?.available) return;
  if (action === "activate" && !vault.active) return ctx.workspace.activate(vault.id);
  if (action === "rename") {
    if (!value.trim()) throw Error(ctx.locale === "zh-CN" ? "请输入笔记库名称。" : "Enter a vault name.");
    if (value.trim() === vault.name) return ctx.storage.remove(key(vault.id));
    await ctx.storage.set(key(vault.id), value.trim());
  }
  if (action === "reveal") return ctx.workspace.revealRoot(vault.id);
}

// Reuse the immutable sidebar when only the note body changes.
const sidebars = new WeakMap<Sidebar, { choices: Vaults; expanded?: boolean; sidebar: Sidebar }>();
export function vaultSidebar(tree: Sidebar, choices: Vaults, expanded?: boolean, locale?: string): Sidebar {
  const zh = locale === "zh-CN";
  const previous = sidebars.get(tree);
  if (previous?.choices === choices && previous.expanded === expanded) return previous.sidebar;
  const {choose, create, activate, actions} = controls(zh);
  const active = choices.items.find(v => v.active);
  const toggle = { ...activate, id: "vault.toggle", icon: "arrow-left-right" };
  const sidebar: Sidebar = { ...tree, title: active?.label || tree.title, titleActionId: toggle.id, actions: [toggle, ...tree.actions ?? []] };
  sidebars.set(tree, {choices, expanded, sidebar});
  if (!expanded) return sidebar;
  sidebar.sections = [{ kind: "list", id: "vaults", title: zh ? "笔记库" : "Vaults", items:
    choices.items.map(v => ({
      id: "vault:" + v.id, title: v.label, icon: v.active ? "check" : "folder",
      badge: !v.available ? (zh ? "离线" : "Offline") : undefined,
      actions: actions(v).map(a => ({
        id: "vault." + a.id, label: a.label,
        ...(a.id === "rename" && {prompt: zh ? "笔记库名称" : "Vault name", promptValue: v.label}),
      })),
    })),
  }, ...tree.sections];
  sidebar.actions = [toggle, choices.configured
    ? { ...create, id: "vault.create", prompt: zh ? "笔记库名称" : "Vault name" }
    : { ...choose, id: "vault.location" }];
  return sidebar;
}

export type VaultState = { vaults?: Vaults; expanded?: boolean; setup?: Manager };
export async function vaultEvent(e: SidebarEvent, state: VaultState, ctx: CommandContext) {
  if (e.type !== "sidebar_action" && e.type !== "sidebar_select") return false;
  const item = state.vaults?.items.find(v => "vault:" + v.id === e.itemId);
  if (e.type === "sidebar_select" && item) {
    await run(ctx, "activate", item);
    state.expanded = false;
  } else if (e.type === "sidebar_action" && e.actionId.startsWith("vault.")) {
    if (e.actionId === "vault.toggle") {
      state.expanded = !state.expanded;
      return true;
    }
    await run(ctx, e.actionId.slice(6), item, e.value);
  } else return false;
  state.vaults = await vaults(ctx);
  return true;
}

type Manager = { vaults: Vaults; query: string; edit?: { item?: Vault; value: string }; error?: string };
export const manager = defineCommand<Manager>({
  async init(ctx) {
    return { vaults: await vaults(ctx), query: ctx.commandId === "vaults" ? ctx.argument ?? "" : "" };
  },
  render(s, ctx) {
    const zh = ctx.locale === "zh-CN";
    const {choose, create, rename, actions} = controls(zh);
    const settings = ctx.presentation === "settings";
    if (s.edit) {
      const action = s.edit.item ? rename : create;
      return {
        kind: "form", title: action.label, navigationKey: action.id, canGoBack: true,
        submitLabel: s.edit.item ? (zh ? "重命名" : "Rename") : (zh ? "创建" : "Create"), submitActionId: action.id,
        actions: settings ? [action, { id: "cancel", label: zh ? "取消" : "Cancel" }] : [action],
        fields: [{ kind: "text", label: zh ? "笔记库名称" : "Vault name", id: "name", value: s.edit.value, required: true, maxLength: 100 }],
        errors: s.error ? {name: s.error} : undefined,
      };
    }
    const {items, configured} = s.vaults;
    const title = zh ? "笔记库" : "Vaults";
    const query = s.query.trim().toLowerCase();
    const matches = items.filter(v => [v.label, v.name].some(name => name.toLowerCase().includes(query)));
    const search = items.length && (!settings || items.length > 5) || s.query;
    const add = configured ? create : settings ? undefined : choose;
    const first = !query && !items.length;
    return {
      kind: "list", title, navigationKey: "vaults", canGoBack: false, settingsRowMenu: true,
      searchValue: s.query, searchPlaceholder: search ? (zh ? "查找笔记库…" : "Find a vault…") : undefined,
      headerActions: add && (settings || !first) ? [add] : undefined,
      primaryAction: first && !settings ? add : undefined,
      status: s.error ? { kind: "error", message: s.error } : undefined,
      sections: matches.length ? [{ id: "vaults", title, items: matches.map(v => ({
        id: v.id, title: v.label, subtitle: v.name !== v.label ? v.name : undefined,
        leading: { kind: "icon" as const, icon: "folder" },
        accessories: [
          ...(!v.available ? [{ text: zh ? "离线" : "Offline", color: "amber" as const }] : []),
          ...(v.active ? [{ text: zh ? "当前" : "Active", color: "green" as const, icon: "check" }] : []),
        ],
        actions: actions(v),
      })) }] : [],
      emptyState: {
        title: query ? (zh ? "未找到匹配的笔记库" : "No matching vaults") : (zh ? "暂无笔记库" : "No vaults yet"),
        description: query ? undefined : configured
          ? (zh ? "新建笔记库，或在该位置添加子文件夹。" : "Create a vault or add a subfolder at this location.")
          : (zh ? "选择一个位置，每个直接子文件夹将作为一个笔记库。" : "Choose a location. Each direct subfolder becomes a vault."),
        action: first && !settings ? add : undefined,
      },
    };
  },
  async onEvent(e, s, ctx) {
    s.error = undefined;
    try {
      if (e.type === "search_change") s.query = e.value;
      if (e.type === "pop" || (e.type === "action" && e.actionId === "cancel")) {
        s.edit = undefined;
        return;
      }
      if (e.type === "form_change" && s.edit) s.edit.value = e.value;
      if (e.type === "form_submit" && s.edit) {
        await run(ctx, e.actionId, s.edit.item, s.edit.value);
        s.edit = undefined;
        s.query = "";
      } else if (e.type === "action") {
        const item = s.vaults.items.find(v => v.id === e.itemId);
        if (e.actionId === "create" || e.actionId === "rename") {
          const selected = e.actionId === "rename" ? item : undefined;
          s.edit = { item: selected, value: selected?.label ?? "" };
          return;
        }
        await run(ctx, e.actionId, item);
      } else if (e.type !== "workspace_change" && e.type !== "agent_data_change") return;
      s.vaults = await vaults(ctx);
    } catch (error) { s.error = error instanceof Error ? error.message : String(error); }
  },
});
