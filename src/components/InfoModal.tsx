import React, { useEffect, useState } from 'react';
import { Check, HelpCircle, MessageSquarePlus, ShieldCheck, X } from 'lucide-react';
import type { HelpTab } from './HelpCentrePage';
import { LifeHubLogo, LifeHubWordmark } from './LifeHubLogo';
import { useWorkspace } from '../context/WorkspaceContext';
import { useConsent } from '../context/ConsentContext';
import { useConsent } from '../context/ConsentContext';

export type InfoModalPage = 'about' | 'contact' | 'help' | 'privacy' | 'terms' | 'feedback' | null;

const HELP_ITEMS = [
  {
    q: 'Are my photos, PDFs, and documents uploaded to a server?',
    a: 'No. Core tools such as Image & Photo tools, PDF Merger/Splitter, Career CV Builder, Developer formatters, and Wallpaper Studio run locally inside your browser. Files stay on your device.',
  },
  {
    q: 'Do I need to create an account to use LifeHub tools?',
    a: 'No account is required. Every category and tool works immediately in guest mode, saving drafts, favorites, pinned tools, and recent history inside your browser storage.',
  },
  {
    q: 'What happens if I sign in with Google?',
    a: 'Signing in with Google optionally syncs your favorite tools, pinned dock, recent history, workspace items, study decks, and saved projects across your signed-in devices using Firebase.',
  },
  {
    q: 'How do I save Favourite Tools or pin them to the homepage?',
    a: 'Click the bookmark icon on any tool card to add it to Favourites, or click the pin icon to keep up to 8 daily tools in your homepage Quick Dock.',
  },
  {
    q: 'Can I install LifeHub on Android, tablet, or desktop?',
    a: 'Yes. Use the "Install App" button in the hero toolbar when supported by your browser, or choose "Add to Home Screen" / "Install App" from your browser menu.',
  },
];

