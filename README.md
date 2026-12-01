# GenArt

Turn images into generative artwork with p5.js, then save the result as an image or a video of it being drawn. Everything runs on your computer.

## Start

You need [Node.js](https://nodejs.org) 20 or newer. There's nothing to install with npm.

Double-click `run.cmd`, or run this in the VS Code terminal:

```powershell
.\run.cmd
```

The landing page opens at http://127.0.0.1:8000/. Choose a project there, or open [Pollock](http://127.0.0.1:8000/sketches/pollock/) or [Bubbles](http://127.0.0.1:8000/sketches/bubbles/) directly. Press `Ctrl+C` in the server's terminal or window to stop.

For VS Code steps, seeing your changes, testing and troubleshooting, see **[Run GenArt](docs/RUNNING.md)**.

[FFmpeg](https://ffmpeg.org) is optional. If it's on your `PATH`, videos are saved as MP4. Otherwise, or if conversion fails, they're saved as WebM. Use a recent version of Chrome or Edge to record video.

## Sketches

| Sketch | What it does | Presets |
|---|---|---|
| Pollock | Repaints an image with loose, smeared brush marks | Classic, Fine, Expressive |
| Bubbles | Fills an image with growing shapes | Classic bubbles, Mixed outlines |

1. Choose an image, or drop in your own JPG, PNG or WebP (up to 50 MB). Your image isn't uploaded or copied.
2. Choose a preset and adjust the settings. The artwork restarts when you change something.
3. Select **Save image** or **Record video**. Keep the tab visible while recording, or the recording stops without saving.

To keep an image in the source list, add it to `assets/source/`.

The same image, settings and seed recreate the same finished artwork in the same browser.

| Key | Action |
|---|---|
| `Space` | Play or pause |
| `R` | Restart |
| `N` | New seed |
| `S` | Save image |

Shortcuts don't run while a field, button or link is focused.

## Output folder

`outputDir` in `genart.config.json` sets where exports are saved:

```
C:\Users\pedrosampaio\ByMe Dropbox\Pedro Sampaio\GenArt
├── images\   PNG and JPG
└── videos\   MP4 or WebM
```

Files are named `<sketch>_<UTC time>_seed-<seed>` and never overwrite each other. Dropbox syncs this folder if it's running.

In JSON, write each backslash as `\\`. To use another folder or port without changing the file, use `run.cmd --output "D:\Art" --port 8080`, or set `GENART_OUTPUT_DIR` and `GENART_PORT`. Command-line options take priority over environment variables, which take priority over the file. The folder's parent must already exist. This stops a missing Dropbox folder from being recreated in the wrong place.

## Project structure

```
index.html            Landing page
run.cmd               Starts the server and opens the landing page
server.mjs            Local server and export saving
genart.config.json    Port and output folder
sketches/<id>/        One folder per sketch
shared/               Studio, styles and browser helpers
assets/source/        Source images
archive/              Earlier results and reference images
vendor/               p5.js 1.4.0 (don't edit)
tests/                Server tests
docs/                 Running guide, architecture, code rules and UI/UX guide
.claude/skills/       Project skills for Claude
```

## Development

Run `npm test` to test the server. It uses a temporary folder, not your output folder. To try exports by hand without saving to Dropbox:

```
node server.mjs --port 8001 --output .test-output
```

- [Run GenArt](docs/RUNNING.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Code rules](docs/CODE-RULES.md)
- [UI/UX guide](docs/UI-UX.md)
