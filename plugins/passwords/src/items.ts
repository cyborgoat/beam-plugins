type Field = { id: string; label: string; secret?: boolean; multiline?: boolean };
const text = <T extends string>(id: T, label: string) => ({ id, label });
const secret = <T extends string>(id: T, label: string, multiline = false) => ({ id, label, secret: true, multiline });
const user = text("username", "Username");
const password = secret("password", "Password");
const host = text("host", "Host");
const port = text("port", "Port");
const notes = secret("notes", "Notes", true);

function category<F extends Field>(label: string, icon: string, fields: F[]) {
  return { label, icon, fields: [...fields, notes] };
}

// The first protected field is the default copy target.
export const categories = {
  login: category("Login", "globe", [text("website", "Website"), user, password]),
  api: category("API Key", "code", [text("provider", "Provider"), text("endpoint", "Endpoint"),
    secret("key", "API key"), text("expiration", "Expiration")]),
  note: category("Secure Note", "book", [secret("body", "Private content", true)]),
  card: category("Bank Card", "shopping-bag", [text("holder", "Cardholder"), secret("number", "Card number"),
    text("expiration", "Expiration"), secret("cvv", "CVV"), secret("pin", "PIN")]),
  account: category("Bank Account", "briefcase", [text("bank", "Bank"), text("holder", "Account holder"),
    secret("account", "Account number"), secret("routing", "Routing number"), secret("iban", "IBAN"), secret("swift", "SWIFT")]),
  server: category("Server", "server", [host, port, user, password, secret("privateKey", "Private key", true)]),
  wifi: category("Wi-Fi", "cloud", [text("ssid", "Network name"), text("security", "Security type"), password]),
  database: category("Database", "database", [text("engine", "Engine"), host, port, text("database", "Database"),
    user, password, secret("connection", "Connection string")]),
};

export type Kind = keyof typeof categories;
export const kinds = Object.keys(categories) as Kind[];
export const isKind = (value: unknown): value is Kind => typeof value === "string" && Object.hasOwn(categories, value);
export const fields = (kind: Kind): readonly Field[] => categories[kind].fields;
export type Item = {
  [K in Kind]: {
    kind: K;
    id: string;
    title: string;
    favorite: boolean;
    createdAt: number;
    updatedAt: number;
    values: Partial<Record<(typeof categories)[K]["fields"][number]["id"], string>>;
  }
}[Kind];

export function valueOf(item: Item, id: string) {
  const values: Record<string, string | undefined> = item.values;
  return Object.hasOwn(values, id) ? values[id] ?? "" : "";
}

export function primaryField(item: Item) {
  return fields(item.kind).find(f => f.secret && f.id !== "notes" && valueOf(item, f.id));
}

export function validateItems(value: unknown): asserts value is Item[] {
  if (!Array.isArray(value)) throw Error("Invalid items");
  const ids = new Set<string>();
  for (const item of value) {
    if (!item || !isKind(item.kind) || typeof item.id !== "string" || !item.id || ids.has(item.id) ||
        typeof item.title !== "string" || !item.title.trim() || typeof item.favorite !== "boolean" ||
        !Number.isSafeInteger(item.createdAt) || !Number.isSafeInteger(item.updatedAt) ||
        !item.values || typeof item.values !== "object" || Array.isArray(item.values) ||
        Object.entries(item.values).some(([id, v]) =>
          typeof v !== "string" || !fields(item.kind).some(f => f.id === id))) throw Error("Invalid item");
    ids.add(item.id);
  }
}
