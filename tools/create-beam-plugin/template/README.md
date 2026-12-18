# {{title}}

A Beam command that greets someone by name. It runs locally and requests no permissions.

## Build and install

Use Node.js 24 or later and pnpm 12.28.0. Run these commands in this folder.

```sh
pnpm install --frozen-lockfile
pnpm build
```

Open [Beam](https://beam.x21labs.com) → Settings → Plugins → Install from File… and choose `{{id}}.beam-plugin`. Type `{{alias}} Ada` in the launcher and open **{{title}} Greeting**. Press Enter to toggle uppercase and Esc to return. Try `{{alias}}` alone to see the fallback greeting.

## Make it yours

Edit [src/index.ts](src/index.ts), rebuild, then reinstall the archive. Change the words in `init` first. The `render` function draws the current state and `onEvent` returns the next state when a user acts.

Keep command IDs in [manifest.json](manifest.json) and `definePlugin` in sync. Update the description, search example and this README before sharing. Bump the manifest version for each release.

[Beam plugin developer guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md)

Explore the [standalone examples](https://github.com/x21labs/beam-plugins/tree/main/examples). Start with Views for List, Form and Detail, then choose Tally for persistence or Reader for rich text and navigation.

For [additional views](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#workspace-views-and-controls), use Beam and SDK 0.1.0 or later. Check `ctx.capabilities` before rendering each optional view and keep a fallback for older hosts. Keep manifest `apiVersion` at `1`.
