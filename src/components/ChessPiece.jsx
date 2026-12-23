// Hand-drawn chess pieces on a 45×45 grid. (Emoji chess symbols look different
// on every device, and iOS turns the pawn into a tiny icon.)
const BASE = <path d="M10 39.5h25v-3c0-2-2-3.5-4-3.5H14c-2 0-4 1.5-4 3.5z" />;

const SHAPES = {
  p: (
    <>
      <path d="M17 33c0-5 2.5-8 3-12h5c.5 4 3 7 3 12z" />
      <path d="M16.5 21.5h12c0-2-1.5-3-3-3h-6c-1.5 0-3 1-3 3z" />
      <circle cx="22.5" cy="13" r="5.8" />
      {BASE}
    </>
  ),
  r: (
    <>
      <path d="M15 33l1.5-15h12L30 33z" />
      <path d="M12 7h5v3.5h3V7h5v3.5h3V7h5v8c0 1.7-1.3 3-3 3H15c-1.7 0-3-1.3-3-3z" />
      {BASE}
    </>
  ),
  n: (
    <>
      <path d="M14 33c0-6 7-9 7-14-3 1-5 4-8.5 4.5-2 .3-3.5-1.5-3-3.5 1-4 5-7 7-11l.5-4 4 3c8 0 12.5 6 12.5 14 0 5-1 8-1 11z" />
      <path d="M20 8l-6.5-6.5 10 5z" />
      <circle className="chess-ink" cx="19" cy="13" r="1.3" />
      <path className="chess-line" d="M27 11c3 3 4 7 3.5 12" />
      {BASE}
    </>
  ),
  b: (
    <>
      <path d="M16 33c0-3 2-5 2.5-8h8c.5 3 2.5 5 2.5 8z" />
      <path d="M22.5 7c5 4 8 8 8 12.5 0 3.5-3 6-8 6s-8-2.5-8-6C14.5 15 17.5 11 22.5 7z" />
      <circle cx="22.5" cy="5.5" r="2.3" />
      <path className="chess-line" d="M22.5 13.5v8M18.5 17.5h8" />
      {BASE}
    </>
  ),
  q: (
    <>
      <path d="M13 33L8 13l7.5 8 2-12 5 11 5-11 2 12 7.5-8-5 20z" />
      <circle cx="8" cy="12" r="2.2" />
      <circle cx="17.5" cy="8" r="2.2" />
      <circle cx="27.5" cy="8" r="2.2" />
      <circle cx="37" cy="12" r="2.2" />
      <path className="chess-line" d="M13.5 29h18" />
      {BASE}
    </>
  ),
  k: (
    <>
      <path d="M20.7 13V9.5H17.5V6h3.2V2.8h3.6V6h3.2v3.5h-3.2V13z" />
      <path d="M14 33c-1-4-5-7-5-12 0-5 4-8 8-8 2.5 0 4.5 1 5.5 3 1-2 3-3 5.5-3 4 0 8 3 8 8 0 5-4 8-5 12z" />
      <path className="chess-line" d="M22.5 16v13M14 29h17" />
      {BASE}
    </>
  ),
};

export default function ChessPiece({ type, color }) {
  return (
    <svg className={`chess-svg chess-svg-${color}`} viewBox="0 0 45 45" aria-hidden="true">
      {SHAPES[type]}
    </svg>
  );
}
