import type { LucideIcon } from 'lucide-react';

export type CategoryId =
  | 'image'
  | 'pdf'
  | 'design'
  | 'wallpaper'
  | 'writing'
  | 'social'
  | 'business'
  | 'study'
  | 'everyday'
  | 'entertainment'
  | 'developer'
  | 'career';

export type PrivacyMode = 'browser-local' | 'browser-sync' | 'external-api';

export interface CategoryDefinition {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  accentColor: string;
  icon: LucideIcon;
}

export interface ToolDefinition {
  id: string;
  name: string;
  shortDescription: string;
  category: CategoryId;
  keywords: string[];
  icon: LucideIcon;
  privacyMode: PrivacyMode;
  privacyNote: string;
  instructions?: string;
  collections?: Array<'popular' | 'recent' | 'recommended' | 'trending'>;
}
