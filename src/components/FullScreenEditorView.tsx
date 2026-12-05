import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  KeyRound,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
  X
} from 'lucide-react';
import { SlideCanvas } from './SlideCanvas';
import { IMAGE_LAYOUT_PRESETS, SLIDES } from '../content/slides';
import { compressImageToSharedJpeg } from '../services/imageStorage';
import { DEFAULT_LIVE_STATE, surveyStore } from '../services/surveyStore';
import { calculateStageScale } from '../utils/presentationHelpers';
import {
  buildPresetSwitchLayoutPatch,
  buildPromoteVaultSlotPatch,
  cloneOverrides,
  createHistoryState,
  DEFAULT_IMAGE_TRANSFORM,
  EMPTY_OVERRIDES,
  FIELD_CHAR_LIMITS,
  hasAnyOverrides,
  hasSlideOverrides,
  pushHistoryState,
  redoHistoryState,
  resolveEffectiveImageLayout,
  resolveSlidesWithOverrides,
  sanitizeImageTransform,
  sanitizePlainText,
  undoHistoryState,
  type OverridesHistory
} from '../utils/slideOverrides';
import type {
  ImageAssetRecord,
  ImageLayoutPresetId,
  ImageTransform,
  LivePresentationState,
  OverridesSaveStatus,
  PresentationOverrides,
  SelectedEditorElement,
  SharedAssetSlotId,
  SlideDefinition,
  SlideOverridePatch,
  SurveyResponseDoc
} from '../types/survey';

const PIN_STORAGE_KEY = 'nv12_console_pin_v2';
const PIN_UNLOCKED_KEY = 'nv12_console_unlocked_v2';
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

