import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { TOOLS, getToolById } from '../src/tools/registry';
import { VOCABULARY_BANK, getDailyVocabularyChallengeWords } from '../src/tools/vocabularyBank';
import {
  analyzeGrammarLocal,
  analyzeWordStats,
  chunkTextForTranslation,
  continueStoryLocal,
  detectLikelyLanguageLocal,
  formatTextAction,
  generateCaptionsLocal,
  generateCoverLetterLocal,
  generateEmailLocal,
  generateFormalLetterLocal,
  generateHashtagsLocal,
  generateStoryLocal,
  rewriteTextLocal,
  summarizeTextLocal,
  TRANSLATION_LANGUAGES,
} from '../src/utils/writingEngines';
import {
  buildFirestoreVocabStatePayload,
  buildFirestoreWritingDocPayload,
  defaultWritingVocabProgress,
  generatePdfBytesFromText,
} from '../src/utils/writingStorage';
import type {
  CaptionStyle,
  LetterCategory,
  RewriteStyle,
  StoryGenre,
} from '../src/types/writing';

async function run(): Promise<void> {
  console.log('Verifying Writing & Language Tools Suite...');

  // 1. Registry completeness & preserved LifeHub categories
  const ids = TOOLS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'Every tool ID must be unique');

  const writingTools = TOOLS.filter((t) => t.category === 'writing');
  const expected13 = [
    'text-formatter',
    'word-counter',
    'grammar-checker',
    'paragraph-summarizer',
    'caption-generator',
    'hashtag-generator',
    'professional-email-generator',
    'cover-letter-maker',
    'story-writer',
    'letter-generator',
    'text-translator',
    'sentence-rewriter',
    'vocabulary-builder',
  ] as const;

  assert.equal(writingTools.length, 13, `Expected 13 writing tools, got ${writingTools.length}`);
  for (const id of expected13) {
    assert.ok(writingTools.find((t) => t.id === id), `Missing writing tool: ${id}`);
  }
  assert.equal(
    getToolById('email-caption-builder')?.id,
    'professional-email-generator',
    'Legacy email-caption-builder alias must resolve'
  );

  // Preserved sibling category counts
  assert.equal(TOOLS.filter((t) => t.category === 'image').length, 17, 'Image tools count preserved (17)');
  assert.equal(TOOLS.filter((t) => t.category === 'pdf').length, 16, 'PDF tools count preserved (16)');
  assert.equal(TOOLS.filter((t) => t.category === 'design').length, 15, 'Design tools count preserved (15)');
  assert.equal(TOOLS.filter((t) => t.category === 'business').length, 14, 'Business tools count preserved (14)');

  // 2. Text Formatter
  assert.equal(formatTextAction('hello world', 'uppercase'), 'HELLO WORLD');
  assert.equal(formatTextAction('HELLO', 'lowercase'), 'hello');
  assert.equal(formatTextAction('the art of war', 'title-case'), 'The Art of War');
  assert.equal(formatTextAction('i need help.   next step', 'sentence-case'), 'I need help.   Next step');
  assert.equal(formatTextAction('a   b  \n  c', 'remove-extra-spaces'), 'a b\nc');
  assert.equal(formatTextAction('one\none\ntwo', 'remove-duplicate-lines'), 'one\ntwo');
  assert.equal(formatTextAction('line one\nline two', 'remove-line-breaks'), 'line one line two');
  assert.ok(formatTextAction('First. Second.', 'add-line-breaks').includes('\n\n'));

  // 3. Word Counter
  const wc = analyzeWordStats('Hello world.\n\nSecond paragraph with reading words.');
  assert.equal(wc.words, 7);
  assert.equal(wc.paragraphs, 2);
  assert.equal(wc.sentences, 2);
  assert.ok(wc.charsWithSpaces > wc.charsWithoutSpaces);
  assert.ok(wc.readingSeconds > 0 && wc.speakingSeconds > 0);

  // 4. Grammar Checker (US vs UK + typos + offsets)
  const usIssues = analyzeGrammarLocal('i recieve alot of emails , and my favourite colour is blue', 'en-US');
  assert.ok(usIssues.some((s) => s.replacement === 'I'), 'Should detect lowercase i');
  assert.ok(usIssues.some((s) => s.replacement === 'receive'), 'Should detect recieve');
  assert.ok(usIssues.some((s) => s.replacement === 'a lot'), 'Should detect alot');
  assert.ok(usIssues.some((s) => s.replacement === 'color'), 'en-US should suggest color');
  const ukIssues = analyzeGrammarLocal('My favorite theater', 'en-GB');
  assert.ok(ukIssues.some((s) => s.replacement === 'favourite'));
  assert.ok(ukIssues.some((s) => s.replacement === 'theatre'));

  // 5. Paragraph Summarizer (extractive grounding)
  const sourcePara =
    'Teams save significant hours when documentation stays current. Weekly reviews identify shipping blockers early. Clear notes reduce repetitive follow-up messages across departments. Careful planning keeps product launches predictable.';
  const sum = summarizeTextLocal(sourcePara, 'short');
  assert.ok(sum.summaryText.length > 0 && sum.keyPoints.length >= 1);
  for (const kp of sum.keyPoints) {
    assert.ok(sourcePara.includes(kp), 'Extractive summary key point must exist verbatim in source text');
  }

  // 6. Caption Generator (all 6 styles + emojis toggle)
  const capStyles: CaptionStyle[] = [
    'funny',
    'romantic',
    'inspirational',
    'professional',
    'aesthetic',
    'motivational',
  ];
  for (const cs of capStyles) {
    const caps = generateCaptionsLocal({
      topic: 'launch day',
      platform: 'social',
      style: cs,
      length: 'medium',
      includeEmojis: false,
    });
    assert.ok(caps.length >= 3);
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(caps[0]), `No emojis expected when includeEmojis=false (${cs})`);
  }

  // 7. Hashtag Generator (Broad / Niche / Specific across 3 platforms)
  const tagsIg = generateHashtagsLocal('minimalist workspace design', 'instagram', 0);
  const tagsYt = generateHashtagsLocal('minimalist workspace design', 'youtube', 0);
  assert.ok(tagsIg.broad.length >= 5 && tagsIg.niche.length >= 5 && tagsIg.specific.length >= 5);
  assert.ok(tagsYt.specific.some((t) => t.startsWith('#')));

  // 8. Email Generator
  const email = generateEmailLocal({
    recipientRole: 'Director',
    recipientName: 'Morgan',
    senderName: 'Alex',
    purpose: 'Proposal Review',
    details: 'Attached is the Q3 proposal summary.',
    tone: 'formal',
  });
  assert.equal(email.subjects.length, 3);
  assert.ok(email.body.includes('Dear Morgan,') && email.body.includes('Alex'));

  // 9. Cover Letter (strict non-fabrication check)
  const minimalCover = generateCoverLetterLocal({
    fullName: 'Jordan Lee',
    email: 'j@example.com',
    phone: '',
    location: '',
    jobTitle: 'Analyst',
    company: 'Acme Corp',
    hiringManager: '',
    qualifications: '',
    skills: '',
    experience: '',
    style: 'concise',
    dateFormatted: '2026-11-16',
  });
  assert.ok(minimalCover.includes('Jordan Lee') && minimalCover.includes('Acme Corp'));
  assert.ok(!minimalCover.includes('MBA') && !minimalCover.includes('10 years'));

  // 10. Story Writer (8 genres + continue story)
  const genres: StoryGenre[] = [
    'romance',
    'adventure',
    'mystery',
    'fantasy',
    'comedy',
    'drama',
    'horror',
    'inspirational',
  ];
  for (const g of genres) {
    const st = generateStoryLocal({
      idea: 'a midnight letter',
      genre: g,
      length: 'long',
      style: 'Third Person Literary',
      protagonist: 'Elena',
    });
    assert.ok(st.outline.includes('Act I') && st.story.includes('Chapter 3'));
    const cont = continueStoryLocal(st.story, g, 'Elena');
    assert.ok(cont.length > st.story.length);
  }

  // 11. Letter Generator (all 10 categories)
  const letterCats: LetterCategory[] = [
    'formal-request',
    'apology',
    'complaint',
    'invitation',
    'thank-you',
    'resignation',
    'permission',
    'recommendation',
    'personal',
    'business',
  ];
  for (const lc of letterCats) {
    const lt = generateFormalLetterLocal({
      category: lc,
      senderName: 'Alex',
      recipientName: 'Sam',
      organization: 'Studio',
      subject: 'Notice',
      detailPrimary: 'the requested adjustment',
      detailSecondary: 'Thank you.',
      dateFormatted: '2026-11-16',
    });
    assert.ok(lt.includes('Dear Sam,') && lt.includes('Alex'));
  }

  // 12. Translator registry, detection, chunking
  assert.ok(TRANSLATION_LANGUAGES.length >= 27, 'Must include 27+ translation languages');
  assert.equal(detectLikelyLanguageLocal('Habari asante rafiki').code, 'sw');
  assert.equal(detectLikelyLanguageLocal('Bonjour merci beaucoup').code, 'fr');
  assert.equal(detectLikelyLanguageLocal('مرحبا بكم في').code, 'ar');
  const luganda = TRANSLATION_LANGUAGES.find((l) => l.code === 'lg');
  assert.equal(luganda?.myMemorySupported, false, 'Luganda must honestly flag MyMemory limitation');
  const chunks = chunkTextForTranslation('Sentence one. '.repeat(60), 400);
  assert.ok(chunks.length >= 2 && chunks.every((c) => c.length <= 400));

  // 13. Sentence Rewriter (6 styles + 3 lengths)
  const rewriteStyles: RewriteStyle[] = [
    'simple',
    'professional',
    'formal',
    'friendly',
    'academic',
    'creative',
  ];
  for (const rs of rewriteStyles) {
    const rw = rewriteTextLocal('We need to utilize good methods to verify results.', rs, 'balanced');
    assert.ok(rw.length > 10);
  }

  // 14. Vocabulary Builder (90 words = 30 + 30 + 30 + daily 5-word set)
  assert.equal(VOCABULARY_BANK.length, 90);
  assert.equal(VOCABULARY_BANK.filter((w) => w.level === 'beginner').length, 30);
  assert.equal(VOCABULARY_BANK.filter((w) => w.level === 'intermediate').length, 30);
  assert.equal(VOCABULARY_BANK.filter((w) => w.level === 'advanced').length, 30);
  const daily = getDailyVocabularyChallengeWords('2026-11-16');
  assert.equal(daily.length, 5);

  // 15. PDF Generation & Firestore Payload Bounds
  const pdfBytes = await generatePdfBytesFromText(
    'Writing Test — Quote “Hello”',
    'Line 1 — with en-dash and bullet • item.',
    '2026-11-16'
  );
  const loadedPdf = await PDFDocument.load(pdfBytes);
  assert.equal(loadedPdf.getPageCount(), 1);

  const fsDoc = buildFirestoreWritingDocPayload({
    id: 'doc-1',
    title: 'X'.repeat(200),
    folder: 'F'.repeat(80),
    toolId: 'story-writer',
    content: 'Hello world',
    wordCount: 2,
    charCount: 11,
    favorite: true,
    createdAt: 1,
    updatedAt: 2,
  });
  assert.ok(fsDoc.title.length <= 120 && fsDoc.folder.length <= 50 && fsDoc.content.length <= 250000);

  const fsVocab = buildFirestoreVocabStatePayload(defaultWritingVocabProgress());
  assert.ok(Array.isArray(fsVocab.favoriteWords) && Array.isArray(fsVocab.savedCaptions));

  console.log('ALL WRITING & LANGUAGE TOOL VERIFICATIONS PASSED ✅');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
