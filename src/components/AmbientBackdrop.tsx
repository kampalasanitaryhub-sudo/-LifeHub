import React from 'react';
import type { BackgroundAppearance } from '../types/theme';

interface AmbientBackdropProps {
  theme: 'light' | 'dark';
  backgroundAppearance?: BackgroundAppearance;
}

const PARTICLES: Array<{
  posClass: string;
  sizeClass: string;
  colorVar: string;
  animClass: string;
  desktopOnly?: boolean;
}> = [
  {
    posClass: 'top-[12%] left-[10%]',
    sizeClass: 'h-1 w-1',
    colorVar: 'var(--lh-accent-from, #2878FF)',
    animClass: 'lh-particle [animation-duration:18s] [animation-delay:0s]',
  },
  {
    posClass: 'top-[22%] right-[14%]',
    sizeClass: 'h-1.5 w-1.5',
    colorVar: 'var(--lh-accent-to, #7654E8)',
    animClass: 'lh-particle [animation-duration:22s] [animation-delay:-4s]',
  },
  {
    posClass: 'top-[42%] left-[24%]',
    sizeClass: 'h-1 w-1',
    colorVar: '#AFC4E8',
    animClass: 'lh-particle [animation-duration:24s] [animation-delay:-7s]',
    desktopOnly: true,
  },
  {
    posClass: 'top-[58%] right-[22%]',
    sizeClass: 'h-1 w-1',
    colorVar: 'var(--lh-accent-from, #2878FF)',
    animClass: 'lh-particle [animation-duration:19s] [animation-delay:-2s]',
  },
  {
    posClass: 'top-[76%] left-[16%]',
    sizeClass: 'h-1.5 w-1.5',
    colorVar: 'var(--lh-accent-to, #7654E8)',
    animClass: 'lh-particle [animation-duration:25s] [animation-delay:-9s]',
    desktopOnly: true,
  },
  {
    posClass: 'top-[18%] left-[54%]',
    sizeClass: 'h-1 w-1',
    colorVar: '#AFC4E8',
    animClass: 'lh-particle [animation-duration:21s] [animation-delay:-5s]',
    desktopOnly: true,
  },
  {
    posClass: 'top-[68%] right-[8%]',
    sizeClass: 'h-1 w-1',
    colorVar: '#AFC4E8',
    animClass: 'lh-particle [animation-duration:20s] [animation-delay:-11s]',
  },
  {
    posClass: 'top-[34%] right-[36%]',
    sizeClass: 'h-1 w-1',
    colorVar: 'var(--lh-accent-from, #2878FF)',
    animClass: 'lh-particle [animation-duration:23s] [animation-delay:-6s]',
    desktopOnly: true,
  },
  {
    posClass: 'top-[86%] right-[42%]',
    sizeClass: 'h-1.5 w-1.5',
    colorVar: 'var(--lh-accent-from, #2878FF)',
    animClass: 'lh-particle [animation-duration:26s] [animation-delay:-3s]',
  },
  {
    posClass: 'top-[48%] left-[7%]',
    sizeClass: 'h-1 w-1',
    colorVar: 'var(--lh-accent-to, #7654E8)',
    animClass: 'lh-particle [animation-duration:17s] [animation-delay:-8s]',
    desktopOnly: true,
  },
];

export const AmbientBackdrop: React.FC<AmbientBackdropProps> = ({
  theme,
  backgroundAppearance = 'ambient-glow',
}) => {
  if (theme === 'light') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-slate-50 transition-colors duration-300"
      >
        {backgroundAppearance === 'gradient' && (
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(155deg, rgb(var(--lh-accent-from-rgb, 40 120 255) / 0.08) 0%, rgba(248, 250, 252, 0.9) 46%, rgb(var(--lh-accent-to-rgb, 118 84 232) / 0.07) 100%)',
            }}
          />
        )}
        {backgroundAppearance === 'ambient-glow' && (
          <>
            <div
              className="absolute -top-40 -left-32 h-[28rem] w-[28rem] rounded-full blur-3xl"
              style={{ backgroundColor: 'rgb(var(--lh-accent-from-rgb, 40 120 255) / 0.08)' }}
            />
            <div
              className="absolute top-1/3 -right-32 h-[30rem] w-[30rem] rounded-full blur-3xl"
              style={{ backgroundColor: 'rgb(var(--lh-accent-to-rgb, 118 84 232) / 0.07)' }}
            />
          </>
        )}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#081426] transition-colors duration-300"
    >
      {backgroundAppearance === 'gradient' && (
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(160deg, #102442 0%, #081426 52%, rgb(var(--lh-accent-to-rgb, 118 84 232) / 0.16) 100%)',
          }}
        />
      )}

      {backgroundAppearance === 'ambient-glow' && (
        <>
          <div className="absolute inset-0 bg-gradient-to-b from-[#102442]/65 via-[#081426] to-[#081426]" />
          <div
            className="absolute -top-44 -left-36 h-[32rem] w-[32rem] sm:h-[40rem] sm:w-[40rem] rounded-full blur-3xl"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgb(var(--lh-accent-from-rgb, 40 120 255) / 0.18) 0%, rgba(16,36,66,0.08) 48%, transparent 72%)',
            }}
          />
          <div
            className="absolute top-[22%] -right-40 h-[30rem] w-[30rem] sm:h-[42rem] sm:w-[42rem] rounded-full blur-3xl"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgb(var(--lh-accent-to-rgb, 118 84 232) / 0.16) 0%, rgba(16,36,66,0.06) 50%, transparent 72%)',
            }}
          />
          <div
            className="absolute -bottom-48 left-[18%] h-[28rem] w-[28rem] sm:h-[36rem] sm:w-[36rem] rounded-full blur-3xl"
            style={{
              backgroundImage:
                'radial-gradient(circle, rgb(var(--lh-accent-from-rgb, 40 120 255) / 0.11) 0%, rgb(var(--lh-accent-to-rgb, 118 84 232) / 0.08) 45%, transparent 72%)',
            }}
          />
          {PARTICLES.map((p, idx) => (
            <span
              key={idx}
              style={{ backgroundColor: p.colorVar }}
              className={`absolute rounded-full blur-[0.5px] ${p.posClass} ${p.sizeClass} ${p.animClass} ${
                p.desktopOnly ? 'hidden sm:block' : 'block'
              }`}
            />
          ))}
        </>
      )}
    </div>
  );
};
