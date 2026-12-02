# Architecture

GenArt is a static web app. All image processing, recording and downloading happens in the browser:

```
image from device or samples ──> pixels ──> sketch ──> canvas ──> PNG, JPG, MP4 or WebM download
                              files.js   sketch.js  studio.js      studio.js, recorder.js
```

The server only delivers public files, so a static web host can replace it. Nothing is uploaded, and there's no output folder.

## Sketches

Each sketch calls `createStudio()` once with:

| Field | Purpose |
|---|---|
| `id` | Used in file names. Use the folder name, with lowercase letters, numbers and hyphens. |
| `title`, `summary` | Text shown in the studio |
| `controls` | Settings, in display order |
| `presets` | Setting values by preset name. The first preset is the default and must set every control. |
| `createRenderer` | Starts a new drawing |

Each control has a `key`, `label`, `type` and `value`, and can have a `hint`:

| Type | Extra fields | Value passed to the sketch |
|---|---|---|
| `range` | `min`, `max`, `step` | Number |
| `select` | `options: [{ value, label }]` | String |
| `color` | none | `#rrggbb` string |

### Renderer

`createRenderer({ p, source, params })` runs each time the artwork restarts. The studio has already resized the canvas and set the random seed.

- `p`: the p5 instance, with one canvas pixel per image pixel.
- `source`: `{ width, height, pixels }`. The pixel at `x, y` starts at `(y * width + x) * 4`, in red, green, blue, alpha order. Treat it as read-only.
- `params`: the current value of each setting.

It paints the background and returns `{ step() }`. Each `step()` draws one frame and returns progress from 0 to 1. It must eventually return exactly 1, which ends playback and recording.

Each step does a limited amount of work, so the page stays responsive. The time limit may change how much is drawn per frame, but never the order of random calls. That's what makes a seed repeatable.

Some browsers switch a canvas between GPU and CPU drawing, such as after its pixels are read several times. This can slightly change smoothed edges and colours for the same seed, but not which shapes are drawn. Sketches must never use pixels read from the main canvas to decide what to draw.

### Shared drawing code

| File | What it does |
|---|---|
| `shared/frames.js` | `runFrame()` runs a drawing generator for one frame. Each `yield` is the share of a frame that was just drawn, or 0 for work that draws nothing. `createPacer()` spreads any number of steps over the drawing time, and waits between steps if there are fewer steps than frames. |
| `shared/maps.js` | Finds the average colour and line direction in each cell of an image. |
| `shared/streamlines.js` | Plans evenly spaced lines that follow a direction. Engraving and Mosaic use it. |
| `shared/sampling.js` | Reads smoothly blended colours from any position in an image. Marbling and Ink in water use it. |
| `shared/layers.js` | Creates off-screen canvases. `createMaskedLayer()` shows the image or a colour through a small, scaled-up mask, as in Slime mould and Reaction–diffusion. |

## Studio

- **Clock:** a 30 fps timer calls `p.redraw()`. It doesn't rely on `requestAnimationFrame`, which pauses when the page isn't being drawn. Browsers also slow timers in hidden tabs. A slow frame lowers the frame rate, so drawing takes longer.
- **Added images:** these are `File` objects kept in memory in `state.uploads`. They aren't saved, and are cleared when someone leaves or reloads the page. Files are checked by type and size, then by loading them. A newly added image that can't be loaded is removed from the menu.
- **Default image:** every sketch starts with `DEFAULT_SAMPLE` from `shared/files.js`, which is `lisboa1.jpg`. If it's missing, the first sample is used. People can choose another sample or add their own.
- **Loading images:** each load has an ID, so a slow load can't replace a newer choice. Images larger than the chosen size are shrunk, and smaller ones are never enlarged. `image.decode()` isn't used because it can wait until the page is drawn.
- **Image downloads:** playback pauses and settings are locked while the file is created, so its name has the right seed.
- **Downloads:** browsers may block automatic downloads, such as one after a long recording. The latest file stays in memory for **Download again** until a newer one replaces it or the page closes.

## Video

`shared/recorder.js` records a copy of the canvas that's one pixel larger wherever a dimension is odd, because MP4 needs even dimensions. The extra pixels repeat the edge.

It uses H.264 MP4 if the browser supports it and the frame fits H.264 level 5.2. Otherwise, it prefers WebM. The format is chosen automatically.

Some browsers report that they support MP4 but then fail to encode it, such as Chrome on Windows with some small, irregular recordings. If an MP4 recording fails, the studio starts again once with WebM, and uses WebM for the rest of the visit.

Browsers only record a frame when the canvas changes. The studio calls `capture()` after each drawn frame, and keeps calling it during the one-second hold at the end. Without that, the hold would be missing from the video.

Cancelling, hiding the tab or a drawing error ends the recording without downloading it. The recording is kept in memory, so long or large videos use more memory.

## Public files

`scripts/site.mjs` defines which folders and file types are public. The server and the build both use it.

- **Links must be relative**, so the app also works in a subfolder such as `/GenArt/`. Use `import.meta.url` for files loaded by shared code, as `files.js` does.
- **Samples:** browsers can't list a folder, so they load `assets/samples.json`. The server creates it for each request, and the build saves it in `dist/`. It isn't kept in the repo.
- **Build:** `npm run build` replaces `dist/` with the landing page and public folders. It also adds `.nojekyll`, so GitHub Pages serves the files as they are.

## Server

`server.mjs` has no dependencies and no settings file. By default, only this computer can connect. `HOST` and `PORT`, or `--host` and `--port`, change that. It also:

- Compresses text files, and uses ETags so browsers only download files that have changed.
- Adds a missing `/` to sketch links, using a relative redirect that works behind a proxy.
- Stops cleanly when a hosting service sends `SIGTERM`.

### Security

The server may be public, so keep these protections:

- **It's read-only.** It only allows `GET` and `HEAD`, and never saves anything.
- **It only serves public files.** Hidden files, path traversal, unknown file types and links that lead outside a public folder are blocked. It never serves the whole project folder, because that contains `.git`.
- **It sends security headers.** The content security policy allows scripts only from the same site. Static hosts don't use these headers unless they're set up there too.
- **Error messages don't include file paths or other server details.**

The old version saved files to disk, so it had to check the `Host` and `Origin` headers. A read-only server doesn't need those checks, and they would block custom domains. **Don't add uploads or saving without sign-in, limits and a security review.**

The server doesn't provide HTTPS, sign-in or rate limits. Use the host or a proxy for those. See [Host GenArt](HOSTING.md).
