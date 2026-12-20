import assert from 'node:assert/strict';
import { TOOLS, getCategoryById, getToolById } from '../src/tools/registry';
import {
  CURATED_STUDY_FLASHCARD_DECKS,
  DAILY_CHALLENGE_POOL,
  ENGLISH_LESSONS,
  GRAMMAR_QUESTIONS,
  MATH_PRACTICE_BANK,
  READING_PASSAGES,
  SAMPLE_STUDY_QUIZZES,
  SPELLING_PRACTICE_BANK,
  STUDY_VOCABULARY_BANK,
} from '../src/tools/studyContentBank';
import {
  computeEarnedAchievements,
  computeExamCountdownParts,
  decodeShareableQuiz,
  encodeShareableQuiz,
  evaluateMathExpression,
  getLocalDateKey,
  getYesterdayDateKey,
  selectDailyChallengesForDate,
  solveFractionOperation,
  solveGeometryShape,
  solveLinearEquation,
  solveRatioSplit,
} from '../src/utils/studyEngines';
import {
  buildFirestoreCustomQuizPayload,
  buildFirestoreExamPayload,
  buildFirestoreStudyPlanPayload,
  buildFirestoreStudyProgressPayload,
  buildFirestoreTimetablePayload,
  defaultStudyProgress,
} from '../src/utils/studyStorage';

