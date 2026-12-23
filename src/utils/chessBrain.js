// The thinking behind the chess game: hints for the player and a computer
// opponent that only knows beginner ideas. Neither looks further ahead than
// "what could be captured next?". The rules themselves come from chess.js.

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const other = (color) => (color === 'w' ? 'b' : 'w');
const isMate = (move) => move.san.endsWith('#');
const isCheck = (move) => move.san.endsWith('+');
// Promoting swaps a pawn for something better, so it counts as winning points.
const gainOf = (move) =>
  (move.captured ? VALUE[move.captured] : 0) +
  (move.promotion ? VALUE[move.promotion] - VALUE.p : 0);

// Positions already seen this game, so neither side gets led in circles (the
// same position three times is a tie). The move counters in the FEN don't matter.
const positionOf = (fen) => fen.split(' ').slice(0, 4).join(' ');
const seenPositions = (game) =>
  new Set(game.history({ verbose: true }).map((m) => positionOf(m.after)));

// Runs fn with the move played, then puts the board back.
function withMove(game, move, fn) {
  game.move({ from: move.from, to: move.to, promotion: move.promotion });
  try {
    return fn();
  } finally {
    game.undo();
  }
}

// Points won by a capture once all the taking-back on that square is done.
function captureGain(game, move) {
  return withMove(game, move, () => {
    const me = other(game.turn());
    let reply = 0;
    if (game.isAttacked(move.to, other(me))) {
      const takers = game.moves({ verbose: true })
        .filter((m) => m.to === move.to && m.captured)
        .sort((a, b) => VALUE[a.piece] - VALUE[b.piece]);
      if (takers.length) reply = Math.max(0, captureGain(game, takers[0]));
    }
    return gainOf(move) - reply;
  });
}

// The most points the side to move could win right now (Infinity = checkmate).
function biggestThreat(game) {
  const moves = game.moves({ verbose: true });
  if (moves.some(isMate)) return Infinity;
  return moves
    .filter((m) => m.captured || m.promotion)
    .sort((a, b) => gainOf(b) - gainOf(a))
    .reduce((best, m) => (gainOf(m) > best ? Math.max(best, captureGain(game, m)) : best), 0);
}

/**
 * Finds a good checkmate, capture, or check for the side to move.
 * Returns { kind: 'mate' | 'capture' | 'check', move }, or null when there is
 * nothing worth pointing out (e.g. every capture would lose a better piece).
 */
export function findHint(game) {
  const moves = game.moves({ verbose: true });
  const mate = moves.find(isMate);
  if (mate) return { kind: 'mate', move: mate };

  const seen = seenPositions(game);
  let best = null;
  for (const move of moves) {
    if (!move.captured && !isCheck(move)) continue;
    if (seen.has(positionOf(move.after))) continue;
    const net = withMove(game, move, () =>
      (game.isDraw() ? -Infinity : gainOf(move) - biggestThreat(game)));
    const good = move.captured ? net > 0 : net >= 0;
    if (!good) continue;
    const score = net + (move.captured ? 0.5 : 0) + (isCheck(move) ? 0.25 : 0);
    if (!best || score > best.score) {
      best = { kind: move.captured ? 'capture' : 'check', move, score };
    }
  }
  return best && { kind: best.kind, move: best.move };
}

// How often the computer forgets to check whether a move is safe, and how
// often it notices that it could win on the spot — just like a new player.
const CARELESS = 0.4;
const SPOTS_MATE = 0.25;
// When it's winning by this many points it relaxes and gets sloppier still, so
// the player always has a chance to come back.
const FAR_AHEAD = 3;
const CARELESS_WHEN_AHEAD = 0.75;

// The side to move's points minus the other side's.
function lead(game) {
  const me = game.turn();
  return game.board().flat().reduce((sum, p) =>
    (p ? sum + (p.color === me ? VALUE[p.type] : -VALUE[p.type]) : sum), 0);
}

const HOME_RANK = { w: '1', b: '8' };
const CENTER = { c: 1, d: 2, e: 2, f: 1 };

// Opening tips every beginner learns: use the middle, bring out knights and
// bishops, castle, and don't rush the queen or king out.
function tipScore(move, moveNumber) {
  let s = (CENTER[move.to[0]] ?? 0) * ('45'.includes(move.to[1]) ? 0.5 : 0.2);
  const fromHome = move.from[1] === HOME_RANK[move.color];
  if ('nb'.includes(move.piece) && fromHome) s += 1.2;
  if (move.isKingsideCastle() || move.isQueensideCastle()) s += 2;
  else if (move.piece === 'k' && moveNumber < 20) s -= 1.5;
  if (move.piece === 'q' && moveNumber < 8) s -= 1;
  if (isCheck(move)) s += 0.5;
  return s;
}

/** Picks a beginner-level move for the side to move. */
export function pickComputerMove(game) {
  const moves = game.moves({ verbose: true });
  const mate = moves.find(isMate);
  if (mate && Math.random() < SPOTS_MATE) return mate;

  const careless = Math.random() < (lead(game) >= FAR_AHEAD ? CARELESS_WHEN_AHEAD : CARELESS);
  const moveNumber = game.moveNumber();
  const seen = seenPositions(game);
  // Not noticing the checkmate means not playing it by accident either.
  const ideas = moves
    .filter((move) => !isMate(move))
    .map((move) => ({
      move,
      score: gainOf(move) + tipScore(move, moveNumber) + Math.random() * 1.5
        - (seen.has(positionOf(move.after)) ? 3 : 0),
    }))
    .sort((a, b) => b.score - a.score);
  if (!ideas.length) return mate;
  if (careless) return ideas[0].move;

  // Danger only ever lowers a score, so stop once no later idea can win.
  let best = null;
  for (const { move, score } of ideas) {
    if (best && score <= best.score) break;
    const danger = withMove(game, move, () =>
      (game.isDraw() ? 5 : Math.min(biggestThreat(game), 50)));
    if (!best || score - danger > best.score) best = { move, score: score - danger };
  }
  return best.move;
}
