# Todos

Open **Today** to see overdue tasks followed by today's tasks. **Upcoming** groups tasks from the selected day onward. Select a date before adding a task to use it as the due date. The Today button on the calendar returns to the current date.

A blue dot marks each day with tasks. The shade changes at 3 and 6 tasks. Hover over a date or move to it with the arrow keys to see the exact count.

A due date takes precedence over a reminder. A task with only a reminder appears on its reminder day. Choose **All Tasks** to see undated tasks too. Launcher searches open All Tasks. Use the upper-right filter to narrow any view by list, priority or tag.

In **Settings**, set the default priority and due date for new tasks. Choose how to order tasks within each date group by due date, title or newest first. Existing deadlines stay unchanged.

The panel fits its content up to 820 px or the available screen height, then scrolls. Drag the grip in the center of the footer to choose a height. Double-click it to restore automatic sizing.

## Launcher commands

| Launcher input | Action |
| --- | --- |
| `todo` or `todos` | Open **Todos**. Search for **List Todo Items** to find the same command by title. |
| `td` | Show available Todo commands |
| `td new` | Open **Add Todo** |
| `td new Buy milk` | Start a task titled “Buy milk” |
| `td list` or `td show` | Open **List Todo Items** |
| `td list groceries` or `td show groceries` | Search your tasks for “groceries” |

Use **Settings → Plugins → Todos → Commands** to change the main alias or edit the comma-separated subcommands. To create a task, include `new` before the title. Unrecognized text after `td` never becomes a task title.

## Today on your desktop

Open **Settings → Widgets**, expand **Todos** and switch on **Today**. Expand **Today** to choose a size or reset the position. Pin the widget to keep it above apps, or hide it with the minus button. Search for **Toggle Today Widget** or **Toggle Always on Top**, or open **Actions** in Todos or on its launcher results. Hiding remembers your position, size and pin.

In Beam 0.1.22, the widget is under **Settings → Plugins → Todos → Settings → Desktop Widgets**. Small shows three open tasks and Medium shows five. Overdue tasks come first, followed by tasks due today, across all lists. Tasks with only a reminder use the reminder date. Choose **Add task** to start a task due today or **View all** to open Today. Click a title to edit, or the circle to complete. Tasks with unfinished subtasks ask for confirmation. Recurring tasks advance just as they do in the launcher.

## Manage lists

In **Add Todo** or **Edit Todo**, open **List → New List…**. Enter a name and choose **Create List**. The new list is saved and selected in your draft. Save the task to apply the assignment.

From the task list, **All Lists → New List…** creates a list and filters to it. Choose **All Lists → Manage Lists…** to manage Inbox, Work, Personal and your own lists. In Manage Lists, use **New List** (⌘N / Ctrl+N) to create another list. Press Enter on a list to rename it. The number beside each list includes completed tasks.

Choose **Actions → Set as Default** to set the list for new tasks. If you add a task while filtering by a specific list, that list is preselected instead. On first launch, Todos imports the **Initial default list** setting and any lists used by existing tasks. After that, change the default in **Manage Lists**.

**Delete List** asks for confirmation and moves all tasks, including completed ones, to the default list. To delete the default list, set another list as the default first.

## Dates and tags

**Today** and **Tomorrow** take priority. **This Week** includes the remaining days through Sunday. **Next Week** runs from the following Monday through Sunday. Later dates appear under **Upcoming**.

In **Add Todo** or **Edit Todo**, type a tag and press Enter or comma, or pick an existing tag. Tags ignore capitalization. A row shows the first tag and a count of any others. Hover over it to see them all.

Search with `td list #release` or combine terms like `review #release #design`. Choose a tag in **All Lists** to filter by it. New tasks inherit the active tag filter.

## Subtasks

Choose **Add subtask** in a task. Enter creates the next step and Backspace removes an empty one. Use the arrows on a row or Option/Alt with ↑ or ↓ to move it. Save the task to keep your changes. Search includes subtask titles.

The list shows completed steps next to the task, such as **2/4**. Checking every step leaves the parent open. If you complete the parent first, choose **Complete All** to finish its remaining steps too.

## Repeat a task

Choose a due date and set **Repeat** to Daily, Weekdays, Weekly, Monthly or Yearly. Leave it at Never for a one-time task. A monthly task due on January 31 moves to the last day of February, then back to March 31.

Missed dates leave just one overdue task. Completing it keeps it in Completed and creates the next future occurrence with an unchecked copy of the checklist. Reopening an older occurrence creates no additional series. Choose **Never** on the active task to stop repeating, or delete it to stop future occurrences and keep the history.

## Desktop reminders

