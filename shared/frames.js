/** Frames: spreads a drawing over several frames, so the page stays responsive. */

// Shares such as 1/6 can add up to slightly less than 1, which would draw too much.
const FULL_FRAME = 1 - 1e-6;

// Counts frames for createPacer(). Only one drawing runs on a page at a time.
let framesRun = 0;

/**
 * Runs a drawing generator until it finishes, draws one frame's share or runs out of time.
 * Each yield is the share of a frame that was just drawn, or 0 for work that draws nothing.
 * The time limit changes how much is drawn per frame, never the finished artwork.
 * @returns {boolean} Whether the generator has finished.
 */
export function runFrame(generator, budgetMs) {
  framesRun += 1;
  const deadline = performance.now() + budgetMs;
  let frame = 0;
  do {
    const { value, done } = generator.next();
    if (done) return true;
    frame += value;
  } while (frame < FULL_FRAME && performance.now() < deadline);
  return false;
}

/**
 * Spreads a number of steps evenly over a number of frames. After each step, use
 * `yield* pace(stepsDone)`. It waits for frames that are due, so it can run several steps in
 * one frame, or wait between steps. Frames that slow work already used count too.
 */
export function createPacer(steps, frames) {
  const start = framesRun;
  return function* pace(done) {
    const due = Math.floor((done / steps) * frames);
    yield 0;
    while (framesRun - start < due) yield 1;
  };
}
