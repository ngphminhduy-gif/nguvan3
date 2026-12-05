import type { ImageAssetRecord, TimerStatus } from '../types/survey';

export function formatSecondsClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getTimerStatus(elapsedSeconds: number): TimerStatus {
  if (elapsedSeconds > 600) return 'overtime';
  if (elapsedSeconds >= 510) return 'warning';
  return 'normal';
}

export function calculateStageScale(viewportWidth: number, viewportHeight: number, paddingPx = 24): number {
  const availableW = Math.max(320, viewportWidth - paddingPx * 2);
  const availableH = Math.max(200, viewportHeight - paddingPx * 2);
  const scaleW = availableW / 1920;
  const scaleH = availableH / 1080;
  return Math.min(scaleW, scaleH);
}

export function collectImageCredits(
  assets: Partial<Record<string, ImageAssetRecord>>,
  slotOrder: string[]
): Array<{ slotId: string; caption: string }> {
  const seenSlots = new Set<string>();
  const seenCaptions = new Set<string>();
  const credits: Array<{ slotId: string; caption: string }> = [];

  for (const slotId of slotOrder) {
    const asset = assets[slotId];
    if (asset && asset.dataUrl && asset.caption.trim().length > 0) {
      seenSlots.add(slotId);
      const cap = asset.caption.trim();
      if (!seenCaptions.has(cap)) {
        seenCaptions.add(cap);
        credits.push({ slotId, caption: cap });
      }
    }
  }

  for (const [slotId, asset] of Object.entries(assets)) {
    if (!seenSlots.has(slotId) && asset && asset.dataUrl && asset.caption.trim().length > 0) {
      const cap = asset.caption.trim();
      if (!seenCaptions.has(cap)) {
        seenCaptions.add(cap);
        credits.push({ slotId, caption: cap });
      }
    }
  }

  return credits;
}

export function shouldAcceptRapidAction(
  lastActionTs: number,
  nowTs: number,
  minGapMs = 150
): boolean {
  return nowTs - lastActionTs >= minGapMs;
}

export function classifySwipeGesture(
  dx: number,
  dy: number,
  thresholdPx = 48
): 'next' | 'prev' | null {
  if (Math.abs(dx) < thresholdPx) return null;
  if (Math.abs(dx) <= Math.abs(dy) * 1.5) return null;
  return dx < 0 ? 'next' : 'prev';
}

export function isProjectorAlive(
  lastSeenTs: number | null,
  nowTs: number,
  maxAgeMs = 7000
): boolean {
  return lastSeenTs !== null && Number.isFinite(lastSeenTs) && lastSeenTs > 0 && nowTs - lastSeenTs <= maxAgeMs;
}

