import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FolderOpen,
  Image as ImageIcon,
  ImagePlus,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { calculateDocumentTotals, type DocumentLineItem } from '../../../utils/businessMath';
import { buildReceiptPdfBlob } from '../../../utils/businessPdf';
import { useWorkspace } from '../../../context/WorkspaceContext';
import { useNotifications } from '../../../context/NotificationContext';
import {
  downloadBlob,
  formatMoney,
  getCurrencyPrefix,
  readImageAsLogoDataUrl,
  WORLD_CURRENCIES,
} from './businessUi';

interface SavedReceiptRecord {
  id: string;
  savedAt: string;
  businessName: string;
  businessAddress: string;
  businessPhone: string;
  businessEmail: string;
  businessLogo: string;
  customerName: string;
  customerContact: string;
  receiptNumber: string;
  dateTime: string;
  currencyCode: string;
  paymentMethod: string;
  transactionRef: string;
  items: DocumentLineItem[];
  taxRatePct: number;
  discountValue: number;
  discountType: 'amount' | 'percent';
  thankYouMessage: string;
}

const RECEIPT_STORAGE_KEY = 'lifehub_saved_receipts_v1';

function readSavedReceipts(): SavedReceiptRecord[] {
  try {
    const raw = localStorage.getItem(RECEIPT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedReceiptRecord[]) : [];
  } catch {
    return [];
  }
}

function createBlankReceipt(defaultCurrency: string): Omit<SavedReceiptRecord, 'savedAt'> {
  const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  return {
    id: `rcpt_${Date.now()}`,
    businessName: '',
    businessAddress: '',
    businessPhone: '',
    businessEmail: '',
    businessLogo: '',
    customerName: '',
    customerContact: '',
    receiptNumber: `RCPT-${String(Math.floor(10000 + Math.random() * 89999))}`,
    dateTime: nowLocal,
    currencyCode: defaultCurrency || 'USD',
    paymentMethod: 'Card',
    transactionRef: '',
    items: [{ id: 'ritem_1', description: '', qty: 1, unitPrice: 0 }],
    taxRatePct: 0,
    discountValue: 0,
    discountType: 'amount',
    thankYouMessage: 'Thank you for your business!',
  };
}

