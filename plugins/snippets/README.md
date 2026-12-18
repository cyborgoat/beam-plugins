# Snippets

Find reusable text, code and templates in local plugin storage. Press Enter to copy and hide Beam. Paste with ⌘V or Ctrl+V.

## Launcher commands

Snippets 0.0.3 groups both commands under `sn` on Beam builds with grouped aliases. Replace `sn signature` with `sn list signature` and `snnew Signature` with `sn new Signature`.

| Launcher input | Action |
| --- | --- |
| `sn` | Show both commands |
| `sn list` or `sn show` | Open **List Snippets** |
| `sn list signature` or `sn show signature` | Find snippets matching “signature” |
| `sn new` | Open **New Snippet** |
| `sn new Signature` | Start a snippet titled “Signature” |

Change the prefix or edit the comma-separated subcommands in **Settings → Plugins → Snippets → Commands**. On Beam 0.1.0, search for **List Snippets** or **New Snippet** by name, or assign individual aliases in plugin settings.

## Working with snippets

In **Settings**, choose the initial format for new snippets, toggle the side preview or turn off **Hide Beam after copying** for repeated use. Existing snippets keep their format.

In the list, use ⌘N / Ctrl+N to create, ⌘E / Ctrl+E to edit, ⌘D / Ctrl+D to duplicate, and ⌘C / Ctrl+C to copy. Selected text takes priority. With the search field empty, press ⌘⌫ on macOS or Delete on Windows to confirm deletion of the highlighted snippet.

When you start with a title, Beam focuses the content. Choose Text, Code or Template, then save with ⌘S or Ctrl+S. Code accepts a suggested language or your own language name. The preview highlights supported languages. Drag the footer grip to resize the panel or double-click to fit the content.

Snippets starts with an editable signature and meeting follow-up. Text and Code preserve braces. Template expands {date}, {time} and {datetime} and prompts for named fields such as {name}.

Copying leaves the text on your system clipboard. Anyone with clipboard access may see it. Snippets is intended for everyday text and code.
