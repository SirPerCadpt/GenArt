# GenArt

Turn images into generative artwork with p5.js. Add images, adjust the style, then download the result as an image or a video of it being drawn.

Everything happens in the browser. Images aren't uploaded to a server, and there's no output folder to set up. You can run GenArt on your computer or host it online.

## Start

You need [Node.js](https://nodejs.org) 20 or newer. There's nothing to install with npm.

Double-click `run.cmd`, or run this in the VS Code terminal:

```powershell
.\run.cmd
```

The landing page opens at http://127.0.0.1:8000/. Press `Ctrl+C` in the server's terminal or window to stop.

- **[Run GenArt](docs/RUNNING.md)**: VS Code, project links, settings and troubleshooting
- **[Host GenArt](docs/HOSTING.md)**: put it online or share it on your network

## Use it

| Sketch | What it does | Presets |
|---|---|---|
| Pollock | Repaints an image with loose, smeared brush marks | Classic, Fine, Expressive |
| Bubbles | Fills an image with growing shapes | Classic bubbles, Mixed outlines |
| Oil paint | Paints an image with curved brush strokes, from large to small | Classic, Loose, Detailed, Long strokes |
| Marbling | Turns an image into marbled paint with drops, waves, combs and swirls | Combed, Swirls, Drops, Feathered |
| Slime mould | Grows a network of living veins that reveals an image | Veins, Threads, Network, Glow |
| Engraving | Draws an image with flowing lines that get thicker and thinner | Classic, Cross-hatched, Fine blue, Colour on black |
| Reaction–diffusion | Grows coral, spots and mazes that follow the light and dark of an image | Coral and spots, Maze ink, Dividing cells |
| Watercolour | Paints an image with soft, layered washes of see-through colour | Wash, Detailed, Wet and loose |
| Pointillism | Rebuilds an image from dots of pure colour that blend when seen from afar | Seurat, Bright, Fine dashes, True colour |
| Stippling | Draws an image with evenly spread dots, or one continuous line | Stipple, Fine, One line, White on black |
| Mosaic | Lays rows of small tiles that follow the shapes in an image | Classic, Dark grout, Small tiles, Large tiles |
| String art | Winds one long thread between pins to rebuild an image | Classic, Fine, Bold, White on black |
| Ink in water | Stirs an image like ink in water, with swirling currents | Swirl, Gentle, Storm |
| Electric dots | Charged dots push each other apart as dark areas pull them in | Halftone, Glow, Fine |
| Branching growth | Grows roots and veins that reach towards the dark parts of an image | Roots, Tree, Veins, Coral |
| Vibrating sand | Shakes sand into wave patterns on a vibrating plate, coloured by the image | Waves, Classic sand, Image sand, Fine waves |

1. **Add images.** Choose or drop one or more JPG, PNG or WebP files, up to 50 MB each. Switch between them under **Current image**, or use the sample that each sketch starts with. Your images are cleared when you leave or reload the page.
2. **Create your artwork.** Choose a preset and adjust the settings. The artwork restarts when you change something.
3. **Download it.** Select **Download image** for a PNG or JPG, or **Record video**. Keep the tab visible while recording, or the recording stops without downloading. If a download doesn't start, select **Download again**.

Your browser's settings decide where downloads go. To choose a folder each time, such as one in Dropbox, turn on your browser's option to ask where to save files. Files are named `<sketch>_<UTC time>_seed-<seed>`.

Videos are recorded as MP4 if the browser supports it for that image size, or WebM if not. If MP4 recording fails, GenArt records again as WebM. You don't need FFmpeg.

The same image, settings and seed recreate the same finished artwork in the same browser. Some browsers switch between drawing with the graphics card and the processor, which can slightly change edges and colours.

| Key | Action |
|---|---|
| `Space` | Play or pause |
| `R` | Restart |
| `N` | New seed |
| `S` | Download image |

Shortcuts don't run while a field, button or link is focused.

## Project structure

```
index.html            Landing page
run.cmd               Starts the server and opens the landing page
server.mjs            Read-only web server
scripts/              Static build and the list of public files
sketches/<id>/        One folder per sketch
shared/               Studio, video recording, styles and drawing helpers
assets/source/        Sample image, lisboa1.jpg (public when hosted)
assets/previews/      Landing page pictures
vendor/               p5.js 1.4.0 (don't edit)
archive/              Earlier samples, results and reference images (not on the site)
tests/                Server and build tests
docs/                 Guides and code rules
.claude/skills/       Project skills for Claude
Dockerfile            Container setup for hosting
```

## Development

- `npm test` tests the server and the static build.
- `npm run build` creates a site in `dist/` that's ready for any static web host.
- The public site is updated by running a GitHub workflow. Read [Host GenArt](docs/HOSTING.md#github-pages) first.

To see which sketches are planned, read the [sketch to-do list](docs/TODO.md).

More guides: [Architecture](docs/ARCHITECTURE.md), [Code rules](docs/CODE-RULES.md) and [UI/UX](docs/UI-UX.md).
