# Tally

Tally is a small Beam plugin that saves a counter between sessions. Its [source](src/index.ts) and [manifest](manifest.json) live here alongside the generated plugin.

## Build and install

Use Node.js 24 or later and pnpm 12.28.0. From the beam-plugins repository root, run

```sh
cd examples/tally
pnpm install --frozen-lockfile
pnpm build
```

The build creates **`examples/tally/tally.beam-plugin`** and prints its full path. In Beam, open **Settings → Plugins → Install from File…** and select that file.

The Overview shows a sample starting value of zero. Open the command to see your saved count.

## Try it

1. Search for **Tally Counter** in Beam and open it.
2. Press Enter or ⌘/Ctrl+Shift+I to add one. Reopen the command to see the saved count.
3. Change the counter label under **Settings → Tally**.
4. Choose **Actions → Reset Count** and confirm to return to zero.

## Edit the plugin

Tally installs the [Beam SDK](https://www.npmjs.com/package/@x21labs/beam-plugin-sdk) from npm. You can copy this folder anywhere. Edit [src/index.ts](src/index.ts), run `pnpm build` in the copied folder, and reinstall `tally.beam-plugin`.

For live iteration, replace `dist/index.js` inside Beam’s installed `example-tally` folder. Find the folder and troubleshoot loader errors using the [plugin developer guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md).

The keyboard binding and confirmation require a Beam build with the new v1 action fields. The reset handler checks for confirmation before writing, including when the bundle runs in an older host.
