import { useState } from 'react';
import { Chess } from 'chess.js';
import {
  RotateCcw,
  Undo2,
  Plus,
  Crown,
  Sparkles,
  ShieldCheck,
  Clock3,
  Swords,
  Check,
  Flag,
  X
} from 'lucide-react';

const FILES = 'abcdefgh'.split('');
const PIECES = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};
const PROMOTIONS = ['q', 'r', 'b', 'n'];
const PIECE_NAMES = { q: 'Ферзь', r: 'Ладья', b: 'Слон', n: 'Конь' };

function getCaptured(history, color) {
  return history
    .filter((move) => move.color === color && move.captured)
    .map((move) => move.captured);
}

function getKingSquare(game) {
  const board = game.board();
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const piece = board[row][col];
      if (piece && piece.type === 'k' && piece.color === game.turn()) {
        return FILES[col] + (8 - row);
      }
    }
  }
  return null;
}

function PlayerCard({ color, active, captured }) {
  const isWhite = color === 'w';
  const name = isWhite ? 'Белые' : 'Чёрные';
  const capturedColor = isWhite ? 'b' : 'w';

  return (
    <div className={'player-card' + (active ? ' player-card-active' : '')}>
      <div className={'player-avatar ' + (isWhite ? 'avatar-white' : 'avatar-black')}>
        {PIECES[color].k}
      </div>
      <div className="player-details">
        <div className="player-name">{name}</div>
        <div className="player-caption">{active ? 'СЕЙЧАС ХОДИТ' : 'ОЖИДАЕТ ХОДА'}</div>
      </div>
      <div className="captured-pieces" aria-label="Съеденные фигуры">
        {captured.length > 0 ? captured.map((piece, index) => (
          <span key={index}>{PIECES[capturedColor][piece]}</span>
        )) : <span className="captured-empty">—</span>}
      </div>
      {active && <span className="active-dot" />}
    </div>
  );
}

