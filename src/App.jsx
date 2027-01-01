import { useEffect, useState } from 'react';
import { Chess } from 'chess.js';

const FILES = 'abcdefgh';
const PIECES = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};
const PROMOTIONS = ['q', 'r', 'b', 'n'];

let chessAudioContext;
let chessAudioOutput;

function getChessAudioOutput(context) {
  if (chessAudioOutput) return chessAudioOutput;

  const compressor = context.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-9, context.currentTime);
  compressor.knee.setValueAtTime(7, context.currentTime);
  compressor.ratio.setValueAtTime(5, context.currentTime);
  compressor.attack.setValueAtTime(0.003, context.currentTime);
  compressor.release.setValueAtTime(0.12, context.currentTime);

  const output = context.createGain();
  output.gain.setValueAtTime(1.15, context.currentTime);
  compressor.connect(output);
  output.connect(context.destination);
  chessAudioOutput = compressor;
  return chessAudioOutput;
}

function createNoiseBuffer(context, duration, decaySeconds) {
  const length = Math.floor(context.sampleRate * duration);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);

  for (let i = 0; i < length; i += 1) {
    const envelope = Math.exp(-i / (context.sampleRate * decaySeconds));
    samples[i] = (Math.random() * 2 - 1) * envelope;
  }

  return buffer;
}

function playMoveSound(kind = 'move') {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  try {
    if (!chessAudioContext) chessAudioContext = new AudioContextClass();
    const context = chessAudioContext;
    if (context.state === 'suspended') context.resume().catch(() => {});

    const output = getChessAudioOutput(context);
    const isCapture = kind === 'capture';
    const now = context.currentTime + 0.012;
    const pitch = 0.94 + Math.random() * 0.12;

    function playSurfaceSlide(at) {
      const filter = context.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(680 + Math.random() * 170, at);
      filter.Q.setValueAtTime(0.42, at);
      filter.connect(output);

      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = createNoiseBuffer(context, 0.105, 0.045);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(0.11, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.095);
      source.connect(gain);
      gain.connect(filter);
      source.start(at);
    }

    function playWoodTap(at, strength = 1, tone = 1) {
      const bodyFilter = context.createBiquadFilter();
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(2350, at);
      bodyFilter.Q.setValueAtTime(0.48, at);
      bodyFilter.connect(output);

      const contactFilter = context.createBiquadFilter();
      contactFilter.type = 'highpass';
      contactFilter.frequency.setValueAtTime(105, at);
      contactFilter.connect(bodyFilter);

      const contact = context.createBufferSource();
      const contactGain = context.createGain();
      contact.buffer = createNoiseBuffer(context, 0.075, 0.014);
      contactGain.gain.setValueAtTime(0.0001, at);
      contactGain.gain.linearRampToValueAtTime(0.36 * strength, at + 0.0025);
      contactGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.065);
      contact.connect(contactGain);
      contactGain.connect(contactFilter);
      contact.start(at);

      const resonances = [
        [158, 0.23, 0.105],
        [236, 0.17, 0.115],
        [347, 0.105, 0.092],
        [492, 0.062, 0.078],
        [681, 0.034, 0.061],
        [914, 0.015, 0.045]
      ];

      resonances.forEach(([frequency, volume, decay]) => {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const variation = 0.975 + Math.random() * 0.05;
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency * tone * pitch * variation, at);
        oscillator.frequency.exponentialRampToValueAtTime(
          frequency * tone * pitch * variation * 0.975,
          at + decay
        );
        gain.gain.setValueAtTime(volume * strength, at);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
        oscillator.connect(gain);
        gain.connect(bodyFilter);
        oscillator.start(at);
        oscillator.stop(at + decay + 0.006);
      });

      const tickFilter = context.createBiquadFilter();
      tickFilter.type = 'highpass';
      tickFilter.frequency.setValueAtTime(1450, at);
      tickFilter.connect(output);
      const tick = context.createBufferSource();
      const tickGain = context.createGain();
      tick.buffer = createNoiseBuffer(context, 0.025, 0.0045);
      tickGain.gain.setValueAtTime(0.0001, at);
      tickGain.gain.linearRampToValueAtTime(0.055 * strength, at + 0.001);
      tickGain.gain.exponentialRampToValueAtTime(0.0001, at + 0.021);
      tick.connect(tickGain);
      tickGain.connect(tickFilter);
      tick.start(at);
    }

    playSurfaceSlide(now);
    playWoodTap(now + 0.145, isCapture ? 1.12 : 1, isCapture ? 0.91 : 1);

    if (isCapture) {
      playWoodTap(now + 0.19, 0.62, 0.78);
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
