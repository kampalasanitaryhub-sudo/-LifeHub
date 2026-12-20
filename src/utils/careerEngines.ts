import type {
  ApplicationLetterInput,
  ChecklistRecord,
  DailyPlanRecord,
  GeneratedBioSet,
  GoalRecord,
  HabitRecord,
  MeetingNotesRecord,
  ProfessionalBioInput,
  ProjectRecord,
  ProjectTaskItem,
  TodoTaskItem,
} from '../types/career';

function cleanList(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function joinNatural(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items[items.length - 1]}`;
}

export function formatReadableDate(isoDate?: string): string {
  const clean = (isoDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

// ============================================================================
// 2. JOB APPLICATION LETTER MAKER ENGINE (Strictly Grounded in User Input)
// ============================================================================

export function evaluateLetterInputs(input: ApplicationLetterInput): string[] {
  const hints: string[] = [];
  if (!input.applicantName.trim()) hints.push('Add your full name so the signature block is complete.');
  if (!input.jobTitle.trim()) hints.push('Enter the target job title to personalize the subject and opening.');
  if (!input.companyName.trim()) hints.push('Add the employer or company name.');
  if (!input.skills.trim() && !input.experienceSummary.trim() && !input.qualifications.trim()) {
    hints.push('Include at least your skills, qualifications, or experience so the letter body stays specific and factual.');
  }
  return hints;
}

export function generateApplicationLetter(
  input: ApplicationLetterInput,
  dateIso?: string
): string {
  const applicantName = input.applicantName.trim() || '[Your Full Name]';
  const applicantContact = [
    input.applicantLocation.trim(),
    input.applicantPhone.trim(),
    input.applicantEmail.trim(),
  ].filter(Boolean);

  const employerName = input.employerName.trim();
  const employerTitle = input.employerTitle.trim();
  const companyName = input.companyName.trim() || '[Company Name]';
  const companyAddress = input.companyAddress.trim();
  const jobTitle = input.jobTitle.trim() || '[Target Job Title]';
  const sourceFound = input.sourceFound.trim();

  const skills = cleanList(input.skills);
  const qualifications = input.qualifications.trim();
  const experience = input.experienceSummary.trim();
  const availability = input.availability.trim();

  const dateLine = formatReadableDate(dateIso);
  const recipientBlock: string[] = [];
  if (employerName) recipientBlock.push(employerName);
  if (employerTitle) recipientBlock.push(employerTitle);
  recipientBlock.push(companyName);
  if (companyAddress) recipientBlock.push(companyAddress);

  const salutation = employerName ? `Dear ${employerName},` : 'Dear Hiring Manager,';

  const bodyParagraphs: string[] = [];

  if (input.style === 'formal') {
    const sourceClause = sourceFound ? ` as advertised on ${sourceFound}` : '';
    bodyParagraphs.push(
      `I am writing to formally express my interest in the ${jobTitle} position at ${companyName}${sourceClause}. With a strong commitment to professional standards and measurable execution, I am eager to contribute to your team.`
    );

    if (qualifications || skills.length > 0) {
      const parts: string[] = [];
      if (qualifications) parts.push(`My academic and professional background includes ${qualifications.replace(/\.$/, '')}.`);
      if (skills.length > 0) parts.push(`I bring practical proficiency in ${joinNatural(skills)}.`);
      bodyParagraphs.push(parts.join(' '));
    }

    if (experience) {
      bodyParagraphs.push(
        `In my recent work, ${experience.charAt(0).toLowerCase() + experience.slice(1).replace(/\.$/, '')}. This experience has strengthened my ability to collaborate effectively, deliver reliable results, and meet key operational priorities.`
      );
    }

    const closingAvail = availability
      ? ` I am available ${availability.charAt(0).toLowerCase() + availability.slice(1).replace(/\.$/, '')} and look forward to the opportunity to discuss how my background aligns with ${companyName}'s needs.`
      : ` Thank you for your time and consideration. I welcome the opportunity to discuss how my background aligns with ${companyName}'s goals.`;
    bodyParagraphs.push(
      `I would be honored to bring this dedication to ${companyName}.${closingAvail}`
    );
  } else if (input.style === 'modern') {
    const sourceClause = sourceFound ? ` after seeing the opening on ${sourceFound}` : '';
    bodyParagraphs.push(
      `I am excited to apply for the ${jobTitle} role at ${companyName}${sourceClause}. I admire ${companyName}'s focus on quality and results, and I would love to bring my hands-on skills to your team.`
    );

    if (experience) {
      bodyParagraphs.push(experience.endsWith('.') ? experience : `${experience}.`);
    }

    if (skills.length > 0 || qualifications) {
      const combo: string[] = [];
      if (skills.length > 0) combo.push(`Core strengths I will bring on day one include ${joinNatural(skills)}.`);
      if (qualifications) combo.push(`Background & qualifications: ${qualifications.replace(/\.$/, '')}.`);
      bodyParagraphs.push(combo.join(' '));
    }

    bodyParagraphs.push(
      `${
        availability ? `Regarding timing, I am available ${availability.replace(/\.$/, '')}. ` : ''
      }Thank you for reviewing my application—I look forward to connecting to discuss how I can add immediate value at ${companyName}.`
    );
  } else {
    // simple style
    bodyParagraphs.push(
      `Please accept this letter as my application for the ${jobTitle} position at ${companyName}${sourceFound ? ` (listed on ${sourceFound})` : ''}.`
    );

    if (qualifications) {
      bodyParagraphs.push(`Qualifications: ${qualifications.replace(/\.$/, '')}.`);
    }
    if (skills.length > 0) {
      bodyParagraphs.push(`Relevant skills: ${joinNatural(skills)}.`);
    }
    if (experience) {
      bodyParagraphs.push(`Experience highlights: ${experience.replace(/\.$/, '')}.`);
    }

    bodyParagraphs.push(
      `${
        availability ? `Availability: ${availability.replace(/\.$/, '')}. ` : ''
      }Thank you for your consideration. I look forward to speaking with you soon.`
    );
  }

  const signOff =
    input.style === 'formal'
      ? 'Sincerely,'
      : input.style === 'modern'
        ? 'Best regards,'
        : 'Kind regards,';

  const headerLines = [applicantName, ...applicantContact];
  const parts = [
    headerLines.join('\n'),
    '',
    dateLine,
    '',
    recipientBlock.join('\n'),
    '',
    `Subject: Application for ${jobTitle}`,
    '',
    salutation,
    '',
    ...bodyParagraphs.flatMap((p) => [p, '']),
    signOff,
    applicantName,
  ];

  return parts.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ============================================================================
