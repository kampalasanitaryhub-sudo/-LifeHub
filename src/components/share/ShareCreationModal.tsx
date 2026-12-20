import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Lock,
  Share2,
  ShieldCheck,
  ShieldOff,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import {
  createConfirmedPublicShare,
  findActiveShareForSourceKey,
  revokeConfirmedPublicShare,
  SHARES_CHANGED_EVENT,
  type OwnedShareRecord,
  type ShareDraftRequest,
} from '../../utils/shareService';
import {
  buildAbsoluteShareUrl,
  buildCreationSharePayload,
} from '../../utils/shareUtils';

interface ShareCreationModalProps {
  draft: ShareDraftRequest | null;
  onDownload?: () => void;
  onClose: () => void;
  onRevoked?: (shareId: string) => void;
}

export const ShareCreationModal: React.FC<ShareCreationModalProps> = ({
  draft,
  onDownload,
  onClose,
  onRevoked,
}) => {
  const { t, openShareModal } = useWorkspace();
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeShare, setActiveShare] = useState<OwnedShareRecord | undefined>(undefined);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!draft) {
      setConfirmed(false);
      setError(null);
      setActiveShare(undefined);
      setCopied(false);
      return;
    }
    const refresh = () => {
      setActiveShare(findActiveShareForSourceKey(draft.sourceKey));
    };
    refresh();
    setConfirmed(false);
    setError(null);
    window.addEventListener(SHARES_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(SHARES_CHANGED_EVENT, refresh);
  }, [draft]);

  if (!draft) return null;

  const shareUrl = activeShare ? buildAbsoluteShareUrl(`#share/${activeShare.shareId}`) : '';

  const handleCreateShare = async () => {
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createConfirmedPublicShare(draft, true);
      setActiveShare(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.commonError);
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    if (!activeShare) return;
    setBusy(true);
    setError(null);
    try {
      const revokedId = activeShare.shareId;
      await revokeConfirmedPublicShare(revokedId);
      setActiveShare(undefined);
      setConfirmed(false);
      onRevoked?.(revokedId);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.commonError);
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleOpenMultiChannelShare = () => {
    if (!activeShare) return;
    const payload = buildCreationSharePayload({
      shareId: activeShare.shareId,
      title: activeShare.title,
      subtitle: activeShare.subtitle,
      toolId: activeShare.toolId,
      previewDataUrl: activeShare.previewDataUrl,
      paletteColors: activeShare.paletteColors,
      onDownload,
    });
    onClose();
    openShareModal(payload);
  };

  const modalNode = (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-creation-modal-title"
      onClick={() => !busy && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-[#2878FF]/35 bg-white dark:bg-[#081426] p-5 sm:p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-[#2878FF]/20 pb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2878FF] to-[#7654E8] text-white shrink-0">
              {activeShare ? <Share2 className="h-4.5 w-4.5" /> : <Lock className="h-4.5 w-4.5" />}
            </span>
            <div className="min-w-0">
              <h2
                id="share-creation-modal-title"
                className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate"
              >
                {activeShare ? t.shareCreationLabel : t.sharePermissionTitle}
              </h2>
              <p className="text-xs text-slate-500 dark:text-[#AFC4E8] truncate">
                {draft.title}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label={t.commonClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Preview Card */}
        <div className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] p-3.5 space-y-2.5">
          {draft.previewDataUrl && (
            <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-[#2878FF]/20 bg-slate-100 dark:bg-[#081426] flex items-center justify-center max-h-40">
              <img
                src={draft.previewDataUrl}
                alt={draft.title}
                className="max-h-40 w-auto object-contain"
              />
            </div>
          )}

          {!draft.previewDataUrl && draft.paletteColors && draft.paletteColors.length > 0 && (
            <div className="flex h-12 w-full rounded-lg overflow-hidden border border-slate-200 dark:border-[#2878FF]/20">
              {draft.paletteColors.map((hex) => (
                <div
                  key={hex}
                  className="flex-1 h-full"
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
            </div>
          )}

          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
              {draft.title}
            </div>
            {draft.subtitle && (
              <div className="text-xs text-slate-500 dark:text-[#AFC4E8] truncate">
                {draft.subtitle}
              </div>
            )}
          </div>

          {!draft.previewDataUrl && !draft.paletteColors?.length && draft.contentText && (
            <p className="text-xs text-slate-600 dark:text-[#AFC4E8] line-clamp-3 leading-relaxed border-t border-slate-200/70 dark:border-[#2878FF]/15 pt-2">
              {draft.contentText}
            </p>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200">
            {error}
          </div>
        )}

        {activeShare ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {t.shareActiveBadge}
              </span>
              <button
                type="button"
                onClick={() => {
                  window.location.hash = `#share/${activeShare.shareId}`;
                  onClose();
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
              >
                <span>{t.commonPreview}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-[#AFC4E8]">
                {t.shareModalDirectLinkLabel}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  onFocus={(e) => e.target.select()}
                  aria-label={t.shareModalDirectLinkLabel}
                  className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2 font-mono text-xs text-slate-800 dark:text-[#E2EBFA] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl lh-accent-bg px-3.5 py-2 text-xs font-semibold text-white"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? t.copiedLabel : t.copyLinkLabel}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#2878FF]/20">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRevoke()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 disabled:opacity-50 transition"
              >
                <ShieldOff className="h-3.5 w-3.5" />
                {t.shareRevokeAccessBtn}
              </button>

              <div className="flex items-center gap-2">
                {onDownload && (
                  <button
                    type="button"
                    onClick={onDownload}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t.commonDownload}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleOpenMultiChannelShare}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  {t.footerShare}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-blue-200/80 dark:border-[#2878FF]/30 bg-blue-50/70 dark:bg-[#102442] p-3.5 flex items-start gap-2.5">
              <ShieldCheck className="h-4.5 w-4.5 text-[#2878FF] dark:text-[#66A3FF] shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed text-slate-700 dark:text-[#AFC4E8]">
                {t.sharePermissionPrivacyNote}
              </p>
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442]/70 p-3 hover:border-[#2878FF]/60 transition">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded accent-[#2878FF] shrink-0"
              />
              <span className="text-xs font-medium text-slate-800 dark:text-white leading-relaxed">
                {t.sharePermissionCheckboxLabel}
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {onDownload && (
                <button
                  type="button"
                  onClick={onDownload}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8] hover:border-[#2878FF] me-auto"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.commonDownload}
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#AFC4E8]"
              >
                {t.commonCancel}
              </button>
              <button
                type="button"
                disabled={!confirmed || busy}
                onClick={() => void handleCreateShare()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-45 transition"
              >
                <Share2 className="h-3.5 w-3.5" />
                {busy ? t.commonLoading : t.shareCreateLinkBtn}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalNode;
  return createPortal(modalNode, document.body);
};
