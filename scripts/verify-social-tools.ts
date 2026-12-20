import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { CATEGORIES, TOOLS, getCategoryById, getToolById } from '../src/tools/registry';
import {
  SOCIAL_PLATFORM_LIMITS,
  buildCalendarCsv,
  buildCalendarSummaryText,
  buildUsernameCheckLinks,
  computePostingConsistency,
  evaluatePlatformLimit,
  generateInstagramCaptions,
  generatePostIdeas,
  generateSocialBios,
  generateSocialHashtags,
  generateTikTokCaptions,
  generateUsernames,
  generateYouTubeDescription,
} from '../src/utils/socialEngines';
import {
  buildFirestoreSocialCalendarPayload,
  buildFirestoreSocialWorkspacePayload,
  generateSocialPdfBytes,
  sanitizeSocialCalendarPost,
  sanitizeSocialWorkspaceItem,
} from '../src/utils/socialStorage';
import type {
  InstagramCaptionStyle,
  PostIdeaPillar,
  SocialBioStyle,
  SocialCalendarPost,
  TikTokCaptionStyle,
  UsernameStyle,
} from '../src/types/social';

async function run(): Promise<void> {
  console.log('Verifying Social Media Tools Suite...');

  // 1. Registry completeness & preserved LifeHub categories
  const ids = TOOLS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'Every tool ID must be unique');
  assert.ok(CATEGORIES.length >= 9, `Expected at least 9 categories, got ${CATEGORIES.length}`);
  assert.ok(getCategoryById('social'), 'Missing social category definition');

  const socialTools = TOOLS.filter((t) => t.category === 'social');
  const expected8 = [
    'instagram-caption-generator',
    'tiktok-caption-generator',
    'youtube-description-generator',
    'social-hashtag-generator',
    'social-bio-generator',
    'username-generator',
    'post-idea-generator',
    'content-calendar-maker',
  ] as const;

  assert.equal(socialTools.length, 8, `Expected 8 social tools, got ${socialTools.length}`);
  for (const id of expected8) {
    assert.ok(getToolById(id), `Missing social tool: ${id}`);
  }

  // Preserved sibling category counts
  assert.equal(TOOLS.filter((t) => t.category === 'image').length, 17, 'Image tools count preserved (17)');
  assert.equal(TOOLS.filter((t) => t.category === 'pdf').length, 16, 'PDF tools count preserved (16)');
  assert.equal(TOOLS.filter((t) => t.category === 'design').length, 15, 'Design tools count preserved (15)');
  assert.equal(TOOLS.filter((t) => t.category === 'writing').length, 13, 'Writing tools count preserved (13)');
  assert.equal(TOOLS.filter((t) => t.category === 'business').length, 14, 'Business tools count preserved (14)');
  assert.equal(TOOLS.filter((t) => t.category === 'study').length, 12, 'Study tools count preserved (12)');
  assert.equal(TOOLS.filter((t) => t.category === 'everyday').length, 12, 'Everyday tools count preserved (12)');
  assert.equal(TOOLS.filter((t) => t.category === 'entertainment').length, 11, 'Entertainment tools count preserved (11)');

  // 2. Instagram Caption Generator (7 styles, emojis, CTA, 2,200 limit check)
  const igStyles: InstagramCaptionStyle[] = [
    'short',
    'long',
    'funny',
    'inspirational',
    'professional',
    'romantic',
    'aesthetic',
  ];
  for (const style of igStyles) {
    const resNoEmoji = generateInstagramCaptions({
      topic: 'morning studio workflow',
      style,
      includeEmojis: false,
      includeCta: true,
      ctaText: 'Save this post for later.',
      seed: 0,
    });
    assert.ok(resNoEmoji.length >= 4, `Expected >=4 captions for ${style}`);
    assert.ok(resNoEmoji[0].text.includes('Save this post for later.'));
    assert.ok(
      !/[\u{1F300}-\u{1FAFF}]/u.test(resNoEmoji[0].text),
      `No emoji expected when includeEmojis=false (${style})`
    );
    const limit = evaluatePlatformLimit(resNoEmoji[0].text, 'instagramCaption');
    assert.equal(limit.maxChars, 2200);
    assert.equal(limit.overLimit, false);
  }

  // 3. TikTok Caption Generator (5 styles + clickable hashtags)
  const ttStyles: TikTokCaptionStyle[] = [
    'funny',
    'trendy',
    'educational',
    'promotional',
    'storytelling',
  ];
  for (const style of ttStyles) {
    const tt = generateTikTokCaptions({
      topic: 'desk cable organization',
      style,
      includeEmojis: true,
      ctaText: 'Follow for part 2!',
      seed: 1,
    });
    assert.ok(tt.captions.length >= 4);
    assert.ok(tt.captions[0].text.includes('Follow for part 2!'));
    assert.ok(tt.suggestedHashtags.length >= 4 && tt.suggestedHashtags.every((h) => h.startsWith('#')));
  }

  // 4. YouTube Description Generator (short & detailed <= 5000 chars)
  const ytShort = generateYouTubeDescription({
    title: 'Desk Setup Tour',
    topic: 'Minimalist audio and lighting setup',
    channelName: 'StudioNotes',
    timestamps: '00:00 Intro\n01:30 Lighting',
    links: 'https://example.com/gear',
    cta: 'Subscribe for weekly builds.',
    mode: 'short',
  });
  assert.ok(ytShort.includes('Desk Setup Tour') && ytShort.includes('01:30 Lighting'));
  assert.ok(ytShort.length <= 5000);

  const ytDetailed = generateYouTubeDescription({
    title: 'Desk Setup Tour',
    topic: 'Minimalist audio and lighting setup',
    channelName: 'StudioNotes',
    mode: 'detailed',
  });
  assert.ok(ytDetailed.includes('TIMESTAMPS') && ytDetailed.includes('StudioNotes'));
  assert.ok(evaluatePlatformLimit(ytDetailed, 'youtubeDescription').maxChars === 5000);

  // 5. Social Hashtag Generator (Broad / Niche / Specific, 3 platforms, honest)
  for (const platform of ['Instagram', 'TikTok', 'YouTube'] as const) {
    const h = generateSocialHashtags({
      topic: 'specialty coffee roasting',
      platform,
      seed: 0,
    });
    assert.ok(h.broad.length >= 6 && h.niche.length >= 6 && h.specific.length >= 6);
    assert.ok(h.recommendedMix.length >= 4);
    assert.ok(
      [...h.broad, ...h.niche, ...h.specific].every((tag) => /^#[a-z0-9_]+$/i.test(tag)),
      `Invalid hashtag format in ${platform}`
    );
  }

  // 6. Social Media Bio Generator (6 styles + strict maxChars limits)
  const bioStyles: SocialBioStyle[] = [
    'professional',
    'creative',
    'funny',
    'aesthetic',
    'minimalist',
    'business',
  ];
  const bioLimits = [
    SOCIAL_PLATFORM_LIMITS.tiktokBio.maxChars,
    SOCIAL_PLATFORM_LIMITS.facebookBio.maxChars,
    SOCIAL_PLATFORM_LIMITS.instagramBio.maxChars,
    SOCIAL_PLATFORM_LIMITS.twitterBio.maxChars,
    SOCIAL_PLATFORM_LIMITS.linkedinBio.maxChars,
    SOCIAL_PLATFORM_LIMITS.youtubeBio.maxChars,
  ];
  assert.deepEqual(bioLimits, [80, 101, 150, 160, 220, 1000]);

  for (const style of bioStyles) {
    for (const maxChars of bioLimits) {
      const bios = generateSocialBios({
        name: 'Maya Patel',
        profession: 'Product Designer',
        interests: 'typography, cycling, architecture',
        business: 'Patel Creative Lab',
        personality: 'curious and direct',
        style,
        maxChars,
        seed: 0,
      });
      assert.ok(bios.length >= 4);
      for (const b of bios) {
        assert.ok(b.text.length <= maxChars, `Bio exceeded maxChars=${maxChars}: ${b.text.length}`);
        assert.equal(b.overLimit, false);
      }
    }
  }

  // 7. Username Generator (6 styles, modifiers, honest manual check links)
  const usernameStyles: UsernameStyle[] = [
    'short',
    'aesthetic',
    'professional',
    'creative',
    'business',
    'catchy',
  ];
  for (const style of usernameStyles) {
    const handles = generateUsernames({
      name: 'Maya Patel',
      keyword: 'pixel',
      niche: 'design',
      style,
      includeDots: true,
      includeUnderscores: true,
      includeNumbers: true,
      seed: 0,
    });
    assert.ok(handles.length >= 10);
    assert.ok(handles.every((h) => /^[a-z0-9._]{3,28}$/.test(h.handle)));
  }
  const checkLinks = buildUsernameCheckLinks('@mayastudio');
  assert.equal(checkLinks.length, 5);
  assert.ok(checkLinks.every((l) => l.url.startsWith('https://') && l.url.includes('mayastudio')));

  // 8. Post Idea Generator (all 6 pillars + calendar platforms)
  const pillars: Array<PostIdeaPillar | 'all'> = [
    'all',
    'educational',
    'entertaining',
    'promotional',
    'inspirational',
    'storytelling',
    'engagement',
  ];
  for (const pillar of pillars) {
    const ideas = generatePostIdeas({
      platform: 'Instagram',
      niche: 'home photography',
      audience: 'beginner creators',
      pillar,
      seed: 0,
    });
    assert.ok(ideas.length >= 1);
    for (const idea of ideas) {
      assert.ok(idea.title && idea.hook && idea.description && idea.callToAction);
      assert.equal(idea.sourceEngine, 'template-engine');
    }
  }

  // 9. Content Calendar CSV, Summary, Consistency Stats, PDF, Firestore Sanitization
  const samplePosts: SocialCalendarPost[] = [
    sanitizeSocialCalendarPost({
      id: 'p1',
      title: 'Monday Reel, "Coffee" Hook',
      description: 'Quick 30s tutorial',
      platform: 'Instagram',
      contentType: 'Reel / Short',
      dateKey: '2026-11-16',
      time: '09:00',
      status: 'published',
      folder: 'Campaigns',
      notes: 'Add subtitles',
    }),
    sanitizeSocialCalendarPost({
      id: 'p2',
      title: 'Tuesday Breakdown',
      description: 'Checklist carousel',
      platform: 'Instagram',
      contentType: 'Carousel',
      dateKey: '2026-11-17',
      time: '11:30',
      status: 'scheduled',
      folder: 'Instagram',
      notes: '',
    }),
    sanitizeSocialCalendarPost({
      id: 'p3',
      title: 'Wednesday Draft',
      description: 'Video script outline',
      platform: 'YouTube',
      contentType: 'Video',
      dateKey: '2026-11-18',
      time: '15:00',
      status: 'draft',
      folder: 'YouTube',
      notes: '',
    }),
  ];

  const stats = computePostingConsistency(samplePosts, '2026-11-18');
  assert.equal(stats.total, 3);
  assert.equal(stats.publishedCount, 1);
  assert.equal(stats.scheduledCount, 1);
  assert.equal(stats.draftCount, 1);
  assert.equal(stats.thisWeekCount, 3);
  assert.equal(stats.longestStreakDays, 3);
  assert.equal(stats.topPlatform, 'Instagram');

  const csv = buildCalendarCsv(samplePosts);
  assert.ok(csv.startsWith('Date,Time,Platform,Format,Status,Title,Folder,Description,Notes'));
  assert.ok(csv.includes('"Monday Reel, ""Coffee"" Hook"'), 'CSV must RFC-4180 quote commas & quotes');

  const summary = buildCalendarSummaryText(samplePosts, 'November 2026');
  assert.ok(summary.includes('[2026-11-16 09:00]'));

  const pdfBytes = await generateSocialPdfBytes(
    'Social Schedule — “Autumn Launch” ✨',
    `${summary}\n\nEmoji check: 🚀🔥💡`,
    'Generated 2026-11-17'
  );
  const loadedPdf = await PDFDocument.load(pdfBytes);
  assert.ok(loadedPdf.getPageCount() >= 1);

  const fsWorkspace = buildFirestoreSocialWorkspacePayload(
    sanitizeSocialWorkspaceItem({
      id: 'w1',
      kind: 'caption',
      platform: 'Instagram',
      toolId: 'instagram-caption-generator',
      title: 'T'.repeat(200),
      folder: 'F'.repeat(90),
      content: 'C'.repeat(25000),
      tags: Array.from({ length: 40 }, (_, i) => `tag${i}`),
      favorite: true,
    })
  );
  assert.ok(fsWorkspace.title.length <= 120);
  assert.ok(fsWorkspace.folder.length <= 50);
  assert.ok(fsWorkspace.content.length <= 20000);
  assert.ok(fsWorkspace.tags.length <= 30);

  const fsCal = buildFirestoreSocialCalendarPayload(
    sanitizeSocialCalendarPost({
      id: 'c1',
      title: 'X'.repeat(200),
      dateKey: 'bad-date',
      time: '99:99',
      description: 'D'.repeat(4000),
      notes: 'N'.repeat(1000),
    })
  );
  assert.ok(fsCal.title.length <= 120);
  assert.match(fsCal.dateKey, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(fsCal.time, /^[0-2]\d:[0-5]\d$/);
  assert.ok(fsCal.description.length <= 2500);
  assert.ok(fsCal.notes.length <= 500);

  console.log('ALL SOCIAL MEDIA TOOL VERIFICATIONS PASSED ✅');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
