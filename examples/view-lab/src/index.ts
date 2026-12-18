import { definePlugin } from "@x21labs/beam-plugin-sdk";
import { chat } from "./chat";
import { translator } from "./translator";
import { transform } from "./transform";
import { grid } from "./grid";
import { calendar } from "./calendar";
import { table } from "./table";

// Keep these keys in sync with the command IDs in manifest.json.
definePlugin({ commands: { chat, translator, transform, grid, calendar, table } });
