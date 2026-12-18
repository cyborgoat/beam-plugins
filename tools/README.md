# Releasing the plugin generator

The [organization package](create-beam-plugin) owns the CLI and starter files. The [short command](create-beam-plugin-wrapper) imports its CLI entry point and pins an exact version. Release them in that order so the short command always resolves a published dependency.

## Beam 0.1.0

Wait for Beam v0.1.0 and verify the published SDK with `npm view @x21labs/beam-plugin-sdk@0.1.0 version --registry=https://registry.npmjs.org/`. From the repository root run `node tools/prepare-starter.mjs 0.1.0`. It installs and builds a temporary project before updating the template dependency, release age exception and lockfile. Review and commit all three files together. Keep the workspace and standalone examples on their own upgrade schedules.

The CLI packages share a version independent of Beam and the SDK. Both target 0.1.2 for this release. The short command pins the scoped generator at exactly 0.1.2. Test the local generator with `node tools/create-beam-plugin/index.mjs --version` or pass a plugin ID.

## Publish the commands

1. Update the generator and bump its version. From `tools/create-beam-plugin`, run `node --test cli.test.mjs` and `npm pack`. Inspect the tarball contents and try creating and building a plugin from it.
2. Publish the verified tarball with `npm publish <tarball> --access public` using an account with publish access to `@x21labs`.
3. In a fresh directory, run `pnpm create @x21labs/beam-plugin@<version> my-plugin`. Inside the generated folder run `pnpm install --frozen-lockfile` and `pnpm build`. Check that you can open the resulting archive in Beam.
4. In `tools/create-beam-plugin-wrapper/package.json`, set the exact dependency to the verified version and bump the wrapper version. From that folder run `npm pack` and publish the wrapper tarball as a maintainer of `create-beam-plugin`.
5. In a separate directory, run `pnpm create beam-plugin@<wrapper-version> my-plugin`. Compare the starter files with those from step 3. Use explicit versions to avoid reusing a cached generator.

Changes to these tools do not publish catalog plugins or trigger a new Beam desktop release.
