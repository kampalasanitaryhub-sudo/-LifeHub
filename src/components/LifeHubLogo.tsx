import React, { useId } from 'react';

export type LifeHubWordmarkVariant = 'main' | 'light' | 'compact' | 'header' | 'loading';

export interface LifeHubWordmarkProps {
  variant?: LifeHubWordmarkVariant;
  /** Override whether the tagline ("YOUR WORLD. ONE HUB.") is displayed. */
  showTagline?: boolean;
  /**
   * Controls foreground color of "Life" and the tagline:
   * - 'auto': adapts cleanly to light (#081426) and dark (#FFFFFF) theme
   * - 'dark': white "Life" + #AFC4E8 tagline (for #081426 Midnight Navy surfaces)
   * - 'light': #081426 "Life" + slate-navy tagline (for #FFFFFF light surfaces)
   */
  surface?: 'auto' | 'dark' | 'light';
  className?: string;
}

/**
 * Shared LifeHub connected Hub + hidden "L" icon mark (preserves official app icon design).
 */
export const LifeHubIconMark: React.FC<{ size?: number; className?: string }> = ({
  size = 30,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `${uid}-bg`;
  const orbitId = `${uid}-orbit`;
  const rimId = `${uid}-rim`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 drop-shadow-[0_2px_10px_rgba(40,120,255,0.35)] ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10294F" />
          <stop offset="50%" stopColor="#081426" />
          <stop offset="100%" stopColor="#1B1642" />
        </linearGradient>
        <linearGradient id={orbitId} x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2878FF" />
          <stop offset="100%" stopColor="#7654E8" />
        </linearGradient>
        <linearGradient id={rimId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6EB0FF" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#A890FF" stopOpacity="0.55" />
        </linearGradient>
      </defs>

      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="15"
        fill={`url(#${bgId})`}
        stroke={`url(#${rimId})`}
        strokeWidth="1.5"
      />
      <circle cx="32" cy="32" r="19.5" stroke={`url(#${orbitId})`} strokeWidth="2.4" />
      <g stroke={`url(#${orbitId})`} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.75">
        <line x1="18" y1="18" x2="24" y2="24" />
        <line x1="46" y1="18" x2="40" y2="24" />
        <line x1="18" y1="46" x2="24" y2="40" />
        <line x1="46" y1="46" x2="40" y2="40" />
      </g>
      <path
        d="M24 24 H40 V40"
        stroke={`url(#${orbitId})`}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.6"
      />
      <path
        d="M24 23 V40 H41"
        stroke="#FFFFFF"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="12.5" r="2.7" fill="#2878FF" stroke="#FFFFFF" strokeWidth="1.1" />
      <circle cx="51.5" cy="32" r="2.7" fill="#7654E8" stroke="#FFFFFF" strokeWidth="1.1" />
      <circle cx="32" cy="51.5" r="2.7" fill="#7654E8" stroke="#FFFFFF" strokeWidth="1.1" />
      <circle cx="12.5" cy="32" r="2.7" fill="#2878FF" stroke="#FFFFFF" strokeWidth="1.1" />
      <circle cx="40" cy="24" r="3.2" fill={`url(#${orbitId})`} stroke="#FFFFFF" strokeWidth="1.2" />
    </svg>
  );
};

/**
 * Official LifeHub Wordmark supporting all 5 brand variants:
 * - main: white "Life" + blue-violet gradient "Hub" + "YOUR WORLD. ONE HUB." tagline
 * - light: midnight navy (#081426) "Life" + blue-violet gradient "Hub" on light surfaces
 * - compact: clean "LifeHub" without tagline
 * - header: balanced navbar wordmark size
 * - loading: centered hero/splash wordmark with subtle blue-violet glow + tagline
 */
export const LifeHubWordmark: React.FC<LifeHubWordmarkProps> = ({
  variant = 'compact',
  showTagline,
  surface,
  className = '',
}) => {
  const effectiveSurface: 'auto' | 'dark' | 'light' =
    surface ?? (variant === 'light' ? 'light' : variant === 'loading' ? 'dark' : 'auto');

  const shouldShowTagline =
    showTagline !== undefined
      ? showTagline
      : variant === 'main' || variant === 'light' || variant === 'loading';

  const lifeColorClass =
    effectiveSurface === 'dark'
      ? 'text-[#FFFFFF]'
      : effectiveSurface === 'light'
      ? 'text-[#081426]'
      : 'text-[#081426] dark:text-[#FFFFFF]';

  const taglineColorClass =
    effectiveSurface === 'dark'
      ? 'text-[#AFC4E8]'
      : effectiveSurface === 'light'
      ? 'text-[#4B6288]'
      : 'text-[#4B6288] dark:text-[#AFC4E8]';

  const sizeClass =
    variant === 'loading'
      ? 'text-4xl sm:text-5xl leading-none tracking-[-0.03em]'
      : variant === 'main' || variant === 'light'
      ? 'text-2xl sm:text-[28px] leading-none tracking-[-0.025em]'
      : variant === 'header'
      ? 'text-[17px] sm:text-[21px] leading-none tracking-[-0.02em]'
      : 'text-xl leading-none tracking-[-0.02em]';

  const taglineSizeClass =
    variant === 'loading'
      ? 'text-[11px] sm:text-xs tracking-[0.26em] mt-2'
      : variant === 'header'
      ? 'text-[6.5px] sm:text-[8.5px] tracking-[0.11em] sm:tracking-[0.18em] mt-0.5'
      : 'text-[9.5px] sm:text-[10px] tracking-[0.22em] mt-1';

  const hubGlowClass =
    variant === 'loading'
      ? 'drop-shadow-[0_0_22px_rgba(40,120,255,0.48)]'
      : effectiveSurface === 'light'
      ? 'drop-shadow-[0_2px_10px_rgba(40,120,255,0.16)]'
      : 'drop-shadow-[0_0_12px_rgba(40,120,255,0.32)] dark:drop-shadow-[0_0_16px_rgba(118,84,232,0.42)]';

  return (
    <span
      className={`inline-flex flex-col ${
        variant === 'loading' ? 'items-center text-center' : 'items-start'
      } select-none whitespace-nowrap ${className}`}
    >
      <span
        aria-label="LifeHub"
        className={`font-display font-extrabold inline-flex items-baseline ${sizeClass}`}
      >
        <span className={lifeColorClass}>Life</span>
        <span
          className={`bg-gradient-to-r from-[#2878FF] via-[#4E66F4] to-[#7654E8] bg-clip-text text-transparent ${hubGlowClass}`}
        >
          Hub
        </span>
      </span>
      {shouldShowTagline && (
        <span
          className={`font-display font-semibold uppercase ${taglineSizeClass} ${taglineColorClass}`}
        >
          YOUR WORLD. ONE HUB.
        </span>
      )}
    </span>
  );
};

export interface LifeHubLogoProps {
  className?: string;
  variant?: LifeHubWordmarkVariant;
  showTagline?: boolean;
  surface?: 'auto' | 'dark' | 'light';
  iconSize?: number;
}

export const LifeHubLogo: React.FC<LifeHubLogoProps> = ({
  className = '',
  variant = 'header',
  showTagline,
  surface,
  iconSize,
}) => {
  const resolvedIconSize =
    iconSize ?? (variant === 'loading' ? 56 : variant === 'main' || variant === 'light' ? 38 : 28);

  return (
    <span
      className={`inline-flex ${
        variant === 'loading' ? 'flex-col items-center gap-4' : 'items-center gap-1.5 sm:gap-2.5'
      } whitespace-nowrap shrink-0 ${className}`}
    >
      <LifeHubIconMark
        size={resolvedIconSize}
        className={variant === 'header' ? 'h-[26px] w-[26px] sm:h-[30px] sm:w-[30px]' : ''}
      />
      <LifeHubWordmark variant={variant} showTagline={showTagline} surface={surface} />
    </span>
  );
};

/**
 * Centered LifeHub Loading Screen featuring subtle blue-violet ambient glow.
 */
export const LifeHubLoadingScreen: React.FC<{
  message?: string;
  fullScreen?: boolean;
}> = ({ message = 'Preparing your workspace…', fullScreen = false }) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        fullScreen ? 'fixed inset-0 z-50' : 'w-full min-h-[260px] rounded-3xl'
      } flex flex-col items-center justify-center bg-[#081426] text-white px-6 py-12 overflow-hidden relative`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(40,120,255,0.28)_0%,rgba(118,84,232,0.22)_45%,transparent_72%)] blur-2xl" />
      </div>

      <div className="relative z-10 flex flex-col items-center gap-5 text-center">
        <LifeHubLogo variant="loading" surface="dark" showTagline />
        <div className="mt-1 flex items-center gap-2.5 text-xs font-medium text-[#AFC4E8]">
          <span className="h-3.5 w-3.5 rounded-full border-2 border-[#2878FF]/40 border-t-[#2878FF] animate-spin" />
          <span>{message}</span>
        </div>
      </div>
    </div>
  );
};
