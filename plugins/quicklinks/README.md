# Quicklinks

Open Quicklinks settings to create, edit, duplicate or remove links. Give a URL an alias, for example `gh` for `https://github.com/search?q={query}`. Type `gh beam` and press Enter. With no argument, Beam prompts for a search term.

Use one `{query}` as a complete parameter value. Quicklinks encodes the argument and only opens HTTP or HTTPS destinations after activation. Beam matches names, aliases and domains locally. You can pin a saved link to Favorites without granting live search access. Quicklinks 1.0.4 requires a Beam build with registered command support.

In Beam 0.2.8 or later, leaving an edited link in the launcher or hiding Beam offers **Save**, **Discard** and **Cancel**. If the name or URL is invalid, Save keeps the form open.

In Manage Quicklinks and the embedded Settings list, use ⌘F / Ctrl+F to search, ⌘N / Ctrl+N to add a link, ⌘E / Ctrl+E to edit, ⌘D / Ctrl+D to duplicate, and ⌘S / Ctrl+S to save. In Settings, use the **•••** menu on a saved link to edit, duplicate, enable, disable or delete it. In Manage Quicklinks, you can also enable or disable a link directly. With an empty search, ⌘⌫ on Mac or Delete on Windows opens a confirmation.

Changes appear in both open views automatically on supported Beam versions. A refresh keeps your search and any unsaved edits.

In Manage Quicklinks, press Escape to leave the editor, clear a search, or return from the list to Beam’s main search bar.

## Presets and parameters

Choose **Add Quicklink → Start from preset** to prefill a GitHub, Google, YouTube or Wikipedia search. If a saved link already uses the suggested alias, the alias field stays blank. Customize the fields and choose **Save Quicklink**. To adapt an existing Quicklink, choose **Duplicate** from its menu.

For a custom search, paste a URL like `https://example.com/search?q=sample&sort=date`. Select `sample` in **Destination URL** and click **Insert Parameter**. The result is `https://example.com/search?q={query}&sort=date`. Assign the alias `ex`, save, and type `ex new features` in Beam to search.
