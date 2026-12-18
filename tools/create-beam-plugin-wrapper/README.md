# create-beam-plugin

This short command runs the official [@x21labs/create-beam-plugin](https://www.npmjs.com/package/@x21labs/create-beam-plugin) generator. The starter and build tools live in the organization package.

```sh
pnpm create beam-plugin my-plugin
cd my-plugin
pnpm install --frozen-lockfile
pnpm build
```

In Beam, open **Settings → Plugins → Install from File…** and select `my-plugin.beam-plugin`. See the [developer guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md) to customize your command.

You can also invoke the organization package directly with `pnpm create @x21labs/beam-plugin my-plugin`.

Pass `--version` in place of the plugin ID to check the generator version. The generated project pins its SDK separately in `package.json`.
