import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  adsenseConfig,
  getAdSenseScriptUrl,
  isAdSenseConfigured,
} from '../config/adsenseConfig';

export const COOKIE_CONSENT_STORAGE_KEY = 'lifehub_cookie_consent_v1';
const CONSENT_VERSION = 1;

export interface CookieConsentState {
  version: number;
  decisionMade: boolean;
  necessary: true;
  /** Allows loading contextual/non-personalized advertising scripts when AdSense is configured. */
  advertising: boolean;
  /** Allows personalized advertising cookies. Never enabled before explicit consent. */
  personalizedAds: boolean;
  updatedAt: number;
}

interface ConsentContextValue {
  consent: CookieConsentState;
  adsScriptLoaded: boolean;
  adsScriptBlocked: boolean;
  preferencesOpen: boolean;
  bannerVisible: boolean;
  acceptAllAds: () => void;
  acceptContextualOnly: () => void;
  rejectOptional: () => void;
  savePreferences: (prefs: { advertising: boolean; personalizedAds: boolean }) => void;
  openPreferences: () => void;
  closePreferences: () => void;
}

const DEFAULT_CONSENT: CookieConsentState = {
  version: CONSENT_VERSION,
  decisionMade: false,
  necessary: true,
  advertising: false,
  personalizedAds: false,
  updatedAt: 0,
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    adsbygoogle?: Array<Record<string, unknown>> & {
      requestNonPersonalizedAds?: 0 | 1;
      pauseAdRequests?: 0 | 1;
    };
  }
}

function readStoredConsent(): CookieConsentState {
  if (typeof window === 'undefined') return DEFAULT_CONSENT;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return DEFAULT_CONSENT;
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== CONSENT_VERSION) {
      return DEFAULT_CONSENT;
    }
    const advertising = Boolean(parsed.advertising);
    const personalizedAds = advertising && Boolean(parsed.personalizedAds);
    return {
      version: CONSENT_VERSION,
      decisionMade: Boolean(parsed.decisionMade),
      necessary: true,
      advertising,
      personalizedAds,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return DEFAULT_CONSENT;
  }
}

function writeStoredConsent(state: CookieConsentState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

function pushConsentModeUpdate(state: CookieConsentState): void {
  if (typeof window === 'undefined') return;
  try {
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer?.push(arguments);
      };
    }
    window.gtag('consent', 'update', {
      ad_storage: state.advertising ? 'granted' : 'denied',
      ad_user_data: state.advertising && state.personalizedAds ? 'granted' : 'denied',
      ad_personalization: state.advertising && state.personalizedAds ? 'granted' : 'denied',
      analytics_storage: 'denied',
    });
    if (window.adsbygoogle) {
      window.adsbygoogle.requestNonPersonalizedAds = state.personalizedAds ? 0 : 1;
      window.adsbygoogle.pauseAdRequests = state.advertising ? 0 : 1;
    }
  } catch {
    // Never let consent sync errors interrupt the app
  }
}

const ConsentContext = createContext<ConsentContextValue | null>(null);

export const ConsentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [consent, setConsent] = useState<CookieConsentState>(() => readStoredConsent());
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [adsScriptLoaded, setAdsScriptLoaded] = useState(false);
  const [adsScriptBlocked, setAdsScriptBlocked] = useState(false);

  // Sync Google Consent Mode v2 whenever consent changes
  useEffect(() => {
    pushConsentModeUpdate(consent);
  }, [consent]);

  // Load Google AdSense script ONLY when:
  //   1. Real valid publisher ID is configured and enabled
  //   2. User explicitly allowed advertising cookies
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    if (!isAdSenseConfigured(adsenseConfig)) return;
    if (!consent.decisionMade || !consent.advertising) return;

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-lifehub-adsense="true"]'
    );
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        setAdsScriptLoaded(true);
      }
      return;
    }

    // Configure personalization flag before loading script
    window.adsbygoogle = window.adsbygoogle || ([] as unknown as NonNullable<Window['adsbygoogle']>);
    window.adsbygoogle.requestNonPersonalizedAds = consent.personalizedAds ? 0 : 1;

    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = getAdSenseScriptUrl(adsenseConfig.publisherId);
    script.dataset.lifehubAdsense = 'true';

    script.onload = () => {
      script.dataset.loaded = 'true';
      setAdsScriptLoaded(true);
      setAdsScriptBlocked(false);
    };
    script.onerror = () => {
      setAdsScriptLoaded(false);
      setAdsScriptBlocked(true);
    };

    document.head.appendChild(script);
  }, [consent.advertising, consent.decisionMade, consent.personalizedAds]);

  const commitConsent = useCallback((next: { advertising: boolean; personalizedAds: boolean }) => {
    const clean: CookieConsentState = {
      version: CONSENT_VERSION,
      decisionMade: true,
      necessary: true,
      advertising: next.advertising,
      personalizedAds: next.advertising && next.personalizedAds,
      updatedAt: Date.now(),
    };
    setConsent(clean);
    writeStoredConsent(clean);
    setPreferencesOpen(false);
  }, []);

  const acceptAllAds = useCallback(() => {
    commitConsent({ advertising: true, personalizedAds: true });
  }, [commitConsent]);

  const acceptContextualOnly = useCallback(() => {
    commitConsent({ advertising: true, personalizedAds: false });
  }, [commitConsent]);

  const rejectOptional = useCallback(() => {
    commitConsent({ advertising: false, personalizedAds: false });
  }, [commitConsent]);

  const openPreferences = useCallback(() => setPreferencesOpen(true), []);
  const closePreferences = useCallback(() => setPreferencesOpen(false), []);

  const bannerVisible = !consent.decisionMade && !preferencesOpen;

  const value = useMemo<ConsentContextValue>(
    () => ({
      consent,
      adsScriptLoaded,
      adsScriptBlocked,
      preferencesOpen,
      bannerVisible,
      acceptAllAds,
      acceptContextualOnly,
      rejectOptional,
      savePreferences: commitConsent,
      openPreferences,
      closePreferences,
    }),
    [
      acceptAllAds,
      acceptContextualOnly,
      adsScriptBlocked,
      adsScriptLoaded,
      bannerVisible,
      closePreferences,
      commitConsent,
      consent,
      openPreferences,
      preferencesOpen,
      rejectOptional,
    ]
  );

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
};

export function useConsent(): ConsentContextValue {
  const ctx = useContext(ConsentContext);
  if (!ctx) {
    throw new Error('useConsent must be used within a ConsentProvider');
  }
  return ctx;
}
