import React from 'react';
import type { EntertainmentToolId as CanonicalEntertainmentToolId } from '../../types/entertainment';
import { WallpaperStudio } from './WallpaperStudio';
import { RiddlesTool } from './entertainment/RiddlesTool';
import { BrainTeasersTool } from './entertainment/BrainTeasersTool';
import { FunQuizzesTool } from './entertainment/FunQuizzesTool';
import { DailyJokesTool } from './entertainment/DailyJokesTool';
import { TriviaGamesTool } from './entertainment/TriviaGamesTool';
import { RandomNamePickerTool } from './entertainment/RandomNamePickerTool';
import { SpinTheWheelTool } from './entertainment/SpinTheWheelTool';
import { WordGamesTool } from './entertainment/WordGamesTool';
import { MemoryGamesTool } from './entertainment/MemoryGamesTool';
import { PuzzleGamesTool } from './entertainment/PuzzleGamesTool';

export type EntertainmentToolId = CanonicalEntertainmentToolId | 'riddles-brain-teasers';

export const EntertainmentTools: React.FC<{ toolId: EntertainmentToolId }> = ({ toolId }) => {
  switch (toolId) {
    case 'free-wallpapers':
      return <WallpaperStudio />;
    case 'riddles':
    case 'riddles-brain-teasers':
      return <RiddlesTool />;
    case 'brain-teasers':
      return <BrainTeasersTool />;
    case 'fun-quizzes':
      return <FunQuizzesTool />;
    case 'daily-jokes':
      return <DailyJokesTool />;
    case 'trivia-games':
      return <TriviaGamesTool />;
    case 'random-name-picker':
      return <RandomNamePickerTool />;
    case 'spin-the-wheel':
      return <SpinTheWheelTool />;
    case 'word-games':
      return <WordGamesTool />;
    case 'memory-games':
      return <MemoryGamesTool />;
    case 'puzzle-games':
      return <PuzzleGamesTool />;
  }
};
