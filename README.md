# Chess — The Quiet Game

A polished, local two-player chess game built with React, Vite and chess.js.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build

```bash
npm run build
npm run preview
```

## Features

- Two players on one device; no account or server required.
- Legal move validation and check/checkmate/stalemate/draw detection.
- Castling, en passant and pawn promotion.
- Highlighted legal moves, selected squares and the last move.
- Move history, captured pieces, undo and board rotation.
- Responsive layout and quick, subtle transitions.

## GitHub Pages

The repository includes a GitHub Actions workflow that builds and deploys the app to GitHub Pages on pushes to `main`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.
