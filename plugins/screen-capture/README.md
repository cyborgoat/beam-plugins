# Screen Capture

The capture toolbar requires Beam 0.2.9 or later. Update Beam for nested commands. On older versions use `cap show`.

Open **Screen Capture** or type `cap show`. The bar starts on the display under the pointer. Choose **Display** or **Region** under **Screenshot** or **GIF** to start immediately. Open **Options** to switch displays, adjust GIF recording or choose what happens after capture. These choices apply to this session. Set permanent defaults under **Settings → Plugins**.

| Command | Result |
| --- | --- |
| `cap` | Browse all capture commands |
| `cap show` | Open the capture toolbar |
| `cap screenshot` | Choose a screenshot target |
| `cap screenshot display` | Take a PNG screenshot of the display under the pointer |
| `cap screenshot region` | Select a region for a screenshot |
| `cap gif` | Choose a GIF recording target |
| `cap gif display` | Record the display under the pointer |
| `cap gif region` | Record a selected region |

When several commands match, select one with the arrow keys or a click, then press Enter. You can also narrow the results by typing more, such as `cap gif r`. Use `full` for `display` or `area` for `region` after the format. The old target-only shortcuts are retired.

Drag to select, move the box or adjust its corners. Confirm with Enter. A ring counts down for three seconds before GIF recording begins. Stop early with the square button or press Esc to cancel.

The preview shows the format, dimensions and file size. Choose **Discard**, **Save As** or **Copy**. Cancelling the save dialog keeps the preview open. Under plugin settings, choose immediate copying or saving to skip preview. Copying a GIF also provides a temporary file for apps that paste attachments. Paste it before changing the clipboard or quitting Beam.

GIF presets target 640 px at 8 fps, 1280 px at 10 fps or 1600 px at 15 fps on the longest edge. Actual rates depend on hardware and content. Set a duration from 5 to 60 seconds and choose whether to include the pointer. Use a smaller area for large recordings. GIFs are limited to 128 MiB.

Capture runs locally in Beam. Screen pixels and destination paths stay outside plugin code. On macOS 12.3 or newer, allow Beam to record the screen in Privacy & Security. Windows requires a display that supports desktop duplication.
