---
name: genart-verify
description: Test GenArt changes without saving anything to the user's Dropbox. Use after changing a sketch, the studio, interface, server, exports or run script, before calling the work done, or when the user asks to test GenArt or check that it works.
---

# Check a GenArt change

**Never save test exports to the folder in `genart.config.json`.** It syncs with Dropbox. Before saving anything, check that the landing page shows `.test-output` as the output folder.

## 1. Run the automated checks

```
npm test
node --check <each JavaScript file you changed>
```

The tests cover the server, not the artwork or interface. Always check those in the browser.

## 2. Start the test server

Start `genart-test` from `.claude/launch.json` and open http://127.0.0.1:8001. If you change `server.mjs`, restart it. For other files, reload the page.

## 3. Check what your change affects

If you changed shared code, check every sketch.

| Area | What to check |
|---|---|
| Drawing | It reaches 100% and shows "Finished." Look at a screenshot too, because finishing doesn't mean it looks right. |
| Presets | Each one draws correctly. Changing a style setting switches the preset to "Custom". |
| Repeatability | Two drawings with the same image, settings and seed match exactly. Use the script below. If possible, also compare two drawing speeds, using the **Speed** setting in Bubbles or **Drawing time** in Pollock. |
| Images | Built-in images, choosing a file and dropping a file all work. Files that aren't images are rejected with a clear message. |
| Image export | PNG and JPG files open and match the size of the canvas. |
| Video export | The video saves, plays and ends with the finished artwork. Settings are locked while recording. Cancelling or hiding the tab saves nothing. |
| Landing page | Every card opens, and new exports appear. |
| Layout | Follow the checks in `genart-ui`. |
| Browser console | There are no errors. |

To compare two drawings, run this in the page after each one finishes:

```js
const c = document.querySelector('canvas');
const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
const hash = await crypto.subtle.digest('SHA-256', data);
[...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
```

If FFmpeg is installed, check the video's format:

```
ffprobe -v error -show_entries stream=codec_name,pix_fmt,color_range,width,height -show_entries format=duration -of default=nw=1 "<file>"
```

Expect `h264`, `yuv420p`, `tv` and even dimensions. Without FFmpeg, expect a WebM file. Also check that no `.part` files are left in `.test-output/`.

If the browser pane isn't being drawn, screenshots may time out and video capture may not work. Ask the user to show the pane, or report that you couldn't check it. Don't assume it works.

## 4. Clean up

1. Stop the test server, and reset the browser size and colour mode.
2. Delete only the test exports you made in `.test-output/`.
3. Run `git status` and check that there are no unexpected changes.
4. Tell the user what passed, what failed and what you didn't check.