// 3. PROFESSIONAL BIO GENERATOR ENGINE (Zero Hallucinations)
// ============================================================================

function getPronouns(perspective: ProfessionalBioInput['perspective']) {
  switch (perspective) {
    case 'first':
      return {
        subj: 'I',
        Subj: 'I',
        poss: 'my',
        Poss: 'My',
        verbBe: 'am',
        verbBring: 'bring',
        verbFocus: 'focus',
        verbHold: 'hold',
      };
    case 'third-he':
      return {
        subj: 'he',
        Subj: 'He',
        poss: 'his',
        Poss: 'His',
        verbBe: 'is',
        verbBring: 'brings',
        verbFocus: 'focuses',
        verbHold: 'holds',
      };
    case 'third-she':
      return {
        subj: 'she',
        Subj: 'She',
        poss: 'her',
        Poss: 'Her',
        verbBe: 'is',
        verbBring: 'brings',
        verbFocus: 'focuses',
        verbHold: 'holds',
      };
    default:
      return {
        subj: 'they',
        Subj: 'They',
        poss: 'their',
        Poss: 'Their',
        verbBe: 'are',
        verbBring: 'bring',
        verbFocus: 'focus',
        verbHold: 'hold',
      };
  }
}

export function generateProfessionalBios(input: ProfessionalBioInput): GeneratedBioSet {
  const name = input.fullName.trim() || '[Your Name]';
  const profession = input.profession.trim() || 'professional';
  const org = input.organization.trim();
  const exp = input.experienceYears.trim();
  const quals = input.qualifications.trim().replace(/\.$/, '');
  const skills = cleanList(input.skills);
  const achievements = cleanList(input.achievements);
  const goal = input.focusGoal.trim().replace(/\.$/, '');

  const p = getPronouns(input.perspective);
  const isFirst = input.perspective === 'first';

  const rolePhrase = org ? `${profession} at ${org}` : profession;
  const expPhrase = exp ? ` with ${exp}` : '';

  const introShort = isFirst
    ? `${p.Subj} ${p.verbBe} ${name}, a ${rolePhrase}${expPhrase}${skills.length > 0 ? ` specializing in ${joinNatural(skills.slice(0, 3))}` : ''}.`
    : `${name} is a ${rolePhrase}${expPhrase}${skills.length > 0 ? ` specializing in ${joinNatural(skills.slice(0, 3))}` : ''}.`;

  const secondShort = achievements[0]
    ? `${p.Subj} ${isFirst ? 'have' : 'has'} ${achievements[0].charAt(0).toLowerCase() + achievements[0].slice(1).replace(/\.$/, '')}.`
    : goal
      ? `${p.Poss} work centers on ${goal.charAt(0).toLowerCase() + goal.slice(1)}.`
      : '';

  const short = [introShort, secondShort].filter(Boolean).join(' ').trim();

  // Medium bio (1 rich paragraph tailored to platform + tone)
  const medSentences: string[] = [introShort];
  if (quals) {
    medSentences.push(`${p.Subj} ${p.verbHold} ${quals}.`);
  }
  if (skills.length > 0) {
    const toneBridge =
      input.tone === 'conversational'
        ? `${p.Poss} day-to-day strengths include`
        : input.tone === 'authoritative'
          ? `${p.Subj} ${p.verbBring} proven depth across`
          : `Key areas of expertise include`;
    medSentences.push(`${toneBridge} ${joinNatural(skills)}.`);
  }
  if (achievements.length > 0) {
    medSentences.push(`Notable highlights include ${joinNatural(achievements)}.`);
  }
  if (goal) {
    const platformEnd =
      input.platform === 'linkedin'
        ? `Open to connecting around ${goal.charAt(0).toLowerCase() + goal.slice(1)}.`
        : input.platform === 'business'
          ? `${p.Subj} regularly partner${isFirst ? '' : 's'} with teams and clients on ${goal.charAt(0).toLowerCase() + goal.slice(1)}.`
          : `${p.Subj} ${p.verbFocus} on ${goal.charAt(0).toLowerCase() + goal.slice(1)}.`;
    medSentences.push(platformEnd);
  }
  const medium = medSentences.join(' ').trim();

  // Long bio (multi-paragraph)
  const para1 = introShort + (quals ? ` ${p.Subj} ${p.verbHold} ${quals}.` : '');

  const para2Parts: string[] = [];
  if (skills.length > 0) {
    para2Parts.push(
      input.platform === 'cv'
        ? `Core Competencies: ${skills.join(' · ')}.`
        : `Across ${p.poss} career${exp ? ` (${exp})` : ''}, ${p.subj} ${isFirst ? 'have' : 'has'} built practical capabilities in ${joinNatural(skills)}.`
    );
  }
  if (achievements.length > 0) {
    para2Parts.push(
      `Selected accomplishments include ${joinNatural(achievements.map((a) => a.replace(/\.$/, '')))}.`
    );
  }
  const para2 = para2Parts.join(' ');

  const para3 = goal
    ? input.platform === 'linkedin'
      ? `Today, ${p.subj} ${p.verbFocus} on ${goal.charAt(0).toLowerCase() + goal.slice(1)}. Feel free to reach out to connect, collaborate, or exchange ideas.`
      : input.platform === 'website'
        ? `Currently, ${isFirst ? name : name} ${isFirst ? 'concentrates' : 'concentrates'} on ${goal.charAt(0).toLowerCase() + goal.slice(1)}, helping teams turn clear strategy into dependable execution.`.replace(`${name} concentrates`, isFirst ? `${p.subj} concentrate` : `${name} concentrates`)
        : input.platform === 'business'
          ? `As ${rolePhrase}, ${p.subj} ${p.verbFocus} on ${goal.charAt(0).toLowerCase() + goal.slice(1)} and welcome opportunities for partnerships, advisory work, and speaking engagements.`
          : `Career Objective: Focused on ${goal.charAt(0).toLowerCase() + goal.slice(1)} while contributing measurable quality and collaboration.`
    : '';

  const long = [para1, para2, para3].filter(Boolean).join('\n\n').trim();

  return { short, medium, long };
}

