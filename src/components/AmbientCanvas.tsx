import React, { useEffect, useRef } from 'react';

export const AmbientCanvas: React.FC = () => {
  const spotlightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = spotlightRef.current;
    if (!el) return;
    if (window.matchMedia?.('(pointer: coarse)').matches) return;

    let rafId = 0;
    let nextX = window.innerWidth * 0.5;
    let nextY = window.innerHeight * 0.35;

    const commit = () => {
      rafId = 0;
      el.style.setProperty('--mx', `${nextX}px`);
      el.style.setProperty('--my', `${nextY}px`);
    };

    const onPointerMove = (e: PointerEvent) => {
      nextX = e.clientX;
      nextY = e.clientY;
      if (!rafId) {
        rafId = window.requestAnimationFrame(commit);
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none"
    >
      {/* Subtle Architectural Dot Matrix */}
      <div
        className="dot-matrix-bg absolute inset-0 opacity-60 dark:opacity-70"
        style={{
          maskImage:
            'radial-gradient(ellipse 80% 70% at 50% 40%, black 35%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 80% 70% at 50% 40%, black 35%, transparent 100%)',
        }}
      />

      {/* Midnight Indigo, Deep Navy & Cerulean Cyan Atmospheric Depth */}
      <div className="orb-float-slow absolute -left-40 -top-44 h-[540px] w-[540px] rounded-full bg-[#0094C6]/[0.20] blur-[140px] dark:bg-[#0094C6]/[0.18]" />
      <div className="orb-float-slower absolute -bottom-44 -right-32 h-[520px] w-[520px] rounded-full bg-[#005E7C]/[0.16] blur-[150px] dark:bg-[#001242]/[0.75]" />
      <div className="absolute left-1/2 top-1/4 h-[420px] w-[620px] -translate-x-1/2 rounded-full bg-[#0094C6]/[0.10] blur-[150px] dark:bg-[#005E7C]/[0.18]" />

      {/* Precision Horology Orbital Rings (GPU-composited transform only) */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.24] dark:opacity-[0.22]">
        <svg
          width="980"
          height="980"
          viewBox="0 0 980 980"
          fill="none"
          className="orbit-spin-slow max-w-none"
        >
          <circle
            cx="490"
            cy="490"
            r="440"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="3 12"
            className="text-[#005E7C] dark:text-[#0094C6]/60"
          />
          <circle
            cx="490"
            cy="50"
            r="4"
            className="fill-[#0094C6] dark:fill-[#0094C6]"
          />
          <circle
            cx="930"
            cy="490"
            r="2.5"
            className="fill-[#005E7C] dark:fill-[#005E7C]"
          />
        </svg>
      </div>

      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.18] dark:opacity-[0.16]">
        <svg
          width="680"
          height="680"
          viewBox="0 0 680 680"
          fill="none"
          className="orbit-spin-reverse max-w-none"
        >
          <circle
            cx="340"
            cy="340"
            r="300"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="1 18"
            className="text-[#005E7C] dark:text-[#0094C6]/50"
          />
          <circle
            cx="340"
            cy="40"
            r="3"
            className="fill-[#001242] dark:fill-[#0094C6]"
          />
        </svg>
      </div>

      {/* Interactive Pointer Spotlight (zero React re-renders) */}
      <div
        ref={spotlightRef}
        className="absolute inset-0 opacity-75 transition-opacity duration-500 dark:opacity-100"
        style={{
          background:
            'radial-gradient(520px circle at var(--mx, 50%) var(--my, 35%), rgba(0, 148, 198, 0.10), transparent 70%)',
        }}
      />

      {/* Tactile Fine Grain Texture */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.028] dark:opacity-[0.035]">
        <filter id="dracker-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.8"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#dracker-grain)" />
      </svg>
    </div>
  );
};
