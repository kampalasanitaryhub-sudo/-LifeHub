export type CareerToolId =
  | 'career-cv-builder'
  | 'job-application-letter-maker'
  | 'professional-bio-generator'
  | 'to-do-list'
  | 'daily-planner'
  | 'goal-tracker'
  | 'meeting-notes-maker'
  | 'task-checklist-maker'
  | 'project-planner'
  | 'habit-tracker';

export type CareerRecordKind =
  | 'cv'
  | 'letter'
  | 'bio'
  | 'todo'
  | 'daily-plan'
  | 'goal'
  | 'meeting'
  | 'checklist'
  | 'project'
  | 'habit'
  | 'business-plan';

export interface CareerRecordEnvelope {
  id: string;
  toolType: CareerRecordKind;
  title: string;
  status: string;
  dateKey: string;
  progress: number;
  payloadJson: string;
  createdAt: number;
  updatedAt: number;
}

// 1. CV & Resume Builder
export type ResumeTemplate = 'modern' | 'executive' | 'sidebar' | 'minimal';
export type ResumeFontFamily = 'sans' | 'serif' | 'mono';
export type ResumeDensity = 'comfortable' | 'compact';
export type ResumePageFormat = 'a4' | 'letter';

export interface ResumePersonalDetails {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  summary: string;
}

export interface ResumeExperienceEntry {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  highlights: string;
}

export interface ResumeEducationEntry {
  id: string;
  degree: string;
  school: string;
  year: string;
  details: string;
}

export interface ResumeLanguageEntry {
  id: string;
  language: string;
  proficiency: 'Native' | 'Fluent' | 'Professional' | 'Intermediate' | 'Basic';
}

export interface ResumeReferenceEntry {
  id: string;
  name: string;
  roleOrCompany: string;
  contact: string;
}

export interface ResumeCustomSection {
  id: string;
  heading: string;
  content: string;
}

export interface ResumeDraft {
  template: ResumeTemplate;
  fontFamily: ResumeFontFamily;
  density: ResumeDensity;
  accentHex: string;
  pageFormat: ResumePageFormat;
  personal: ResumePersonalDetails;
  experience: ResumeExperienceEntry[];
  education: ResumeEducationEntry[];
  skills: string;
  certifications: string;
  languages: ResumeLanguageEntry[];
  references: ResumeReferenceEntry[];
  referencesOnRequest: boolean;
  customSections: ResumeCustomSection[];
}

export interface SavedCvRecord {
  id: string;
  title: string;
  draft: ResumeDraft;
  createdAt: number;
  updatedAt: number;
}

// 2. Job Application Letter Maker
export type LetterStyle = 'formal' | 'modern' | 'simple';
export type LetterSalutationMode = 'named' | 'team';

export interface ApplicationLetterInput {
  applicantName: string;
  applicantEmail: string;
  applicantPhone: string;
  applicantLocation: string;
  employerName: string;
  employerTitle: string;
  companyName: string;
  companyAddress: string;
  jobTitle: string;
  sourceFound: string;
  skills: string;
  qualifications: string;
  experienceSummary: string;
  availability: string;
  style: LetterStyle;
}

export interface SavedApplicationLetter {
  id: string;
  title: string;
  input: ApplicationLetterInput;
  letterText: string;
  createdAt: number;
  updatedAt: number;
}

// 3. Professional Bio Generator
export type BioPlatform = 'linkedin' | 'website' | 'cv' | 'business';
export type BioLength = 'short' | 'medium' | 'long';
export type BioPerspective = 'first' | 'third-they' | 'third-he' | 'third-she';
export type BioTone = 'formal' | 'conversational' | 'authoritative';

export interface ProfessionalBioInput {
  fullName: string;
  profession: string;
  organization: string;
  experienceYears: string;
  qualifications: string;
  skills: string;
  achievements: string;
  focusGoal: string;
  platform: BioPlatform;
  perspective: BioPerspective;
  tone: BioTone;
}

export interface GeneratedBioSet {
  short: string;
  medium: string;
  long: string;
}

export interface SavedBioRecord {
  id: string;
  title: string;
  input: ProfessionalBioInput;
  bios: GeneratedBioSet;
  createdAt: number;
  updatedAt: number;
}

// 4. To-Do List
export type TaskPriority = 'High' | 'Medium' | 'Low';
export type TodoTaskStatus = 'Pending' | 'In Progress' | 'Completed';

export interface TodoTaskItem {
  id: string;
  title: string;
  notes: string;
  category: string;
  priority: TaskPriority;
  dueDate: string; // YYYY-MM-DD or ''
  status?: TodoTaskStatus;
  completed: boolean;
  completedAt: number | null;
  projectId?: string;
  projectName?: string;
  createdAt: number;
  updatedAt: number;
}

// 5. Daily Planner
export interface DailyPlanActivity {
  id: string;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  title: string;
  category: string;
  notes: string;
  completed: boolean;
}

export interface DailyPriorityItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface DailyPlanRecord {
  id: string; // e.g. daily_2026-11-17
  dateKey: string; // YYYY-MM-DD
  priorities: DailyPriorityItem[];
  activities: DailyPlanActivity[];
  notes: string;
  createdAt: number;
  updatedAt: number;
}

// 6. Goal Tracker
export type GoalCategory = 'Personal' | 'Career' | 'Business' | 'Educational';

export interface GoalMilestone {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
}

export interface GoalRecord {
  id: string;
  title: string;
  category: GoalCategory;
  description: string;
  targetDate: string; // YYYY-MM-DD
  milestones: GoalMilestone[];
  manualProgress: number; // 0..100 used if milestones.length === 0
  createdAt: number;
  updatedAt: number;
}

// 7. Meeting Notes Maker
export interface MeetingActionItem {
  id: string;
  task: string;
  assignee: string;
  deadline: string; // YYYY-MM-DD
  completed: boolean;
}

export interface MeetingNotesRecord {
  id: string;
  title: string;
  dateKey: string; // YYYY-MM-DD
  time: string;
  location: string;
  participants: string[];
  discussionPoints: string[];
  decisions: string[];
  actionItems: MeetingActionItem[];
  summaryNotes: string;
  createdAt: number;
  updatedAt: number;
}

// 8. Task Checklist Maker
export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface ChecklistRecord {
  id: string;
  title: string;
  description: string;
  category: string;
  isTemplate: boolean;
  items: ChecklistItem[];
  createdAt: number;
  updatedAt: number;
}

// 9. Project Planner
export type ProjectStatus = 'Active' | 'On Hold' | 'Completed' | 'Archived';
export type ProjectTaskStatus = 'To Do' | 'In Progress' | 'Blocked' | 'Done';

export interface ProjectTaskItem {
  id: string;
  title: string;
  priority: TaskPriority;
  status: ProjectTaskStatus;
  dueDate: string; // YYYY-MM-DD
  assignee: string;
  isMilestone: boolean;
  notes: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  category: string;
  deadline: string; // YYYY-MM-DD
  status: ProjectStatus;
  tasks: ProjectTaskItem[];
  notes?: string;
  createdAt: number;
  updatedAt: number;
}

// 10. Habit Tracker
export type HabitFrequency = 'daily' | 'weekly' | 'custom';

export interface HabitRecord {
  id: string;
  name: string;
  category: string;
  frequency: HabitFrequency;
  weeklyTarget: number; // 1..7 for weekly
  customDays: number[]; // 0=Sun..6=Sat for custom
  completedDates: string[]; // YYYY-MM-DD[]
  notes: string;
  createdAt: number;
  updatedAt: number;
}
