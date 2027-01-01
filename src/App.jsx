import { useEffect, useState } from 'react';
import { Chess } from 'chess.js';

const FILES = 'abcdefgh';
const PIECES = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};
const PROMOTIONS = ['q', 'r', 'b', 'n'];

let chessAudioContext;

function playMoveSound(kind = 'move') {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  try {
    if (!chessAudioContext) chessAudioContext = new AudioContextClass();
    const context = chessAudioContext;
    if (context.state === 'suspended') context.resume().catch(() => {});

    const isCapture = kind === 'capture';
    const output = context.createGain();
    const now = context.currentTime + 0.002;
    output.gain.setValueAtTime(0.46, now);
    output.connect(context.destination);

    function playWoodTap(at, strength = 1, pitch = 1) {
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isCapture ? 1050 : 1320, at);
      filter.Q.setValueAtTime(0.65, at);
      filter.connect(output);

      const sampleLength = Math.floor(context.sampleRate * 0.055);
      const buffer = context.createBuffer(1, sampleLength, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < sampleLength; i += 1) {
        const decay = Math.exp(-i / (context.sampleRate * 0.012));
        samples[i] = (Math.random() * 2 - 1) * decay;
      }

      const contact = context.createBufferSource();
      const contactGain = context.createGain();
      contact.buffer = buffer;
      contactGain.gain.setValueAtTime(0.075 * strength, at);
      contact.connect(contactGain);
      contactGain.connect(filter);
      contact.start(at);

      const resonances = [
        [172, 0.052, 0.075],
        [263, 0.031, 0.085],
        [397, 0.018, 0.068],
        [586, 0.009, 0.052],
        [748, 0.004, 0.04]
      ];

      resonances.forEach(([frequency, volume, decay]) => {
        const oscillator = context.createOscillator();
        const resonanceGain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency * pitch, at);
        oscillator.frequency.exponentialRampToValueAtTime(frequency * pitch * 0.985, at + decay);
        resonanceGain.gain.setValueAtTime(volume * strength, at);
        resonanceGain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
        oscillator.connect(resonanceGain);
        resonanceGain.connect(filter);
        oscillator.start(at);
        oscillator.stop(at + decay + 0.005);
      });
    }

    playWoodTap(now, isCapture ? 1.05 : 0.82, isCapture ? 0.9 : 1);

    if (isCapture) {
      playWoodTap(now + 0.028, 0.48, 0.78);
    }
  } catch {
    // Audio is optional; gameplay continues if the browser blocks it.
  }
}

function findKing(game) {
  const board = game.board();
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const piece = board[row][col];
      if (piece?.type === 'k' && piece.color === game.turn()) {
        return FILES[col] + (8 - row);
      }
    }
  }
  return null;
}

