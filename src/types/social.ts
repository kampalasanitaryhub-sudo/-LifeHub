export type SocialToolId =
  | 'instagram-caption-generator'
  | 'tiktok-caption-generator'
  | 'youtube-description-generator'
  | 'social-hashtag-generator'
  | 'social-bio-generator'
  | 'username-generator'
  | 'post-idea-generator'
  | 'content-calendar-maker';

export type SocialPlatform =
  | 'Instagram'
  | 'TikTok'
  | 'YouTube'
  | 'X / Twitter'
  | 'LinkedIn'
  | 'Facebook'
  | 'Threads'
  | 'General';

export type CalendarPlatform = Exclude<SocialPlatform, 'General'>;

export type SocialWorkspaceKind =
  | 'caption'
  | 'hashtags'
  | 'bio'
  | 'username'
  | 'post-idea'
  | 'youtube-description';

export interface SocialWorkspaceItem {
  id: string;
  kind: SocialWorkspaceKind;
  platform: SocialPlatform;
  toolId: string;
  title: string;
  folder: string;
  content: string;
  tags: string[];
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
}

export type CalendarPostStatus = 'scheduled' | 'published' | 'draft' | 'cancelled';

export type CalendarContentType =
  | 'Reel / Short'
  | 'Carousel'
  | 'Single Post'
  | 'Story'
  | 'Video'
  | 'Thread / Text'
  | 'Live';

export interface SocialCalendarPost {
  id: string;
  title: string;
  description: string;
  platform: CalendarPlatform;
  contentType: CalendarContentType;
  dateKey: string; // YYYY-MM-DD
  time: string; // HH:MM
  status: CalendarPostStatus;
  folder: string;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export type InstagramCaptionStyle =
  | 'short'
  | 'long'
  | 'funny'
  | 'inspirational'
  | 'professional'
  | 'romantic'
  | 'aesthetic';

export type TikTokCaptionStyle =
  | 'funny'
  | 'trendy'
  | 'educational'
  | 'promotional'
  | 'storytelling';

export type SocialBioStyle =
  | 'professional'
  | 'creative'
  | 'funny'
  | 'aesthetic'
  | 'minimalist'
  | 'business';

export type UsernameStyle =
  | 'short'
  | 'aesthetic'
  | 'professional'
  | 'creative'
  | 'business'
  | 'catchy';

export type PostIdeaPillar =
  | 'educational'
  | 'entertaining'
  | 'promotional'
  | 'inspirational'
  | 'storytelling'
  | 'engagement';

export interface HashtagGroupsResult {
  broad: string[];
  niche: string[];
  specific: string[];
}

export interface PostIdeaSuggestion {
  id: string;
  pillar: PostIdeaPillar;
  platform: CalendarPlatform;
  format: CalendarContentType;
  title: string;
  description: string;
  hook: string;
  callToAction: string;
  sourceEngine: 'template-engine' | 'gemini-ai';
}
