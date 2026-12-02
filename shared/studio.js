/**
 * Shared studio: image loading, controls, playback and export for every sketch.
 * Sketches only describe their settings and how to draw. See docs/ARCHITECTURE.md.
 */
import { DEFAULT_SAMPLE, listSamples, loadPixels, makeFileName } from './files.js';
import { startCanvasRecording } from './recorder.js';

const FPS = 30;
const VIDEO_HOLD_MS = 1000;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const UPLOAD_PREFIX = 'upload:';
const MAX_SEED = 999_999_999;

const TEMPLATE = `
  <a class="skip-link" href="#stage">Skip to artwork</a>
  <header class="topbar">
    <a class="brand" href="../../">GenArt</a>
    <span class="topbar-title" data-el="title"></span>
  </header>
  <main class="studio">
    <section class="stage" id="stage" aria-label="Artwork" tabindex="-1">
      <div class="canvas-host" data-el="host"></div>
      <div class="transport">
        <button type="button" class="button" data-el="play">Pause</button>
        <button type="button" class="button" data-el="restart">Restart</button>
        <progress data-el="progress" max="1" value="0" aria-label="Drawing progress"></progress>
        <span class="percent" data-el="percent">0%</span>
      </div>
      <p class="status" data-el="status" role="status"></p>
    </section>
    <aside class="panel" aria-label="Settings">
      <h1 data-el="heading"></h1>
      <p class="muted" data-el="summary"></p>
      <fieldset data-el="settings">
        <legend class="visually-hidden">Artwork settings</legend>
        <section class="group">
          <h2>Image</h2>
          <label class="field dropzone" data-el="dropzone">
            <strong>Add your images</strong>
            <span>Choose or drop JPG, PNG or WebP files, up to 50 MB each.</span>
            <input type="file" data-el="file" accept="${UPLOAD_TYPES.join(',')}" multiple>
            <small class="muted">They stay on your device, and are cleared when you leave or reload this page.</small>
          </label>
          <p class="error" data-el="uploadNote" role="status"></p>
          <label class="field">Current image
            <select data-el="source">
              <optgroup label="Your images" data-el="uploads" hidden></optgroup>
              <optgroup label="Samples" data-el="samples"></optgroup>
            </select>
          </label>
          <label class="field">Longest side
            <select data-el="size">
              <option value="1080">Up to 1080 px</option>
              <option value="1600">Up to 1600 px</option>
              <option value="2400" selected>Up to 2400 px</option>
              <option value="4096">Up to 4096 px</option>
            </select>
          </label>
        </section>
        <section class="group">
          <h2>Style</h2>
          <label class="field">Preset<select data-el="preset"></select></label>
          <div data-el="controls"></div>
        </section>
        <section class="group">
          <h2>Variation</h2>
          <div class="field">
            <label for="seed">Seed</label>
            <div class="row">
              <input id="seed" type="number" min="0" max="${MAX_SEED}" step="1" data-el="seed">
              <button type="button" class="button" data-el="shuffle">Shuffle</button>
            </div>
            <small class="muted">The same image, settings and seed recreate the same finished artwork.</small>
          </div>
        </section>
      </fieldset>
      <section class="group">
        <h2>Download</h2>
        <label class="field">Image format
          <select data-el="format">
            <option value="image/png">PNG (best quality)</option>
            <option value="image/jpeg">JPG (smaller file)</option>
          </select>
        </label>
        <div class="row">
          <button type="button" class="button primary" data-el="save">Download image</button>
          <button type="button" class="button" data-el="record">Record video</button>
        </div>
        <small class="muted">Recording restarts the artwork. Keep this tab visible. The video downloads when it's done.</small>
        <a class="button again" data-el="again" hidden>Download again</a>
      </section>
      <p class="muted shortcuts"><kbd>Space</kbd> play/pause · <kbd>R</kbd> restart · <kbd>N</kbd> new seed · <kbd>S</kbd> download image</p>
    </aside>
  </main>`;

function randomSeed() {
  return Math.floor(Math.random() * (MAX_SEED + 1));
}

function makeOption(value, label) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = label;
  return option;
}

/**
 * Builds one labelled input for each control.
 * Returns functions that read and set all the values.
 */
