# Screen Capture

Requires Beam 0.2.9 or later.

Open **Screen Capture** or type `cap show`. The bar starts on the display under the pointer. Choose **Full** or **Area** under **Screenshot** or **GIF** to start immediately. Open **Options** to switch displays, adjust GIF recording or choose what happens after capture. These choices apply to this session. Set permanent defaults under **Settings → Plugins**.

| Command | Result |
| --- | --- |
| `cap full` | Take a PNG screenshot of the display under the pointer |
| `cap area` | Select an area for a screenshot |
| `cap gif` | Record the display under the pointer |
| `cap region` | Record a selected area |

Drag to select, move the box or adjust its corners. Confirm with Enter. A ring counts down for three seconds before GIF recording begins. Stop early with the square button or press Esc to cancel.

The preview shows the format, dimensions and file size. Choose **Discard**, **Save As** or **Copy**. Cancelling the save dialog keeps the preview open. Under plugin settings, choose immediate copying or saving to skip preview. Copying a GIF also provides a temporary file for apps that paste attachments. Paste it before changing the clipboard or quitting Beam.

GIF presets target 640 px at 8 fps, 1280 px at 10 fps or 1600 px at 15 fps on the longest edge. Actual rates depend on hardware and content. Set a duration from 5 to 60 seconds and choose whether to include the pointer. Use a smaller area for large recordings. GIFs are limited to 128 MiB.

Capture runs locally in Beam. Screen pixels and destination paths stay outside plugin code. On macOS 12.3 or newer, allow Beam to record the screen in Privacy & Security. Windows requires a display that supports desktop duplication.
