import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  FileText,
  FolderOpen,
  ImagePlus,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { calculateDocumentTotals, type DocumentLineItem } from '../../../utils/businessMath';
import { buildInvoicePdfBlob } from '../../../utils/businessPdf';
import { useNotifications } from '../../../context/NotificationContext';
import { useWorkspace } from '../../../context/WorkspaceContext';
import {
  downloadBlob,
  formatMoney,
  getCurrencyPrefix,
  readImageAsLogoDataUrl,
  WORLD_CURRENCIES,
} from './businessUi';

interface SavedInvoiceRecord {
  id: string;
  savedAt: string;
  businessName: string;
  businessLogo: string;
  businessAddress: string;
  businessEmail: string;
  businessPhone: string;
  customerName: string;
  customerAddress: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  currencyCode: string;
  items: DocumentLineItem[];
  taxRatePct: number;
  discountValue: number;
  discountType: 'amount' | 'percent';
  shippingFee: number;
  paymentInstructions: string;
  notes: string;
}

const STORAGE_KEY = 'lifehub_saved_invoices_v1';

function readSavedInvoices(): SavedInvoiceRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedInvoiceRecord[]) : [];
  } catch {
    return [];
  }
}

function createBlankInvoice(defaultCurrency: string): Omit<SavedInvoiceRecord, 'savedAt'> {
  const today = new Date().toISOString().slice(0, 10);
  const due = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
  return {
    id: `inv_${Date.now()}`,
    businessName: '',
    businessLogo: '',
    businessAddress: '',
    businessEmail: '',
    businessPhone: '',
    customerName: '',
    customerAddress: '',
    invoiceNumber: `INV-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 900))}`,
    invoiceDate: today,
    dueDate: due,
    currencyCode: defaultCurrency || 'USD',
    items: [{ id: 'item_1', description: '', qty: 1, unitPrice: 0 }],
    taxRatePct: 0,
    discountValue: 0,
    discountType: 'amount',
    shippingFee: 0,
    paymentInstructions: '',
    notes: '',
  };
}

