import assert from 'node:assert/strict';
import { CATEGORIES, TOOLS, getCategoryById, getToolById } from '../src/tools/registry';
import {
  addDaysToIso,
  computeChecklistProgress,
  computeGoalProgress,
  computeHabitStats,
  computeProjectProgress,
  computeProjectsSummary,
  computeTodoStats,
  evaluateLetterInputs,
  formatChecklistText,
  formatDailyPlanText,
  formatMeetingMinutesText,
  generateApplicationLetter,
  generateProfessionalBios,
  getGoalStatusLabel,
  getWeekStartMondayIso,
  isHabitScheduledOnDate,
} from '../src/utils/careerEngines';
import {
  buildCareerCsvString,
  buildFirestoreCareerItemPayload,
  generateCareerPdfBytes,
  generateCvPdfBytes,
  packCareerEnvelope,
  sanitizeCareerEnvelope,
  unpackCareerRecords,
} from '../src/utils/careerStorage';
import type {
  ChecklistRecord,
  DailyPlanRecord,
  GoalRecord,
  HabitRecord,
  MeetingNotesRecord,
  ProjectRecord,
  ResumeDraft,
  TodoTaskItem,
} from '../src/types/career';

async function run(): Promise<void> {
  console.log('Verifying Career & Productivity Tools Suite...');

  // 1. Registry completeness & non-destructive sibling category preservation
  const ids = TOOLS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length, 'All tool IDs must be unique');
  assert.equal(CATEGORIES.length, 12, `Expected 12 categories, got ${CATEGORIES.length}`);
  assert.ok(getCategoryById('career'), 'Missing career category');

  const expectedCareerIds = [
    'career-cv-builder',
    'job-application-letter-maker',
    'professional-bio-generator',
    'to-do-list',
    'daily-planner',
    'goal-tracker',
    'meeting-notes-maker',
    'task-checklist-maker',
    'project-planner',
    'habit-tracker',
  ] as const;

  const careerTools = TOOLS.filter((t) => t.category === 'career');
  assert.equal(careerTools.length, 10, `Expected 10 career tools, got ${careerTools.length}`);
  for (const id of expectedCareerIds) {
    assert.ok(getToolById(id), `Missing career tool: ${id}`);
  }

  // Preserved sibling category counts (including 15 design tools w/ cv-resume-builder)
  assert.equal(TOOLS.filter((t) => t.category === 'image').length, 17, 'Image tools preserved');
  assert.equal(TOOLS.filter((t) => t.category === 'pdf').length, 16, 'PDF tools preserved');
  assert.equal(TOOLS.filter((t) => t.category === 'design').length, 15, 'Design tools preserved');
  assert.ok(getToolById('cv-resume-builder'), 'Preserved design CV builder');
  assert.equal(TOOLS.filter((t) => t.category === 'writing').length, 13, 'Writing tools preserved');
  assert.equal(TOOLS.filter((t) => t.category === 'business').length, 14, 'Business tools preserved');
  assert.equal(TOOLS.filter((t) => t.category === 'study').length, 12, 'Study tools preserved');
  assert.equal(TOOLS.filter((t) => t.category === 'everyday').length, 12, 'Everyday tools preserved');
  assert.equal(TOOLS.filter((t) => t.category === 'entertainment').length, 11, 'Entertainment preserved');
  assert.equal(TOOLS.filter((t) => t.category === 'social').length, 8, 'Social tools preserved');
  assert.equal(TOOLS.filter((t) => t.category === 'developer').length, 9, 'Developer tools preserved');

  // 2. CV & Resume Builder PDF generation across templates & new sections
  const sampleCv: ResumeDraft = {
    template: 'executive',
    fontFamily: 'serif',
    density: 'comfortable',
    accentHex: '#2563EB',
    pageFormat: 'a4',
    personal: {
      fullName: 'Ada Lovelace',
      headline: 'Senior Systems Engineer',
      email: 'ada@example.com',
      phone: '+44 20 7946 0958',
      location: 'London, UK',
      website: 'https://example.com',
      summary: 'Experienced engineer delivering reliable distributed platforms.',
    },
    experience: [
      {
        id: 'exp_1',
        role: 'Lead Architect',
        company: 'Analytical Systems Ltd',
        location: 'London',
        startDate: '2022',
        endDate: '',
        current: true,
        highlights: 'Designed fault-tolerant processing pipelines.\nMentored cross-functional engineering squads.',
      },
    ],
    education: [
      {
        id: 'edu_1',
        degree: 'MSc Computing Science',
        school: 'University of London',
        year: '2019',
        details: 'Graduated with Distinction',
      },
    ],
    skills: 'TypeScript, Distributed Systems, Architecture, Mentoring',
    certifications: 'AWS Certified Solutions Architect',
    languages: [{ id: 'lang_1', language: 'English', proficiency: 'Native' }],
    references: [{ id: 'ref_1', name: 'Charles B.', roleOrCompany: 'Director, ASL', contact: 'ref@example.com' }],
    referencesOnRequest: true,
    customSections: [{ id: 'sec_1', heading: 'Publications', content: 'Notes on Symbolic Computation (2024)' }],
  };

  for (const tpl of ['modern', 'executive', 'sidebar', 'minimal'] as const) {
    const res = await generateCvPdfBytes({ ...sampleCv, template: tpl });
    assert.ok(res.bytes.length > 800, `Expected non-empty PDF for template ${tpl}`);
    assert.equal(String.fromCharCode(...res.bytes.slice(0, 5)), '%PDF-', `Valid PDF header for ${tpl}`);
  }

  // 3. Job Application Letter Maker (strictly grounded)
  const letterWarnings = evaluateLetterInputs({
    applicantName: '',
    applicantEmail: '',
    applicantPhone: '',
    applicantLocation: '',
    employerName: '',
    employerTitle: '',
    companyName: '',
    companyAddress: '',
    jobTitle: '',
    sourceFound: '',
    skills: '',
    qualifications: '',
    experienceSummary: '',
    availability: '',
    style: 'formal',
  });
  assert.ok(letterWarnings.length >= 3);

  const letterFormal = generateApplicationLetter(
    {
      applicantName: 'Jordan Taylor',
      applicantEmail: 'jordan@example.com',
      applicantPhone: '555-0101',
      applicantLocation: 'Austin, TX',
      employerName: 'Priya Nair',
      employerTitle: 'Head of Product',
      companyName: 'Northstar Labs',
      companyAddress: '100 Congress Ave',
      jobTitle: 'Product Operations Manager',
      sourceFound: 'LinkedIn',
      skills: 'Roadmapping, Stakeholder Alignment',
      qualifications: 'B.S. in Industrial Engineering',
      experienceSummary: 'coordinated cross-team launches across three product lines',
      availability: 'with two weeks notice',
      style: 'formal',
    },
    '2026-11-18'
  );
  assert.ok(letterFormal.includes('Dear Priya Nair,'));
  assert.ok(letterFormal.includes('Product Operations Manager'));
  assert.ok(letterFormal.includes('Roadmapping and Stakeholder Alignment'));
  assert.ok(!letterFormal.includes('Harvard') && !letterFormal.includes('150%'));

  // 4. Professional Bio Generator (no hallucinated credentials)
  const bios = generateProfessionalBios({
    fullName: 'Samira Hassan',
    profession: 'UX Researcher',
    organization: 'Civic Studio',
    experienceYears: '6 years of experience',
    qualifications: 'M.A. in Human-Computer Interaction',
    skills: 'Usability Testing, Field Studies, Synthesis',
    achievements: 'Led accessibility audits for public-sector portals',
    focusGoal: 'making digital services inclusive for every citizen',
    platform: 'linkedin',
    perspective: 'third-she',
    tone: 'authoritative',
  });
  assert.ok(bios.short.includes('Samira Hassan') && bios.short.includes('UX Researcher at Civic Studio'));
  assert.ok(bios.medium.includes('She holds M.A. in Human-Computer Interaction'));
  assert.ok(bios.long.includes('\n\n'));

  // 5. To-Do List stats
  const todos: TodoTaskItem[] = [
    {
      id: 't1',
      title: 'Overdue task',
      notes: '',
      category: 'Work',
      priority: 'High',
      dueDate: '2026-11-15',
      completed: false,
      completedAt: null,
      createdAt: 1,
      updatedAt: 1,
    },
    {
      id: 't2',
      title: 'Done task',
      notes: '',
      category: 'Work',
      priority: 'Medium',
      dueDate: '2026-11-18',
      completed: true,
      completedAt: 2,
      createdAt: 1,
      updatedAt: 2,
    },
  ];
  const todoStats = computeTodoStats(todos, '2026-11-18');
  assert.equal(todoStats.total, 2);
  assert.equal(todoStats.completed, 1);
  assert.equal(todoStats.overdue, 1);
  assert.equal(todoStats.percent, 50);

  // 6. Daily Planner formatter
  const daily: DailyPlanRecord = {
    id: 'daily_2026-11-18',
    dateKey: '2026-11-18',
    priorities: [{ id: 'p1', text: 'Send proposal', completed: true }],
    activities: [
      { id: 'a1', startTime: '09:00', endTime: '10:30', title: 'Deep Work', category: 'Work', notes: 'Focus block', completed: false },
    ],
    notes: 'Protect morning hours.',
    createdAt: 1,
    updatedAt: 1,
  };
  const dailyTxt = formatDailyPlanText(daily);
  assert.ok(dailyTxt.includes('Send proposal') && dailyTxt.includes('09:00–10:30'));

  // 7. Goal Tracker calculations
  const goal: GoalRecord = {
    id: 'g1',
    title: 'Ship Mobile Release',
    category: 'Business',
    description: '',
    targetDate: '2026-11-22',
    milestones: [
      { id: 'm1', title: 'QA signoff', dueDate: '', completed: true },
      { id: 'm2', title: 'App Store submit', dueDate: '', completed: false },
    ],
    manualProgress: 0,
    createdAt: 1,
    updatedAt: 1,
  };
  assert.equal(computeGoalProgress(goal), 50);
  assert.equal(getGoalStatusLabel(goal, '2026-11-18'), 'Due Soon');

  // 8. Meeting Notes formatter
  const meeting: MeetingNotesRecord = {
    id: 'mt1',
    title: 'Sprint Sync',
    dateKey: '2026-11-18',
    time: '14:00',
    location: 'Room B',
    participants: ['Alex', 'Maya'],
    discussionPoints: ['API latency review'],
    decisions: ['Move cache TTL to 5m'],
    actionItems: [{ id: 'ai1', task: 'Deploy config', assignee: 'Maya', deadline: '2026-11-20', completed: false }],
    summaryNotes: 'Smooth sync.',
    createdAt: 1,
    updatedAt: 1,
  };
  const mtTxt = formatMeetingMinutesText(meeting);
  assert.ok(mtTxt.includes('Participants: Alex, Maya') && mtTxt.includes('Deploy config — Owner: Maya'));

  // 9. Task Checklist Maker
  const checklist: ChecklistRecord = {
    id: 'cl1',
    title: 'Release Checklist',
    description: 'Pre-deploy',
    category: 'Launch',
    isTemplate: true,
    items: [
      { id: 'i1', text: 'Run tests', completed: true },
      { id: 'i2', text: 'Tag release', completed: true },
      { id: 'i3', text: 'Notify team', completed: false },
    ],
    createdAt: 1,
    updatedAt: 1,
  };
  const clProg = computeChecklistProgress(checklist);
  assert.equal(clProg.done, 2);
  assert.equal(clProg.percent, 67);
  assert.ok(formatChecklistText(checklist).includes('[x] Run tests'));

  // 10. Project Planner summary (overdue + upcoming 7 days)
  const projects: ProjectRecord[] = [
    {
      id: 'proj1',
      name: 'Client Onboarding',
      description: '',
      category: 'Work',
      deadline: '2026-11-30',
      status: 'Active',
      tasks: [
        { id: 'pt1', title: 'Overdue brief', priority: 'High', status: 'In Progress', dueDate: '2026-11-17', assignee: 'Jo', isMilestone: false, notes: '' },
        { id: 'pt2', title: 'Kickoff deck', priority: 'Medium', status: 'To Do', dueDate: '2026-11-21', assignee: 'Jo', isMilestone: true, notes: '' },
        { id: 'pt3', title: 'Signed contract', priority: 'High', status: 'Done', dueDate: '2026-11-10', assignee: 'Jo', isMilestone: true, notes: '' },
      ],
      createdAt: 1,
      updatedAt: 1,
    },
  ];
  assert.equal(computeProjectProgress(projects[0]), 33);
  const pSummary = computeProjectsSummary(projects, '2026-11-18');
  assert.equal(pSummary.overdueTasks.length, 1);
  assert.equal(pSummary.upcomingTasks.length, 1);

  // 11. Habit Tracker (Daily, Weekly N×/wk, Custom weekdays + 28d rate)
  const today = '2026-11-18'; // Wednesday
  const dailyHabit: HabitRecord = {
    id: 'h1',
    name: 'Read 20 pages',
    category: 'Learning',
    frequency: 'daily',
    weeklyTarget: 7,
    customDays: [],
    completedDates: [today, addDaysToIso(today, -1), addDaysToIso(today, -2)],
    notes: '',
    createdAt: 1,
    updatedAt: 1,
  };
  const dStats = computeHabitStats(dailyHabit, today);
  assert.equal(dStats.completedToday, true);
  assert.equal(dStats.currentStreak, 3);
  assert.equal(dStats.bestStreak, 3);

  const monday = getWeekStartMondayIso(today);
  const lastMonday = addDaysToIso(monday, -7);
  const weeklyHabit: HabitRecord = {
    id: 'h2',
    name: 'Strength Training',
    category: 'Health',
    frequency: 'weekly',
    weeklyTarget: 2,
    customDays: [],
    completedDates: [
      monday,
      addDaysToIso(monday, 2),
      lastMonday,
      addDaysToIso(lastMonday, 3),
    ],
    notes: '',
    createdAt: 1,
    updatedAt: 1,
  };
  const wStats = computeHabitStats(weeklyHabit, today);
  assert.equal(wStats.weekDone, 2);
  assert.equal(wStats.currentStreak, 2);
  assert.equal(wStats.streakUnit, 'wk');

  const customHabit: HabitRecord = {
    ...dailyHabit,
    id: 'h3',
    frequency: 'custom',
    customDays: [1, 3, 5], // Mon, Wed, Fri
  };
  assert.equal(isHabitScheduledOnDate(customHabit, '2026-11-18'), true); // Wed
  assert.equal(isHabitScheduledOnDate(customHabit, '2026-11-19'), false); // Thu

  // 12. CSV formula-injection protection, PDF general export, and Firestore envelope validation
  const csv = buildCareerCsvString(['Task', 'Formula'], [['=CMD()', '+SUM(1,2)']]);
  assert.ok(csv.includes("'=CMD()") && csv.includes("'+SUM(1,2)"));

  const reportPdf = await generateCareerPdfBytes('Daily Brief', dailyTxt, '2026-11-18');
  assert.equal(String.fromCharCode(...reportPdf.slice(0, 5)), '%PDF-');

  const env = packCareerEnvelope({
    id: 'bad id!@#',
    toolType: 'goal',
    title: 'My Goal',
    dateKey: 'invalid-date',
    progress: 140,
    payload: goal,
  });
  const sanitized = sanitizeCareerEnvelope(env);
  assert.ok(/^[a-zA-Z0-9_-]+$/.test(sanitized.id));
  assert.equal(sanitized.dateKey, '');
  assert.equal(sanitized.progress, 100);
  const fsPayload = buildFirestoreCareerItemPayload(sanitized);
  assert.equal(fsPayload.toolType, 'goal');
  assert.equal(unpackCareerRecords([sanitized], 'goal', (p) => p as GoalRecord).length, 1);

  console.log('ALL CAREER & PRODUCTIVITY TOOL VERIFICATIONS PASSED ✅');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