async function run(): Promise<void> {
  console.log('Verifying Education & Study Tools Suite...');

  // 1. Registry completeness & preserved LifeHub categories
  const ids = TOOLS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'Every tool ID must be unique');

  const studyCat = getCategoryById('study');
  assert.ok(studyCat && studyCat.name === 'Education & Study Tools', 'Category must be named Education & Study Tools');

  const studyTools = TOOLS.filter((t) => t.category === 'study');
  const expected12 = [
    'english-learning-centre',
    'english-vocab-grammar',
    'math-calculator',
    'flashcards',
    'quiz-maker',
    'daily-learning-challenges',
    'timetable-maker',
    'study-planner',
    'exam-countdown',
    'vocabulary-trainer',
    'spelling-practice',
    'reading-practice',
  ] as const;

  assert.equal(studyTools.length, 12, `Expected 12 study tools, got ${studyTools.length}`);
  for (const id of expected12) {
    assert.ok(studyTools.find((t) => t.id === id), `Missing study tool: ${id}`);
  }
  assert.equal(
    getToolById('study-quizzes')?.id,
    'quiz-maker',
    'Legacy study-quizzes alias must resolve to quiz-maker'
  );

  // Preserved sibling category counts
  assert.equal(TOOLS.filter((t) => t.category === 'image').length, 17, 'Image tools preserved (17)');
  assert.equal(TOOLS.filter((t) => t.category === 'pdf').length, 16, 'PDF tools preserved (16)');
  assert.equal(TOOLS.filter((t) => t.category === 'design').length, 15, 'Design tools preserved (15)');
  assert.equal(TOOLS.filter((t) => t.category === 'writing').length, 13, 'Writing tools preserved (13)');
  assert.equal(TOOLS.filter((t) => t.category === 'business').length, 14, 'Business tools preserved (14)');

  // 2. English Learning Centre, Grammar Exercises, Reading Practice, Vocab & Spelling Banks
  assert.ok(ENGLISH_LESSONS.length >= 12, 'Should provide 12 structured English lessons');
  assert.ok(ENGLISH_LESSONS.some((l) => l.level === 'Beginner'));
  assert.ok(ENGLISH_LESSONS.some((l) => l.level === 'Intermediate'));
  assert.ok(ENGLISH_LESSONS.some((l) => l.level === 'Advanced'));
  for (const lesson of ENGLISH_LESSONS) {
    assert.ok(lesson.explanation.length >= 2 && lesson.examples.length >= 2);
    assert.ok(lesson.exercises.length >= 3);
    assert.ok(lesson.writingPrompt.length > 0 && lesson.writingModel.length > 0);
  }

  const requiredGrammarTopics = [
    'Nouns',
    'Pronouns',
    'Verbs',
    'Adjectives',
    'Adverbs',
    'Prepositions',
    'Conjunctions',
    'Articles',
    'Sentence structure',
    'Punctuation',
    'Tenses',
    'Active & passive voice',
    'Direct & indirect speech',
    'Subject-verb agreement',
  ];
  for (const topic of requiredGrammarTopics) {
    assert.ok(
      GRAMMAR_QUESTIONS.some((q) => q.topic === topic),
      `Missing grammar topic coverage: ${topic}`
    );
  }

  assert.ok(READING_PASSAGES.length >= 4);
  for (const genre of [
    'Short Stories',
    'Educational Articles',
    'Everyday Conversations',
    'Professional Passages',
  ]) {
    assert.ok(READING_PASSAGES.some((p) => p.genre === genre), `Missing reading genre: ${genre}`);
  }
  assert.ok(STUDY_VOCABULARY_BANK.length >= 24);
  assert.ok(STUDY_VOCABULARY_BANK.some((v) => v.ukVariant && v.usVariant));
  assert.ok(SPELLING_PRACTICE_BANK.length >= 18);
  assert.ok(SPELLING_PRACTICE_BANK.some((s) => s.ukVariant && s.usVariant));
  assert.ok(CURATED_STUDY_FLASHCARD_DECKS.length === 3);

  // 3. Safe Math Engine & Step-by-Step Solvers
  assert.equal(evaluateMathExpression('2 + 3 * 4').value, 14);
  assert.equal(evaluateMathExpression('sqrt(144) + sin(30) * 10').value, 17);
  assert.equal(evaluateMathExpression('2^5').value, 32);
  assert.equal(evaluateMathExpression('10 / 0').ok, false);
  assert.equal(evaluateMathExpression('sqrt(-9)').ok, false);
  assert.equal(evaluateMathExpression('alert(1)').ok, false);

  const frac = solveFractionOperation(1, 3, '+', 1, 6);
  assert.ok(frac.result.startsWith('1/2'), `Expected 1/2, got ${frac.result}`);
  assert.ok(frac.steps.length >= 3);

  const alg = solveLinearEquation(4, -7, 21);
  assert.equal(alg.result, 'x = 7');

  const ratio = solveRatioSplit(3, 5, 120);
  assert.ok(ratio.result.includes('45') && ratio.result.includes('75'));

  const cyl = solveGeometryShape('cylinder', 3, 5, 0);
  assert.ok(!cyl.error && cyl.steps.length === 2);
  assert.ok(MATH_PRACTICE_BANK.length >= 8);

  // 4. Quiz Maker & Share Token Round-Trip
  assert.equal(SAMPLE_STUDY_QUIZZES.length, 6);
  const sampleQuiz = SAMPLE_STUDY_QUIZZES[0];
  const token = encodeShareableQuiz(sampleQuiz);
  const decoded = decodeShareableQuiz(token);
  assert.ok(decoded, 'Decoded shared quiz must not be null');
  assert.equal(decoded?.title, sampleQuiz.title);
  assert.equal(decoded?.questions.length, sampleQuiz.questions.length);
  assert.equal(decodeShareableQuiz('not-valid-base64!!!'), null);

  // 5. Daily Challenges Determinism & Honest Initial Zero Progress
  const today = getLocalDateKey(new Date('2026-06-15T12:00:00Z'));
  const yesterday = getYesterdayDateKey(new Date('2026-06-15T12:00:00Z'));
  assert.equal(today, '2026-06-15');
  assert.equal(yesterday, '2026-06-14');

  const setA = selectDailyChallengesForDate(DAILY_CHALLENGE_POOL, '2026-06-15');
  const setB = selectDailyChallengesForDate(DAILY_CHALLENGE_POOL, '2026-06-15');
  assert.equal(setA.length, 7, 'Must select all 7 challenge subjects');
  assert.deepEqual(
    setA.map((x) => x.id),
    setB.map((x) => x.id),
    'Daily selection must be deterministic for the same local date key'
  );

  const zeroProgress = defaultStudyProgress();
  assert.equal(zeroProgress.dailyPoints, 0);
  assert.equal(zeroProgress.dailyStreak, 0);
  assert.equal(zeroProgress.studyMinutesTotal, 0);
  const initialAchievements = computeEarnedAchievements(zeroProgress);
  assert.ok(
    initialAchievements.every((a) => !a.unlocked),
    'New user achievements must all start locked (zero fake progress)'
  );

  const earnedAfterRealWork = computeEarnedAchievements({
    ...zeroProgress,
    completedLessonIds: ['eng-lesson-1'],
    dailyStreak: 3,
    studyMinutesTotal: 60,
  });
  assert.ok(earnedAfterRealWork.find((a) => a.id === 'first-lesson')?.unlocked);
  assert.ok(earnedAfterRealWork.find((a) => a.id === 'streak-3')?.unlocked);
  assert.ok(earnedAfterRealWork.find((a) => a.id === 'focus-hour')?.unlocked);

  // 6. Exam Countdown Calculator
  const baseMs = new Date('2026-06-01T10:00:00').getTime();
  const futureCd = computeExamCountdownParts('2026-06-03T12:30', baseMs);
  assert.equal(futureCd.valid, true);
  assert.equal(futureCd.isPast, false);
  assert.equal(futureCd.days, 2);
  assert.equal(futureCd.hours, 2);
  assert.equal(futureCd.minutes, 30);

  const pastCd = computeExamCountdownParts('2026-05-01T09:00', baseMs);
  assert.equal(pastCd.isPast, true);

  // 7. Firestore Payload Builders Sanity
  const pPayload = buildFirestoreStudyProgressPayload(zeroProgress);
  assert.equal(pPayload.dailyStreak, 0);
  const qPayload = buildFirestoreCustomQuizPayload(sampleQuiz);
  assert.ok(qPayload.questions.length === 3);
  const ttPayload = buildFirestoreTimetablePayload({
    id: 't1',
    subject: 'Physics',
    day: 'Tuesday',
    startTime: '17:30',
    durationMinutes: 60,
    priority: 'High',
    roomOrNote: 'Room 4',
    updatedAt: 1,
  });
  assert.equal(ttPayload.day, 'Tuesday');
  const spPayload = buildFirestoreStudyPlanPayload({
    id: 'p1',
    goalTitle: 'Revise Calculus',
    subject: 'Math',
    chapterTopic: 'Derivatives',
    dueDate: '2026-06-20',
    estimatedMinutes: 60,
    loggedMinutes: 25,
    completed: false,
    notes: 'Focus on chain rule',
    updatedAt: 1,
  });
  assert.equal(spPayload.loggedMinutes, 25);
  const exPayload = buildFirestoreExamPayload({
    id: 'e1',
    examName: 'Finals',
    subject: 'Biology',
    examDateTime: '2026-06-25T09:00',
    milestones: [{ id: 'm1', title: 'Cell Biology', done: true }],
    notes: 'Hall A',
    updatedAt: 1,
  });
  assert.equal(exPayload.milestones.length, 1);

  console.log('ALL STUDY TOOLS CHECKS PASSED!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
