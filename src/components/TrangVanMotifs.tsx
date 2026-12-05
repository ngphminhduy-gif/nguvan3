import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MOTION_TOKENS } from '../styles/motionTokens';

const MORPH_EASE = MOTION_TOKENS.ease;

export const PaperGrainAndVignette: React.FC<{
  dark?: boolean;
  tone?: 'paper' | 'jade' | 'dusk' | 'dark';
  showCornerMotif?: boolean;
}> = ({ dark = false, tone = 'paper', showCornerMotif = true }) => {
  const reduceMotion = useReducedMotion();
  const activeTone = dark || tone === 'dark' ? 'dark' : tone;
  const opacityTransition = reduceMotion
    ? 'opacity 150ms ease'
    : 'opacity 700ms cubic-bezier(0.22, 1, 0.36, 1)';

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Subtle SVG paper noise texture */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.04]" xmlns="http://www.w3.org/2000/svg">
        <filter id="giay-do-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#giay-do-grain)" />
      </svg>

      {/* Atmospheric vignette / smooth opacity crossfade across tones */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(246,238,220,0) 58%, rgba(200,150,62,0.16) 100%)',
          opacity: activeTone === 'paper' ? 1 : 0,
          transition: opacityTransition,
          willChange: reduceMotion ? undefined : 'opacity'
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 20% 20%, rgba(47,111,107,0.18) 0%, rgba(246,238,220,0.92) 55%, rgba(200,150,62,0.14) 100%)',
          opacity: activeTone === 'jade' ? 1 : 0,
          transition: opacityTransition,
          willChange: reduceMotion ? undefined : 'opacity'
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 80% 20%, rgba(179,38,30,0.17) 0%, rgba(243,228,210,0.94) 52%, rgba(74,44,34,0.18) 100%)',
          opacity: activeTone === 'dusk' ? 1 : 0,
          transition: opacityTransition,
          willChange: reduceMotion ? undefined : 'opacity'
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(31,26,23,0) 50%, rgba(10,8,7,0.58) 100%)',
          opacity: activeTone === 'dark' ? 1 : 0,
          transition: opacityTransition,
          willChange: reduceMotion ? undefined : 'opacity'
        }}
      />

      {/* Top & bottom subtle decorative bronze bands */}
      <div
        className="pointer-events-none absolute inset-x-20 top-7 h-[2px] opacity-35"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(200,150,62,0.75) 20%, rgba(200,150,62,0.75) 80%, transparent 100%)'
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-20 bottom-16 h-[1.5px] opacity-30"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(200,150,62,0.65) 20%, rgba(200,150,62,0.65) 80%, transparent 100%)'
        }}
      />

      {/* Subtle corner concentric bronze drum motif (7% opacity) */}
      {showCornerMotif && (
        <svg
          viewBox="0 0 360 360"
          className="pointer-events-none absolute -top-20 -right-16 h-[380px] w-[380px] opacity-[0.07]"
          fill="none"
        >
          <circle cx="180" cy="180" r="170" stroke="#C8963E" strokeWidth="2" strokeDasharray="8 6" />
          <circle cx="180" cy="180" r="135" stroke="#C8963E" strokeWidth="2" />
          <circle cx="180" cy="180" r="98" stroke="#C8963E" strokeWidth="1.5" strokeDasharray="5 5" />
          <circle cx="180" cy="180" r="60" stroke="#C8963E" strokeWidth="1.5" />
        </svg>
      )}

      {/* Delicate editorial border */}
      <div
        className={`absolute inset-7 rounded-3xl border ${
          dark || tone === 'dark' ? 'border-[#C8963E]/25' : 'border-[#C8963E]/35'
        }`}
        style={{ transition: opacityTransition }}
      />
    </div>
  );
};

export const RedSealStamp: React.FC<{
  label: React.ReactNode;
  dark?: boolean;
  layoutId?: string;
}> = ({ label, dark = false, layoutId }) => {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      layout={Boolean(layoutId) && !reduceMotion}
      layoutId={layoutId}
      initial={reduceMotion ? false : { scale: 1.32, opacity: 0, rotate: -10 }}
      animate={
        reduceMotion
          ? { opacity: 1, rotate: -6, scale: 1 }
          : { scale: 1, opacity: 1, rotate: [-6, -8, -4.5, -6] }
      }
      transition={
        reduceMotion
          ? { duration: MOTION_TOKENS.duration.reduced }
          : {
              duration: MOTION_TOKENS.duration.medium,
              ease: MORPH_EASE,
              layout: { duration: MOTION_TOKENS.duration.slow, ease: MORPH_EASE }
            }
      }
      className={`inline-flex items-center justify-center rounded-sm border-2 px-4 py-1.5 shadow-xs ${
        dark
          ? 'border-[#E04F45] bg-[#B3261E]/20 text-[#FFD9D6]'
          : 'border-[#B3261E] bg-[#B3261E]/8 text-[#B3261E]'
      }`}
    >
      <span className="border border-current/45 px-3 py-0.5 text-[24px] font-extrabold tracking-widest">
        {label}
      </span>
    </motion.div>
  );
};

