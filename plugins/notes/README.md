# Notes

**Update Beam first** if you already use the plugin. Keep it installed and choose **Settings → Plugins → Update**. Beam transfers compatible folder access, settings and drafts while leaving your Markdown files in place.

## Vaults

Open **Settings → Plugins → Notes → Settings** and choose a **Vault Location**, or run **Notes Vaults** in the launcher. Pick a parent such as `Documents/Notes`. Each immediate subfolder, such as `Personal` or `Work`, becomes a vault. Folders within a vault are groups. Notes reads local `.md` and `.markdown` files in the active vault. Loose files at the parent level, dot-prefixed vaults and symbolic links are skipped.

Choose **New Vault**, type a name and press **Create**. Notes creates the folder in your selected location and opens it. To use an existing vault, place its folder there or choose its parent as the location. When choosing a location, Notes keeps the current vault if possible, opens a sole vault automatically or lets you choose between several. An older standalone vault remains available until you choose a location. Beam never moves your files during this change.

Use **…** beside a vault to switch, reveal its folder or rename its display label. Click the active vault name above the file tree to switch from the editor. To remove a vault from discovery, move its folder out of the location after switching away. **Revoke access** disconnects the location and all its vaults after confirmation. Your files stay on disk.

Only the active vault supplies launcher results, recent notes, and Beam AI references. On switch, tabs and local recovery copies are restored per vault. Finish pending AI messages first. The side chat starts fresh and previous conversations remain in Chat History.

## Writing Markdown

Enter continues a list, Tab nests the item, Shift+Tab moves it out, and Shift+Enter continues the same item. Enter on a blank item exits one level. Type `/` in an empty paragraph for headings, lists, quotes, dividers, code, tables and images.

Use `[[` or `[label](` to find a note or attachment, and `![[` or `![alt](` for images and media. Select with arrows and Enter or Tab. Escape keeps the typed text. Beam inserts relative Markdown links. Supported images appear inline. Click a link in rich text to open a note, play local media, open a PDF or reveal another attachment.

## Launcher commands

| Launcher input | Action |
| --- | --- |
| `note`, `quick notes` or `quick note` | Open **Notes** to browse notes |
| `notes` | Show Notes commands |
| `notes vaults` or `notes vault Work` | Manage vaults or filter the list by name |
| `notes list` or `notes show` | Choose **Open Notes** |
| `notes search meeting` or `notes find meeting` | Find notes matching “meeting” |
| `notes show Work #release` | Search for release notes in Work |
| `notes new` or `notes add` | Open **New Note** |
| `notes new Project ideas` | Start a note titled “Project ideas” |

Change the prefix or edit the comma-separated subcommands in **Settings → Plugins → Notes → Commands**.

## Recent Notes widget

Open **Settings → Widgets** and turn on **Recent Notes** in the **Notes** card. Connect a Markdown folder first. Pinned notes appear first with a star, followed by other notes in order of most recent edit. Scroll for older notes.

Click a title to open that exact note for editing. Choose **New Note** to start writing or **View All** to browse the full list of notes. Anyone who can see your desktop can see the titles and edit dates. Note bodies and recovery copies stay out of the widget.

## Find a note

The launcher panel grows with your notes up to 540 px or the available screen height. Drag the footer grip to resize it or double-click the grip to restore automatic sizing.

Choose **Open Notes** to search filenames, groups, Markdown text and tags. Try `Work #release` to combine a group name with a tag. You can also type `notes list Work #release` in Beam and press Enter to open the filtered list.

Pinned notes appear first. Each row shows the filename without its extension, group, last edit time, first tag and a count of additional tags. Hover over the tag to see them all. Use **All Notes** to filter by pinned notes, ungrouped notes, a group or a tag.

Press Enter or double-click a note to open it in the Notes window. Hover over a note or select it to pin it with the star. Click the filled star to unpin. Use ⌘F / Ctrl+F to focus search and ⌘⇧F / Ctrl+Shift+F to filter notes. In **Settings**, choose recently modified or title order. Press ⌘E (Windows Ctrl+E) to open the editor directly. Use **New Note** in the footer or press ⌘N (Windows Ctrl+N) to start a draft.

## Browse files in the editor

Click a Markdown file or image once in **Files** to preview it in a temporary tab with an italic title. Switching files replaces that preview. Double-click the file or its tab to keep it open. Editing a preview keeps it open automatically. Choosing **Open** from the context menu also keeps the tab. Clicking a file that’s already open focuses its tab.

Groups follow your folders, including empty subfolders. Ungrouped files appear at the root. Drag the divider to resize the sidebar or press ⌘B (Windows Ctrl+B) to toggle it. Beam remembers your layout for each vault and temporarily hides the sidebar when Beam AI needs the space. Use the sidebar button to reopen the tree over the editor.

