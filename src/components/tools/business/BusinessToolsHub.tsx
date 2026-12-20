import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Briefcase,
  Calculator,
  Clock,
  FileSpreadsheet,
  Package,
  Receipt,
  Wallet,
} from 'lucide-react';
import type { CategoryDefinition, ToolDefinition } from '../../../types/tools';
import { TOOLS } from '../../../tools/registry';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { ToolCard } from '../../ToolCard';
import {
  CategoryHeroShell,
  sortCategoryTools,
  type CategorySortMode,
} from '../../categories/CategoryMarketplaceShared';

interface BusinessToolsHubProps {
  category: CategoryDefinition;
  onBackHome: () => void;
  onBrowseCategories?: () => void;
  onOpenTool: (toolId: string) => void;
}

const BUSINESS_GROUPS: Array<{
  id: 'all' | 'docs' | 'finance' | 'operations';
  label: string;
  ids: string[];
}> = [
  { id: 'all', label: 'All Business (14)', ids: [] },
  {
    id: 'docs',
    label: 'Invoicing, QR & Strategy',
    ids: [
      'invoice-generator',
      'receipt-generator',
      'qr-generator',
      'business-name-generator',
      'business-plan-generator',
    ],
  },
  {
    id: 'finance',
    label: 'Finance & Tax Calculators',
    ids: [
      'profit-margin-calculator',
      'discount-calculator',
      'currency-converter',
      'sales-calculator',
      'loan-calculator',
      'salary-calculator',
      'tax-calculator',
    ],
  },
  {
    id: 'operations',
    label: 'Inventory & Expense Ledgers',
    ids: ['stock-inventory-tracker', 'expense-tracker'],
  },
];

