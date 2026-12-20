import React from 'react';
import type { SocialToolId } from '../../types/social';
import { InstagramCaptionTool } from './social/InstagramCaptionTool';
import { TikTokCaptionTool } from './social/TikTokCaptionTool';
import { YouTubeDescriptionTool } from './social/YouTubeDescriptionTool';
import { SocialHashtagTool } from './social/SocialHashtagTool';
import { SocialBioTool } from './social/SocialBioTool';
import { UsernameGeneratorTool } from './social/UsernameGeneratorTool';
import { PostIdeaGeneratorTool } from './social/PostIdeaGeneratorTool';
import { ContentCalendarTool } from './social/ContentCalendarTool';

export type { SocialToolId };

export const SocialTools: React.FC<{ toolId: SocialToolId }> = ({ toolId }) => {
  switch (toolId) {
    case 'instagram-caption-generator':
      return <InstagramCaptionTool />;
    case 'tiktok-caption-generator':
      return <TikTokCaptionTool />;
    case 'youtube-description-generator':
      return <YouTubeDescriptionTool />;
    case 'social-hashtag-generator':
      return <SocialHashtagTool />;
    case 'social-bio-generator':
      return <SocialBioTool />;
    case 'username-generator':
      return <UsernameGeneratorTool />;
    case 'post-idea-generator':
      return <PostIdeaGeneratorTool />;
    case 'content-calendar-maker':
      return <ContentCalendarTool />;
    default:
      return <InstagramCaptionTool />;
  }
};
