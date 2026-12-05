import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MOTION_TOKENS, type MotionSpeed } from '../styles/motionTokens';

export type RevealEffect =
  | 'float-in'
  | 'stagger'
  | 'slide-from-left'
  | 'slide-from-right'
  | 'flip-card'
  | 'draw-on'
  | 'typewriter'
  | 'underline-sweep'
  | 'glow-pulse'
  | 'wipe'
  | 'zoom-pop'
  | 'draw'
  | 'stamp'
  | 'highlight-sweep'
  | 'count-up';

interface RevealProps {
  effect?: RevealEffect;
  visible?: boolean;
  /** Keeps container dimly visible (e.g. morphing card slots before their step arrives) */
  dimWhenHidden?: boolean;
  /** Disable animation and render statically */
  disabled?: boolean;
  staggerIndex?: number;
  /** Stagger interval in ms (80-120ms recommended) */
  staggerMs?: number;
  speed?: MotionSpeed;
  layoutId?: string;
  highlightIndex?: number;
  activeHighlight?: number;
  underlineColor?: string;
  /** Custom initial vertical offset in px (default 22 for stagger/float-in) */
  enterY?: number;
  /** Optional explicit duration override in seconds */
  durationSec?: number;
  /** Skip vertical entry jump so layoutId morphs smoothly in place */
  stationaryMorph?: boolean;
  className?: string;
  style?: React.CSSProperties;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
  children: React.ReactNode;
}

