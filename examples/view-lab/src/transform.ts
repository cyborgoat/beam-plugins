import { defineCommand } from "@x21labs/beam-plugin-sdk";
import { unavailable } from "./shared";

export const transform = defineCommand<{ value: string; mode: string }>({
  init: ctx => ({ value: ctx.argument ?? "Hello Beam", mode: "upper" }),
  render({ value, mode }, ctx) {
    if (!ctx.capabilities.includes("transform") || !ctx.capabilities.includes("viewControls")) {
      return unavailable("Transform");
    }
    return {
      kind: "transform",
      title: "Transform",
      layout: "split",
      value,
      controls: [{
        kind: "combobox", id: "mode", label: "Conversion", value: mode,
        options: [{ label: "Uppercase", value: "upper" }, { label: "Lowercase", value: "lower" }],
      }],
      result: { body: mode === "upper" ? value.toUpperCase() : value.toLowerCase() },
    };
  },
  onEvent(event, state, ctx) {
    if (event.type === "pop") return ctx.popToRoot();
    if (event.type === "control_change" && event.controlId === "mode") state.mode = event.value;
    if (event.type === "transform_change" || event.type === "transform_submit") state.value = event.value;
  },
});
