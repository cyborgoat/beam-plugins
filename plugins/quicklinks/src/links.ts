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

export function linkFields(url: string, prompt: string) {
  destination(url);
  return {
    data: JSON.stringify({ url, prompt }),
    subtitle: url,
    keywords: [new URL(url).hostname],
    argumentPrompt: url.includes(field) ? prompt || "Search term" : undefined,
  };
}
