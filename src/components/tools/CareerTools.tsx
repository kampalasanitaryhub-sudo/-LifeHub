import React from 'react';
import { CvResumeBuilder } from './CvResumeBuilder';
import { JobApplicationLetterTool } from './career/JobApplicationLetterTool';
import { ProfessionalBioTool } from './career/ProfessionalBioTool';
import { TodoListTool } from './career/TodoListTool';
import { DailyPlannerTool } from './career/DailyPlannerTool';
import { GoalTrackerTool } from './career/GoalTrackerTool';
import { MeetingNotesTool } from './career/MeetingNotesTool';
import { TaskChecklistTool } from './career/TaskChecklistTool';
import { ProjectPlannerTool } from './career/ProjectPlannerTool';
import { HabitTrackerTool } from './career/HabitTrackerTool';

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

interface CareerToolsProps {
  toolId: CareerToolId;
}

export const CareerTools: React.FC<CareerToolsProps> = ({ toolId }) => {
  switch (toolId) {
    case 'career-cv-builder':
      return <CvResumeBuilder />;
    case 'job-application-letter-maker':
      return <JobApplicationLetterTool />;
    case 'professional-bio-generator':
      return <ProfessionalBioTool />;
    case 'to-do-list':
      return <TodoListTool />;
    case 'daily-planner':
      return <DailyPlannerTool />;
    case 'goal-tracker':
      return <GoalTrackerTool />;
    case 'meeting-notes-maker':
      return <MeetingNotesTool />;
    case 'task-checklist-maker':
      return <TaskChecklistTool />;
    case 'project-planner':
      return <ProjectPlannerTool />;
    case 'habit-tracker':
      return <HabitTrackerTool />;
  }
};
