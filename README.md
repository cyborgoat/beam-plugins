# [![Beam Plugins](docs/media/beam-plugins-social-preview.png)](https://beam.x21labs.com/plugins)

This repository contains the TypeScript plugins for [Beam](https://beam.x21labs.com), an open-source keyboard launcher for macOS and Windows. [Browse the catalog](https://beam.x21labs.com/plugins) to install a plugin or [watch how to find one in Beam](https://beam.x21labs.com/examples/plugins.mp4).

[Create a plugin](#create-a-plugin) · [Try the examples](#try-the-examples) · [Build a catalog plugin](#build-and-install-a-plugin) · [Submit a plugin](#submit-a-plugin)

See the [future plugin memo](FUTURE_PLUGINS.md) for proposed workflows and SDK work.

## Install a plugin

Every plugin in this repository is optional. In Beam, open **Settings → Plugins**, browse the catalog and choose **Install**. Beam AI is built into the app.

Update to Beam 0.2.13 or later before updating [Notes](plugins/notes) to use vaults and keep your existing folder access. Passwords requires Beam 0.2.3 or later.

## Create a plugin

Use Node.js 24 or later and pnpm 12.28.0. The project gets the [SDK](https://www.npmjs.com/package/@x21labs/beam-plugin-sdk) from npm. Install Beam to run the plugin.

Run the following commands in a directory where you keep your projects. [@x21labs/create-beam-plugin](tools/create-beam-plugin) creates a standalone project without cloning this repository.

```sh
pnpm create @x21labs/beam-plugin my-plugin
cd my-plugin
pnpm install --frozen-lockfile
pnpm build
```

The short command `pnpm create beam-plugin my-plugin` uses the [short command package](tools/create-beam-plugin-wrapper) to run the same generator.

In Beam, open **Settings → Plugins → Install from File…** and choose **`my-plugin.beam-plugin`**. Type `my-plugin Ada`, open **My Plugin Greeting**, and press Enter to toggle uppercase. Edit `src/index.ts`, rebuild, and reinstall to see your changes.

Follow the [developer guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#write-your-first-command) to learn how commands run, add permissions and troubleshoot issues.

## Finding a plugin

[Calendar](plugins/calendar) adds a local agenda, repeating events, reminders, two widgets and optional Beam AI tools. [Screen Capture](plugins/screen-capture) offers screenshots and GIF recording. Install Beam 0.2.9 or later to use either plugin.

After installing [Todos](plugins/todos), search for `todo`, `todos`, `task` or `tasks` to open **Todos** with Enter. **Add Todo** appears with **Todos** on the right. Search for `Open Todos` to find the main command by its full title. Shortcuts such as `td new Buy milk` still go straight to a command.

Type a group such as `td`, `notes` or `cap gif` to see its commands. When several match, select one with the arrow keys or a click before pressing Enter. You can also keep typing to narrow the list. For example, `cap gif region` records a selected region and `cap screenshot display` captures a still image.

Set `primaryCommand` in the plugin manifest to the command ID that opens the plugin. Beam uses the only command by default. For a plugin with several commands, omitting the field keeps each result under its own command title. Use `alternateNames` for additional exact names such as `["Todo"]`. See the [manifest guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#manifestjson).

## List preferences

Todos, Notes and Snippets remember the last filter you chose. Set the default order in each plugin’s settings. Todos also remembers **Show Completed** and lets you select multiple groups, tags or priorities. **Sort by** changes the order within date sections. Each Todos widget keeps its own group selection and sort order. Search terms last only for the current session.

## Beam AI integrations

[Todos](plugins/todos) and [Notes](plugins/notes) work independently and offer optional tools for [Beam AI](https://beam.x21labs.com/docs/ai-chat). In **Settings → Beam AI → Tools**, enable **Allow agent tool calls** and select the integrations you want to use.

Press **⌘J** on macOS or **Ctrl+J** on Windows inside either plugin. Type `@` and choose a saved item by title, including items outside the current filter. Suggestions stay local. You can also mention integrations and actions. Expand proposed changes and skip individual edits before applying the rest. You can undo the latest supported changes while the chat session stays open.

## Try the examples

Start with **Views**. Try **View Lab** for the newer views, **Tally** for storage or **Reader** for navigation.

Use the SDK to register commands. It handles the worker handshake and acknowledges events. Leave `canGoBack` out on root screens so Beam handles Escape. On nested screens, set `canGoBack` from your navigation stack and handle `pop` to return to the previous screen.

| Example | What you’ll learn | Permissions |
| --- | --- | --- |
| [Navigation](examples/navigation/README.md) | Search a custom sidebar and select a row | None |
| [Workspace](examples/workspace/README.md) | Browse and read text and JSON files in a chosen folder | `workspace:read` |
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
| Calendar | A date picker with a single-day or multi-day agenda |
| Table | Sorting and paging through comparable rows |

For a larger working example, open a screenshot or follow the source links below.

| Browse items | Collect input | Edit a document |
| --- | --- | --- |
| ![Tasks grouped by date in a list](plugins/todos/previews/list.webp) | ![Form with title, notes and due date](plugins/todos/previews/add.webp) | ![New Markdown document with a title, group and tags](plugins/notes/previews/new.webp) |
| [ListView](plugins/todos/src/views/list.ts) groups rows and exposes actions. | [FormView](plugins/todos/src/views/form.ts) validates fields and submits changes. | [Document form](plugins/notes/src/editor.ts) uses Beam’s Markdown editor. |

### Notes editor

Click a file in the Notes sidebar to open a temporary tab. Double-click it or start editing to keep the tab open. Beam AI keeps the same conversation as you switch files. Find new notes under their intended group with a **Draft** badge until you save. Right-click a group to rename, reveal or trash it. Drag files between groups in the sidebar. The saved file moves immediately and your unsaved changes stay in the tab.

<img src="plugins/notes/previews/files.webp" width="680" alt="Notes with nested groups and a launch checklist open in the editor.">

[Explore the editor source](plugins/notes/src/index.ts)

## Build and install a plugin

Install [Beam](https://github.com/x21labs/beam/releases/latest) to run the plugins you build.

| [![Calendar](plugins/calendar/icon.webp)](plugins/calendar) | [![Color Picker](plugins/color-picker/icon.webp)](plugins/color-picker) | [![Passwords](plugins/passwords/icon.webp)](plugins/passwords) | [![Notes](plugins/notes/icon.webp)](plugins/notes) |
| :---: | :---: | :---: | :---: |
| [Calendar](plugins/calendar) | [Color Picker](plugins/color-picker) | [Passwords](plugins/passwords) | [Notes](plugins/notes) |
| [![Screen Capture](plugins/screen-capture/icon.webp)](plugins/screen-capture) | [![Snippets](plugins/snippets/icon.webp)](plugins/snippets) | [![Todos](plugins/todos/icon.webp)](plugins/todos) | [![Units](plugins/unit-converter/icon.webp)](plugins/unit-converter) |
| [Screen Capture](plugins/screen-capture) | [Snippets](plugins/snippets) | [Todos](plugins/todos) | [Units](plugins/unit-converter) |

```sh
git clone https://github.com/x21labs/beam-plugins.git
cd beam-plugins
pnpm install --frozen-lockfile
pnpm build todos
```

1. Open the installed Beam app and choose **Settings → Plugins → Install from File…**.
2. Select **`plugins/todos/todos.beam-plugin`** to install it after validation.
3. Search for **Open Todos** to try it. Type `td` to see the [Todos shortcuts](plugins/todos/README.md#launcher-commands). After editing the source, rebuild and reinstall the file. You can reuse the same version during local development.

The build validates the manifest, checks TypeScript, and bundles the worker and SDK into `dist/index.js`. Share the generated `.beam-plugin` file. It contains the manifest, compiled worker, and any declared showcase and previews. Users can install it without Node.js, a development server, or a Beam source checkout.

| Command from the repository root | Result |
| --- | --- |
| `pnpm build <folder>` | Build one plugin into `plugins/<folder>/<folder>.beam-plugin` |
| `pnpm build` | Build every catalog plugin |
| `pnpm typecheck` | Check types across the catalog |
| `pnpm test` | Run the plugin unit tests |

You can also run `pnpm build` inside an individual plugin folder after installing dependencies at the root.

## Aliases and keyboard shortcuts

Active plugin prefixes, command aliases and enabled Quicklinks share a case-insensitive namespace. Start each alias or subcommand with an ASCII letter and use at most 32 letters, digits, underscores or hyphens. Subcommands are unique within their group. Disabling a plugin or Quicklink releases its alias. If another item takes it, edit one of the aliases before enabling it again.

For actions, set `keybinding` explicitly using SDK `shortcuts` or a custom binding. The `shortcut` array only displays a hint. Enter runs the primary action.

Use [grouped aliases](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#grouped-aliases) to list related commands under one prefix. See the [Todos manifest](plugins/todos/manifest.json) for an example.

## Submit a plugin

You can share a `.beam-plugin` file directly. For a public catalog listing, submit a pull request to [x21labs/beam-plugins](https://github.com/x21labs/beam-plugins).

1. Fork this repository, clone your fork and create a branch. Run `pnpm install --frozen-lockfile` at its root.
2. Create `plugins/<id>/`. A folder may also match the lowercase plugin display name if it uses only letters, digits, underscores and hyphens. Keep the manifest ID stable across renames. Copy your standalone project's `manifest.json`, `src/`, and README there. Include any declared `showcase.json` and `previews/`. Document a sample query, shortcuts, permissions, and what data the plugin stores.
3. Use the catalog [package.json](plugins/todos/package.json) and [tsconfig.json](plugins/todos/tsconfig.json) as templates. Give the package a unique name and match its version to the manifest. Keep the shared build script. The workspace supplies the SDK and packager, so leave the standalone build configuration, lockfile and generated files out of the plugin folder.
4. Run `pnpm install` at the root to update the workspace lockfile. Run `pnpm build <folder>` and `pnpm test`. Install the new archive in Beam and try the documented query, empty input and any actions that change data.
5. Commit the plugin folder and updated root lockfile. Push to your fork and open a pull request against `x21labs/beam-plugins:main`. Include the test steps and a screenshot of the result. For updates, keep the existing ID and bump the manifest version.

The [publishing guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#publishing-previews-and-configuring-a-registry) covers optional catalog screenshots. The website updates after the pull request merges.

### Catalog icons

Place an optional static 128×128 `icon.webp` beside `manifest.json`. Keep it under 24 KiB and check that its shape reads at 18 px. The catalog plugins include editable `icon.svg` sources. Export the WebP again after editing the SVG.

For artwork that travels with the plugin, declare `"iconFile": "icon.webp"` in the manifest. Beam validates the image and uses it for local installs, including same-version reinstalls. Embedded icon changes affect the archive checksum and require a version increase for published plugins. Without this field, the catalog publishes the WebP separately and artwork changes leave the archive untouched. Keep a built-in `icon` name as a fallback.

## SDK upgrades

The [workspace](package.json), examples and [starter](tools/create-beam-plugin/template/package.json) pin the base SDK version. All catalog workers use the shared SDK. During an upgrade, the sync script builds the current and candidate archives at the same version and bumps only packages whose bytes change. Keep manifest `apiVersion` at 1.

Register tools through `definePlugin({ tools, commands })`. Use [structured review helpers](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#presenting-a-proposed-change) to describe edits for approval.

[Update Beam SDK](.github/workflows/update-sdk.yml) checks npm daily at 04:27 UTC or on manual dispatch. When a new stable SDK has a matching desktop release, the job compares the installed runtime and types with the tagged Beam build. It verifies all consumers before pushing an `automation/sdk-<version>` branch. Use the review link in the job summary if Actions cannot open a pull request. Review before merging. Merging to main triggers the normal catalog deployment.

### Verify an unreleased SDK

For changes spanning both repositories, build the candidate SDK in Beam and verify it here before publication. The following commands assume sibling checkouts.

```sh
pnpm --dir ../beam --filter @x21labs/beam-plugin-sdk build
pnpm install --frozen-lockfile
pnpm verify:candidate ../beam/packages/plugin-sdk/dist
```

The candidate command builds and tests catalog workers, examples and a generated starter in isolation. Install test archives from `dist/candidate/` in the matching Beam build. The installed packages and release pins stay unchanged.

### Update the published SDK

To prepare an upgrade locally, run these commands from the repository root. Substitute the published SDK version.

```sh
pnpm install --frozen-lockfile
node tools/sync-sdk.mjs 0.2.9
pnpm install --frozen-lockfile
node tools/verify-sdk.mjs
```

If the plugin source already uses APIs missing from the old SDK, pass `--baseline <full-commit-sha>` after the version. Use the last plugin commit that builds with the previous SDK. The script builds that commit in a temporary directory for the archive comparison and preserves version bumps already made.

The sync script updates exact dependencies, lockfiles and release-age exceptions together. Run `node tools/sync-sdk.mjs --check` to check pins without making changes. Pass the matching Beam checkout’s built `packages/plugin-sdk/dist` directory to `verify-sdk.mjs` to compare the published payload. Verification builds the catalog, standalone examples and a fresh CLI starter and runs their tests. Keep generated archives out of Git. Publish the CLI packages separately using the [generator checklist](tools/README.md).

## Publishing

Use a semantic version such as `1.0.1` in the manifest and package. Production rejects a changed archive at an existing version and any downgrade. An identical rebuild or a README-only edit needs no bump. To roll back, restore the last good code with a higher version. Local file installs still allow the same version.

A push or merge changing `plugins/**`, build scripts, root dependencies, TypeScript configuration, workspace settings or the lockfile on [x21labs/beam-plugins](https://github.com/x21labs/beam-plugins) `main` starts [Publish Beam plugins](https://github.com/x21labs/beam-plugins/actions/workflows/publish-plugins.yml). For a fork checkout with the organization repository configured as `upstream`, use `git push upstream main`. Fork pushes, pull requests, and changes confined to `examples/` do not publish.

A successful request starts [Deploy Beam website](https://github.com/x21labs/beam/actions/workflows/website.yml). Check that run for the build and Cloudflare deployment result. An isolated job builds the latest upstream `main` with this repository’s lockfile. The site validates and distributes those exact archives. Check the [catalog](https://beam.x21labs.com/plugins/catalog.json) for the plugin commit under `revision` and each archive’s `sha256`. To retry, run **Publish Beam plugins** manually on `main`.

### Maintainer setup for automatic publishing

Create a fine-grained GitHub token owned by `x21labs` with access only to `x21labs/beam` and **Actions → Read and write**. Store it as the [Actions repository secret](https://github.com/x21labs/beam-plugins/settings/secrets/actions) `BEAM_WEBSITE_DISPATCH_TOKEN` in `x21labs/beam-plugins`. Replace it before it expires. The Beam website workflow handles Cloudflare credentials.
