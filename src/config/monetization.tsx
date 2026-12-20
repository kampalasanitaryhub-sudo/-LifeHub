import React from 'react';
import { adsenseConfig, type AdPlacementKey, type AdUnitVariant } from './adsenseConfig';
import { AdUnit } from '../components/ads/AdUnit';

export interface MonetizationConfig {
  adsense: {
    enabled: boolean;
    publisherId: string;
  };
  sponsoredTools: {
    enabled: boolean;
    items: Array<{
      id: string;
      title: string;
      sponsorName: string;
      description: string;
      href: string;
    }>;
  };
  sponsoredBusinesses: {
    enabled: boolean;
    items: Array<{
      id: string;
      businessName: string;
      tagline: string;
      href: string;
    }>;
  };
  affiliates: {
    enabled: boolean;
    items: Array<{
      id: string;
      title: string;
      partner: string;
      description: string;
      href: string;
    }>;
  };
}

// Disabled by default so zero fake ads or fake partner placements appear.
// Configure real publisher IDs or verified sponsors in adsenseConfig.ts / env vars.
export const monetizationConfig: MonetizationConfig = {
  adsense: {
    enabled: adsenseConfig.enabled,
    publisherId: adsenseConfig.publisherId,
  },
  sponsoredTools: {
    enabled: false,
    items: [],
  },
  sponsoredBusinesses: {
    enabled: false,
    items: [],
  },
  affiliates: {
    enabled: false,
    items: [],
  },
};

export const AdSenseSlot: React.FC<{
  slotId: string;
  placement?: AdPlacementKey;
  variant?: AdUnitVariant;
  toolId?: string;
  area?: string;
  className?: string;
}> = ({
  slotId,
  placement = 'homeBottomBanner',
  variant,
  toolId,
  area,
  className = '',
}) => (
  <AdUnit
    placement={placement}
    variant={variant}
    toolId={toolId ?? (slotId.startsWith('tool-') ? slotId.slice(5) : undefined)}
    area={area}
    slotIdOverride={/^\d{10}$/.test(slotId) ? slotId : undefined}
    className={className}
  />
);

export const SponsoredPlacementsSection: React.FC = () => {
  const hasTools =
    monetizationConfig.sponsoredTools.enabled &&
    monetizationConfig.sponsoredTools.items.length > 0;
  const hasBusinesses =
    monetizationConfig.sponsoredBusinesses.enabled &&
    monetizationConfig.sponsoredBusinesses.items.length > 0;
  const hasAffiliates =
    monetizationConfig.affiliates.enabled &&
    monetizationConfig.affiliates.items.length > 0;

  if (!hasTools && !hasBusinesses && !hasAffiliates) {
    return null;
  }

  return (
    <section className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-8">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Partner Resources
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">Disclosure: Sponsored</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {hasTools &&
          monetizationConfig.sponsoredTools.items.map((item) => (
            <a
              key={item.id}
              href={item.href}
              target="_blank"
              rel="sponsored noopener noreferrer"
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 transition hover:border-blue-500/50"
            >
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Sponsored Tool · {item.sponsorName}
              </div>
              <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                {item.title}
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{item.description}</p>
            </a>
          ))}
        {hasBusinesses &&
          monetizationConfig.sponsoredBusinesses.items.map((item) => (
            <a
              key={item.id}
              href={item.href}
              target="_blank"
              rel="sponsored noopener noreferrer"
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 transition hover:border-blue-500/50"
            >
              <div className="text-xs text-slate-500 dark:text-slate-400">Featured Business</div>
              <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                {item.businessName}
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{item.tagline}</p>
            </a>
          ))}
        {hasAffiliates &&
          monetizationConfig.affiliates.items.map((item) => (
            <a
              key={item.id}
              href={item.href}
              target="_blank"
              rel="sponsored noopener noreferrer"
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 transition hover:border-blue-500/50"
            >
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Recommended Partner · {item.partner}
              </div>
              <div className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
                {item.title}
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{item.description}</p>
            </a>
          ))}
      </div>
    </section>
  );
};
