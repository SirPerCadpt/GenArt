# GenArt

A local studio that turns images into generative artwork with p5.js. It uses plain HTML, CSS and JavaScript modules and a Node server, with no build step or npm dependencies.

## Commands

- Start: `run.cmd` or `npm start`, at http://127.0.0.1:8000. **Exports go to the user's Dropbox.**
- Test the server: `npm test`
- Test in the browser: use `genart-test` in `.claude/launch.json` (port 8001). Exports go to `.test-output/`, which Git ignores.

Never save test exports to the folder in `genart.config.json`.

## Rules

@docs/CODE-RULES.md

Read `docs/ARCHITECTURE.md` before changing the server, the studio or how sketches connect to it. Read `docs/UI-UX.md` before changing the interface. If you change how the app starts, its links, options or error messages, update `docs/RUNNING.md`.

## Skills

Use the matching project skill:

- `genart-new-sketch`: add a sketch or image effect
- `genart-image-processing`: change how a sketch draws, or fix its speed or image quality
- `genart-ui`: change the landing page, studio, controls or styles
- `genart-verify`: check any code change before calling it done
