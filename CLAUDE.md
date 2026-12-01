# GenArt

A web app that turns images into generative artwork with p5.js. People add images, create artwork and download it in the browser. It uses plain HTML, CSS and JavaScript modules, with no npm dependencies.

It must work on any static web host, including in a subfolder. `server.mjs` is a read-only way to run or host it. There's no output folder, and images are never sent to a server.

## Commands

- Start: `run.cmd` or `npm run dev`, at http://127.0.0.1:8000. For browser checks, use `genart` in `.claude/launch.json`.
- Test the server and build: `npm test`
- Build the static site in `dist/`: `npm run build`

Never publish the site, or make the server available to other devices, unless the user asks. Everything in `assets/` becomes public when the app is hosted.

## Rules

@docs/CODE-RULES.md

Read these guides before making related changes, and keep them up to date:

- `docs/ARCHITECTURE.md`: server, build, studio, recording, or how sketches connect to the studio
- `docs/UI-UX.md`: interface
- `docs/HOSTING.md`: hosting, public files or container setup
- `docs/RUNNING.md`: how the app starts, its links, options or error messages
- `docs/TODO.md`: planned sketches. Tick one off only when it's built and checked.

## Skills

Use the matching project skill:

- `genart-new-sketch`: add a sketch or image effect
- `genart-image-processing`: change how a sketch draws, or fix its speed or image quality
- `genart-ui`: change the landing page, studio, adding or downloading images, controls or styles
- `genart-verify`: check any code change before calling it done, including hosting changes
