import { defineConfig } from "vite";

export default defineConfig({
  publicDir: false,
  build: {
    target: "es2022",
    lib: {
      entry: "src/index.ts",
      name: "BeamPlugin",
      formats: ["iife"],
      fileName: () => "index.js",
    },
  },
});