// ============================================================================
// 4–10 PRODUCTIVITY CALCULATIONS & FORMATTERS
// ============================================================================

export function computeTodoStats(todos: TodoTaskItem[], todayIso: string) {
  const total = todos.length;
  const completed = todos.filter((t) => t.completed).length;
  const pending = total - completed;
  const overdue = todos.filter(
    (t) => !t.completed && t.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate) && t.dueDate < todayIso
  ).length;
  const dueToday = todos.filter((t) => !t.completed && t.dueDate === todayIso).length;
  const highPending = todos.filter((t) => !t.completed && t.priority === 'High').length;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, pending, overdue, dueToday, highPending, percent };
}

export function computeGoalProgress(goal: GoalRecord): number {
  if (goal.milestones.length === 0) {
    return Math.min(100, Math.max(0, Math.round(goal.manualProgress || 0)));
  }
  const done = goal.milestones.filter((m) => m.completed).length;
  return Math.round((done / goal.milestones.length) * 100);
}

export function getGoalStatusLabel(
  goal: GoalRecord,
  todayIso: string
): 'Completed' | 'Overdue' | 'Due Soon' | 'In Progress' {
  const pct = computeGoalProgress(goal);
  if (pct >= 100) return 'Completed';
  if (goal.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(goal.targetDate)) {
    if (goal.targetDate < todayIso) return 'Overdue';
    const diffDays = daysBetweenIso(todayIso, goal.targetDate);
    if (diffDays <= 7) return 'Due Soon';
  }
  return 'In Progress';
}

