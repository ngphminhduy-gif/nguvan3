import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SlideCanvas } from './SlideCanvas';
import { SpinningBronzeDrum } from './TrangVanMotifs';
import { calculateStageScale } from '../utils/presentationHelpers';
import { soundEngine } from '../utils/soundEngine';
import { aggregateRound1, filterVisibleResponses } from '../utils/surveyLogic';
import { DEFAULT_LIVE_STATE, surveyStore } from '../services/surveyStore';
import type {
  ImageAssetRecord,
  LivePresentationState,
  PresentationOverrides,
  SharedAssetSlotId,
  SurveyResponseDoc
} from '../types/survey';
import { EMPTY_OVERRIDES } from '../utils/slideOverrides';

export const PROJECTOR_PRESENCE_CHANNEL = 'nv12_projector_presence_v1';
export const PROJECTOR_PRESENCE_KEY = 'nv12_projector_last_seen_v1';

export const ProjectorView: React.FC = () => {
  const [hasLiveData, setHasLiveData] = useState(false);
  const [live, setLive] = useState<LivePresentationState>(DEFAULT_LIVE_STATE);
  const [overrides, setOverrides] = useState<PresentationOverrides>(EMPTY_OVERRIDES);
  const [responses, setResponses] = useState<SurveyResponseDoc[]>([]);
  const [assets, setAssets] = useState<Partial<Record<SharedAssetSlotId, ImageAssetRecord>>>({});

  const [showFsPrompt, setShowFsPrompt] = useState(true);
  const [cursorHidden, setCursorHidden] = useState(false);
  const [stageScale, setStageScale] = useState(0.75);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const prevCountRef = useRef<number | null>(null);
  const lastSoundTestAtRef = useRef<number | null>(null);
  const lastEndChimeKeyRef = useRef<string | null>(null);

  // Read-only subscription to live/state, overrides, responses, and shared assets
  useEffect(() => {
    const unsub = surveyStore.subscribe((snap) => {
      setHasLiveData(snap.hasLiveData);
      setLive(snap.live);
      setOverrides(snap.overrides);
      setResponses(snap.responses);
      setAssets(snap.assets);
    });
    return unsub;
  }, []);

  // Silent Web Audio unlock on any click or keypress (no visible audio UI on Projector)
  useEffect(() => {
    const tryUnlock = () => {
      void soundEngine.unlock().then((ok) => {
        if (ok) {
          void surveyStore.reportProjectorAudioUnlocked(true);
        }
      });
    };

    if (soundEngine.isUnlocked()) {
      void surveyStore.reportProjectorAudioUnlocked(true);
    }

    window.addEventListener('pointerdown', tryUnlock, { passive: true });
    window.addEventListener('keydown', tryUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', tryUnlock);
      window.removeEventListener('keydown', tryUnlock);
    };
  }, []);

  const currentParticipantCount = useMemo(() => {
    const visible = filterVisibleResponses(
      responses,
      1,
      live.rehearsalMode,
      live.round1ClearedAt
    );
    return aggregateRound1(visible).totalResponses;
  }, [responses, live.rehearsalMode, live.round1ClearedAt]);

  const isSoundSuppressed =
    live.soundEnabled === false ||
    (live.rehearsalMode && live.muteInRehearsal !== false);

  // Gentle "ting" when participant count increases (+ milestone chime on multiples of 10)
  useEffect(() => {
    if (!hasLiveData) return;
    if (prevCountRef.current === null) {
      prevCountRef.current = currentParticipantCount;
      return;
    }
    const prev = prevCountRef.current;
    prevCountRef.current = currentParticipantCount;

    if (currentParticipantCount > prev && !isSoundSuppressed) {
      const crossedMilestone =
        Math.floor(currentParticipantCount / 10) > Math.floor(prev / 10);
      soundEngine.playJoinTing(
        currentParticipantCount,
        live.soundVolume ?? 70,
        crossedMilestone
      );
    }
  }, [currentParticipantCount, hasLiveData, isSoundSuppressed, live.soundVolume]);

  // "Thử âm thanh" trigger from Console
  useEffect(() => {
    if (!hasLiveData) return;
    const testAt = live.soundTestAt ?? 0;
    if (lastSoundTestAtRef.current === null) {
      lastSoundTestAtRef.current = testAt;
      return;
    }
    if (testAt > lastSoundTestAtRef.current) {
      lastSoundTestAtRef.current = testAt;
      soundEngine.playTestChime(live.soundVolume ?? 70);
    }
  }, [hasLiveData, live.soundTestAt, live.soundVolume]);

  // Gentle closing chime when countdown expires
  useEffect(() => {
    if (!hasLiveData || isSoundSuppressed) return;
    if (live.surveyStatus === 'running' && typeof live.closesAtMs === 'number') {
      const closesAt = live.closesAtMs;
      const delay = Math.max(0, closesAt - surveyStore.getServerNowMs());
      const key = String(closesAt);
      const timer = window.setTimeout(() => {
        if (lastEndChimeKeyRef.current !== key) {
          lastEndChimeKeyRef.current = key;
          soundEngine.playSurveyEndChime(live.soundVolume ?? 70);
        }
      }, delay);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [hasLiveData, isSoundSuppressed, live.surveyStatus, live.closesAtMs, live.soundVolume]);

  // Broadcast lightweight presence heartbeat so Console knows projector is connected
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel(PROJECTOR_PRESENCE_CHANNEL);
      }
    } catch {
      // ignore
    }

    const ping = () => {
      const ts = Date.now();
      try {
        localStorage.setItem(PROJECTOR_PRESENCE_KEY, String(ts));
      } catch {
        // ignore
      }
      try {
        channel?.postMessage({ type: 'ping', ts });
      } catch {
        // ignore
      }
    };

    ping();
    const id = window.setInterval(ping, 2500);

    const onUnload = () => {
      try {
        localStorage.removeItem(PROJECTOR_PRESENCE_KEY);
      } catch {
        // ignore
      }
      try {
        channel?.postMessage({ type: 'bye', ts: Date.now() });
      } catch {
        // ignore
      }
    };
    window.addEventListener('beforeunload', onUnload);

    return () => {
      window.clearInterval(id);
      window.removeEventListener('beforeunload', onUnload);
      onUnload();
      channel?.close();
    };
  }, []);

  // Scale 1920x1080 cleanly to fit entire viewport
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      setStageScale(calculateStageScale(rect.width, rect.height, 0));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    window.addEventListener('resize', updateScale);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, []);

  // Auto-hide mouse cursor after 2 seconds of inactivity
  useEffect(() => {
    let timeoutId = window.setTimeout(() => setCursorHidden(true), 2000);
    const onMove = () => {
      setCursorHidden(false);
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => setCursorHidden(true), 2000);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mousedown', onMove);
    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onMove);
    };
  }, []);

  // Support 'F' key on Projector screen for toggling fullscreen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        setShowFsPrompt(false);
        void (async () => {
          try {
            if (!document.fullscreenElement) {
              await document.documentElement.requestFullscreen();
            } else {
              await document.exitFullscreen();
            }
          } catch {
            // ignore
          }
        })();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleEnableFullscreen = async () => {
    setShowFsPrompt(false);
    void soundEngine.unlock().then((ok) => {
      if (ok) void surveyStore.reportProjectorAudioUnlocked(true);
    });
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked in embedded iframe; prompt already dismissed cleanly
    }
  };

  return (
    <div
      ref={wrapperRef}
      className={`relative flex h-screen w-screen items-center justify-center overflow-hidden bg-[#1F1A17] select-none ${
        cursorHidden ? 'cursor-none' : ''
      }`}
    >
      {/* Initial single fullscreen prompt button, disappears permanently once clicked */}
      {showFsPrompt && (
        <button
          type="button"
          onClick={() => void handleEnableFullscreen()}
          className="fixed top-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl border border-[#C8963E]/60 bg-[#F6EEDC] px-6 py-3 text-base font-bold text-[#1F1A17] shadow-2xl hover:bg-white"
        >
          Nhấn để bật toàn màn hình
        </button>
      )}

      {live.blackout ? (
        /* Blackout screen with subtle heritage emblem */
        <div
          className="flex h-full w-full flex-col items-center justify-center bg-[#1F1A17] text-[#C8963E]"
          data-testid="projector-blackout"
        >
          <div className="opacity-25">
            <SpinningBronzeDrum className="h-28 w-28" />
          </div>
        </div>
      ) : !hasLiveData ? (
        /* Waiting for presenter console */
        <div className="flex flex-col items-center gap-6 px-8 text-center text-[#F6EEDC]">
          <div className="opacity-35">
            <SpinningBronzeDrum className="h-32 w-32" />
          </div>
          <p className="font-display text-4xl font-bold">
            Đang chờ người điều hành…
          </p>
        </div>
      ) : (
        /* Pure 16:9 slide stage — NO buttons, NO notes, NO clock, NO progress bar */
        <div
          style={{
            width: 1920,
            height: 1080,
            transform: `scale(${stageScale})`,
            transformOrigin: 'center center'
          }}
          className="relative shrink-0 overflow-hidden shadow-2xl"
          data-testid="projector-stage"
        >
          <SlideCanvas
            live={live}
            overrides={overrides}
            responses={responses}
            assets={assets}
            viewerRole="projector"
          />

          {live.laserActive && (
            <div
              data-testid="projector-laser-dot"
              className="pointer-events-none absolute z-50 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#EF4444] ring-8 ring-[#EF4444]/35 shadow-[0_0_24px_rgba(239,68,68,0.95)]"
              style={{
                left: `${(live.laserX ?? 0.5) * 100}%`,
                top: `${(live.laserY ?? 0.5) * 100}%`
              }}
            />
          )}
        </div>
      )}
    </div>
  );
};
