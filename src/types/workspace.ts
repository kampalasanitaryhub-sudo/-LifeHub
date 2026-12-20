import type { AICategoryFocus } from './ai';

export type WorkspaceSectionId =
  | 'overview'
  | 'projects'
  | 'tasks'
  | 'documents'
  | 'designs'
  | 'ai'
  | 'folders'
  | 'storage'
  | 'favorites'
  | 'recent';

export type WorkspaceFolderAccent = 'blue' | 'violet' | 'slate' | 'emerald';

export type WorkspaceItemKind =
  | 'project'
  | 'doc'
  | 'writing'
  | 'career'
  | 'design'
  | 'wall'
  | 'palette'
  | 'imgproj'
  | 'ai'
  | 'aiconv'
  | 'cloudfile';

export interface WorkspaceFolderRecord {
  id: string;
  name: string;
  description: string;
  accent: WorkspaceFolderAccent;
  itemKeys: string[];
  createdAt: number;
  updatedAt: number;
}

export interface WorkspaceCloudFileRecord {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  storageUrl: string;
  createdAt: number;
  updatedAt: number;
}

export interface SavedAiCreationRecord {
  id: string;
  title: string;
  prompt: string;
  content: string;
  categoryFocus: AICategoryFocus;
  sourceConvId: string;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
}