export function daysBetweenIso(startIso: string, endIso: string): number {
  const s = new Date(`${startIso}T00:00:00Z`).getTime();
  const e = new Date(`${endIso}T00:00:00Z`).getTime();
  return Math.round((e - s) / 86400000);
}

export function computeChecklistProgress(checklist: ChecklistRecord): {
  done: number;
  total: number;
  percent: number;
} {
  const total = checklist.items.length;
  const done = checklist.items.filter((i) => i.completed).length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  return { done, total, percent };
}

export function computeProjectProgress(project: ProjectRecord): number {
  if (project.tasks.length === 0) {
    return project.status === 'Completed' ? 100 : 0;
  }
  const done = project.tasks.filter((t) => t.status === 'Done').length;
  return Math.round((done / project.tasks.length) * 100);
}

export interface ProjectOverviewTask {
  projectId: string;
  projectName: string;
  task: ProjectTaskItem;
}

export function computeProjectsSummary(projects: ProjectRecord[], todayIso: string) {
  const activeProjects = projects.filter((p) => p.status !== 'Archived');
  const nextWeekDate = addDaysToIso(todayIso, 7);

  const overdueTasks: ProjectOverviewTask[] = [];
  const upcomingTasks: ProjectOverviewTask[] = [];

  for (const proj of activeProjects) {
    for (const task of proj.tasks) {
      if (task.status === 'Done' || !task.dueDate) continue;
      if (task.dueDate < todayIso) {
        overdueTasks.push({ projectId: proj.id, projectName: proj.name, task });
      } else if (task.dueDate <= nextWeekDate) {
        upcomingTasks.push({ projectId: proj.id, projectName: proj.name, task });
      }
    }
  }

  overdueTasks.sort((a, b) => a.task.dueDate.localeCompare(b.task.dueDate));
  upcomingTasks.sort((a, b) => a.task.dueDate.localeCompare(b.task.dueDate));

  return {
    totalProjects: projects.length,
    activeCount: activeProjects.length,
    archivedCount: projects.filter((p) => p.status === 'Archived').length,
    overdueTasks,
    upcomingTasks,
  };
}