export const BrushUnderline: React.FC<{
  color?: string;
  className?: string;
  draw?: boolean;
}> = ({ color = '#B3261E', className = 'w-72', draw = true }) => {
  const reduceMotion = useReducedMotion();
  const shouldAnimate = Boolean(draw && !reduceMotion);
  return (
    <motion.svg
      viewBox="0 0 320 18"
      className={`h-4 ${className}`}
      fill="none"
      aria-hidden="true"
      initial={shouldAnimate ? { scaleX: 0, opacity: 0 } : false}
      animate={{ scaleX: 1, opacity: 1 }}
      transition={
        reduceMotion
          ? { duration: MOTION_TOKENS.duration.reduced }
          : { duration: MOTION_TOKENS.duration.slow, ease: MORPH_EASE }
      }
      style={{
        transformOrigin: 'left center',
        willChange: shouldAnimate ? 'transform, opacity' : undefined
      }}
    >
      <path
        d="M4 11 C75 4, 185 15, 314 7"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.85"
      />
      <path
        d="M18 14 C110 10, 220 16, 298 11"
        stroke="#C8963E"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />
    </motion.svg>
  );
};

export const BambooAndLotusMargin: React.FC<{ dark?: boolean }> = ({ dark = false }) => {
  const strokeColor = dark ? '#C8963E' : '#2F6F6B';
  return (
    <svg
      className="pointer-events-none absolute right-12 bottom-16 h-72 w-60 opacity-[0.09]"
      viewBox="0 0 220 260"
      fill="none"
      aria-hidden="true"
    >
      <path d="M175 255 L168 30 M195 255 L192 55" stroke={strokeColor} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M168 180 L145 162 M170 120 L142 102 M192 145 L212 128" stroke={strokeColor} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M145 162 Q125 150 112 162 Q130 172 145 162 Z" fill={strokeColor} />
      <path d="M142 102 Q118 90 106 105 Q126 114 142 102 Z" fill={strokeColor} />
      <path d="M65 225 C50 205, 50 180, 65 165 C80 180, 80 205, 65 225 Z" stroke="#B3261E" strokeWidth="2.5" />
      <path d="M65 225 C42 215, 32 195, 38 175 C54 185, 62 205, 65 225 Z" stroke="#B3261E" strokeWidth="2" />
      <path d="M65 225 C88 215, 98 195, 92 175 C76 185, 68 205, 65 225 Z" stroke="#B3261E" strokeWidth="2" />
      <path d="M25 232 Q65 245 105 232" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
};

export const WaterWaveFooter: React.FC<{ dark?: boolean }> = ({ dark = false }) => {
  const color = dark ? '#C8963E' : '#2F6F6B';
  return (
    <svg
      className="pointer-events-none absolute inset-x-10 bottom-4 h-7 w-[calc(100%-5rem)] opacity-[0.10]"
      viewBox="0 0 1600 32"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M0 18 Q100 4 200 18 T400 18 T600 18 T800 18 T1000 18 T1200 18 T1400 18 T1600 18"
        stroke={color}
        strokeWidth="2.5"
      />
      <path
        d="M0 26 Q100 14 200 26 T400 26 T600 26 T800 26 T1000 26 T1200 26 T1400 26 T1600 26"
        stroke="#C8963E"
        strokeWidth="1.5"
      />
    </svg>
  );
};

export const SpinningBronzeDrum: React.FC<{
  className?: string;
  layoutId?: string;
  spin?: boolean;
}> = ({ className = 'h-[580px] w-[580px]', layoutId, spin = true }) => {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      layout={Boolean(layoutId) && !reduceMotion}
      layoutId={layoutId}
      transition={{ layout: { duration: MOTION_TOKENS.duration.slow, ease: MORPH_EASE } }}
      className="flex items-center justify-center"
    >
      <svg
        viewBox="0 0 400 400"
        fill="none"
        className={`${spin && !reduceMotion ? 'animate-spin-very-slow' : ''} text-[#C8963E] ${className}`}
        aria-hidden="true"
      >
        <circle cx="200" cy="200" r="190" stroke="currentColor" strokeWidth="2" strokeDasharray="8 6" />
        <circle cx="200" cy="200" r="165" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="200" cy="200" r="135" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 6" />
        <circle cx="200" cy="200" r="105" stroke="currentColor" strokeWidth="2" />
        <circle cx="200" cy="200" r="72" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="200" cy="200" r="32" stroke="#B3261E" strokeWidth="2.5" />
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i * 30 * Math.PI) / 180;
          const x1 = 200 + Math.cos(angle) * 38;
          const y1 = 200 + Math.sin(angle) * 38;
          const x2 = 200 + Math.cos(angle) * 165;
          const y2 = 200 + Math.sin(angle) * 165;
          return (
            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth="1.4" opacity="0.65" />
          );
        })}
      </svg>
    </motion.div>
  );
};

