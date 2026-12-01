# Architecture

```
sketches/<id>/sketch.js ──> shared/studio.js ──> shared/api.js ──> server.mjs ──> output folder
   settings + drawing       UI, clock, export     HTTP, pixels      files, FFmpeg
```

## Sketches

Each sketch calls `createStudio()` once with:

| Field | Purpose |
|---|---|
| `id` | Used in file names. Lowercase letters, numbers and hyphens, up to 40 characters. Use the folder name. |
| `title`, `summary` | Text shown in the studio |
| `defaultSource` | File name in `assets/source/`. If it's missing, the first image is used. |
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

## Studio

- **Clock:** a 30 fps timer calls `p.redraw()`. It doesn't rely on `requestAnimationFrame`, which pauses when the page isn't being drawn. Browsers also slow timers in hidden tabs. A slow frame lowers the frame rate, so drawing takes longer.
- **Loading images:** each load has an ID, so a slow load can't replace a newer choice. Images larger than the chosen size are shrunk, and smaller ones are never enlarged. `image.decode()` isn't used because it can wait until the page is drawn.
- **Saving images:** playback pauses and settings are locked until the file is saved, so the file name has the right seed.
- **Recording:** the artwork restarts and is captured as WebM, with a one-second hold at the end. Cancelling, hiding the tab or a drawing error ends the recording without saving it.

## Server

| Route | Purpose |
|---|---|
| `GET /api/config` | Output folder |
| `GET /api/sources` | Images in `assets/source/` |
| `GET /api/exports` | The 12 latest exports |
| `POST /api/exports?sketch=&seed=` | Save a PNG, JPG or WebM file |
| `GET /exports/images/…`, `GET /exports/videos/…` | View an export |

### Saving

1. The upload is written to a hidden `.part` file. Images can be up to 100 MB and videos up to 1 GB.
2. FFmpeg tries to convert videos to H.264 MP4 at 30 fps. Odd dimensions get one extra row or column of pixels, because this format needs even dimensions. If conversion fails, the WebM is kept.
3. The server reserves a unique name, then moves the finished file into place. Partial files are removed, even after an error. If the server is forced to close, a `.part` file can be left behind.

### Security

The server can write files, so keep all of these protections:

- It listens only on `127.0.0.1` and checks the `Host` header to block DNS rebinding.
- Saving requires the same origin and an `X-GenArt: 1` header, so other websites can't save files.
- Only the landing page and `PUBLIC_DIRS` are served. Hidden files, path traversal and links that lead outside a public folder are blocked. The repo root is never served because it contains `.git`.
- The server chooses the folder and file name. Browsers can send only a validated sketch ID, seed and file type.
- FFmpeg runs without a shell, and its file paths come from the server.
- A content security policy allows scripts only from this server.

Other programs on the same computer can still call the server. These protections are for a local tool, so don't put it on a network or the internet.
