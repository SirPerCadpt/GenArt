# UI/UX guide

## Principles

1. **Put the artwork first.** Keep it the largest thing on the page, on a plain background. Use the accent colour only for links, focus, progress, image drops and the main action.
2. **Show something straight away.** If there are samples, each sketch opens with one and starts drawing. If not, it asks for an image.
3. **Do everything in the interface.** People add images, create artwork and download it there. They never need a folder path, a settings file or the project files.
4. **Make it safe to experiment.** Changing a setting restarts the drawing and never changes the original image or downloaded files.
5. **Be clear about privacy.** Say that images stay on the device, and when they're cleared.
6. **Always show what's happening.** Loading, drawing, preparing a file, recording, success and errors all appear in the status line. Files that can't be added are explained below **Add your images**.
7. **Keep sketches consistent.** They all use the same studio. Only their settings differ.

## Pages

**Landing page:** introduction, one card per sketch, how it works, then a privacy note. Each card has a small picture (120 px wide) on the left, with a name, one-sentence description and "Open …" label beside it. Keep cards compact, so the sketches are easy to compare. The whole card is one link.

**Studio:** artwork and playback on the left, settings on the right. At 800 px wide or less, settings move below the artwork. Settings always appear in this order: Image, Style, Variation, Download. **Add your images** comes first. Below it, **Current image** lists added images before samples.

## Adding and downloading

- People can choose or drop several images. Open the first valid one, and say how many files weren't added and which files are allowed.
- If a newly added image can't be loaded, remove it from the list and keep the current one.
- Start downloads straight after the file is ready. Keep **Download again** available, because browsers may block automatic downloads.
- Don't say a file "downloaded" or "saved", because the page can't tell. Say it's ready, and what to do if it didn't download.

## Styles

Use the colour variables at the top of `shared/studio.css`. Don't hard-code colours elsewhere. Every colour needs a light and dark value.

| Variables | Use |
|---|---|
| `--bg`, `--surface`, `--stage` | Page, panels and the area around the artwork |
| `--text`, `--muted` | Main and secondary text |
| `--border`, `--line` | Control borders and dividers |
| `--accent`, `--on-accent` | Accent colour, and text on top of it |
| `--error` | Error messages |

Use the system font. Space things in multiples of 4 px. Use `--radius` for larger rounded corners. Don't load fonts, styles or scripts from other websites.

## Controls

- Give every control a visible label. Include the unit, such as "(px)", if it isn't obvious.
- Use sliders for ranges, menus for fixed choices and colour pickers for colours. Sliders show their current value.
- Put common settings first, and aim for no more than 10 per sketch. Add a hint only when a setting isn't obvious or could be slow.
- Choose limits that keep every combination usable.
- Give each sketch at least one preset, with the best starting point first. Changing a style setting switches the preset to "Custom".
- Use one primary button per page. Disable actions that aren't available, and lock settings while preparing an image or recording.

## Wording

- Use short, plain sentences and sentence case. Start buttons with a verb, such as "Download image".
- Say what went wrong and, if possible, what to do: "Use JPG, PNG or WebP images up to 50 MB."
- Say "add" for opening images, not "upload", because nothing is sent to a server.
- Say if nothing was downloaded when a recording is cancelled or stops.

## Accessibility

- Everything must work with a keyboard and have a visible focus outline. Shortcuts must not run while a field, button or link is focused. Dropping files must never be the only way to add them.
- Text needs a contrast ratio of at least 4.5:1. Control borders and focus outlines need at least 3:1. Check both light and dark modes.
- Buttons, menus and number fields must be at least 44 px tall.
- Don't use colour alone to explain something.
- Announce status changes with `role="status"`, but don't announce every progress update.
- Describe the artwork with a label on its canvas. Use an empty `alt` for decorative images.
- Don't add decorative animation. People must be able to pause a drawing, except while recording, when they can cancel it.
- Pages must not scroll sideways at 320 px wide.
