# Todos

Todos opens in **Today**. Overdue tasks come first, followed by today’s tasks and a **Backlog** section for open tasks without a date. Backlog tasks keep their dates unset and also appear in **All Tasks**.

In **Upcoming**, the calendar stays in place while you scroll tasks from the selected day onward. Select a date before adding a task to use it as the due date. Choose **Today** beside the month arrows to return to the current date.

A blue dot marks each day with tasks. The shade changes at 3 and 6 tasks. Hover over a date or move to it with the arrow keys to see the exact count.

A due date takes precedence over a reminder. A task with only a reminder appears on its reminder day. Task searches with `td list` or `td show` open All Tasks. Use the upper-right filter in any view to select one or more groups, tags or priorities. Tasks matching any checked option appear. Switching categories clears the previous choices. For example, selecting High priority replaces Work and Personal. Choose **Clear Filter** to start again. **Show Completed** works independently.

In **Settings**, set the default priority and due date for new tasks. **Default sort order** applies until you choose **Sort by** in the launcher or a widget. Choose Due date, Priority (highest first), Title A–Z, Newest first or Oldest first. In the launcher, each date section sorts separately. Upcoming always shows dates in chronological order.

The panel fits its content up to 820 px or the available screen height, then scrolls. Drag the grip in the center of the footer to choose a height. Double-click it to restore automatic sizing.

## Launcher commands

| Launcher input | Action |
| --- | --- |
| `todo`, `todos`, `task` or `tasks` | Open **Todos**. Search for **Open Todos** to find the same command by title. |
| `Today's Tasks` or `td today` | Open **Today** |
| `Upcoming Tasks` or `td upcoming` | Open the **Upcoming** calendar |
| `All Tasks` or `td all` | Open **All Tasks** |
| `td` | Show available Todo commands |
| `td new` or `td add` | Open **Add Todo** |
| `td new Buy milk` | Start a task titled “Buy milk” |
| `td list` or `td show` | Open **Todos** |
| `td search groceries` or `td find groceries` | Search your tasks for “groceries” |

Start typing a view name, such as `tod`, `upc` or `all t`, and choose the matching suggestion.

Use **Settings → Plugins → Todos → Commands** to change the main alias or edit the comma-separated subcommands. You can still search with `td list groceries` or `td show groceries`. To create a task, include `new` or `add` before the title. Unrecognized text after `td` never becomes a task title.

## Desktop widgets

In **Settings → Widgets**, find the **Todos** card and enable either or both widgets. Each shows open tasks. In the footer, choose **All Groups** to check one or more groups, or reset to all. Use the sort arrows to change the order. Each widget and the launcher remember their choices separately.

- **Today** shows overdue tasks and tasks due today in your selected order. Overdue tasks keep their label.
- **Upcoming** starts today and shows scheduled tasks in date order.

Both widgets show open tasks without a date or reminder after the scheduled tasks. Select **Undated** to collapse or expand that section. It starts expanded in each widget. Group filters and sorting apply to undated tasks too. Older versions of Beam show these tasks without a section heading.

Choose **+** to add a task due today. A single selected group is prefilled. Otherwise the default group is used. The **↗** arrow opens that widget’s tab, groups and sort order in the launcher for this session, leaving your regular launcher settings intact. Scroll for more tasks. Click a title to edit or the circle to complete. Tasks with unfinished subtasks ask for confirmation. Recurring tasks advance as they do in the launcher. Changes appear in both widgets.

In Beam 0.1.26 or later, turn on **Today** and **Upcoming** from the switches under **Actions → Widgets**. They connect automatically when there’s room. Click the broken chain to connect to the nearest available widget, or drag one beside the other and release when both glow. Drag either header to move both. Click the linked chain to detach one widget, or hold Option on Mac or Alt on Windows as you start dragging.

Collapse a widget to a slim bar showing the Todos icon, name and widget title. Click the bar to expand. The pin keeps a widget above other apps. Right-click a card or bar to change its size or choose **Hide Widget**. Each widget keeps its own size when connected. Hiding keeps its place in the group. Choose **Edit Widgets…** to open Settings.

Use the **…** menu for either widget in Settings to change its size or reset its position. In Beam 0.1.22, look under **Settings → Plugins → Todos → Settings → Desktop Widgets**.

## Manage groups

In **Add Todo** or **Edit Todo**, open **Group → New Group…**. Enter a name and choose **Create Group**. The new group is saved and selected in your draft. Press Enter in the title or notes to save the assignment.

From the task list, **All Groups → New Group…** creates a group and filters to it. Choose **All Groups → Manage Groups…** to manage Inbox, Work, Personal and your own groups. In Manage Groups, use **New Group** (⌘N / Ctrl+N) to create another group. Press Enter on a group to rename it. The number beside each group includes completed tasks.

