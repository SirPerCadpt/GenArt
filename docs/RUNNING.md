# Run GenArt

This guide covers running GenArt on your computer. To put it online or share it on your network, see [Host GenArt](HOSTING.md).

## What you need

- [Node.js](https://nodejs.org) 20 or newer. Run `node --version` to check. You don't need `npm install`.
- A recent version of Chrome, Edge or Safari to record video.

## Start from File Explorer

Double-click `run.cmd` in the project folder. The landing page opens in your browser. Keep the server window open while you use the app.

## Start from VS Code

1. Choose **File > Open Folder…** and open the project folder, or open `GenArt.code-workspace`.
2. Choose **Terminal > New Terminal**.
3. Run this in the terminal:

```powershell
.\run.cmd
```

The landing page opens in your browser. Keep the terminal open while you use the app.

To start the server without opening a browser, run:

```powershell
node server.mjs
```

On macOS or Linux, use `npm run dev` to open the browser too, or `npm start` to start only the server.

## Stop the server

Press **Ctrl+C** in the server's terminal or window. If it asks "Terminate batch job (Y/N)?", enter `Y`.

## Open each project

Choose a card on the landing page, or use a direct link. To go back, select **GenArt** at the top left.

| Page | Link | Main code |
|---|---|---|
| Landing page | http://127.0.0.1:8000/ | `index.html` |
| Pollock | http://127.0.0.1:8000/sketches/pollock/ | `sketches/pollock/sketch.js` |
| Bubbles | http://127.0.0.1:8000/sketches/bubbles/ | `sketches/bubbles/sketch.js` |
| Oil paint | http://127.0.0.1:8000/sketches/oil-paint/ | `sketches/oil-paint/sketch.js` |
| Marbling | http://127.0.0.1:8000/sketches/marbling/ | `sketches/marbling/sketch.js` |
| Slime mould | http://127.0.0.1:8000/sketches/slime-mould/ | `sketches/slime-mould/sketch.js` |
| Engraving | http://127.0.0.1:8000/sketches/engraving/ | `sketches/engraving/sketch.js` |
| Reaction–diffusion | http://127.0.0.1:8000/sketches/reaction-diffusion/ | `sketches/reaction-diffusion/sketch.js` |
| Watercolour | http://127.0.0.1:8000/sketches/watercolour/ | `sketches/watercolour/sketch.js` |
| Pointillism | http://127.0.0.1:8000/sketches/pointillism/ | `sketches/pointillism/sketch.js` |
| Stippling | http://127.0.0.1:8000/sketches/stippling/ | `sketches/stippling/sketch.js` |
| Mosaic | http://127.0.0.1:8000/sketches/mosaic/ | `sketches/mosaic/sketch.js` |
| String art | http://127.0.0.1:8000/sketches/string-art/ | `sketches/string-art/sketch.js` |
| Ink in water | http://127.0.0.1:8000/sketches/ink-in-water/ | `sketches/ink-in-water/sketch.js` |
| Electric dots | http://127.0.0.1:8000/sketches/electric-dots/ | `sketches/electric-dots/sketch.js` |
| Branching growth | http://127.0.0.1:8000/sketches/branching-growth/ | `sketches/branching-growth/sketch.js` |
| Vibrating sand | http://127.0.0.1:8000/sketches/vibrating-sand/ | `sketches/vibrating-sand/sketch.js` |

- One server runs every page, so you can open projects in separate tabs. Each tab has its own added images.
- New projects use the same pattern: `http://127.0.0.1:8000/sketches/<id>/`.
- The original NFTbobles versions are now the **Classic bubbles** and **Mixed outlines** presets in Bubbles.

To view a page inside VS Code, press **Ctrl+Shift+P**, run **Simple Browser: Show**, and paste its link. Use a full browser for downloads and video.

## Add and download images

Use **Add your images** in a project to choose files, or drop them anywhere on the page. You don't need to copy them into the project. They stay in that browser tab until you leave or reload the page.

Downloads go wherever your browser normally saves them. To choose the folder each time, turn on the browser's option to ask where to save files.

To change the samples everyone sees, add or remove images in `assets/source/`. They become public if you host the app. Keep `lisboa1.jpg`, because every sketch starts with it.

## See your changes

The browser doesn't refresh automatically. Refreshing clears any images you've added.

| What you changed | What to do |
|---|---|
| A sketch, page, style, sample image or anything in `shared/` | Save the file, then refresh the browser |
| `server.mjs` or `scripts/site.mjs` | Save the file, then stop and restart the server |
| Anything in a hosted static site | Build and publish it again |

To find errors, press **F12** in Chrome or Edge and open the **Console** tab. Server errors appear in its terminal or window.

## Run the tests

```powershell
node --test
```

This tests the server and the static build. You don't need to start the server first.

## Change the port or host

| Setting | Option | Environment variable | Default |
|---|---|---|---|
| Port | `--port` | `PORT` | `8000` |
| Host | `--host` | `HOST` | `127.0.0.1` (this computer only) |

Options take priority over environment variables. For example, to use port 8080:

```powershell
.\run.cmd --port 8080
```

If you change the port, use the new number in every link. Read [Host GenArt](HOSTING.md) before changing the host, because it can let other devices connect.

## Troubleshooting

| Problem | What to do |
|---|---|
| **"Port 8000 is already in use"** | GenArt may already be running, so try http://127.0.0.1:8000/. If that's an older version, stop it. You can also run `.\run.cmd --port 8080`. |
| **"Node.js 20 or newer is required"** | Install Node.js, then close and reopen VS Code or the terminal. |
| **Node.js is installed, but the server won't start** | Run `node --version`. If it's older than 20, update Node.js. Otherwise, read the error in the terminal. |
| **"Unknown option '--output'"** | Remove `--output`. Files now download through the browser. |
| **`run.cmd` isn't recognized** | In the project folder, run `.\run.cmd`, including the `.\`. |
| **PowerShell blocks `npm`** | Use `.\run.cmd`, `node --test` or `node scripts/build.mjs` instead. You don't need to change PowerShell's security settings. |
| **"Not found" on a project page** | Check the project's name in the link. |
| **A blank page** | Use the server's link. Don't open the HTML file directly. Then check the browser console for errors. |
| **"The samples could not be loaded"** | Restart the server, because an older version may still be running. For a hosted static site, build and publish it again. You can still add your own images. |
| **An image isn't added** | Use JPG, PNG or WebP files up to 50 MB each. Convert HEIC photos to JPG first. |
| **Your images disappeared** | Added images are cleared when you leave or reload the page. Add them again. |
| **A download doesn't start** | Select **Download again**, and allow downloads if the browser asks. Use a full browser instead of a preview inside another app. |
| **Your changes don't appear** | Save the file and refresh the browser. If you changed the server, restart it. |
| **Drawing is very slow, or the browser runs out of memory** | Keep the tab visible and choose a smaller **Longest side**. In Pollock, you can also increase **Mark spacing**. In Bubbles, reduce **Most shapes**. In Oil paint, increase **Smallest brush** or reduce **Detail**. In Marbling, use fewer drops, combs and swirls. In Slime mould, reduce **Longest side of trail map** or **Particles**. In Engraving, increase **Line spacing**. In other sketches, reduce the number of dots, grains, lines, steps or the size of the map or pattern. |
| **Recording stops without downloading** | Keep the tab visible until the status line says the video is ready. If recording fails, choose a smaller **Longest side**. |
| **Video is WebM instead of MP4** | Your browser can't record MP4 at that size. Choose a smaller **Longest side**, or try the latest version of Chrome, Edge or Safari. |
