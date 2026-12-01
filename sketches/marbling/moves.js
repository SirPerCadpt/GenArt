/**
 * Marbling moves: drops, waves, combs and swirls, with formulas that can be reversed exactly.
 * Drops, waves and combs follow Aubrey Jaffer's marbling formulas:
 * https://people.csail.mit.edu/jaffer/Marbling/
 * Swirls use a simpler turn, because the original spins infinitely fast at its centre.
 */

const COMB_REACH = 0.22; // How far each tooth drags the paint, compared with the tooth spacing.
const SWIRL_TURN = 4; // The turn at the centre of a full-strength swirl, in radians.

/** Plans every move in order. Sizes are percentages of the image's longest side. */
export function planMoves(p, { width, height }, params) {
  const percent = Math.max(width, height) / 100;
  const moves = [];
  const place = () => ({ x: p.random(width), y: p.random(height) });
  const line = (angle) => ({
    alongX: Math.cos(angle), alongY: Math.sin(angle), acrossX: -Math.sin(angle), acrossY: Math.cos(angle),
  });

  for (let i = 0; i < params.drops; i += 1) {
    const radius = params.dropSize * percent * p.random(0.4, 1);
    // Each drop takes its colour from somewhere in the image.
    moves.push({ type: 'drop', ...place(), area: radius * radius, color: place() });
  }
  for (let i = 0; i < 2 && params.waves > 0; i += 1) {
    moves.push({
      type: 'wave',
      ...line((i * p.HALF_PI) + p.random(-0.2, 0.2)),
      size: params.waves * percent,
      frequency: p.TWO_PI / (percent * p.random(25, 45)),
      phase: p.random(p.TWO_PI),
    });
  }
  for (let i = 0; i < params.combs; i += 1) {
    const spacing = params.spacing * percent;
    // Each comb runs across the last one. Every second pair changes direction.
    const angle = (i % 2) * p.HALF_PI + (Math.floor(i / 2) % 2) * p.PI;
    moves.push({
      type: 'comb', ...line(angle), start: p.random(spacing), spacing, size: params.pull * percent,
    });
  }
  for (let i = 0; i < params.swirls; i += 1) {
    moves.push({
      type: 'swirl',
      ...place(),
      radius: percent * p.random(5, 14),
      turn: SWIRL_TURN * p.random(0.5, 1) * (p.random() < 0.5 ? -1 : 1),
    });
  }
  return moves;
}

/**
 * Moves a point back to where its paint was before a move. Amount is how much of the move has
 * happened, from 0 to 1.
 * @returns {boolean} Whether the point is inside a new drop, so it has no earlier position.
 */
export function undoMove(move, amount, point) {
  switch (move.type) {
    case 'drop': {
      const dx = point.x - move.x;
      const dy = point.y - move.y;
      const distance = dx * dx + dy * dy;
      const area = move.area * amount;
      if (distance <= area) return true;
      const scale = Math.sqrt(1 - area / distance);
      point.x = move.x + dx * scale;
      point.y = move.y + dy * scale;
      return false;
    }
    case 'wave': {
      const across = point.x * move.acrossX + point.y * move.acrossY;
      const shift = move.size * amount * Math.sin(across * move.frequency + move.phase);
      point.x -= move.alongX * shift;
      point.y -= move.alongY * shift;
      return false;
    }
    case 'comb': {
      const { spacing } = move;
      const across = point.x * move.acrossX + point.y * move.acrossY - move.start;
      const distance = ((across % spacing) + spacing) % spacing;
      const reach = spacing * COMB_REACH;
      // Only the nearest tooth on each side has a visible effect.
      const shift = move.size * amount
        * (Math.exp(-distance / reach) + Math.exp((distance - spacing) / reach));
      point.x -= move.alongX * shift;
      point.y -= move.alongY * shift;
      return false;
    }
    case 'swirl': {
      const dx = point.x - move.x;
      const dy = point.y - move.y;
      const angle = -move.turn * amount * Math.exp(-Math.sqrt(dx * dx + dy * dy) / move.radius);
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      point.x = move.x + dx * cos - dy * sin;
      point.y = move.y + dx * sin + dy * cos;
      return false;
    }
    default:
      throw new Error(`Unknown marbling move: ${move.type}`);
  }
}
