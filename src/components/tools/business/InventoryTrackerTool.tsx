import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Download,
  Edit3,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  useWorkspace,
  type InventoryItemRecord,
} from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import { clampNonNegative } from '../../../utils/businessMath';
import { buildCsvContent, downloadText, formatMoney } from './businessUi';

export const InventoryTrackerTool: React.FC = () => {
  const { user, currency, inventoryItems, saveInventoryItem, deleteInventoryItem } = useWorkspace();
  const { notify } = useNotifications();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('General');
  const [purchasePrice, setPurchasePrice] = useState(10);
  const [sellingPrice, setSellingPrice] = useState(18);
  const [quantity, setQuantity] = useState(20);
  const [lowStockThreshold, setLowStockThreshold] = useState(5);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'name' | 'quantity_asc' | 'value_desc' | 'low_stock'>('low_stock');
  const [batchModal, setBatchModal] = useState<{
    item: InventoryItemRecord;
    mode: 'receive' | 'sell';
    amount: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    inventoryItems.forEach((i) => set.add(i.category || 'General'));
    return Array.from(set);
  }, [inventoryItems]);

  const metrics = useMemo(() => {
    let totalQty = 0;
    let purchaseVal = 0;
    let salesVal = 0;
    let lowCount = 0;
    for (const item of inventoryItems) {
      totalQty += item.quantity;
      purchaseVal += item.quantity * item.purchasePrice;
      salesVal += item.quantity * item.sellingPrice;
      if (item.quantity <= item.lowStockThreshold) lowCount++;
    }
    return {
      totalProducts: inventoryItems.length,
      totalQty,
      purchaseVal,
      salesVal,
      estimatedProfit: salesVal - purchaseVal,
      lowCount,
    };
  }, [inventoryItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = inventoryItems.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'quantity_asc') return a.quantity - b.quantity;
      if (sortBy === 'value_desc') return b.quantity * b.sellingPrice - a.quantity * a.sellingPrice;
      if (sortBy === 'low_stock') {
        const aLow = a.quantity <= a.lowStockThreshold ? 0 : 1;
        const bLow = b.quantity <= b.lowStockThreshold ? 0 : 1;
        if (aLow !== bLow) return aLow - bLow;
        return a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
  }, [inventoryItems, searchQuery, categoryFilter, sortBy]);

  const resetForm = () => {
    setEditingId(null);
    setSku('');
    setName('');
    setCategory('General');
    setPurchasePrice(0);
    setSellingPrice(0);
    setQuantity(0);
    setLowStockThreshold(5);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Product name is required.');
      return;
    }
    setErrorMsg(null);
    const id = editingId || `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await saveInventoryItem({
        id,
        sku: sku.trim() || `SKU-${Math.floor(100 + Math.random() * 900)}`,
        name: name.trim(),
        category: category.trim() || 'General',
        purchasePrice: clampNonNegative(purchasePrice),
        sellingPrice: clampNonNegative(sellingPrice),
        quantity: Math.round(clampNonNegative(quantity)),
        lowStockThreshold: Math.round(clampNonNegative(lowStockThreshold)),
      });
      notify({
        title: editingId ? 'Product updated' : 'Product added',
        message: `"${name.trim()}" saved${user ? ' to your account' : ' locally'}.`,
        type: 'success',
      });
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save product.');
    }
  };

  const startEdit = (item: InventoryItemRecord) => {
    setEditingId(item.id);
    setSku(item.sku);
    setName(item.name);
    setCategory(item.category);
    setPurchasePrice(item.purchasePrice);
    setSellingPrice(item.sellingPrice);
    setQuantity(item.quantity);
    setLowStockThreshold(item.lowStockThreshold);
  };

  const handleBatchSubmit = async () => {
    if (!batchModal) return;
    const delta = Math.max(1, Math.round(clampNonNegative(batchModal.amount)));
    const nextQty =
      batchModal.mode === 'receive'
        ? batchModal.item.quantity + delta
        : Math.max(0, batchModal.item.quantity - delta);
    await saveInventoryItem({
      ...batchModal.item,
      quantity: nextQty,
    });
    notify({
      title: batchModal.mode === 'receive' ? 'Stock received' : 'Stock sold',
      message: `${batchModal.item.name}: ${batchModal.item.quantity} → ${nextQty} units`,
      type: 'info',
    });
    setBatchModal(null);
  };

  const exportCsv = () => {
    const csv = buildCsvContent(
      [
        'SKU',
        'Product Name',
        'Category',
        'Quantity',
        'Low Stock Alert',
        'Purchase Price',
        'Selling Price',
        'Inventory Purchase Value',
        'Potential Sales Value',
      ],
      filteredItems.map((i) => [
        i.sku,
        i.name,
        i.category,
        i.quantity,
        i.lowStockThreshold,
        i.purchasePrice,
        i.sellingPrice,
        i.quantity * i.purchasePrice,
        i.quantity * i.sellingPrice,
      ])
    );
    downloadText(csv, 'stock-inventory.csv', 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-4">
      {/* KPI Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3">
          <div className="text-[11px] text-slate-500">Total Products</div>
          <div className="text-lg font-bold font-mono tabular-nums mt-0.5">{metrics.totalProducts}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3">
          <div className="text-[11px] text-slate-500">Total Stock Units</div>
          <div className="text-lg font-bold font-mono tabular-nums mt-0.5">{metrics.totalQty}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3">
          <div className="text-[11px] text-slate-500">Purchase Value</div>
          <div className="text-base font-bold font-mono tabular-nums mt-0.5">
            {formatMoney(metrics.purchaseVal, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3">
          <div className="text-[11px] text-slate-500">Potential Sales</div>
          <div className="text-base font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-0.5">
            {formatMoney(metrics.salesVal, currency)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3">
          <div className="text-[11px] text-slate-500">Est. Stock Profit</div>
          <div className="text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-0.5">
            {formatMoney(metrics.estimatedProfit, currency)}
          </div>
        </div>
        <div
          className={`rounded-xl border p-3 ${
            metrics.lowCount > 0
              ? 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70'
          }`}
        >
          <div className="text-[11px] text-slate-600 dark:text-slate-300">Low-Stock Alerts</div>
          <div className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
            {metrics.lowCount}
          </div>
        </div>
      </div>

      {/* Add / Edit Product Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {editingId ? 'Edit Product' : 'Add Inventory Product'}
          </h3>
          <span className="text-[11px] text-slate-500">
            {user
              ? 'Synced privately to your signed-in LifeHub account'
              : 'Saved locally in your browser (sign in to sync across devices)'}
          </span>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5 items-end">
          <div className="lg:col-span-2">
            <label className="block text-[11px] text-slate-500 mb-1">Product Name *</label>
            <input
              type="text"
              placeholder="e.g. Wireless Barcode Scanner"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">SKU</label>
            <input
              type="text"
              placeholder="SKU-001"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Category</label>
            <input
              type="text"
              placeholder="General"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Buy Cost</label>
            <input
              type="number"
              min={0}
              step="any"
              value={purchasePrice}
              onChange={(e) => setPurchasePrice(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-1">Sell Price</label>
            <input
              type="number"
              min={0}
              step="any"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(clampNonNegative(Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm font-mono tabular-nums"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Qty</label>
              <input
                type="number"
                min={0}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(Math.round(clampNonNegative(Number(e.target.value))))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Alert &le;</label>
              <input
                type="number"
                min={0}
                step={1}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(Math.round(clampNonNegative(Number(e.target.value))))}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-2 text-sm font-mono tabular-nums"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="w-3.5 h-3.5" /> {editingId ? 'Update Product' : 'Add Product'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      {/* Search, Filter, Sort & Inventory List */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search SKU, product, category..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === 'All' ? 'All Categories' : c}
                </option>
              ))}
            </select>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'name' | 'quantity_asc' | 'value_desc' | 'low_stock')
              }
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-xs"
            >
              <option value="low_stock">Low-Stock Alerts First</option>
              <option value="name">Sort: Name (A–Z)</option>
              <option value="quantity_asc">Sort: Lowest Quantity</option>
              <option value="value_desc">Sort: Highest Sales Value</option>
            </select>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={filteredItems.length === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>

        {batchModal && (
          <div className="rounded-lg border border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-medium">
              {batchModal.mode === 'receive' ? 'Record Stock Received' : 'Record Stock Sold'} —{' '}
              <span className="font-bold">{batchModal.item.name}</span> (Current:{' '}
              {batchModal.item.quantity})
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                step={1}
                value={batchModal.amount}
                onChange={(e) =>
                  setBatchModal({
                    ...batchModal,
                    amount: Math.max(1, Math.round(Number(e.target.value) || 1)),
                  })
                }
                className="w-20 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-mono"
              />
              <button
                type="button"
                onClick={handleBatchSubmit}
                className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
              >
                Apply
              </button>
              <button
                type="button"
                onClick={() => setBatchModal(null)}
                className="p-1 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {filteredItems.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Package className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-xs text-slate-500">
              {inventoryItems.length === 0
                ? 'Your inventory is empty. Add your first product above to track quantities, low-stock alerts, and profit potential.'
                : 'No products match your current search or category filter.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 px-2">SKU / Product</th>
                  <th className="py-2 px-2">Category</th>
                  <th className="py-2 px-2 text-right">Buy</th>
                  <th className="py-2 px-2 text-right">Sell</th>
                  <th className="py-2 px-2 text-right">Stock</th>
                  <th className="py-2 px-2 text-right">Sales Value</th>
                  <th className="py-2 px-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredItems.map((item) => {
                  const isLow = item.quantity <= item.lowStockThreshold;
                  return (
                    <tr key={item.id}>
                      <td className="py-2.5 px-2">
                        <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                          {item.name}
                          {isLow && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="w-3 h-3" /> Low (&le;{item.lowStockThreshold})
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">{item.sku}</div>
                      </td>
                      <td className="py-2.5 px-2 text-slate-600 dark:text-slate-300">{item.category}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {formatMoney(item.purchasePrice, currency)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums">
                        {formatMoney(item.sellingPrice, currency)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums font-bold">
                        {item.quantity}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-blue-600 dark:text-blue-400">
                        {formatMoney(item.quantity * item.sellingPrice, currency)}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setBatchModal({ item, mode: 'receive', amount: 5 })}
                            title="Record stock received"
                            className="p-1.5 rounded text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                          >
                            <ArrowUpCircle className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setBatchModal({ item, mode: 'sell', amount: 1 })}
                            title="Record stock sold"
                            className="p-1.5 rounded text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                          >
                            <ArrowDownCircle className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            title="Edit product"
                            className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteInventoryItem(item.id)}
                            title="Delete product"
                            className="p-1.5 rounded text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