export const BalanceScaleSvg: React.FC<{
  tilt: 'booster' | 'barrier' | 'balanced';
  spring?: boolean;
  layoutId?: string;
  className?: string;
}> = ({ tilt, spring = true, layoutId, className = 'h-64 w-96' }) => {
  const reduceMotion = useReducedMotion();
  const angle = tilt === 'booster' ? -8.5 : tilt === 'barrier' ? 10 : 0;
  const beamColor = tilt === 'booster' ? '#2F6F6B' : tilt === 'barrier' ? '#B3261E' : '#C8963E';

  return (
    <motion.div
      layout={Boolean(layoutId) && !reduceMotion}
      layoutId={layoutId}
      transition={{ layout: { duration: MOTION_TOKENS.duration.slow, ease: MORPH_EASE } }}
      className="flex items-center justify-center"
    >
      <svg viewBox="0 0 420 260" className={className} fill="none" aria-hidden="true">
        <path d="M135 235 L285 235" stroke="#1F1A17" strokeWidth="7" strokeLinecap="round" />
        <path d="M210 235 L210 58" stroke="#1F1A17" strokeWidth="6" strokeLinecap="round" />
        <circle cx="210" cy="56" r="11" fill="#C8963E" />

        <motion.g
          initial={reduceMotion || tilt === 'balanced' ? false : { rotate: 6 }}
          animate={{ rotate: angle }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : spring
                ? MOTION_TOKENS.spring
                : { duration: MOTION_TOKENS.duration.slow, ease: MORPH_EASE }
          }
          style={{ transformOrigin: '210px 56px' }}
        >
          <line x1="65" y1="56" x2="355" y2="56" stroke={beamColor} strokeWidth="6" strokeLinecap="round" />
          {/* Left pan (Bệ phóng) */}
          <line x1="78" y1="56" x2="50" y2="150" stroke="#2F6F6B" strokeWidth="2.5" />
          <line x1="78" y1="56" x2="106" y2="150" stroke="#2F6F6B" strokeWidth="2.5" />
          <path d="M35 150 Q78 182 121 150 Z" fill="#2F6F6B" opacity="0.9" />
          {/* Right pan (Lực cản) */}
          <line x1="342" y1="56" x2="314" y2="150" stroke="#B3261E" strokeWidth="2.5" />
          <line x1="342" y1="56" x2="370" y2="150" stroke="#B3261E" strokeWidth="2.5" />
          <path d="M299 150 Q342 182 385 150 Z" fill="#B3261E" opacity="0.9" />
        </motion.g>
      </svg>
    </motion.div>
  );
};

export const FivePartTracker: React.FC<{
  activePart: 0 | 1 | 2 | 3 | 4 | 5;
  dark?: boolean;
  idPrefix?: string;
  isCover?: boolean;
  skipCoverIntro?: boolean;
  isProjector?: boolean;
}> = ({
  activePart,
  dark = false,
  idPrefix,
  isCover = false,
  skipCoverIntro = false,
  isProjector = false
}) => {
  const reduceMotion = useReducedMotion();
  const parts = [1, 2, 3, 4, 5] as const;
  const coverIntro = Boolean(isCover && isProjector && !skipCoverIntro && !reduceMotion);

  return (
    <motion.div
      initial={coverIntro ? { opacity: 0, y: 10 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={
        reduceMotion
          ? { duration: 0.15 }
          : coverIntro
            ? { delay: 0.85, duration: 0.35, ease: MORPH_EASE }
            : { duration: 0.25, ease: MORPH_EASE }
      }
      className={`pointer-events-none absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-6 rounded-full px-6 py-1.5 ${
        isCover ? 'bottom-2.5' : 'bottom-5'
      }`}
      aria-label="Tiến trình 5 phần"
    >
      {parts.map((part) => {
        const isActive = activePart === part;
        const isPast = activePart > part;
        return (
          <div key={part} className="relative flex items-center gap-2.5">
            <div
              className={`relative flex h-5 w-5 items-center justify-center rounded-full border-2 transition-colors ${
                isActive
                  ? 'border-[#B3261E]'
                  : isPast
                    ? dark
                      ? 'border-[#C8963E] bg-[#C8963E]/60'
                      : 'border-[#2F6F6B] bg-[#2F6F6B]/60'
                    : dark
                      ? 'border-[#F6EEDC]/40 bg-transparent'
                      : 'border-[#1F1A17]/30 bg-transparent'
              }`}
            >
              {isActive && (
                <motion.span
                  layout={Boolean(idPrefix) && !reduceMotion}
                  layoutId={idPrefix ? `${idPrefix}-tracker-dot` : undefined}
                  transition={
                    reduceMotion
                      ? { duration: 0.15 }
                      : { layout: { duration: 0.65, ease: MORPH_EASE } }
                  }
                  className="h-3 w-3 rounded-full bg-[#B3261E]"
                />
              )}
            </div>
            <span
              className={`text-[24px] font-bold tracking-wide ${
                isActive
                  ? dark
                    ? 'text-[#F6EEDC]'
                    : 'text-[#B3261E]'
                  : dark
                    ? 'text-[#F6EEDC]/65'
                    : 'text-[#1F1A17]/65'
              }`}
            >
              P{part}
            </span>
          </div>
        );
      })}
    </motion.div>
  );
};
