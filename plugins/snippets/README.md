# Snippets

Search saved snippets by title, category, language or content. Filter by category or pinned items and preview the selected snippet beside the list. Press Enter to copy or double-click a snippet to edit it. Hover over a row or select it to pin it with the star. Click the filled star to unpin. Use ⌘F / Ctrl+F to focus search and ⌘⇧F / Ctrl+Shift+F to open filters. Snippets stays open so you can switch to another app, paste with ⌘V or Ctrl+V and return for the next snippet. Use Back or Esc to leave.

Content starts with room for 12 lines. In Beam 0.2.8 or later, leaving an edited snippet or hiding the launcher lets you choose **Save**, **Discard** or **Cancel**. Save requires a title and content. Temporary answers to template prompts stay outside this flow.

## Launcher commands

| Launcher input | Action |
| --- | --- |
| `snippets` or `snippet` | Open **Snippets** to browse saved snippets |
| `sn` | Show both commands |
| `sn list` or `sn show` | Open **List Snippets** |
| `sn search signature` or `sn find signature` | Find snippets matching “signature” |
| `sn new` or `sn add` | Open **New Snippet** |
| `sn new Signature` | Start a snippet titled “Signature” |

You can still search with `sn list signature` or `sn show signature`.

Change the prefix or edit the comma-separated subcommands in **Settings → Plugins → Snippets → Commands**.

## Working with snippets

In **Settings**, choose the initial format for new snippets or toggle the side preview. With the side preview off, choose **Actions → View Snippet** to read the full text. Existing snippets keep their format.

In the list, use ⌘N / Ctrl+N to create, ⌘E / Ctrl+E to edit, ⌘D / Ctrl+D to duplicate, and ⌘C / Ctrl+C to copy. Selected text takes priority. With the search field empty, press ⌘⌫ on macOS or Delete on Windows to confirm deletion of the highlighted snippet.

When you start with a title, Beam focuses the content. Choose Text, Code or Template, then save with ⌘S or Ctrl+S. Code accepts a suggested language or your own language name. The preview highlights supported languages. Drag the footer grip to resize the panel or double-click to fit the content.

Snippets starts with an editable signature and meeting follow-up. Text and Code preserve braces. Template expands {date}, {time} and {datetime} and prompts for named fields such as {name}.

Copying leaves the text on your system clipboard. Anyone with clipboard access may see it. Snippets is intended for everyday text and code.