const PresetWireframeSvg: React.FC<{ presetId: ImageLayoutPresetId }> = ({ presetId }) => {
  if (presetId === 'none') {
    return (
      <svg viewBox="0 0 64 36" className="h-7 w-12 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="60" height="32" rx="3" fill="#FBF8F1" stroke="#C8963E" strokeWidth="1.5" />
        <line x1="10" y1="12" x2="54" y2="12" stroke="#1F1A17" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="10" y1="19" x2="46" y2="19" stroke="#1F1A17" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
        <line x1="10" y1="25" x2="40" y2="25" stroke="#1F1A17" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (presetId === 'side-large') {
    return (
      <svg viewBox="0 0 64 36" className="h-7 w-12 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="60" height="32" rx="3" fill="#FBF8F1" stroke="#C8963E" strokeWidth="1.5" />
        <line x1="8" y1="11" x2="32" y2="11" stroke="#1F1A17" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="8" y1="18" x2="30" y2="18" stroke="#1F1A17" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
        <line x1="8" y1="24" x2="26" y2="24" stroke="#1F1A17" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
        <rect x="37" y="6" width="21" height="24" rx="2" fill="#2F6F6B" fillOpacity="0.85" />
      </svg>
    );
  }
  if (presetId === 'strip-3') {
    return (
      <svg viewBox="0 0 64 36" className="h-7 w-12 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="60" height="32" rx="3" fill="#FBF8F1" stroke="#C8963E" strokeWidth="1.5" />
        <line x1="8" y1="9" x2="42" y2="9" stroke="#1F1A17" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="7" y="18" width="14" height="12" rx="1.5" fill="#2F6F6B" fillOpacity="0.8" />
        <rect x="25" y="18" width="14" height="12" rx="1.5" fill="#B3261E" fillOpacity="0.8" />
        <rect x="43" y="18" width="14" height="12" rx="1.5" fill="#C8963E" fillOpacity="0.85" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 36" className="h-7 w-12 shrink-0" aria-hidden="true">
      <rect x="2" y="2" width="60" height="32" rx="3" fill="#FBF8F1" stroke="#C8963E" strokeWidth="1.5" />
      <line x1="8" y1="12" x2="30" y2="12" stroke="#1F1A17" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="8" y1="19" x2="26" y2="19" stroke="#1F1A17" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      <rect x="36" y="6" width="10" height="11" rx="1.5" fill="#2F6F6B" fillOpacity="0.8" />
      <rect x="48" y="6" width="10" height="11" rx="1.5" fill="#B3261E" fillOpacity="0.8" />
      <rect x="36" y="19" width="10" height="11" rx="1.5" fill="#C8963E" fillOpacity="0.85" />
      <rect x="48" y="19" width="10" height="11" rx="1.5" fill="#2F6F6B" fillOpacity="0.55" />
    </svg>
  );
};

interface LeftSlideThumbnailProps {
  slideDef: SlideDefinition;
  isActive: boolean;
  isLiveSlide: boolean;
  isEdited: boolean;
  liveBase: LivePresentationState;
  overrides: PresentationOverrides;
  responses: SurveyResponseDoc[];
  assets: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>;
  onSelect: (slideNum: number) => void;
}

const LeftSlideThumbnail = React.memo<LeftSlideThumbnailProps>(
  ({ slideDef, isActive, isLiveSlide, isEdited, liveBase, overrides, responses, assets, onSelect }) => {
    const thumbLive = useMemo<LivePresentationState>(
      () => ({
        ...liveBase,
        slide: slideDef.number,
        step: slideDef.stepsCount,
        highlight: 0,
        blackout: false,
        laserActive: false
      }),
      [liveBase, slideDef.number, slideDef.stepsCount]
    );

    const scale = 148 / 1920;

    return (
      <button
        type="button"
        data-testid={`editor-thumb-${slideDef.number}`}
        aria-label={`Chọn Slide ${slideDef.number}: ${slideDef.shortName}`}
        aria-current={isActive ? 'page' : undefined}
        onClick={() => onSelect(slideDef.number)}
        className={`group relative flex w-full flex-col gap-1 rounded-xl border-2 p-1.5 text-left transition-all ${
          isActive
            ? 'border-[#B3261E] bg-[#F6EEDC] ring-2 ring-[#C8963E]/60'
            : 'border-[#1F1A17]/15 bg-white hover:border-[#2F6F6B]/60'
        }`}
      >
        <div className="flex items-center justify-between gap-1 px-0.5">
          <span
            className={`inline-flex h-5 min-w-[22px] items-center justify-center rounded px-1 text-[11px] font-extrabold tabular-nums ${
              isActive ? 'bg-[#B3261E] text-white' : 'bg-[#EDE2C8] text-[#1F1A17]'
            }`}
          >
            {slideDef.number}
          </span>
          <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-[#1F1A17]/80">
            {slideDef.shortName}
          </span>
          {isLiveSlide && (
            <span
              title="Đang chiếu ở Điều hành"
              className="rounded bg-[#2F6F6B] px-1 py-0.5 text-[9px] font-bold text-white"
            >
              Chiếu
            </span>
          )}
          {isEdited && (
            <span
              title="Slide đã chỉnh sửa"
              className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#C8963E] ring-1 ring-[#7C2D12]/40"
            />
          )}
        </div>

        <div className="relative mx-auto h-[83px] w-[148px] overflow-hidden rounded-lg border border-[#1F1A17]/15 bg-[#1F1A17]">
          <div
            className="pointer-events-none absolute top-0 left-0 origin-top-left"
            style={{
              width: 1920,
              height: 1080,
              transform: `scale(${scale})`
            }}
          >
            <SlideCanvas
              live={thumbLive}
              overrides={overrides}
              responses={responses}
              assets={assets}
              viewerRole="console"
              editMode={false}
            />
          </div>
        </div>
      </button>
    );
  }
);
LeftSlideThumbnail.displayName = 'LeftSlideThumbnail';

export const FullScreenEditorView: React.FC = () => {
  const [unlocked, setUnlocked] = useState<boolean>(
    () => safeGetStorage(PIN_UNLOCKED_KEY) === '1'
  );
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [live, setLive] = useState<LivePresentationState>(DEFAULT_LIVE_STATE);
  const [responses, setResponses] = useState<SurveyResponseDoc[]>([]);
  const [assets, setAssets] = useState<Partial<Record<SharedAssetSlotId, ImageAssetRecord>>>({});
  const [overridesSaveStatus, setOverridesSaveStatus] = useState<OverridesSaveStatus>('idle');
  const [localEditingSlide, setLocalEditingSlide] = useState<number>(DEFAULT_LIVE_STATE.slide);

  const [historyState, setHistoryState] = useState<OverridesHistory>(() =>
    createHistoryState(EMPTY_OVERRIDES)
  );
  const historyRef = useRef<OverridesHistory>(historyState);
  historyRef.current = historyState;
  const didInitRef = useRef(false);
  const lastSavedTsRef = useRef(0);
  const autoSaveTimerRef = useRef<number | null>(null);
  const pendingSaveRef = useRef<PresentationOverrides | null>(null);

  const [debouncedThumbOverrides, setDebouncedThumbOverrides] = useState<PresentationOverrides>(
    EMPTY_OVERRIDES
  );

  const [selectedImageSlot, setSelectedImageSlot] = useState<SharedAssetSlotId | null>(null);
  const [selectedElement, setSelectedElement] = useState<SelectedEditorElement>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [inspectorUploadStatus, setInspectorUploadStatus] = useState<string | null>(null);

  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const [baseScale, setBaseScale] = useState(0.5);
  const inspectorFileInputRef = useRef<HTMLInputElement | null>(null);

  // Right-panel text drafts (800ms autosave)
  const [speakerDraft, setSpeakerDraft] = useState('');
  const [verifDraft, setVerifDraft] = useState('');
  const notesTimerRef = useRef<number | null>(null);

  // Local image slider drafts to avoid spamming undo/network while dragging sliders
  const [opacityDraft, setOpacityDraft] = useState<number | null>(null);
  const [brightnessDraft, setBrightnessDraft] = useState<number | null>(null);
  const [zoomDraft, setZoomDraft] = useState<number | null>(null);

  useEffect(() => {
    const unsub = surveyStore.subscribe((snap) => {
      setLive(snap.live);
      setResponses(snap.responses);
      setAssets(snap.assets);
      setOverridesSaveStatus(snap.overridesSaveStatus);

      if (!didInitRef.current) {
        didInitRef.current = true;
        const initHist = createHistoryState(snap.overrides);
        historyRef.current = initHist;
        setHistoryState(initHist);
        setDebouncedThumbOverrides(initHist.present);
        setLocalEditingSlide(snap.live.slide);
      } else if (
        snap.overrides.updatedAtMs &&
        snap.overrides.updatedAtMs !== lastSavedTsRef.current &&
        !pendingSaveRef.current
      ) {
        const syncedHist: OverridesHistory = {
          ...historyRef.current,
          present: cloneOverrides(snap.overrides)
        };
        historyRef.current = syncedHist;
        setHistoryState(syncedHist);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedThumbOverrides(historyState.present);
    }, 800);
    return () => window.clearTimeout(t);
  }, [historyState.present]);

  const flushPendingSave = useCallback(() => {
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }
    if (pendingSaveRef.current) {
      const payload = pendingSaveRef.current;
      pendingSaveRef.current = null;
      lastSavedTsRef.current = payload.updatedAtMs;
      void surveyStore.saveOverrides(payload);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (notesTimerRef.current !== null) {
        window.clearTimeout(notesTimerRef.current);
      }
      flushPendingSave();
    };
  }, [flushPendingSave]);

  useEffect(() => {
    if (!unlocked) return;
    const el = stageWrapRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      setBaseScale(calculateStageScale(rect.width, rect.height, 14));
    };
    update();
    const obs = new ResizeObserver(update);
    obs.observe(el);
    return () => obs.disconnect();
  }, [unlocked]);

  const activeOverrides = historyState.present;
  const resolvedSlides = useMemo(
    () => resolveSlidesWithOverrides(SLIDES, activeOverrides),
    [activeOverrides]
  );

  const currentDef = resolvedSlides[localEditingSlide - 1] ?? resolvedSlides[0];
  const slidePatch = activeOverrides.slides?.[currentDef.number];

  const editorLive = useMemo<LivePresentationState>(
    () => ({
      ...live,
      slide: currentDef.number,
      step: currentDef.stepsCount,
      highlight: 0,
      blackout: false,
      laserActive: false
    }),
    [live, currentDef.number, currentDef.stepsCount]
  );

  const resolvedLayout = useMemo(
    () => resolveEffectiveImageLayout(currentDef, slidePatch, assets),
    [currentDef, slidePatch, assets]
  );

  useEffect(() => {
    setSpeakerDraft(currentDef.speakerNotes);
    setVerifDraft(currentDef.verificationNotes ?? '');
  }, [
    currentDef.number,
    currentDef.speakerNotes,
    currentDef.verificationNotes
  ]);

  useEffect(() => {
    setOpacityDraft(null);
    setBrightnessDraft(null);
    setZoomDraft(null);
  }, [selectedImageSlot, currentDef.number]);

  const scheduleAutoSave = useCallback((stamped: PresentationOverrides) => {
    pendingSaveRef.current = stamped;
    setOverridesSaveStatus('saving');
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      const toSave = pendingSaveRef.current;
      pendingSaveRef.current = null;
      if (toSave) {
        lastSavedTsRef.current = toSave.updatedAtMs;
        void surveyStore.saveOverrides(toSave);
      }
    }, 800);
  }, []);

  const commitOverridesWithHistory = useCallback(
    (nextOverrides: PresentationOverrides) => {
      const stamped: PresentationOverrides = {
        ...nextOverrides,
        updatedAtMs: Date.now()
      };
      const nextHist = pushHistoryState(historyRef.current, stamped);
      if (nextHist === historyRef.current) return;
      historyRef.current = nextHist;
      setHistoryState(nextHist);
      scheduleAutoSave(nextHist.present);
    },
    [scheduleAutoSave]
  );

  const handleCommitSlideOverride = useCallback(
    (slideNumber: number, patch: Partial<SlideOverridePatch>) => {
      const current = historyRef.current.present;
      const existingSlidePatch = current.slides[slideNumber] ?? {};
      commitOverridesWithHistory({
        ...current,
        slides: {
          ...current.slides,
          [slideNumber]: {
            ...existingSlidePatch,
            ...patch
          }
        },
        updatedAtMs: Date.now()
      });
    },
    [commitOverridesWithHistory]
  );

  const handleUndo = useCallback(() => {
    const nextHist = undoHistoryState(historyRef.current);
    if (nextHist === historyRef.current) return;
    const stamped = { ...nextHist.present, updatedAtMs: Date.now() };
    const finalHist = { ...nextHist, present: stamped };
    historyRef.current = finalHist;
    setHistoryState(finalHist);
    scheduleAutoSave(stamped);
  }, [scheduleAutoSave]);

  const handleRedo = useCallback(() => {
    const nextHist = redoHistoryState(historyRef.current);
    if (nextHist === historyRef.current) return;
    const stamped = { ...nextHist.present, updatedAtMs: Date.now() };
    const finalHist = { ...nextHist, present: stamped };
    historyRef.current = finalHist;
    setHistoryState(finalHist);
    scheduleAutoSave(stamped);
  }, [scheduleAutoSave]);

  const flushActiveInputs = useCallback(() => {
    const active = document.activeElement as HTMLElement | null;
    if (active && (active.isContentEditable || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
      active.blur();
    }
    if (notesTimerRef.current !== null) {
      window.clearTimeout(notesTimerRef.current);
      notesTimerRef.current = null;
      handleCommitSlideOverride(currentDef.number, {
        speakerNotes: speakerDraft,
        verificationNotes: verifDraft
      });
    }
  }, [currentDef.number, speakerDraft, verifDraft, handleCommitSlideOverride]);

  const handleJumpSlideInEditor = useCallback(
    (targetSlide: number) => {
      flushActiveInputs();
      const clamped = Math.max(1, Math.min(resolvedSlides.length, targetSlide));
      setSelectedImageSlot(null);
      setSelectedElement(null);
      setLocalEditingSlide(clamped);
    },
    [flushActiveInputs, resolvedSlides.length]
  );

  const handleExitEditor = useCallback(() => {
    flushActiveInputs();
    flushPendingSave();
    window.location.hash = '#/dieu-hanh';
  }, [flushActiveInputs, flushPendingSave]);

  const handleSelectImageSlot = useCallback(
    (sid: SharedAssetSlotId | null) => {
      setSelectedImageSlot(sid);
      if (sid) {
        const fIdx = Math.max(0, resolvedLayout.activeSlots.indexOf(sid));
        setSelectedElement({ kind: 'image', slotId: sid, frameIndex: fIdx });
      } else if (selectedElement?.kind === 'image') {
        setSelectedElement(null);
      }
    },
    [resolvedLayout.activeSlots, selectedElement?.kind]
  );

  const handleResetCurrentSlide = useCallback(() => {
    const current = historyRef.current.present;
    const nextSlides = { ...current.slides };
    delete nextSlides[currentDef.number];
    commitOverridesWithHistory({
      ...current,
      ...(currentDef.number === 1 ? { groupName: undefined } : {}),
      slides: nextSlides,
      updatedAtMs: Date.now()
    });
    setSelectedElement(null);
    setSelectedImageSlot(null);
    setConfirmResetOpen(false);
  }, [currentDef.number, commitOverridesWithHistory]);

  const handleResetAllSlides = useCallback(() => {
    commitOverridesWithHistory({
      version: 1,
      slides: {},
      updatedAtMs: Date.now()
    });
    setSelectedElement(null);
    setSelectedImageSlot(null);
    setConfirmResetOpen(false);
  }, [commitOverridesWithHistory]);

  const scheduleNotesSave = useCallback(
    (slideNumber: number, patch: Partial<SlideOverridePatch>) => {
      if (notesTimerRef.current !== null) {
        window.clearTimeout(notesTimerRef.current);
      }
      notesTimerRef.current = window.setTimeout(() => {
        notesTimerRef.current = null;
        handleCommitSlideOverride(slideNumber, patch);
      }, 800);
    },
    [handleCommitSlideOverride]
  );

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

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        flushActiveInputs();
        flushPendingSave();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (isTyping) (target as HTMLElement).blur();
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        if (isTyping) (target as HTMLElement).blur();
        e.preventDefault();
        handleRedo();
        return;
      }

      if (e.key === 'PageDown') {
        e.preventDefault();
        handleJumpSlideInEditor(localEditingSlide + 1);
        return;
      }
      if (e.key === 'PageUp') {
        e.preventDefault();
        handleJumpSlideInEditor(localEditingSlide - 1);
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (confirmResetOpen) {
          setConfirmResetOpen(false);
          return;
        }
        if (isTyping) {
          (target as HTMLElement).blur();
          return;
        }
        if (selectedElement || selectedImageSlot) {
          setSelectedElement(null);
          setSelectedImageSlot(null);
          return;
        }
        handleExitEditor();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    unlocked,
    localEditingSlide,
    confirmResetOpen,
    selectedElement,
    selectedImageSlot,
    flushActiveInputs,
    flushPendingSave,
    handleUndo,
    handleRedo,
    handleJumpSlideInEditor,
    handleExitEditor
  ]);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const expectedPin = safeGetStorage(PIN_STORAGE_KEY) || DEFAULT_PIN;
    if (pinInput.trim() === expectedPin) {
      safeSetStorage(PIN_STORAGE_KEY, expectedPin);
      safeSetStorage(PIN_UNLOCKED_KEY, '1');
      setPinError(null);
      setUnlocked(true);
    } else {
      setPinError('Mã PIN chưa đúng. Thử lại (mặc định: 1234).');
    }
  };

  if (!unlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6EEDC] p-6 text-[#1F1A17]">
        <form
          onSubmit={handlePinSubmit}
          className="w-full max-w-md rounded-3xl border border-[#C8963E]/45 bg-[#FBF8F1] p-8 shadow-sm"
        >
          <div className="mb-4 flex items-center gap-3 text-[#B3261E]">
            <KeyRound className="h-7 w-7" />
            <h1 className="font-display text-2xl font-bold">Mở Trình chỉnh sửa Slide</h1>
          </div>
          <p className="mb-5 text-sm leading-relaxed text-[#1F1A17]/75">
            Nhập mã PIN 4 số của Điều hành để chỉnh sửa slide (mặc định lần đầu: <strong>1234</strong>).
          </p>
          <label
            htmlFor="editor-pin-input"
            className="block text-xs font-bold uppercase tracking-wider text-[#1F1A17]/70"
          >
            Mã PIN 4 số
          </label>
          <input
            id="editor-pin-input"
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
              href="#/dieu-hanh"
              className="rounded-xl border border-[#1F1A17]/20 px-4 py-2.5 text-sm font-semibold text-[#1F1A17] hover:bg-[#EDE2C8]"
            >
              Quay lại
            </a>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-[#B3261E] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#961f18]"
            >
              Mở trình sửa
            </button>
          </div>
        </form>
      </div>
    );
  }

  const activeImageSlotId =
    selectedElement?.kind === 'image' ? selectedElement.slotId : selectedImageSlot;
  const activeImageAsset = activeImageSlotId ? assets[activeImageSlotId] : undefined;
  const activeImageTransform = sanitizeImageTransform(activeImageAsset?.transform);
  const activeImageMeta = activeImageSlotId ? resolvedLayout.frameMeta[activeImageSlotId] : undefined;

  const patchImageFrameMeta = (
    slotId: SharedAssetSlotId,
    metaPatch: {
      offsetX?: number;
      offsetY?: number;
      opacity?: number;
      brightness?: number;
      widthPct?: number;
      heightPct?: number;
    }
  ) => {
    const prevMeta = slidePatch?.imageLayout?.frameMeta ?? {};
    handleCommitSlideOverride(currentDef.number, {
      imageLayout: {
        ...(slidePatch?.imageLayout ?? {}),
        frameMeta: {
          ...prevMeta,
          [slotId]: { ...(prevMeta[slotId] ?? {}), ...metaPatch }
        }
      }
    });
  };

  const handleInspectorFileUpload = async (slotId: SharedAssetSlotId, file: File) => {
    setInspectorUploadStatus('Đang nén ảnh…');
    try {
      const compressed = await compressImageToSharedJpeg(file, {
        maxLongEdge: 1600,
        initialQuality: 0.82,
        onProgress: (pct, lbl) => setInspectorUploadStatus(`${lbl} (${pct}%)`)
      });
      await surveyStore.saveAsset(
        slotId,
        compressed,
        assets[slotId]?.caption ?? '',
        assets[slotId]?.transform ?? DEFAULT_IMAGE_TRANSFORM
      );
      setInspectorUploadStatus(null);
    } catch (err) {
      setInspectorUploadStatus(err instanceof Error ? err.message : 'Lỗi tải ảnh.');
    }
  };

  const effectiveScale = Math.max(0.22, Number(baseScale.toFixed(4)));
  const scaledW = Math.round(1920 * effectiveScale);
  const scaledH = Math.round(1080 * effectiveScale);
  const allowedPresets = currentDef.allowedImageLayouts ?? ['none'];
  const displayedOpacity = opacityDraft ?? activeImageMeta?.opacity ?? 100;
  const displayedBrightness = brightnessDraft ?? activeImageMeta?.brightness ?? 100;
  const displayedZoom = zoomDraft ?? activeImageTransform.zoom;

  const canResetAnything =
    hasSlideOverrides(activeOverrides, currentDef.number) || hasAnyOverrides(activeOverrides);

  return (
    <div
      data-testid="fullscreen-editor-view"
      className="fixed inset-0 z-40 flex h-dvh w-screen flex-col overflow-hidden bg-[#EDE2C8] text-[#1F1A17]"
    >
      {/* SLIM TOP BAR */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#C8963E]/45 bg-[#F6EEDC] px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            data-testid="editor-slide-badge"
            className="font-display truncate text-base font-extrabold text-[#B3261E]"
          >
            Chỉnh sửa · Slide {currentDef.number}/{resolvedSlides.length} ({currentDef.shortName})
          </span>

          <span
            data-testid="editor-save-status"
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
              overridesSaveStatus === 'saving'
                ? 'bg-amber-100 text-amber-800'
                : overridesSaveStatus === 'error'
                  ? 'bg-[#B3261E] text-white'
                  : 'bg-white text-[#2F6F6B]'
            }`}
          >
            {overridesSaveStatus === 'saving' ? (
              'Đang tự lưu…'
            ) : overridesSaveStatus === 'error' ? (
              'Lỗi mạng (giữ cục bộ)'
            ) : (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>{overridesSaveStatus === 'saved' ? 'Đã lưu' : 'Đã đồng bộ'}</span>
              </>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="editor-undo-btn"
            disabled={historyState.past.length === 0}
            onClick={() => {
              flushActiveInputs();
              handleUndo();
            }}
            title="Hoàn tác (Ctrl+Z)"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#1F1A17]/20 bg-white px-2.5 text-xs font-bold hover:bg-[#FBF8F1] disabled:opacity-40"
          >
            <Undo2 className="h-4 w-4" />
            <span>Hoàn tác</span>
          </button>

          <button
            type="button"
            data-testid="editor-redo-btn"
            disabled={historyState.future.length === 0}
            onClick={() => {
              flushActiveInputs();
              handleRedo();
            }}
            title="Làm lại (Ctrl+Shift+Z)"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#1F1A17]/20 bg-white px-2.5 text-xs font-bold hover:bg-[#FBF8F1] disabled:opacity-40"
          >
            <Redo2 className="h-4 w-4" />
            <span>Làm lại</span>
          </button>

          <button
            type="button"
            data-testid="editor-reset-btn"
            disabled={!canResetAnything}
            onClick={() => setConfirmResetOpen(true)}
            title="Khôi phục về bản gốc"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#B3261E]/40 bg-white px-3 text-xs font-bold text-[#B3261E] hover:bg-[#B3261E]/10 disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Khôi phục về bản gốc</span>
          </button>

          <button
            type="button"
            data-testid="editor-done-btn"
            onClick={handleExitEditor}
            title={`Xong & quay về Slide ${live.slide} đang chiếu (Esc)`}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#2F6F6B] px-4 text-xs font-bold text-white hover:bg-[#245956]"
          >
            <X className="h-4 w-4" />
            <span>Xong (Esc)</span>
          </button>
        </div>
      </header>

      {/* 3-REGION WORKSPACE: Left (slide thumbnails) | Center (Zoomed Slide) | Right (Thuộc tính) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT: Slide Thumbnails */}
        <aside
          aria-label={`Danh sách ${resolvedSlides.length} slide`}
          className="w-[172px] shrink-0 space-y-2 overflow-y-auto border-r border-[#C8963E]/35 bg-[#FBF8F1] p-2"
        >
          {resolvedSlides.map((s) => (
            <LeftSlideThumbnail
              key={s.number}
              slideDef={s}
              isActive={s.number === currentDef.number}
              isLiveSlide={s.number === live.slide}
              isEdited={hasSlideOverrides(activeOverrides, s.number)}
              liveBase={live}
              overrides={debouncedThumbOverrides}
              responses={responses}
              assets={assets}
              onSelect={handleJumpSlideInEditor}
            />
          ))}
        </aside>

        {/* CENTER: Enlarged Interactive Slide Canvas */}
        <main className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-[#E5D8BA]">
          <div
            ref={stageWrapRef}
            className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-3"
          >
            <div
              style={{ width: scaledW, height: scaledH }}
              className="relative shrink-0 overflow-hidden rounded-xl border-2 border-[#C8963E]/65 bg-[#1F1A17] shadow-2xl"
            >
              <div
                className="pointer-events-auto absolute top-1/2 left-1/2 origin-center"
                style={{
                  width: 1920,
                  height: 1080,
                  transform: `translate(-50%, -50%) scale(${effectiveScale})`
                }}
              >
                <SlideCanvas
                  live={editorLive}
                  overrides={activeOverrides}
                  responses={responses}
                  assets={assets}
                  viewerRole="console"
                  editMode={true}
                  selectedImageSlot={selectedImageSlot}
                  selectedElement={selectedElement}
                  onSelectImageSlot={handleSelectImageSlot}
                  onSelectElement={setSelectedElement}
                  onUpdateOverride={handleCommitSlideOverride}
                  onSaveAssetOverride={(slotId, dataUrl, caption, transform) =>
                    surveyStore.saveAsset(slotId, dataUrl, caption, transform)
                  }
                  onUpdateCaptionOverride={(slotId, caption) =>
                    surveyStore.updateAssetCaption(slotId, caption)
                  }
                  onUpdateTransformOverride={(slotId, transform) =>
                    surveyStore.updateAssetTransform(slotId, transform)
                  }
                  onDeleteAssetOverride={(slotId) => surveyStore.deleteAsset(slotId)}
                />
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between border-t border-[#C8963E]/35 bg-[#F6EEDC]/95 px-3 py-1.5 text-xs font-semibold text-[#1F1A17]/75">
            <span className="truncate">
              Bấm trực tiếp vào chữ để sửa · Kéo ✥ để dời &amp; kéo 4 góc để đổi cỡ (giữ Shift giữ tỉ lệ) · Tự lưu sau 800ms
            </span>
            <span className="shrink-0 pl-2 font-bold text-[#2F6F6B]">
              Đang chiếu: Slide {live.slide}/{resolvedSlides.length}
            </span>
          </div>
        </main>

        {/* RIGHT: Bảng "Thuộc tính" */}
        <aside
          aria-label="Bảng Thuộc tính"
          data-testid="editor-right-inspector"
          className="w-[310px] shrink-0 space-y-3 overflow-y-auto border-l border-[#C8963E]/35 bg-[#FBF8F1] p-3 text-xs"
        >
          {/* 1. BỐ CỤC ẢNH */}
          <section
            data-testid="inspector-image-layout-panel"
            className="space-y-2.5 rounded-2xl border border-[#C8963E]/45 bg-white p-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-extrabold text-[#2F6F6B]">
                Bố cục ảnh
              </h2>
              <span className="rounded bg-[#EDE2C8] px-2 py-0.5 text-[10px] font-bold text-[#7C2D12]">
                {resolvedLayout.presetConfig.label}
              </span>
            </div>

            {currentDef.imageLayoutLockedReason ? (
              <div className="rounded-xl border border-[#C8963E]/45 bg-[#F6EEDC] p-2.5 text-[11px] font-semibold text-[#7C2D12]">
                {currentDef.imageLayoutLockedReason}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  {allowedPresets.map((pid) => {
                    const preset = IMAGE_LAYOUT_PRESETS[pid];
                    const active = resolvedLayout.presetId === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        data-testid={`preset-btn-${pid}`}
                        aria-pressed={active}
                        onClick={() => {
                          const nextLayout = buildPresetSwitchLayoutPatch(
                            currentDef,
                            slidePatch,
                            pid,
                            assets
                          );
                          handleCommitSlideOverride(currentDef.number, { imageLayout: nextLayout });
                        }}
                        className={`flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl border p-1.5 text-center transition-all ${
                          active
                            ? 'border-[#B3261E] bg-[#F6EEDC] ring-2 ring-[#C8963E]/60'
                            : 'border-[#1F1A17]/15 bg-[#FBF8F1] hover:border-[#2F6F6B]'
                        }`}
                      >
                        <PresetWireframeSvg presetId={pid} />
                        <span className="text-[11px] leading-tight font-bold text-[#1F1A17]">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {resolvedLayout.presetId === 'side-large' && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F6EEDC] p-2">
                    <span className="text-[11px] font-bold text-[#1F1A17]">Vị trí ảnh lớn:</span>
                    <div className="flex gap-1">
                      {(['left', 'right'] as const).map((side) => (
                        <button
                          key={side}
                          type="button"
                          onClick={() =>
                            handleCommitSlideOverride(currentDef.number, {
                              imageLayout: {
                                ...(slidePatch?.imageLayout ?? {}),
                                sidePosition: side
                              }
                            })
                          }
                          className={`min-h-[36px] rounded-lg px-3 text-[11px] font-bold ${
                            resolvedLayout.sidePosition === side
                              ? 'bg-[#2F6F6B] text-white'
                              : 'border border-[#1F1A17]/20 bg-white'
                          }`}
                        >
                          {side === 'left' ? 'Trái' : 'Phải'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {resolvedLayout.vaultSlots.some((vs) => Boolean(assets[vs]?.dataUrl)) && (
                  <div
                    data-testid="slide-image-vault"
                    className="space-y-1.5 rounded-xl border border-dashed border-[#C8963E] bg-[#F6EEDC] p-2.5"
                  >
                    <div className="text-[11px] font-extrabold text-[#7C2D12]">
                      Ảnh đã tải được giữ lại
                    </div>
                    {resolvedLayout.vaultSlots.map((vs) => {
                      const va = assets[vs];
                      if (!va?.dataUrl) return null;
                      return (
                        <div
                          key={vs}
                          className="flex items-center gap-2 rounded-lg border border-[#1F1A17]/15 bg-white p-1.5"
                        >
                          <img
                            src={va.dataUrl}
                            alt={va.caption || 'Ảnh đã tải'}
                            className="h-9 w-11 shrink-0 rounded object-cover"
                          />
                          <div className="min-w-0 flex-1 truncate text-[11px] font-semibold">
                            {va.caption || vs}
                          </div>
                          <button
                            type="button"
                            disabled={resolvedLayout.activeSlots.length === 0}
                            onClick={() => {
                              const targetIdx =
                                selectedElement?.kind === 'image' ? selectedElement.frameIndex : 0;
                              const nextLayout = buildPromoteVaultSlotPatch(
                                currentDef,
                                slidePatch,
                                vs,
                                assets,
                                targetIdx
                              );
                              handleCommitSlideOverride(currentDef.number, {
                                imageLayout: nextLayout
                              });
                            }}
                            className="min-h-[34px] shrink-0 rounded-lg bg-[#2F6F6B] px-2 text-[11px] font-bold text-white hover:bg-[#245956] disabled:opacity-40"
                          >
                            Đưa vào
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>

          {/* 2. THUỘC TÍNH KHUNG ẢNH / THẺ ĐANG CHỌN */}
          {activeImageSlotId && (
            <section
              data-testid="inspector-image-panel"
              className="space-y-2.5 rounded-2xl border border-[#C8963E]/45 bg-white p-3"
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#1F1A17]/10 pb-1.5">
                <h2 className="font-display text-sm font-extrabold text-[#B3261E]">
                  Thuộc tính ảnh
                </h2>
                <button
                  type="button"
                  onClick={() => inspectorFileInputRef.current?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#2F6F6B] px-3 text-[11px] font-bold text-white hover:bg-[#245956]"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{activeImageAsset?.dataUrl ? 'Đổi ảnh' : 'Chọn ảnh'}</span>
                </button>
                <input
                  ref={inspectorFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f && activeImageSlotId) void handleInspectorFileUpload(activeImageSlotId, f);
                    e.target.value = '';
                  }}
                />
              </div>

              {inspectorUploadStatus && (
                <div className="rounded-lg bg-[#EDE2C8] px-2.5 py-1.5 text-[11px] font-bold text-[#2F6F6B]">
                  {inspectorUploadStatus}
                </div>
              )}

              {activeImageAsset?.dataUrl ? (
                <div className="space-y-2.5">
                  <div>
                    <label
                      htmlFor="inspector-caption-input"
                      className="block text-[11px] font-bold text-[#1F1A17]/75"
                    >
                      Nguồn ảnh
                    </label>
                    <input
                      id="inspector-caption-input"
                      type="text"
                      maxLength={300}
                      value={activeImageAsset.caption}
                      onChange={(e) =>
                        void surveyStore.updateAssetCaption(activeImageSlotId, e.target.value)
                      }
                      placeholder="Ảnh: Wikimedia / Tư liệu nhóm…"
                      className="mt-1 w-full rounded-lg border border-[#1F1A17]/20 bg-[#FBF8F1] px-2.5 py-2 text-xs"
                    />
                  </div>

                  <label className="block">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span>Phóng to</span>
                      <span className="tabular-nums">{displayedZoom.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={2.5}
                      step={0.05}
                      value={displayedZoom}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setZoomDraft(val);
                      }}
                      onPointerUp={() => {
                        if (zoomDraft !== null) {
                          void surveyStore.updateAssetTransform(activeImageSlotId, {
                            ...activeImageTransform,
                            zoom: zoomDraft
                          });
                          setZoomDraft(null);
                        }
                      }}
                      onBlur={() => {
                        if (zoomDraft !== null) {
                          void surveyStore.updateAssetTransform(activeImageSlotId, {
                            ...activeImageTransform,
                            zoom: zoomDraft
                          });
                          setZoomDraft(null);
                        }
                      }}
                      className="w-full accent-[#2F6F6B]"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span>Độ mờ (0–100%)</span>
                      <span className="tabular-nums">{displayedOpacity}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={displayedOpacity}
                      onChange={(e) => setOpacityDraft(Number(e.target.value))}
                      onPointerUp={() => {
                        if (opacityDraft !== null) {
                          patchImageFrameMeta(activeImageSlotId, { opacity: opacityDraft });
                          setOpacityDraft(null);
                        }
                      }}
                      onBlur={() => {
                        if (opacityDraft !== null) {
                          patchImageFrameMeta(activeImageSlotId, { opacity: opacityDraft });
                          setOpacityDraft(null);
                        }
                      }}
                      className="w-full accent-[#2F6F6B]"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span>Độ sáng</span>
                      <span className="tabular-nums">{displayedBrightness}%</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={150}
                      step={1}
                      value={displayedBrightness}
                      onChange={(e) => setBrightnessDraft(Number(e.target.value))}
                      onPointerUp={() => {
                        if (brightnessDraft !== null) {
                          patchImageFrameMeta(activeImageSlotId, { brightness: brightnessDraft });
                          setBrightnessDraft(null);
                        }
                      }}
                      onBlur={() => {
                        if (brightnessDraft !== null) {
                          patchImageFrameMeta(activeImageSlotId, { brightness: brightnessDraft });
                          setBrightnessDraft(null);
                        }
                      }}
                      className="w-full accent-[#2F6F6B]"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        void surveyStore.updateAssetTransform(activeImageSlotId, {
                          ...activeImageTransform,
                          fit: activeImageTransform.fit === 'cover' ? 'contain' : 'cover'
                        })
                      }
                      className="min-h-[42px] rounded-xl border border-[#1F1A17]/20 bg-[#FBF8F1] font-bold hover:bg-[#EDE2C8]"
                    >
                      {activeImageTransform.fit === 'cover' ? 'Cover (Phủ kín)' : 'Contain (Vừa)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nextRad =
                          activeImageTransform.radius === 'none'
                            ? 'md'
                            : activeImageTransform.radius === 'md'
                              ? 'full'
                              : 'none';
                        void surveyStore.updateAssetTransform(activeImageSlotId, {
                          ...activeImageTransform,
                          radius: nextRad
                        });
                      }}
                      className="min-h-[42px] rounded-xl border border-[#1F1A17]/20 bg-[#FBF8F1] font-bold hover:bg-[#EDE2C8]"
                    >
                      Bo góc:{' '}
                      {activeImageTransform.radius === 'none'
                        ? 'Vuông'
                        : activeImageTransform.radius === 'full'
                          ? 'Tròn'
                          : 'Vừa'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        void surveyStore.updateAssetTransform(activeImageSlotId, {
                          ...activeImageTransform,
                          offsetX: 0,
                          offsetY: 0,
                          zoom: 1,
                          rotateDeg: 0
                        });
                        patchImageFrameMeta(activeImageSlotId, {
                          offsetX: 0,
                          offsetY: 0,
                          opacity: 100,
                          brightness: 100,
                          widthPct: 100,
                          heightPct: 100
                        });
                      }}
                      className="min-h-[40px] rounded-xl border border-[#1F1A17]/20 bg-[#FBF8F1] font-bold"
                    >
                      Đặt lại khung
                    </button>
                    <button
                      type="button"
                      onClick={() => void surveyStore.deleteAsset(activeImageSlotId)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#B3261E]/40 bg-white font-bold text-[#B3261E] hover:bg-[#B3261E]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Xóa ảnh</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] leading-relaxed text-[#1F1A17]/70">
                  Bấm <strong>Chọn ảnh</strong>, kéo thả ảnh vào khung hoặc nhấn <strong>Ctrl+V</strong> để dán ảnh (tự động nén).
                </p>
              )}
            </section>
          )}

          {selectedElement?.kind === 'card' && (
            <section
              data-testid="inspector-card-panel"
              className="space-y-2 rounded-2xl border border-[#C8963E]/45 bg-white p-3"
            >
              <h2 className="font-display text-sm font-extrabold text-[#B3261E]">
                Thẻ đang chọn
              </h2>
              <p className="text-[11px] leading-relaxed text-[#1F1A17]/75">
                Kéo nút <strong>✥</strong> để dời vị trí, kéo 4 chấm đỏ ở góc để đổi cỡ (giữ <strong>Shift</strong> giữ tỉ lệ).
              </p>
              <button
                type="button"
                onClick={() => {
                  const nextPos = { ...resolvedLayout.cardPositions };
                  delete nextPos[selectedElement.cardId];
                  const nextSizes = { ...resolvedLayout.cardSizes };
                  delete nextSizes[selectedElement.cardId];
                  handleCommitSlideOverride(currentDef.number, {
                    imageLayout: {
                      ...(slidePatch?.imageLayout ?? {}),
                      cardPositions: nextPos,
                      cardSizes: nextSizes
                    }
                  });
                }}
                className="min-h-[40px] w-full rounded-xl border border-[#1F1A17]/20 bg-[#FBF8F1] font-bold hover:bg-[#EDE2C8]"
              >
                Đặt lại vị trí &amp; cỡ thẻ
              </button>
            </section>
          )}

          {/* 3. LỜI THUYẾT TRÌNH & GHI CHÚ */}
          <section className="space-y-2.5 rounded-2xl border border-[#C8963E]/45 bg-white p-3">
            <h2 className="font-display text-sm font-extrabold text-[#1F1A17]">
              Lời thuyết trình &amp; Ghi chú
            </h2>

            <div>
              <label
                htmlFor="editor-speaker-notes-input"
                className="mb-1 block text-[11px] font-bold text-[#2F6F6B]"
              >
                Lời thuyết trình
              </label>
              <textarea
                id="editor-speaker-notes-input"
                data-testid="editor-speaker-notes-input"
                rows={4}
                maxLength={FIELD_CHAR_LIMITS.speakerNotes}
                value={speakerDraft}
                placeholder="Nhập lời thuyết trình cho slide này…"
                onChange={(e) => {
                  const val = sanitizePlainText(e.target.value, FIELD_CHAR_LIMITS.speakerNotes);
                  setSpeakerDraft(val);
                  scheduleNotesSave(currentDef.number, { speakerNotes: val });
                }}
                onBlur={() => {
                  if (speakerDraft !== currentDef.speakerNotes) {
                    handleCommitSlideOverride(currentDef.number, { speakerNotes: speakerDraft });
                  }
                }}
                className="w-full rounded-xl border border-[#1F1A17]/20 bg-[#FBF8F1] p-2.5 text-xs leading-relaxed text-[#1F1A17] focus:border-[#2F6F6B] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="editor-notes-input"
                className="mb-1 block text-[11px] font-bold text-[#7C2D12]"
              >
                Ghi chú
              </label>
              <textarea
                id="editor-notes-input"
                rows={3}
                maxLength={FIELD_CHAR_LIMITS.verificationNotes}
                value={verifDraft}
                placeholder="Nhập ghi chú riêng cho người điều hành…"
                onChange={(e) => {
                  const val = sanitizePlainText(e.target.value, FIELD_CHAR_LIMITS.verificationNotes);
                  setVerifDraft(val);
                  scheduleNotesSave(currentDef.number, { verificationNotes: val });
                }}
                onBlur={() => {
                  if (verifDraft !== (currentDef.verificationNotes ?? '')) {
                    handleCommitSlideOverride(currentDef.number, { verificationNotes: verifDraft });
                  }
                }}
                className="w-full rounded-xl border border-[#C8963E]/55 bg-[#F6EEDC]/60 p-2 text-xs text-[#1F1A17] focus:border-[#2F6F6B] focus:outline-none"
              />
            </div>
          </section>
        </aside>
      </div>

      {/* CONFIRM RESET MODAL */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#1F1A17]/50"
            onClick={() => setConfirmResetOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#C8963E]/60 bg-[#FBF8F1] p-6 text-[#1F1A17] shadow-2xl"
          >
            <h2 className="font-display text-xl font-bold text-[#B3261E]">
              Khôi phục về bản gốc
            </h2>
            <p className="mt-2 text-sm text-[#1F1A17]/80">
              Chọn khôi phục riêng Slide {currentDef.number} hoặc toàn bộ {resolvedSlides.length} slide về nội dung gốc (vẫn có thể Hoàn tác bằng Ctrl+Z).
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="min-h-[44px] rounded-xl border border-[#1F1A17]/20 bg-white px-4 text-xs font-semibold"
              >
                Hủy
              </button>
              {hasSlideOverrides(activeOverrides, currentDef.number) && (
                <button
                  type="button"
                  data-testid="confirm-reset-slide-btn"
                  onClick={handleResetCurrentSlide}
                  className="min-h-[44px] rounded-xl bg-[#2F6F6B] px-4 text-xs font-bold text-white"
                >
                  Khôi phục Slide {currentDef.number}
                </button>
              )}
              {hasAnyOverrides(activeOverrides) && (
                <button
                  type="button"
                  data-testid="confirm-reset-all-btn"
                  onClick={handleResetAllSlides}
                  className="min-h-[44px] rounded-xl bg-[#B3261E] px-4 text-xs font-bold text-white"
                >
                  Khôi phục cả {resolvedSlides.length} slide
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
