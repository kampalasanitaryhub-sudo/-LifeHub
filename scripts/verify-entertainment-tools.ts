import assert from 'node:assert/strict';
import { TOOLS, getCategoryById, getToolById } from '../src/tools/registry';
import {
  computeNextDailyStreak,
  computeWheelSpinTarget,
  evaluateWordGuess,
  generateSolvableSlidingBoard,
  generateWordSearchBoard,
  getDailyChallengeSet,
  getEarnedBadgeIds,
  isSlidingBoardSolvable,
  isSlidingBoardSolved,
  moveSlidingTile,
  parseParticipantImportText,
  pickRandomNames,
  resolveSliceIndexFromRotation,
  scrambleWordDeterministic,
  validateWordChainMove,
} from '../src/utils/entertainmentEngines';
import {
  buildFirestoreEntertainmentProgressPayload,
  buildFirestoreEntertainmentWheelPayload,
  buildFirestoreTriviaLeaderboardPayload,
  defaultEntertainmentProgress,
  sanitizeLeaderboardDisplayName,
} from '../src/utils/entertainmentStorage';

async function run(): Promise<void> {
  console.log('Verifying Entertainment & Fun Tools Suite...');

  // 1. Registry completeness & preserved LifeHub categories
  const allIds = TOOLS.map((t) => t.id);
  assert.equal(new Set(allIds).size, allIds.length, 'Every tool ID must be unique');

  const entCat = getCategoryById('entertainment');
  assert.ok(entCat && entCat.name === 'Entertainment & Fun', 'Category must be named Entertainment & Fun');

  const entTools = TOOLS.filter((t) => t.category === 'entertainment');
  const expected11 = [
    'riddles',
    'brain-teasers',
    'fun-quizzes',
    'daily-jokes',
    'trivia-games',
    'random-name-picker',
    'spin-the-wheel',
    'word-games',
    'memory-games',
    'puzzle-games',
    'free-wallpapers',
  ] as const;

  assert.equal(entTools.length, 11, `Expected 11 entertainment tools, got ${entTools.length}`);
  for (const id of expected11) {
    assert.ok(entTools.find((t) => t.id === id), `Missing entertainment tool: ${id}`);
  }

  assert.equal(
    getToolById('riddles-brain-teasers')?.id,
    'riddles',
    'Legacy riddles-brain-teasers alias must resolve to riddles'
  );

  // Sibling categories preserved strictly
  assert.equal(TOOLS.filter((t) => t.category === 'image').length, 17, 'Image tools preserved (17)');
  assert.equal(TOOLS.filter((t) => t.category === 'pdf').length, 16, 'PDF tools preserved (16)');
  assert.equal(TOOLS.filter((t) => t.category === 'design').length, 15, 'Design tools preserved (15)');
  assert.equal(TOOLS.filter((t) => t.category === 'writing').length, 13, 'Writing tools preserved (13)');
  assert.equal(TOOLS.filter((t) => t.category === 'business').length, 14, 'Business tools preserved (14)');
  assert.equal(TOOLS.filter((t) => t.category === 'study').length, 12, 'Study tools preserved (12)');
  assert.equal(TOOLS.filter((t) => t.category === 'everyday').length, 12, 'Everyday tools preserved (12)');

  // 2. Daily rotation determinism & streak logic
  const dayA = getDailyChallengeSet('2026-11-17');
  const dayARepeat = getDailyChallengeSet('2026-11-17');
  const dayB = getDailyChallengeSet('2026-11-18');
  assert.equal(dayA.riddle.id, dayARepeat.riddle.id, 'Daily challenge set must be deterministic for same date');
  assert.equal(dayA.dailyTrivia.length, 5, 'Daily trivia should pick 5 unique questions');
  assert.equal(new Set(dayA.dailyTrivia.map((q) => q.id)).size, 5, 'Daily trivia questions must be unique');
  assert.ok(
    dayA.riddle.id !== dayB.riddle.id || dayA.joke.id !== dayB.joke.id || dayA.wordChallenge.word !== dayB.wordChallenge.word,
    'Adjacent dates should rotate daily content'
  );

  assert.equal(computeNextDailyStreak('', 0, '2026-11-17'), 1);
  assert.equal(computeNextDailyStreak('2026-11-17', 3, '2026-11-17'), 3);
  assert.equal(computeNextDailyStreak('2026-11-16', 3, '2026-11-17'), 4);
  assert.equal(computeNextDailyStreak('2026-11-14', 5, '2026-11-17'), 1);

  // 3. Sliding Puzzle parity & solvability across 3x3, 4x4, 5x5
  for (const size of [3, 4, 5]) {
    for (let trial = 0; trial < 10; trial += 1) {
      const board = generateSolvableSlidingBoard(size);
      assert.equal(board.length, size * size);
      assert.equal(isSlidingBoardSolvable(board, size), true, `Generated ${size}x${size} board must be solvable`);
      assert.equal(isSlidingBoardSolved(board), false, `Generated ${size}x${size} board must not start already solved`);
    }
  }
  const solved3x3 = [1, 2, 3, 4, 5, 6, 7, 8, 0];
  assert.equal(isSlidingBoardSolved(solved3x3), true);
  const oneMoveAway = [1, 2, 3, 4, 5, 6, 7, 0, 8];
  const moved = moveSlidingTile(oneMoveAway, 8, 3);
  assert.ok(moved && isSlidingBoardSolved(moved), 'Sliding tile adjacent to blank must solve board');
  assert.equal(moveSlidingTile(oneMoveAway, 0, 3), null, 'Non-adjacent tile move must return null');

  // 4. Word Search board placement bounds & characters
  const wsWords = ['PLANET', 'ORBIT', 'GALAXY', 'STAR', 'COMET'];
  const wsBoard = generateWordSearchBoard(wsWords, 10, 42);
  assert.equal(wsBoard.size, 10);
  assert.equal(wsBoard.placements.length, wsWords.length, 'All words must be placed in 10x10 Word Search grid');
  for (const p of wsBoard.placements) {
    const reconstructed = p.cells.map((pos) => wsBoard.grid[pos.r][pos.c]).join('');
    assert.equal(reconstructed, p.word, `Word Search grid cells must spell ${p.word}`);
  }

  // 5. Word Guess duplicate-letter feedback
  const marks1 = evaluateWordGuess('ALLAY', 'LABEL');
  assert.deepEqual(marks1, ['present', 'present', 'present', 'absent', 'absent']);
  const marksDup = evaluateWordGuess('ALLOY', 'APPLE');
  assert.deepEqual(marksDup, ['correct', 'present', 'absent', 'absent', 'absent']);
  const marks2 = evaluateWordGuess('APPLE', 'APPLE');
  assert.deepEqual(marks2, ['correct', 'correct', 'correct', 'correct', 'correct']);
  assert.notEqual(scrambleWordDeterministic('PLANET', 1), 'PLANET');

  // 6. Word Chain validation
  const okChain = validateWordChainMove('TIGER', 'PLANET', ['PLANET']);
  assert.equal(okChain.ok, true, 'TIGER starts with T after PLANET');
  const badStart = validateWordChainMove('APPLE', 'PLANET', ['PLANET']);
  assert.equal(badStart.ok, false, 'APPLE does not start with T');
  const duplicateChain = validateWordChainMove('TALENT', 'PLANET', ['PLANET', 'TALENT']);
  assert.equal(duplicateChain.ok, false, 'Repeated words must be rejected');

  // 7. Random Name Picker & CSV/TXT import parser
  const imported = parseParticipantImportText('Name,Department\n"Alice, A",Sales\nBob,Eng\nCarol,Design');
  assert.deepEqual(imported, ['Alice, A', 'Bob', 'Carol']);
  const singleLineComma = parseParticipantImportText('Liam, Maya, Noah, Priya');
  assert.deepEqual(singleLineComma, ['Liam', 'Maya', 'Noah', 'Priya']);

  const draw = pickRandomNames(['Liam', 'Maya', 'Noah', 'Priya'], 2, true);
  assert.equal(draw.winners.length, 2);
  assert.equal(draw.remaining.length, 2);
  assert.equal(new Set([...draw.winners, ...draw.remaining]).size, 4);

  // 8. Spin the Wheel angle targeting math
  const testSlices = [
    { id: 's1', label: 'Pizza', color: '#2563eb' },
    { id: 's2', label: 'Sushi', color: '#059669' },
    { id: 's3', label: 'Tacos', color: '#d97706' },
    { id: 's4', label: 'Pasta', color: '#dc2626' },
    { id: 's5', label: 'Salad', color: '#7c3aed' },
  ];
  for (let i = 0; i < 20; i += 1) {
    const startAngle = i * 47;
    const res = computeWheelSpinTarget(testSlices, startAngle);
    assert.ok(res.nextRotationDeg > startAngle + 360 * 4);
    const resolved = resolveSliceIndexFromRotation(testSlices.length, res.nextRotationDeg);
    assert.equal(resolved, res.winnerIndex, 'Resolved landing slice must match selected winnerIndex');
  }

  // 9. Badges & Firestore payload sanitization
  const earned = getEarnedBadgeIds({
    ...defaultEntertainmentProgress(),
    totalScore: 600,
    riddlesSolved: 5,
    teasersSolved: 3,
    quizzesCompleted: 1,
    triviaBestScore: 550,
    wordBestScore: 220,
    memoryBestLevel: 5,
    puzzlesSolved: 3,
    dailyStreak: 4,
  });
  assert.ok(earned.includes('first_spark'));
  assert.ok(earned.includes('riddle_master'));
  assert.ok(earned.includes('trivia_ace'));
  assert.ok(earned.includes('word_smith'));
  assert.ok(earned.includes('memory_hawk'));
  assert.ok(earned.includes('puzzle_solver'));
  assert.ok(earned.includes('daily_streaker'));

  assert.equal(sanitizeLeaderboardDisplayName('alex@example.com'), 'alex');

  const progressPayload = buildFirestoreEntertainmentProgressPayload({
    ...defaultEntertainmentProgress(),
    totalScore: 999999999,
    riddlesSolved: -5,
    lastDailyDate: 'invalid-date',
    completedDailyKeys: ['2026-11-17:riddle', '2026-11-17:riddle'],
  });
  assert.equal(progressPayload.totalScore, 999999999 > 10000000 ? 10000000 : progressPayload.totalScore);
  assert.equal(progressPayload.riddlesSolved, 0);
  assert.equal(progressPayload.lastDailyDate, '');
  assert.deepEqual(progressPayload.completedDailyKeys, ['2026-11-17:riddle']);

  const wheelPayload = buildFirestoreEntertainmentWheelPayload({
    title: '  Friday Lunch  ',
    slices: [{ id: '1', label: 'Solo', color: 'badcolor' }],
  });
  assert.equal(wheelPayload.title, 'Friday Lunch');
  assert.equal(wheelPayload.slices.length, 2, 'Custom wheel payload enforces minimum 2 slices');
  assert.ok(/^#[0-9a-fA-F]{3,8}$/.test(wheelPayload.slices[0].color));

  const lbPayload = buildFirestoreTriviaLeaderboardPayload({
    displayName: 'maya@lifehub.app',
    difficulty: 'Hard',
    score: 840,
    accuracyPercent: 90,
    questionsCount: 10,
  });
  assert.equal(lbPayload.displayName, 'maya');
  assert.equal(lbPayload.difficulty, 'Hard');
  assert.equal(lbPayload.score, 840);

  console.log('All Entertainment & Fun verification assertions passed!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
