import React, { useEffect, useRef, useState } from 'react';
import {
  adsenseConfig,
  canRenderAdPlacement,
  getResolvedAdSlotId,
  type AdPlacementKey,
  type AdUnitVariant,
} from '../../config/adsenseConfig';
import { useConsent } from '../../context/ConsentContext';

export interface AdUnitProps {
  /** Logical placement key mapped in adsenseConfig.ts. */
  placement: AdPlacementKey;
  /** Responsive ad format layout. */
  variant?: AdUnitVariant;
  /** Optional active tool ID used to block ads inside protected tools/editors/financial forms. */
  toolId?: string;
  /** Optional logical area name used to block ads inside protected views (e.g. 'support-form', 'workspace'). */
  area?: string;
  /** Optional explicit 10-digit AdSense slot ID override. */
  slotIdOverride?: string;
  /** Optional spacing/layout classes. */
  className?: string;
}

/**
 * Reusable, responsive Google AdSense container for LifeHub.
 *
 * Safeguards:
 * - Renders nothing (zero empty space, zero fake ads) when AdSense is not configured,
 *   when inside a protected area/tool, when the user has not granted advertising consent,
 *   when blocked by an ad blocker, or when AdSense marks the unit as "unfilled".
 * - Clearly labeled "Advertisement" and visually separated from interactive tools.
 * - Never overflows on Android phones, tablets, or desktops.
 */
export const AdUnit: React.FC<AdUnitProps> = ({
  placement,
  variant,
  toolId,
  area,
  slotIdOverride,
  className = '',
}) => {
  const { consent, adsScriptBlocked } = useConsent();
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef(false);
  const [collapsed, setCollapsed] = useState(false);

  const resolvedVariant: AdUnitVariant =
    variant ?? adsenseConfig.placements[placement]?.defaultVariant ?? 'horizontal';
  const slotId = getResolvedAdSlotId(placement, slotIdOverride, adsenseConfig);

  const eligible =
    !collapsed &&
    !adsScriptBlocked &&
    consent.decisionMade &&
    consent.advertising &&
    canRenderAdPlacement(placement, { toolId, area, slotIdOverride });

  useEffect(() => {
    setCollapsed(false);
    pushedRef.current = false;
  }, [placement, slotId, consent.advertising, consent.personalizedAds]);

  useEffect(() => {
    if (!eligible || typeof window === 'undefined') return;
    const insEl = insRef.current;
    if (!insEl) return;

    // Observe AdSense unfilled status so empty slots collapse instead of leaving blank space
    const observer = new MutationObserver(() => {
      const status = insEl.getAttribute('data-ad-status');
      if (status === 'unfilled') {
        setCollapsed(true);
      }
    });
    observer.observe(insEl, { attributes: true, attributeFilter: ['data-ad-status'] });

    // Only push once per mounted unit
    if (!pushedRef.current && insEl.getAttribute('data-adsbygoogle-status') !== 'done') {
      try {
        window.adsbygoogle =
          window.adsbygoogle || ([] as unknown as NonNullable<Window['adsbygoogle']>);
        window.adsbygoogle.requestNonPersonalizedAds = consent.personalizedAds ? 0 : 1;
        window.adsbygoogle.push({});
        pushedRef.current = true;
      } catch {
        setCollapsed(true);
      }
    }

    // If an ad blocker silently prevents filling after a reasonable grace window, collapse cleanly
    const fallbackTimer = window.setTimeout(() => {
      const status = insEl.getAttribute('data-ad-status');
      const done = insEl.getAttribute('data-adsbygoogle-status') === 'done';
      if (status === 'unfilled' || (!done && insEl.offsetHeight === 0)) {
        setCollapsed(true);
      }
    }, 6500);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, [eligible, consent.personalizedAds]);

  if (!eligible || !slotId) {
    return null;
  }

  const formatAttr =
    resolvedVariant === 'rectangle'
      ? 'rectangle'
      : resolvedVariant === 'in-feed'
      ? 'fluid'
      : 'horizontal';

  const outerSpacing = 'my-6 sm:my-8';
  const containerSizing =
    resolvedVariant === 'rectangle'
      ? 'mx-auto w-full max-w-[360px]'
      : resolvedVariant === 'in-feed'
      ? 'w-full max-w-5xl mx-auto'
      : 'w-full max-w-full';

  return (
    <aside
      aria-label="Advertisement"
      data-ad-placement={placement}
      data-ad-variant={resolvedVariant}
      className={`no-print ${outerSpacing} ${containerSizing} ${className}`}
    >
      <div className="overflow-hidden rounded-xl border border-dashed border-slate-300/80 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0B1B33]/65 px-3 py-3 sm:px-4 sm:py-4">
        <div className="mb-2 flex items-center justify-center gap-2 text-[11px] font-medium tracking-wide text-slate-500 dark:text-[#7B96C2] select-none">
          <span>Advertisement</span>
        </div>

        <div className="w-full max-w-full overflow-hidden flex items-center justify-center">
          <ins
            ref={insRef}
            className="adsbygoogle block w-full max-w-full overflow-hidden"
            data-ad-client={adsenseConfig.publisherId}
            data-ad-slot={slotId}
            data-ad-format={formatAttr}
            data-full-width-responsive="true"
            {...(adsenseConfig.testMode ? { 'data-adtest': 'on' } : {})}
            style={{
              display: 'block',
              width: '100%',
              minWidth: resolvedVariant === 'rectangle' ? '250px' : '280px',
            }}
          />
        </div>
      </div>
    </aside>
  );
};