function buildControls(container, controls, onChange) {
  const inputs = new Map();

  for (const control of controls) {
    const label = document.createElement('label');
    label.className = 'field';
    const heading = document.createElement('span');
    heading.className = 'field-heading';
    heading.append(control.label);

    const input = document.createElement(control.type === 'select' ? 'select' : 'input');
    const output = document.createElement('output');
    if (control.type === 'select') {
      input.append(...control.options.map(({ value, label: text }) => makeOption(value, text)));
    } else {
      input.type = control.type;
    }
    if (control.type === 'range') {
      Object.assign(input, { min: control.min, max: control.max, step: control.step });
      heading.append(output);
    }

    const set = (value) => {
      input.value = value;
      output.textContent = input.value;
    };
    set(control.value);
    input.addEventListener('input', () => {
      output.textContent = input.value;
      onChange();
    });

    label.append(heading, input);
    if (control.hint) {
      const hint = document.createElement('small');
      hint.className = 'muted';
      hint.textContent = control.hint;
      label.append(hint);
    }
    container.append(label);
    inputs.set(control.key, {
      set,
      get: () => (control.type === 'range' ? Number(input.value) : input.value),
    });
  }

  return {
    values: () => Object.fromEntries([...inputs].map(([key, input]) => [key, input.get()])),
    apply: (values) => Object.entries(values).forEach(([key, value]) => inputs.get(key).set(value)),
  };
}

/**
 * Starts a sketch page.
 *
 * @param {object} sketch
 * @param {string} sketch.id Lowercase ID used in file names, such as "pollock".
 * @param {string} sketch.title
 * @param {string} sketch.summary
 * @param {object[]} sketch.controls Settings: {key, label, type, value, ...}.
 * @param {Record<string, object>} sketch.presets Setting values by preset name.
 * @param {(context: {p: object, source: object, params: object}) => {step: () => number}}
 *   sketch.createRenderer step() draws one frame and returns progress from 0 to 1.
 */
