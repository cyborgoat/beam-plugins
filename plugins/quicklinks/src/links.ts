import type { SearchHandler, SearchResult } from "@x21labs/beam-plugin-sdk";

const field = "{query}";
export function destination(url: string, term?: string) {
  const parsed = URL.canParse(url) && new URL(url);
  if (!parsed || !/^https?:$/.test(parsed.protocol) || !parsed.hostname || /\s/.test(url) || parsed.username || parsed.password)
    throw Error("Enter an HTTP or HTTPS URL without spaces or credentials.");
  if (/[{}]/.test(url.replace(field, "")) || (url.includes(field) &&
    !parsed.search.slice(1).split("&").some(pair => /^[^=]+=\{query\}$/.test(pair))))
    throw Error("Use {query} once as a parameter value, for example ?q={query}.");
  if (!url.includes(field)) return url;
  if (!term?.trim()) return;
  return url.replace(field, encodeURIComponent(term.trim())
    .replace(/[!'()*._~-]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase()));
}

export const search: SearchHandler = ({ query, items, itemId, argument, preferences: p }) => {
  const lower = query.toLowerCase();
  const [token] = lower.split(/\s/, 1);
  const matches = (value: string) => lower.split(/\s+/).every(word => {
    if (value.includes(word)) return true;
    if (word.length < 3 || p.fuzzy !== "true") return false;
    let index = 0;
    for (const letter of word) {
      const next = value.indexOf(letter, index);
      if (next === -1) return false;
      index = next + 1;
    }
    return true;
  });
  const results: SearchResult[] = [];
  for (const item of items) {
    if (!item.enabled || (itemId && item.id !== itemId)) continue;
    try {
      const { url, prompt } = JSON.parse(item.data);
      const name = item.name.toLowerCase();
      const alias = !!item.alias && token === item.alias.toLowerCase();
      const inline = alias && name !== lower ? query.slice(token.length).trim() : "";
      if (inline && (!url.includes(field) || p.inline !== "true")) continue;
      if (!itemId && !alias && !(p.names === "true" && matches(name)) &&
        !(p.domains === "true" && matches(new URL(url).hostname))) continue;
      const target = destination(url, inline || argument);
      if (!target && p.prompt !== "true") continue;
      const row: SearchResult = { id: item.id, title: item.name, subtitle: p.url === "true" ? url : "",
        hideIcon: p.icons !== "true", label: target ? "Open" : "Enter Query",
        action: target ? { kind: "url", url: target } : { kind: "prompt", label: prompt || "Search term" } };
      if (alias || name === lower) results.unshift(row);
      else results.push(row);
    } catch { /* Leave malformed saved links editable. */ }
  }
  return results.slice(0, 20);
};
