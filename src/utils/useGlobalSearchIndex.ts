import { useMemo } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  buildGlobalSearchIndex,
  computePopularToolsForSearch,
  computeSuggestedSearchTerms,
  type GlobalSearchItem,
} from './globalSearch';

export function useGlobalSearchData(): {
  index: GlobalSearchItem[];
  popularTools: ReturnType<typeof computePopularToolsForSearch>;
  suggestedTerms: string[];
} {
  const {
    language,
    favorites,
    recentTools,
    dashboardPrefs,
    careerItems,
    documentRecords,
    writingDocuments,
    graphicDesigns,
    wallpaperCreations,
    savedColorPalettes,
    imageProjects,
    aiCreations,
    aiConversations,
    workspaceFolders,
    workspaceCloudFiles,
  } = useWorkspace();

  const index = useMemo(
    () =>
      buildGlobalSearchIndex({
        language,
        favorites,
        recentTools,
        toolUsageCounts: dashboardPrefs.toolUsageCounts,
        careerItems,
        documentRecords,
        writingDocuments,
        graphicDesigns,
        wallpaperCreations,
        savedColorPalettes,
        imageProjects,
        aiCreations,
        aiConversations,
        workspaceFolders,
        workspaceCloudFiles,
      }),
    [
      aiConversations,
      aiCreations,
      careerItems,
      dashboardPrefs.toolUsageCounts,
      documentRecords,
      favorites,
      graphicDesigns,
      imageProjects,
      language,
      recentTools,
      savedColorPalettes,
      wallpaperCreations,
      workspaceCloudFiles,
      workspaceFolders,
      writingDocuments,
    ]
  );

  const popularTools = useMemo(
    () => computePopularToolsForSearch(dashboardPrefs.toolUsageCounts, 8, language),
    [dashboardPrefs.toolUsageCounts, language]
  );

  const suggestedTerms = useMemo(
    () => computeSuggestedSearchTerms(dashboardPrefs.toolUsageCounts, language),
    [dashboardPrefs.toolUsageCounts, language]
  );

  return { index, popularTools, suggestedTerms };
}