function App() {
  const [game, setGame] = useState(() => new Chess());
  const [selected, setSelected] = useState(null);
  const [legalMoves, setLegalMoves] = useState([]);
  const [flipped, setFlipped] = useState(false);
  const [promotion, setPromotion] = useState(null);

  const history = game.history({ verbose: true });
  const lastMove = history.length ? history[history.length - 1] : null;
  const isOver = game.isGameOver();
  const isCheck = game.isCheck();
  const checkSquare = isCheck ? getKingSquare(game) : null;
  const whiteCaptured = getCaptured(history, 'w');
  const blackCaptured = getCaptured(history, 'b');
  const movePairs = [];
  for (let index = 0; index < history.length; index += 2) {
    movePairs.push({
      number: Math.floor(index / 2) + 1,
      white: history[index],
      black: history[index + 1] || null
    });
  }

  let statusTitle = game.turn() === 'w' ? 'Ход белых' : 'Ход чёрных';
  let statusText = 'Выберите фигуру, чтобы увидеть возможные ходы.';
  let statusKind = 'playing';
  let resultTitle = '';

  if (game.isCheckmate()) {
    resultTitle = game.turn() === 'w' ? 'Чёрные победили' : 'Белые победили';
    statusTitle = 'Мат';
    statusText = 'Король не может избежать шаха. Партия завершена.';
    statusKind = 'mate';
  } else if (game.isStalemate()) {
    statusTitle = 'Пат';
    statusText = 'Нет допустимых ходов, но король не под шахом.';
    statusKind = 'draw';
  } else if (game.isDraw()) {
    statusTitle = 'Ничья';
    statusText = 'Партия завершилась по правилу ничьей.';
    statusKind = 'draw';
  } else if (isCheck) {
    statusTitle = game.turn() === 'w' ? 'Шах белым' : 'Шах чёрным';
    statusText = 'Король под атакой. Нужно защититься.';
    statusKind = 'check';
  }

  function clearSelection() {
    setSelected(null);
    setLegalMoves([]);
  }

  function makeMove(from, to, promotionPiece) {
    const nextGame = new Chess(game.fen());
    try {
      nextGame.move({ from, to, ...(promotionPiece ? { promotion: promotionPiece } : {}) });
      setGame(nextGame);
      clearSelection();
      setPromotion(null);
    } catch {
      clearSelection();
      setPromotion(null);
    }
  }

  function handleSquareClick(square) {
    if (isOver || promotion) return;

    const targetMove = selected && legalMoves.find((move) => move.to === square);
    if (targetMove) {
      if (targetMove.promotion) {
        setPromotion({ from: selected, to: square, color: game.turn() });
      } else {
        makeMove(selected, square);
      }
      return;
    }

    const piece = game.get(square);
    if (piece && piece.color === game.turn()) {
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

  function undoMove() {
    if (!history.length) return;
    const nextGame = new Chess(game.fen());
    nextGame.undo();
    setGame(nextGame);
    clearSelection();
    setPromotion(null);
  }

  function newGame() {
    setGame(new Chess());
    clearSelection();
    setPromotion(null);
    setFlipped(false);
  }

  function renderSquare(row, col) {
    const rank = flipped ? row + 1 : 8 - row;
    const fileIndex = flipped ? 7 - col : col;
    const file = FILES[fileIndex];
    const square = file + rank;
    const piece = game.get(square);
    const isLight = (fileIndex + rank) % 2 === 0;
    const isSelected = selected === square;
    const isTarget = legalMoves.some((move) => move.to === square);
    const isCapture = isTarget && !!piece;
    const isLastMove = !!lastMove && (lastMove.from === square || lastMove.to === square);
    const isKingInCheck = checkSquare === square;
    const classes = [
      'square',
      isLight ? 'square-light' : 'square-dark',
      isSelected ? 'square-selected' : '',
      isTarget ? 'square-target' : '',
      isCapture ? 'square-capture' : '',
      isLastMove ? 'square-last-move' : '',
      isKingInCheck ? 'square-check' : ''
    ].filter(Boolean).join(' ');

    return (
      <button
        type="button"
        key={square}
        className={classes}
        onClick={() => handleSquareClick(square)}
        aria-label={square + (piece ? ', ' + (piece.color === 'w' ? 'белая' : 'чёрная') + ' фигура' : '')}
        disabled={isOver || !!promotion}
      >
        {col === 0 && <span className={'coordinate coordinate-rank ' + (isLight ? 'coord-dark' : 'coord-light')}>{rank}</span>}
        {row === 7 && <span className={'coordinate coordinate-file ' + (isLight ? 'coord-dark' : 'coord-light')}>{file}</span>}
        {piece && (
          <span className={'piece ' + (piece.color === 'w' ? 'piece-white' : 'piece-black')}>
            {PIECES[piece.color][piece.type]}
          </span>
        )}
        {isTarget && !piece && <span className="move-dot" />}
        {isTarget && isCapture && <span className="capture-ring" />}
      </button>
    );
  }

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar">
        <a className="brand" href="./" aria-label="Chess — главная">
          <div className="brand-mark"><span>♞</span></div>
          <div className="brand-copy">
            <span className="brand-name">CHESS<span className="brand-period">.</span></span>
            <span className="brand-subtitle">THE QUIET GAME</span>
          </div>
        </a>
        <div className="topbar-center">
          <span className="local-indicator"><span /> ЛОКАЛЬНАЯ ИГРА</span>
        </div>
        <button type="button" className="top-new-game" onClick={newGame}>
          <Plus size={16} strokeWidth={2.2} />
          <span>Новая партия</span>
        </button>
      </header>

      <main className="main-content">
        <section className="intro">
          <div className="eyebrow"><Sparkles size={13} /> КЛАССИКА, КОТОРАЯ ВСЕГДА С ТОБОЙ</div>
          <h1>Твой следующий <span>ход.</span></h1>
          <p>Два игрока. Одна доска. Бесконечное пространство для стратегии.</p>
        </section>

        <section className="game-layout" aria-label="Шахматная партия">
          <div className="board-column">
            <div className="board-player-row">
              <PlayerCard color="b" active={!isOver && game.turn() === 'b'} captured={blackCaptured} />
              <span className="player-side-label">ИГРОК 02</span>
            </div>

            <div className="board-frame">
              <div className="board-inner">
                <div className="board-grid">
                  {Array.from({ length: 8 }, (_, row) => (
                    Array.from({ length: 8 }, (_, col) => renderSquare(row, col))
                  ))}
                </div>
              </div>
            </div>

            <div className="board-player-row board-player-bottom">
              <PlayerCard color="w" active={!isOver && game.turn() === 'w'} captured={whiteCaptured} />
              <span className="player-side-label">ИГРОК 01</span>
            </div>

            <div className="board-actions">
              <button type="button" className="secondary-button" onClick={undoMove} disabled={!history.length}>
                <Undo2 size={16} /> Отменить ход
              </button>
              <button type="button" className="secondary-button" onClick={() => setFlipped((value) => !value)}>
                <RotateCcw size={16} /> Перевернуть доску
              </button>
            </div>
          </div>

          <aside className="game-sidebar">
            <div className="sidebar-heading">
              <div>
                <span className="section-kicker">ТЕКУЩАЯ ПАРТИЯ</span>
                <h2>Матч <span className="match-number">№ 001</span></h2>
              </div>
              <div className="game-icon"><Crown size={19} /></div>
            </div>

            <div className={'status-card status-' + statusKind}>
              <div className="status-topline">
                <span className="status-indicator" />
                <span>{statusKind === 'mate' ? 'ПАРТИЯ ЗАВЕРШЕНА' : statusKind === 'draw' ? 'РЕЗУЛЬТАТ' : statusKind === 'check' ? 'ВНИМАНИЕ' : 'В ПРОЦЕССЕ'}</span>
              </div>
              <div className="status-title">{statusTitle}</div>
              <p>{statusText}</p>
              {resultTitle && <div className="result-winner"><Flag size={14} /> {resultTitle}</div>}
              {statusKind === 'check' && <div className="check-note"><ShieldCheck size={14} /> Найди безопасный ход</div>}
            </div>

            <div className="stats-row">
              <div className="stat-tile">
                <Clock3 size={15} />
                <span className="stat-label">ХОДОВ СДЕЛАНО</span>
                <strong>{history.length}</strong>
              </div>
              <div className="stat-tile">
                <Swords size={15} />
                <span className="stat-label">ВЗЯТИЙ</span>
                <strong>{whiteCaptured.length + blackCaptured.length}</strong>
              </div>
            </div>

            <div className="history-section">
              <div className="history-heading">
                <div>
                  <span className="section-kicker">ХРОНОЛОГИЯ</span>
                  <h3>История ходов</h3>
                </div>
                <span className="move-count">{history.length} / ∞</span>
              </div>

              {movePairs.length > 0 ? (
                <div className="move-list">
                  {movePairs.map((pair, index) => (
                    <div className={'move-row' + (index === movePairs.length - 1 ? ' move-row-latest' : '')} key={pair.number}>
                      <span className="move-number">{String(pair.number).padStart(2, '0')}</span>
                      <span className="move-san">{pair.white.san}</span>
                      <span className="move-san">{pair.black ? pair.black.san : <span className="move-pending">···</span>}</span>
                      {index === movePairs.length - 1 && <span className="latest-mark"><Check size={12} /></span>}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-history">
                  <div className="empty-icon">♙</div>
                  <span>Здесь появятся твои ходы</span>
                  <small>Партия начинается с первого движения</small>
                </div>
              )}
            </div>

            <div className="sidebar-footer">
              <div className="footer-check"><ShieldCheck size={15} /></div>
              <div>
                <strong>Честная игра</strong>
                <span>Все ходы проверяются по правилам шахмат.</span>
              </div>
            </div>
          </aside>
        </section>

        <footer className="page-footer">
          <span>CHESS. <span className="footer-muted">© 2027</span></span>
          <span>СОЗДАНО ДЛЯ ЛЮБВИ К ИГРЕ</span>
        </footer>
      </main>

      {promotion && (
        <div className="modal-backdrop" onClick={() => setPromotion(null)}>
          <div className="promotion-modal" role="dialog" aria-modal="true" aria-labelledby="promotion-title" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setPromotion(null)} aria-label="Закрыть"><X size={17} /></button>
            <div className="promotion-crown"><Crown size={22} /></div>
            <span className="section-kicker">ОСОБЫЙ ХОД</span>
            <h2 id="promotion-title">Выбери превращение</h2>
            <p>Во что превратится твоя пешка?</p>
            <div className="promotion-options">
              {PROMOTIONS.map((piece) => (
                <button
                  type="button"
                  className="promotion-option"
                  key={piece}
                  onClick={() => makeMove(promotion.from, promotion.to, piece)}
                  aria-label={PIECE_NAMES[piece]}
                >
                  <span className={'promotion-glyph ' + (promotion.color === 'w' ? 'piece-white' : 'piece-black')}>
                    {PIECES[promotion.color][piece]}
                  </span>
                  <span>{PIECE_NAMES[piece]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
