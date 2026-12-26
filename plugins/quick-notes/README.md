# Quick Notes

Connect a **Notes folder** in Settings → Plugins → Quick Notes → Settings, or open **List Quick Notes** and choose a folder. Beam reads local `.md` and `.markdown` files in that folder and its subfolders.

## Launcher commands

| Launcher input | Action |
| --- | --- |
| `quick notes` or `quick note` | Open **Quick Notes** to browse notes |
| `notes` | Show both commands |
| `notes list` or `notes show` | Open **List Quick Notes** |
| `notes list meeting` | Find notes matching “meeting” |
| `notes show Work #release` | Search for release notes in Work |
| `notes new` | Open **New Note** |
| `notes new Project ideas` | Start a note titled “Project ideas” |

Change the prefix or edit the comma-separated subcommands in **Settings → Plugins → Quick Notes → Commands**.

## Recent Notes widget

Open **Settings → Widgets** and turn on **Recent Notes** in the **Quick Notes** card. Connect a Markdown folder first. Pinned notes appear first with a star, followed by other notes in order of most recent edit. Scroll for older notes.

Click a title to open that exact note for editing, even if your usual action is **Preview Note**. Choose **New Note** to start writing or **View All** to browse the unfiltered notebook. Anyone who can see your desktop can see the titles and edit dates. Note bodies and recovery copies stay out of the widget.

## Find a note

The launcher panel grows with your notes up to 820 px or the available screen height. Drag the footer grip to resize it or double-click the grip to restore automatic sizing.

Open **List Quick Notes** to search filenames, groups, Markdown text and tags. Try `Work #release` to combine a group name with a tag. You can also type `notes list Work #release` in Beam and press Enter to open the filtered list.

The list puts pinned notes first. In **Settings**, choose recently modified or title order, show or hide the side preview, and choose whether Enter edits or previews a note. The following shortcuts use the defaults. Press Enter to edit the selected note, or use **New Note** in the footer (⌘N on macOS, Ctrl+N on Windows). Each row shows the group, the first tag, and a count of additional tags. Hover over the tag to see the full list. Select a note to read its Markdown and see every tag. Use **All Notes** to filter by pinned notes, ungrouped notes, a group, or a tag. **Preview Note** opens a full-width reading view.

## Write and organize

In **New Note**, press Enter in the title to focus the body. The title becomes the filename. Avoid slashes, reserved characters and leading or trailing dots.

- **Group** corresponds to one folder. Root-level notes are **Ungrouped**. Choose the folder below the body to move the note on save. Choose **New Group…** to create a subfolder immediately, even while drafting. Pick its parent to nest it. Rename or delete folders in Finder or File Explorer.
- **Tags** can contain spaces. Type a tag and press Enter or comma, or pick a suggestion. Select the × to remove a tag. Capitalization differences do not create duplicates. Beam stores tags in YAML front matter, for example `tags: ["release","team"]`. The editor, preview and **Copy Markdown** show the body without front matter.
- **New Note** inherits the active group or tag filter. **Duplicate** carries over the group, tags and body. Choose **Rename** to focus the title. To move a note or change its tags, open **Edit Note** and use **Group** or **Tags**. You can also create a group from **All Notes → New Group…**.

Use **Preview** to read a draft, then **Keep Editing** to return. Save explicitly with ⌘S or Ctrl+S. Moving or renaming changes the real file path. Beam refuses to overwrite another file. When another editor or Beam AI changes the file, Quick Notes keeps your unsaved edits and refreshes the other fields. If both versions changed the same field differently, reload the disk version or save a copy under a new name. Matching edits count as saved, including in a detached tab.

## Write in a separate window

Choose **Pop Out** above the editor or press ⌘⇧Enter (Windows Ctrl+Shift+Enter). Your text and cursor move into a resizable window. Beam remembers the window size and position.

- Choose **+** or press ⌘T or ⌘N (Windows Ctrl+T or Ctrl+N) for a blank tab.
- Choose the magnifying glass to **Open Note**. Search by name, content, group or tag. Press Enter to open a result and Escape to return to your draft. Selecting an open note focuses its tab.
- While the window is open, creating or editing a note in the launcher opens a tab there. Search and preview stay in the launcher.
- Switch tabs with Ctrl+Tab or Ctrl+Shift+Tab, or select a tab with ⌘1–9 (Windows Ctrl+1–9). A dot marks unsaved changes. Save with ⌘S or Ctrl+S to keep editing.
- Close the current tab with ⌘W or Ctrl+W. Choose Save, Discard or Cancel for unsaved changes. Closing the last tab closes the window. New edits start inline again until you pop out another note.

## Recover unfinished notes

Unsaved notes and detached tabs have local recovery copies in Beam’s plugin storage. Edits are buffered for half a second, so an abrupt crash can lose the newest keystrokes. The copies can contain private text. They stay outside the Markdown folder and saved-note AI searches.

After restarting, open **List Quick Notes** with the same notebook connected, clear search and select the unfiltered list. Under **Recovered Drafts**, choose **Restore Draft** to resume editing or **Discard Draft** to remove the recovery copy. Saving or explicitly discarding ends recovery for that draft. If the file changed, save a copy or reload the disk version. Disconnecting a folder hides its recovery copies until you reconnect it.

## Shortcuts and limits

| Action | macOS | Windows |
| --- | --- | --- |
| New note | ⌘N | Ctrl+N |
| Edit selected note | Enter or ⌘E | Enter or Ctrl+E |
| Duplicate | ⌘D | Ctrl+D |
| Rename | Actions → Rename | F2 |
| Open in default editor | ⌘O | Ctrl+O |
| Copy Markdown when no text is selected | ⌘C | Ctrl+C |
| Refresh | ⌘R | Ctrl+R |
| Confirm Move to Trash with an empty search field | ⌘⌫ | Delete |

Drag the footer grip to resize the panel. Double-click to restore automatic sizing.

Beam edits UTF-8 notes up to 256 KiB including metadata. Open larger files, other encodings, and unsupported YAML in your default editor. Disconnecting revokes access and leaves your files in place. Beam can still find Markdown files by name or path when their folder and file type are included in Search Scope.

## Using Quick Notes with Beam AI

Check the destination and expand a proposal to compare the previous and proposed content, path and tags. Choose **Show full content** to read a long note. Folder reviews list the affected notes. Uncheck changes to skip them before applying the rest.

Type `@` in chat and choose **Quick Notes** or a specific action such as **List notes**, **Read note** or **Add note**. To turn a text file into a note, attach the file, select **Add note** and describe how to organize it. Review the proposed note before saving.

Connect your Markdown folder in Quick Notes. Enable **Allow agent tool calls** and **Quick Notes** under **Settings → Beam AI → Tools**. Choose **Quick AI** or press ⌘J / Ctrl+J in the launcher or editor. Esc collapses the panel. Each editor tab keeps its own conversation. You can ask the assistant to search, read, create, edit, move, duplicate, tag, pin or trash notes. For example, try “Find my project kickoff note and append a section for open questions.”

The model can receive saved note bodies. If an approved edit overlaps an unsaved change, Quick Notes keeps your draft and flags the conflict. You choose which edits to apply. Folder operations include creating, renaming, moving and sending folders to Trash. Review every affected note before confirming a folder removal. Mixed folders and symbolic links block moves and removals. Reconnect the folder if Beam asks after a plugin update.

### Referencing saved notes

In Quick AI, type `@` and search by title or group to reference a saved note, even when it is outside the current filter. Unsaved edits stay in the editor. Right-click a note in the list to see its available actions.
