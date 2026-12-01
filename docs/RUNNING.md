# Run GenArt

## What you need

| Tool | Needed for |
|---|---|
| [Node.js](https://nodejs.org) 20 or newer | Running the app. You don't need `npm install`. |
| A recent version of Chrome or Edge | Recording video |
| [FFmpeg](https://ffmpeg.org) on your `PATH` (optional) | Saving videos as MP4 instead of WebM |

To check what's installed, run `node --version` and `ffmpeg -version`.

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

On macOS or Linux, use `npm start`. First set an output folder that exists on that computer, as explained in [Change the port or output folder](#change-the-port-or-output-folder).

## Stop the server

Press **Ctrl+C** in the server's terminal or window. If it asks "Terminate batch job (Y/N)?", enter `Y`.

## Open each project

Choose a card on the landing page, or use a direct link. To go back, select **GenArt** at the top left.

| Page | Link | Main code |
|---|---|---|
| Landing page | http://127.0.0.1:8000/ | `index.html` |
| Pollock | http://127.0.0.1:8000/sketches/pollock/ | `sketches/pollock/sketch.js` |
| Bubbles | http://127.0.0.1:8000/sketches/bubbles/ | `sketches/bubbles/sketch.js` |

- Keep the `/` at the end of project links. Without it, the page isn't found.
- One server runs every page, so you can open projects in separate tabs.
- New projects use the same pattern: `http://127.0.0.1:8000/sketches/<id>/`.
- The original NFTbobles versions are now the **Classic bubbles** and **Mixed outlines** presets in Bubbles.

To view a page inside VS Code, press **Ctrl+Shift+P**, run **Simple Browser: Show**, and paste its link. Use Chrome or Edge to record video.

## See your changes

The browser doesn't refresh automatically.

| What you changed | What to do |
|---|---|
| A sketch, page, style or anything in `shared/` | Save the file, then refresh the browser |
| Images in `assets/source/` | Refresh the project page |
| `server.mjs` or `genart.config.json` | Save the file, then stop and restart the server |

To find errors, press **F12** in Chrome or Edge and open the **Console** tab. Server errors appear in its terminal or window.

## Test without saving to your output folder

Exports normally go to the folder in `genart.config.json`, which may sync with Dropbox. To save to `.test-output/` in the project folder instead, run:

```powershell
node server.mjs --port 8001 --output .test-output
```

Then open http://127.0.0.1:8001/. The landing page shows which output folder is in use. Git ignores `.test-output/`.

To run the automated server tests, use:

```powershell
node --test
```

They use a temporary folder and don't need the server to be running.

## Change the port or output folder

To change them permanently, edit `genart.config.json` and restart the server. In this file, write each `\` in a Windows path as `\\`.

To change them for one run, use options:

```powershell
.\run.cmd --port 8080 --output "D:\Art"
```

If you change the port, use the new number in every link.

| Setting | Option | Environment variable | In `genart.config.json` |
|---|---|---|---|
| Port | `--port` | `GENART_PORT` | `port` |
| Output folder | `--output` | `GENART_OUTPUT_DIR` | `outputDir` |

Options take priority over environment variables, which take priority over the file. Relative output paths start from the project folder.

The server creates the output folder if needed, along with its `images` and `videos` folders. The output folder's parent must already exist.

## Troubleshooting

| Problem | What to do |
|---|---|
| **"Port 8000 is already in use"** | GenArt may already be running, so try http://127.0.0.1:8000/. Otherwise, stop the other program or run `.\run.cmd --port 8080`. |
| **"Node.js 20 or newer is required"** | Install Node.js, then close and reopen VS Code or the terminal. |
| **Node.js is installed, but the server won't start** | Run `node --version`. If it's older than 20, update Node.js. Otherwise, read the error in the terminal. |
| **"Output location is unavailable"** | The output folder's parent wasn't found. Check that the Dropbox folder exists on this computer, or choose another folder. |
| **A JSON error when starting** | Check the commas and quotation marks in `genart.config.json`, and write each `\` as `\\`. |
| **`run.cmd` isn't recognized** | In the project folder, run `.\run.cmd`, including the `.\`. |
| **PowerShell blocks `npm start` or `npm test`** | Run `.\run.cmd` or `node --test` instead. You don't need to change PowerShell's security settings. |
| **"Not found" on a project page** | Add `/` to the end of the link and check the project's name. |
| **A blank page, or images that won't load** | Use the server's link. Don't open the HTML file directly or use the Live Server extension. |
| **"The GenArt server is not responding"** | Start the server again, then refresh the page. |
| **Your changes don't appear** | Save the file and refresh the browser. If you changed the server or its settings, restart the server. |
| **Drawing is very slow** | Keep the tab visible, because browsers slow hidden tabs. You can also choose a smaller **Longest side**. In Pollock, increase **Mark spacing**. In Bubbles, reduce **Most shapes**. |
| **Recording stops without saving** | Keep the tab visible until the status line shows where the video was saved. |
| **Video saves as WebM instead of MP4** | Run `ffmpeg -version`. If it isn't found, install FFmpeg and add it to your `PATH`, then reopen the terminal and restart the server. If FFmpeg is installed, the conversion failed, so the original WebM was kept. |
