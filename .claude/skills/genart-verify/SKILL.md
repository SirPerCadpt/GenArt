---
name: genart-verify
description: Test GenArt changes in the browser and as a hosted site. Use after changing a sketch, the studio, interface, adding or downloading images, video recording, server, static build, container or run script, before calling the work done, or when the user asks to test GenArt, check that it works or check that it's ready to host.
---

# Check a GenArt change

**Don't publish the site or let other devices connect to test it.** Use only addresses on this computer, such as `127.0.0.1`. Don't use `0.0.0.0`.

## 1. Run the automated checks

```
npm test
node --check <each JavaScript file you changed>
```

The tests cover the server, public files and build, not the artwork or interface. Always check those in the browser.

## 2. Start the app

Start `genart` from `.claude/launch.json` and open http://127.0.0.1:8000. If you change `server.mjs` or `scripts/site.mjs`, restart it. For other files, reload the page. If the port is in use, don't stop a server you didn't start. Check which version it's running, or use another port.

## 3. Check what your change affects

If you changed shared code, check every sketch.

| Area | What to check |
|---|---|
| Drawing | It reaches 100% and shows "Finished." Look at a screenshot too, because finishing doesn't mean it looks right. |
| Presets | Each one draws correctly. Changing a style setting switches the preset to "Custom". |
| Repeatability | Two drawings with the same image, settings and seed match exactly. Use the script below. If possible, also compare two drawing speeds, using the **Speed** setting in Bubbles or **Drawing time** in Pollock. |
| Adding images | Choosing and dropping one or several files works, and you can switch between them. Files of the wrong type, or over 50 MB, are explained. A damaged image is removed and the current one stays. |
| Image download | PNG and JPG files have the right name and seed, and match the size of the canvas. **Download again** appears. |
| Video download | See "Check a video" below. Settings are locked while recording. Cancelling or hiding the tab downloads nothing. |
| Privacy | Adding, drawing and downloading don't send any image data over the network. |
| Layout | Follow the checks in `genart-ui`. |
| Browser console | There are no errors. |

To compare two drawings, run this in the page after each one finishes:

```js
const c = document.querySelector('.canvas-host canvas');
const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
const hash = await crypto.subtle.digest('SHA-256', data);
[...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
```

Reading a canvas can make the browser switch from GPU to CPU drawing, which slightly changes its pixels. To compare the sketch itself, use CPU drawing from the start: before loading p5, make `HTMLCanvasElement.prototype.getContext` always pass `willReadFrequently: true`. CPU drawing is slower for large canvases, so measure speed separately, without this change.

### Check downloads without saving files

Before starting a download, run this in the page. Reload the page when you're done.

```js
window.downloads = [];
const blobs = new Map();
const createObjectURL = URL.createObjectURL.bind(URL);
URL.createObjectURL = (blob) => {
  const url = createObjectURL(blob);
  blobs.set(url, blob);
  return url;
};
HTMLAnchorElement.prototype.click = function click() {
  const { size, type } = blobs.get(this.href) ?? {};
  window.downloads.push({ name: this.download, url: this.href, size, type });
};
```

This doesn't check whether the browser really saves the file. Saving a real file needs the user's permission. If you don't test it, say so.

### Check a video

Test an image with an odd width and height. Open the captured URL in a `<video>` element, then check that:

- Its dimensions are even, and no more than one pixel larger than the canvas.
- Its length includes the one-second hold. If it's about a second too short, frames aren't being captured during the hold.
- Its last frame matches the finished artwork, apart from small compression differences.

If the browser pane is hidden, timers slow down and recording stops. Screenshots may time out too. Ask the user to show the pane, or report that you couldn't check it. Don't assume it works.

## 4. Check hosting

Do this if you changed links, imports, file loading, public files, the build or the server:

1. Run `npm run build`. Check that `dist/` contains only public files.
2. Copy `dist/` to a folder named `GenArt` in a temporary folder. Serve **the temporary folder** with a plain static server, not `server.mjs`:

```
python -m http.server 8090 --bind 127.0.0.1 --directory <temporary folder>
```

3. Open http://127.0.0.1:8090/GenArt/. Go to each sketch and back, load a sample, add an image, then check the downloads.
4. Look for failed requests. Every request for a file should start with `/GenArt/`.

To test `HOST` and `PORT` safely, use another local address, such as `HOST=127.0.0.2`. If you changed the container setup and Docker is installed, build and run it. Otherwise, say that you didn't test it.

## 5. Clean up

1. Stop the servers you started, remove any temporary launch settings, and reset the browser size and colour mode.
2. Delete your temporary files. Git ignores `dist/`.
3. Run `git status` and check that there are no unexpected changes.
4. Tell the user what passed, what failed and what you didn't check.