export const InfoModal: React.FC<{
  page: InfoModalPage;
  onClose: () => void;
  onOpenHelpCentre?: (tab?: HelpTab) => void;
}> = ({
  page,
  onClose,
  onOpenHelpCentre,
}) => {
  const { t } = useWorkspace();
  const { consent, openPreferences } = useConsent();
  const { consent, openPreferences } = useConsent();
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [feedbackTopic, setFeedbackTopic] = useState<'Feature Request' | 'Bug Report' | 'General Feedback'>('Feature Request');
  const [submitted, setSubmitted] = useState(false);
  const [copiedContact, setCopiedContact] = useState(false);

  useEffect(() => {
    if (!page) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSubmitted(false);
        setCopiedContact(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, page]);

  if (!page) return null;

  const titles: Record<Exclude<InfoModalPage, null>, string> = {
    about: t.footerAbout,
    contact: t.footerContact,
    help: t.navHelp,
    privacy: t.footerPrivacy,
    terms: t.footerTerms,
    feedback: t.footerFeedback,
  };

  const resetFormStatus = () => {
    setSubmitted(false);
    setCopiedContact(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="info-modal-title"
      onClick={() => {
        resetFormStatus();
        onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-[#2878FF]/30 bg-white dark:bg-[#081426] p-6 sm:p-8 shadow-2xl space-y-5"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-[#2878FF]/20 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <LifeHubLogo variant="compact" />
            <span aria-hidden="true" className="text-slate-300 dark:text-[#2878FF]/40">/</span>
            <h2
              id="info-modal-title"
              className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white truncate"
            >
              {titles[page]}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              resetFormStatus();
              onClose();
            }}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-[#AFC4E8] hover:bg-slate-100 dark:hover:bg-[#172C49]"
            aria-label={t.commonClose}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {page === 'about' && (
          <div className="space-y-4 text-sm leading-relaxed text-slate-600 dark:text-[#AFC4E8]">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-[#081426] p-5 border border-[#2878FF]/30 flex items-center justify-center">
                <LifeHubLogo variant="main" surface="dark" showTagline />
              </div>
              <div className="rounded-2xl bg-white p-5 border border-slate-200 flex items-center justify-center">
                <LifeHubWordmark variant="light" surface="light" showTagline />
              </div>
            </div>
            <p>
              <strong className="text-slate-900 dark:text-white">LifeHub</strong> (“Everything
              You Need. All in One Place.”) is an open, free-to-use toolkit built so anyone around
              the world can complete everyday image, PDF, design, wallpaper, writing, business,
              study, social media, developer, and career workflows without paywalls or mandatory
              accounts.
            </p>
            <p>
              Unlike legacy web converters that upload private files to remote servers, LifeHub runs
              directly inside your browser using modern Web APIs and HTML5 Canvas whenever possible.
            </p>
            <p>
              Every tool works immediately in guest mode. Signing in with Google optionally syncs
              your favorites, pinned shortcuts, recently used tools, calendar notes, CVs, and
              creative projects across your devices.
            </p>
          </div>
        )}

        {page === 'help' && (
          <div className="space-y-4 text-sm text-slate-600 dark:text-[#AFC4E8]">
            <div className="rounded-2xl bg-[#102442] p-4 sm:p-5 border border-[#2878FF]/30 flex flex-wrap items-center justify-between gap-4">
              <LifeHubLogo variant="main" surface="dark" showTagline />
              {onOpenHelpCentre ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenHelpCentre('all');
                  }}
                  className="rounded-xl lh-accent-bg px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 transition"
                >
                  Open Full Help Centre &amp; Tutorials
                </button>
              ) : (
                <span className="text-xs text-[#AFC4E8]">Official Support &amp; Quick Guides</span>
              )}
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-blue-200/70 dark:border-[#2878FF]/30 bg-blue-50/70 dark:bg-[#172C49]/85 p-3.5 text-xs sm:text-sm">
              <HelpCircle className="h-5 w-5 text-blue-600 dark:text-[#2878FF] shrink-0 mt-0.5" />
              <p>
                Tip: Press <kbd className="rounded border border-slate-300 dark:border-[#2878FF]/30 px-1.5 py-0.5 font-mono text-[11px]">Ctrl+K</kbd> or{' '}
                <kbd className="rounded border border-slate-300 dark:border-[#2878FF]/30 px-1.5 py-0.5 font-mono text-[11px]">/</kbd> anywhere on desktop to jump directly to any tool or category.
              </p>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-[#2878FF]/20 rounded-xl border border-slate-200 dark:border-[#2878FF]/25 dark:bg-[#172C49]/60">
              {HELP_ITEMS.map((item) => (
                <div key={item.q} className="p-4 space-y-1.5">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {item.q}
                  </h3>
                  <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-[#AFC4E8]">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {page === 'privacy' && (
          <div className="space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
              <ShieldCheck className="h-5 w-5 shrink-0 mt-0.5" />
              <span>Your uploaded photos, PDFs, and editor files never leave your browser.</span>
            </div>
            <p>
              <strong className="text-slate-900 dark:text-slate-100">Local-First Processing:</strong>{' '}
              Image tools, PDF tools, design exports, wallpaper canvases, code formatters, password
              generators, and calculators run locally in browser memory.
            </p>
            <p>
              <strong className="text-slate-900 dark:text-slate-100">External Requests:</strong>{' '}
              Only tools explicitly marked as requiring live data—such as the Currency Converter
              (public rates from open.er-api.com) or optional AI Wallpaper server generation when
              configured—make external requests.
            </p>
            <p>
              <strong className="text-slate-900 dark:text-slate-100">Storage &amp; Accounts:</strong>{' '}
              Guest preferences (theme, favorites, recent tools, local drafts) stay in browser
              storage. When you optionally sign in with Google, preferences and saved workspace
              records sync privately under your authenticated user ID in Firebase Firestore.
            </p>
            <p>
              <strong className="text-slate-900 dark:text-slate-100">Cookies &amp; Advertising (GDPR):</strong>{' '}
              LifeHub prepares optional ad slots for Google AdSense in separated non-sensitive areas
              (never inside financial forms, editors, or camera previews). Personalized advertising
              cookies are never loaded without your explicit opt-in consent. Current setting:{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {!consent.decisionMade
                  ? 'Not set (optional ads blocked)'
                  : consent.personalizedAds
                  ? 'Personalized ads allowed'
                  : consent.advertising
                  ? 'Contextual ads only'
                  : 'Essential storage only'}
              </span>
              .
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openPreferences();
                }}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 dark:border-[#2878FF]/30 bg-slate-50 dark:bg-[#102442] px-4 py-2 text-xs font-semibold text-[#2878FF] dark:text-[#66A3FF] hover:border-[#2878FF] transition"
              >
                Manage Cookie &amp; Ad Preferences
              </button>
            </div>
          </div>
        )}

        {page === 'terms' && (
          <div className="space-y-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <p>
              LifeHub is provided free of charge for personal, educational, and everyday business
              workflows. No subscription or paid tier is required to access core tools.
            </p>
            <p>
              Outputs you generate in your browser—such as resized images, merged PDFs, CVs,
              invoices, QR codes, formatted code, and wallpapers—belong to you. Please verify
              financial, tax, legal, and official application figures independently before filing.
            </p>
            <p>
              We may display clearly labeled, non-intrusive partner or ad placements in dedicated
              sections to keep LifeHub sustainable without locking tools behind paywalls.
            </p>
          </div>
        )}

        {(page === 'contact' || page === 'feedback') && (
          <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
            <div className="flex flex-wrap items-start justify-between gap-3 text-slate-600 dark:text-slate-300">
              <div className="flex items-start gap-2.5 flex-1 min-w-[220px]">
                <MessageSquarePlus className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <p>
                  {page === 'feedback'
                    ? 'Share ideas for new LifeHub tools, report a bug, or tell us how we can make your daily workflow faster.'
                    : 'Need assistance or want to get in touch? Prepare your message below to open your email client or copy your formatted note.'}
                </p>
              </div>
              {onOpenHelpCentre && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenHelpCentre('support');
                  }}
                  className="rounded-xl border border-[#2878FF]/35 bg-blue-50/70 dark:bg-[#102442] px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-[#66A3FF] hover:border-[#2878FF] shrink-0"
                >
                  Open Full Support Form
                </button>
              )}
            </div>
            {submitted || copiedContact ? (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex items-center justify-between gap-3 text-emerald-800 dark:text-emerald-300">
                <div className="flex items-center gap-3">
                  <Check className="h-5 w-5 shrink-0" />
                  <span>
                    {copiedContact
                      ? 'Message copied to your clipboard.'
                      : 'Your email draft has been opened in your mail client. Thank you for reaching out!'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={resetFormStatus}
                  className="text-xs font-semibold underline shrink-0"
                >
                  {t.commonEdit}
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const prefix = page === 'feedback' ? `[${feedbackTopic}] ` : '';
                  const subject = encodeURIComponent(
                    `${prefix}LifeHub ${page === 'feedback' ? 'Feedback' : 'Contact'} from ${contactName || 'Visitor'}`
                  );
                  const body = encodeURIComponent(
                    `Topic: ${page === 'feedback' ? feedbackTopic : 'General Contact'}\nName: ${contactName}\nEmail: ${contactEmail}\n\n${contactMessage}`
                  );
                  window.location.href = `mailto:lifehub256@gmail.com?subject=${subject}&body=${body}`;
                  setSubmitted(true);
                }}
                className="space-y-3"
              >
                {page === 'feedback' && (
                  <div className="block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.helpFeedbackTopic}
                    </span>
                    <div className="mt-1.5 grid grid-cols-3 gap-2">
                      {(['Feature Request', 'Bug Report', 'General Feedback'] as const).map((topic) => (
                        <button
                          key={topic}
                          type="button"
                          onClick={() => setFeedbackTopic(topic)}
                          className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                            feedbackTopic === topic
                              ? 'border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {topic}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t.helpFeedbackName}</span>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t.helpFeedbackEmail}</span>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{t.helpFeedbackMessage}</span>
                  <textarea
                    rows={4}
                    required
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder={t.helpFeedbackMessage}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    {t.helpFeedbackSubmit}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const summary = `LifeHub ${page === 'feedback' ? feedbackTopic : 'Contact'}\nName: ${contactName || 'Visitor'}\nEmail: ${contactEmail || 'N/A'}\n\n${contactMessage || '(No message entered)'}`;
                      try {
                        await navigator.clipboard.writeText(summary);
                        setCopiedContact(true);
                      } catch {
                        // ignore clipboard failures
                      }
                    }}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500"
                  >
                    {copiedContact ? t.copiedLabel : t.copyLinkLabel}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
