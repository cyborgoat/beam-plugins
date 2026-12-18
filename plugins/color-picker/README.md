# Color Picker

Search for **Color Picker** by name or type `color` to open your starting color. To open a specific color, type it directly after the alias, as in `color #0F766E` or `color hsl(258, 87%, 67%)`. These shortcuts also work on Beam 0.1.0. On builds with the **Commands** tab, change the alias in **Settings → Plugins → Color Picker → Commands**.

Paste a color, drag a channel slider or edit a number from 0 to 255. The swatch and HEX, RGB and HSL rows update together. While typing an incomplete color, the swatch keeps the last valid color and copying is blocked.

Click a row’s copy button for that representation, or press ⌘Enter on macOS or Ctrl+Enter on Windows to copy the highlighted format. In **Settings**, choose the default copy format, HEX capitalization and starting color. An explicit command argument takes priority. An invalid starting color falls back to `#0F766E`.

Accepts three- or six-digit HEX, integer RGB channels and HSL with degrees and percentage saturation and lightness. Try `#08f`, `rgb(0, 136, 255)` or `hsl(208, 100%, 50%)`. Colors are opaque and rounded to 8-bit RGB. Older hosts use a format selector and support typed input even without the color field.

Works offline. Clipboard permission is used to copy results.
