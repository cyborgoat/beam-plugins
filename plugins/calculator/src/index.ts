import { defineCommand, definePlugin, type SearchHandler } from "@x21labs/beam-plugin-sdk";
import { evaluate, format } from "./math";

function prefix(prefs: Record<string, string>) {
  return /^[!-~]$/.test(prefs.prefix) && !/[\w+*/().-]/.test(prefs.prefix) ? prefs.prefix : "=";
}

const onSearch: SearchHandler = ({ query, aliases, preferences: p }) => {
  const token = query.split(/\s/, 1)[0];
  const alias = !!aliases.evaluate && token.toLowerCase() === aliases.evaluate.toLowerCase();
  const start = alias ? token : query.startsWith(prefix(p)) ? prefix(p) : "";
  if (!start && p.auto !== "true") return [];
  const expression = query.slice(start.length).trim();
  const base = { id: "evaluate", subtitle: expression, instant: true };
  try {
    const raw = evaluate(expression, !!start);
    if (!raw) return [];
    const title = format(raw, p);
    const result = p.formatted === "true" ? title : raw;
    const [label, text] = p.copy === "Expression only" ? ["Copy Expression", expression] :
      p.copy === "Expression and result" ? ["Copy Both", expression + " = " + result] : ["Copy Result", result];
    return [{ ...base, title, label, action: { kind: "copy", text, hide: p.after === "Hide Beam" } }];
  } catch (e) {
    return p.errors === "true" ? [{ ...base, title: (e as Error).message }] : [];
  }
};

function preview(input: string, prefs: Record<string, string>) {
  const text = input.trim();
  const raw = evaluate(text.startsWith(prefix(prefs)) ? text.slice(1) : text, true);
  return format(raw!, prefs);
}
const editor = defineCommand({
  init(ctx) { return { input: ctx.argument ?? "12345 / 7" }; },
  render({ input }, { preferences }) {
    let value = "";
    let errors;
    try { value = preview(input, preferences); } catch (e) { errors = { input: (e as Error).message }; }
    return { canGoBack: false, kind: "form", title: "Formatting preview", submitLabel: "Copy result", submitActionId: "copy",
      fields: [{ kind: "text", id: "input", label: "Expression", value: input, maxLength: 256 }],
      notice: preferences.prefix !== prefix(preferences) ? "Choose one punctuation mark such as = or #. Using = for now." : undefined,
      errors, outputs: [{ label: "Result", value, highlighted: true }] };
  },
  async onEvent(event, state, ctx) {
    if (event.type === "pop" && ctx.presentation !== "settings") return ctx.popToRoot();
    if (event.type === "form_change") state.input = event.value;
    if (event.type === "form_submit") {
      await ctx.copyText(preview(state.input, ctx.preferences));
      await ctx.showToast("Copied");
    }
  },
});
definePlugin({ onSearch, commands: { settings: editor, evaluate: editor } });
