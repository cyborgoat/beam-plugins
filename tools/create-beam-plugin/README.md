# @x21labs/create-beam-plugin

Create an independent TypeScript project for the [Beam launcher](https://beam.x21labs.com). Use Node.js 24 or later and pnpm 12.28.0.

```sh
pnpm create @x21labs/beam-plugin my-plugin
cd my-plugin
pnpm install --frozen-lockfile
pnpm build
```

The shorter `pnpm create beam-plugin my-plugin` command runs this generator through the [compatibility wrapper](https://www.npmjs.com/package/create-beam-plugin).

Choose a new folder name starting with a lowercase letter. Use up to 40 lowercase letters, digits, hyphens or underscores. The generator writes files only inside the new folder.

In Beam, open **Settings → Plugins → Install from File…** and select `my-plugin.beam-plugin`. Type `my-plugin Ada` and open the greeting. Press Enter to toggle uppercase.

The starter includes a permission-free command, the [Beam SDK](https://www.npmjs.com/package/@x21labs/beam-plugin-sdk), a manifest, a lockfile and a Vite build that packages the worker into an installable archive. See the [developer guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md) to add commands or submit a plugin to the catalog.

Explore the [standalone examples](https://github.com/x21labs/beam-plugins/tree/main/examples). Start with Views for List, Form and Detail, then choose Tally for persistence or Reader for rich text and navigation.

Pass `--version` in place of the plugin ID to check the generator version. The generated project pins its SDK separately in `package.json`.
