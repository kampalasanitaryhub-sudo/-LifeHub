import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  Puzzle,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  LOGIC_PUZZLES_BANK,
  PATTERN_PUZZLES_BANK,
} from '../../../tools/entertainmentContentBank';
import {
  fisherYatesShuffle,
  generateSolvableSlidingBoard,
  getSlidingNeighbors,
  isSlidingBoardSolved,
  moveSlidingTile,
  playGameSound,
} from '../../../utils/entertainmentEngines';
import { useWorkspace } from '../../../context/WorkspaceContext';

type PuzzleTab = 'sliding' | 'picture' | 'jigsaw' | 'pattern' | 'logic';

const PUZZLE_TABS: Array<{ id: PuzzleTab; label: string }> = [
  { id: 'sliding', label: 'Sliding Number Puzzle' },
  { id: 'picture', label: 'Picture Puzzle' },
  { id: 'jigsaw', label: 'Jigsaw Puzzle' },
  { id: 'pattern', label: 'Pattern Completion' },
  { id: 'logic', label: 'Logic Puzzles' },
];

// Renders a crisp self-contained multi-element artwork scene onto a Canvas and crops per-tile data URLs
function generateArtworkTiles(gridSize: number, variantSeed: number): string[] {
  if (typeof document === 'undefined') return [];
  const totalPx = 360;
  const master = document.createElement('canvas');
  master.width = totalPx;
  master.height = totalPx;
  const ctx = master.getContext('2d');
  if (!ctx) return [];

  const palettes = [
    ['#0f172a', '#1d4ed8', '#38bdf8', '#f59e0b'],
    ['#1e1b4b', '#4338ca', '#2dd4bf', '#f43f5e'],
    ['#064e3b', '#0284c7', '#38bdf8', '#fde047'],
  ];
  const pal = palettes[variantSeed % palettes.length];

  // Sky gradient
  const grad = ctx.createLinearGradient(0, 0, totalPx, totalPx);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(0.55, pal[1]);
  grad.addColorStop(1, pal[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, totalPx, totalPx);

  // Glowing sun/moon orb
  ctx.beginPath();
  ctx.arc(totalPx * 0.72, totalPx * 0.25, 44, 0, Math.PI * 2);
  ctx.fillStyle = pal[3];
  ctx.fill();

  // Geometric layered mountain silhouettes
  ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, totalPx * 0.75);
  ctx.lineTo(totalPx * 0.28, totalPx * 0.42);
  ctx.lineTo(totalPx * 0.56, totalPx * 0.72);
  ctx.lineTo(totalPx * 0.82, totalPx * 0.38);
  ctx.lineTo(totalPx, totalPx * 0.68);
  ctx.lineTo(totalPx, totalPx);
  ctx.lineTo(0, totalPx);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, totalPx * 0.85);
  ctx.lineTo(totalPx * 0.35, totalPx * 0.58);
  ctx.lineTo(totalPx * 0.68, totalPx * 0.82);
  ctx.lineTo(totalPx, totalPx * 0.62);
  ctx.lineTo(totalPx, totalPx);
  ctx.lineTo(0, totalPx);
  ctx.closePath();
  ctx.fill();

  // Crisp coordinate stars for visual reference
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  const starPositions = [
    [55, 62],
    [130, 42],
    [195, 88],
    [82, 130],
    [310, 150],
  ];
  starPositions.forEach(([sx, sy]) => {
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  const tilePx = totalPx / gridSize;
  const urls: string[] = [];
  for (let idx = 0; idx < gridSize * gridSize; idx += 1) {
    const r = Math.floor(idx / gridSize);
    const c = idx % gridSize;
    const tileCanvas = document.createElement('canvas');
    tileCanvas.width = tilePx;
    tileCanvas.height = tilePx;
    const tCtx = tileCanvas.getContext('2d');
    if (tCtx) {
      tCtx.drawImage(master, c * tilePx, r * tilePx, tilePx, tilePx, 0, 0, tilePx, tilePx);
      urls.push(tileCanvas.toDataURL('image/png'));
    }
  }
  return urls;
}

export const PuzzleGamesTool: React.FC = () => {
  const { entertainmentProgress, recordEntertainmentSession } = useWorkspace();
  const [activeTab, setActiveTab] = useState<PuzzleTab>('sliding');
  const [gridSize, setGridSize] = useState<3 | 4 | 5>(3);
  const [score, setScore] = useState(0);

  const awardPuzzleSolve = useCallback(
    (pts: number, label: string) => {
      setScore((s) => s + pts);
      void recordEntertainmentSession({
        toolId: 'puzzle-games',
        label,
        points: pts,
        statPatch: {
          puzzlesSolved: entertainmentProgress.puzzlesSolved + 1,
        },
      });
    },
    [entertainmentProgress.puzzlesSolved, recordEntertainmentSession]
  );

  // ---------------- 1 & 2. SLIDING NUMBER & PICTURE PUZZLE ----------------
  const [slidingBoard, setSlidingBoard] = useState<number[]>(() => generateSolvableSlidingBoard(3));
  const [slidingMoves, setSlidingMoves] = useState(0);
  const [slidingSec, setSlidingSec] = useState(0);
  const [slidingHintTile, setSlidingHintTile] = useState<number | null>(null);
  const [artSeed, setArtSeed] = useState(0);
  const [pictureTileUrls, setPictureTileUrls] = useState<string[]>([]);
  const slidingSolvedRef = useRef(false);

  const slidingSolved = isSlidingBoardSolved(slidingBoard);

  useEffect(() => {
    setPictureTileUrls(generateArtworkTiles(gridSize, artSeed));
  }, [artSeed, gridSize]);

  useEffect(() => {
    if ((activeTab !== 'sliding' && activeTab !== 'picture') || slidingSolved) return;
    const t = window.setInterval(() => setSlidingSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [activeTab, slidingSolved]);

  useEffect(() => {
    if (slidingSolved && slidingMoves > 0 && !slidingSolvedRef.current) {
      slidingSolvedRef.current = true;
      playGameSound('win', true);
      awardPuzzleSolve(
        gridSize * 30,
        `${activeTab === 'picture' ? 'Picture' : 'Sliding'} Puzzle ${gridSize}×${gridSize}`
      );
    }
  }, [activeTab, awardPuzzleSolve, gridSize, slidingMoves, slidingSolved]);

  const resetSliding = (nextSize: 3 | 4 | 5 = gridSize) => {
    slidingSolvedRef.current = false;
    setGridSize(nextSize);
    setSlidingBoard(generateSolvableSlidingBoard(nextSize));
    setSlidingMoves(0);
    setSlidingSec(0);
    setSlidingHintTile(null);
  };

  const handleSlideTile = (idx: number) => {
    if (slidingSolved) return;
    const next = moveSlidingTile(slidingBoard, idx, gridSize);
    if (!next) return;
    playGameSound('tick', true);
    setSlidingBoard(next);
    setSlidingMoves((m) => m + 1);
    setSlidingHintTile(null);
  };

  const computeSlidingHint = () => {
    const blankIdx = slidingBoard.indexOf(0);
    const neighbors = getSlidingNeighbors(blankIdx, gridSize);
    // Pick neighbor whose Manhattan distance improves most when moved into blankIdx
    let bestIdx = neighbors[0];
    let bestGain = -999;
    neighbors.forEach((nIdx) => {
      const tileVal = slidingBoard[nIdx] - 1;
      const goalR = Math.floor(tileVal / gridSize);
      const goalC = tileVal % gridSize;
      const curR = Math.floor(nIdx / gridSize);
      const curC = nIdx % gridSize;
      const nextR = Math.floor(blankIdx / gridSize);
      const nextC = blankIdx % gridSize;
      const gain =
        Math.abs(curR - goalR) +
        Math.abs(curC - goalC) -
        (Math.abs(nextR - goalR) + Math.abs(nextC - goalC));
      if (gain > bestGain) {
        bestGain = gain;
        bestIdx = nIdx;
      }
    });
    setSlidingHintTile(bestIdx);
  };

  // ---------------- 3. JIGSAW SWAP PUZZLE ----------------
  const jigsawDim = gridSize === 5 ? 4 : gridSize;
  const [jigsawOrder, setJigsawOrder] = useState<number[]>(() => {
    const base = Array.from({ length: 9 }, (_, i) => i);
    const shuf = fisherYatesShuffle(base);
    return shuf.every((v, i) => v === i) ? [1, 0, ...base.slice(2)] : shuf;
  });
  const [jigsawSelectedIdx, setJigsawSelectedIdx] = useState<number | null>(null);
  const [jigsawMoves, setJigsawMoves] = useState(0);
  const [jigsawSec, setJigsawSec] = useState(0);
  const [jigsawTiles, setJigsawTiles] = useState<string[]>([]);
  const jigsawSolvedRef = useRef(false);

  const jigsawSolved = jigsawOrder.every((val, idx) => val === idx);

  useEffect(() => {
    setJigsawTiles(generateArtworkTiles(jigsawDim, artSeed + 1));
  }, [artSeed, jigsawDim]);

  useEffect(() => {
    if (activeTab !== 'jigsaw' || jigsawSolved) return;
    const t = window.setInterval(() => setJigsawSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [activeTab, jigsawSolved]);

  useEffect(() => {
    if (jigsawSolved && jigsawMoves > 0 && !jigsawSolvedRef.current) {
      jigsawSolvedRef.current = true;
      playGameSound('win', true);
      awardPuzzleSolve(jigsawDim * 35, `Jigsaw Puzzle ${jigsawDim}×${jigsawDim}`);
    }
  }, [awardPuzzleSolve, jigsawDim, jigsawMoves, jigsawSolved]);

  const resetJigsaw = (dim: 3 | 4 = 3) => {
    jigsawSolvedRef.current = false;
    setGridSize(dim);
    const base = Array.from({ length: dim * dim }, (_, i) => i);
    let shuf = fisherYatesShuffle(base);
    if (shuf.every((v, i) => v === i)) {
      shuf = [1, 0, ...base.slice(2)];
    }
    setJigsawOrder(shuf);
    setJigsawSelectedIdx(null);
    setJigsawMoves(0);
    setJigsawSec(0);
  };

  const handleJigsawTap = (slotIdx: number) => {
    if (jigsawSolved) return;
    if (jigsawSelectedIdx === null) {
      setJigsawSelectedIdx(slotIdx);
      return;
    }
    if (jigsawSelectedIdx === slotIdx) {
      setJigsawSelectedIdx(null);
      return;
    }
    playGameSound('flip', true);
    setJigsawOrder((prev) => {
      const next = [...prev];
      [next[jigsawSelectedIdx], next[slotIdx]] = [next[slotIdx], next[jigsawSelectedIdx]];
      return next;
    });
    setJigsawMoves((m) => m + 1);
    setJigsawSelectedIdx(null);
  };

  // ---------------- 4. PATTERN COMPLETION ----------------
  const [patIdx, setPatIdx] = useState(0);
  const [patPicked, setPatPicked] = useState<number | null>(null);
  const [patHint, setPatHint] = useState(false);
  const activePattern = PATTERN_PUZZLES_BANK[patIdx % PATTERN_PUZZLES_BANK.length];

  // ---------------- 5. LOGIC PUZZLES ----------------
  const [logicIdx, setLogicIdx] = useState(0);
  const [logicPicked, setLogicPicked] = useState<number | null>(null);
  const [logicHint, setLogicHint] = useState(false);
  const activeLogic = LOGIC_PUZZLES_BANK[logicIdx % LOGIC_PUZZLES_BANK.length];

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header Metrics */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-600/15 text-blue-500 flex items-center justify-center shrink-0">
            <Puzzle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Session Score</div>
            <div className="text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
              {score} pts
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center gap-3">
          <Trophy className="h-6 w-6 text-amber-500 shrink-0" />
          <div>
            <div className="text-xs text-slate-500">Total Puzzles Solved</div>
            <div className="text-xl font-bold font-mono tabular-nums">
              {entertainmentProgress.puzzlesSolved}
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center gap-3">
          <Sparkles className="h-6 w-6 text-sky-400 shrink-0" />
          <div className="text-xs text-slate-500 leading-relaxed">
            Every sliding board is mathematically parity-verified solvable before play.
          </div>
        </div>
      </div>

      {/* 5 Puzzle Sub-Game Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {PUZZLE_TABS.map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setActiveTab(tb.id)}
            className={`min-h-[38px] rounded-xl px-3.5 text-xs font-semibold transition ${
              activeTab === tb.id
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {/* 1 & 2. SLIDING NUMBER & PICTURE PUZZLE */}
      {(activeTab === 'sliding' || activeTab === 'picture') && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5">
              {([3, 4, 5] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => resetSliding(sz)}
                  className={`min-h-[36px] rounded-xl px-3 text-xs font-bold ${
                    gridSize === sz
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {sz}×{sz} {sz === 3 ? '(Easy)' : sz === 4 ? '(Medium)' : '(Hard)'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
              <span>Moves: {slidingMoves}</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {slidingSec}s
              </span>
            </div>
          </div>

          <div
            className="grid gap-1.5 bg-slate-950 p-3 rounded-2xl border border-slate-800 max-w-[360px] mx-auto"
            style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
          >
            {slidingBoard.map((val, idx) => {
              const isBlank = val === 0;
              const isCorrectSpot = !isBlank && val === idx + 1;
              const isHint = slidingHintTile === idx;
              const tileUrl = !isBlank && activeTab === 'picture' ? pictureTileUrls[val - 1] : null;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isBlank}
                  onClick={() => handleSlideTile(idx)}
                  className={`aspect-square rounded-xl overflow-hidden relative font-mono text-lg font-extrabold flex items-center justify-center transition ${
                    isBlank
                      ? 'bg-slate-900/50 border border-dashed border-slate-800'
                      : isHint
                        ? 'ring-2 ring-amber-400 bg-amber-600 text-white'
                        : isCorrectSpot
                          ? 'bg-emerald-700/80 border border-emerald-400/50 text-white'
                          : 'bg-blue-700 hover:bg-blue-600 border border-sky-400/30 text-white'
                  }`}
                >
                  {tileUrl && (
                    <img
                      src={tileUrl}
                      alt={`Tile ${val}`}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                  {!isBlank && (
                    <span
                      className={
                        tileUrl
                          ? 'relative z-10 rounded bg-slate-950/75 px-1.5 py-0.5 text-[11px] text-white'
                          : ''
                      }
                    >
                      {val}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {slidingSolved && (
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 p-4 text-center space-y-2">
              <div className="text-base font-bold text-emerald-500 inline-flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5" /> Puzzle Solved in {slidingMoves} moves ({slidingSec}s)!
              </div>
              {gridSize < 5 && (
                <div>
                  <button
                    type="button"
                    onClick={() => resetSliding((gridSize + 1) as 4 | 5)}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                  >
                    Next Level ({gridSize + 1}×{gridSize + 1})
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap justify-between gap-2">
            <button
              type="button"
              onClick={computeSlidingHint}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
            >
              <HelpCircle className="h-4 w-4 text-amber-500" /> Highlight Best Move
            </button>
            <div className="flex gap-2">
              {activeTab === 'picture' && (
                <button
                  type="button"
                  onClick={() => setArtSeed((s) => s + 1)}
                  className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
                >
                  Change Artwork
                </button>
              )}
              <button
                type="button"
                onClick={() => resetSliding(gridSize)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white"
              >
                <RotateCcw className="h-4 w-4" /> Shuffle New Board
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. JIGSAW SWAP PUZZLE */}
      {activeTab === 'jigsaw' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-1.5">
              {([3, 4] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => resetJigsaw(sz)}
                  className={`min-h-[36px] rounded-xl px-3 text-xs font-bold ${
                    jigsawDim === sz
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {sz}×{sz} Jigsaw
                </button>
              ))}
            </div>
            <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
              <span>Swaps: {jigsawMoves}</span>
              <span>{jigsawSec}s</span>
            </div>
          </div>

          <p className="text-xs text-slate-500">
            Tap any two artwork pieces to swap them until all tiles click into their matching coordinates.
          </p>

          <div
            className="grid gap-1 bg-slate-950 p-3 rounded-2xl border border-slate-800 max-w-[360px] mx-auto"
            style={{ gridTemplateColumns: `repeat(${jigsawDim}, minmax(0, 1fr))` }}
          >
            {jigsawOrder.map((pieceId, slotIdx) => {
              const isSelected = jigsawSelectedIdx === slotIdx;
              const isLocked = pieceId === slotIdx;
              const url = jigsawTiles[pieceId];
              return (
                <button
                  key={slotIdx}
                  type="button"
                  onClick={() => handleJigsawTap(slotIdx)}
                  className={`aspect-square rounded-lg overflow-hidden relative transition ${
                    isSelected
                      ? 'ring-3 ring-amber-400 scale-95 z-10'
                      : isLocked
                        ? 'ring-2 ring-emerald-500/70'
                        : 'hover:opacity-90'
                  }`}
                >
                  {url ? (
                    <img src={url} alt={`Piece ${pieceId + 1}`} className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-mono text-white">{pieceId + 1}</span>
                  )}
                  <span className="absolute bottom-1 right-1 rounded bg-slate-950/75 px-1 text-[10px] font-mono text-white">
                    {pieceId + 1}
                  </span>
                </button>
              );
            })}
          </div>

          {jigsawSolved && (
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 p-4 text-center text-sm font-bold text-emerald-500">
              Artwork Assembled cleanly in {jigsawMoves} swaps!
            </div>
          )}

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setArtSeed((s) => s + 1)}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
            >
              New Artwork
            </button>
            <button
              type="button"
              onClick={() => resetJigsaw(jigsawDim as 3 | 4)}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white"
            >
              <RotateCcw className="h-4 w-4" /> Reshuffle Pieces
            </button>
          </div>
        </div>
      )}

      {/* 4. PATTERN COMPLETION */}
      {activeTab === 'pattern' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-blue-600 dark:text-blue-400">
              {activePattern.difficulty} · {activePattern.title}
            </span>
            <span className="font-mono">
              {(patIdx % PATTERN_PUZZLES_BANK.length) + 1}/{PATTERN_PUZZLES_BANK.length}
            </span>
          </div>
          <p className="text-base font-bold">{activePattern.prompt}</p>

          <div className="grid grid-cols-3 gap-2 max-w-[260px] mx-auto bg-slate-950 p-4 rounded-2xl">
            {activePattern.gridRows.flat().map((cell, i) => (
              <div
                key={i}
                className={`aspect-square rounded-xl flex items-center justify-center font-mono text-xl font-extrabold ${
                  cell === '?'
                    ? 'bg-blue-600 text-white border-2 border-sky-300'
                    : 'bg-slate-900 text-sky-200 border border-slate-800'
                }`}
              >
                {cell}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {activePattern.options.map((opt, idx) => {
              let cls = 'border-slate-200 dark:border-slate-700 hover:border-blue-500';
              if (patPicked !== null) {
                if (idx === activePattern.correctIndex) cls = 'border-emerald-600 bg-emerald-500/15 text-emerald-500';
                else if (idx === patPicked) cls = 'border-rose-600 bg-rose-500/15 text-rose-500';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={patPicked !== null}
                  onClick={() => {
                    setPatPicked(idx);
                    if (idx === activePattern.correctIndex) {
                      playGameSound('correct', true);
                      awardPuzzleSolve(30, `Pattern Puzzle: ${activePattern.title}`);
                    } else {
                      playGameSound('wrong', true);
                    }
                  }}
                  className={`min-h-[46px] rounded-xl border font-mono text-base font-bold ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {patHint && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
              Hint: {activePattern.hint}
            </div>
          )}
          {patPicked !== null && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm">
              {activePattern.explanation}
            </div>
          )}

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setPatHint((v) => !v)}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
            >
              Show Hint
            </button>
            <button
              type="button"
              onClick={() => {
                setPatIdx((i) => i + 1);
                setPatPicked(null);
                setPatHint(false);
              }}
              className="min-h-[40px] rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white"
            >
              Next Pattern
            </button>
          </div>
        </div>
      )}

      {/* 5. LOGIC PUZZLES */}
      {activeTab === 'logic' && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-blue-600 dark:text-blue-400">
              {activeLogic.difficulty} · {activeLogic.title}
            </span>
            <span className="font-mono">
              {(logicIdx % LOGIC_PUZZLES_BANK.length) + 1}/{LOGIC_PUZZLES_BANK.length}
            </span>
          </div>

          <p className="text-base font-medium leading-relaxed text-slate-800 dark:text-slate-100">
            {activeLogic.scenario}
          </p>

          <ul className="rounded-2xl bg-slate-950 text-sky-200 p-5 space-y-2 text-sm">
            {activeLogic.clues.map((clue, idx) => (
              <li key={idx}>
                <strong className="text-sky-400">Clue {idx + 1}:</strong> {clue}
              </li>
            ))}
          </ul>

          <div className="text-base font-bold text-slate-950 dark:text-white">
            {activeLogic.question}
          </div>

          <div className="grid sm:grid-cols-2 gap-2.5">
            {activeLogic.options.map((opt, idx) => {
              let cls = 'border-slate-200 dark:border-slate-700 hover:border-blue-500';
              if (logicPicked !== null) {
                if (idx === activeLogic.correctIndex) cls = 'border-emerald-600 bg-emerald-500/15 text-emerald-500';
                else if (idx === logicPicked) cls = 'border-rose-600 bg-rose-500/15 text-rose-500';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={logicPicked !== null}
                  onClick={() => {
                    setLogicPicked(idx);
                    if (idx === activeLogic.correctIndex) {
                      playGameSound('correct', true);
                      awardPuzzleSolve(35, `Logic Puzzle: ${activeLogic.title}`);
                    } else {
                      playGameSound('wrong', true);
                    }
                  }}
                  className={`min-h-[48px] rounded-xl border px-4 text-left text-sm font-semibold ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {logicHint && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300">
              Hint: {activeLogic.hint}
            </div>
          )}
          {logicPicked !== null && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm">
              {activeLogic.explanation}
            </div>
          )}

          <div className="flex justify-between">
            <button
              type="button"
              onClick={() => setLogicHint((v) => !v)}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-xs font-semibold"
            >
              Show Hint
            </button>
            <button
              type="button"
              onClick={() => {
                setLogicIdx((i) => i + 1);
                setLogicPicked(null);
                setLogicHint(false);
              }}
              className="min-h-[40px] rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white"
            >
              Next Logic Puzzle
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