export const Reveal: React.FC<RevealProps> = ({
  effect = 'float-in',
  visible = true,
  dimWhenHidden = false,
  disabled = false,
  staggerIndex = 0,
  staggerMs = MOTION_TOKENS.staggerMs,
  speed = 'medium',
  layoutId,
  highlightIndex,
  activeHighlight = 0,
  underlineColor = '#C8963E',
  enterY,
  durationSec,
  stationaryMorph = false,
  className = '',
  style,
  onClick,
  children
}) => {
  const prefersReduced = useReducedMotion();
  const reduceMotion = Boolean(prefersReduced || disabled);

  const isHighlighted = Boolean(
    highlightIndex && activeHighlight > 0 && activeHighlight === highlightIndex
  );
  const isDimmedByHighlight = Boolean(
    highlightIndex && activeHighlight > 0 && activeHighlight !== highlightIndex
  );

  const hiddenOpacity = dimWhenHidden ? 0.16 : 0;
  const targetOpacity = !visible ? hiddenOpacity : isDimmedByHighlight ? 0.55 : 1;

  const baseHiddenScale = dimWhenHidden
    ? 0.98
    : effect === 'zoom-pop'
      ? 0.9
      : effect === 'flip-card'
        ? 0.94
        : effect === 'stamp'
          ? 1.24
          : 1;

  const targetScale = !visible
    ? baseHiddenScale
    : isHighlighted
      ? 1.03
      : isDimmedByHighlight
        ? 0.99
        : 1;

  const targetFilter = dimWhenHidden
    ? !visible
      ? 'grayscale(0.78)'
      : 'grayscale(0)'
    : undefined;

  const clampedStagger = Math.max(80, Math.min(120, staggerMs)) / 1000;
  const delay = !reduceMotion && visible && staggerIndex > 0 ? staggerIndex * clampedStagger : 0;

  const getPose = (isVisible: boolean, baseOpacity: number) => {
    const sc = isVisible ? targetScale : baseHiddenScale;
    const filterVal = dimWhenHidden
      ? isVisible
        ? 'grayscale(0)'
        : 'grayscale(0.78)'
      : undefined;

    if (dimWhenHidden) {
      return {
        opacity: baseOpacity,
        scale: sc,
        x: 0,
        y: 0,
        ...(filterVal ? { filter: filterVal } : {})
      };
    }

    switch (effect) {
      case 'slide-from-left':
        return { opacity: baseOpacity, x: isVisible ? 0 : -42, scale: sc };
      case 'slide-from-right':
        return { opacity: baseOpacity, x: isVisible ? 0 : 42, scale: sc };
      case 'flip-card':
        return {
          opacity: baseOpacity,
          rotateX: isVisible ? 0 : -16,
          scale: sc,
          transformPerspective: 900
        };
      case 'wipe':
        return {
          opacity: baseOpacity,
          scaleX: isVisible ? 1 : 0.9,
          x: isVisible ? 0 : -18,
          scale: sc
        };
      case 'typewriter':
        return {
          opacity: baseOpacity,
          scaleX: isVisible ? 1 : 0.94,
          x: isVisible ? 0 : -14,
          scale: sc
        };
      case 'underline-sweep':
        return {
          opacity: baseOpacity,
          y: isVisible ? 0 : 12,
          scale: sc
        };
      case 'zoom-pop':
        return { opacity: baseOpacity, scale: sc };
      case 'stamp':
        return {
          opacity: baseOpacity,
          scale: sc,
          rotate: isVisible ? -6 : -10
        };
      case 'glow-pulse':
        return { opacity: baseOpacity, scale: sc };
      case 'stagger':
      case 'float-in':
      default:
        return {
          opacity: baseOpacity,
          y: isVisible || stationaryMorph ? 0 : (enterY ?? 22),
          scale: sc
        };
    }
  };

  const getInitial = () => {
    if (reduceMotion) {
      return { opacity: targetOpacity, ...(targetFilter ? { filter: targetFilter } : {}) };
    }
    return getPose(false, visible ? 0 : hiddenOpacity);
  };

  const getAnimate = () => {
    if (reduceMotion) {
      return {
        opacity: targetOpacity,
        scale: isHighlighted ? 1.02 : 1,
        x: 0,
        y: 0,
        scaleX: 1,
        rotateX: 0,
        ...(targetFilter ? { filter: targetFilter } : {})
      };
    }
    return getPose(visible, targetOpacity);
  };

  const duration = reduceMotion
    ? MOTION_TOKENS.duration.reduced
    : (durationSec ?? MOTION_TOKENS.duration[speed] ?? MOTION_TOKENS.duration.medium);

  const highlightClass = isHighlighted
    ? 'relative z-20 ring-4 ring-[#C8963E] shadow-[0_18px_42px_rgba(200,150,62,0.34)]'
    : '';
  const ghostClass = !visible && dimWhenHidden ? '!shadow-none pointer-events-none' : !visible ? 'pointer-events-none' : '';

  const renderedChildren =
    effect === 'typewriter' && typeof children === 'string' ? (
      <TypewriterText
        text={children}
        visible={visible}
        animate={!reduceMotion}
        durationMs={duration * 1000}
      />
    ) : effect === 'underline-sweep' ? (
      <span className="relative inline-block w-full">
        <span>{children}</span>
        <motion.span
          aria-hidden="true"
          initial={reduceMotion ? false : { scaleX: 0, opacity: 0 }}
          animate={{ scaleX: visible ? 1 : 0, opacity: visible ? 0.9 : 0 }}
          transition={
            reduceMotion
              ? { duration: MOTION_TOKENS.duration.reduced }
              : {
                  duration,
                  delay: visible ? delay + 0.08 : 0,
                  ease: MOTION_TOKENS.ease
                }
          }
          style={{
            backgroundColor: underlineColor,
            transformOrigin: 'left center',
            willChange: reduceMotion ? undefined : 'transform, opacity'
          }}
          className="pointer-events-none mt-1.5 block h-1 w-full rounded-full"
        />
      </span>
    ) : (
      children
    );

  return (
    <motion.div
      layout={Boolean(layoutId) && !reduceMotion}
      layoutId={!reduceMotion ? layoutId : undefined}
      initial={reduceMotion ? false : getInitial()}
      animate={getAnimate()}
      transition={
        reduceMotion
          ? { duration: MOTION_TOKENS.duration.reduced }
          : {
              duration,
              delay,
              ease: MOTION_TOKENS.ease,
              layout: { duration: MOTION_TOKENS.duration.slow, ease: MOTION_TOKENS.ease }
            }
      }
      className={`${className} ${highlightClass} ${ghostClass}`}
      onClick={onClick}
      style={{
        transformOrigin: effect === 'wipe' || effect === 'typewriter' ? 'left center' : 'center center',
        willChange: reduceMotion ? undefined : 'transform, opacity',
        ...style
      }}
    >
      {renderedChildren}
    </motion.div>
  );
};

