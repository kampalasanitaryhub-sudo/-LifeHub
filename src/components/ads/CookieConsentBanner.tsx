import React, { useEffect, useState } from 'react';
import { Cookie, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { useConsent } from '../../context/ConsentContext';
import { adsenseConfig, isAdSenseConfigured } from '../../config/adsenseConfig';

interface CookieConsentBannerProps {
  onOpenPrivacy: () => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({ onOpenPrivacy }) => {
  const {
    consent,
    preferencesOpen,
    bannerVisible,
    acceptAllAds,
    rejectOptional,
    savePreferences,
    openPreferences,
    closePreferences,
  } = useConsent();

  const [draftAdvertising, setDraftAdvertising] = useState(consent.advertising);
  const [draftPersonalized, setDraftPersonalized] = useState(consent.personalizedAds);

  useEffect(() => {
    if (preferencesOpen) {
      setDraftAdvertising(consent.advertising);
      setDraftPersonalized(consent.personalizedAds);
    }
  }, [consent.advertising, consent.personalizedAds, preferencesOpen]);

  useEffect(() => {
    if (!preferencesOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePreferences();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closePreferences, preferencesOpen]);

  const adsConfigured = isAdSenseConfigured(adsenseConfig);

  return (
    <>
      {/* Compact bottom consent notice (respects mobile tab bar height & stays uncluttered) */}
      {bannerVisible && (
        <aside
          role="region"
          aria-label="Cookie and privacy consent"
          className="fixed bottom-16 inset-x-3 lg:bottom-4 lg:start-4 lg:end-auto lg:max-w-lg z-40 no-print"
        >
          <div className="rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white/97 dark:bg-[#0B1B33]/97 backdrop-blur-xl p-4 shadow-[0_18px_42px_-12px_rgba(8,20,38,0.45)] space-y-3">
            <div className="flex items-start gap-2.5">
              <Cookie className="h-4 w-4 text-[#2878FF] dark:text-[#66A3FF] shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed text-slate-700 dark:text-[#CBD8F0]">
                LifeHub uses essential browser storage to keep your preferences and local tools
                working.{' '}
                {adsConfigured
                  ? 'With your consent, Google AdSense may use cookies to show contextual or personalized ads that help keep LifeHub free.'
                  : 'No advertising cookies or personalized ads are active right now; you can set your preference in advance for future AdSense support.'}{' '}
                <button
                  type="button"
                  onClick={onOpenPrivacy}
                  className="font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline whitespace-nowrap"
                >
                  Privacy Policy
                </button>
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={openPreferences}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-slate-50 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-[#CBD8F0] hover:border-[#2878FF] transition whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Customize</span>
              </button>
              <button
                type="button"
                onClick={rejectOptional}
                className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-slate-200 dark:border-[#2878FF]/25 bg-white dark:bg-[#172C49] px-3.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-white hover:border-[#2878FF] transition whitespace-nowrap"
              >
                Essential Only
              </button>
              <button
                type="button"
                onClick={acceptAllAds}
                className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-3.5 py-1.5 text-xs font-semibold text-white hover:brightness-110 transition whitespace-nowrap"
              >
                Accept All
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Full Preferences Dialog */}
      {preferencesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cookie-prefs-title"
          onClick={closePreferences}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#081426] p-5 sm:p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-[#2878FF]/20 pb-3.5">
              <div className="space-y-1">
                <h2
                  id="cookie-prefs-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2"
                >
                  <ShieldCheck className="h-5 w-5 text-[#2878FF] dark:text-[#66A3FF]" />
                  <span>Cookie &amp; Ad Preferences</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-[#AFC4E8]">
                  Manage how browser storage and future Google AdSense advertising cookies are used.
                </p>
              </div>
              <button
                type="button"
                onClick={closePreferences}
                aria-label="Close cookie preferences"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-[#AFC4E8] hover:bg-slate-100 dark:hover:bg-[#172C49]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Essential Storage */}
              <div className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-slate-50/80 dark:bg-[#102442] p-4 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Essential Storage
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-[#AFC4E8]">
                    Required for theme settings, language selection, local tool drafts, favorites,
                    and sign-in security. Always active.
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-emerald-700 dark:text-emerald-400 pt-0.5">
                  Always On
                </span>
              </div>

              {/* Contextual / Non-Personalized Ads */}
              <label className="rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442] p-4 flex items-start justify-between gap-4 cursor-pointer hover:border-[#2878FF]/50 transition">
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Advertising &amp; Contextual Ads
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-[#AFC4E8]">
                    Allows Google AdSense to display clearly labeled non-personalized ads outside
                    protected financial, editor, and camera workspaces when configured.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draftAdvertising}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setDraftAdvertising(checked);
                    if (!checked) setDraftPersonalized(false);
                  }}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#2878FF]"
                />
              </label>

              {/* Personalized Ads */}
              <label
                className={`rounded-xl border border-slate-200 dark:border-[#2878FF]/20 bg-white dark:bg-[#102442] p-4 flex items-start justify-between gap-4 transition ${
                  draftAdvertising ? 'cursor-pointer hover:border-[#2878FF]/50' : 'opacity-60'
                }`}
              >
                <div className="space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Personalized Advertising (GDPR Opt-In)
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-[#AFC4E8]">
                    Allows ads to be tailored based on your interests and prior visits. Never loaded
                    unless you explicitly enable this option.
                  </p>
                </div>
                <input
                  type="checkbox"
                  disabled={!draftAdvertising}
                  checked={draftAdvertising && draftPersonalized}
                  onChange={(e) => setDraftPersonalized(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#2878FF]"
                />
              </label>
            </div>

            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-[#7B96C2]">
              You can change or withdraw your consent at any time using the &ldquo;Cookie
              Preferences&rdquo; link in the footer.{' '}
              <button
                type="button"
                onClick={() => {
                  closePreferences();
                  onOpenPrivacy();
                }}
                className="font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:underline"
              >
                Read Privacy Policy
              </button>
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 dark:border-[#2878FF]/20 pt-4">
              <button
                type="button"
                onClick={rejectOptional}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-[#2878FF]/25 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-[#CBD8F0] hover:border-[#2878FF] transition"
              >
                Essential Only
              </button>
              <button
                type="button"
                onClick={() =>
                  savePreferences({
                    advertising: draftAdvertising,
                    personalizedAds: draftAdvertising && draftPersonalized,
                  })
                }
                className="min-h-[40px] rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