- Right-click a group to create a note or subgroup there. Use the **Files** header buttons or right-click empty space to create at the root. Type the name in the tree and press Enter to confirm or Escape to cancel. For **New Note**, Enter creates an empty Markdown file and opens it in the editor. Notes adds `.md` unless you include `.md` or `.markdown`.
- Choose **Copy Relative Path** on a saved file or folder to copy its path from the vault root.
- Right-click a saved note, image, other attachment or folder and choose **Rename**. The name before the last dot is selected. Edit the full filename to change or remove the extension. Enter confirms and Escape cancels. Renaming changes the filename without converting the contents. Files ending in `.md` or `.markdown` appear as notes. Existing links keep their original text, so update any that use the old name. Rename an unsaved draft by editing its title.
- Right-click a saved note, image or other attachment in **Files** and choose **Move to Trash**. Check the path before confirming. Unsaved edits to a deleted note stay in its tab, where you can save a copy. Links to deleted attachments stay in the Markdown. This action requires Beam 0.2.6 or later.
- For folders, **Move to Trash** moves the entire group, including subgroups and files, to the system Trash after confirmation. Open edits stay in recoverable drafts. Choose a group before saving them.
- If a group contains images or other files outside Notes’s access, Beam asks before moving, renaming or trashing the group. Those files move with the folder and stay private.
- In the launcher, filter by a group and open **Actions** to rename, reveal or trash it. The vault root cannot be renamed or removed.
- Drag a group onto another group to nest it, or onto the header or empty space to move it to the root. Right-click **Move to** to choose a parent or **Root folder**. The entire subtree moves together. Groups cannot move inside themselves or overwrite another group.
- Drag a file onto a group, or onto the header or empty space to move it to the root. You can also right-click a file and choose **Move to**, **Reveal in Finder** (**Reveal in File Explorer** on Windows) or **Open in Default Editor**. You can also reveal a group from its menu.
- Moves take effect on disk immediately. Unsaved edits stay in their tab until you save. Discarding the edits leaves the file in its new group.

## Write and organize

In the editor window, the tab bar’s **+**, ⌘N and ⌘T (Windows Ctrl+N and Ctrl+T) start an unsaved draft in the active note’s group. If no group is active, the new note starts at the root.

Every unsaved draft appears in **Files** with a **Draft** badge. Look for `Untitled.md` or `Untitled 2.md` until you enter a title. The entry follows the title and group you choose. Hover to check the proposed vault-relative path. Click a draft to return to its tab.

Enter a title before saving. Press Enter in the title to focus the body. If a title or group name is invalid, correct it in place. For example, use `UI-UX` because `/` separates folders. For drafts, **Save Note** creates the Markdown file. Discarding a draft removes its entry from **Files**.

- **Group** corresponds to one folder. Root-level notes are **Ungrouped**. Choose the folder under the title to move the note on save. Choose **New Group…** to create a subfolder immediately, even while drafting. Pick its parent to nest it.
- **Tags** can contain spaces. Type a tag and press Enter or comma, or pick a suggestion. Select the × to remove a tag. Capitalization differences do not create duplicates. Beam stores tags in YAML front matter, for example `tags: ["release","team"]`. The editor and **Copy Markdown** show the body without front matter.
- **New Note** inherits the active group or tag filter. **Duplicate** carries over the group, tags and body. Choose **Rename** to focus the title. To move a note or change its tags, open **Edit Note** and use **Group** or **Tags**. You can also create a group from **All Notes → New Group…**.

Notes open in **Rich text**. Use **Source** for the exact Markdown and **Rich text** to switch back. An unsupported document opens in Source to preserve its contents. A rich-text edit can normalize Markdown formatting.

### Images

Paste a screenshot or choose **Insert Image**. Beam saves the image immediately beside the note, using the selected group for an unsaved draft. An image already in that folder is linked in place. Images chosen from elsewhere are copied. Undoing an insertion or discarding a draft leaves the image on disk. Existing `assets/` folders and links stay intact.

Drag files from Finder or File Explorer onto a group in **Files**, or onto empty space for the vault root. Beam copies each file with its original name, up to 8 MiB per file. It skips name conflicts and reports any failures. Dropping files here leaves the note text unchanged. Markdown files appear as notes. Click a supported image to preview it, or click another attachment to reveal it in Finder or File Explorer. Right-click an image to reveal it too. Only Beam handles attachments. Notes and Beam AI still have access only to Markdown.

Drag an image or other attachment within **Files** to move it to a different group. Drop on empty space for the root, or right-click and choose **Move to**. Beam leaves note text unchanged. Update links to the moved file manually.

To link a file without copying it, write a Markdown image link in Source, such as `![Plan](plan.png)` or `![Plan](</Users/me/Pictures/Plan A.png>)`. Relative paths start from the note’s group. Absolute paths depend on the current computer. Beam displays local PNG, JPEG, GIF and WebP images up to 8 MiB, including files outside the vault. Click a picture in a note to open it in the editor preview tab. Click the image in the tab to switch between fit and actual size. Use the tab’s close button or ⌘W (Windows Ctrl+W) to close it. When you move a single note, Notes updates relative image links and leaves absolute paths unchanged. Moves made in Finder or File Explorer do not update the Markdown.

