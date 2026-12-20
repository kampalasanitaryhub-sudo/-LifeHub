import React from 'react';
import type { WritingToolId } from '../../types/writing';
import { TextFormatterTool } from './writing/TextFormatterTool';
import { WordCounterTool } from './writing/WordCounterTool';
import { GrammarCheckerTool } from './writing/GrammarCheckerTool';
import { ParagraphSummarizerTool } from './writing/ParagraphSummarizerTool';
import { CaptionGeneratorTool } from './writing/CaptionGeneratorTool';
import { HashtagGeneratorTool } from './writing/HashtagGeneratorTool';
import { EmailGeneratorTool } from './writing/EmailGeneratorTool';
import { CoverLetterTool } from './writing/CoverLetterTool';
import { StoryWriterTool } from './writing/StoryWriterTool';
import { LetterGeneratorTool } from './writing/LetterGeneratorTool';
import { TextTranslatorTool } from './writing/TextTranslatorTool';
import { SentenceRewriterTool } from './writing/SentenceRewriterTool';
import { VocabularyBuilderTool } from './writing/VocabularyBuilderTool';

export type { WritingToolId };

export const WritingTools: React.FC<{ toolId: WritingToolId }> = ({ toolId }) => {
  switch (toolId) {
    case 'text-formatter':
      return <TextFormatterTool />;
    case 'word-counter':
      return <WordCounterTool />;
    case 'grammar-checker':
      return <GrammarCheckerTool />;
    case 'paragraph-summarizer':
      return <ParagraphSummarizerTool />;
    case 'caption-generator':
      return <CaptionGeneratorTool />;
    case 'hashtag-generator':
      return <HashtagGeneratorTool />;
    case 'professional-email-generator':
      return <EmailGeneratorTool />;
    case 'cover-letter-maker':
      return <CoverLetterTool />;
    case 'story-writer':
      return <StoryWriterTool />;
    case 'letter-generator':
      return <LetterGeneratorTool />;
    case 'text-translator':
      return <TextTranslatorTool />;
    case 'sentence-rewriter':
      return <SentenceRewriterTool />;
    case 'vocabulary-builder':
      return <VocabularyBuilderTool />;
    default:
      return <TextFormatterTool />;
  }
};
