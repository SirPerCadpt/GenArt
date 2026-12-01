---
name: genart-ui
description: Design, change or review GenArt's interface. Use for the landing page, sketch cards, studio layout, adding and switching images, download buttons, controls, styles, light and dark mode, phone layout, accessibility, keyboard shortcuts, status messages and interface wording.
---

# Change the GenArt interface

Read `docs/UI-UX.md` first. If a request conflicts with it, point that out. If the user still wants the change, update the guide too.

## Where to make changes

| Change | File |
|---|---|
| One sketch's settings, hints or presets | `sketches/<id>/sketch.js` |
| Studio layout, behaviour, messages or shortcuts | `shared/studio.js` |
| Landing page text or cards | `index.html` |
| Image loading, samples or download names | `shared/files.js` |
| Video format or recording | `shared/recorder.js` |
| Colours, spacing or layout | `shared/studio.css` |

Make shared changes in `shared/`, so every sketch gets them. Don't add page layout or styles to a sketch. To support a new type of control, update `buildControls()` in `shared/studio.js` and the control table in `docs/ARCHITECTURE.md`.

## How to make changes

1. Use standard HTML controls before building custom ones.
2. Use the colour variables. Give any new one a light and dark value, and check its contrast.
3. Think through every state: loading, no images, images added, some files not added, drawing, paused, finished, preparing a file, file ready, recording, cancelled, and errors.
4. In the studio, change whether buttons are available only in `syncUi()`. Show messages with `setStatus()`.
5. Show file names and messages with `textContent`.
6. Don't change the canvas's real size to fit the page. That would change the exported artwork.
7. If you change a shortcut, update the studio and `README.md`.
8. Use relative links, and don't add features that need `server.mjs`. The interface must work on a static host, including in a subfolder.

## Check it

Use `genart-verify`, and also check:

- Widths of 1280, 800, 375 and 320 px, with no sideways scrolling
- Light and dark modes
- Using everything with only the keyboard, including a visible focus outline
- Long names for added images and downloads
- No samples, and samples that can't be loaded. People must still be able to add images.
- Adding images with the file button as well as by dropping them
- That shortcuts don't run while a field, button or link is focused

Take screenshots of changes people can see. When you're done, reset the browser size and colour mode.
