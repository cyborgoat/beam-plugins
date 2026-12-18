import { defineCommand, type ChatMessage } from "@x21labs/beam-plugin-sdk";
import { unavailable } from "./shared";

type State = { messages: ChatMessage[]; speed: string; timer?: ReturnType<typeof setInterval> };

function stop(state: State) {
  clearInterval(state.timer);
  state.timer = undefined;
}

export const chat = defineCommand<State>({
  init: () => ({ messages: [], speed: "normal" }),
  render({ messages, speed, timer }, ctx) {
    if (!ctx.capabilities.includes("chat")) return unavailable("Chat");
    return {
      kind: "chat",
      title: "Chat",
      badge: { label: "Offline demo", icon: "message-circle" },
      messages,
      placeholder: "Type a message for a simulated reply…",
      controls: ctx.capabilities.includes("viewControls") ? [{
        kind: "combobox", id: "speed", label: "Reply speed", value: speed,
        options: [{ value: "normal", label: "Normal" }, { value: "fast", label: "Fast" }],
      }] : [],
      stopAction: timer === undefined ? undefined : { id: "stop", label: "Stop" },
    };
  },
  onEvent(event, state, ctx) {
    if (event.type === "pop") {
      stop(state);
      return ctx.popToRoot();
    }
    if (event.type === "action" && event.actionId === "stop") return stop(state);
    if (event.type === "control_change" && event.controlId === "speed") state.speed = event.value;
    if (event.type !== "chat_submit" || !event.value.trim() || state.timer !== undefined) return;

    const id = state.messages.length;
    const reply: ChatMessage = { id: "reply-" + id, role: "assistant", body: "" };
    state.messages.push({ id: "message-" + id, role: "user", body: event.value }, reply);

    // Stream into the same message. The timer runs outside the SDK event cycle.
    const words = ("This is a simulated reply. You wrote “" + event.value + "”").split(" ");
    let index = 0;
    state.timer = setInterval(() => {
      reply.body += (index ? " " : "") + words[index++];
      if (index === words.length) stop(state);
      ctx.rerender();
    }, state.speed === "fast" ? 35 : 140);
  },
});