export async function createStudio(sketch) {
  document.title = `${sketch.title} · GenArt`;
  document.body.innerHTML = TEMPLATE;
  const el = Object.fromEntries(
    [...document.querySelectorAll('[data-el]')].map((node) => [node.dataset.el, node]),
  );
  el.title.textContent = sketch.title;
  el.heading.textContent = sketch.title;
  el.summary.textContent = sketch.summary;
  el.seed.value = randomSeed();

  const state = {
    source: null,
    renderer: null,
    progress: 0,
    playing: false,
    loading: true,
    saving: false,
    recording: null,
    loadId: 0,
    uploads: new Map(), // Added images, by menu value.
    uploadCount: 0,
    webmOnly: false, // Set after an MP4 recording fails, for the rest of this visit.
    downloadUrl: '',
    sourceValue: '',
  };
  let restartTimer;

  const controls = buildControls(el.controls, sketch.controls, () => {
    el.preset.value = '';
    scheduleRestart();
  });
  el.preset.append(makeOption('', 'Custom'));
  el.preset.append(...Object.keys(sketch.presets).map((name) => makeOption(name, name)));
  [el.preset.value] = Object.keys(sketch.presets);
  controls.apply(sketch.presets[el.preset.value]);

  // p5 only provides drawing tools. The studio's own clock controls each frame.
  const p = await new Promise((resolve) => {
    new window.p5((instance) => {
      instance.setup = () => {
        instance.pixelDensity(1); // One canvas pixel per image pixel on every screen.
        instance.createCanvas(16, 16);
        instance.noLoop();
        resolve(instance);
      };
      instance.draw = () => {
        if (state.renderer && state.playing) state.progress = state.renderer.step();
      };
    }, el.host);
  });
  const { canvas } = p.drawingContext;
  canvas.setAttribute('role', 'img');

  function setStatus(message, isError = false) {
    el.status.textContent = message;
    el.status.classList.toggle('error', isError);
  }

  function syncUi() {
    const ready = Boolean(state.renderer) && !state.loading;
    const busy = state.saving || Boolean(state.recording);
    const percent = Math.floor(state.progress * 100);
    el.progress.value = state.progress;
    el.percent.textContent = `${percent}%`;
    el.play.textContent = state.playing ? 'Pause' : 'Play';
    el.play.disabled = !ready || busy || state.progress >= 1;
    el.restart.disabled = !ready || busy;
    el.settings.disabled = busy;
    el.save.disabled = !ready || busy;
    el.record.disabled = !ready || state.saving || Boolean(state.recording?.stopping);
    el.record.textContent = state.recording ? 'Cancel recording' : 'Record video';
    el.host.setAttribute('aria-busy', String(state.loading));
  }

  function readSeed() {
    const value = Math.trunc(Number(el.seed.value));
    const seed = Number.isFinite(value) ? Math.min(Math.max(value, 0), MAX_SEED) : 0;
    el.seed.value = seed;
    return seed;
  }

  function restart() {
    clearTimeout(restartTimer);
    if (!state.source) return;
    const seed = readSeed();
    p.resizeCanvas(state.source.width, state.source.height, true);
    p.randomSeed(seed);
    p.noiseSeed(seed);
    state.progress = 0;
    state.renderer = sketch.createRenderer({ p, source: state.source, params: controls.values() });
    state.playing = true;
    setStatus(`Drawing at ${state.source.width} × ${state.source.height} px.`);
    syncUi();
  }

  function scheduleRestart() {
    clearTimeout(restartTimer);
    restartTimer = setTimeout(() => {
      if (!state.saving && !state.recording && !state.loading) restart();
    }, 200);
  }

  async function loadSource() {
    const loadId = ++state.loadId;
    const { value } = el.source;
    const upload = state.uploads.get(value);
    const option = el.source.selectedOptions[0];
    if (!option) {
      state.loading = false;
      setStatus('Add an image to get started.');
      syncUi();
      return;
    }
    const url = upload ? URL.createObjectURL(upload) : value;
    const name = option.textContent;
    state.loading = true;
    state.playing = false;
    setStatus(`Loading ${name}…`);
    syncUi();
    try {
      const source = await loadPixels(url, Number(el.size.value));
      if (loadId !== state.loadId) return; // A newer choice replaced this one.
      state.source = source;
      state.sourceValue = value;
      canvas.setAttribute('aria-label', `${sketch.title} artwork made from ${name}`);
      state.loading = false;
      restart();
    } catch (error) {
      if (loadId !== state.loadId) return;
      state.loading = false;
      if (upload && value !== state.sourceValue) removeUpload(value);
      // Go back to the image still shown, so the menu matches the canvas.
      if (state.source) el.source.value = state.sourceValue;
      setStatus(error.message, true);
      syncUi();
    } finally {
      if (upload) URL.revokeObjectURL(url);
    }
  }

  function removeUpload(value) {
    state.uploads.delete(value);
    [...el.uploads.children].find((option) => option.value === value)?.remove();
    el.uploads.hidden = state.uploads.size === 0;
  }

  /** Adds valid images to the menu and opens the first one. */
  function addUploads(files) {
    if (files.length === 0) return;
    if (state.saving || state.recording) {
      setStatus('Wait for the download or recording to finish before adding images.', true);
      return;
    }

    const accepted = [...files]
      .filter((file) => UPLOAD_TYPES.includes(file.type) && file.size <= MAX_UPLOAD_BYTES);
    const skipped = files.length - accepted.length;
    el.uploadNote.textContent = skipped === 0 ? '' : `${skipped} of ${files.length} ${
      files.length === 1 ? 'file' : 'files'} not added. Use JPG, PNG or WebP images up to 50 MB.`;
    if (accepted.length === 0) return;

    const options = accepted.map((file) => {
      state.uploadCount += 1;
      const value = `${UPLOAD_PREFIX}${state.uploadCount}`;
      state.uploads.set(value, file);
      return makeOption(value, file.name);
    });
    el.uploads.append(...options);
    el.uploads.hidden = false;
    el.source.value = options[0].value;
    loadSource();
  }

  function togglePlay() {
    if (el.play.disabled) return;
    state.playing = !state.playing;
    setStatus(state.playing ? 'Drawing.' : 'Paused.');
    syncUi();
  }

  function shuffle() {
    if (el.settings.disabled) return;
    el.seed.value = randomSeed();
    if (!state.loading) restart();
  }

  /** Downloads a file and keeps it ready for "Download again". */
  function download(blob, seed) {
    URL.revokeObjectURL(state.downloadUrl);
    state.downloadUrl = URL.createObjectURL(blob);
    const name = makeFileName(sketch.id, seed, blob.type);
    el.again.href = state.downloadUrl;
    el.again.download = name;
    el.again.hidden = false;
    el.again.click();
    setStatus(`${name} is ready. If it didn't download, select Download again.`);
  }

  async function saveImage() {
    if (el.save.disabled) return;
    // Lock the seed and settings until the saved file matches them.
    clearTimeout(restartTimer);
    const resume = state.playing;
    state.playing = false;
    state.saving = true;
    const seed = readSeed();
    setStatus('Preparing image…');
    syncUi();
    const blob = await new Promise((resolve) => {
      canvas.toBlob(resolve, el.format.value, 0.95);
    });
    state.saving = false;
    if (blob) {
      download(blob, seed);
    } else {
      setStatus('The browser could not create the image. Try a smaller size.', true);
    }
    state.playing = resume && state.progress < 1;
    syncUi();
  }

  function stopRecording({ cancelled = false, error = '' } = {}) {
    const recording = state.recording;
    if (!recording) return;
    clearTimeout(recording.holdTimer);
    recording.cancelled ||= cancelled;
    recording.error ||= error;
    recording.stopping = true;
    state.playing = false;
    recording.recorder.stop();
    syncUi();
  }

  function startRecording() {
    restart();
    const recording = {
      recorder: null,
      holdTimer: null,
      cancelled: false,
      error: '',
      stopping: false,
      seed: readSeed(),
    };

    function finish(blob) {
      state.recording = null;
      state.playing = false;
      clearTimeout(recording.holdTimer);
      if (recording.retry) {
        startRecording();
        if (state.recording) setStatus('MP4 recording failed, so recording again as WebM. Keep this tab visible.');
        return;
      }
      if (recording.error) setStatus(recording.error, true);
      else if (recording.cancelled) setStatus('Recording cancelled. Nothing was downloaded.');
      else if (!recording.stopping) setStatus('The recording stopped unexpectedly. Try again.', true);
      else if (blob.size === 0) setStatus('The browser did not record any video. Try again.', true);
      else download(blob, recording.seed);
      syncUi();
    }

    try {
      recording.recorder = startCanvasRecording(canvas, FPS, {
        webmOnly: state.webmOnly,
        onStop: finish,
        onError: () => {
          // Some browsers fail to encode some MP4 videos, so try once more with WebM.
          if (recording.recorder.type.startsWith('video/mp4') && !state.webmOnly) {
            state.webmOnly = true;
            recording.retry = true;
            stopRecording({ cancelled: true });
          } else {
            stopRecording({ error: 'Recording failed. Try a smaller image size or another browser.' });
          }
        },
      });
      state.recording = recording;
      setStatus('Recording. Keep this tab visible.');
    } catch (error) {
      setStatus(`Could not start recording: ${error.message}`, true);
    }
    syncUi();
  }

  function tick() {
    if (state.recording?.holdTimer) {
      // Browsers only record canvas changes, so keep sending frames during the final hold.
      state.recording.recorder.capture();
      return;
    }
    if (!state.playing || state.loading) return;
    try {
      p.redraw();
      state.recording?.recorder.capture();
    } catch (error) {
      console.error(error);
      state.playing = false;
      setStatus('The sketch stopped because of an error. Check the browser console.', true);
      stopRecording({ error: 'Recording stopped because the sketch had an error.' });
    }
    if (state.progress >= 1) {
      state.playing = false;
      if (state.recording) {
        // Hold the finished artwork briefly at the end of the video.
        state.recording.holdTimer = setTimeout(() => stopRecording(), VIDEO_HOLD_MS);
      } else {
        setStatus('Finished.');
      }
    }
    syncUi();
  }

  el.source.addEventListener('change', loadSource);
  el.size.addEventListener('change', loadSource);
  el.file.addEventListener('change', () => {
    addUploads(el.file.files);
    el.file.value = ''; // Lets the same files be chosen again.
  });
  el.preset.addEventListener('change', () => {
    if (!el.preset.value) return;
    controls.apply(sketch.presets[el.preset.value]);
    scheduleRestart();
  });
  el.seed.addEventListener('change', scheduleRestart);
  el.shuffle.addEventListener('click', shuffle);
  el.play.addEventListener('click', togglePlay);
  el.restart.addEventListener('click', restart);
  el.save.addEventListener('click', saveImage);
  el.record.addEventListener('click', () => {
    if (state.recording) stopRecording({ cancelled: true });
    else startRecording();
  });

  // Accept images dropped anywhere, so a missed drop doesn't replace the page.
  document.addEventListener('dragover', (event) => {
    event.preventDefault();
    el.dropzone.classList.add('dragging');
  });
  document.addEventListener('dragleave', (event) => {
    if (!event.relatedTarget) el.dropzone.classList.remove('dragging');
  });
  document.addEventListener('drop', (event) => {
    event.preventDefault();
    el.dropzone.classList.remove('dragging');
    addUploads(event.dataTransfer.files);
  });

  document.addEventListener('keydown', (event) => {
    const typing = event.target.closest?.('input, select, textarea, button, a');
    if (typing || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const actions = {
      ' ': togglePlay,
      r: () => el.restart.click(),
      n: shuffle,
      s: saveImage,
    };
    const action = actions[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    action();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.recording) {
      stopRecording({ error: 'Recording stopped because the tab was hidden. Nothing was downloaded.' });
    }
  });

  setInterval(tick, 1000 / FPS);
  syncUi();

  try {
    const samples = await listSamples();
    el.samples.append(...samples.map(({ name, url }) => makeOption(url, name)));
    // Keep an image the user added while the list was loading.
    if (state.uploads.size > 0) return;
    const initial = samples.find(({ name }) => name === DEFAULT_SAMPLE) ?? samples[0];
    if (initial) el.source.value = initial.url;
    await loadSource();
  } catch (error) {
    console.error(error);
    if (state.uploads.size > 0) return;
    state.loading = false;
    setStatus('The samples could not be loaded, but you can still add your own images.', true);
    syncUi();
  }
}