Choose **Actions → Set as Default** to set the group for new tasks. If you add a task while filtering by a specific group, that group is preselected instead. On first launch, Todos imports the **Initial default group** setting and any groups used by existing tasks. After that, change the default in **Manage Groups**.

**Delete Group** asks for confirmation and moves all tasks, including completed ones, to the default group. To delete the default group, set another group as the default first.

## Dates and tags

**Today** and **Tomorrow** take priority. **This Week** includes the remaining days through Sunday. **Next Week** runs from the following Monday through Sunday. Later dates appear under **Upcoming**.

In **Add Todo** or **Edit Todo**, type a tag and press Enter or comma, or pick an existing tag. Tags ignore capitalization. A row shows the first tag and a count of any others. Hover over it to see them all.

Search with `td list #release` or combine terms like `review #release #design`. Choose a tag in **All Groups** to filter by it. New tasks inherit a single selected tag.

## Subtasks

Choose **Add subtask** in a task. Enter creates the next step and Backspace removes an empty one. Use the arrows on a row or Option/Alt with ↑ or ↓ to move it. Press Enter in the task title or notes to keep your changes. Search includes subtask titles.

The list shows completed steps next to the task, such as **2/4**. Checking every step leaves the parent open. If you complete the parent first, choose **Complete All** to finish its remaining steps too.

## Repeat a task

Choose a due date and set **Repeat** to Daily, Weekdays, Weekly, Monthly or Yearly. Leave it at Never for a one-time task. A monthly task due on January 31 moves to the last day of February, then back to March 31.

Missed dates leave just one overdue task. Completing it keeps it in Completed and creates the next future occurrence with an unchecked copy of the checklist. Reopening an older occurrence creates no additional series. Choose **Never** on the active task to stop repeating, or delete it to stop future occurrences and keep the history.

## Desktop reminders

Click the empty **Reminder** field to start one hour from now. Adjust the date or time in either order, then save. Tabbing past the field leaves it empty. You can set a reminder without a due date. Each task has one reminder. Repeating tasks keep the same time and number of calendar days before or after the due date. For example, a Friday task with a Thursday 9 AM reminder repeats with the same Thursday alert each week.

Leave Beam running in the tray. While you work, up to three reminders stay in the top-right corner, oldest first. Choose **Open task** to edit, **Snooze 10 min** to postpone just that alert, or **×** to dismiss it without completing the task. After sleep or quitting Beam, missed reminders appear when Beam runs again.

The reminders permission lets Beam show the task title, group and due date on screen. Avoid private details in those fields. Clear the reminder in the editor and save, complete the task or delete it to cancel the alert.

## Working with tasks

In Beam 0.2.8 or later, leaving an edited task, group or bulk edit lets you choose **Save**, **Discard** or **Cancel**. This also applies when Beam would hide or a widget opens another task. Save runs the usual checks. If you create a group while editing a task, Beam asks about each edited item separately. Restoring the original task values clears the prompt.

In **Todos**, click a row to select it or double-click it to open **Edit Todo**. The row checkbox changes completion immediately. In **Add Todo** or **Edit Todo**, press Enter in the title or notes to save and return to the list. **Finish Editing** keeps the current status and skips saving if nothing changed. Click the round checkbox beside the title to complete or reopen a task. Completed tasks show a filled check and a struck-through title in the editor and task list. The checkbox, **Complete** or **Reopen** in the footer, and ⌘Enter / Ctrl+Enter save pending edits and keep the editor open. Press Enter in the title or notes to return to the list.

If you press Esc, go back or click away while the launcher would hide, Beam asks about unsaved edits. **Save** keeps the changes, **Discard** leaves them behind and **Cancel** keeps the editor open. If a field is invalid or saving fails, your draft stays open.

To delete the task, click the trash icon beside the completion button in the footer and confirm. Set priority and due date in the same editor. Completed tasks move to **Completed** by default, and **All Groups → Show Completed** controls their visibility. Enter opens the editor by default and follows any saved **Primary Enter action** preference.

| Shortcut in Todos | Action |
| --- | --- |
| Enter in the list | Edit the selected task or toggle completion, according to your settings |
| Enter in the title or notes | Save and return to the list |
| Shift+Enter in notes | Insert a line break |
| ⌘F / Ctrl+F | Focus and select the search text in Today or All Tasks |
| ⌘⇧F / Ctrl+Shift+F | Open task filters |
| ⌘N / Ctrl+N | Add todo |
| ⌘E / Ctrl+E | Edit task |
| ⌘C / Ctrl+C | Copy task title when no text is selected |
| ⌘S / Ctrl+S | Save a new or edited task |
| ⌘Enter / Ctrl+Enter | Complete or reopen the selected or edited task, or save a new task |
| ⌘⌫ / Delete | Confirm deletion of the selected task or tasks with an empty search field |
| Esc | Dismiss a popup or return to the previous screen |

