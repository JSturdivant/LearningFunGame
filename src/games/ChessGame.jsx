import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { Chess } from 'chess.js';
import { findHint, pickComputerMove } from '../utils/chessBrain';
import { pick } from '../utils/random';
import Header from '../components/Header';
import EndScreen from '../components/EndScreen';
import ChessPiece from '../components/ChessPiece';
import PuzzleCelebration, { PUZZLE_SHOWS } from '../components/PuzzleCelebration';

const PLAYER = 'w';
const FILES = 'abcdefgh';
const THINK_MS = 1000;
const FINISH_MS = 2500;
// Time to think before the light bulb offers any help.
const HINT_WAIT_MS = 2500;

// The "Help Me" choice is remembered on this device. Storage can be blocked
// (e.g. private browsing), and then help just starts switched on.
const HELP_KEY = 'chess-help';
function loadHelp() {
  try {
    return localStorage.getItem(HELP_KEY) !== 'off';
  } catch {
    return true;
  }
}
function saveHelp(on) {
  try {
    localStorage.setItem(HELP_KEY, on ? 'on' : 'off');
  } catch {
    // Not remembered, but the switch still works for this match.
  }
}
const WIN_STARS = 3;

const PIECES = {
  p: { name: 'pawn', tip: 'Pawns step forward, but take diagonally!' },
  n: { name: 'knight', tip: 'Knights jump in an L shape!' },
  b: { name: 'bishop', tip: 'Bishops slide corner to corner!' },
  r: { name: 'rook', tip: 'Rooks slide in straight lines!' },
  q: { name: 'queen', tip: 'The queen slides any way she likes!' },
  k: { name: 'king', tip: 'The king takes one little step!' },
};
const PROMOTIONS = ['q', 'r', 'b', 'n'];

const SQUARES = Array.from({ length: 64 }, (_, i) => FILES[i % 8] + (8 - Math.floor(i / 8)));
const colOf = (sq) => FILES.indexOf(sq[0]);
const rowOf = (sq) => 8 - Number(sq[1]);

// Lines from a piece to where it can go: one long line per direction for
// pieces that slide or step, and an L for each knight jump.
function linesFor(moves) {
  const lines = new Map();
  moves.forEach((m) => {
    const [x, y] = [colOf(m.from) + 0.5, rowOf(m.from) + 0.5];
    const [dx, dy] = [colOf(m.to) - colOf(m.from), rowOf(m.to) - rowOf(m.from)];
    if (m.piece === 'n') {
      const corner = Math.abs(dx) > Math.abs(dy) ? `H${x + dx}` : `V${y + dy}`;
      lines.set(m.to, { d: `M${x} ${y}${corner}L${x + dx} ${y + dy}` });
      return;
    }
    const dir = `${Math.sign(dx)},${Math.sign(dy)}`;
    const len = Math.max(Math.abs(dx), Math.abs(dy));
    if (len > (lines.get(dir)?.len ?? 0)) {
      lines.set(dir, { len, d: `M${x} ${y}L${x + dx} ${y + dy}` });
    }
  });
  return [...lines.values()].map((l) => l.d);
}

function hintArrow({ from, to }) {
  const [x1, y1, x2, y2] = [colOf(from), rowOf(from), colOf(to), rowOf(to)].map((n) => n + 0.5);
  const a = Math.atan2(y2 - y1, x2 - x1);
  const wing = (turn) => `${x2 - 0.4 * Math.cos(a + turn)} ${y2 - 0.4 * Math.sin(a + turn)}`;
  return `M${x1} ${y1}L${x2} ${y2}M${wing(0.6)}L${x2} ${y2}L${wing(-0.6)}`;
}

function hintText({ kind, move }) {
  const mine = PIECES[move.piece].name;
  if (kind === 'mate') return `Checkmate! Your ${mine} can win the game!`;
  if (kind === 'capture') return `Your ${mine} can take a ${PIECES[move.captured].name}!`;
  return `Your ${mine} can say “Check!” to the king!`;
}

