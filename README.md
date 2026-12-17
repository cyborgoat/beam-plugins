# Beam plugins

Build downloadable plugins for [Beam](https://beam.x21labs.com) with Node.js 24 or later and pnpm 12.28.0. You can clone this repository anywhere. The build pulls [`@x21labs/beam-plugin-sdk`](https://www.npmjs.com/package/@x21labs/beam-plugin-sdk) from npm. You only need the installed app to run the result.

## Build and install a plugin

```sh
git clone https://github.com/x21labs/beam-plugins.git
cd beam-plugins
pnpm install --frozen-lockfile
pnpm build todo
```

1. Open the installed Beam app and choose **Settings → Plugins → Install from File…**.
2. Select **`plugins/todo/todo.beam-plugin`** and review the requested permissions.
3. Search for `todo` to try it. After editing the source, rebuild and reinstall the file. You can reuse the same version during local development.

The build validates the manifest, checks TypeScript, and bundles the worker and SDK into `dist/index.js`. Share the generated `.beam-plugin` file. It contains the manifest, compiled worker, and any declared showcase and previews. Users can install it without Node.js, a development server, or a Beam source checkout.

| Command from the repository root | Result |
| --- | --- |
| `pnpm build <folder>` | Build one plugin into `plugins/<folder>/<id>.beam-plugin` |
| `pnpm build` | Build every catalog plugin |
| `pnpm typecheck` | Check types across the catalog |
| `pnpm test` | Run the plugin unit tests |

You can also run `pnpm build` inside an individual plugin folder after installing dependencies at the root.

## Write your own plugin

Follow the [step-by-step authoring guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#write-your-first-command) to add a command, declare permissions, handle events, and test your archive. Keep each catalog plugin’s source, manifest, user instructions and optional previews together in [plugins](plugins).

For a project outside the catalog, copy [Tally](examples/tally/README.md) for persistent state and confirmation actions or [Reader](examples/reader/README.md) for formatted text. Each example has its own lockfile and builds from its own folder.

## SDK upgrades

The workspace and both examples pin the SDK independently. The SDK version follows the Beam release that introduced a change. Keep the manifest’s `apiVersion` at 1 for the current worker protocol.

To adopt a new SDK, run `pnpm add -Dw --save-exact @x21labs/beam-plugin-sdk@<version>` at the root. For each example you want to update, run `pnpm add -D --save-exact @x21labs/beam-plugin-sdk@<version>` inside its folder. Replace `<version>` with the published version. Rebuild, test in Beam and commit the updated manifests and lockfiles. Keep generated archives out of Git.

## Publishing

Bump the manifest version for each release. Beam offers an update when the published version is newer than the installed version.

A push or merge changing `plugins/**` on [x21labs/beam-plugins](https://github.com/x21labs/beam-plugins) `main` starts [Publish Beam plugins](https://github.com/x21labs/beam-plugins/actions/workflows/publish-plugins.yml). For a fork checkout with the organization repository configured as `upstream`, use `git push upstream main`. Fork pushes, pull requests, and changes confined to `examples/` do not publish.

A successful request starts [Deploy Beam website](https://github.com/x21labs/beam/actions/workflows/website.yml). Check that run for the build and Cloudflare deployment result. It reads the latest plugin sources from `main`, so adding or removing a plugin also updates the directory, pages, previews, and downloads. To retry, run **Publish Beam plugins** manually on `main`.

### Maintainer setup for automatic publishing

Create a fine-grained GitHub token owned by `x21labs` with access only to `x21labs/beam` and **Actions → Read and write**. Store it as the [Actions repository secret](https://github.com/x21labs/beam-plugins/settings/secrets/actions) `BEAM_WEBSITE_DISPATCH_TOKEN` in `x21labs/beam-plugins`. Replace it before it expires. The Beam website workflow handles Cloudflare credentials.
