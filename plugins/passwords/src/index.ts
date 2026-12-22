import { definePlugin } from "@x21labs/beam-plugin-sdk";
import { command } from "./command.ts";

definePlugin({ commands: { open: command, "manage-vaults": command } });
