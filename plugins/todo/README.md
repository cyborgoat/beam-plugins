# Todos

In **Settings**, set the default priority and due date for new tasks. Choose how to order tasks within each date group by due date, title or newest first. Existing deadlines stay unchanged.

The panel fits its content up to 700 px or the available screen height, then scrolls. Drag the grip in the center of the footer to choose a height. Double-click it to restore automatic sizing.

## Launcher commands

| Launcher input | Action |
| --- | --- |
| `td` | Show available Todo commands |
| `td new` | Open **Add Todo** |
| `td new Buy milk` | Start a task titled “Buy milk” |
| `td list` or `td show` | Open **List Todo Items** |
| `td list groceries` or `td show groceries` | Search your tasks for “groceries” |

Use **Settings → Plugins → Todos → Commands** to change the main alias or edit the comma-separated subcommands. To create a task, include `new` before the title. Unrecognized text after `td` never becomes a task title.

## Manage lists

Open **Todos → Actions → Manage Lists**. Start with Inbox, Work and Personal, or choose **New List** (⌘N / Ctrl+N) to create your own. Press Enter on a list to rename it. The number beside each list includes completed tasks.

Choose **Actions → Set as Default** to set the list for new tasks. If you add a task while filtering by a specific list, that list is preselected instead. On first launch, Todos imports the **Initial default list** setting and any lists used by existing tasks. After that, change the default in **Manage Lists**.

**Delete List** asks for confirmation and moves all tasks, including completed ones, to the default list. To delete the default list, set another list as the default first.

## Working with tasks

Beam asks before discarding changes when you use Back, Esc or Cancel. Restoring the original values clears that prompt.

In **Todos**, click a row to select it or double-click it to open **Edit Todo**. The checkbox toggles completion. Completed tasks move to **Completed** by default, and **All Tasks → Show Completed** controls their visibility. Enter opens the editor by default and follows any saved **Primary Enter action** preference.

| Shortcut in Todos | Action |
| --- | --- |
| Enter | Edit the selected task or toggle completion, according to your settings |
| ⌘N / Ctrl+N | Add todo |
| ⌘E / Ctrl+E | Edit task |
| ⌘C / Ctrl+C | Copy task title when no text is selected |
| ⌘S / Ctrl+S | Save a new or edited task |
| ⌘Enter / Ctrl+Enter | Toggle completion in the list or save a form |
| ⌘⌫ / Delete | Open delete confirmation from the list |
| Esc | Dismiss a popup or return to the previous screen |

With text in the search field, deletion edits the query. Use Actions to delete a task while keeping the query. The delete dialog names the task and starts on **Cancel**. Returning to the list restores the query, filter, and selected task. If the selected task leaves the visible results, the highlight moves to the nearest row.
