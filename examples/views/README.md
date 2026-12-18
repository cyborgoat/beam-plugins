# Three views in one Beam plugin

Copy this folder anywhere. Use Node.js 24 or later and pnpm 12.28.0. From this folder run

```sh
pnpm install --frozen-lockfile
pnpm build
```

Open **Beam → Settings → Plugins → Install from File…** and select **views.beam-plugin**. The example requests no permissions. Each command starts fresh. Saving a row or previewing a title only changes that command’s in-memory state.

[manifest.json](manifest.json) lists the commands. [src/index.ts](src/index.ts) connects their IDs to handlers. Each handler creates state in `init`, describes the view in `render`, and returns updated state from `onEvent`. Press Esc to leave a command.

## 1. Browse a list

Open **List Demo**. Use the arrow keys to select Treasure Island, then press Enter to mark it Saved. Search for `island`, change Genre to Classics and observe the empty state. Clear the search to find The Secret Garden.

[Read list.ts](src/list.ts). The selected row’s ID travels with the action even when filtering changes its position. Try adding a book with a unique ID.

## 2. Collect input

Open **Form Demo**. Submit an empty title using Preview to see the validation message. Enter `The Secret Garden`, choose Classics, set Favorite to Yes and submit again. The preview should read **★ The Secret Garden · Classics**.

[Read form.ts](src/form.ts). Each edit sends a `form_change` event. Submission sends `form_submit`. The Yes/No toggle is a segmented select. Try adding a minimum title length.

## 3. Present a detail

Open **Detail Demo**. Check the author and publication year. Press Enter to read more, then again to return to the summary.

[Read detail.ts](src/detail.ts). The expanded text uses Markdown when the host advertises that capability. Other hosts get plain text. Try changing the summary and adding a metadata row.

After each edit, rebuild and reinstall the file. See the [developer guide](https://github.com/x21labs/beam/blob/main/docs/plugin-developer-guide.md) for the SDK reference.

## What to try next

- Choose [Tally](../tally/README.md) to keep state after closing a command and confirm a destructive action.
- Choose [Reader](../reader/README.md) to switch between views, display formatted text and handle loading errors.