Click the empty **Reminder** field to start one hour from now. Adjust the date or time in either order, then save. Tabbing past the field leaves it empty. You can set a reminder without a due date. Each task has one reminder. Repeating tasks keep the same time and number of calendar days before or after the due date. For example, a Friday task with a Thursday 9 AM reminder repeats with the same Thursday alert each week.

Leave Beam running in the tray. While you work, up to three reminders stay in the top-right corner, oldest first. Choose **Open task** to edit, **Snooze 10 min** to postpone just that alert, or **×** to dismiss it without completing the task. After sleep or quitting Beam, missed reminders appear when Beam runs again.

The reminders permission lets Beam show the task title, list and due date on screen. Avoid private details in those fields. Clear the reminder in the editor and save, complete the task or delete it to cancel the alert.

## Working with tasks

Beam asks before discarding changes when you use Back, Esc or Cancel. Restoring the original values clears that prompt.

In **Todos**, click a row to select it or double-click it to open **Edit Todo**. The row checkbox changes completion immediately. In **Edit Todo**, choose **Mark as Done** or **Reopen** in the footer to save your edits and change the task’s status. The editor stays open. A blue circle beside the title means **Open**. A green check means **Completed**. For a repeating task, you stay on the occurrence you completed. **Save Changes** keeps the current status and returns to the list. To delete the task, click the trash icon beside the completion button in the footer and confirm. Set priority and due date in the same editor. Completed tasks move to **Completed** by default, and **All Lists → Show Completed** controls their visibility. Enter opens the editor by default and follows any saved **Primary Enter action** preference.

| Shortcut in Todos | Action |
| --- | --- |
| Enter | Edit the selected task or toggle completion, according to your settings |
| ⌘N / Ctrl+N | Add todo |
| ⌘E / Ctrl+E | Edit task |
| ⌘C / Ctrl+C | Copy task title when no text is selected |
| ⌘S / Ctrl+S | Save a new or edited task |
| ⌘Enter / Ctrl+Enter | Complete or reopen the selected or edited task, or save a new task |
| ⌘⌫ / Delete | Open delete confirmation from the list |
| Esc | Dismiss a popup or return to the previous screen |

With text in the search field, deletion edits the query. Use Actions to delete a task while keeping the query. The delete dialog names the task. Press Enter to confirm deletion or Esc to cancel. Returning to the list restores the query, filter, and selected task. If the selected task leaves the visible results, the highlight moves to the nearest row.

### Work with multiple tasks

In Today, Upcoming or All Tasks, click a task, then ⌘-click (Ctrl-click on Windows) to add or remove individual tasks. Shift-click or Shift with ↑ or ↓ selects a range. Use ⌘A / Ctrl+A to select the current results when the search field is empty. Esc clears the selection. Checkboxes still complete individual tasks.

Open **Actions** (⌘K / Ctrl+K) to complete open tasks, reopen completed tasks, move tasks to a list, reschedule, change priority, add or remove tags, set or clear reminders for open tasks, or delete the selection. Review the named tasks before confirming deletion. Deleting an active repeating task stops its future occurrences.

**Reschedule** changes due dates and keeps existing reminder times. Choose **No Date** to clear due dates. Repeating tasks need a due date, so exclude them before clearing dates. Each batch edit saves together.

## Using Todos with Beam AI

Check the list, due date and priority in each proposal. Expand it to see reminders, repeat settings, notes, tags and subtasks. Edits show previous and proposed values for fields that change. Warnings about unfinished steps, new occurrences or cancellations stay visible when collapsed.

Type `@` in chat and choose **Todos** for a general request or **List todos**, **Add todo** or **Update todo** for a specific step. For example, select **Add todo** and type “Review the launch checklist on Friday.” Beam still shows you the proposed change before saving.

Enable **Allow agent tool calls** and **Todos** under **Settings → Beam AI → Tools**. Choose **Quick AI** or press ⌘J / Ctrl+J in Todos. Esc collapses the panel and keeps your chat available in this session. Try “Create a Launch list and add two tasks for Friday, draft release notes and test the installer.”

Try “Create a weekly Friday task with a Thursday reminder at 9 AM and subtasks for drafting and reviewing.” Review the proposed schedule and checklist before applying it. Undoing a supported change also restores the previous schedule.

Search, read, create, edit, move, complete, reopen or delete tasks. You can also create, rename and delete lists or change the default. The model can receive saved task details, including private notes. If an approved edit changes a task you’re editing, use **Save a Copy** to keep your draft. Expand proposed edits to review them and uncheck any you want to skip. Multiple task deletions proposed together have their own review. Uncheck any tasks you want to keep. Approved changes appear immediately. If a new task falls outside Today or Upcoming, the unfiltered view switches to All Tasks. Active searches and filters stay in place. Removing a list moves its tasks to the default list. Set a different default before deleting the current one.
