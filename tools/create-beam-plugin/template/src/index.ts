import { defineCommand, definePlugin } from "@x21labs/beam-plugin-sdk";

const toggle = { id: "toggle", label: "Toggle Uppercase" };

definePlugin({
  commands: {
    show: defineCommand<{ message: string; upper: boolean }>({
      init(ctx) {
        const name = ctx.argument?.trim() || "world";
        return { message: `Hello, ${name}!`, upper: false };
      },
      render({ message, upper }) {
        return {
          canGoBack: false,
          kind: "detail",
          title: "Greeting",
          metadata: [{ label: "Message", value: upper ? message.toUpperCase() : message }],
          primaryAction: toggle,
          actions: [toggle],
        };
      },
      async onEvent(event, state, ctx) {
        if (event.type === "pop") return ctx.popToRoot();
        if (event.type === "action" && event.actionId === toggle.id) {
          return { ...state, upper: !state.upper };
        }
      },
    }),
  },
});