export const InvoiceTool: React.FC = () => {
  const { currency } = useWorkspace();
  const { notify } = useNotifications();

  const [draft, setDraft] = useState<Omit<SavedInvoiceRecord, 'savedAt'>>(() =>
    createBlankInvoice(currency)
  );
  const [savedList, setSavedList] = useState<SavedInvoiceRecord[]>(() => readSavedInvoices());
  const [showSavedPanel, setShowSavedPanel] = useState(false);
  const [mobileTab, setMobileTab] = useState<'edit' | 'preview'>('edit');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  const totals = useMemo(
    () =>
      calculateDocumentTotals({
        items: draft.items,
        taxRatePct: draft.taxRatePct,
        discountValue: draft.discountValue,
        discountType: draft.discountType,
        shippingFee: draft.shippingFee,
      }),
    [draft.items, draft.taxRatePct, draft.discountValue, draft.discountType, draft.shippingFee]
  );

  const updateField = <K extends keyof Omit<SavedInvoiceRecord, 'savedAt'>>(
    key: K,
    value: Omit<SavedInvoiceRecord, 'savedAt'>[K]
  ) => {
    setErrorMsg(null);
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsLogoDataUrl(file, 320);
      updateField('businessLogo', dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process logo image.');
    }
    e.target.value = '';
  };

  const addItem = () => {
    setDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: `item_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, description: '', qty: 1, unitPrice: 0 },
      ],
    }));
  };

  const updateItem = (id: string, patch: Partial<DocumentLineItem>) => {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const removeItem = (id: string) => {
    if (draft.items.length <= 1) {
      setErrorMsg('An invoice needs at least one line item.');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== id),
    }));
  };

  const validateForExport = (): boolean => {
    if (!draft.businessName.trim()) {
      setErrorMsg('Please enter your business name before saving or downloading.');
      return false;
    }
    if (!draft.customerName.trim()) {
      setErrorMsg('Please enter the customer name.');
      return false;
    }
    if (draft.items.every((it) => !it.description.trim() && it.unitPrice <= 0)) {
      setErrorMsg('Add at least one product or service item with a description or price.');
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const handleSaveInvoice = () => {
    if (!validateForExport()) return;
    const record: SavedInvoiceRecord = {
      ...draft,
      savedAt: new Date().toISOString(),
    };
    const next = [record, ...savedList.filter((inv) => inv.id !== record.id)].slice(0, 50);
    setSavedList(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      setErrorMsg('Browser storage is full. Try clearing old saved invoices or removing large logos.');
      return;
    }
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
    notify({
      title: 'Invoice saved',
      message: `Saved ${record.invoiceNumber || 'Invoice'} locally in your browser.`,
      type: 'success',
    });
  };

  const handleLoadInvoice = (record: SavedInvoiceRecord) => {
    const { savedAt: _ignored, ...rest } = record;
    setDraft(rest);
    setShowSavedPanel(false);
    setErrorMsg(null);
  };

  const handleDeleteSaved = (id: string) => {
    const next = savedList.filter((inv) => inv.id !== id);
    setSavedList(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const handleDownloadPdf = async () => {
    if (!validateForExport()) return;
    setExportingPdf(true);
    try {
      const blob = await buildInvoicePdfBlob({
        businessName: draft.businessName,
        businessLogo: draft.businessLogo || undefined,
        businessAddress: draft.businessAddress,
        businessEmail: draft.businessEmail,
        businessPhone: draft.businessPhone,
        customerName: draft.customerName,
        customerAddress: draft.customerAddress,
        invoiceNumber: draft.invoiceNumber || 'INV-001',
        invoiceDate: draft.invoiceDate,
        dueDate: draft.dueDate,
        currencyPrefix: getCurrencyPrefix(draft.currencyCode),
        items: draft.items,
        taxRatePct: draft.taxRatePct,
        totals,
        paymentInstructions: draft.paymentInstructions,
        notes: draft.notes,
      });
      const safeNum = (draft.invoiceNumber || 'invoice').replace(/[^a-zA-Z0-9_-]/g, '_');
      downloadBlob(blob, `${safeNum}.pdf`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF export failed.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleNewInvoice = () => {
    setDraft(createBlankInvoice(currency));
    setErrorMsg(null);
  };

  return (
    <div className="space-y-4">
      {/* Top Action Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleNewInvoice}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" /> New Invoice
          </button>
          <button
            type="button"
            onClick={() => setShowSavedPanel((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FolderOpen className="w-3.5 h-3.5" /> Saved ({savedList.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileTab((m) => (m === 'edit' ? 'preview' : 'edit'))}
            className="lg:hidden inline-flex items-center gap-1.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-3 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300"
          >
            <Eye className="w-3.5 h-3.5" /> {mobileTab === 'edit' ? 'Preview Invoice' : 'Back to Editor'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveInvoice}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {savedToast ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Save className="w-3.5 h-3.5" />}
            {savedToast ? 'Saved' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> {exportingPdf ? 'Generating PDF...' : 'Download PDF'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="no-print rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {showSavedPanel && (
        <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Saved Invoices ({savedList.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowSavedPanel(false)}
              className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              aria-label="Close saved invoices"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {savedList.length === 0 ? (
            <p className="text-xs text-slate-500">
              No saved invoices yet. Fill in an invoice and click Save to keep editable copies here.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {savedList.map((inv) => {
                const invTotals = calculateDocumentTotals({
                  items: inv.items,
                  taxRatePct: inv.taxRatePct,
                  discountValue: inv.discountValue,
                  discountType: inv.discountType,
                  shippingFee: inv.shippingFee,
                });
                return (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60"
                  >
                    <button
                      type="button"
                      onClick={() => handleLoadInvoice(inv)}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 truncate">
                        {inv.invoiceNumber}
                      </div>
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {inv.customerName || 'No customer'}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500">
                        {formatMoney(invTotals.grandTotal, inv.currencyCode)} · {inv.invoiceDate}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(inv.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                      aria-label={`Delete ${inv.invoiceNumber}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Editor Panel */}
        <div
          className={`no-print lg:col-span-6 space-y-4 ${
            mobileTab === 'preview' ? 'hidden lg:block' : 'block'
          }`}
        >
          {/* Business Details */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                1. Your Business Information
              </h3>
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800">
                <ImagePlus className="w-3.5 h-3.5" />
                {draft.businessLogo ? 'Change Logo' : 'Upload Logo'}
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
            </div>

            {draft.businessLogo && (
              <div className="flex items-center gap-3">
                <img
                  src={draft.businessLogo}
                  alt="Business logo"
                  className="h-12 w-12 rounded-lg object-contain border border-slate-200 dark:border-slate-700 bg-white p-1"
                />
                <button
                  type="button"
                  onClick={() => updateField('businessLogo', '')}
                  className="text-xs text-rose-500 hover:underline"
                >
                  Remove logo
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Business Name *"
                value={draft.businessName}
                onChange={(e) => updateField('businessName', e.target.value)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <input
                type="email"
                placeholder="Business Email"
                value={draft.businessEmail}
                onChange={(e) => updateField('businessEmail', e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <input
                type="tel"
                placeholder="Phone Number"
                value={draft.businessPhone}
                onChange={(e) => updateField('businessPhone', e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <textarea
                rows={2}
                placeholder="Business Street Address, City, Country"
                value={draft.businessAddress}
                onChange={(e) => updateField('businessAddress', e.target.value)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Customer & Invoice Metadata */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              2. Customer & Invoice Details
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Customer Name *"
                value={draft.customerName}
                onChange={(e) => updateField('customerName', e.target.value)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <textarea
                rows={2}
                placeholder="Customer Billing Address"
                value={draft.customerAddress}
                onChange={(e) => updateField('customerAddress', e.target.value)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Invoice Number</label>
                <input
                  type="text"
                  value={draft.invoiceNumber}
                  onChange={(e) => updateField('invoiceNumber', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Currency</label>
                <select
                  value={draft.currencyCode}
                  onChange={(e) => updateField('currencyCode', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  {WORLD_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Invoice Date</label>
                <input
                  type="date"
                  value={draft.invoiceDate}
                  onChange={(e) => updateField('invoiceDate', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Due Date</label>
                <input
                  type="date"
                  value={draft.dueDate}
                  onChange={(e) => updateField('dueDate', e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Line Items */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                3. Products & Services ({draft.items.length})
              </h3>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item
              </button>
            </div>

            <div className="space-y-2.5">
              {draft.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="grid grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-2.5"
                >
                  <div className="col-span-12 sm:col-span-6">
                    <input
                      type="text"
                      placeholder={`Item ${idx + 1} description`}
                      value={item.description}
                      onChange={(e) => updateItem(item.id, { description: e.target.value })}
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      placeholder="Qty"
                      value={item.qty}
                      onChange={(e) => updateItem(item.id, { qty: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <input
                      type="number"
                      min={0}
                      step="any"
                      placeholder="Unit Price"
                      value={item.unitPrice}
                      onChange={(e) => updateItem(item.id, { unitPrice: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Tax, Discount, Shipping & Notes */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              4. Charges, Taxes & Instructions
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Tax Rate (%)</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={draft.taxRatePct}
                  onChange={(e) => updateField('taxRatePct', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Discount</label>
                <div className="flex">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={draft.discountValue}
                    onChange={(e) => updateField('discountValue', Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-l-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                  />
                  <select
                    value={draft.discountType}
                    onChange={(e) => updateField('discountType', e.target.value as 'amount' | 'percent')}
                    className="rounded-r-lg border border-l-0 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <option value="amount">{draft.currencyCode}</option>
                    <option value="percent">%</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Shipping</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={draft.shippingFee}
                  onChange={(e) => updateField('shippingFee', Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <textarea
              rows={2}
              placeholder="Payment Instructions (Bank details, Mobile Money, PayPal link...)"
              value={draft.paymentInstructions}
              onChange={(e) => updateField('paymentInstructions', e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <textarea
              rows={2}
              placeholder="Additional Notes or Terms"
              value={draft.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Right Live Invoice Sheet Preview */}
        <div
          className={`lg:col-span-6 ${mobileTab === 'edit' ? 'hidden lg:block' : 'block'}`}
        >
          <div className="print-sheet rounded-xl border border-slate-200 dark:border-slate-700 bg-white text-slate-900 p-6 sm:p-8 shadow-sm space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
              <div className="flex items-start gap-3">
                {draft.businessLogo && (
                  <img
                    src={draft.businessLogo}
                    alt="Business Logo"
                    className="h-14 w-14 rounded-lg object-contain border border-slate-200 p-1"
                  />
                )}
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {draft.businessName || 'Your Business Name'}
                  </h2>
                  {draft.businessAddress && (
                    <p className="text-xs text-slate-500 whitespace-pre-line mt-0.5">{draft.businessAddress}</p>
                  )}
                  {(draft.businessEmail || draft.businessPhone) && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      {[draft.businessEmail, draft.businessPhone].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
              </div>
              <div className="text-right">
                <div className="inline-flex items-center gap-1.5 text-2xl font-bold tracking-tight text-blue-600">
                  <FileText className="w-5 h-5" /> INVOICE
                </div>
                <div className="text-xs font-mono text-slate-600 mt-1 space-y-0.5">
                  <div>No: {draft.invoiceNumber || '—'}</div>
                  <div>Date: {draft.invoiceDate || '—'}</div>
                  <div>Due: {draft.dueDate || '—'}</div>
                </div>
              </div>
            </div>

            {/* Bill To */}
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Bill To</div>
              <div className="text-sm font-bold text-slate-900 mt-0.5">
                {draft.customerName || 'Customer Name'}
              </div>
              {draft.customerAddress && (
                <div className="text-xs text-slate-600 whitespace-pre-line mt-0.5">{draft.customerAddress}</div>
              )}
            </div>

            {/* Items Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2 px-2.5 font-semibold">Description</th>
                    <th className="py-2 px-2 font-semibold text-right">Qty</th>
                    <th className="py-2 px-2 font-semibold text-right">Unit Price</th>
                    <th className="py-2 px-2.5 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {draft.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-2.5 text-slate-800">{item.description || 'Product / Service'}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">{item.qty}</td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700">
                        {formatMoney(item.unitPrice, draft.currencyCode)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatMoney(item.qty * item.unitPrice, draft.currencyCode)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals Summary */}
            <div className="flex justify-end">
              <div className="w-full sm:w-64 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatMoney(totals.subtotal, draft.currencyCode)}</span>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums">
                      -{formatMoney(totals.discountAmount, draft.currencyCode)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Tax ({draft.taxRatePct}%)</span>
                  <span className="font-mono tabular-nums">{formatMoney(totals.taxAmount, draft.currencyCode)}</span>
                </div>
                {totals.shippingAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Shipping</span>
                    <span className="font-mono tabular-nums">
                      {formatMoney(totals.shippingAmount, draft.currencyCode)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
                  <span>Grand Total</span>
                  <span className="font-mono tabular-nums text-blue-600">
                    {formatMoney(totals.grandTotal, draft.currencyCode)}
                  </span>
                </div>
              </div>
            </div>

            {/* Instructions & Notes */}
            {(draft.paymentInstructions.trim() || draft.notes.trim()) && (
              <div className="border-t border-slate-200 pt-4 space-y-3 text-xs text-slate-600">
                {draft.paymentInstructions.trim() && (
                  <div>
                    <div className="font-semibold text-slate-800">Payment Instructions</div>
                    <p className="whitespace-pre-line mt-0.5">{draft.paymentInstructions}</p>
                  </div>
                )}
                {draft.notes.trim() && (
                  <div>
                    <div className="font-semibold text-slate-800">Additional Notes</div>
                    <p className="whitespace-pre-line mt-0.5">{draft.notes}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