### Keyboard and code blocks

Outside lists, press **Tab** in the Markdown body to insert a tab or indent selected lines. **Shift+Tab** removes one level of indentation.

For syntax highlighting in **Rich text**, put a language such as `js` or `python` after the opening code fence. Colors update as you type. Choose **Copy** to copy the contents without the Markdown fences.

A fenced `mermaid` block displays a diagram. Choose **Edit diagram** to open its source and see the drawing update as you type. Clicking or dragging the diagram leaves the source closed. Choose **Done** or press Escape to finish editing.

### Saving notes

The status bar shows word and character counts and whether the note has been saved. Save explicitly with ⌘S or Ctrl+S. Moving or renaming changes the real file path. Beam refuses to overwrite another file. When another editor or Beam AI changes the file, Notes keeps your unsaved edits and refreshes the other fields. If both versions changed the same field differently, reload the disk version or save a copy under a new name. Matching edits count as saved, including in a detached tab.

## Write in a separate window

Reading, editing, creating and restoring notes all use one resizable window. Beam remembers its size and position.

- Click the lock at the bottom right to keep Notes above other windows. Click again to unpin it. This setting applies to every tab and is remembered when you reopen Notes.
- Choose **+** or press ⌘T or ⌘N (Windows Ctrl+T or Ctrl+N) for a blank tab.
- Choose the magnifying glass or press ⌘P (Windows Ctrl+P) to **Open Note**. Search by name, content, group or tag. Press Enter to open a result and Escape to return to your draft. Selecting an open note focuses its tab.
- Switch tabs with Ctrl+Tab or Ctrl+Shift+Tab, or select a tab with ⌘1–9 (Windows Ctrl+1–9). A dot marks unsaved changes. Save with ⌘S or Ctrl+S to keep editing.
- Close the current tab with ⌘W or Ctrl+W. Choose Save, Discard or Cancel for unsaved changes. Closing the last tab closes the window.

## Recover unfinished notes

Unsaved notes and detached tabs have local recovery copies in Beam’s plugin storage. Edits are buffered for half a second, so an abrupt crash can lose the newest keystrokes. The copies can contain private text. They stay outside the Markdown folder and saved-note AI searches.

After restarting, choose **Open Notes** with the same vault connected, clear search and select the unfiltered list. Under **Recovered Drafts**, choose **Restore Draft** to resume editing or **Discard Draft** to remove the recovery copy. Saving or explicitly discarding ends recovery for that draft. If the file changed, save a copy or reload the disk version. Recovery copies remain available when you reopen the same vault at its original path.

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

## Using Notes with Beam AI

Check the destination and expand a proposal to compare the previous and proposed content, path and tags. Choose **Show full content** to read a long note. Folder reviews list the affected notes. Uncheck changes to skip them before applying the rest.

Type `@` in chat and choose **Notes** or a specific action such as **List notes**, **Read note** or **Add note**. To turn a text file into a note, attach the file, select **Add note** and describe how to organize it. Review the proposed note before saving.

Open a vault in Notes. Enable **Allow agent tool calls** and **Notes** under **Settings → Beam AI → Tools**. Choose **Beam AI** or press ⌘J / Ctrl+J in the launcher or editor. Press the same shortcut again or click **×** to collapse the panel. The launcher keeps its vault conversation when you open a note. The editor window keeps one conversation, including unsent text and replies in progress, as you open files, switch tabs or close individual tabs. You can ask the assistant to search, read, create, edit, move, duplicate, tag, pin or trash notes. For example, try “Find my project kickoff note and append a section for open questions.”

The model can receive saved note bodies. If an approved edit overlaps an unsaved change, Notes keeps your draft and flags the conflict. You choose which edits to apply. Folder operations include creating, renaming, moving and sending folders to Trash. Review every affected note before confirming a folder removal. Beam AI cannot move or remove mixed folders or folders containing symbolic links. Reconnect the folder if Beam asks after a plugin update.

### Referencing saved notes

In the Notes side panel, type `@` to see recent notes. Search by title, choose **All items** or open **Folders** to browse groups, even outside the current filter. From any Beam AI chat, type `@notes roadmap` to find a note or `@notes Work/` to browse a folder.

Click a folder or press Enter to reference the group. Use → or the chevron to open it. For example, select **Work/Projects** and ask “Which projects have open questions?” Beam searches the folder and its subfolders and reads relevant saved notes as needed. A folder reference includes its relative path and follows the current contents. If you move or rename a folder, select it again. Unsaved edits stay in the editor. Right-click a note in the list to see its available actions.