export const HighlightSweep: React.FC<{
  visible?: boolean;
  color?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ visible = true, color = 'rgba(250, 204, 21, 0.36)', className = '', children }) => {
  const reduceMotion = useReducedMotion();

  return (
    <span className={`relative inline-block px-2 ${className}`}>
      <motion.span
        aria-hidden="true"
        initial={reduceMotion ? false : { scaleX: 0 }}
        animate={{ scaleX: visible ? 1 : 0 }}
        transition={
          reduceMotion
            ? { duration: MOTION_TOKENS.duration.reduced }
            : { duration: MOTION_TOKENS.duration.medium, delay: 0.12, ease: MOTION_TOKENS.ease }
        }
        style={{ backgroundColor: color, transformOrigin: 'left center' }}
        className="pointer-events-none absolute inset-x-0 bottom-1 top-1 -z-10 rounded-md"
      />
      <span className="relative z-10">{children}</span>
    </span>
  );
};

export const UnderlineSweep: React.FC<{
  visible?: boolean;
  color?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ visible = true, color = '#C8963E', className = '', children }) => {
  const reduceMotion = useReducedMotion();

  return (
    <span className={`relative inline-block ${className}`}>
      <span className="relative z-10">{children}</span>
      <motion.span
        aria-hidden="true"
        initial={reduceMotion ? false : { scaleX: 0, opacity: 0 }}
        animate={{ scaleX: visible ? 1 : 0, opacity: visible ? 0.9 : 0 }}
        transition={
          reduceMotion
            ? { duration: MOTION_TOKENS.duration.reduced }
            : { duration: MOTION_TOKENS.duration.medium, delay: 0.1, ease: MOTION_TOKENS.ease }
        }
        style={{ backgroundColor: color, transformOrigin: 'left center' }}
        className="pointer-events-none absolute right-0 -bottom-1 left-0 h-1 rounded-full"
      />
    </span>
  );
};

export const GlowPulse: React.FC<{
  active?: boolean;
  disabled?: boolean;
  glowColor?: string;
  className?: string;
  children: React.ReactNode;
}> = ({
  active = true,
  disabled = false,
  glowColor = 'rgba(200, 150, 62, 0.45)',
  className = '',
  children
}) => {
  const prefersReduced = useReducedMotion();
  const reduceMotion = Boolean(prefersReduced || disabled);

  return (
    <div className={`relative ${className}`}>
      {active && !reduceMotion && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0.2, scale: 0.98 }}
          animate={{ opacity: [0.18, 0.55, 0.18], scale: [0.99, 1.03, 0.99] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          style={{ backgroundColor: glowColor }}
          className="pointer-events-none absolute -inset-1 -z-10 rounded-2xl blur-sm"
        />
      )}
      {children}
    </div>
  );
};