function tieReason(game) {
  if (game.isStalemate()) return 'Nobody can move, so it’s a tie!';
  if (game.isInsufficientMaterial()) return 'Not enough pieces left to win!';
  if (game.isThreefoldRepetition()) return 'The same moves happened 3 times!';
  return 'Nobody took a piece for a long time!';
}

function TakenRow({ pieces, color }) {
  if (!pieces.length) return null;
  return (
    <div className="chess-taken">
      {pieces.map((type, i) => (
        <span key={i}><ChessPiece type={type} color={color} /></span>
      ))}
    </div>
  );
}

export default function ChessGame({ onHome, onStar, totalStars }) {
  // The chess.js game changes in place; `ply` counts moves so React knows.
  const [game, setGame] = useState(() => new Chess());
  const [ply, setPly] = useState(0);
  const [lastMove, setLastMove] = useState(null);
  const [taken, setTaken] = useState({ w: [], b: [] });
  const [picked, setPicked] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [over, setOver] = useState(null);
  const [promo, setPromo] = useState(null);
  const [asking, setAsking] = useState(null); // null | 'restart' | 'close'
  const [helpOn, setHelpOn] = useState(loadHelp); // guide lines + light bulb
  const [hintOn, setHintOn] = useState(false);
  const [hintReadyPly, setHintReadyPly] = useState(null); // turn the bulb lit up
  const [hintUsedPly, setHintUsedPly] = useState(null); // turn it was last tapped
  const [oops, setOops] = useState(null);
  const [phase, setPhase] = useState('play'); // 'play' | 'won' | 'lost' | 'tie'
  const [show, setShow] = useState(null);
  const [sessionStars, setSessionStars] = useState(0);
  const boardRef = useRef(null);
  const dragRef = useRef(null);

  const { board, turn, inCheck, result, moves, hint } = useMemo(() => {
    const isOver = game.isGameOver();
    const mine = !isOver && game.turn() === PLAYER;
    let outcome = null;
    if (isOver) {
      if (!game.isCheckmate()) outcome = 'tie';
      else outcome = game.turn() === PLAYER ? 'lost' : 'won';
    }
    return {
      board: game.board().flat().filter(Boolean),
      turn: game.turn(),
      inCheck: game.inCheck(),
      result: outcome,
      moves: mine ? game.moves({ verbose: true }) : [],
      hint: mine ? findHint(game) : null,
    };
  }, [game, ply]);

  const myTurn = turn === PLAYER && !result;
  // Using a hint means no hint on the player's next turn (two plies later).
  const hintResting = myTurn && hintUsedPly !== null && ply === hintUsedPly + 2;
  const hintReady = helpOn && !!hint && !hintResting && hintReadyPly === ply;
  const pickedMoves = picked ? moves.filter((m) => m.from === picked) : [];
  const pickedPiece = picked && board.find((p) => p.square === picked);

  const letGo = useCallback(() => {
    dragRef.current = null;
    setDragging(false);
    setOver(null);
  }, []);

  const earn = useCallback((count) => {
    for (let i = 0; i < count; i++) onStar({ treat: false });
    setSessionStars((s) => s + count);
  }, [onStar]);

  const play = useCallback((move, slide) => {
    const done = game.move({ from: move.from, to: move.to, promotion: move.promotion });
    setLastMove({ from: done.from, to: done.to, slide });
    if (done.captured) {
      setTaken((t) => ({ ...t, [done.color]: [...t[done.color], done.captured] }));
    }
    if (done.color === PLAYER) {
      earn((done.captured ? 1 : 0) + (game.isCheckmate() ? WIN_STARS : 0));
    }
    letGo();
    setPicked(null);
    setPromo(null);
    setHintOn(false);
    setOops(null);
    setPly((p) => p + 1);
  }, [game, earn, letGo]);

  // The computer takes its turn after a short "think".
  useEffect(() => {
    if (result || turn === PLAYER) return undefined;
    const t = setTimeout(() => play(pickComputerMove(game), true), THINK_MS);
    return () => clearTimeout(t);
  }, [game, ply, turn, result, play]);

  useEffect(() => {
    if (!helpOn || !hint || hintResting) return undefined;
    const t = setTimeout(() => setHintReadyPly(ply), HINT_WAIT_MS);
    return () => clearTimeout(t);
  }, [helpOn, hint, hintResting, ply]);

  // Leave the final position up for a moment before the big finish.
  useEffect(() => {
    if (!result) return undefined;
    const t = setTimeout(() => {
      setShow(pick(Object.keys(PUZZLE_SHOWS)));
      setPhase(result);
    }, FINISH_MS);
    return () => clearTimeout(t);
  }, [result]);

  const tryMove = (from, to, slide) => {
    const options = moves.filter((m) => m.from === from && m.to === to);
    if (!options.length) {
      setPicked(null);
      setOops(inCheck
        ? 'Your king is in danger! Save the king first.'
        : `Oops, that piece can’t go there. ${helpOn ? 'Follow the lines!' : 'Try another square!'}`);
      return;
    }
    if (options[0].promotion) {
      setPicked(null);
      setPromo({ from, to });
      return;
    }
    play(options[0], slide);
  };

  const squareAt = (ev) => {
    const box = boardRef.current.getBoundingClientRect();
    const col = Math.floor(((ev.clientX - box.left) / box.width) * 8);
    const row = Math.floor(((ev.clientY - box.top) / box.height) * 8);
    return SQUARES[row * 8 + col] && col >= 0 && col < 8 ? SQUARES[row * 8 + col] : null;
  };

  // Moving the piece through CSS variables keeps dragging smooth, since React
  // only has to redraw when the finger reaches a new square.
  const followPointer = (ev, from) => {
    const el = boardRef.current;
    const box = el.getBoundingClientRect();
    const size = box.width / 8;
    el.style.setProperty('--drag-x', `${ev.clientX - box.left - (colOf(from) + 0.5) * size}px`);
    el.style.setProperty('--drag-y', `${ev.clientY - box.top - (rowOf(from) + 0.5) * size}px`);
  };

  const handleDown = (ev) => {
    if (!myTurn || promo || asking || dragRef.current || ev.button !== 0) return;
    const sq = squareAt(ev);
    const piece = board.find((p) => p.square === sq);
    if (piece?.color === PLAYER) {
      boardRef.current.setPointerCapture(ev.pointerId);
      followPointer(ev, sq);
      dragRef.current = { id: ev.pointerId, from: sq, again: picked === sq };
      setPicked(sq);
      setDragging(true);
      setOver(sq);
      setOops(null);
    } else if (picked && sq) {
      tryMove(picked, sq, true);
    }
  };

  const handleMove = (ev) => {
    const drag = dragRef.current;
    if (drag?.id !== ev.pointerId) return;
    followPointer(ev, drag.from);
    setOver(squareAt(ev));
  };

  const handleUp = (ev) => {
    const drag = dragRef.current;
    if (drag?.id !== ev.pointerId) return;
    const sq = squareAt(ev);
    letGo();
    if (sq === drag.from) {
      // A tap keeps the piece picked so the next tap can choose where it goes.
      if (drag.again) setPicked(null);
    } else if (sq) {
      tryMove(drag.from, sq, false);
    } else {
      setPicked(null);
    }
  };

  const handleCancel = (ev) => {
    if (dragRef.current?.id !== ev.pointerId) return;
    letGo();
    setPicked(null);
  };

  const showHint = () => {
    setPicked(null);
    setOops(null);
    setHintOn(true);
    setHintUsedPly(ply);
  };

  const toggleHelp = () => {
    setHelpOn(!helpOn);
    saveHelp(!helpOn);
    setHintOn(false);
  };

  const playAgain = () => {
    setGame(new Chess());
    setPly(0);
    setLastMove(null);
    setTaken({ w: [], b: [] });
    setPicked(null);
    setPromo(null);
    setAsking(null);
    setHintOn(false);
    setHintReadyPly(null);
    setHintUsedPly(null);
    setOops(null);
    setSessionStars(0);
    setPhase('play');
  };

  // Double-check before throwing away a match that's under way.
  const leaveMatch = (how) => {
    if (ply > 0 && !result) {
      setPicked(null);
      setAsking(how);
    } else if (how === 'restart') playAgain();
    else onHome();
  };

  if (phase === 'lost' || phase === 'tie') {
    return (
      <EndScreen
        stars={sessionStars}
        onPlayAgain={playAgain}
        onHome={onHome}
        emoji={phase === 'tie' ? '🤝' : '😺'}
        title={phase === 'tie' ? 'It’s a Tie!' : 'Good Try!'}
        subtitle={phase === 'tie' ? tieReason(game) : 'Kitty won this time. Let’s play again!'}
      />
    );
  }

  let message;
  if (result === 'won') message = ['🎉', 'CHECKMATE! You trapped the king!'];
  else if (result === 'lost') message = ['😺', 'Checkmate! Your king is trapped.'];
  else if (result === 'tie') message = ['🤝', tieReason(game)];
  else if (!myTurn) message = ['💭', inCheck ? 'Check! Kitty has to save the king…' : 'Kitty is thinking…'];
  else if (promo) message = ['👑', 'Pick a new piece for your pawn!'];
  else if (oops) message = ['🙈', oops];
  else if (pickedPiece && !pickedMoves.length) {
    message = ['🔒', inCheck
      ? 'Your king is in danger! Save the king first.'
      : `This ${PIECES[pickedPiece.type].name} can’t move right now. Try another!`];
  } else if (pickedPiece) message = ['✨', PIECES[pickedPiece.type].tip];
  else if (hintOn && hint) message = ['💡', hintText(hint)];
  else if (inCheck) message = ['🚨', 'Check! Keep your king safe!'];
  else if (helpOn && hintResting) message = ['😴', 'The light bulb is resting. You can do it!'];
  else if (hintReady) message = ['👀', 'I see a good move! Tap 💡 to peek.'];
  else message = ['👸', 'Your turn! Drag a piece to move it.'];

  const hintMove = hintOn && !picked ? hint?.move : null;
  const guideMoves = helpOn ? pickedMoves : [];
  const canDrop = over && guideMoves.some((m) => m.to === over);
  const targets = [...new Map(guideMoves.map((m) => [m.to, m])).values()];
  const checkedKing = inCheck && board.find((p) => p.type === 'k' && p.color === turn).square;

  const squareClass = (sq, i) => {
    const classes = ['chess-square'];
    if ((i + Math.floor(i / 8)) % 2) classes.push('dark');
    if (dragging && canDrop && sq === over) classes.push('over');
    // Without help, mark the square under the finger whether it's allowed or not.
    else if (dragging && !helpOn && sq === over) classes.push('picked');
    else if (sq === picked) classes.push('picked');
    else if (hintMove && (sq === hintMove.from || sq === hintMove.to)) classes.push('hint');
    else if (sq === checkedKing) classes.push('check');
    else if (sq === lastMove?.from || sq === lastMove?.to) classes.push('last');
    return classes.join(' ');
  };

  return (
    <div>
      {phase === 'won' && (
        <PuzzleCelebration
          kind={show}
          stars={sessionStars}
          onNext={playAgain}
          onHome={onHome}
          banner="👑 CHECKMATE! 👑"
          subtitle="You trapped the king and won the game! 🎉"
          nextLabel="✨ Play Again! ✨"
        />
      )}

      <div className="game-container chess-container">
        <Header
          stars={totalStars}
          progressText={myTurn ? 'Your turn' : 'Kitty’s turn'}
          title="👑 Chess"
          onHome={() => leaveMatch('close')}
        />

        <div className={`chess-message ${inCheck && myTurn ? 'alert' : ''}`} aria-live="polite">
          <span className="chess-message-emoji">{message[0]}</span>
          <span>{message[1]}</span>
        </div>

        <div className="chess-player">
          <span className={`chess-avatar ${turn !== PLAYER ? 'active' : ''}`}>😺</span>
          <TakenRow pieces={taken.b} color="w" />
          <div className="chess-tools">
            <button className="chess-tool" onClick={() => leaveMatch('restart')} aria-label="Restart match">
              🔄
            </button>
            <button className="chess-tool" onClick={() => leaveMatch('close')} aria-label="Close match">
              ✖️
            </button>
          </div>
        </div>

        <div className="chess-frame">
          <div
            ref={boardRef}
            className={`chess-board ${myTurn ? 'can-move' : ''} ${dragging ? 'dragging' : ''}`}
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={handleCancel}
          >
            <div className="chess-squares">
              {SQUARES.map((sq, i) => <div key={sq} className={squareClass(sq, i)} />)}
            </div>

            <svg className="chess-lines" viewBox="0 0 8 8" aria-hidden="true">
              {linesFor(guideMoves).map((d) => <path key={d} d={d} />)}
              {targets.map((m) => (
                <circle
                  key={m.to}
                  className={m.captured ? 'take' : ''}
                  cx={colOf(m.to) + 0.5}
                  cy={rowOf(m.to) + 0.5}
                  r={m.captured ? 0.44 : 0.17}
                />
              ))}
              {hintMove && <path className="hint-arrow" d={hintArrow(hintMove)} />}
            </svg>

            {board.map((p) => {
              const slid = lastMove?.slide && lastMove.to === p.square;
              const lifted = dragging && picked === p.square;
              return (
                <div
                  key={p.square + p.color + p.type}
                  className={`chess-piece ${slid ? 'slide' : ''} ${lifted ? 'lifted' : ''}`}
                  data-square={p.square}
                  data-piece={p.color + p.type}
                  style={{
                    left: `${colOf(p.square) * 12.5}%`,
                    top: `${rowOf(p.square) * 12.5}%`,
                    ...(slid && {
                      '--from-x': `${(colOf(lastMove.from) - colOf(p.square)) * 100}%`,
                      '--from-y': `${(rowOf(lastMove.from) - rowOf(p.square)) * 100}%`,
                    }),
                  }}
                >
                  <ChessPiece type={p.type} color={p.color} />
                </div>
              );
            })}

            {promo && (
              <div className="chess-promo">
                Your pawn made it! 🎉<br />What should it become?
                <div className="chess-promo-row">
                  {PROMOTIONS.map((type) => (
                    <button
                      key={type}
                      onClick={() => play({ ...promo, promotion: type }, false)}
                      aria-label={PIECES[type].name}
                    >
                      <ChessPiece type={type} color={PLAYER} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {asking && !result && (
              <div className="chess-promo" role="dialog" aria-label="End this match?">
                {asking === 'restart' ? 'Start a new match?' : 'Stop playing this match?'}
                <div className="chess-promo-row">
                  <button className="chess-answer" onClick={() => setAsking(null)}>
                    ▶️ Keep playing
                  </button>
                  <button
                    className="chess-answer end"
                    onClick={asking === 'restart' ? playAgain : onHome}
                  >
                    {asking === 'restart' ? '🔄 Restart' : '✖️ Close'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="chess-player">
          <span className={`chess-avatar ${myTurn ? 'active' : ''}`}>👸</span>
          <TakenRow pieces={taken.w} color="b" />
          <div className="chess-tools">
            {helpOn && (
              <button className="chess-hint" onClick={showHint} disabled={!hintReady || !!promo || !!asking} aria-label="Hint">
                💡
              </button>
            )}
            <button className="chess-help" role="switch" aria-checked={helpOn} onClick={toggleHelp}>
              Help Me
              <span className="chess-switch" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
