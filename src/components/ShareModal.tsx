import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Mail,
  MessageCircle,
  Send,
  Share2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  buildAbsoluteShareUrl,
  buildShareMessage,
  type SharePayload,
} from '../utils/shareUtils';
import { LifeHubLogo } from './LifeHubLogo';

interface ShareModalProps {
  payload: SharePayload | null;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({ payload, onClose }) => {
  const { t } = useWorkspace();
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);

  if (!payload) return null;

  const shareUrl = buildAbsoluteShareUrl(payload.hashRoute);
  const shareMessage = buildShareMessage(payload, shareUrl);
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedMessage = encodeURIComponent(shareMessage);
  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const modalHeading =
    payload.kind === 'tool'
      ? t.shareToolLabel
      : payload.kind === 'category'
      ? t.shareCategoryLabel
      : payload.kind === 'creation'
      ? t.shareCreationLabel
      : t.inviteFriendsTitle;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleNativeShare = async () => {
    if (!supportsNativeShare) return;
    try {
      await navigator.share({
        title: payload.title,
        text: shareMessage,
        url: shareUrl,
      });
    } catch {
      // user cancelled or unavailable
    }
  };

  const channelLinks = [
    {
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encodedMessage}`,
      icon: MessageCircle,
      accent: 'hover:border-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/35',
    },
    {
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(
        shareMessage.replace(shareUrl, '').trim() || payload.title
      )}`,
      icon: Send,
      accent: 'hover:border-sky-500 hover:bg-sky-50 dark:hover:bg-sky-950/35',
    },
    {
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      icon: Share2,
      accent: 'hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/35',
    },
    {
      label: 'Email',
      href: `mailto:?subject=${encodeURIComponent(payload.title)}&body=${encodedMessage}`,
      icon: Mail,
      accent: 'hover:border-violet-500 hover:bg-violet-50 dark:hover:bg-violet-950/35',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#081426] p-5 sm:p-6 shadow-2xl space-y-5"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-[#2878FF]/20 pb-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <LifeHubLogo variant="compact" />
            <h2
              id="share-modal-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white truncate"
            >
              {modalHeading}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.commonClose}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 dark:text-[#AFC4E8] hover:bg-slate-100 dark:hover:bg-[#172C49]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Share preview box */}
        <div className="rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] p-4 space-y-3">
          {payload.previewDataUrl && (
            <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-[#2878FF]/20 bg-slate-100 dark:bg-[#081426] flex items-center justify-center max-h-44">
              <img
                src={payload.previewDataUrl}
                alt={payload.title}
                className="max-h-44 w-auto object-contain"
              />
            </div>
          )}

          {!payload.previewDataUrl && payload.paletteColors && payload.paletteColors.length > 0 && (
            <div className="flex h-12 w-full rounded-lg overflow-hidden border border-slate-200 dark:border-[#2878FF]/20">
              {payload.paletteColors.map((hex) => (
                <div
                  key={hex}
                  title={hex}
                  className="flex-1 h-full"
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          )}

          <div className="space-y-1">
            <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {payload.title}
            </p>
            {payload.description && (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-[#AFC4E8] line-clamp-3">
                {payload.description}
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200/80 dark:border-[#2878FF]/20 bg-white/80 dark:bg-[#081426]/65 px-3 py-2 text-[11px] leading-relaxed text-slate-600 dark:text-[#AFC4E8] break-words">
            {shareMessage}
          </div>
        </div>

        {/* Copy link row */}
        <div className="space-y-2">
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
              className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-2.5 font-mono text-xs text-slate-800 dark:text-[#E2EBFA] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl lh-accent-bg px-4 py-2 text-xs font-semibold text-white shadow-sm hover:brightness-110 transition"
            >
              {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedLink ? t.copiedLabel : t.copyLinkLabel}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => void handleCopyMessage()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E2EBFA] hover:border-[#2878FF] transition"
            >
              {copiedMessage ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedMessage ? t.shareModalMessageCopiedLabel : t.shareModalCopyMessageLabel}
              </span>
            </button>

            {payload.onDownload && (
              <button
                type="button"
                onClick={payload.onDownload}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#E2EBFA] hover:border-[#2878FF] transition"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{t.commonDownload}</span>
              </button>
            )}
          </div>
        </div>

        {/* Share Channels */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-600 dark:text-[#AFC4E8]">
            {t.shareModalChannelsLabel}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {channelLinks.map((ch) => {
              const Icon = ch.icon;
              return (
                <a
                  key={ch.label}
                  href={ch.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#102442] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-white transition-colors ${ch.accent}`}
                >
                  <Icon className="h-4 w-4" />
                  {ch.label}
                </a>
              );
            })}
          </div>
          {!supportsNativeShare && (
            <p className="text-[11px] text-slate-500 dark:text-[#AFC4E8]/80">
              {t.shareModalFallbackNote}
            </p>
          )}
        </div>

        {supportsNativeShare && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-blue-500/40 bg-blue-50 dark:bg-[#2878FF]/15 px-4 py-2.5 text-sm font-semibold text-blue-700 dark:text-[#66A3FF] hover:bg-blue-100 dark:hover:bg-[#2878FF]/25 transition-colors"
          >
            <Share2 className="h-4 w-4" />
            {t.shareModalNativeShareBtn}
          </button>
        )}
      </div>
    </div>
  );
};