export function addDaysToIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function getDayOfWeekUtc(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=Sun..6=Sat
}

export function getWeekStartMondayIso(isoDate: string): string {
  const dow = getDayOfWeekUtc(isoDate);
  const offset = dow === 0 ? -6 : 1 - dow;
  return addDaysToIso(isoDate, offset);
}

export function isHabitScheduledOnDate(habit: HabitRecord, isoDate: string): boolean {
  if (habit.frequency === 'daily') return true;
  if (habit.frequency === 'custom') {
    const dow = getDayOfWeekUtc(isoDate);
    return habit.customDays.length === 0 ? true : habit.customDays.includes(dow);
  }
  return true; // weekly habits can be logged any day toward their weekly target
}

export function computeHabitStats(habit: HabitRecord, todayIso: string) {
  const doneSet = new Set(habit.completedDates);
  const completedToday = doneSet.has(todayIso);

  // Weekly progress
  const mondayIso = getWeekStartMondayIso(todayIso);
  let weekDone = 0;
  for (let i = 0; i < 7; i++) {
    const day = addDaysToIso(mondayIso, i);
    if (doneSet.has(day)) weekDone += 1;
  }

  const weekTarget =
    habit.frequency === 'daily'
      ? 7
      : habit.frequency === 'weekly'
        ? Math.min(7, Math.max(1, habit.weeklyTarget || 3))
        : Math.max(1, habit.customDays.length || 7);

  const weekPercent = Math.min(100, Math.round((weekDone / weekTarget) * 100));

  // Last 28 days completions
  let last28Count = 0;
  let last28Scheduled = 0;
  for (let i = 0; i < 28; i++) {
    const day = addDaysToIso(todayIso, -i);
    if (doneSet.has(day)) last28Count += 1;
    if (isHabitScheduledOnDate(habit, day)) last28Scheduled += 1;
  }

  // Current & best streak calculation
  let currentStreak = 0;
  let bestStreak = 0;

  if (habit.frequency === 'weekly') {
    // Weekly streak = consecutive weeks meeting weeklyTarget (up to 52 weeks)
    const thisWeekMet = weekDone >= weekTarget;
    let streakWeeks = thisWeekMet ? 1 : 0;
    for (let w = 1; w <= 52; w++) {
      const wStart = addDaysToIso(mondayIso, -w * 7);
      let cnt = 0;
      for (let d = 0; d < 7; d++) {
        if (doneSet.has(addDaysToIso(wStart, d))) cnt++;
      }
      if (cnt >= weekTarget) {
        streakWeeks += 1;
      } else {
        break;
      }
    }
    currentStreak = streakWeeks;

    // Best weekly streak across completed dates
    const sorted = [...habit.completedDates].sort();
    if (sorted.length > 0) {
      let running = 0;
      let maxRun = 0;
      for (let w = 52; w >= 0; w--) {
        const wStart = addDaysToIso(mondayIso, -w * 7);
        let cnt = 0;
        for (let d = 0; d < 7; d++) {
          if (doneSet.has(addDaysToIso(wStart, d))) cnt++;
        }
        if (cnt >= weekTarget) {
          running += 1;
          maxRun = Math.max(maxRun, running);
        } else {
          running = 0;
        }
      }
      bestStreak = Math.max(currentStreak, maxRun);
    }
  } else {
    // Daily or custom scheduled days streak over last 365 days
    let cursor = todayIso;
    let broken = false;
    // Allow today to still be open if user hasn't checked in yet today
    if (!doneSet.has(todayIso) && isHabitScheduledOnDate(habit, todayIso)) {
      cursor = addDaysToIso(todayIso, -1);
    }
    for (let i = 0; i < 365 && !broken; i++) {
      const day = addDaysToIso(cursor, -i);
      if (!isHabitScheduledOnDate(habit, day)) continue;
      if (doneSet.has(day)) {
        currentStreak += 1;
      } else {
        broken = true;
      }
    }

    let running = 0;
    for (let i = 365; i >= 0; i--) {
      const day = addDaysToIso(todayIso, -i);
      if (!isHabitScheduledOnDate(habit, day)) continue;
      if (doneSet.has(day)) {
        running += 1;
        bestStreak = Math.max(bestStreak, running);
      } else {
        running = 0;
      }
    }
    bestStreak = Math.max(bestStreak, currentStreak);
  }

  return {
    completedToday,
    weekDone,
    weekTarget,
    weekPercent,
    last28Count,
    last28Rate:
      habit.frequency === 'weekly'
        ? Math.min(100, Math.round((last28Count / (weekTarget * 4)) * 100))
        : Math.min(100, Math.round((last28Count / Math.max(1, last28Scheduled)) * 100)),
    currentStreak,
    bestStreak,
    streakUnit: habit.frequency === 'weekly' ? 'wk' : 'd',
  };
}

