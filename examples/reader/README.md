# Reader

Copy this folder anywhere. Use Node.js 24 or later and pnpm 12.28.0. From this directory, run the following commands to install the [Beam SDK](https://www.npmjs.com/package/@x21labs/beam-plugin-sdk) from npm and build the example.

```sh
pnpm install --frozen-lockfile
pnpm build
```

In the installed Beam app, choose **Settings → Plugins → Install from File…** and select **reader.beam-plugin** here. Rebuild and reinstall the file after edits.

Open **Reader Demo** and press Enter to switch between Markdown and TypeScript. Under Actions, change the badge icon or simulate a loading error and retry. The example runs offline without permissions. See [the source](src/index.ts).

Open **Settings → Reader → Overview** to see the command hint declared in [manifest.json](manifest.json). Set a command alias in Reader’s Settings to see the example change.
