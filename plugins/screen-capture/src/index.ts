import { defineCommand, definePlugin } from "@x21labs/beam-plugin-sdk";

// Capture commands run entirely in the host. Indirect opens cannot start a recording.
const guide = defineCommand<void>({
  init() {},
  onEvent() {},
  render() {
    return {
      kind: "detail",
      title: "Screen Capture",
      metadata: [],
      body: "Start Screen Capture from Beam search to choose a display or select an area.",
    };
  },
});
definePlugin({ commands: { open: guide, full: guide, area: guide, gif: guide, region: guide } });
