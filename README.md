# Beam plugins

Build a plugin anywhere with Node.js 24 or later and pnpm 12.28.0. You only need [Beam](https://beam.x21labs.com) installed to run it. The project gets the [SDK](https://www.npmjs.com/package/@x21labs/beam-plugin-sdk) from npm.

## Create a plugin

Run the following commands in a directory where you keep your projects. [@x21labs/create-beam-plugin](tools/create-beam-plugin) creates a standalone project without cloning this repository.

```sh
pnpm create @x21labs/beam-plugin my-plugin
cd my-plugin
pnpm install --frozen-lockfile
pnpm build
```

The short command `pnpm create beam-plugin my-plugin` uses the [compatibility wrapper](tools/create-beam-plugin-wrapper) to run the same generator.

In Beam, open **Settings → Plugins → Install from File…** and choose **`my-plugin.beam-plugin`**. Type `my-plugin Ada`, open **My Plugin Greeting**, and press Enter to toggle uppercase. Edit `src/index.ts`, rebuild, and reinstall to see your changes.

Follow the [developer guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#write-your-first-command) to learn how commands run, add permissions and troubleshoot issues. The standalone examples [Tally](examples/tally/README.md) and [Reader](examples/reader/README.md) show persistent state, confirmations, and formatted text.

## Choose a view

Open a screenshot to enlarge it. The code links show how one plugin uses all three views.

| Browse items | Collect input | Show a result |
| --- | --- | --- |
| ![Tasks grouped by date in a list](plugins/todo/previews/list.webp) | ![Form with title, notes and due date](plugins/todo/previews/add.webp) | ![Task details and metadata](plugins/todo/previews/detail.webp) |
| [ListView](plugins/todo/src/views/list.ts) groups rows and exposes actions. | [FormView](plugins/todo/src/views/form.ts) validates fields and submits changes. | [DetailView](plugins/todo/src/views/detail.ts) displays text and metadata. |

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

## Submit a plugin

You can share a `.beam-plugin` file directly. For a public catalog listing, submit a pull request to [x21labs/beam-plugins](https://github.com/x21labs/beam-plugins).

1. Fork this repository, clone your fork and create a branch. Run `pnpm install --frozen-lockfile` at its root.
2. Create `plugins/<id>/`. Copy your standalone project's `manifest.json`, `src/`, and README there. Include any declared `showcase.json` and `previews/`. Document a sample query, shortcuts, permissions, and what data the plugin stores.
3. Use the catalog [package.json](plugins/todo/package.json) and [tsconfig.json](plugins/todo/tsconfig.json) as templates. Give the package a unique name and match its version to the manifest. Keep the shared build script. The workspace supplies the SDK and packager, so leave the standalone build configuration, lockfile and generated files out of the plugin folder.
4. Run `pnpm install` at the root to update the workspace lockfile. Run `pnpm build <id>` and `pnpm test`. Install the new archive in Beam and try the documented query, empty input and any actions that change data.
5. Commit the plugin folder and updated root lockfile. Push to your fork and open a pull request against `x21labs/beam-plugins:main`. Include the test steps and a screenshot of the result. For updates, keep the existing ID and bump the manifest version.

The [publishing guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#publishing-previews-and-configuring-a-registry) covers optional catalog screenshots. The website updates after the pull request merges.

## SDK upgrades

The workspace and both examples pin the SDK independently. The SDK version follows the Beam release that introduced a change. Keep the manifest’s `apiVersion` at 1 for the current worker protocol.

To adopt a new SDK, run `pnpm add -Dw --save-exact @x21labs/beam-plugin-sdk@<version>` at the root. For each example you want to update, run `pnpm add -D --save-exact @x21labs/beam-plugin-sdk@<version>` inside its folder. Replace `<version>` with the published version. Rebuild, test in Beam and commit the updated manifests and lockfiles. Keep generated archives out of Git.

## Publishing

Bump the manifest version for each release. Beam offers an update when the published version is newer than the installed version.

A push or merge changing `plugins/**` on [x21labs/beam-plugins](https://github.com/x21labs/beam-plugins) `main` starts [Publish Beam plugins](https://github.com/x21labs/beam-plugins/actions/workflows/publish-plugins.yml). For a fork checkout with the organization repository configured as `upstream`, use `git push upstream main`. Fork pushes, pull requests, and changes confined to `examples/` do not publish.

A successful request starts [Deploy Beam website](https://github.com/x21labs/beam/actions/workflows/website.yml). Check that run for the build and Cloudflare deployment result. It reads the latest plugin sources from `main`, so adding or removing a plugin also updates the directory, pages, previews, and downloads. To retry, run **Publish Beam plugins** manually on `main`.

### Maintainer setup for automatic publishing

Create a fine-grained GitHub token owned by `x21labs` with access only to `x21labs/beam` and **Actions → Read and write**. Store it as the [Actions repository secret](https://github.com/x21labs/beam-plugins/settings/secrets/actions) `BEAM_WEBSITE_DISPATCH_TOKEN` in `x21labs/beam-plugins`. Replace it before it expires. The Beam website workflow handles Cloudflare credentials.
