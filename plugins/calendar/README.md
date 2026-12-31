# Calendar

Requires Beam 0.2.9 or later.

Open **Calendar** with `cal list` or `cal show`. Type `cal today` for today’s schedule. Pick a date to see the agenda from that day onward. Filter by one or more calendars. Use **Actions → Manage Calendars** to add, recolor or choose a default calendar. Move events before deleting an empty calendar.

- Use `cal new Team review` or `cal add Team review` for a timed or all-day event. For an all-day event, select the last included day. Reminders count back from 9 AM for all-day events. Keep Beam running for alerts.
- Repeat daily, weekly, monthly or yearly with an optional last date. Missing dates such as February 30 are skipped. Open an occurrence in the agenda to edit or delete that date or the entire series. Editing one date creates an independent exception. Deleting the series also deletes its exceptions.
- Search titles, locations and notes with `cal search` or `cal find`. Search results show each series once.
- Add **Today’s Agenda** or **Month** under **Settings → Widgets**. Filter each separately. The agenda shows times and calendar colors beside each event. Use the arrows to browse months, the month name to return to today and a date to open its agenda.

## Shortcuts

Use ⌘ on Mac or Ctrl on Windows. Press ⌘F / Ctrl+F to search, ⌘⇧F / Ctrl+Shift+F to filter calendars, and ⌘N / Ctrl+N for a new event. Enter opens details. Use ⌘E / Ctrl+E to edit, ⌘D / Ctrl+D to duplicate and ⌘S / Ctrl+S to save. Enter in Notes adds a line.

With an empty search, ⌘⌫ on Mac or Delete on Windows requests deletion of a single event or occurrence. To remove an entire series, choose **Delete Entire Series** in Actions and confirm.

## Import

Use `cal import` to pick an .ics file up to 2 MB. Review the event count and sample before choosing a destination. Imports skip duplicate UIDs, cancelled events and unsupported recurrence rules such as multiple weekdays, counts or separate overrides. Imported reminders are off. Times convert to local time, and repetitions follow the local clock. There is no account or sync.

## Beam AI

Enable Calendar in Beam AI to search or summarize events and find free time. Type `@calendar review` in any chat to find a saved event. In the Calendar side panel, `@` shows events closest to now. Choose **All items** to browse further or **Actions** to suggest a tool. For example, ask “When am I free tomorrow afternoon?” Enable private reads to include details such as notes. Review proposed creates, edits and deletions before applying them. Enabled tools can send results to the configured model.

## Review scheduled tasks

With both Calendar and Todos enabled for Beam AI, ask to move or copy scheduled tasks. The review uses the primary calendar and suggests an hour when a start has no end or duration. Expand a row to edit the title, local start, end, calendar, repeat, reminder and notes. Existing matches are disabled. The review flags overlaps with saved events and between proposed start and end times. It rechecks the selected times after edits. The transfer checks both saved collections again before applying the selection.
