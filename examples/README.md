# Learn to build Beam plugins

Start with **Views** to learn how a command responds to input. Explore five more view types in **View Lab**, save data with **Tally** or switch screens with **Reader**. Each example runs independently.

| Example | What to try | Permission | Output |
| --- | --- | --- | --- |
| [Navigation](navigation/README.md) | Search a virtual sidebar | None | `navigation.beam-plugin` |
| [Workspace](workspace/README.md) | Browse text and JSON files | `workspace:read` | `workspace.beam-plugin` |
| [Views](views/README.md) | Search a list, validate a form and expand a detail | None | `views.beam-plugin` |
| [View Lab](view-lab/README.md) | Simulate chat, translate sample phrases, transform text and explore a grid, calendar and table | None | `view-lab.beam-plugin` |
| [Tally](tally/README.md) | Save a count, change a preference and confirm a reset | `storage` | `tally.beam-plugin` |
| [Reader](reader/README.md) | Switch between Markdown, code and a settings form, then retry a failed load | None | `reader.beam-plugin` |

## Build and install one example

Install [Beam](https://beam.x21labs.com), Node.js 24 or later and pnpm 12.28.0. From the root of this checkout, run

```sh
cd examples/views
pnpm install --frozen-lockfile
pnpm build
```

For another example, use its directory name. Navigation and Workspace require Beam 0.2.3 or later. Each folder has its own lockfile and uses the published SDK. You can also copy a folder anywhere and run the last two commands there.

In Beam, choose **Settings → Plugins → Install from File…** and select the archive from that folder. For Views, search for **List Demo**, **Form Demo** or **Detail Demo**. The [walkthrough](views/README.md) explains what to expect in each command.

## Make a change

Open `manifest.json` to find the command IDs, then locate their handlers in `src/index.ts`. Edit a label or action, run `pnpm build` again and reinstall the archive. You can reuse its version while testing locally.

The repository’s root build packages the public catalog under `plugins/`. These examples stay outside the catalog. To create your own project, follow [Create a plugin](../README.md#create-a-plugin) and the [Beam developer guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md).
