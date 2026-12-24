# {{title}}

A Beam command that greets someone by name. It runs locally and requests no permissions.

## Build and install

Use Node.js 24 or later and pnpm 12.28.0. Run these commands in this folder.

```sh
pnpm install --frozen-lockfile
pnpm build
```

Open [Beam](https://beam.x21labs.com) → Settings → Plugins → Install from File… and choose `{{id}}.beam-plugin`. Type `{{alias}} Ada` in the launcher and open **{{title}} Greeting**. Press Enter to toggle uppercase and Esc to return. Try `{{alias}}` alone to see the fallback greeting.

The starter sets `primaryCommand` to `show` in `manifest.json`. If you add commands, set it to the command ID that should open when users search for **{{title}}**. Use `alternateNames` for other exact names.

Active aliases are case-insensitive and shared with Quicklinks. If the alias is taken, edit it under **Plugins → Commands** for the installed plugin or choose another default in the manifest before installing.

## Make it yours

Edit [src/index.ts](src/index.ts), rebuild, then reinstall the archive. Enter runs the primary action. Use `keybinding` to register additional shortcuts. Change the words in `init` first. The `render` function draws the current state and `onEvent` returns the next state when a user acts.

Keep command IDs in [manifest.json](manifest.json) and `definePlugin` in sync. Update the description, search example and this README before sharing. Bump the manifest version for each release.

[Beam plugin developer guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md)

Explore the [standalone examples](https://github.com/x21labs/beam-plugins/tree/main/examples). Start with Views for List, Form and Detail, then choose Tally for persistence or Reader for rich text and navigation.

Use the [view guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#workspace-views-and-controls) to add other views. Keep manifest `apiVersion` at 1.
