import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCw } from 'lucide-react';
import { SlideCanvas } from './SlideCanvas';
import { getDecorUrlsForSlide } from '../content/decor';
import { SLIDES } from '../content/slides';
import { DEFAULT_LIVE_STATE, surveyStore } from '../services/surveyStore';
import { calculateStageScale, classifySwipeGesture } from '../utils/presentationHelpers';
import {
  preloadImageUrls,
  preloadPresentationFonts,
  preloadSlideImages,
  preloadSpecificSlideAssets
} from '../utils/preloadAssets';
import {
  EMPTY_OVERRIDES,
  resolveEffectiveImageLayout,
  resolveSlidesWithOverrides
} from '../utils/slideOverrides';
import type {
  ImageAssetRecord,
  LivePresentationState,
  PresentationOverrides,
  SharedAssetSlotId,
  SurveyResponseDoc
} from '../types/survey';

const CONTROLS_HIDE_DELAY_MS = 2000;

export const ReadOnlyShareView: React.FC<{ initialSlide?: number }> = ({ initialSlide }) => {
  const [overrides, setOverrides] = useState<PresentationOverrides>(EMPTY_OVERRIDES);
  const [responses, setResponses] = useState<SurveyResponseDoc[]>([]);
  const [assets, setAssets] = useState<Partial<Record<SharedAssetSlotId, ImageAssetRecord>>>({});

  const [slideNum, setSlideNum] = useState<number>(() =>
    initialSlide ? Math.max(1, Math.min(SLIDES.length, initialSlide)) : 1
  );
  const [controlsVisible, setControlsVisible] = useState(true);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [stageScale, setStageScale] = useState(0.5);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const resolvedSlides = useMemo(
    () => resolveSlidesWithOverrides(SLIDES, overrides),
    [overrides]
  );
  const currentDef = resolvedSlides[slideNum - 1] ?? resolvedSlides[0];

  // Read-only subscription to slide overrides, responses, and shared assets only (never reads live/state)
  useEffect(() => {
    const unsub = surveyStore.subscribe((snap) => {
      setOverrides(snap.overrides);
      setResponses(snap.responses);
      setAssets(snap.assets);
    });
    return unsub;
  }, []);

  // Sync if URL hash directly changes to #/xem/:slide
  useEffect(() => {
    if (typeof initialSlide === 'number') {
      const clamped = Math.max(1, Math.min(SLIDES.length, initialSlide));
      setSlideNum(clamped);
    }
  }, [initialSlide]);

  // Keep #/xem/<n> hash synced cleanly without polluting browser history
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const expectedHash = `#/xem/${slideNum}`;
    if (window.location.hash !== expectedHash) {
      try {
        window.history.replaceState(null, '', expectedHash);
      } catch {
        // ignore
      }
    }
  }, [slideNum]);

  // Preload presentation fonts, shared assets, and next/prev slide assets
  useEffect(() => {
    preloadPresentationFonts();
  }, []);

  useEffect(() => {
    preloadSlideImages(assets);
  }, [assets]);

  useEffect(() => {
    const nextIdx = Math.min(SLIDES.length, slideNum + 1);
    const prevIdx = Math.max(1, slideNum - 1);
    preloadImageUrls([
      ...getDecorUrlsForSlide(slideNum),
      ...getDecorUrlsForSlide(nextIdx),
      ...getDecorUrlsForSlide(prevIdx)
    ]);
    const nextDef = SLIDES[nextIdx - 1];
    if (nextDef) {
      const nextLayout = resolveEffectiveImageLayout(nextDef, overrides.slides[nextDef.number], assets);
      preloadSpecificSlideAssets([...nextLayout.activeSlots, ...nextLayout.vaultSlots], assets);
    }
  }, [slideNum, overrides, assets]);

  // Fit 16:9 stage cleanly to entire viewport (like ProjectorView)
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      setStageScale(calculateStageScale(rect.width, rect.height, 0));
      setIsPortraitMobile(window.innerHeight > window.innerWidth && window.innerWidth < 900);
    };
    updateScale();
    const obs = new ResizeObserver(updateScale);
    obs.observe(el);
    window.addEventListener('resize', updateScale);
    return () => {
      obs.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, CONTROLS_HIDE_DELAY_MS);
  }, []);

  // Auto-hide controls after 2 seconds of inactivity
  useEffect(() => {
    revealControls();
    const onActivity = () => revealControls();
    window.addEventListener('mousemove', onActivity);
    window.addEventListener('mousedown', onActivity);
    window.addEventListener('touchstart', onActivity, { passive: true });
    return () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      window.removeEventListener('mousemove', onActivity);
      window.removeEventListener('mousedown', onActivity);
      window.removeEventListener('touchstart', onActivity);
    };
  }, [revealControls]);

  const toggleFullscreen = useCallback(() => {
    void (async () => {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch {
        // ignore if blocked in embedded iframe
      }
    })();
  }, []);

  const handleNext = useCallback(() => {
    revealControls();
    setSlideNum((prev) => (prev < SLIDES.length ? prev + 1 : prev));
  }, [revealControls]);

  const handlePrev = useCallback(() => {
    revealControls();
    setSlideNum((prev) => (prev > 1 ? prev - 1 : prev));
  }, [revealControls]);

  // Keyboard shortcuts: Left / Right / F
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        revealControls();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, revealControls, toggleFullscreen]);

  const viewerLive: LivePresentationState = {
    ...DEFAULT_LIVE_STATE,
    slide: slideNum,
    step: Math.max(10, currentDef.stepsCount),
    highlight: 0,
    blackout: false,
    rehearsalMode: false,
    laserActive: false
  };

  return (
    <div
      ref={wrapperRef}
      data-testid="readonly-share-view"
      onTouchStart={(e) => {
        revealControls();
        const touch = e.touches[0];
        if (touch) swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
      }}
      onTouchEnd={(e) => {
        const start = swipeStartRef.current;
        swipeStartRef.current = null;
        const touch = e.changedTouches[0];
        if (!start || !touch) return;
        const dir = classifySwipeGesture(touch.clientX - start.x, touch.clientY - start.y);
        if (dir === 'next') handleNext();
        else if (dir === 'prev') handlePrev();
      }}
      className={`relative flex h-dvh w-screen items-center justify-center overflow-hidden bg-[#1F1A17] text-[#F6EEDC] select-none ${
        controlsVisible ? '' : 'cursor-none'
      }`}
    >
      {/* Subtle portrait-mobile rotation suggestion */}
      {isPortraitMobile && (
        <div
          data-testid="portrait-rotate-hint"
          className="pointer-events-none fixed top-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[#C8963E]/35 bg-[#2A231F]/80 px-3 py-1 text-[11px] font-medium whitespace-nowrap text-[#F6EEDC]/90 backdrop-blur-xs"
        >
          <RotateCw className="h-3 w-3 shrink-0 text-[#E3B462]" />
          <span>Xoay ngang để xem rõ hơn</span>
        </div>
      )}

      {/* Pure 16:9 slide stage — identical to Projector screen */}
      <div
        style={{
          width: 1920,
          height: 1080,
          transform: `scale(${stageScale})`,
          transformOrigin: 'center center'
        }}
        className="relative shrink-0 overflow-hidden shadow-2xl"
        data-testid="readonly-stage"
      >
        <SlideCanvas
          live={viewerLive}
          overrides={overrides}
          responses={responses}
          assets={assets}
          viewerRole="viewer"
          viewerStepByStep={false}
        />
      </div>

      {/* Auto-hiding minimal navigation overlay (fades out after 2s inactivity) */}
      <div
        data-testid="viewer-nav-overlay"
        className={`pointer-events-none fixed inset-0 z-20 transition-opacity duration-300 motion-reduce:transition-none ${
          controlsVisible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Left translucent ‹ button */}
        {slideNum > 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            aria-label="Slide trước"
            className={`absolute top-1/2 left-3 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#C8963E]/40 bg-[#1F1A17]/45 text-[#F6EEDC]/85 backdrop-blur-xs transition-all hover:bg-[#1F1A17]/75 hover:text-white sm:left-5 sm:h-14 sm:w-14 ${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <ChevronLeft className="h-7 w-7 sm:h-8 sm:w-8" />
          </button>
        )}

        {/* Right translucent › button */}
        {slideNum < SLIDES.length && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            aria-label="Slide tiếp theo"
            className={`absolute top-1/2 right-3 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#C8963E]/40 bg-[#1F1A17]/45 text-[#F6EEDC]/85 backdrop-blur-xs transition-all hover:bg-[#1F1A17]/75 hover:text-white sm:right-5 sm:h-14 sm:w-14 ${
              controlsVisible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
          >
            <ChevronRight className="h-7 w-7 sm:h-8 sm:w-8" />
          </button>
        )}

        {/* Small n/11 indicator centered at bottom */}
        <div
          data-testid="viewer-slide-indicator"
          className="tabular-nums fixed bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-[#C8963E]/30 bg-[#1F1A17]/60 px-3 py-1 text-xs font-bold text-[#F6EEDC]/90 backdrop-blur-xs"
        >
          {slideNum}/{SLIDES.length}
        </div>
      </div>
    </div>
  );
};
