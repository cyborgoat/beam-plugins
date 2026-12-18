import { definePlugin } from "@x21labs/beam-plugin-sdk";
import { list } from "./list";
import { form } from "./form";
import { detail } from "./detail";

// Each key matches a command ID in manifest.json.
definePlugin({ commands: { list, form, detail } });
