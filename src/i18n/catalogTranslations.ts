import type { CategoryDefinition, CategoryId, ToolDefinition } from '../types/tools';
import type { LanguageCode } from './types';
import { CATEGORY_TRANSLATIONS, type LocalizedCategoryCopy } from './catalogCategories';
import { TOOL_TRANSLATIONS_1, type ToolTupleMap } from './catalogTools1';
import { TOOL_TRANSLATIONS_2 } from './catalogTools2';
import { TOOL_TRANSLATIONS_3 } from './catalogTools3';

interface LocalizedToolCopy {
  name: string;
  shortDescription: string;
}

const TOOL_TUPLE_MAPS: Record<Exclude<LanguageCode, 'en'>, ToolTupleMap> = {
  sw: TOOL_TRANSLATIONS_1.sw,
  lg: TOOL_TRANSLATIONS_1.lg,
  fr: TOOL_TRANSLATIONS_1.fr,
  ar: TOOL_TRANSLATIONS_1.ar,
  es: TOOL_TRANSLATIONS_2.es,
  pt: TOOL_TRANSLATIONS_2.pt,
  de: TOOL_TRANSLATIONS_2.de,
  it: TOOL_TRANSLATIONS_2.it,
  tr: TOOL_TRANSLATIONS_2.tr,
  zh: TOOL_TRANSLATIONS_3.zh,
  hi: TOOL_TRANSLATIONS_3.hi,
  id: TOOL_TRANSLATIONS_3.id,
  ja: TOOL_TRANSLATIONS_3.ja,
  ko: TOOL_TRANSLATIONS_3.ko,
};

export function getLocalizedCategoryCopy(
  categoryId: CategoryId,
  language: LanguageCode
): LocalizedCategoryCopy | null {
  if (language === 'en') return null;
  return CATEGORY_TRANSLATIONS[language]?.[categoryId] ?? null;
}

export function getLocalizedCategory(
  category: CategoryDefinition,
  language: LanguageCode
): CategoryDefinition {
  if (language === 'en') return category;
  const translated = CATEGORY_TRANSLATIONS[language]?.[category.id];
  if (!translated) return category;
  return {
    ...category,
    name: translated.name,
    shortName: translated.shortName,
    description: translated.description,
  };
}

export function getLocalizedToolCopy(
  toolId: string,
  language: LanguageCode
): LocalizedToolCopy | null {
  if (language === 'en') return null;
  const tuple = TOOL_TUPLE_MAPS[language]?.[toolId];
  if (!tuple) return null;
  return { name: tuple[0], shortDescription: tuple[1] };
}

export function getLocalizedTool(tool: ToolDefinition, language: LanguageCode): ToolDefinition {
  if (language === 'en') return tool;
  const localized = getLocalizedToolCopy(tool.id, language);
  if (!localized) return tool;
  return {
    ...tool,
    name: localized.name,
    shortDescription: localized.shortDescription,
  };
}

export function getCategorySearchAliases(categoryId: CategoryId): string[] {
  const aliases = new Set<string>();
  for (const langMap of Object.values(CATEGORY_TRANSLATIONS)) {
    const entry = langMap[categoryId];
    if (entry) {
      aliases.add(entry.name);
      aliases.add(entry.shortName);
    }
  }
  return Array.from(aliases);
}
