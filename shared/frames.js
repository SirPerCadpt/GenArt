/** Frames: spreads a drawing over several frames, so the page stays responsive. */

// Shares such as 1/6 can add up to slightly less than 1, which would draw too much.
const FULL_FRAME = 1 - 1e-6;

/**
 * Runs a drawing generator until it finishes, draws one frame's share or runs out of time.
 * Each yield is the share of a frame that was just drawn, or 0 for work that draws nothing.
 * The time limit changes how much is drawn per frame, never the finished artwork.
 * @returns {boolean} Whether the generator has finished.
 */
export function runFrame(generator, budgetMs) {
  const deadline = performance.now() + budgetMs;
  let frame = 0;
  do {
    const { value, done } = generator.next();
    if (done) return true;
    frame += value;
  } while (frame < FULL_FRAME && performance.now() < deadline);
  return false;
}