On Windows, use Delete or keypad Del with Num Lock off. On Mac, use ⌘⌫. These keys edit text when the search field contains a query. Use **Actions** to delete a task while keeping the query. The delete dialog names the task. Press Enter to confirm deletion or Esc to cancel. Returning to the list restores the query, filter, and selected task. If the selected task leaves the visible results, the highlight moves to the nearest row.

### Clear completed tasks

In Today, Upcoming or All Tasks, expand **Completed** to see the finished tasks in that view. The section starts collapsed. If it’s missing, enable **Show Completed** and check **All Tasks** with the search and filters cleared.

Choose **Clear all completed** beside the expanded heading and review the total before confirming. This permanently deletes completed tasks and their subtasks across all groups and dates, including tasks outside the current view. Open tasks and future occurrences of repeating tasks stay in place.

### Work with multiple tasks

In Today, Upcoming or All Tasks, click a task, then ⌘-click (Ctrl-click on Windows) to add or remove individual tasks. Shift-click or Shift with ↑ or ↓ selects a range. Use ⌘A / Ctrl+A to select the current results when the search field is empty. Esc clears the selection. Checkboxes still complete individual tasks.

Open **Actions** (⌘K / Ctrl+K) to complete open tasks, reopen completed tasks, move tasks to a group, reschedule, change priority, add or remove tags, set or clear reminders for open tasks, or delete the selection. Review the named tasks before confirming deletion. Deleting an active repeating task stops its future occurrences.

**Reschedule** changes due dates and keeps existing reminder times. Choose **No Date** to clear due dates. Repeating tasks need a due date, so exclude them before clearing dates. Each batch edit saves together.

## Using Todos with Beam AI

Check the group, due date and priority in each proposal. Expand it to see reminders, repeat settings, notes, tags and subtasks. Edits show previous and proposed values for fields that change. Warnings about unfinished steps, new occurrences or cancellations stay visible when collapsed.

Type `@todos meeting` in any Beam AI chat to find matching saved tasks. In the Todos side panel, type `@` for recently edited tasks, **All items** to browse further or **Mention Todos** for a general request. Open **Actions** for **List todos**, **Add todo** or **Update todo**. For example, select **Add todo** and type “Review the launch checklist on Friday.” Beam still shows you the proposed change before saving.

Enable **Allow agent tool calls** and **Todos** under **Settings → Beam AI → Tools**. Choose **Beam AI** or press ⌘J / Ctrl+J in Todos. Esc goes back through the picker. Press ⌘J / Ctrl+J again to collapse the panel. Type `@` to find any saved task by title or group, including completed tasks. Right-click a task in the list or calendar to see its actions. Try “Create a Launch group and add two tasks for Friday, draft release notes and test the installer.”

Try “Create a weekly Friday task with a Thursday reminder at 9 AM and subtasks for drafting and reviewing.” Review the proposed schedule and checklist before applying it. Undoing a supported change also restores the previous schedule.

Search, read, create, edit, move, complete, reopen or delete tasks. You can also create, rename and delete groups or change the default. The model can receive saved task details, including private notes. An approved change is already saved. If there are no pending edits, use **Finish Editing** or Back to return to the list without writing again. If you’re editing a different field, your draft stays open. Press Enter in the title or notes to save your edits. If you and Beam AI change the same field differently or the task is deleted, use **Save a Copy** to keep your draft. Expand proposed edits to review them and uncheck any you want to skip. Multiple task deletions proposed together have their own review. Uncheck any tasks you want to keep. Approved changes appear immediately. If a new task falls outside Today or Upcoming, the unfiltered view switches to All Tasks. Active searches and filters stay in place. Removing a group moves its tasks to the default group. Set a different default before deleting the current one.

## Move scheduled tasks with Beam AI

Enable Todos and Calendar in Beam AI Tools and ask to move all scheduled tasks to Calendar. The review scans open tasks across all groups. A matching title describes an event and gives a start time, such as “Interview 14:30” on a task with a due date. The title can also include a full date, today or tomorrow. Common English and Chinese scheduling phrases and durations such as “for 1.5 hours” are supported. Check local times before moving a task. Recognized time zone labels require clarification. Month-end and leap-day repeats start unchecked because Calendar skips missing dates. Deadlines, finished tasks and reminder times alone do not qualify. Ambiguous dates and times require an edit in Todos. Unrecognized titles may be skipped.

Select rows and expand them to edit the proposed events. Move removes only selected tasks after the events save. Copy keeps all tasks. Notes include the original group, tags, priority and checklist. Unsupported repeats and reminder offsets are marked for review and saved as text. Undo in the same chat restores both sides together if neither store changed.
