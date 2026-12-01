# Code rules

## Structure

1. Each sketch has its own folder, `sketches/<id>/`. Add variations as presets or settings. Never copy a sketch folder.
2. Sketches only define settings and drawing. Image loading, controls, playback, recording and downloads belong in `shared/`.
3. Sketches don't import from each other. Move code to `shared/` once two sketches need it.
4. Use plain JavaScript modules. The app must run without a build step, because the build only copies files. Ask before adding a dependency.
5. Don't edit `vendor/`. Ask before updating a library, then check every sketch for visual changes.
6. Put sample images in `assets/source/` and landing page pictures in `assets/previews/`. **Both become public when the app is hosted**, so only add images that can be shared. Keep earlier results in `archive/`. Don't add new artwork downloads to the repo.

## JavaScript

1. Use `const` by default, `let` when a value changes, and never `var`. Don't create globals.
2. Use p5 through the `p` instance, never in global mode.
3. Use two-space indentation, single quotes and semicolons. Use `camelCase` for names and `UPPER_SNAKE_CASE` for fixed constants.
4. Name important numbers and include units where helpful, such as `FRAME_BUDGET_MS`. Artistic formula values can stay inline.
5. Start each module with a short comment saying what it does. Other comments should explain why, not repeat the code.
6. Remove unused code, commented-out code and debug logs.
7. Show text from users, files or the server with `textContent`, never `innerHTML`.
8. Handle errors where the user can be told what happened and what to do. Don't hide unexpected errors.

## Drawing

1. Use only `p.random()` and `p.noise()` for artwork, never `Math.random()` or the time. The same image, settings and seed must give the same finished artwork.
2. Time limits can change how much is drawn per frame, but not the result or the order of random calls. Always make some progress in each step.
3. Every drawing must finish. Limit loops and the number of shapes, and end by returning exactly 1.
4. Read colours from `source.pixels`. Don't call `get()` or `loadPixels()` for each shape.
5. Don't compare every shape with every other shape. Use a grid, and make its cells at least as wide as the longest distance being checked.
6. Keep the pixel density at 1. Use CSS to change how large the canvas looks, not its actual size.
7. Keep the look of existing presets. Add a new preset for a new look, unless the user asks to change an existing one.

## Hosting, privacy and security

1. Everything must work on a static web host, including in a subfolder. Use relative links, never links that start with `/`. Features can't depend on `server.mjs`.
2. People's images and artwork stay in the browser. Never send them to a server, and don't add analytics or load files from other websites without asking.
3. People choose and download files in the interface. Don't add folder paths or settings that only work on one computer.
4. Keep the server read-only, and keep the protections listed in `docs/ARCHITECTURE.md`. Uploading or saving on a server needs the user's approval, sign-in, limits and a security review.
5. Decide what's public only in `scripts/site.mjs`. If you change public files, links, routes or headers, update the tests. If you add a public folder, also add it to `Dockerfile` and `.dockerignore`.
6. Let other devices connect only when someone chooses to. The default host must stay `127.0.0.1`.
7. Release blob URLs when they're no longer needed.
8. Never put passwords, tokens, personal information or personal folder paths in the repo.

## Before finishing

1. Run `npm test`.
2. Check the change in the browser with the `genart-verify` skill.
3. Update the docs and skills if how something works has changed.
4. Report what you checked and what you didn't. Commit, push or publish only when asked.