export default function App() {
  const [game, setGame] = useState(() => new Chess());
  const [selected, setSelected] = useState(null);
  const [legalMoves, setLegalMoves] = useState([]);
  const [promotion, setPromotion] = useState(null);
  const [movingPieces, setMovingPieces] = useState([]);

  useEffect(() => {
    if (!movingPieces.length) return undefined;
    const duration = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 270;
    const timeout = window.setTimeout(() => setMovingPieces([]), duration);
    return () => window.clearTimeout(timeout);
  }, [movingPieces]);

  const history = game.history({ verbose: true });
  const lastMove = history.at(-1);
  const checkedKing = game.isCheck() ? findKing(game) : null;
  const gameOver = game.isGameOver();

  function clearSelection() {
    setSelected(null);
    setLegalMoves([]);
  }

  function makeMove(from, to, promotionPiece) {
    const next = new Chess(game.fen());
    try {
      const move = next.move({ from, to, ...(promotionPiece ? { promotion: promotionPiece } : {}) });
      playMoveSound(move.captured || move.flags.includes('e') ? 'capture' : 'move');
      setGame(next);

      const animated = [{
        from,
        to,
        color: move.color,
        type: promotionPiece || move.promotion || move.piece
      }];

      if (move.flags.includes('k') || move.flags.includes('q')) {
        const rank = move.color === 'w' ? '1' : '8';
        const kingSide = move.flags.includes('k');
        animated.push({
          from: (kingSide ? 'h' : 'a') + rank,
          to: (kingSide ? 'f' : 'd') + rank,
          color: move.color,
          type: 'r'
        });
      }

      setMovingPieces(animated);
    } catch {
      // Ignore invalid moves.
    }
    setPromotion(null);
    clearSelection();
  }

  function onSquareClick(square) {
    if (gameOver || promotion) return;

    const destination = legalMoves.find((move) => move.to === square);
    if (selected && destination) {
      if (destination.promotion) {
        setPromotion({ from: selected, to: square, color: game.turn() });
      } else {
        makeMove(selected, square);
      }
      return;
    }

    const piece = game.get(square);
    if (piece?.color === game.turn()) {
      if (selected === square) {
        clearSelection();
      } else {
        setSelected(square);
        setLegalMoves(game.moves({ square, verbose: true }));
      }
      return;
    }

    clearSelection();
  }

  function newGame() {
    setGame(new Chess());
    clearSelection();
    setPromotion(null);
    setMovingPieces([]);
  }

  function renderSquare(row, col) {
    const square = FILES[col] + (8 - row);
    const piece = game.get(square);
    const arriving = movingPieces.some((moving) => moving.to === square);
    const light = (row + col) % 2 === 0;
    const target = legalMoves.some((move) => move.to === square);
    const capture = target && !!piece;
    const last = lastMove && (lastMove.from === square || lastMove.to === square);

    return (
      <button
        type="button"
        key={square}
        className={[
          'square',
          light ? 'light' : 'dark',
          selected === square ? 'selected' : '',
          target ? 'target' : '',
          capture ? 'capture' : '',
          last ? 'last-move' : '',
          checkedKing === square ? 'in-check' : ''
        ].filter(Boolean).join(' ')}
        onClick={() => onSquareClick(square)}
        aria-label={square}
        disabled={gameOver || !!promotion || movingPieces.length > 0}
      >
        {piece && (
          <img
            className={'piece ' + (piece.color === 'w' ? 'white-piece' : 'black-piece')}
            src={import.meta.env.BASE_URL + 'pieces/' + piece.color + piece.type + '.svg'}
            alt=""
            draggable="false"
            style={arriving ? { visibility: 'hidden' } : undefined}
          />
        )}
        {target && !piece && <span className="move-dot" />}
        {capture && <span className="capture-ring" />}
      </button>
    );
  }

  return (
    <main className="app">
      <header className="toolbar">
        <button type="button" className="new-game" onClick={newGame}>Новая партия</button>
      </header>

      <section className="play-area" aria-label="Шахматная доска">
        <div className="board-frame">
          <div className="board-grid-layout">
            <span className="coordinate-corner" />
            <span className="coordinate-corner" />
            <span className="coordinate-corner" />

            <div className="rank-coordinates" aria-hidden="true">
              {Array.from({ length: 8 }, (_, row) => <span key={row}>{8 - row}</span>)}
            </div>
            <div className="board">
              {Array.from({ length: 8 }, (_, row) =>
                Array.from({ length: 8 }, (_, col) => renderSquare(row, col))
              )}
              {movingPieces.map((moving) => {
                const fromCol = FILES.indexOf(moving.from[0]);
                const fromRow = 8 - Number(moving.from[1]);
                const toCol = FILES.indexOf(moving.to[0]);
                const toRow = 8 - Number(moving.to[1]);
                return (
                  <img
                    key={`${moving.from}-${moving.to}`}
                    className={'moving-piece ' + (moving.color === 'w' ? 'white-piece' : 'black-piece')}
                    src={import.meta.env.BASE_URL + 'pieces/' + moving.color + moving.type + '.svg'}
                    alt=""
                    draggable="false"
                    style={{
                      '--from-x': `${fromCol * 12.5}%`,
                      '--from-y': `${fromRow * 12.5}%`,
                      '--to-x': `${toCol * 12.5}%`,
                      '--to-y': `${toRow * 12.5}%`
                    }}
                  />
                );
              })}
            </div>
            <span className="coordinate-corner" />

            <span className="coordinate-corner" />
            <div className="file-coordinates" aria-hidden="true">
              {Array.from({ length: 8 }, (_, col) => <span key={FILES[col]}>{FILES[col]}</span>)}
            </div>
            <span className="coordinate-corner" />
          </div>
        </div>
      </section>

      {promotion && (
        <div className="promotion-backdrop" onClick={() => setPromotion(null)}>
          <div className="promotion-picker" role="dialog" aria-modal="true" aria-label="Выбор фигуры" onClick={(event) => event.stopPropagation()}>
            {PROMOTIONS.map((type) => (
              <button
                type="button"
                className="promotion-piece"
                key={type}
                onClick={() => makeMove(promotion.from, promotion.to, type)}
                aria-label={type}
              >
                <img
                  className={promotion.color === 'w' ? 'white-piece' : 'black-piece'}
                  src={import.meta.env.BASE_URL + 'pieces/' + promotion.color + type + '.svg'}
                  alt=""
                  draggable="false"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
