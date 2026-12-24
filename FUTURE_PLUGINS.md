# Future Beam plugins

This is a design backlog for the plugin catalog. Order reflects suggested implementation priority. Estimates include host work on both macOS and Windows.

## 1. Clipboard History · Large

Find an earlier copy by typing a few words, pin a favorite, then copy again or paste as plain text. Start with text only.

- Add explicit opt-in clipboard observation, bounded retention, pause and clear controls. Exclude Beam temporary copies at the source, including passwords and recovery tokens. Never expose clipboard history to AI by default.
- Evaluate macOS pasteboard privacy and Windows clipboard notifications separately. Keep automatic paste optional because it can require broader OS access.

## 2. Developer Tools · Small

Format JSON, convert timestamps, generate UUIDs and encode or decode URLs and Base64. Start with searchable commands and the SDK transform view.

- Use local worker APIs and explicit clipboard actions on both platforms. Report malformed input in place. Avoid saving pasted content or logging it.

## 3. Focus · Medium

Start a focus interval, take a timed break and optionally link the session to a task. Show the next deadline in the tray and offer a completion reminder.

- Use local scheduling and add cancellable timers with pause and resume. Reconcile sleep and restart against the saved deadline.
- Link tasks through an optional, user-approved SDK item reference. Keep a standalone mode and avoid showing task titles on the lock screen.

## 4. Screen OCR · Large

Select a rectangle, review recognized text and copy or send it to another command.

- Add a host-mediated region picker with per-display scaling. Explore Apple Vision and Windows OCR, including installed language support and screen access requirements.
- Keep screenshots transient. Return only recognized text to the plugin after a user gesture. Never transmit a capture automatically.

## 5. Window Management · Large

Move the front window to a half, third or another display, then restore its previous bounds.

- Add a narrowly scoped host API for the previously active window. Respect work areas, mixed display scaling and minimum sizes.
- Account for macOS Accessibility permission and Windows privilege boundaries. Avoid exposing other windows’ contents to plugins.

## 6. Bookmarks · Medium

Choose browser profiles, search titles and domains, and open a bookmark in the preferred browser.

- Start with an explicit HTML import. Add read-only browser adapters later, accounting for per-platform profile locations and file access.
- Keep the local index revocable. Exclude history, cookies and saved credentials. Validate URL schemes before opening links.

## Existing plugin follow-up

Today, `td new` puts the rest of the command into the title. A proposed enhancement would parse `td new Review budget tomorrow 3pm #work` into a title, due date, time and tag for review before saving.
