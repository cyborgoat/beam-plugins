# Todos

In **Settings**, set the default list, priority and due date for new tasks. Choose how to order tasks within each date group by due date, title or newest first. Existing deadlines stay unchanged.

The panel fits its content and scrolls when it reaches its height limit. Drag the grip in the center of the footer to choose a height. Double-click it to restore automatic sizing.

## Launcher commands

Todos 0.0.3 uses `td` to list commands on Beam builds with grouped aliases. If you previously used `td Buy milk`, use `td new Buy milk` instead.

On Beam 0.1.0, search for **Add Todo** or **List Todo Items** by name. You can still assign an individual alias in that version’s plugin settings.

| Launcher input | Action |
| --- | --- |
| `td` | Show available Todo commands |
| `td new` | Open **Add Todo** |
| `td new Buy milk` | Start a task titled “Buy milk” |
| `td list` or `td show` | Open **List Todo Items** |
| `td list groceries` or `td show groceries` | Search your tasks for “groceries” |

Use **Settings → Plugins → Todos → Commands** to change the main alias or edit the comma-separated subcommands. To create a task, include `new` before the title. Unrecognized text after `td` never becomes a task title.

## Working with tasks

Beam asks before discarding changes when you use Back, Esc or Cancel. Restoring the original values clears that prompt.

In **Todos**, click a row to select it or double-click it to open details. The checkbox toggles completion. Completed tasks move to **Completed** by default, and **All Tasks → Show Completed** controls their visibility. Enter opens details by default and follows any saved **Primary Enter action** preference.

| Shortcut in Todos | Action |
| --- | --- |
| Enter on task details | Edit task |
| ⌘N / Ctrl+N | Add todo |
| ⌘E / Ctrl+E | Edit task |
| ⌘C / Ctrl+C | Copy task title when no text is selected |
| ⌘S / Ctrl+S | Save a new or edited task |
| ⌘Enter / Ctrl+Enter | Toggle completion in the list or details, or save a form |
| ⌘⌫ / Delete | Open delete confirmation from the list or task details |
| Esc | Dismiss a popup or return to the previous screen |

With text in the search field, deletion edits the query. Use Actions to delete a task while keeping the query. The delete dialog names the task and starts on **Cancel**. Returning to the list restores the query, filter, and selected task. If the selected task leaves the visible results, the highlight moves to the nearest row.
