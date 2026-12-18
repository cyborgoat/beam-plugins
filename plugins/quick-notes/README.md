# Quick Notes

Connect a **Notes folder** in Settings → Plugins → Quick Notes → Settings, or open **List Quick Notes** and choose a folder. Beam reads local `.md` and `.markdown` files in that folder and its subfolders.

## Launcher commands

Quick Notes groups both commands under `notes` on Beam builds with grouped aliases. Replace `notes meeting` with `notes list meeting` and `note Project ideas` with `notes new Project ideas`.

| Launcher input | Action |
| --- | --- |
| `notes` | Show both commands |
| `notes list` or `notes show` | Open **List Quick Notes** |
| `notes list meeting` | Find notes matching “meeting” |
| `notes show Work #release` | Search for release notes in Work |
| `notes new` | Open **New Note** |
| `notes new Project ideas` | Start a note titled “Project ideas” |

Change the prefix or edit the comma-separated subcommands in **Settings → Plugins → Quick Notes → Commands**. On Beam 0.1.0, search for **List Quick Notes** or **New Note** by name, or assign individual aliases in plugin settings.

## Find a note

Open **List Quick Notes** to search filenames, groups, Markdown text and tags. Try `Work #release` to combine a group name with a tag. You can also type `notes list Work #release` in Beam and press Enter to open the filtered list.

The list puts pinned notes first. In **Settings**, choose recently modified or title order, show or hide the side preview, and choose whether Enter edits or previews a note. The following shortcuts use the defaults. Press Enter to edit the selected note, or use **New Note** in the footer (⌘N on macOS, Ctrl+N on Windows). Each row shows the group, the first tag, and a count of additional tags. Select a note to read its Markdown and see every tag. Use **All Notes** to filter by pinned notes, ungrouped notes, a group, or a tag. **Preview Note** opens a full-width reading view.

## Write and organize

In **New Note**, press Enter in the title to focus the body. The title becomes the filename. Avoid slashes, reserved characters and leading or trailing dots.

- **Group** corresponds to one folder. Root-level notes are **Ungrouped**. Choose the folder below the body to move the note on save. Choose **New Group…** to create a subfolder immediately, even while drafting. Pick its parent to nest it. Rename or delete folders in Finder or File Explorer.
- **Tags** can contain spaces. Type a tag and press Enter or comma, or pick a suggestion. Select the × to remove a tag. Capitalization differences do not create duplicates. Beam stores tags in YAML front matter, for example `tags: ["release","team"]`. The editor, preview and **Copy Markdown** show the body without front matter.
- **New Note** inherits the active group or tag filter. **Duplicate** carries over the group, tags and body. **Rename**, **Move to Group** and **Edit Tags** focus the corresponding field in the same editor.

Use **Preview** to read a draft, then **Keep Editing** to return. Save explicitly with ⌘S or Ctrl+S. Moving or renaming changes the real file path. Beam refuses to overwrite another file. If another editor changes a clean note, Beam refreshes it when notified. For a changed draft, reload the disk version or save a copy under a new name.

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
