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
      body: "Search for cap show to open the capture bar. Type cap screenshot or cap gif to choose a display or region.",
    };
  },
});
definePlugin({ commands: { open: guide, full: guide, area: guide, gif: guide, region: guide } });