export function formatDailyPlanText(plan: DailyPlanRecord): string {
  const lines: string[] = [
    `DAILY PLANNER — ${formatReadableDate(plan.dateKey)} (${plan.dateKey})`,
    '==================================================',
    '',
    'TOP PRIORITIES:',
    ...(plan.priorities.length > 0
      ? plan.priorities.map((p, idx) => `  ${idx + 1}. [${p.completed ? 'x' : ' '}] ${p.text}`)
      : ['  (None added)']),
    '',
    'SCHEDULED ACTIVITIES:',
    ...(plan.activities.length > 0
      ? plan.activities.map(
          (a) =>
            `  - [${a.completed ? 'x' : ' '}] ${a.startTime || '--:--'}${a.endTime ? `–${a.endTime}` : ''} | ${a.title} (${a.category})${a.notes ? ` — ${a.notes}` : ''}`
        )
      : ['  (No activities scheduled)']),
  ];
  if (plan.notes.trim()) {
    lines.push('', 'DAILY NOTES:', plan.notes.trim());
  }
  return lines.join('\n');
}

export function formatMeetingMinutesText(meeting: MeetingNotesRecord): string {
  const lines: string[] = [
    `MEETING MINUTES: ${meeting.title || 'Untitled Meeting'}`,
    `Date: ${meeting.dateKey}${meeting.time ? ` at ${meeting.time}` : ''}`,
    `Location: ${meeting.location || 'Not specified'}`,
    `Participants: ${meeting.participants.length > 0 ? meeting.participants.join(', ') : 'None listed'}`,
    '==================================================',
    '',
    'DISCUSSION POINTS:',
    ...(meeting.discussionPoints.length > 0
      ? meeting.discussionPoints.map((pt, i) => `  ${i + 1}. ${pt}`)
      : ['  (None recorded)']),
    '',
    'DECISIONS:',
    ...(meeting.decisions.length > 0
      ? meeting.decisions.map((d, i) => `  ${i + 1}. ${d}`)
      : ['  (None recorded)']),
    '',
    'ACTION ITEMS:',
    ...(meeting.actionItems.length > 0
      ? meeting.actionItems.map(
          (a, i) =>
            `  ${i + 1}. [${a.completed ? 'Done' : 'Open'}] ${a.task} — Owner: ${a.assignee || 'Unassigned'}${a.deadline ? ` (Due: ${a.deadline})` : ''}`
        )
      : ['  (No action items)']),
  ];
  if (meeting.summaryNotes.trim()) {
    lines.push('', 'SUMMARY NOTES:', meeting.summaryNotes.trim());
  }
  return lines.join('\n');
}

export function formatChecklistText(checklist: ChecklistRecord): string {
  const stats = computeChecklistProgress(checklist);
  const lines: string[] = [
    `CHECKLIST: ${checklist.title}`,
    `Category: ${checklist.category} · Progress: ${stats.done}/${stats.total} (${stats.percent}%)`,
    checklist.description ? checklist.description : '',
    '--------------------------------------------------',
    ...checklist.items.map((item) => `[${item.completed ? 'x' : ' '}] ${item.text}`),
  ].filter(Boolean);
  return lines.join('\n');
}