export const BusinessToolsHub: React.FC<BusinessToolsHubProps> = ({
  category,
  onBackHome,
  onBrowseCategories,
  onOpenTool,
}) => {
  const { favorites, recentTools, user, inventoryItems, expenseEntries, currency, language } = useWorkspace();
  const [searchQuery, setSearchQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | 'docs' | 'finance' | 'operations'>('all');
  const [sortMode, setSortMode] = useState<CategorySortMode>('default');

  const allCategoryTools = useMemo(() => TOOLS.filter((t) => t.category === 'business'), []);

  const toolMap = useMemo(() => {
    const map = new Map<string, ToolDefinition>();
    allCategoryTools.forEach((t) => map.set(t.id, t));
    return map;
  }, [allCategoryTools]);

  const favoriteBusinessTools = useMemo(
    () => favorites.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [favorites, toolMap]
  );

  const recentBusinessTools = useMemo(
    () => recentTools.map((id) => toolMap.get(id)).filter((t): t is ToolDefinition => Boolean(t)),
    [recentTools, toolMap]
  );

  const filteredTools = useMemo(() => {
    const grp = BUSINESS_GROUPS.find((g) => g.id === groupFilter);
    const q = searchQuery.trim().toLowerCase();
    const filtered = allCategoryTools.filter((tool) => {
      if (groupFilter !== 'all' && grp && !grp.ids.includes(tool.id)) return false;
      if (!q) return true;
      const haystack = `${tool.name} ${tool.shortDescription} ${tool.keywords.join(' ')}`.toLowerCase();
      return q
        .split(/\s+/)
        .filter(Boolean)
        .every((tok) => haystack.includes(tok));
    });
    return sortCategoryTools(filtered, sortMode, recentTools, language);
  }, [allCategoryTools, groupFilter, language, recentTools, searchQuery, sortMode]);

  const totalExpenses = useMemo(
    () => expenseEntries.reduce((acc, item) => acc + (Number(item.amount) || 0), 0),
    [expenseEntries]
  );
  const lowStockCount = useMemo(
    () => inventoryItems.filter((item) => item.quantity <= item.lowStockThreshold).length,
    [inventoryItems]
  );

  return (
    <div className="space-y-10">
      <CategoryHeroShell
        category={category}
        toolCount={allCategoryTools.length}
        statusNote={user ? 'Cloud sync active' : 'Local-first PDF & ledger processing'}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search invoice, tax, profit, QR, inventory..."
        searchAriaLabel="Search business tools"
        groups={BUSINESS_GROUPS}
        activeGroup={groupFilter}
        onGroupChange={(id) => setGroupFilter(id as 'all' | 'docs' | 'finance' | 'operations')}
        sortMode={sortMode}
        onSortChange={setSortMode}
        onBackHome={onBackHome}
        onBrowseCategories={onBrowseCategories}
      >
        {/* Live Business Ledger Snapshot */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-1">
          <button
            type="button"
            onClick={() => onOpenTool('invoice-generator')}
            className="text-left rounded-2xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/85 p-4 hover:border-[#2878FF] transition"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#AFC4E8]">
              <span>Billing Studio</span>
              <Receipt className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
            </div>
            <div className="mt-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
              Invoices & Receipts
            </div>
            <div className="mt-0.5 text-[11px] text-[#2878FF] dark:text-[#66A3FF] font-medium">
              Open generator →
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenTool('stock-inventory-tracker')}
            className="text-left rounded-2xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/85 p-4 hover:border-[#2878FF] transition"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#AFC4E8]">
              <span>Inventory Items</span>
              <Package className="h-4 w-4 text-[#7654E8] dark:text-[#A78FFF]" />
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {inventoryItems.length}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8] tabular-nums">
              {lowStockCount > 0 ? `${lowStockCount} low-stock alert` : 'All stock healthy'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenTool('expense-tracker')}
            className="text-left rounded-2xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/85 p-4 hover:border-[#2878FF] transition"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#AFC4E8]">
              <span>Recorded Expenses</span>
              <Wallet className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
            </div>
            <div className="mt-1.5 font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
              {currency} {totalExpenses.toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-[#AFC4E8] tabular-nums">
              {expenseEntries.length} ledger {expenseEntries.length === 1 ? 'entry' : 'entries'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenTool('profit-margin-calculator')}
            className="text-left rounded-2xl border border-slate-200/80 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/85 p-4 hover:border-[#2878FF] transition"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-[#AFC4E8]">
              <span>Quick Calculators</span>
              <Calculator className="h-4 w-4 text-[#7654E8] dark:text-[#A78FFF]" />
            </div>
            <div className="mt-1.5 font-display text-sm font-bold text-slate-900 dark:text-white">
              Margin, Tax & Loan
            </div>
            <div className="mt-0.5 text-[11px] text-[#2878FF] dark:text-[#66A3FF] font-medium">
              7 calculators ready →
            </div>
          </button>
        </div>
      </CategoryHeroShell>

      {/* Quick Resume & Saved Business Tools */}
      {(recentBusinessTools.length > 0 || favoriteBusinessTools.length > 0) && (
        <section className="grid gap-6 md:grid-cols-2">
          {favoriteBusinessTools.length > 0 && (
            <div className="lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/90 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Bookmark className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF]" />
                Saved Business Tools
              </div>
              <div className="flex flex-wrap gap-2">
                {favoriteBusinessTools.map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onOpenTool(tool.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] transition"
                  >
                    {tool.name}
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#2878FF] dark:text-[#66A3FF]" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {recentBusinessTools.length > 0 && (
            <div className="lh-card rounded-2xl border border-slate-200 dark:border-[#2878FF]/25 bg-white/95 dark:bg-[#172C49]/90 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Clock className="h-4 w-4 text-[#7654E8] dark:text-[#A78FFF]" />
                Recently Opened in Business
              </div>
              <div className="flex flex-wrap gap-2">
                {recentBusinessTools.slice(0, 6).map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => onOpenTool(tool.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] transition"
                  >
                    {tool.name}
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#7654E8] dark:text-[#A78FFF]" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Business Tools Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-[#2878FF] dark:text-[#66A3FF]" />
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {BUSINESS_GROUPS.find((g) => g.id === groupFilter)?.label}
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Showing {filteredTools.length} of {allCategoryTools.length}
          </span>
        </div>

        {filteredTools.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No business tools matched “{searchQuery}”.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setGroupFilter('all');
              }}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTools.map((tool) => (
              <ToolCard key={tool.id} tool={tool} onOpen={onOpenTool} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
