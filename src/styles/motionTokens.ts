export const MOTION_TOKENS = {
  duration: {
    fast: 0.2, // 200ms
    medium: 0.4, // 400ms
    slow: 0.7, // 700ms
    reduced: 0.15 // 150ms for prefers-reduced-motion
  },
  durationMs: {
    fast: 200,
    medium: 400,
    slow: 700,
    reduced: 150
  },
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
  easeOut: [0, 0, 0.2, 1] as [number, number, number, number],
  spring: {
    type: 'spring' as const,
    stiffness: 210,
    damping: 14,
    mass: 0.9
  },
  staggerSec: 0.1, // 100ms (within 80–120ms range)
  staggerMs: 100,
  parallaxMaxPx: 8
} as const;

export type MotionSpeed = keyof typeof MOTION_TOKENS.duration;

export function getDurationSec(speed: MotionSpeed = 'medium', reduced = false): number {
  if (reduced) return MOTION_TOKENS.duration.reduced;
  return MOTION_TOKENS.duration[speed];
}
