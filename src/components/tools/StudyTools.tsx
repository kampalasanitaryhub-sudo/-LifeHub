import React from 'react';
import type { StudyToolId } from '../../types/study';
import { EnglishLearningCentreTool } from './study/EnglishLearningCentreTool';
import { EnglishGrammarExercisesTool } from './study/EnglishGrammarExercisesTool';
import { MathLearningCalculatorTool } from './study/MathLearningCalculatorTool';
import { FlashcardCreatorTool } from './study/FlashcardCreatorTool';
import { InteractiveQuizMakerTool } from './study/InteractiveQuizMakerTool';
import { DailyLearningChallengesTool } from './study/DailyLearningChallengesTool';
import { StudyTimetableMakerTool } from './study/StudyTimetableMakerTool';
import { StudyPlannerTool } from './study/StudyPlannerTool';
import { ExamCountdownTool } from './study/ExamCountdownTool';
import { VocabularyTrainerTool } from './study/VocabularyTrainerTool';
import { SpellingPracticeTool } from './study/SpellingPracticeTool';
import { ReadingPracticeTool } from './study/ReadingPracticeTool';

export type { StudyToolId };

export const StudyTools: React.FC<{ toolId: StudyToolId }> = ({ toolId }) => {
  switch (toolId) {
    case 'english-learning-centre':
      return <EnglishLearningCentreTool />;
    case 'english-vocab-grammar':
      return <EnglishGrammarExercisesTool />;
    case 'math-calculator':
      return <MathLearningCalculatorTool />;
    case 'flashcards':
      return <FlashcardCreatorTool />;
    case 'quiz-maker':
      return <InteractiveQuizMakerTool />;
    case 'daily-learning-challenges':
      return <DailyLearningChallengesTool />;
    case 'timetable-maker':
      return <StudyTimetableMakerTool />;
    case 'study-planner':
      return <StudyPlannerTool />;
    case 'exam-countdown':
      return <ExamCountdownTool />;
    case 'vocabulary-trainer':
      return <VocabularyTrainerTool />;
    case 'spelling-practice':
      return <SpellingPracticeTool />;
    case 'reading-practice':
      return <ReadingPracticeTool />;
  }
};
