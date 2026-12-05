import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Crosshair,
  HelpCircle,
  KeyRound,
  Moon,
  Pencil,
  ShieldAlert,
  SlidersHorizontal,
  Timer,
  X
} from 'lucide-react';
import { SlideCanvas } from './SlideCanvas';
import { PROJECTOR_PRESENCE_CHANNEL, PROJECTOR_PRESENCE_KEY } from './ProjectorView';
import { ToolsDrawer } from './ToolsDrawer';
import { SLIDES } from '../content/slides';
import { DEFAULT_LIVE_STATE, surveyStore, type SyncBackendMode } from '../services/surveyStore';
import {
  calculateStageScale,
  classifySwipeGesture,
  formatSecondsClock,
  isProjectorAlive,
  shouldAcceptRapidAction
} from '../utils/presentationHelpers';
import { preloadPresentationFonts, preloadSlideImages } from '../utils/preloadAssets';
import {
  EMPTY_OVERRIDES,
  hasSlideOverrides,
  resolveSlidesWithOverrides
} from '../utils/slideOverrides';
import {
  advanceSlideOrStep,
  filterVisibleResponses,
  getAutoSurveyTransition,
  getInitialStepForSlide,
  getNextActionPreview,
  retreatSlideOrStep
} from '../utils/surveyLogic';
import type {
  ImageAssetRecord,
  LivePresentationState,
  PresentationOverrides,
  SharedAssetSlotId,
  SurveyResponseDoc
} from '../types/survey';

const PIN_STORAGE_KEY = 'nv12_console_pin_v2';
const PIN_UNLOCKED_KEY = 'nv12_console_unlocked_v2';
const NOTES_FONT_KEY = 'nv12_notes_font_size_v1';
const DEFAULT_PIN = '1234';

function safeGetStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, val: string): void {
  try {
    localStorage.setItem(key, val);
  } catch {
    // ignore
  }
}

function readInitialNotesFont(): number {
  const raw = safeGetStorage(NOTES_FONT_KEY);
  const parsed = raw ? Number(raw) : NaN;
  if (Number.isFinite(parsed) && parsed >= 18 && parsed <= 36) {
    return parsed;
  }
  return 24;
}

const MiniatureSlideFrame = React.memo<{
  live: LivePresentationState;
  overrides?: PresentationOverrides;
  responses: SurveyResponseDoc[];
  assets: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>;
  laserMode?: boolean;
  onLaserMove?: (x: number, y: number) => void;
  onLaserLeave?: () => void;
}>(({ live, overrides, responses, assets, laserMode = false, onLaserMove, onLaserLeave }) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.2);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      setScale(calculateStageScale(rect.width, rect.height, 0));
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!laserMode || !onLaserMove || !stageBoxRef.current) return;
    const rect = stageBoxRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onLaserMove(nx, ny);
  };

  const scaledW = Math.max(120, Math.round(1920 * scale));
  const scaledH = Math.max(68, Math.round(1080 * scale));

  return (
    <div
      ref={outerRef}
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
    >
      <div
        ref={stageBoxRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => {
          if (laserMode && onLaserLeave) onLaserLeave();
        }}
        style={{ width: scaledW, height: scaledH }}
        className={`relative shrink-0 overflow-hidden rounded-xl border bg-[#1F1A17] shadow-xs ${
          laserMode
            ? 'cursor-crosshair border-[#C8963E]/45 ring-2 ring-[#B3261E]'
            : 'border-[#C8963E]/45'
        }`}
      >
        <div
          className="pointer-events-none absolute top-1/2 left-1/2 origin-center"
          style={{
            width: 1920,
            height: 1080,
            transform: `translate(-50%, -50%) scale(${scale})`
          }}
        >
          {live.blackout ? (
            <div className="flex h-full w-full items-center justify-center bg-[#1F1A17] text-4xl font-bold text-[#C8963E]">
              MÀN HÌNH ĐEN
            </div>
          ) : (
            <SlideCanvas
              live={live}
              overrides={overrides}
              responses={responses}
              assets={assets}
              viewerRole="console"
            />
          )}
        </div>

        {live.laserActive && !live.blackout && (
          <div
            className="pointer-events-none absolute z-30 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#EF4444] ring-4 ring-[#EF4444]/35"
            style={{
              left: `${(live.laserX ?? 0.5) * 100}%`,
              top: `${(live.laserY ?? 0.5) * 100}%`
            }}
          />
        )}
      </div>
    </div>
  );
});

MiniatureSlideFrame.displayName = 'MiniatureSlideFrame';

