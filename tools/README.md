# Releasing the plugin generator

The [organization package](create-beam-plugin) owns the CLI and starter files. The [short command](create-beam-plugin-wrapper) imports its CLI entry point and pins an exact version. Release them in that order so the short command always resolves a published dependency.

## Prepare the starter

Follow the [workspace SDK upgrade steps](../README.md#sdk-upgrades). The generated project pins the same SDK as the workspace and standalone examples. Verification includes a fresh project with a frozen lockfile.

The CLI packages share an independent version. The short command must pin the exact scoped generator version. Test the local generator with `node tools/create-beam-plugin/index.mjs --version` or pass a plugin ID.

## Publish the commands

1. Update the generator and bump its version. From `tools/create-beam-plugin`, run `node --test cli.test.mjs` and `npm pack`. Inspect the tarball contents and try creating and building a plugin from it.
2. Publish the verified tarball with `npm publish <tarball> --access public` using an account with publish access to `@x21labs`.
3. In a fresh directory, run `pnpm create @x21labs/beam-plugin@<version> my-plugin`. Inside the generated folder run `pnpm install --frozen-lockfile` and `pnpm build`. Check that you can open the resulting archive in Beam.
4. In `tools/create-beam-plugin-wrapper/package.json`, set the exact dependency to the verified version and bump the wrapper version. From that folder run `npm pack` and publish the wrapper tarball as a maintainer of `create-beam-plugin`.
5. In a separate directory, run `pnpm create beam-plugin@<wrapper-version> my-plugin`. Compare the starter files with those from step 3. Use explicit versions to avoid reusing a cached generator.

Changes to these tools do not publish catalog plugins or trigger a new Beam desktop release.
