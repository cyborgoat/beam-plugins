# Notebook

Connect a **Workspace folder** in Settings → Plugins → Notebook → Settings, or choose **Open Notebook** and choose a folder. Beam reads local `.md` and `.markdown` files in that folder and its subfolders.

Notebook 0.0.16 requires Beam 0.2.3 or later. Save any open drafts before upgrading. When upgrading from Beam 0.2.2 or earlier, reconnect your folder once. On builds with workspace retention, keeping saved data preserves the folder choice for compatible updates and reinstalls. Notebook controls the sidebar, sorting, pins, groups and draft conflict handling.

## Launcher commands

| Launcher input | Action |
| --- | --- |
| `notebook`, `quick notes` or `quick note` | Open **Notebook** to browse notes |
| `notes` | Show both commands |
| `notes list` or `notes show` | Choose **Open Notebook** |
| `notes list meeting` | Find notes matching “meeting” |
| `notes show Work #release` | Search for release notes in Work |
| `notes new` | Open **New Note** |
| `notes new Project ideas` | Start a note titled “Project ideas” |

Change the prefix or edit the comma-separated subcommands in **Settings → Plugins → Notebook → Commands**.

## Recent Notes widget

Open **Settings → Widgets** and turn on **Recent Notes** in the **Notebook** card. Connect a Markdown folder first. Pinned notes appear first with a star, followed by other notes in order of most recent edit. Scroll for older notes.

Click a title to open that exact note for editing. Choose **New Note** to start writing or **View All** to browse the unfiltered notebook. Anyone who can see your desktop can see the titles and edit dates. Note bodies and recovery copies stay out of the widget.

## Find a note

The launcher panel grows with your notes up to 540 px or the available screen height. Drag the footer grip to resize it or double-click the grip to restore automatic sizing.

Choose **Open Notebook** to search filenames, groups, Markdown text and tags. Try `Work #release` to combine a group name with a tag. You can also type `notes list Work #release` in Beam and press Enter to open the filtered list.

Pinned notes appear first. Each row shows the filename without its extension, group, last edit time, first tag and a count of additional tags. Hover over the tag to see them all. Use **All Notes** to filter by pinned notes, ungrouped notes, a group or a tag.

Press Enter or double-click a note to open it in the Notebook window. In **Settings**, choose recently modified or title order. Press ⌘E (Windows Ctrl+E) to open the editor directly. Use **New Note** in the footer or press ⌘N (Windows Ctrl+N) to start a draft.

## Browse files in the editor

Click a Markdown file once in **Files** to preview it in a temporary tab with an italic title. Switching files replaces that preview. Double-click the file or its tab to keep it open. Editing a preview keeps it open automatically. Choosing **Open** from the context menu also keeps the tab. Clicking a file that’s already open focuses its tab.

Groups follow your folders, including empty subfolders. Ungrouped files appear at the root. Drag the divider to resize the sidebar or press ⌘B (Windows Ctrl+B) to toggle it. Beam remembers your layout for each notebook and temporarily hides the sidebar when Beam AI needs the space. Use the sidebar button to reopen the tree over the editor.

- Right-click a group to create a note or subgroup there. Use the header buttons or right-click empty space to create at the root.
- Drag a file onto a group, or onto the header or empty space to move it to the root. You can also right-click a file and choose **Move to**, **Reveal in Folder** or **Open in Default Editor**.
- Moves take effect on disk immediately. Unsaved edits stay in their tab until you save. Discarding the edits leaves the file in its new group.

## Write and organize

In **New Note**, press Enter in the title to focus the body. The title becomes the filename. Avoid slashes, reserved characters and leading or trailing dots.

- **Group** corresponds to one folder. Root-level notes are **Ungrouped**. Choose the folder under the title to move the note on save. Choose **New Group…** to create a subfolder immediately, even while drafting. Pick its parent to nest it. Rename or delete folders in Finder or File Explorer.
- **Tags** can contain spaces. Type a tag and press Enter or comma, or pick a suggestion. Select the × to remove a tag. Capitalization differences do not create duplicates. Beam stores tags in YAML front matter, for example `tags: ["release","team"]`. The editor and **Copy Markdown** show the body without front matter.
- **New Note** inherits the active group or tag filter. **Duplicate** carries over the group, tags and body. Choose **Rename** to focus the title. To move a note or change its tags, open **Edit Note** and use **Group** or **Tags**. You can also create a group from **All Notes → New Group…**.

Notes open in **Rich text** on Beam builds with rich Markdown editing. Use **Source** for the exact Markdown and **Rich text** to switch back. An unsupported document opens in Source to preserve its contents. A rich-text edit can normalize Markdown formatting.

### Images

On Beam builds with **Insert Image**, paste a screenshot or choose **Insert Image**. Beam saves pasted images and copies from outside the notebook immediately to `assets/` at the notebook root. Undoing an insertion or discarding a draft leaves the file there. Choosing a picture already in the notebook links to it in place. The assets group appears in the sidebar when it contains Markdown notes.

To link a file without copying it, write a Markdown image link in Source, such as `![Plan](../assets/plan.png)` or `![Plan](</Users/me/Pictures/Plan A.png>)`. Relative paths start from the note’s group. Absolute paths depend on the current computer. Beam displays local PNG, JPEG, GIF and WebP images up to 8 MiB, including files outside the notebook. Click a picture to enlarge it, click again for actual size, and press Escape to close. When built with an SDK that supports image links, Notebook updates relative paths when moving a single note. Moves made in Finder or File Explorer do not update the Markdown.

