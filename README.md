# Beam plugins

Downloadable plugins for [Beam](https://github.com/x21labs/beam) live in [plugins](plugins). Each package owns its manifest, worker, documentation, and previews. The [standalone examples](examples) have separate builds and stay out of the catalog.

## Development

Use Node.js 24 or later and pnpm 12.28.0. Check out the repositories in this layout so the SDK links and build commands resolve.

```text
workspace/
  beam/
  x21labs/
    beam-plugins/
```

From this repository, run the following commands.

```sh
pnpm --dir ../../beam install --frozen-lockfile
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

The build type-checks the packages and uses Beam’s manifest validator, SDK, and worker bundler to write each `plugins/<folder>/dist/index.js`. Run `pnpm --dir ../../beam --filter @x21labs/beam-site dev` to generate the [local catalog](http://localhost:3000/plugins) and installable archives. Start `pnpm --dir ../../beam tauri dev` in another terminal for local installation.

## Examples

Follow [Tally](examples/tally/README.md) or [Reader](examples/reader/README.md) to build a standalone package. See the [plugin developer guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md) for the SDK and installer.

## Publishing

Bump the manifest version for each release. Beam offers an update when the published version is newer than the installed version.

A push or merge changing `plugins/**` on [x21labs/beam-plugins](https://github.com/x21labs/beam-plugins) `main` starts [Publish Beam plugins](https://github.com/x21labs/beam-plugins/actions/workflows/publish-plugins.yml). For a fork checkout with the organization repository configured as `upstream`, use `git push upstream main`. Fork pushes, pull requests, and changes confined to `examples/` do not publish.

A successful request starts [Deploy Beam website](https://github.com/x21labs/beam/actions/workflows/website.yml). Check that run for the build and Cloudflare deployment result. It reads the latest plugin sources from `main`, so adding or removing a plugin also updates the directory, pages, previews, and downloads. To retry, run **Publish Beam plugins** manually on `main`.

### One-time setup

Create a fine-grained GitHub token owned by `x21labs` with access only to `x21labs/beam` and **Actions → Read and write**. Store it as the [Actions repository secret](https://github.com/x21labs/beam-plugins/settings/secrets/actions) `BEAM_WEBSITE_DISPATCH_TOKEN` in `x21labs/beam-plugins`. Replace it before it expires. The Beam website workflow handles Cloudflare credentials.