export const ConsoleView: React.FC<{ autoRehearsal?: boolean }> = ({
  autoRehearsal = false
}) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    return safeGetStorage(PIN_UNLOCKED_KEY) === '1';
  });
  const [currentPin, setCurrentPin] = useState<string>(
    () => safeGetStorage(PIN_STORAGE_KEY) || DEFAULT_PIN
  );
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [backendMode, setBackendMode] = useState<SyncBackendMode>('connecting');
  const [warningMessage, setWarningMessage] = useState<string | null>(null);
  const [live, setLive] = useState<LivePresentationState>(DEFAULT_LIVE_STATE);
  const [optimisticLive, setOptimisticLive] = useState<LivePresentationState | null>(null);
  const [responses, setResponses] = useState<SurveyResponseDoc[]>([]);
  const [assets, setAssets] = useState<Partial<Record<SharedAssetSlotId, ImageAssetRecord>>>({});
  const [activeOverrides, setActiveOverrides] = useState<PresentationOverrides>(EMPTY_OVERRIDES);
  const [projectorAudioUnlocked, setProjectorAudioUnlocked] = useState<boolean>(false);

  // Projector presence status
  const [projectorLastSeen, setProjectorLastSeen] = useState<number | null>(() => {
    const raw = safeGetStorage(PROJECTOR_PRESENCE_KEY);
    const num = raw ? Number(raw) : NaN;
    return Number.isFinite(num) ? num : null;
  });
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  // Simplified UI states (Tools drawer CLOSED by default)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [notesFontSize, setNotesFontSize] = useState<number>(readInitialNotesFont);
  const [showTimer, setShowTimer] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [laserMode, setLaserMode] = useState(false);

  const displayLive = optimisticLive ?? live;
  const liveRef = useRef<LivePresentationState>(displayLive);
  liveRef.current = displayLive;

  const didBootstrapRef = useRef(false);
  const lastNextTsRef = useRef(0);
  const lastLaserSendRef = useRef(0);
  const laserOffTimerRef = useRef<number | null>(null);
  const fontDebounceRef = useRef<number | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const resolvedSlides = useMemo(
    () => resolveSlidesWithOverrides(SLIDES, activeOverrides),
    [activeOverrides]
  );

  useEffect(() => {
    preloadPresentationFonts();
  }, []);

  useEffect(() => {
    preloadSlideImages(assets);
  }, [assets]);

  useEffect(() => {
    const unsub = surveyStore.subscribe((snap) => {
      setBackendMode(snap.mode);
      setWarningMessage(snap.warningMessage);
      setLive(snap.live);
      setOptimisticLive(null);
      setResponses(snap.responses);
      setAssets(snap.assets);
      setActiveOverrides(snap.overrides);
      setProjectorAudioUnlocked(snap.projectorAudioUnlocked);
    });
    return unsub;
  }, []);

  const currentDef = resolvedSlides[displayLive.slide - 1] ?? resolvedSlides[0];

  // Projector heartbeat listener (BroadcastChannel + localStorage + 2.5s tick)
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel(PROJECTOR_PRESENCE_CHANNEL);
        channel.onmessage = (event) => {
          const data = event.data as { type?: string; ts?: number } | null;
          if (data?.type === 'ping') {
            setProjectorLastSeen(data.ts ?? Date.now());
            setNowTick(Date.now());
          } else if (data?.type === 'bye') {
            setProjectorLastSeen(null);
          }
        };
      }
    } catch {
      // ignore
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === PROJECTOR_PRESENCE_KEY) {
        const num = e.newValue ? Number(e.newValue) : NaN;
        setProjectorLastSeen(Number.isFinite(num) ? num : null);
        setNowTick(Date.now());
      }
    };
    window.addEventListener('storage', onStorage);

    const pollId = window.setInterval(() => {
      const raw = safeGetStorage(PROJECTOR_PRESENCE_KEY);
      const num = raw ? Number(raw) : NaN;
      setProjectorLastSeen(Number.isFinite(num) ? num : null);
      setNowTick(Date.now());
    }, 2500);

    return () => {
      window.removeEventListener('storage', onStorage);
      window.clearInterval(pollId);
      channel?.close();
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    return () => {
      if (laserOffTimerRef.current !== null) {
        window.clearTimeout(laserOffTimerRef.current);
      }
      if (fontDebounceRef.current !== null) {
        window.clearTimeout(fontDebounceRef.current);
      }
    };
  }, []);

  // Ensure initial live/state document exists once console is unlocked
  useEffect(() => {
    if (!unlocked || didBootstrapRef.current) return;
    didBootstrapRef.current = true;
    if (autoRehearsal) {
      void surveyStore.updateLiveState({ rehearsalMode: true });
    } else {
      void surveyStore.updateLiveState({});
    }
  }, [unlocked, autoRehearsal]);

  // Optional stopwatch timer (console-only)
  useEffect(() => {
    if (!showTimer || !timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [showTimer, timerRunning]);

  const openFullScreenEditor = useCallback(() => {
    setLaserMode(false);
    setDrawerOpen(false);
    window.location.hash = '#/dieu-hanh/sua';
  }, []);

  const applyOptimisticPatch = useCallback((patch: Partial<LivePresentationState>) => {
    const nextOptimistic: LivePresentationState = {
      ...liveRef.current,
      ...patch,
      updatedAtMs: Date.now()
    };
    liveRef.current = nextOptimistic;
    setOptimisticLive(nextOptimistic);
    void surveyStore.updateLiveState(patch);
  }, []);

  // Automatically close survey when 2:30 server countdown reaches 0 (preserving closesAtMs for +15s phone grace)
  useEffect(() => {
    if (!unlocked) return;
    if (displayLive.surveyStatus !== 'running' || typeof displayLive.closesAtMs !== 'number') {
      return;
    }
    const delayMs = Math.max(0, displayLive.closesAtMs - surveyStore.getServerNowMs());
    const id = window.setTimeout(() => {
      applyOptimisticPatch({
        round1Open: false,
        surveyStatus: 'closed',
        pausedRemainingMs: null
      });
    }, delayMs + 50);
    return () => window.clearTimeout(id);
  }, [unlocked, displayLive.surveyStatus, displayLive.closesAtMs, applyOptimisticPatch]);

  const applySlideAndStep = useCallback(
    (nextSlide: number, nextStep: number) => {
      const current = liveRef.current;
      const slideChanged = nextSlide !== current.slide;
      const transitionPatch = getAutoSurveyTransition(
        current.slide,
        nextSlide,
        {
          round1Open: current.round1Open,
          round2Open: current.round2Open,
          surveyStatus: current.surveyStatus,
          closesAtMs: current.closesAtMs,
          pausedRemainingMs: current.pausedRemainingMs
        },
        surveyStore.getServerNowMs()
      );
      applyOptimisticPatch({
        slide: nextSlide,
        step: nextStep,
        ...(slideChanged ? { highlight: 0 } : {}),
        ...(transitionPatch ?? {})
      });
    },
    [applyOptimisticPatch]
  );

  // 150ms double-click guard on Sau ▶
  const handleNext = useCallback(() => {
    const now = Date.now();
    if (!shouldAcceptRapidAction(lastNextTsRef.current, now, 150)) {
      return;
    }
    lastNextTsRef.current = now;
    const { slide, step } = advanceSlideOrStep(
      liveRef.current.slide,
      liveRef.current.step,
      resolvedSlides
    );
    applySlideAndStep(slide, step);
  }, [applySlideAndStep, resolvedSlides]);

  const handlePrev = useCallback(() => {
    const { slide, step } = retreatSlideOrStep(
      liveRef.current.slide,
      liveRef.current.step,
      resolvedSlides
    );
    applySlideAndStep(slide, step);
  }, [applySlideAndStep, resolvedSlides]);

  const handleJumpSlide = useCallback(
    (targetSlide: number) => {
      const clamped = Math.max(1, Math.min(resolvedSlides.length, targetSlide));
      applySlideAndStep(clamped, getInitialStepForSlide(clamped, resolvedSlides));
    },
    [applySlideAndStep, resolvedSlides]
  );

  const handleToggleBlackout = useCallback(() => {
    applyOptimisticPatch({ blackout: !liveRef.current.blackout });
  }, [applyOptimisticPatch]);

  const handleSetHighlight = useCallback(
    (index: number) => {
      const nextVal = index === 0 ? 0 : liveRef.current.highlight === index ? 0 : index;
      applyOptimisticPatch({ highlight: nextVal });
    },
    [applyOptimisticPatch]
  );

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if blocked in iframe
    }
  }, []);

  const handleToggleLaserMode = useCallback(() => {
    setLaserMode((prev) => {
      const next = !prev;
      if (!next) {
        if (laserOffTimerRef.current !== null) {
          window.clearTimeout(laserOffTimerRef.current);
          laserOffTimerRef.current = null;
        }
        applyOptimisticPatch({ laserActive: false });
      }
      return next;
    });
  }, [applyOptimisticPatch]);

  // Throttled <= 30 updates/sec (33ms) + auto-off 2s
  const handleLaserMove = useCallback((nx: number, ny: number) => {
    const now = Date.now();
    if (now - lastLaserSendRef.current < 33) return;
    lastLaserSendRef.current = now;
    void surveyStore.updateLiveState({
      laserActive: true,
      laserX: Number(nx.toFixed(4)),
      laserY: Number(ny.toFixed(4))
    });
    if (laserOffTimerRef.current !== null) {
      window.clearTimeout(laserOffTimerRef.current);
    }
    laserOffTimerRef.current = window.setTimeout(() => {
      void surveyStore.updateLiveState({ laserActive: false });
      laserOffTimerRef.current = null;
    }, 2000);
  }, []);

  const handleLaserLeave = useCallback(() => {
    if (laserOffTimerRef.current !== null) {
      window.clearTimeout(laserOffTimerRef.current);
      laserOffTimerRef.current = null;
    }
    if (liveRef.current.laserActive) {
      void surveyStore.updateLiveState({ laserActive: false });
    }
  }, []);

  const handleFontSizeChange = useCallback((nextSize: number) => {
    setNotesFontSize(nextSize);
    if (fontDebounceRef.current !== null) {
      window.clearTimeout(fontDebounceRef.current);
    }
    fontDebounceRef.current = window.setTimeout(() => {
      safeSetStorage(NOTES_FONT_KEY, String(nextSize));
      fontDebounceRef.current = null;
    }, 180);
  }, []);

  // Keyboard shortcuts when unlocked
  useEffect(() => {
    if (!unlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping = Boolean(
        target &&
          (target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT' ||
            target.isContentEditable)
      );

      if (isTyping) {
        if (e.key === 'Escape') {
          (target as HTMLElement).blur();
        }
        return;
      }

      if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        openFullScreenEditor();
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (shortcutsOpen) {
          setShortcutsOpen(false);
          return;
        }
        if (drawerOpen) {
          setDrawerOpen(false);
          return;
        }
        handleSetHighlight(0);
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        handleToggleBlackout();
      } else if (e.key >= '1' && e.key <= '5') {
        e.preventDefault();
        handleSetHighlight(Number(e.key));
      } else if (e.key === '0') {
        e.preventDefault();
        handleSetHighlight(0);
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void handleToggleFullscreen();
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        setDrawerOpen((v) => !v);
      } else if (e.key === 'l' || e.key === 'L') {
        e.preventDefault();
        handleToggleLaserMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    unlocked,
    shortcutsOpen,
    drawerOpen,
    handleNext,
    handlePrev,
    handleToggleBlackout,
    handleSetHighlight,
    handleToggleFullscreen,
    handleToggleLaserMode,
    openFullScreenEditor
  ]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expectedPin = safeGetStorage(PIN_STORAGE_KEY) || DEFAULT_PIN;
    if (pinInput.trim() === expectedPin) {
      safeSetStorage(PIN_STORAGE_KEY, expectedPin);
      safeSetStorage(PIN_UNLOCKED_KEY, '1');
      setCurrentPin(expectedPin);
      setUnlocked(true);
      setPinError(null);
    } else {
      setPinError('Mã PIN chưa đúng. Thử lại (mặc định: 1234).');
    }
  };

  const nextDef = resolvedSlides[displayLive.slide] ?? null;
  const nextSlideLive = useMemo<LivePresentationState | null>(() => {
    if (!nextDef) return null;
    return {
      ...displayLive,
      slide: nextDef.number,
      step: nextDef.stepsCount,
      highlight: 0,
      blackout: false,
      laserActive: false
    };
  }, [displayLive, nextDef]);

  if (!unlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6EEDC] p-6 text-[#1F1A17]">
        <form
          onSubmit={handlePinSubmit}
          className="w-full max-w-md rounded-3xl border border-[#C8963E]/45 bg-[#FBF8F1] p-8 shadow-sm"
        >
          <div className="mb-4 flex items-center gap-3 text-[#B3261E]">
            <KeyRound className="h-7 w-7" />
            <h1 className="font-display text-2xl font-bold">Mở màn hình Điều hành</h1>
          </div>
          <p className="mb-5 text-sm leading-relaxed text-[#1F1A17]/75">
            Nhập mã PIN 4 số để tránh học sinh mở nhầm màn điều khiển (mặc định lần đầu:{' '}
            <strong>1234</strong>).
          </p>
          <label
            htmlFor="console-pin-input"
            className="block text-xs font-bold uppercase tracking-wider text-[#1F1A17]/70"
          >
            Mã PIN 4 số
          </label>
          <input
            id="console-pin-input"
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
              setPinError(null);
            }}
            placeholder="••••"
            className="mt-2 w-full rounded-xl border border-[#1F1A17]/25 bg-white px-4 py-3 text-center text-2xl font-bold tracking-[0.5em] text-[#1F1A17] focus:border-[#2F6F6B] focus:outline-none"
            autoFocus
          />
          {pinError && <p className="mt-2 text-sm font-semibold text-[#B3261E]">{pinError}</p>}
          <div className="mt-6 flex items-center gap-3">
            <a
              href="#/"
              className="rounded-xl border border-[#1F1A17]/20 px-4 py-2.5 text-sm font-semibold text-[#1F1A17] hover:bg-[#EDE2C8]"
            >
              Quay lại
            </a>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[#B3261E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#961f18]"
            >
              Xác nhận mở
            </button>
          </div>
        </form>
      </div>
    );
  }

  const nextActionPreview = getNextActionPreview(
    displayLive.slide,
    displayLive.step,
    resolvedSlides
  );
  const projectorConnected = isProjectorAlive(projectorLastSeen, nowTick, 7000);

  const r1RealCount = filterVisibleResponses(responses, 1, false, displayLive.round1ClearedAt).length;
  const r1FakeCount = responses.filter((r) => r.round === 1 && r.fake === true).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#EDE2C8] text-[#1F1A17] lg:h-screen lg:overflow-hidden">
      {/* Slim Top Status Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#C8963E]/40 bg-[#F6EEDC] px-4 py-1.5">
        <div className="flex items-center gap-3">
          <a
            href="#/"
            className="font-display text-lg font-bold text-[#B3261E] hover:underline"
            title="Về trang chọn màn hình"
          >
            Trang văn · Điều hành
          </a>

          {showTimer && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8963E]/50 bg-white px-2.5 py-1 text-xs font-bold tabular-nums">
              <Timer className="h-3.5 w-3.5 text-[#2F6F6B]" />
              <span>{formatSecondsClock(elapsedSeconds)}</span>
            </div>
          )}

          {displayLive.rehearsalMode && (
            <span className="rounded-lg bg-[#C8963E]/25 px-2 py-0.5 text-xs font-bold text-[#7C2D12]">
              Diễn tập
            </span>
          )}
        </div>

        {/* Status Badges + Edit toggle + Help + Tools Drawer Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="status-firestore"
            title={
              backendMode === 'firebase'
                ? 'Đã kết nối Firestore thời gian thực'
                : warningMessage || 'Đang đồng bộ cục bộ qua BroadcastChannel'
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F1A17]/15 bg-white px-2.5 py-1 text-xs font-semibold"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                backendMode === 'firebase'
                  ? 'bg-emerald-600'
                  : backendMode === 'connecting'
                    ? 'bg-amber-500'
                    : 'bg-[#B3261E]'
              }`}
            />
            <span>{backendMode === 'firebase' ? 'Firestore' : 'Cục bộ'}</span>
          </span>

          <span
            data-testid="status-projector"
            title={
              projectorConnected
                ? 'Màn CHIẾU đang mở và đồng bộ'
                : 'Chưa phát hiện tab Màn CHIẾU đang chạy'
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F1A17]/15 bg-white px-2.5 py-1 text-xs font-semibold"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                projectorConnected ? 'bg-emerald-600' : 'bg-[#1F1A17]/30'
              }`}
            />
            <span>{projectorConnected ? 'Màn CHIẾU: Kết nối' : 'Màn CHIẾU: Chờ'}</span>
          </span>

          <span
            data-testid="status-surveys"
            className="hidden items-center gap-2 rounded-lg border border-[#1F1A17]/15 bg-white px-2.5 py-1 text-xs font-semibold tabular-nums sm:inline-flex"
            title="Trạng thái khảo sát (mở Công cụ để bật/tắt)"
          >
            <span className={displayLive.round1Open ? 'font-bold text-[#2F6F6B]' : 'text-[#1F1A17]/70'}>
              Khảo sát: {displayLive.round1Open ? 'MỞ' : 'ĐÓNG'} ({r1RealCount}
              {displayLive.rehearsalMode && r1FakeCount > 0 ? `+${r1FakeCount}` : ''})
            </span>
          </span>

          {projectorConnected && !projectorAudioUnlocked && displayLive.soundEnabled !== false && (
            <span
              data-testid="status-projector-audio-warning"
              title="Trình duyệt trên màn CHIẾU chưa được nhấp chuột để kích hoạt âm thanh"
              className="hidden items-center gap-1 rounded-lg border border-[#C8963E]/60 bg-[#C8963E]/15 px-2.5 py-1 text-xs font-bold text-[#7C2D12] xl:inline-flex"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#B3261E]" />
              <span>Âm Chiếu chưa mở</span>
            </span>
          )}

          <button
            type="button"
            data-testid="open-fullscreen-editor-btn"
            onClick={openFullScreenEditor}
            title="Mở Trình chỉnh sửa slide toàn màn hình (E)"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#C8963E] bg-[#FBF8F1] px-3.5 text-xs font-bold text-[#1F1A17] hover:bg-[#EDE2C8]"
          >
            <Pencil className="h-3.5 w-3.5" />
            <span>Chỉnh sửa (E)</span>
          </button>

          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            aria-label="Xem danh sách phím tắt"
            title="Phím tắt bàn phím (?)"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#1F1A17]/20 bg-white text-[#1F1A17] hover:bg-[#EDE2C8]"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          <button
            type="button"
            data-testid="open-tools-drawer-btn"
            onClick={() => setDrawerOpen((v) => !v)}
            title="Mở ngăn Công cụ (G)"
            className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors ${
              drawerOpen
                ? 'bg-[#2F6F6B] text-white'
                : 'border border-[#C8963E] bg-[#FBF8F1] text-[#1F1A17] hover:bg-[#EDE2C8]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Công cụ (G)</span>
          </button>
        </div>
      </header>

      {/* Ultra-slim local fallback notice (single compact row) */}
      {warningMessage && (
        <div className="flex shrink-0 items-center gap-2 border-b border-[#B3261E]/20 bg-[#B3261E]/10 px-4 py-1 text-xs font-semibold text-[#B3261E]">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{warningMessage}</span>
        </div>
      )}

      {/* Main 2-Column Workspace (Left ~60%: Previews | Right ~40%: Speaker Notes) */}
      <main className="grid flex-1 grid-cols-1 gap-3 p-3 lg:min-h-0 lg:grid-cols-12 lg:overflow-hidden">
        {/* Left (~60% = 7/12): Live Slide Preview (large) + Next Slide Preview (smaller) */}
        <section
          aria-label="Khung xem trước slide"
          className="flex flex-col gap-2.5 lg:col-span-7 lg:min-h-0 lg:overflow-hidden"
        >
          {/* Large Live Slide Preview with swipe (disabled during editMode) + Blackout (B) & Laser (L) */}
          <div
            data-testid="live-preview-swipe-zone"
            onPointerDown={(e) => {
              if (laserMode) return;
              swipeStartRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              const start = swipeStartRef.current;
              swipeStartRef.current = null;
              if (!start || laserMode) return;
              const gesture = classifySwipeGesture(e.clientX - start.x, e.clientY - start.y);
              if (gesture === 'next') handleNext();
              else if (gesture === 'prev') handlePrev();
            }}
            className="relative flex min-h-[220px] flex-[3] flex-col rounded-2xl border border-[#C8963E]/45 bg-[#F6EEDC] p-2.5 touch-pan-y lg:min-h-0"
          >
            <div className="mb-1.5 flex shrink-0 items-center justify-between gap-2 text-xs font-bold text-[#B3261E]">
              <span>
                SLIDE ĐANG CHIẾU ({displayLive.slide}/{resolvedSlides.length})
              </span>
              <span className="truncate text-[#1F1A17]/65">
                {displayLive.blackout
                  ? 'Đang bật màn hình đen'
                  : laserMode
                    ? 'Di chuột trên khung để chiếu laze'
                    : displayLive.highlight > 0
                      ? `Đang nhấn mạnh thẻ ${displayLive.highlight}`
                      : 'Vuốt trái/phải để chuyển'}
              </span>
            </div>

            <div className="relative min-h-0 flex-1">
              {/* Corner floating small controls: Blackout (B) + Laser (L) */}
              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute top-2 right-2 z-20 flex items-center gap-1.5"
              >
                <button
                  type="button"
                  data-testid="toggle-blackout-btn"
                  onClick={handleToggleBlackout}
                  title="Bật / tắt màn hình đen (B)"
                  className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 text-xs font-bold shadow-sm ${
                    displayLive.blackout
                      ? 'bg-[#1F1A17] text-[#C8963E]'
                      : 'border border-[#1F1A17]/25 bg-white/95 text-[#1F1A17] hover:bg-[#EDE2C8]'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" />
                  <span>Màn đen (B)</span>
                </button>
                <button
                  type="button"
                  data-testid="toggle-laser-btn"
                  onClick={handleToggleLaserMode}
                  title="Bật / tắt bút laze trên khung preview (L)"
                  className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl px-2.5 text-xs font-bold shadow-sm ${
                    laserMode
                      ? 'bg-[#B3261E] text-white'
                      : 'border border-[#1F1A17]/25 bg-white/95 text-[#1F1A17] hover:bg-[#EDE2C8]'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>Laze (L)</span>
                </button>
              </div>

              <MiniatureSlideFrame
                live={displayLive}
                overrides={activeOverrides}
                responses={responses}
                assets={assets}
                laserMode={laserMode}
                onLaserMove={handleLaserMove}
                onLaserLeave={handleLaserLeave}
              />
            </div>
          </div>

          {/* Smaller Next Slide Preview */}
          <div className="flex min-h-[150px] flex-[2] flex-col rounded-2xl border border-[#C8963E]/40 bg-[#F6EEDC] p-2.5 lg:min-h-0">
            <div className="mb-1.5 flex shrink-0 items-center justify-between text-xs font-bold text-[#2F6F6B]">
              <span>
                {nextDef
                  ? `SLIDE KẾ TIẾP (${nextDef.number}/${resolvedSlides.length}): ${nextDef.shortName}`
                  : 'KẾT THÚC BÀI TRÌNH CHIẾU'}
              </span>
              {nextDef && (
                <span className="text-[11px] font-semibold text-[#1F1A17]/55">
                  {nextDef.transitionMode ?? 'morph'}
                </span>
              )}
            </div>
            <div className="min-h-0 flex-1">
              {nextSlideLive ? (
                <MiniatureSlideFrame
                  live={nextSlideLive}
                  overrides={activeOverrides}
                  responses={responses}
                  assets={assets}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-xl border border-dashed border-[#C8963E]/45 bg-[#FBF8F1] text-sm font-medium text-[#1F1A17]/60">
                  Đã ở slide cuối cùng ({resolvedSlides.length}/{resolvedSlides.length})
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right (~40% = 5/12): Speaker Notes + Next Step + Console-Only Verification (Editable in Edit mode) */}
        <section
          aria-label="Lời thuyết trình"
          className="flex flex-col rounded-2xl border border-[#C8963E]/45 bg-[#FBF8F1] p-4 shadow-xs lg:col-span-5 lg:min-h-0 lg:overflow-hidden"
        >
          <div className="mb-2.5 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#1F1A17]/10 pb-2.5">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold uppercase tracking-wider text-[#B3261E]">
                Lời thuyết trình · Slide {currentDef.number}: {currentDef.title}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="notes-size-slider"
                className="text-xs font-semibold tabular-nums text-[#1F1A17]/75"
              >
                Cỡ chữ ({notesFontSize}px)
              </label>
              <input
                id="notes-size-slider"
                type="range"
                min={18}
                max={36}
                value={notesFontSize}
                onChange={(e) => handleFontSizeChange(Number(e.target.value))}
                className="w-24 accent-[#2F6F6B]"
              />
            </div>
          </div>

          <div
            data-testid="next-step-preview"
            className="mb-3 shrink-0 rounded-xl border border-[#2F6F6B]/25 bg-[#2F6F6B]/10 px-3.5 py-2 text-xs font-bold text-[#2F6F6B]"
          >
            Bước kế tiếp sẽ hiện gì: <span className="text-[#1F1A17]">{nextActionPreview}</span>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto pr-1 lg:min-h-0">
            <div
              data-testid="console-speaker-notes"
              className="leading-relaxed font-medium text-[#1F1A17]"
              style={{ fontSize: `${notesFontSize}px` }}
            >
              {currentDef.speakerNotes.trim() ? (
                currentDef.speakerNotes
              ) : (
                <span className="text-base italic text-[#1F1A17]/50">
                  Chưa có lời thuyết trình (bấm ✏️ Chỉnh sửa hoặc phím E để nhập).
                </span>
              )}
            </div>

            <div
              data-testid="console-verification-note"
              className="flex items-start gap-2 rounded-xl border border-[#C8963E]/55 bg-[#F6EEDC] px-3.5 py-2.5 text-xs font-semibold text-[#7C2D12]"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#B3261E]" />
              <span>
                <strong>Ghi chú:</strong>{' '}
                {currentDef.verificationNotes?.trim() ? (
                  currentDef.verificationNotes
                ) : (
                  <span className="font-normal italic text-[#7C2D12]/65">
                    Chưa có ghi chú riêng cho slide này.
                  </span>
                )}
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* Pinned Footer: Big Prev/Next (>= 56px) + Counter + Compact 12-Slide Quick-Jump Strip */}
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#C8963E]/40 bg-[#F6EEDC] px-4 py-2">
        <button
          type="button"
          onClick={handlePrev}
          disabled={
            displayLive.slide === 1 && displayLive.step <= getInitialStepForSlide(1, resolvedSlides)
          }
          title="Lùi bước hoặc slide trước (← hoặc PageUp)"
          className="inline-flex min-h-[56px] min-w-[132px] items-center justify-center gap-2 rounded-xl border border-[#1F1A17]/20 bg-white px-5 text-base font-bold text-[#1F1A17] hover:bg-[#EDE2C8] disabled:opacity-40"
        >
          ◀ Trước
        </button>

        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <div
            data-testid="console-slide-counter"
            className="text-xs font-bold tabular-nums text-[#1F1A17]"
          >
            Slide {displayLive.slide}/{resolvedSlides.length}
            {currentDef.stepsCount > 0 ? ` · Bước ${displayLive.step}/${currentDef.stepsCount}` : ''}
          </div>

          <div
            aria-label={`Chuyển nhanh ${resolvedSlides.length} slide`}
            className="flex max-w-full flex-wrap items-center justify-center gap-1"
          >
            {resolvedSlides.map((s) => {
              const active = displayLive.slide === s.number;
              const edited = hasSlideOverrides(activeOverrides, s.number);
              return (
                <button
                  key={s.number}
                  type="button"
                  onClick={() => handleJumpSlide(s.number)}
                  title={`Slide ${s.number}: ${s.title}${edited ? ' (đã chỉnh sửa)' : ''}`}
                  aria-label={`Đi tới Slide ${s.number}: ${s.shortName}`}
                  aria-current={active ? 'step' : undefined}
                  className={`relative inline-flex h-8 min-w-[32px] items-center justify-center rounded-lg px-2 text-xs font-bold tabular-nums transition-colors ${
                    active
                      ? 'bg-[#2F6F6B] text-white shadow-xs'
                      : 'border border-[#1F1A17]/15 bg-white text-[#1F1A17] hover:bg-[#EDE2C8]'
                  }`}
                >
                  {s.number}
                  {edited && (
                    <span
                      className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#C8963E] ring-1 ring-white"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleNext}
          disabled={
            displayLive.slide === resolvedSlides.length && displayLive.step >= currentDef.stepsCount
          }
          title="Bước hoặc slide tiếp theo (→, Space hoặc PageDown)"
          className="inline-flex min-h-[56px] min-w-[132px] items-center justify-center gap-2 rounded-xl bg-[#B3261E] px-5 text-base font-bold text-white hover:bg-[#961f18] disabled:opacity-40"
        >
          Sau ▶
        </button>
      </footer>

      {/* Right Slide-Over Tools Drawer (CLOSED by default, toggled by G or button) */}
      <ToolsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        live={displayLive}
        assets={assets}
        r1RealCount={r1RealCount}
        r1FakeCount={r1FakeCount}
        projectorConnected={projectorConnected}
        projectorAudioUnlocked={projectorAudioUnlocked}
        onUpdateLive={applyOptimisticPatch}
        onSetHighlight={handleSetHighlight}
        onJumpToSlide={(num) => {
          handleJumpSlide(num);
          setDrawerOpen(false);
        }}
        showTimer={showTimer}
        onToggleTimer={() => setShowTimer((v) => !v)}
        elapsedSeconds={elapsedSeconds}
        timerRunning={timerRunning}
        onToggleTimerRun={() => setTimerRunning((v) => !v)}
        onResetTimer={() => {
          setElapsedSeconds(0);
          setTimerRunning(false);
        }}
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => void handleToggleFullscreen()}
        currentPin={currentPin}
        onChangePin={(nextPin) => {
          safeSetStorage(PIN_STORAGE_KEY, nextPin);
          setCurrentPin(nextPin);
        }}
      />

      {/* Keyboard Shortcuts Help Modal (?) */}
      {shortcutsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#1F1A17]/45"
            onClick={() => setShortcutsOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Phím tắt điều hành"
            data-testid="shortcuts-modal"
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#C8963E]/50 bg-[#FBF8F1] p-6 text-[#1F1A17] shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#1F1A17]/10 pb-3">
              <h2 className="font-display text-xl font-bold text-[#B3261E]">Phím tắt điều hành</h2>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                aria-label="Đóng bảng phím tắt"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#1F1A17]/15 bg-white hover:bg-[#EDE2C8]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="space-y-2.5 text-sm">
              {[
                ['→ / Space / PageDown', 'Tiến 1 bước hoặc qua slide kế tiếp'],
                ['← / PageUp', 'Lùi 1 bước hoặc về slide trước'],
                ['1 – 5', 'Nhấn mạnh thẻ tương ứng trên slide'],
                ['0 hoặc Esc', 'Bỏ nhấn mạnh (hoặc đóng hộp thoại đang mở)'],
                ['B', 'Bật / tắt màn hình đen'],
                ['L', 'Bật / tắt bút laze trên khung preview'],
                ['E', 'Mở Trình chỉnh sửa slide toàn màn hình'],
                ['G', 'Đóng / mở ngăn Công cụ'],
                ['F', 'Bật / tắt toàn màn hình'],
                ['?', 'Đóng / mở bảng phím tắt này']
              ].map(([keyLabel, desc]) => (
                <li key={keyLabel} className="flex items-center justify-between gap-3">
                  <span className="text-[#1F1A17]/85">{desc}</span>
                  <kbd className="shrink-0 rounded-lg border border-[#1F1A17]/20 bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#1F1A17]">
                    {keyLabel}
                  </kbd>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