### Keyboard and code blocks

Press **Tab** in the Markdown body to insert a tab or indent selected lines. **Shift+Tab** removes one level of indentation.

For syntax highlighting in **Rich text**, put a language such as `js` or `python` after the opening code fence. Colors update as you type.

A fenced `mermaid` block displays a diagram. Choose **Edit diagram** to open its source and see the drawing update as you type. Clicking or dragging the diagram leaves the source closed. Choose **Done** or press Escape to finish editing.

### Saving notes

The status bar shows word and character counts and whether the note has been saved. Save explicitly with ⌘S or Ctrl+S. Moving or renaming changes the real file path. Beam refuses to overwrite another file. When another editor or Beam AI changes the file, Notebook keeps your unsaved edits and refreshes the other fields. If both versions changed the same field differently, reload the disk version or save a copy under a new name. Matching edits count as saved, including in a detached tab.

## Write in a separate window

Reading, editing, creating and restoring notes all use one resizable window. Beam remembers its size and position. On older versions of Beam, choose **Pop Out** or press ⌘⇧Enter (Windows Ctrl+Shift+Enter) to open the window manually.

- Click the lock at the bottom right to keep Notebook above other windows. Click again to unpin it. This setting applies to every tab and is remembered when you reopen Notebook.
- Choose **+** or press ⌘T or ⌘N (Windows Ctrl+T or Ctrl+N) for a blank tab.
- Choose the magnifying glass or press ⌘P (Windows Ctrl+P) to **Open Note**. Search by name, content, group or tag. Press Enter to open a result and Escape to return to your draft. Selecting an open note focuses its tab.
- Switch tabs with Ctrl+Tab or Ctrl+Shift+Tab, or select a tab with ⌘1–9 (Windows Ctrl+1–9). A dot marks unsaved changes. Save with ⌘S or Ctrl+S to keep editing.
- Close the current tab with ⌘W or Ctrl+W. Choose Save, Discard or Cancel for unsaved changes. Closing the last tab closes the window.

## Recover unfinished notes

Unsaved notes and detached tabs have local recovery copies in Beam’s plugin storage. Edits are buffered for half a second, so an abrupt crash can lose the newest keystrokes. The copies can contain private text. They stay outside the Markdown folder and saved-note AI searches.

After restarting, choose **Open Notebook** with the same notebook connected, clear search and select the unfiltered list. Under **Recovered Drafts**, choose **Restore Draft** to resume editing or **Discard Draft** to remove the recovery copy. Saving or explicitly discarding ends recovery for that draft. If the file changed, save a copy or reload the disk version. Disconnecting a folder hides its recovery copies until you reconnect it.

## Shortcuts and limits

| Action | macOS | Windows |
| --- | --- | --- |
| New note | ⌘N | Ctrl+N |
| Edit selected note | Enter or ⌘E | Enter or Ctrl+E |
| Toggle file sidebar | ⌘B | Ctrl+B |
| Duplicate | ⌘D | Ctrl+D |
| Rename | Actions → Rename | F2 |
| Open in default editor | ⌘O | Ctrl+O |
| Copy Markdown when no text is selected | ⌘C | Ctrl+C |
| Refresh | ⌘R | Ctrl+R |
| Confirm Move to Trash with an empty search field | ⌘⌫ | Delete |

Drag the footer grip in the launcher to resize the list. Double-click to restore automatic sizing.

Beam edits UTF-8 notes up to 256 KiB including metadata. Open larger files, other encodings, and unsupported YAML in your default editor. Disconnecting revokes access and leaves your files in place. Beam can still find Markdown files by name or path when their folder and file type are included in Search Scope.

## Using Notebook with Beam AI

Check the destination and expand a proposal to compare the previous and proposed content, path and tags. Choose **Show full content** to read a long note. Folder reviews list the affected notes. Uncheck changes to skip them before applying the rest.

Type `@` in chat and choose **Notebook** or a specific action such as **List notes**, **Read note** or **Add note**. To turn a text file into a note, attach the file, select **Add note** and describe how to organize it. Review the proposed note before saving.

Connect your Markdown folder in Notebook. Enable **Allow agent tool calls** and **Notebook** under **Settings → Beam AI → Tools**. Choose **Beam AI** or press ⌘J / Ctrl+J in the launcher or editor. Press the same shortcut again or click **×** to collapse the panel. The launcher keeps its notebook conversation when you open a note. The editor window keeps one conversation, including unsent text and replies in progress, as you open files, switch tabs or close individual tabs. You can ask the assistant to search, read, create, edit, move, duplicate, tag, pin or trash notes. For example, try “Find my project kickoff note and append a section for open questions.”

The model can receive saved note bodies. If an approved edit overlaps an unsaved change, Notebook keeps your draft and flags the conflict. You choose which edits to apply. Folder operations include creating, renaming, moving and sending folders to Trash. Review every affected note before confirming a folder removal. Mixed folders and symbolic links block moves and removals. Reconnect the folder if Beam asks after a plugin update.

### Referencing saved notes

In the Beam AI panel, type `@` and search by title or group to reference a saved note, even when it is outside the current filter. Unsaved edits stay in the editor. Right-click a note in the list to see its available actions.
