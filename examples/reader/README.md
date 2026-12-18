# Reader

Reader switches between a detail view and a settings form. It runs offline and requests no permissions. Try [Views](../views/README.md) for the basics or [compare all examples](../README.md).

## Build and install

Copy this folder anywhere. Use Node.js 24 or later and pnpm 12.28.0. From this directory, run the following commands to install the [Beam SDK](https://www.npmjs.com/package/@x21labs/beam-plugin-sdk) from npm and build the example.

```sh
pnpm install --frozen-lockfile
pnpm build
```

In the installed Beam app, choose **Settings → Plugins → Install from File…** and select **reader.beam-plugin** here. Rebuild and reinstall the file after edits.

## Try it

1. Open **Reader Demo**. Press Enter to switch from Markdown to TypeScript and again to return.
2. Choose **Actions → Change icon**. Pick an icon and choose **Done**. The badge changes when you return to the article.
3. Choose **Actions → Simulate load error**. Wait for the loading message to change, then press Enter to retry.

In [src/index.ts](src/index.ts), follow `state.page` through the event handler. Look for `ctx.rerender()` to see how the plugin shows a loading message before the asynchronous operation finishes.

Open **Settings → Reader → Overview** to see the command hint declared in [manifest.json](manifest.json). Set a command alias in Reader’s Settings to see the example change.
