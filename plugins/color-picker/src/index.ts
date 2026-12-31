import { defineCommand, definePlugin, shortcuts, type FormField } from "@x21labs/beam-plugin-sdk";
import { formats } from "./colors.ts";

type Format = "HEX" | "RGB" | "HSL";
type State = { input: string; lastHex: string; output: Format };
const pickColor = { id: "sample", label: "Pick Color from Screen", keybinding: "mod+shift+KeyC", launchCommand: "pick" };
const options = ["HEX", "RGB", "HSL"] as const;

function preferred(value: string): Format {
  return value === "RGB" || value === "HSL" ? value : "HEX";
}

const open = defineCommand<State>({
  init(ctx) {
    if (!ctx.capabilities.includes("screenColor")) throw Error("Update Beam to use Color Picker.");
    const start = formats(ctx.preferences.start_color || "")?.HEX ?? "#0F766E";
    return { input: start, lastHex: start, output: preferred(ctx.preferences.default_format) };
  },
  render({ input, lastHex, output }, ctx) {
    const values = formats(input, ctx.preferences.hex_case === "Lowercase");
    const colorInput = { kind: "text" as const, id: "input", pickColor, label: "Color value", value: input,
      autoFocus: true, maxLength: 80, placeholder: "Enter HEX, RGB or HSL…" };
    const fields: FormField[] = [
      colorInput,
      { kind: "color", id: "picker", label: "RGB channels", value: values?.HEX ?? lastHex },
    ];
    const actions = options.map(value => ({ id: value, label: "Copy " + value, icon: "copy" }));
    return {
      canGoBack: false, kind: "form", title: "Color Picker", fields,
      outputs: values ? actions.map(action => ({
        label: action.id, value: values[action.id],
        action: action.id === output ? { ...action, keybinding: shortcuts.submit } : action,
        highlighted: action.id === output,
      })) : undefined,
      errors: values ? undefined : { input: "Try #08F, rgb(0, 136, 255) or hsl(208, 100%, 50%)." },
      submitActionId: values ? "copy" : pickColor.id,
      submitLabel: values ? "Copy " + output : pickColor.label,
      actions: values ? [pickColor, ...actions.filter(action => action.id !== output)] : [pickColor],
    };
  },
  async onEvent(event, state, ctx) {
    if (event.type === "pop") return ctx.popToRoot();
    if (event.type === "preferences_change") return { ...state, output: preferred(ctx.preferences.default_format) };
    if (event.type === "form_change") {
      const hex = formats(event.value, ctx.preferences.hex_case === "Lowercase")?.HEX;
      return { ...state, input: event.fieldId === "picker" && hex ? hex : event.value, lastHex: hex ?? state.lastHex };
    }
    if (event.type !== "form_submit" && event.type !== "action") return;
    const sampled = event.type === "action" && event.actionId === pickColor.id;
    if (sampled) {
      if (typeof event.payload !== "string" || !/^#[0-9a-f]{6}$/i.test(event.payload)) return;
      state.input = state.lastHex = formats(event.payload, ctx.preferences.hex_case === "Lowercase")!.HEX;
    }
    const output = sampled || event.actionId === "copy" ? state.output : preferred(event.actionId);
    const result = formats(state.input, ctx.preferences.hex_case === "Lowercase")?.[output];
    if (!result) return ctx.showToast("Enter a valid color first");
    try { await ctx.copyText(result); }
    catch { return ctx.showToast("Could not copy. Choose a format to try again."); }
    await ctx.showToast("Copied " + output);
  },
});
definePlugin({ preferredHeight: 540, commands: { open, pick: open } });
