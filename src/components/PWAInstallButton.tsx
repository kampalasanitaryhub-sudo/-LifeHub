import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { useWorkspace } from '../context/WorkspaceContext';
import { LifeHubLogo } from './LifeHubLogo';

export const PWAInstallButton: React.FC<{ label?: string }> = ({ label }) => {
  const { t } = useWorkspace();
  const effectiveLabel = label || t.installApp;
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" />
        <span>{effectiveLabel}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 transition whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-3.5 w-3.5" />
          <span>{effectiveLabel}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
            <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 dark:border-blue-900/60 bg-white dark:bg-[#081426] shadow-2xl">
              <div className="bg-[#081426] px-6 py-5 border-b border-blue-900/50">
                <LifeHubLogo variant="main" surface="dark" showTagline />
              </div>
              <div className="p-6 space-y-3">
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {effectiveLabel}
                </h3>
                <p className="text-sm text-slate-600 dark:text-[#AFC4E8] leading-relaxed">
                  1. Tap the <strong>Share</strong> icon in Safari’s toolbar.
                  <br />
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-full rounded-xl bg-gradient-to-r from-[#2878FF] to-[#7654E8] py-2.5 text-sm font-semibold text-white hover:brightness-110 transition"
                >
                  {t.commonClose}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { t } = useWorkspace();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 start-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>{t.pwaOfflineBanner}</span>
    </div>
  );
};
