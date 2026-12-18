# View Lab

Six offline commands demonstrate Beam’s Chat, Transform, Grid, Calendar and Table views. Translator and Transform use the same split layout with different controls. The example uses the published TypeScript SDK 0.1.0, requests no permissions and keeps state only while a command is open.

## Build and install

Use Node.js 24 or later and pnpm 12.28.0. From the repository root, run

```sh
cd examples/view-lab
pnpm install --frozen-lockfile
pnpm build
```

Open **Settings → Plugins → Install from File…** in Beam and select **view-lab.beam-plugin** from this folder. This example uses the same `beam-view-lab` ID as the earlier local demo, so installing it updates that copy.

Search for **View Lab** to see all six commands on Beam 0.1.0 or later. On builds with [grouped aliases](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#grouped-aliases), type `vl` to see the shortcuts. Change the prefix or subcommand names in **Settings → Plugins → View Lab → Commands**.

## Try each command

| Command and source | Example shortcut | What to try |
| --- | --- | --- |
| [View Lab Chat](src/chat.ts) | `vl chat` | Send a message, stop the simulated reply, then choose Fast for the next one. |
| [View Lab Translator](src/translator.ts) | `vl translate Good morning` | Swap English and Simplified Chinese. Try each language menu independently. |
| [View Lab Transform](src/transform.ts) | `vl transform Hello Beam` | Edit the input and switch between upper and lower case. |
| [View Lab Grid](src/grid.ts) | `vl grid moon` | Clear the search to see all eight emoji. Select one to show its name. |
| [View Lab Calendar](src/calendar.ts) | `vl calendar` | Choose today to see three sample events, then select another date. |
| [View Lab Table](src/table.ts) | `vl table` | Sort by Count, go to the second page and select a row. |

Chat simulates a reply word by word. Translator uses a small phrasebook with **Hello** ↔ **你好**, **Thank you** ↔ **谢谢** and **Good morning** ↔ **早上好**. The synonym `vl translator` opens the same command. Calendar uses local dates and fabricated events. All three work without external services or access to personal data.

## Follow the code

1. Compare [manifest.json](manifest.json) with [src/index.ts](src/index.ts). Each command ID has one handler. Beam resolves the alias and passes the remaining input as `ctx.argument`.
2. Start with [Transform](src/transform.ts). Its handler updates state when the user types or chooses a conversion. [Translator](src/translator.ts) adds two comboboxes and a swap action between them. To add a phrase, extend the `phrases` array.
3. In [Chat](src/chat.ts), the timer updates one assistant message and calls `ctx.rerender()` between events. Stop and Back both clear the timer.
4. Grid, Calendar and Table share [selection handling](src/shared.ts). Each command checks host capabilities before returning its view. Older builds get a Detail view explaining the required update.

Run `pnpm test` in this folder to rebuild the archive and exercise its worker. Reinstall the generated file after editing. This example stays outside the public catalog.

See the [workspace view reference](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md#workspace-views-and-controls) for the full SDK contracts and [Views](../views/README.md) for List, Form and Detail examples.
