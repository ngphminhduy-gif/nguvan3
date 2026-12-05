import type { ImageAssetRecord, SharedAssetSlotId } from '../types/survey';

const preloadedUrls = new Set<string>();

function preloadSingleDataUrl(src: string | undefined): void {
  if (typeof Image === 'undefined' || !src || preloadedUrls.has(src)) return;
  preloadedUrls.add(src);
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  if (typeof img.decode === 'function') {
    void img.decode().catch(() => {
      // ignore decode failure on unloaded data urls
    });
  }
}

/**
 * Preload shared slide images in the background so switching slides never flashes unloaded frames.
 */
export function preloadSlideImages(
  assets: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>
): void {
  for (const record of Object.values(assets)) {
    preloadSingleDataUrl(record?.dataUrl);
  }
}

/**
 * Preload all slots belonging to a specific target slide (e.g. next slide) cleanly ahead of slide entry.
 */
export function preloadSpecificSlideAssets(
  slotIds: SharedAssetSlotId[],
  assets: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>
): void {
  for (const slotId of slotIds) {
    preloadSingleDataUrl(assets[slotId]?.dataUrl);
  }
}

/**
 * Preload static asset URLs (e.g. slide decor sheets & bronze drum) ahead of slide transitions.
 */
export function preloadImageUrls(urls: string[]): void {
  for (const url of urls) {
    preloadSingleDataUrl(url);
  }
}

/**
 * Decode an image with a strict timeout fallback so slow networks never stall slide entrance.
 */
export function decodeImageWithTimeout(src: string, timeoutMs = 1500): Promise<void> {
  if (typeof window === 'undefined' || typeof Image === 'undefined' || !src) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().then(finish, finish);
      } else {
        finish();
      }
    };
    img.onerror = finish;
    img.src = src;
    preloadedUrls.add(src);
    if (img.complete) {
      if (typeof img.decode === 'function') {
        img.decode().then(finish, finish);
      } else {
        finish();
      }
    }
  });
}

/**
 * Preload Google font faces cleanly on initial startup to avoid layout shifts.
 */
export function preloadPresentationFonts(): void {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  void document.fonts.ready;
}