export const WordByWordTitle: React.FC<{
  text: string;
  animate?: boolean;
  staggerMs?: number;
  className?: string;
  renderWord?: (word: string, index: number) => React.ReactNode;
}> = ({ text, animate = true, staggerMs = 90, className = '', renderWord }) => {
  const prefersReduced = useReducedMotion();
  const skip = Boolean(prefersReduced || !animate);
  const words = text.split(' ');
  const stepSec = Math.max(0.08, Math.min(0.12, staggerMs / 1000));

  return (
    <span className={className}>
      {words.map((word, idx) => (
        <React.Fragment key={`${word}-${idx}`}>
          <motion.span
            initial={skip ? false : { opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={
              skip
                ? { duration: MOTION_TOKENS.duration.reduced }
                : {
                    duration: MOTION_TOKENS.duration.medium,
                    delay: idx * stepSec,
                    ease: MOTION_TOKENS.ease
                  }
            }
            style={{ willChange: skip ? undefined : 'transform, opacity' }}
            className="inline-block"
          >
            {renderWord ? renderWord(word, idx) : word}
          </motion.span>
          {idx < words.length - 1 ? ' ' : ''}
        </React.Fragment>
      ))}
    </span>
  );
};

export const TypewriterText: React.FC<{
  text: string;
  visible?: boolean;
  animate?: boolean;
  durationMs?: number;
  className?: string;
}> = ({ text, visible = true, animate = true, durationMs = 1100, className = '' }) => {
  const prefersReduced = useReducedMotion();
  const skip = Boolean(prefersReduced || !animate);
  const [count, setCount] = useState<number>(skip ? text.length : visible ? 0 : 0);

  useEffect(() => {
    if (!visible) {
      setCount(0);
      return;
    }
    if (skip) {
      setCount(text.length);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      setCount(Math.floor(progress * text.length));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setCount(text.length);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, visible, skip, durationMs]);

  const typed = text.slice(0, count);
  const rest = text.slice(count);

  return (
    <span className={className}>
      <span>{typed}</span>
      {rest && (
        <span className="opacity-0 select-none" aria-hidden="true">
          {rest}
        </span>
      )}
    </span>
  );
};

export const ParallaxLayer: React.FC<{
  depthX?: number;
  depthY?: number;
  triggerKey?: number | string;
  enabled?: boolean;
  className?: string;
  children: React.ReactNode;
}> = ({
  depthX = 6,
  depthY = 4,
  triggerKey = 0,
  enabled = true,
  className = '',
  children
}) => {
  const prefersReduced = useReducedMotion();
  const active = Boolean(enabled && !prefersReduced);
  const maxPx = MOTION_TOKENS.parallaxMaxPx;
  const numeric = typeof triggerKey === 'number' ? triggerKey : 1;
  const tx = active ? Math.max(-maxPx, Math.min(maxPx, ((numeric % 3) - 1) * depthX)) : 0;
  const ty = active ? Math.max(-maxPx, Math.min(maxPx, ((numeric % 2) === 0 ? 1 : -1) * depthY)) : 0;

  return (
    <motion.div
      animate={{ x: tx, y: ty }}
      transition={
        active
          ? { duration: MOTION_TOKENS.duration.slow, ease: MOTION_TOKENS.ease }
          : { duration: 0 }
      }
      className={className}
      style={{ willChange: active ? 'transform' : undefined }}
    >
      {children}
    </motion.div>
  );
};

export const CountUpStat: React.FC<{
  target: number;
  decimals?: number;
  suffix?: string;
  durationMs?: number;
  animate?: boolean;
  visible?: boolean;
  className?: string;
}> = ({
  target,
  decimals = 0,
  suffix = '',
  durationMs = MOTION_TOKENS.durationMs.slow,
  animate = true,
  visible = true,
  className = ''
}) => {
  const reduceMotion = useReducedMotion();
  const skipAnimation = Boolean(reduceMotion || !animate);
  const [val, setVal] = useState(skipAnimation ? target : visible ? 0 : 0);

  useEffect(() => {
    if (skipAnimation) {
      setVal(target);
      return;
    }
    if (!visible) {
      setVal(0);
      return;
    }
    let raf = 0;
    const duration = Math.max(150, durationMs);
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      // Smooth cubic-bezier(0.22, 1, 0.36, 1)-like easeOut
      const eased = 1 - Math.pow(1 - progress, 3);
      setVal(target * eased);
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setVal(target);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs, skipAnimation, visible]);

  const formatted =
    decimals > 0
      ? val.toFixed(decimals).replace('.', ',')
      : Math.round(val).toString();

  return (
    <span className={`tabular-nums ${className}`}>
      {formatted}
      {suffix}
    </span>
  );
};