export const ReceiptTool: React.FC = () => {
  const { currency } = useWorkspace();
  const { notify } = useNotifications();

  const [draft, setDraft] = useState<Omit<SavedReceiptRecord, 'savedAt'>>(() =>
    createBlankReceipt(currency)
  );
  const [savedList, setSavedList] = useState<SavedReceiptRecord[]>(() => readSavedReceipts());
  const [showSaved, setShowSaved] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const totals = useMemo(
    () =>
      calculateDocumentTotals({
        items: draft.items,
        taxRatePct: draft.taxRatePct,
        discountValue: draft.discountValue,
        discountType: draft.discountType,
        shippingFee: 0,
      }),
    [draft.items, draft.taxRatePct, draft.discountValue, draft.discountType]
  );

  const filteredSaved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return savedList;
    return savedList.filter(
      (r) =>
        r.receiptNumber.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.businessName.toLowerCase().includes(q) ||
        r.transactionRef.toLowerCase().includes(q)
    );
  }, [savedList, searchQuery]);

  const updateField = <K extends keyof Omit<SavedReceiptRecord, 'savedAt'>>(
    key: K,
    value: Omit<SavedReceiptRecord, 'savedAt'>[K]
  ) => {
    setErrorMsg(null);
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readImageAsLogoDataUrl(file, 260);
      updateField('businessLogo', dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load logo image.');
    }
    e.target.value = '';
  };

  const addItem = () => {
    setDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: `ritem_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, description: '', qty: 1, unitPrice: 0 },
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
      setErrorMsg('A receipt must contain at least one item.');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== id),
    }));
  };

  const validateReceipt = (): boolean => {
    if (!draft.businessName.trim()) {
      setErrorMsg('Please enter the business name.');
      return false;
    }
    if (draft.items.every((it) => !it.description.trim() && it.unitPrice <= 0)) {
      setErrorMsg('Enter at least one purchased item or price.');
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const handleSaveReceipt = () => {
    if (!validateReceipt()) return;
    const record: SavedReceiptRecord = {
      ...draft,
      savedAt: new Date().toISOString(),
    };
    const next = [record, ...savedList.filter((r) => r.id !== record.id)].slice(0, 60);
    setSavedList(next);
    try {
      localStorage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      setErrorMsg('Local storage limit reached. Delete older saved receipts to free space.');
      return;
    }
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1800);
    notify({
      title: 'Receipt saved',
      message: `Saved ${record.receiptNumber} locally.`,
      type: 'success',
    });
  };

  const handleDownloadPdf = async () => {
    if (!validateReceipt()) return;
    setExportingPdf(true);
    try {
      const blob = await buildReceiptPdfBlob({
        businessName: draft.businessName,
        businessAddress: draft.businessAddress,
        businessPhone: draft.businessPhone,
        businessEmail: draft.businessEmail,
        businessLogo: draft.businessLogo || undefined,
        customerName: draft.customerName || 'Walk-in Customer',
        customerContact: draft.customerContact,
        receiptNumber: draft.receiptNumber || 'RCPT-001',
        dateTime: draft.dateTime.replace('T', ' '),
        paymentMethod: draft.paymentMethod,
        transactionRef: draft.transactionRef,
        currencyPrefix: getCurrencyPrefix(draft.currencyCode),
        items: draft.items,
        taxRatePct: draft.taxRatePct,
        totals,
        thankYouMessage: draft.thankYouMessage,
      });
      const safeNum = (draft.receiptNumber || 'receipt').replace(/[^a-zA-Z0-9_-]/g, '_');
      downloadBlob(blob, `${safeNum}.pdf`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF generation failed.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDownloadPng = () => {
    if (!validateReceipt()) return;
    const canvas = canvasRef.current || document.createElement('canvas');
    canvasRef.current = canvas;
    const width = 680;
    const height = 470 + draft.items.length * 32;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, width - 32, height - 32);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(draft.businessName || 'Business Name', 42, 64);

    ctx.fillStyle = '#64748B';
    ctx.font = '14px sans-serif';
    ctx.fillText(
      [draft.businessAddress, draft.businessPhone].filter(Boolean).join(' · ') || 'Payment Receipt',
      42,
      88
    );

    ctx.fillStyle = '#2563EB';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`RECEIPT #${draft.receiptNumber}`, 42, 128);

    ctx.fillStyle = '#334155';
    ctx.font = '14px sans-serif';
    ctx.fillText(`Date: ${draft.dateTime.replace('T', ' ')}`, 42, 154);
    ctx.fillText(`Customer: ${draft.customerName || 'Walk-in Customer'}`, 42, 176);
    ctx.fillText(
      `Method: ${draft.paymentMethod}${draft.transactionRef ? ` · Ref: ${draft.transactionRef}` : ''}`,
      42,
      198
    );

    let y = 236;
    ctx.strokeStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.moveTo(42, y - 16);
    ctx.lineTo(width - 42, y - 16);
    ctx.stroke();

    for (const item of draft.items) {
      ctx.fillStyle = '#0F172A';
      ctx.font = '14px sans-serif';
      ctx.fillText(`${item.description || 'Item'} (x${item.qty})`, 42, y);
      const val = formatMoney(item.qty * item.unitPrice, draft.currencyCode);
      const w = ctx.measureText(val).width;
      ctx.fillText(val, width - 42 - w, y);
      y += 28;
    }

    y += 10;
    ctx.beginPath();
    ctx.moveTo(42, y - 16);
    ctx.lineTo(width - 42, y - 16);
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.fillText(`Subtotal: ${formatMoney(totals.subtotal, draft.currencyCode)}`, 42, y);
    y += 22;
    if (totals.discountAmount > 0) {
      ctx.fillText(`Discount: -${formatMoney(totals.discountAmount, draft.currencyCode)}`, 42, y);
      y += 22;
    }
    ctx.fillText(`Tax (${draft.taxRatePct}%): ${formatMoney(totals.taxAmount, draft.currencyCode)}`, 42, y);
    y += 32;

    ctx.fillStyle = '#047857';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`TOTAL PAID: ${formatMoney(totals.grandTotal, draft.currencyCode)}`, 42, y);

    if (draft.thankYouMessage.trim()) {
      ctx.fillStyle = '#64748B';
      ctx.font = '13px sans-serif';
      ctx.fillText(draft.thankYouMessage, 42, y + 36);
    }

    canvas.toBlob((blob) => {
      if (blob) {
        const safeNum = (draft.receiptNumber || 'receipt').replace(/[^a-zA-Z0-9_-]/g, '_');
        downloadBlob(blob, `${safeNum}.png`);
      }
    }, 'image/png');
  };

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDraft(createBlankReceipt(currency));
              setErrorMsg(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" /> New Receipt
          </button>
          <button
            type="button"
            onClick={() => setShowSaved((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <FolderOpen className="w-3.5 h-3.5" /> Saved Receipts ({savedList.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveReceipt}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {savedToast ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Save className="w-3.5 h-3.5" />}
            {savedToast ? 'Saved' : 'Save'}
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ImageIcon className="w-3.5 h-3.5" /> PNG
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
            <Download className="w-3.5 h-3.5" /> {exportingPdf ? 'Generating...' : 'Download PDF'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="no-print rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {showSaved && (
        <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Saved Receipts ({savedList.length})
            </h3>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search receipt #, customer, ref..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowSaved(false)}
                className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {filteredSaved.length === 0 ? (
            <p className="text-xs text-slate-500">No matching receipts found.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredSaved.map((rcpt) => {
                const t = calculateDocumentTotals({
                  items: rcpt.items,
                  taxRatePct: rcpt.taxRatePct,
                  discountValue: rcpt.discountValue,
                  discountType: rcpt.discountType,
                });
                return (
                  <div
                    key={rcpt.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50 dark:bg-slate-950/60"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const { savedAt: _s, ...rest } = rcpt;
                        setDraft(rest);
                        setShowSaved(false);
                      }}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-xs font-semibold text-blue-600 dark:text-blue-400 truncate">
                        {rcpt.receiptNumber}
                      </div>
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {rcpt.customerName || 'Walk-in Customer'}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500">
                        {formatMoney(t.grandTotal, rcpt.currencyCode)} · {rcpt.dateTime.slice(0, 10)}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = savedList.filter((x) => x.id !== rcpt.id);
                        setSavedList(next);
                        localStorage.setItem(RECEIPT_STORAGE_KEY, JSON.stringify(next));
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                      aria-label={`Delete ${rcpt.receiptNumber}`}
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
        {/* Form */}
        <div className="no-print lg:col-span-6 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Business Details
              </h3>
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                <ImagePlus className="w-3.5 h-3.5" /> {draft.businessLogo ? 'Change Logo' : 'Add Logo'}
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Business Name *"
                value={draft.businessName}
                onChange={(e) => updateField('businessName', e.target.value)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                placeholder="Business Phone"
                value={draft.businessPhone}
                onChange={(e) => updateField('businessPhone', e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <input
                type="email"
                placeholder="Business Email"
                value={draft.businessEmail}
                onChange={(e) => updateField('businessEmail', e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                placeholder="Business Address"
                value={draft.businessAddress}
                onChange={(e) => updateField('businessAddress', e.target.value)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Customer & Payment
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Customer Name"
                value={draft.customerName}
                onChange={(e) => updateField('customerName', e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                placeholder="Customer Phone or Email"
                value={draft.customerContact}
                onChange={(e) => updateField('customerContact', e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                placeholder="Receipt #"
                value={draft.receiptNumber}
                onChange={(e) => updateField('receiptNumber', e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
              <input
                type="datetime-local"
                value={draft.dateTime}
                onChange={(e) => updateField('dateTime', e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <select
                value={draft.paymentMethod}
                onChange={(e) => updateField('paymentMethod', e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option>Cash</option>
                <option>Card</option>
                <option>Mobile Money</option>
                <option>Bank Transfer</option>
                <option>Cheque</option>
                <option>Other</option>
              </select>
              <input
                type="text"
                placeholder="Transaction Reference (Optional)"
                value={draft.transactionRef}
                onChange={(e) => updateField('transactionRef', e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
              <select
                value={draft.currencyCode}
                onChange={(e) => updateField('currencyCode', e.target.value)}
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {WORLD_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Purchased Products
              </h3>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus className="w-3.5 h-3.5" /> Add Product
              </button>
            </div>
            {draft.items.map((item, idx) => (
              <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder={`Product ${idx + 1}`}
                  value={item.description}
                  onChange={(e) => updateItem(item.id, { description: e.target.value })}
                  className="col-span-6 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                />
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={item.qty}
                  onChange={(e) => updateItem(item.id, { qty: Math.max(0, Number(e.target.value) || 0) })}
                  className="col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={item.unitPrice}
                  onChange={(e) => updateItem(item.id, { unitPrice: Math.max(0, Number(e.target.value) || 0) })}
                  className="col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="col-span-1 flex justify-center text-slate-400 hover:text-rose-500"
                  aria-label="Remove product"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Tax (%)</label>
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
            </div>
            <input
              type="text"
              placeholder="Thank-you message"
              value={draft.thankYouMessage}
              onChange={(e) => updateField('thankYouMessage', e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Receipt Live Sheet */}
        <div className="lg:col-span-6 flex justify-center">
          <div className="print-sheet w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-700 bg-white text-slate-900 p-6 shadow-sm space-y-4">
            <div className="text-center border-b border-dashed border-slate-300 pb-4 space-y-1">
              {draft.businessLogo && (
                <img
                  src={draft.businessLogo}
                  alt="Logo"
                  className="mx-auto h-12 w-12 object-contain mb-2"
                />
              )}
              <h2 className="text-lg font-bold text-slate-900">
                {draft.businessName || 'Your Business Name'}
              </h2>
              {draft.businessAddress && <p className="text-xs text-slate-500">{draft.businessAddress}</p>}
              {(draft.businessPhone || draft.businessEmail) && (
                <p className="text-xs text-slate-500">
                  {[draft.businessPhone, draft.businessEmail].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>

            <div className="text-xs space-y-1 text-slate-600">
              <div className="flex justify-between">
                <span className="font-semibold text-blue-600">PAYMENT RECEIPT</span>
                <span className="font-mono font-semibold text-slate-900">{draft.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Date & Time</span>
                <span className="font-mono">{draft.dateTime.replace('T', ' ')}</span>
              </div>
              <div className="flex justify-between">
                <span>Customer</span>
                <span className="font-medium text-slate-900">
                  {draft.customerName || 'Walk-in Customer'}
                </span>
              </div>
              {draft.customerContact && (
                <div className="flex justify-between">
                  <span>Contact</span>
                  <span>{draft.customerContact}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Payment Method</span>
                <span className="font-medium">{draft.paymentMethod}</span>
              </div>
              {draft.transactionRef && (
                <div className="flex justify-between">
                  <span>Reference</span>
                  <span className="font-mono">{draft.transactionRef}</span>
                </div>
              )}
            </div>

            <div className="border-y border-dashed border-slate-300 py-3 space-y-1.5 text-xs">
              {draft.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-2">
                  <span className="text-slate-700">
                    {item.description || 'Item'} <span className="text-slate-400">×{item.qty}</span>
                  </span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {formatMoney(item.qty * item.unitPrice, draft.currencyCode)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs">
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
              <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-bold text-slate-900">
                <span>TOTAL PAID</span>
                <span className="font-mono tabular-nums text-emerald-700">
                  {formatMoney(totals.grandTotal, draft.currencyCode)}
                </span>
              </div>
            </div>

            {draft.thankYouMessage.trim() && (
              <p className="text-center text-xs text-slate-500 pt-2 border-t border-dashed border-slate-200">
                {draft.thankYouMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
