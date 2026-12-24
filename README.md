# Beam plugins

This repository contains the TypeScript plugins for [Beam](https://beam.x21labs.com), an open-source keyboard launcher for macOS and Windows. [Browse the catalog](https://beam.x21labs.com/plugins) to install a plugin or [watch how to find one in Beam](https://beam.x21labs.com/examples/plugins.mp4).

<p align="center">
  <a href="https://beam.x21labs.com/examples/editor.mp4">
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcset="https://beam.x21labs.com/examples/editor-poster.webp">
      <img src="docs/media/quick-notes.gif" width="680" alt="A writer opens a third Quick Notes tab, enters a print quantity and returns to the launch checklist.">
    </picture>
  </a>
</p>

[Watch Quick Notes in 6 seconds](https://beam.x21labs.com/examples/editor.mp4) · [Explore the editor source](plugins/quick-notes/src/index.ts)

[Create a plugin](#create-a-plugin) · [Try the examples](#try-the-examples) · [Build a catalog plugin](#build-and-install-a-plugin) · [Submit a plugin](#submit-a-plugin)

See the [future plugin memo](FUTURE_PLUGINS.md) for proposed workflows and SDK work.

## Create a plugin

Use Node.js 24 or later and pnpm 12.28.0. The project gets the [SDK](https://www.npmjs.com/package/@x21labs/beam-plugin-sdk) from npm. Install Beam to run the plugin.

Run the following commands in a directory where you keep your projects. [@x21labs/create-beam-plugin](tools/create-beam-plugin) creates a standalone project without cloning this repository.

```sh
pnpm create @x21labs/beam-plugin my-plugin
cd my-plugin
pnpm install --frozen-lockfile
pnpm build
```

The short command `pnpm create beam-plugin my-plugin` uses the [compatibility wrapper](tools/create-beam-plugin-wrapper) to run the same generator.

In Beam, open **Settings → Plugins → Install from File…** and choose **`my-plugin.beam-plugin`**. Type `my-plugin Ada`, open **My Plugin Greeting**, and press Enter to toggle uppercase. Edit `src/index.ts`, rebuild, and reinstall to see your changes.

Follow the [developer guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#write-your-first-command) to learn how commands run, add permissions and troubleshoot issues.

## List preferences and Quick AI

Todos, Quick Notes and Snippets remember the last filter you chose. Change the sort order in each plugin’s settings. Todos also remembers **Show Completed**. Search terms last only for the current session.

Type `@current` in the Quick AI sidebar to reference a saved task or note. Beam shares its ID and saved title when you send. Review proposed changes before applying them. The chat can undo its latest reversible changes while the session stays open.

## Try the examples

Start with **Views**. Try **View Lab** for the newer views, **Tally** for storage or **Reader** for navigation.

| Example | What you’ll learn | Permissions |
| --- | --- | --- |
| [Views](examples/views/README.md) | Handle events in a searchable list, a form and a detail view | None |
| [View Lab](examples/view-lab/README.md) | Build six offline commands using Chat, Transform, Grid, Calendar and Table | None |
| [Tally](examples/tally/README.md) | Save state between sessions, read preferences and confirm a reset | `storage` |
| [Reader](examples/reader/README.md) | Render Markdown and code, switch screens and recover from an error | None |

From the root of this repository, build Views in its own folder.

```sh
cd examples/views
pnpm install --frozen-lockfile
pnpm build
```

In Beam, choose **Settings → Plugins → Install from File…** and select **views.beam-plugin**. Search for any command below. Each starts with fresh data.

## Choose a view

| Command | Source | Try it |
| --- | --- | --- |
| List Demo | [list.ts](examples/views/src/list.ts) | Search, filter and save a row |
| Form Demo | [form.ts](examples/views/src/form.ts) | Validate a title and preview the result |
| Detail Demo | [detail.ts](examples/views/src/detail.ts) | Expand a summary into Markdown |

The [examples index](examples/README.md) includes the archive name and installation steps for each project. Each example builds independently and stays out of the public catalog.

To run the six [View Lab demos](examples/view-lab/README.md), follow the same build steps in `examples/view-lab` and install `view-lab.beam-plugin`. Search for **View Lab** by name or type `vl`.

The SDK includes five [workspace views](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#workspace-views-and-controls).

| View | Use it for |
| --- | --- |
| Chat | A conversation with a composer and optional streaming replies |
| Transform | Editable input and a result, with separate source and target selectors for translation |
| Grid | Browsing visual items such as colors or images |
| Calendar | A date picker with an agenda for the selected day |
| Table | Sorting and paging through comparable rows |

For a larger working example, open a screenshot or follow the source links below.

| Browse items | Collect input | Show a result |
| --- | --- | --- |
| ![Tasks grouped by date in a list](plugins/todo/previews/list.webp) | ![Form with title, notes and due date](plugins/todo/previews/add.webp) | ![Markdown note and metadata](plugins/quick-notes/previews/preview.webp) |
| [ListView](plugins/todo/src/views/list.ts) groups rows and exposes actions. | [FormView](plugins/todo/src/views/form.ts) validates fields and submits changes. | [DetailView](plugins/quick-notes/src/index.ts) displays Markdown and metadata. |

## Build and install a plugin

Install [Beam 0.1.17 or later](https://github.com/x21labs/beam/releases/latest) before updating [Todos](plugins/todo), [Quick Notes](plugins/quick-notes), [Passwords](plugins/passwords) or [Color Picker](plugins/color-picker). These plugins use Beam’s calendar agendas, draft recovery, password generator and screen sampler.

| [![Color Picker](plugins/color-picker/icon.webp)](plugins/color-picker) | [![Passwords](plugins/passwords/icon.webp)](plugins/passwords) | [![Quick Notes](plugins/quick-notes/icon.webp)](plugins/quick-notes) | [![Snippets](plugins/snippets/icon.webp)](plugins/snippets) | [![Todos](plugins/todo/icon.webp)](plugins/todo) | [![Units](plugins/unit-converter/icon.webp)](plugins/unit-converter) |
| :---: | :---: | :---: | :---: | :---: | :---: |
| [Color Picker](plugins/color-picker) | [Passwords](plugins/passwords) | [Quick Notes](plugins/quick-notes) | [Snippets](plugins/snippets) | [Todos](plugins/todo) | [Units](plugins/unit-converter) |

```sh
git clone https://github.com/x21labs/beam-plugins.git
cd beam-plugins
pnpm install --frozen-lockfile
pnpm build todo
```

1. Open the installed Beam app and choose **Settings → Plugins → Install from File…**.
2. Select **`plugins/todo/todo.beam-plugin`** to install it after validation.
3. Search for **List Todo Items** to try it. Type `td` to see the [Todos shortcuts](plugins/todo/README.md#launcher-commands). After editing the source, rebuild and reinstall the file. You can reuse the same version during local development.

The build validates the manifest, checks TypeScript, and bundles the worker and SDK into `dist/index.js`. Share the generated `.beam-plugin` file. It contains the manifest, compiled worker, and any declared showcase and previews. Users can install it without Node.js, a development server, or a Beam source checkout.

| Command from the repository root | Result |
| --- | --- |
| `pnpm build <folder>` | Build one plugin into `plugins/<folder>/<id>.beam-plugin` |
| `pnpm build` | Build every catalog plugin |
| `pnpm typecheck` | Check types across the catalog |
| `pnpm test` | Run the plugin unit tests |

You can also run `pnpm build` inside an individual plugin folder after installing dependencies at the root.

## Aliases and keyboard shortcuts

Active plugin prefixes, command aliases and enabled Quicklinks share a case-insensitive namespace. Start each alias or subcommand with an ASCII letter and use at most 32 letters, digits, underscores or hyphens. Subcommands are unique within their group. Disabling a plugin or Quicklink releases its alias. If another item takes it, edit one of the aliases before enabling it again.

For actions, set `keybinding` explicitly using SDK `shortcuts` or a custom binding. The `shortcut` array only displays a hint. Enter runs the primary action.

## Move a plugin to grouped aliases

Use a group when a short prefix should list related commands. Keep a single command alias when users can pass text directly to the same action every time.

1. Keep the existing plugin ID, command IDs and worker handlers. Remove the individual `commands[].alias` values. Declare one `aliasGroup` in the manifest, with a prefix in `alias` and an array of names for each command ID in `subcommands`. See the [Todos manifest](plugins/todo/manifest.json).
2. Pick short action names that make sense under the prefix. Beam groups synonyms on a single row. Put the preferred spelling first. Only the text after a complete subcommand reaches `ctx.argument`.
3. Update the package README, previews and `showcase.json` examples. Include the full shortcut in each showcase input. For `searchExample`, keep the command ID and supply only the sample argument.
4. Run `pnpm build <folder>` and install the archive from a file in Beam. Try the prefix alone, a partial match, each synonym and an unknown word. Edit the prefix in **Commands** and check the Overview examples again.
5. Before merging a changed package to `main`, bump its version in both `manifest.json` and `package.json`, then rebuild. Keep `apiVersion` at 1.

See the [Beam migration guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#migrate-an-existing-plugin) for the manifest rules.

## Submit a plugin

You can share a `.beam-plugin` file directly. For a public catalog listing, submit a pull request to [x21labs/beam-plugins](https://github.com/x21labs/beam-plugins).

1. Fork this repository, clone your fork and create a branch. Run `pnpm install --frozen-lockfile` at its root.
2. Create `plugins/<id>/`. Copy your standalone project's `manifest.json`, `src/`, and README there. Include any declared `showcase.json` and `previews/`. Document a sample query, shortcuts, permissions, and what data the plugin stores.
3. Use the catalog [package.json](plugins/todo/package.json) and [tsconfig.json](plugins/todo/tsconfig.json) as templates. Give the package a unique name and match its version to the manifest. Keep the shared build script. The workspace supplies the SDK and packager, so leave the standalone build configuration, lockfile and generated files out of the plugin folder.
4. Run `pnpm install` at the root to update the workspace lockfile. Run `pnpm build <id>` and `pnpm test`. Install the new archive in Beam and try the documented query, empty input and any actions that change data.
5. Commit the plugin folder and updated root lockfile. Push to your fork and open a pull request against `x21labs/beam-plugins:main`. Include the test steps and a screenshot of the result. For updates, keep the existing ID and bump the manifest version.

The [publishing guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#publishing-previews-and-configuring-a-registry) covers optional catalog screenshots. The website updates after the pull request merges.

### Catalog icons

Place an optional static 128×128 `icon.webp` beside `manifest.json`. Keep it under 24 KiB and check that its shape reads at 18 px. The catalog plugins include editable `icon.svg` sources. Export the WebP again after editing the SVG.

For artwork that travels with the plugin, declare `"iconFile": "icon.webp"` in the manifest. Beam validates the image and uses it for local installs, including same-version reinstalls. Embedded icon changes affect the archive checksum and require a version increase for published plugins. Without this field, the catalog publishes the WebP separately and artwork changes leave the archive untouched. Keep a built-in `icon` name as a fallback.

## SDK upgrades

The workspace, examples and starter share one exact SDK version. Keep manifest `apiVersion` at 1. Each catalog worker bundles the SDK, so a dependency upgrade also increments each catalog package’s patch version.

[Update Beam SDK](.github/workflows/update-sdk.yml) checks npm daily at 04:27 UTC or on manual dispatch. When a new stable SDK has a matching desktop release, the job compares the installed runtime and types with the tagged Beam build. It verifies all consumers before pushing an `automation/sdk-<version>` branch. Use the review link in the job summary if Actions cannot open a pull request. Review before merging. Merging to main triggers the normal catalog deployment.

To prepare an upgrade locally, run these commands from the repository root. Substitute the published SDK version.

```sh
pnpm install --frozen-lockfile
node tools/sync-sdk.mjs 0.1.3
pnpm install --frozen-lockfile
node tools/verify-sdk.mjs
```

The sync script updates exact dependencies, lockfiles and release-age exceptions together. Run `node tools/sync-sdk.mjs --check` to check pins without making changes. Pass the matching Beam checkout’s built `packages/plugin-sdk/dist` directory to `verify-sdk.mjs` to compare the published payload. Verification builds the catalog, standalone examples and a fresh CLI starter and runs their tests. Keep generated archives out of Git. Publish the CLI packages separately using the [generator checklist](tools/README.md).

## Publishing

Use a semantic version such as `1.0.1` in the manifest and package. Production rejects a changed archive at an existing version and any downgrade. An identical rebuild or a README-only edit needs no bump. To roll back, restore the last good code with a higher version. Local file installs still allow the same version.

A push or merge changing `plugins/**`, build scripts, root dependencies, TypeScript configuration, workspace settings or the lockfile on [x21labs/beam-plugins](https://github.com/x21labs/beam-plugins) `main` starts [Publish Beam plugins](https://github.com/x21labs/beam-plugins/actions/workflows/publish-plugins.yml). For a fork checkout with the organization repository configured as `upstream`, use `git push upstream main`. Fork pushes, pull requests, and changes confined to `examples/` do not publish.

A successful request starts [Deploy Beam website](https://github.com/x21labs/beam/actions/workflows/website.yml). Check that run for the build and Cloudflare deployment result. An isolated job builds the latest upstream `main` with this repository’s lockfile. The site validates and distributes those exact archives. Check the [catalog](https://beam.x21labs.com/plugins/catalog.json) for the plugin commit under `revision` and each archive’s `sha256`. To retry, run **Publish Beam plugins** manually on `main`.

### Maintainer setup for automatic publishing

Create a fine-grained GitHub token owned by `x21labs` with access only to `x21labs/beam` and **Actions → Read and write**. Store it as the [Actions repository secret](https://github.com/x21labs/beam-plugins/settings/secrets/actions) `BEAM_WEBSITE_DISPATCH_TOKEN` in `x21labs/beam-plugins`. Replace it before it expires. The Beam website workflow handles Cloudflare credentials.

## AI Chat integrations

Beam 0.1.10 includes [AI Chat](https://beam.x21labs.com/docs/ai-chat). The [legacy chat worker](plugins/ai-chat) remains at 0.0.2 for older installations.

[Todos](plugins/todo) and [Quick Notes](plugins/quick-notes) provide optional tools. Enable **Allow agent tool calls** in **Settings → AI → Tools**. Both plugins continue to work independently when tools are off.

Register tools through the SDK’s `definePlugin({ tools, commands })`. The catalog pins SDK 0.1.17, which forwards structured reviews but predates the review helpers. Both integrations share the compatibility copy in `shared/review.ts`. When the pinned SDK exports `toolReview`, switch those imports to the SDK and remove the compatibility file.
