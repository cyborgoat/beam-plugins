# Color Picker

Run **Pick Color from Screen** (`pick`) or use the eyedropper beside **Color value** with ⌘⇧C on Mac or Ctrl+Shift+C on Windows. The launcher hides while you choose a pixel. Beam copies your preferred format and returns to the picker with the color selected. Escape cancels without changing the clipboard. The plugin receives only the selected color.

Search for `color picker` or `colorpicker`, or type `color` to open your starting color. Launcher text is only used to find the command. Change the alias in **Settings → Plugins → Color Picker → Commands**.

Paste HEX, RGB or HSL into **Color value**, drag a channel slider or edit a number from 0 to 255. The swatch and HEX, RGB and HSL rows update together. While typing an incomplete color, the swatch keeps the last valid color. **Pick Color from Screen** replaces the copy actions until the value is valid.

Hover over the eyedropper or the highlighted copy button to see its shortcut. Click a row’s copy button for that representation, or press ⌘Enter on macOS or Ctrl+Enter on Windows to copy the highlighted format. In **Settings**, choose the default copy format, HEX capitalization and starting color. An invalid starting color falls back to `#0F766E`.

Accepts three- or six-digit HEX, integer RGB channels and HSL with degrees and percentage saturation and lightness. Try `#08f`, `rgb(0, 136, 255)` or `hsl(208, 100%, 50%)`. Colors are opaque and rounded to 8-bit RGB.

Works offline. Clipboard permission is used to copy results.
