# Passwords

The password generator requires Beam 0.2.3 or later. Separate windows and one-minute resume require Beam 0.2.8 and Passwords 0.0.12 or later.

Install [Passwords](https://beam.x21labs.com/plugins/passwords) from the plugin catalog, then search for `passwords` or `password` in Beam. The shortcut is `pw`. Each local vault has its own ID, name, Mastercode, encryption key and recovery token.

Choose **Create New Vault**, enter a unique name and confirm a Mastercode of at least **8 characters**. Use a different passphrase for each vault. Vault names are visible while locked. Keep private details out of names.

**Lost both credentials?** Create a new vault. Your old vault stays encrypted and available in the selector if you find its Mastercode or token later.

## Save your recovery token

The **Save Your Recovery Token** screen shows the full token during setup, Mastercode recovery and a full vault reset. Keep your screen private. Use the copy icon or **Cmd/Ctrl + C** and paste the token somewhere safe outside Beam within 30 seconds. Save the vault name with its token. Anyone with the token and access to the vault can reset its Mastercode or delete it.

**You can copy the same token as often as you need on this screen.** After at least one successful copy, choose **Next** to finish setup or recovery. Passwords cannot show the token later or issue a replacement on demand. If you cancel or saving fails, discard the new token.

On the unlock screen, select the vault, choose **Forgot Mastercode?** and paste your saved token. Enter and confirm a new Mastercode, copy the replacement token and choose **Next**. Your items stay intact. The previous token and Mastercode stop working when the reset is saved. Canceling before **Next** leaves them unchanged.

Changing your Mastercode from the unlocked vault keeps the same recovery token. Losing both credentials makes the vault inaccessible. A token cannot restore a deleted vault. There is no sync or backup feature.

![A fictional Atlas Studio login with its password masked](previews/list.webp)

## Manage vaults

From the item list, open **Vault Settings** using the gear or Actions. While locked, open **Beam Settings → Plugins → Passwords → Settings → Manage Vaults** or choose **Actions → Manage Vaults** on the unlock screen.

- **Switch Vault** locks the current vault. Select another name and enter its Mastercode. The previous search, selection and visible secrets are cleared.
- **Create New Vault** starts an independent empty vault. No credentials for the other vaults are required.
- **Change Mastercode** keeps the selected vault’s items and recovery token.
- **Reset Vault** permanently removes the selected vault’s items and replaces its Mastercode and token. Unlock the vault, open the gear beside **New Item** and choose **Reset**. Check the name and item count, enter the current Mastercode, then enter and confirm a new one. Copy the new token, choose **Reset Vault…** and confirm the reset. Canceling before confirmation leaves the original vault unchanged, even after copying.
- **Delete Vault** permanently removes the selected vault. Enter its Mastercode **or** recovery token and confirm the vault name in the dialog. Deletion cannot be undone. Other vaults stay intact. After deleting the last vault, you can create another one.

Beam’s **Reset to Defaults** only resets plugin settings and aliases. Removing all plugin data through Beam or deleting it outside the app can erase every vault. Vault credentials do not protect against removal of the underlying storage.

## Use the vault

Choose **New Item** and select Login, API Key, Secure Note, Bank Card, Bank Account, Server, Wi-Fi or Database. Enter a title and fill in the fields you need. After unlock, **Notes** are visible in previews, full details and the editor. Keep secrets in protected fields. A Secure Note’s **Private content** and saved private keys stay concealed until you reveal or expand them. Drag the bottom grip to resize the launcher or double-click it to restore automatic sizing. Pressing Esc with unsaved edits asks for confirmation in the grouped editor.

Drag across part of a note and press **Cmd/Ctrl + C** to copy just the selection. You can do this in the preview or full details, including in **Private content** after revealing it. Use the field’s copy button for the whole value. Older Beam versions only support partial selection in the editor.

Search inside the unlocked vault by title, category or descriptive fields such as username and website. Notes and protected fields are excluded from search. The category filter includes Favorites.

Use the star or pencil in the preview to favorite or edit the selected item. Each field has a copy button. The eye reveals a protected value for up to 15 seconds. Changing selection or opening full details hides it again. Open **Actions** to change the Mastercode or delete an item after confirmation.

| Shortcut | Action |
| --- | --- |
| Enter | Unlock, open an item or submit a single-line field |
| Cmd/Ctrl + Enter | Submit a form from any field |
| Cmd/Ctrl + K | Open Actions |
| Cmd/Ctrl + F | Focus vault search in the item list |
| Cmd/Ctrl + Shift + F | Open the category filter |
| Cmd/Ctrl + N | Create an item |
| Cmd/Ctrl + S | Save the item |
| Cmd/Ctrl + E | Edit the selected item |
| Cmd/Ctrl + C | Copy selected text, or the primary secret if nothing is selected |
| Cmd/Ctrl + L | Lock the vault |
| Esc | Go back or leave the command |

If you see a padlock beside **Actions**, click it to **Keep on screen**. Copy a username, switch apps to paste it, then return for the password. The same item stays selected, and displayed fields remain visible to anyone who can see your screen. Click the padlock again for **Hide when unfocused**. Beam remembers your choice for Passwords.

Choose **Open in Separate Window** in the toolbar or Actions to move the current session into a resizable window. Opening Passwords again focuses that window.

When you hide the launcher, leave an unlocked vault or close its window, you have **60 seconds** to reopen Passwords without entering the Mastercode. Beam’s shortcut opens normal search. Open Passwords explicitly to resume. Item drafts stay in memory with protected values concealed on return. Mastercode, reset and recovery prompts do not resume.

Use **Lock Vault** (**Cmd/Ctrl + L**) before stepping away. This locks immediately and discards unsaved edits. The vault also locks after five minutes of inactivity while open, when the minute away expires or when Beam quits. Older builds without one-minute resume lock on hide.

## Generate a password

In Login, Server, Wi-Fi or Database, choose the dice beside **Password**. The generator starts at 20 characters. Choose 8–128 characters, adjust the character groups or exclude similar characters. Regenerate, reveal or copy the preview. **Use Password** fills the masked field. Save the item to keep it. Closing the popover leaves the field unchanged.

## Storage and permissions

- **Storage** saves each vault in its own local storage record. Names and IDs are stored in the record keys so you can select a vault before unlocking. The original vault keeps its `vault.v1` key. Each encrypted record has a 2 MiB limit including Base64 overhead. A failed save leaves the editor open. Removing plugin data permanently deletes the vault.
- **Clipboard** lets you copy a field without revealing it. Beam attempts to clear these copies after 30 seconds if the clipboard is unchanged. Clipboard managers, other apps or system history may retain copies. Quitting Beam can interrupt cleanup.
- Passwords requests no network access and exposes no AI tools. Use the launcher only to open the command. Enter secrets in the vault itself.

Vault format 2 encrypts titles, categories and field values together with a random AES-256-GCM data key. Two independently encrypted copies of the key allow access with either credential. The Mastercode uses PBKDF2-HMAC-SHA256 with 600,000 iterations and a random 16-byte salt. The 32-byte random recovery token uses HKDF-SHA256. Every encryption uses a fresh random 12-byte IV. Passwords never saves the Mastercode, plaintext token or unencrypted keys.

If you used an early build without recovery tokens, unlock with your original Mastercode to set up recovery. The existing record is replaced only after you copy the token and choose **Next**.

Passwords has not been independently audited. Encryption protects stored data. An unlocked vault depends on the integrity of Beam, its plugin bundle and your device. JavaScript cannot guarantee immediate erasure of memory. Use fictional data for evaluation.

## Build and install

From the repository root, run `pnpm build passwords`. In a compatible Beam build, open **Settings → Plugins → Install from File…** and select `plugins/passwords/passwords.beam-plugin`.

For development, run `node --test plugins/passwords/passwords.test.mjs`. The worker requires Web Crypto and checks for Beam’s `maskedFields`, `sensitiveSession`, `temporaryClipboard` and `passwordGenerator` capabilities before collecting credentials.
