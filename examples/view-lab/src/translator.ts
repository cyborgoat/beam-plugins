import { defineCommand, type ViewControl } from "@x21labs/beam-plugin-sdk";
import { unavailable } from "./shared";

const phrases = [
  { en: "Hello", zh: "你好" },
  { en: "Thank you", zh: "谢谢" },
  { en: "Good morning", zh: "早上好" },
];
const options = [
  { value: "en", label: "English" },
  { value: "zh", label: "Chinese (Simplified)" },
];
type Language = "en" | "zh";
type State = { source: Language; target: Language; value: string };

function translate({ source, target, value }: State) {
  const input = value.trim().toLowerCase();
  return phrases.find(pair => pair[source].toLowerCase() === input)?.[target];
}

function selector(id: "source" | "target", value: Language): ViewControl {
  return { kind: "combobox", id, value, options, label: id === "source" ? "From" : "To" };
}

export const translator = defineCommand<State>({
  init(ctx) {
    const value = ctx.argument ?? "";
    const chinese = phrases.some(pair => pair.zh === value.trim());
    return { source: chinese ? "zh" : "en", target: chinese ? "en" : "zh", value };
  },
  render(state, ctx) {
    if (!ctx.capabilities.includes("transform") || !ctx.capabilities.includes("viewControls")) {
      return unavailable("Translator");
    }
    const { source, target, value } = state;
    const output = translate(state);
    const examples = phrases.map(pair => pair[source]).join(" · ");
    return {
      kind: "transform",
      title: "Translator",
      badge: { icon: "globe", label: "Offline phrasebook" },
      layout: "split",
      value,
      placeholder: examples,
      controls: [
        selector("source", source),
        { kind: "action", action: { id: "swap", label: "Swap languages", icon: "arrow-left-right" } },
        selector("target", target),
      ],
      result: { body: output ?? (value.trim() ? "Try one of these phrases\n\n" + examples : "") },
    };
  },
  onEvent(event, state, ctx) {
    if (event.type === "pop") return ctx.popToRoot();
    if (event.type === "transform_change" || event.type === "transform_submit") state.value = event.value;
    if (event.type === "control_change" && (event.value === "en" || event.value === "zh")) {
      if (event.controlId === "source" || event.controlId === "target") state[event.controlId] = event.value;
    }
    if (event.type === "action" && event.actionId === "swap") {
      const value = translate(state) ?? state.value;
      return { value, source: state.target, target: state.source };
    }
  },
});
