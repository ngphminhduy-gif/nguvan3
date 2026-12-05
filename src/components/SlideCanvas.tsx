import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Clapperboard,
  Clock,
  Compass,
  EyeOff,
  Filter,
  GraduationCap,
  Home,
  MessageSquareWarning,
  Music2,
  ShieldAlert,
  Sparkles,
  Users,
  Video,
  Wifi
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ALLOWED_ASSET_SLOTS,
  getSlidePairTransition,
  imageLayouts,
  SLIDES,
  SURVEY_COUNT_SCALE_CONFIG
} from '../content/slides';
import {
  DECOR_ATTRIBUTION_CREDITS,
  getDecorUrlsForSlide,
  type DecorAssetId
} from '../content/decor';
import { SlideImageLayoutShell } from './SlideImageLayoutFrames';
import { BookPhotoFrame } from './ImageSlot';
import { CoverSlideS1 } from './CoverSlideS1';
import { BronzeDrumHero, Decor, DecorSpaceStrip } from './Decor';
import { HorizontalResultChart } from './ChartsPanel';
import { EditableText } from './EditableText';
import {
  CountUpStat,
  ParallaxLayer,
  Reveal
} from './Reveal';
import {
  BalanceScaleSvg,
  BrushUnderline,
  FivePartTracker,
  PaperGrainAndVignette,
  RedSealStamp,
  WaterWaveFooter
} from './TrangVanMotifs';
import { MOTION_TOKENS } from '../styles/motionTokens';
import { surveyStore } from '../services/surveyStore';
import {
  preloadImageUrls,
  preloadPresentationFonts,
  preloadSlideImages,
  preloadSpecificSlideAssets
} from '../utils/preloadAssets';
import {
  aggregateRound1,
  aggregateRound2,
  computeScaledCounterSize,
  filterVisibleResponses,
  getEffectiveRemainingMs,
  sortChartDataDesc
} from '../utils/surveyLogic';
import { buildHashSurveyUrl, formatShortDisplayUrl } from '../utils/routing';
import { collectImageCredits, formatSecondsClock } from '../utils/presentationHelpers';
import {
  DEFAULT_CHART_TITLES_4,
  DEFAULT_STATS_4,
  FIELD_CHAR_LIMITS,
  mergeSlideWithOverride,
  resolveEffectiveImageLayout,
  snapPctToGrid
} from '../utils/slideOverrides';
import type {
  FormattedFieldValue,
  ImageAssetRecord,
  ImageTransform,
  LivePresentationState,
  PairTransitionEffectId,
  PresentationOverrides,
  SelectedEditorElement,
  SharedAssetSlotId,
  SlideCardContent,
  SlideCustomImageFrameSpec,
  SlideDefinition,
  SlideOverridePatch,
  SurveyResponseDoc
} from '../types/survey';

const MORPH_EASE = MOTION_TOKENS.ease;

interface SlideTransitionCustom {
  dir: 1 | -1;
  effect: PairTransitionEffectId;
  durationSec: number;
  reduceMotion: boolean;
}

function hasInlineFormatting(fmt?: FormattedFieldValue): boolean {
  if (!fmt) return false;
  if (fmt.align && fmt.align !== 'left') return true;
  if (!fmt.runs || fmt.runs.length === 0) return false;
  return fmt.runs.some(
    (r) =>
      Boolean(r.bold) ||
      Boolean(r.italic) ||
      (r.color && r.color !== 'default') ||
      (r.size && r.size !== 'md')
  );
}

/** Auto-scales slide title within Section A bounds [72px..84px], never dropping below 72px */
function getAdaptiveTitlePx(text: string, hasSplit = false): number {
  const len = text.trim().length;
  if (hasSplit) {
    if (len > 90) return 72;
    return len > 32 ? 72 : 76;
  }
  if (len <= 20) return 84;
  if (len <= 36) return 76;
  return 72;
}

/** Auto-scales card body within Section A bounds [34px..40px], never dropping below 34px */
function getAdaptiveBodyPx(text: string): number {
  const len = text.trim().length;
  if (len <= 70) return 38;
  if (len <= 115) return 36;
  return 34;
}

interface SlideCanvasProps {
  live: LivePresentationState;
  overrides?: PresentationOverrides;
  responses: SurveyResponseDoc[];
  assets: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>;
  viewerRole: 'projector' | 'console' | 'viewer';
  viewerStepByStep?: boolean;
  viewerStaticPreview?: boolean;
  editMode?: boolean;
  showGrid?: boolean;
  selectedImageSlot?: SharedAssetSlotId | null;
  selectedElement?: SelectedEditorElement;
  onSelectImageSlot?: (slotId: SharedAssetSlotId | null) => void;
  onSelectElement?: (el: SelectedEditorElement) => void;
  onUpdateOverride?: (slideNumber: number, patch: Partial<SlideOverridePatch>) => void;
  onUpdateGroupName?: (groupName: string) => void;
  onSaveAssetOverride?: (
    slotId: SharedAssetSlotId,
    dataUrl: string,
    caption: string,
    transform?: ImageTransform
  ) => Promise<void> | void;
  onUpdateCaptionOverride?: (slotId: SharedAssetSlotId, caption: string) => Promise<void> | void;
  onUpdateTransformOverride?: (slotId: SharedAssetSlotId, transform: ImageTransform) => Promise<void> | void;
  onDeleteAssetOverride?: (slotId: SharedAssetSlotId) => Promise<void> | void;
}

class SlideAnimationSafetyBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(err: unknown) {
    console.warn('Morph animation fell back safely:', err);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

const StaticQrCard: React.FC<{
  url: string;
  size: number;
  dark?: boolean;
  compact?: boolean;
  closed?: boolean;
  reduceMotion?: boolean;
  viewerRole: 'projector' | 'console' | 'viewer';
}> = ({ url, size, dark = true, compact = false, closed = false, reduceMotion = false, viewerRole }) => {
  const boxSize = compact ? size + 20 : size + 56;

  if (!url && !closed) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-3xl border-2 border-dashed p-6 text-center ${
          dark
            ? 'border-[#C8963E]/60 bg-[#2A231F] text-[#F6EEDC]'
            : 'border-[#B3261E]/40 bg-[#FBF8F1] text-[#1F1A17]'
        }`}
        style={{ width: boxSize, height: boxSize }}
      >
        <p className={`font-display font-bold ${compact ? 'text-[22px]' : 'text-[36px] leading-snug'}`}>
          {viewerRole === 'projector'
            ? 'Khảo sát chưa sẵn sàng'
            : 'Dán địa chỉ công khai ở màn điều hành'}
        </p>
      </div>
    );
  }

  const shortUrl = url ? formatShortDisplayUrl(url) : '';
  const fadeCls = reduceMotion
    ? 'transition-none'
    : 'transition-opacity duration-300 ease-out';

  return (
    <div className="flex flex-col items-center">
      {/* Pure white card with >= 24px quiet zone; stationary when open, cross-fades 300ms when closed */}
      <div
        style={{ width: boxSize, height: boxSize }}
        className={`relative bg-[#FFFFFF] ${compact ? 'shadow-md' : 'shadow-2xl'}`}
      >
        <div
          aria-hidden={closed}
          className={`absolute inset-0 flex items-center justify-center ${fadeCls} ${
            closed ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          {url && (
            <QRCodeSVG
              value={url}
              size={size}
              level="M"
              fgColor="#000000"
              bgColor="#FFFFFF"
              marginSize={4}
              shapeRendering="crispEdges"
            />
          )}
        </div>

        <div
          data-testid="qr-closed-overlay"
          aria-hidden={!closed}
          className={`absolute inset-0 flex flex-col items-center justify-center px-10 text-center ${fadeCls} ${
            closed ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <p className="font-display text-[40px] leading-snug font-extrabold text-[#1F1A17]">
            Khảo sát đã đóng · Cảm ơn các bạn
          </p>
        </div>
      </div>

      <p
        className={`min-h-[38px] text-center font-bold tracking-wide break-all ${
          compact ? 'mt-1.5 max-w-[240px] text-[19px] leading-tight' : 'mt-4 max-w-[680px] text-[28px]'
        } ${dark ? 'text-[#F6EEDC]' : 'text-[#1F1A17]'}`}
      >
        {closed ? '' : shortUrl}
      </p>
    </div>
  );
};

const ParticipantCountDisplay: React.FC<{
  count: number;
  reduceMotion: boolean;
}> = ({ count, reduceMotion }) => {
  const [displayCount, setDisplayCount] = useState(count);
  const [isBouncing, setIsBouncing] = useState(false);
  const prevCountRef = useRef(count);

  useEffect(() => {
    const prev = prevCountRef.current;
    prevCountRef.current = count;

    if (reduceMotion || count === prev) {
      setDisplayCount(count);
      return;
    }

    if (count > prev) {
      setIsBouncing(true);
      const bounceTimer = window.setTimeout(
        () => setIsBouncing(false),
        Math.round(SURVEY_COUNT_SCALE_CONFIG.bounceDurationMs * 0.5)
      );

      const startVal = displayCount;
      const startTime = performance.now();
      let rafId = 0;
      const duration = 260;

      const tick = (now: number) => {
        const p = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        setDisplayCount(Math.round(startVal + (count - startVal) * eased));
        if (p < 1) {
          rafId = requestAnimationFrame(tick);
        }
      };
      rafId = requestAnimationFrame(tick);

      return () => {
        window.clearTimeout(bounceTimer);
        cancelAnimationFrame(rafId);
      };
    }

    setDisplayCount(count);
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, reduceMotion]);

  const targetPx = computeScaledCounterSize(count);
  const baseScale = targetPx / SURVEY_COUNT_SCALE_CONFIG.maxSize;
  const activeScale = isBouncing
    ? baseScale * SURVEY_COUNT_SCALE_CONFIG.bounceScale
    : baseScale;

  return (
    <div
      data-testid="participant-counter-box"
      className="relative flex h-[265px] w-[420px] shrink-0 items-center justify-center overflow-visible"
    >
      <motion.span
        data-testid="participant-counter-value"
        initial={false}
        animate={{ scale: activeScale }}
        transition={
          reduceMotion
            ? { duration: 0 }
            : {
                duration: SURVEY_COUNT_SCALE_CONFIG.bounceDurationMs / 2000,
                ease: MORPH_EASE
              }
        }
        style={{
          fontSize: SURVEY_COUNT_SCALE_CONFIG.maxSize,
          lineHeight: 0.9,
          transformOrigin: 'center center'
        }}
        className="tabular-nums font-display inline-block font-extrabold text-[#F6EEDC] select-none"
      >
        {displayCount}
      </motion.span>
    </div>
  );
};

const Slide8ColumnFrame: React.FC<{
  defaultHeight: number;
  minHeight: number;
  hasImageBox: boolean;
  titleText: string;
  descText: string;
  renderContent: (imageHeightPx: number) => React.ReactNode;
}> = ({ defaultHeight, minHeight, hasImageBox, titleText, descText, renderContent }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [imageHeightPx, setImageHeightPx] = useState<number>(defaultHeight);

  useLayoutEffect(() => {
    setImageHeightPx(defaultHeight);
  }, [defaultHeight, hasImageBox, titleText, descText]);

  useLayoutEffect(() => {
    if (!hasImageBox) return;
    const host = hostRef.current;
    if (!host) return;
    const overflow = host.scrollHeight - host.clientHeight;
    if (overflow > 2 && imageHeightPx > minHeight) {
      const nextHeight = Math.max(minHeight, imageHeightPx - Math.ceil(overflow) - 2);
      if (nextHeight !== imageHeightPx) {
        setImageHeightPx(nextHeight);
      }
    }
  }, [hasImageBox, imageHeightPx, minHeight, titleText, descText]);

  return (
    <div ref={hostRef} className="flex h-full min-h-0 w-full flex-col">
      {renderContent(imageHeightPx)}
    </div>
  );
};

const SlideContentInner: React.FC<{
  def: SlideDefinition;
  slidePatch?: SlideOverridePatch;
  live: LivePresentationState;
  responses: SurveyResponseDoc[];
  assets: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>;
  viewerRole: 'projector' | 'console' | 'viewer';
  viewerStepByStep?: boolean;
  isEditing: boolean;
  selectedImageSlot?: SharedAssetSlotId | null;
  selectedElement?: SelectedEditorElement;
  onSelectImageSlot?: (slotId: SharedAssetSlotId | null) => void;
  onSelectElement?: (el: SelectedEditorElement) => void;
  onUpdateOverride?: (slideNumber: number, patch: Partial<SlideOverridePatch>) => void;
  onSaveAssetOverride?: (
    slotId: SharedAssetSlotId,
    dataUrl: string,
    caption: string,
    transform?: ImageTransform
  ) => Promise<void> | void;
  onUpdateCaptionOverride?: (slotId: SharedAssetSlotId, caption: string) => Promise<void> | void;
  onUpdateTransformOverride?: (slotId: SharedAssetSlotId, transform: ImageTransform) => Promise<void> | void;
  onDeleteAssetOverride?: (slotId: SharedAssetSlotId) => Promise<void> | void;
  onSnapGuideChange?: (guides: { xPct: number | null; yPct: number | null }) => void;
  idPrefix?: string;
  skipHeavyIntro?: boolean;
  activePairEffect?: PairTransitionEffectId;
}> = ({
  def,
  slidePatch,
  live,
  responses,
  assets,
  viewerRole,
  viewerStepByStep = false,
  isEditing,
  selectedImageSlot,
  selectedElement,
  onSelectImageSlot,
  onSelectElement,
  onUpdateOverride,
  onSaveAssetOverride,
  onUpdateCaptionOverride,
  onUpdateTransformOverride,
  onDeleteAssetOverride,
  onSnapGuideChange,
  idPrefix,
  skipHeavyIntro = false,
  activePairEffect = 'fade-through'
}) => {
  const prefersReduced = useReducedMotion();
  const effects = def.effects ?? {};
  const isDisabled = Boolean(effects.disabled);
  const isViewer = viewerRole === 'viewer';
  const isAnimatedSteps = viewerRole === 'projector' || (isViewer && viewerStepByStep);
  const reduceMotion = Boolean(prefersReduced || isDisabled || isEditing || (isViewer && !viewerStepByStep));
  const isProjector = isAnimatedSteps;

  const slide = def.number;
  const [serverNowMs, setServerNowMs] = useState<number>(() => surveyStore.getServerNowMs());

  useEffect(() => {
    if (slide !== 4 || isViewer) return;
    setServerNowMs(surveyStore.getServerNowMs());
    const id = window.setInterval(() => {
      setServerNowMs(surveyStore.getServerNowMs());
    }, 250);
    return () => window.clearInterval(id);
  }, [slide, isViewer]);

  const step =
    isEditing || (isViewer && !viewerStepByStep)
      ? Math.max(def.stepsCount, 10)
      : (live.step ?? 0);
  const highlight = isEditing || isViewer ? 0 : (live.highlight ?? 0);
  const staggerMs = effects.staggerMs ?? MOTION_TOKENS.staggerMs;
  const speed = effects.speed ?? 'medium';

  const lid = (base: string) => (idPrefix && !reduceMotion ? `${idPrefix}-${base}` : undefined);

  const commitField = (
    field: keyof SlideOverridePatch,
    plainText: string,
    nextFmt: FormattedFieldValue,
    fmtKey = String(field)
  ) => {
    const nextFormattedMap = {
      ...(slidePatch?.formatted ?? {}),
      [fmtKey]: nextFmt
    };
    onUpdateOverride?.(slide, {
      [field]: plainText,
      formatted: nextFormattedMap
    });
  };

  const commitCardField = (
    cards: SlideCardContent[],
    idx: number,
    prop: 'title' | 'description' | 'chip',
    plainText: string,
    nextFmt: FormattedFieldValue
  ) => {
    const updatedCards = cards.map((c, i) => (i === idx ? { ...c, [prop]: plainText } : c));
    const cardId = cards[idx]?.id ?? `idx-${idx}`;
    const nextFormattedMap = {
      ...(slidePatch?.formatted ?? {}),
      [`card:${cardId}:${prop}`]: nextFmt
    };
    onUpdateOverride?.(slide, {
      cards: updatedCards,
      formatted: nextFormattedMap
    });
  };

  const commitArrayItem = (
    field: 'extraPoints' | 'bottomStripItems' | 'surveyQuestions' | 'meanings' | 'sourcesStats' | 'sourcesExamples' | 'chartTitles4',
    items: string[],
    idx: number,
    plainText: string,
    nextFmt: FormattedFieldValue
  ) => {
    const updated = items.map((item, i) => (i === idx ? plainText : item));
    const nextFormattedMap = {
      ...(slidePatch?.formatted ?? {}),
      [`${field}:${idx}`]: nextFmt
    };
    onUpdateOverride?.(slide, {
      [field]: updated,
      formatted: nextFormattedMap
    });
  };

  const renderEditable = (
    fieldKey: string,
    value: string,
    maxLength: number,
    onCommit: (plain: string, fmt: FormattedFieldValue) => void,
    opts?: {
      dark?: boolean;
      singleLine?: boolean;
      allowFormat?: boolean;
      className?: string;
      placeholder?: string;
      ariaLabel?: string;
      children?: React.ReactNode;
    }
  ) => (
    <EditableText
      value={value}
      formatted={slidePatch?.formatted?.[fieldKey]}
      editMode={isEditing}
      dark={opts?.dark}
      maxLength={maxLength}
      singleLine={opts?.singleLine}
      allowFormat={opts?.allowFormat}
      className={opts?.className}
      placeholder={opts?.placeholder}
      ariaLabel={opts?.ariaLabel}
      onSelectField={() =>
        onSelectElement?.({
          kind: 'text',
          fieldKey,
          label: opts?.ariaLabel || fieldKey,
          dark: opts?.dark,
          allowFormat: opts?.allowFormat,
          singleLine: opts?.singleLine,
          maxLength
        })
      }
      onCommit={onCommit}
    >
      {opts?.children}
    </EditableText>
  );

  const resolvedLayout = resolveEffectiveImageLayout(def, slidePatch, assets);
  const customImageLayout = imageLayouts[slide];
  const isIntegratedCustomLayout =
    Boolean(customImageLayout) && resolvedLayout.presetId === def.defaultImageLayout;
  const hasActiveLayoutMedia =
    isEditing || resolvedLayout.activeSlots.some((sid) => Boolean(assets[sid]?.dataUrl));
  const hasSideImageSplit =
    !isIntegratedCustomLayout &&
    resolvedLayout.presetId !== 'none' &&
    resolvedLayout.presetId !== 'bg-blur' &&
    resolvedLayout.presetId !== 'strip-3' &&
    hasActiveLayoutMedia;
  const hasBottomImageStrip =
    !isIntegratedCustomLayout &&
    resolvedLayout.presetId === 'strip-3' &&
    hasActiveLayoutMedia;

  const resolveIntegratedSlotId = (
    frameSpec: SlideCustomImageFrameSpec,
    frameIdx: number
  ): SharedAssetSlotId => {
    const customActive = slidePatch?.imageLayout?.activeSlotIds;
    if (customActive && customActive[frameIdx]) {
      return customActive[frameIdx];
    }
    return frameSpec.slotId;
  };

  const renderIntegratedImageFrame = (
    frameSpec: SlideCustomImageFrameSpec,
    frameIdx: number,
    fallbackHint: string,
    compactFrame = false,
    slotOverride?: SharedAssetSlotId
  ) => {
    const slotId = slotOverride ?? resolveIntegratedSlotId(frameSpec, frameIdx);
    const meta = resolvedLayout.frameMeta[slotId];
    const resolvedBadge =
      meta?.mediaKind === 'minh-chung'
        ? 'Minh chứng'
        : meta?.mediaKind === 'minh-hoa'
          ? 'Minh họa'
          : frameSpec.badgeText;
    const activeIdx = resolvedLayout.activeSlots.indexOf(slotId);

    return (
      <BookPhotoFrame
        slotId={slotId}
        asset={assets[slotId]}
        altFallback={def.title}
        hint={fallbackHint}
        frameLabel={
          isEditing
            ? `${frameSpec.badgeText} · ${frameSpec.width}×${frameSpec.height}`
            : undefined
        }
        variant="clean"
        badgeText={resolvedBadge}
        badgeTone={frameSpec.badgeTone}
        mediaKind={
          meta?.mediaKind ??
          (frameSpec.badgeText === 'Minh chứng' ? 'minh-chung' : 'minh-hoa')
        }
        frameOpacity={meta?.opacity ?? 100}
        frameBrightness={meta?.brightness ?? 100}
        tiltDeg={0}
        compact={compactFrame}
        className="h-full w-full"
        editMode={isEditing}
        selected={selectedImageSlot === slotId}
        onSelectSlot={(sid) => {
          onSelectImageSlot?.(sid);
          onSelectElement?.({
            kind: 'image',
            slotId: sid,
            frameIndex: activeIdx >= 0 ? activeIdx : frameIdx
          });
        }}
        onSaveAssetOverride={onSaveAssetOverride}
        onUpdateCaptionOverride={onUpdateCaptionOverride}
        onUpdateTransformOverride={onUpdateTransformOverride}
        onDeleteAssetOverride={onDeleteAssetOverride}
      />
    );
  };
  const cardDragRef = useRef<{
    cardId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const cardResizeRef = useRef<{
    cardId: string;
    corner: 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    origW: number;
    origH: number;
    curW: number;
    curH: number;
  } | null>(null);

  const [liveCardDrag, setLiveCardDrag] = useState<{
    cardId: string;
    xPct: number;
    yPct: number;
  } | null>(null);
  const [liveCardResize, setLiveCardResize] = useState<{
    cardId: string;
    wPct: number;
    hPct: number;
  } | null>(null);

  const getCardStyle = (cardId: string): React.CSSProperties | undefined => {
    const pos =
      liveCardDrag?.cardId === cardId
        ? { xPct: liveCardDrag.xPct, yPct: liveCardDrag.yPct }
        : resolvedLayout.cardPositions[cardId];
    const size =
      liveCardResize?.cardId === cardId
        ? { wPct: liveCardResize.wPct, hPct: liveCardResize.hPct }
        : resolvedLayout.cardSizes[cardId];
    const style: React.CSSProperties = {};
    if (pos && (pos.xPct !== 0 || pos.yPct !== 0)) {
      style.transform = `translate(${pos.xPct}%, ${pos.yPct}%)`;
    }
    if (size) {
      if (size.wPct !== 100) {
        style.width = `${size.wPct}%`;
        style.justifySelf = 'center';
      }
      if (size.hPct !== 100) {
        style.height = `${size.hPct}%`;
        style.alignSelf = 'center';
      }
    }
    return Object.keys(style).length > 0 ? style : undefined;
  };

  const renderCardResizeHandles = (cardId: string) => {
    if (!isEditing || selectedElement?.kind !== 'card' || selectedElement.cardId !== cardId) {
      return null;
    }
    const curSize =
      liveCardResize?.cardId === cardId
        ? { wPct: liveCardResize.wPct, hPct: liveCardResize.hPct }
        : (resolvedLayout.cardSizes[cardId] ?? { wPct: 100, hPct: 100 });
    const startResize = (corner: 'nw' | 'ne' | 'sw' | 'se') => (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      cardResizeRef.current = {
        cardId,
        corner,
        startX: e.clientX,
        startY: e.clientY,
        origW: curSize.wPct,
        origH: curSize.hPct,
        curW: curSize.wPct,
        curH: curSize.hPct
      };
      setLiveCardResize({ cardId, wPct: curSize.wPct, hPct: curSize.hPct });
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };
    const moveResize = (e: React.PointerEvent<HTMLButtonElement>) => {
      const st = cardResizeRef.current;
      if (!st || st.cardId !== cardId) return;
      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;
      const xSign = st.corner === 'ne' || st.corner === 'se' ? 1 : -1;
      const ySign = st.corner === 'sw' || st.corner === 'se' ? 1 : -1;
      let nextW = Math.max(60, Math.min(140, Math.round(st.origW + xSign * dx * 0.25)));
      let nextH = Math.max(60, Math.min(140, Math.round(st.origH + ySign * dy * 0.25)));
      if (e.shiftKey && st.origW > 0 && st.origH > 0) {
        const ratio = st.origH / st.origW;
        if (Math.abs(xSign * dx) >= Math.abs(ySign * dy)) {
          nextH = Math.max(60, Math.min(140, Math.round(nextW * ratio)));
          nextW = Math.max(60, Math.min(140, Math.round(nextH / ratio)));
        } else {
          nextW = Math.max(60, Math.min(140, Math.round(nextH / ratio)));
          nextH = Math.max(60, Math.min(140, Math.round(nextW * ratio)));
        }
      }
      st.curW = nextW;
      st.curH = nextH;
      setLiveCardResize({ cardId, wPct: nextW, hPct: nextH });
    };
    const endResize = (e: React.PointerEvent<HTMLButtonElement>) => {
      const st = cardResizeRef.current;
      cardResizeRef.current = null;
      setLiveCardResize(null);
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (st && (st.curW !== st.origW || st.curH !== st.origH)) {
        onUpdateOverride?.(slide, {
          imageLayout: {
            ...(slidePatch?.imageLayout ?? {}),
            cardSizes: {
              ...resolvedLayout.cardSizes,
              [st.cardId]: { wPct: st.curW, hPct: st.curH }
            }
          }
        });
      }
    };
    return (
      <>
        {(
          [
            { id: 'nw', cls: '-top-2 -left-2 cursor-nwse-resize' },
            { id: 'ne', cls: '-top-2 -right-2 cursor-nesw-resize' },
            { id: 'sw', cls: '-bottom-2 -left-2 cursor-nesw-resize' },
            { id: 'se', cls: '-bottom-2 -right-2 cursor-nwse-resize' }
          ] as const
        ).map((c) => (
          <button
            key={c.id}
            type="button"
            title="Kéo góc đổi cỡ thẻ (giữ Shift giữ tỉ lệ)"
            onPointerDown={startResize(c.id)}
            onPointerMove={moveResize}
            onPointerUp={endResize}
            onClick={(e) => e.stopPropagation()}
            className={`absolute z-30 h-4 w-4 rounded-full border-2 border-white bg-[#B3261E] shadow-md ${c.cls}`}
          />
        ))}
      </>
    );
  };

  const renderCardDragHandle = (cardId: string, cardIdx: number) => {
    if (!isEditing) return null;
    const pos =
      liveCardDrag?.cardId === cardId
        ? { xPct: liveCardDrag.xPct, yPct: liveCardDrag.yPct }
        : (resolvedLayout.cardPositions[cardId] ?? { xPct: 0, yPct: 0 });
    return (
      <button
        type="button"
        title="Kéo để dời vị trí thẻ"
        onPointerDown={(e) => {
          e.stopPropagation();
          onSelectElement?.({ kind: 'card', cardId, cardIndex: cardIdx, listKind: 'cards' });
          cardDragRef.current = {
            cardId,
            startX: e.clientX,
            startY: e.clientY,
            origX: pos.xPct,
            origY: pos.yPct,
            curX: pos.xPct,
            curY: pos.yPct
          };
          setLiveCardDrag({ cardId, xPct: pos.xPct, yPct: pos.yPct });
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const st = cardDragRef.current;
          if (!st || st.cardId !== cardId) return;
          const nextX = Math.max(-15, Math.min(15, snapPctToGrid(st.origX + (e.clientX - st.startX) * 0.08)));
          const nextY = Math.max(-15, Math.min(15, snapPctToGrid(st.origY + (e.clientY - st.startY) * 0.12)));
          st.curX = nextX;
          st.curY = nextY;
          setLiveCardDrag({ cardId, xPct: nextX, yPct: nextY });
          onSnapGuideChange?.({
            xPct: nextX === 0 ? 0 : null,
            yPct: nextY === 0 ? 0 : null
          });
        }}
        onPointerUp={(e) => {
          const st = cardDragRef.current;
          cardDragRef.current = null;
          setLiveCardDrag(null);
          onSnapGuideChange?.({ xPct: null, yPct: null });
          try {
            (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
          } catch {
            // ignore
          }
          if (st && (st.curX !== st.origX || st.curY !== st.origY)) {
            onUpdateOverride?.(slide, {
              imageLayout: {
                ...(slidePatch?.imageLayout ?? {}),
                cardPositions: {
                  ...resolvedLayout.cardPositions,
                  [st.cardId]: { xPct: st.curX, yPct: st.curY }
                }
              }
            });
          }
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectElement?.({ kind: 'card', cardId, cardIndex: cardIdx, listKind: 'cards' });
        }}
        className="flex h-[36px] min-w-[36px] cursor-move items-center justify-center rounded-lg border border-[#C8963E]/60 bg-[#FBF8F1] px-2 text-xs font-bold text-[#7C2D12] hover:bg-[#EDE2C8]"
      >
        ✥
      </button>
    );
  };

  const wrapWithImageLayout = (innerNode: React.ReactNode) => (
    <SlideImageLayoutShell
      def={def}
      slidePatch={slidePatch}
      assets={assets}
      step={step}
      isEditing={isEditing}
      reduceMotion={reduceMotion}
      selectedImageSlot={selectedImageSlot}
      onSelectImageSlot={(sid) => {
        onSelectImageSlot?.(sid);
        if (sid) {
          const fIdx = Math.max(0, resolvedLayout.activeSlots.indexOf(sid));
          onSelectElement?.({ kind: 'image', slotId: sid, frameIndex: fIdx });
        }
      }}
      onUpdateOverride={onUpdateOverride}
      onSaveAssetOverride={onSaveAssetOverride}
      onUpdateCaptionOverride={onUpdateCaptionOverride}
      onUpdateTransformOverride={onUpdateTransformOverride}
      onDeleteAssetOverride={onDeleteAssetOverride}
      onSnapGuideChange={onSnapGuideChange}
    >
      {innerNode}
    </SlideImageLayoutShell>
  );

  const r1Visible = filterVisibleResponses(
    responses,
    1,
    live.rehearsalMode,
    live.round1ClearedAt
  );
  const r1Agg = aggregateRound1(r1Visible);

  // SLIDE 1 — Bìa (thiết kế lại nổi bật, trống đồng Đông Sơn 1000px + chữ phân cấp + hiệu ứng 3,2s)
  if (slide === 1) {
    const hasRichTitle = hasInlineFormatting(slidePatch?.formatted?.title);
    const primarySlot = resolvedLayout.activeSlots[0] ?? 'slide1_hero';

    return (
      <CoverSlideS1
        def={def}
        slidePatch={slidePatch}
        assets={assets}
        step={step}
        viewerRole={viewerRole}
        isEditing={isEditing}
        reduceMotion={reduceMotion}
        skipHeavyIntro={skipHeavyIntro}
        isActiveSlide={live.slide === 1}
        parallaxTrigger={live.slide + (live.step || 0) * 0.5}
        hasRichTitle={hasRichTitle}
        presetId={resolvedLayout.presetId}
        primarySlot={primarySlot}
        selectedImageSlot={selectedImageSlot}
        drumLayoutId={lid('bronze-drum-bg')}
        heroTitleLayoutId={lid('hero-title')}
        titleMaxLen={FIELD_CHAR_LIMITS.title}
        subtitleMaxLen={FIELD_CHAR_LIMITS.subtitle}
        sealMaxLen={FIELD_CHAR_LIMITS.sealLabel}
        renderEditable={renderEditable}
        commitField={commitField}
        onSelectImageSlot={onSelectImageSlot}
        onSelectElement={onSelectElement}
        onSaveAssetOverride={onSaveAssetOverride}
        onUpdateCaptionOverride={onUpdateCaptionOverride}
        onUpdateTransformOverride={onUpdateTransformOverride}
        onDeleteAssetOverride={onDeleteAssetOverride}
        wrapWithImageLayout={wrapWithImageLayout}
      />
    );
  }

  // SLIDE 2 — Liên hệ đời sống giới trẻ (lưới 2×2 bên trái ~1210px + 2 khung ảnh bên phải ~518px căn theo hàng)
  if (slide === 2) {
    const cards = def.cards ?? [];
    const s2DecorIcons: DecorAssetId[] = [
      'hinhChua',
      'hinhToCom',
      'hinhLongDen',
      'hinhLan'
    ];
    const layout2 = customImageLayout;
    const useIntegratedS2 = Boolean(isIntegratedCustomLayout && layout2 && cards.length <= 4);
    const titlePx = getAdaptiveTitlePx(def.title, hasSideImageSplit);
    const marginX = layout2?.marginX ?? 80;
    const gapX2 = layout2?.gapX ?? 32;
    const gapY2 = layout2?.gapY ?? 32;
    const gridW2 = layout2?.gridWidth ?? 1210;
    const imageColW2 = layout2?.imageColWidth ?? 518;
    const cardH2 = layout2?.cardHeight ?? 364;

    const renderS2Card = (card: SlideCardContent, idx: number, rowHasImage: boolean) => {
      const isResponsibility =
        idx === 3 || card.id === 's2-4' || card.title.toLowerCase().includes('trách nhiệm');
      const effectiveAccent = isResponsibility ? 'crimson' : card.accent;
      const stripeColor =
        effectiveAccent === 'jade'
          ? 'bg-[#2F6F6B]'
          : effectiveAccent === 'gold'
            ? 'bg-[#C8963E]'
            : effectiveAccent === 'crimson'
              ? 'bg-[#B3261E]'
              : 'bg-[#1F1A17]';
      const borderColor =
        effectiveAccent === 'crimson'
          ? 'border-2 border-[#B3261E]/75 bg-[#B3261E]/[0.05]'
          : 'border border-[#C8963E]/60 bg-[#FBF8F1]/90';
      const titleColor =
        effectiveAccent === 'jade'
          ? 'text-[#2F6F6B]'
          : effectiveAccent === 'gold'
            ? 'text-[#855814]'
            : effectiveAccent === 'crimson'
              ? 'text-[#B3261E]'
              : 'text-[#1F1A17]';
      const iconBg =
        effectiveAccent === 'jade'
          ? 'bg-[#2F6F6B]/12'
          : effectiveAccent === 'gold'
            ? 'bg-[#C8963E]/18'
            : effectiveAccent === 'crimson'
              ? 'bg-[#B3261E]/14'
              : 'bg-[#1F1A17]/10';
      const iconAssetId = s2DecorIcons[idx % s2DecorIcons.length];
      const bodyPx = Math.max(34, getAdaptiveBodyPx(card.description));
      const isCardSelected =
        isEditing && selectedElement?.kind === 'card' && selectedElement.cardId === card.id;

      return (
        <Reveal
          key={card.id}
          layoutId={card.layoutId ? lid(card.layoutId) : undefined}
          effect={effects.revealEffect ?? 'zoom-pop'}
          disabled={reduceMotion}
          speed="medium"
          staggerMs={85}
          visible={step >= idx + 1}
          dimWhenHidden={true}
          staggerIndex={0}
          highlightIndex={idx + 1}
          activeHighlight={highlight}
          style={getCardStyle(card.id)}
          onClick={
            isEditing
              ? (e) => {
                  e.stopPropagation();
                  onSelectElement?.({ kind: 'card', cardId: card.id, cardIndex: idx, listKind: 'cards' });
                }
              : undefined
          }
          data-overflow-guard="true"
          className={`relative flex h-full flex-col justify-center overflow-hidden rounded-[24px] shadow-[0_14px_34px_rgba(31,26,23,0.08)] ${
            useIntegratedS2
              ? rowHasImage
                ? 'py-5 pr-7 pl-8'
                : 'py-6 pr-9 pl-11'
              : hasSideImageSplit
                ? 'py-5 pr-5 pl-7'
                : 'py-6 pr-9 pl-11'
          } ${borderColor} ${isCardSelected ? 'ring-4 ring-[#C8963E]' : ''}`}
        >
          {renderCardResizeHandles(card.id)}
          <div
            className={`pointer-events-none absolute inset-y-0 left-0 w-[10px] ${stripeColor}`}
            aria-hidden="true"
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none font-display tabular-nums absolute right-5 bottom-1 leading-none font-extrabold text-[#1F1A17]/[0.06] ${
              useIntegratedS2 && rowHasImage ? 'text-[92px]' : 'text-[116px]'
            }`}
          >
            0{idx + 1}
          </span>

          {/* Icon 80-96px đặt ngang hàng cạnh tiêu đề thẻ */}
          <div className="relative z-10 flex items-center gap-4">
            <div
              aria-hidden="true"
              className={`flex shrink-0 items-center justify-center rounded-[20px] p-2 ${
                useIntegratedS2
                  ? 'h-[84px] w-[84px]'
                  : hasSideImageSplit
                    ? 'h-[80px] w-[80px]'
                    : 'h-[92px] w-[92px]'
              } ${iconBg}`}
            >
              <Decor
                id={iconAssetId}
                color="#5A3E2B"
                className={useIntegratedS2 ? 'h-[68px]' : hasSideImageSplit ? 'h-[64px]' : 'h-[76px]'}
              />
            </div>

            <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
              <h3
                className={`font-display flex-1 leading-[1.12] font-extrabold ${
                  useIntegratedS2 && rowHasImage ? 'text-[42px]' : 'text-[46px]'
                } ${titleColor}`}
              >
                {renderEditable(
                  `card:${card.id}:title`,
                  card.title,
                  FIELD_CHAR_LIMITS.cardTitle,
                  (p, f) => commitCardField(cards, idx, 'title', p, f)
                )}
              </h3>
              {renderCardDragHandle(card.id, idx)}
            </div>
          </div>

          <div
            style={{ fontSize: bodyPx }}
            className="relative z-10 mt-3.5 leading-[1.35] font-medium text-[#1F1A17]"
          >
            {renderEditable(
              `card:${card.id}:description`,
              card.description,
              FIELD_CHAR_LIMITS.cardDescription,
              (p, f) => commitCardField(cards, idx, 'description', p, f)
            )}
          </div>
        </Reveal>
      );
    };

    const s2Inner = (
      <div
        style={useIntegratedS2 ? { paddingLeft: marginX, paddingRight: marginX } : undefined}
        className={`relative flex h-full flex-col justify-between ${
          useIntegratedS2
            ? 'pt-[44px] pb-[84px] gap-4'
            : `px-[80px] pt-[56px] pb-[84px] ${
                hasSideImageSplit || hasBottomImageStrip ? 'gap-4' : 'gap-6'
              }`
        }`}
      >
        <div
          className="pointer-events-none absolute -top-20 -right-16 z-0 opacity-[0.10]"
          aria-hidden="true"
        >
          <BronzeDrumHero
            className="h-[300px] w-[300px]"
            layoutId={lid('bronze-drum-bg')}
            spin={false}
          />
        </div>
        <div
          className="pointer-events-none absolute right-6 bottom-16 z-0 opacity-[0.12]"
          aria-hidden="true"
        >
          <Decor id="hinhTre" color="#5A3E2B" className="h-[440px]" />
        </div>

        <div className="relative z-10 shrink-0">
          <RedSealStamp
            label={renderEditable(
              'sealLabel',
              def.sealLabel,
              FIELD_CHAR_LIMITS.sealLabel,
              (p, f) => commitField('sealLabel', p, f),
              { singleLine: true, allowFormat: false }
            )}
          />
          <h2
            style={{ fontSize: titlePx }}
            className="font-display mt-2.5 leading-[1.08] font-extrabold text-[#1F1A17]"
          >
            {renderEditable('title', def.title, FIELD_CHAR_LIMITS.title, (p, f) => commitField('title', p, f))}
          </h2>
          <BrushUnderline className="mt-2.5 w-96" draw={!reduceMotion && isProjector} />
        </div>

        {useIntegratedS2 && layout2 ? (
          <div
            style={{ gap: gapY2 }}
            className="relative z-10 flex min-h-0 flex-1 flex-col justify-center"
          >
            {[0, 1].map((rowIdx) => {
              const rowCards = cards.slice(rowIdx * 2, rowIdx * 2 + 2);
              if (rowCards.length === 0) return null;
              const frameSpec = layout2.frames.find((f) => f.alignedRow === rowIdx);
              const showFrame =
                Boolean(frameSpec) &&
                (isEditing || Boolean(frameSpec && assets[frameSpec.slotId]?.dataUrl));

              return (
                <div
                  key={rowIdx}
                  style={{ height: cardH2, gap: gapX2 }}
                  className="flex min-h-0 w-full items-stretch"
                >
                  <div
                    style={{
                      width: showFrame ? gridW2 : '100%',
                      gap: gapX2
                    }}
                    className={`grid min-w-0 items-stretch ${
                      rowCards.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                    }`}
                  >
                    {rowCards.map((card, localIdx) =>
                      renderS2Card(card, rowIdx * 2 + localIdx, showFrame)
                    )}
                  </div>

                  {showFrame && frameSpec && (
                    <Reveal
                      effect="float-in"
                      disabled={reduceMotion}
                      speed="medium"
                      staggerIndex={0}
                      visible={isEditing || step >= frameSpec.revealStep}
                      dimWhenHidden={true}
                      style={{ width: imageColW2, height: cardH2 }}
                      className="shrink-0"
                    >
                      {renderIntegratedImageFrame(
                        frameSpec,
                        rowIdx,
                        rowIdx === 0
                          ? 'người trẻ tìm hiểu lịch sử, đời sống văn hóa trên thiết bị số'
                          : 'người trẻ trước thách thức và trách nhiệm gìn giữ bản sắc'
                      )}
                    </Reveal>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div
            className={`relative z-10 grid flex-1 items-stretch ${
              hasSideImageSplit ? 'gap-5' : 'gap-8'
            } ${cards.length > 4 ? 'grid-cols-3' : 'grid-cols-2'}`}
          >
            {cards.map((card, idx) => renderS2Card(card, idx, hasSideImageSplit))}
          </div>
        )}
      </div>
    );

    return useIntegratedS2 ? s2Inner : wrapWithImageLayout(s2Inner);
  }

  // SLIDE 3 — Mức độ phổ biến của không gian số (3 số khổng lồ + thanh ~80% dân số + nguồn góc)
  if (slide === 3) {
    const stats = def.stats4 ?? DEFAULT_STATS_4;
    const stripeColors = ['bg-[#2F6F6B]', 'bg-[#C8963E]', 'bg-[#B3261E]'];
    const numColors = ['text-[#2F6F6B]', 'text-[#855814]', 'text-[#B3261E]'];
    const statIcons = [Wifi, Users, Clock];
    const titlePx = getAdaptiveTitlePx(def.title);

    const commitStat3 = (idx: number, prop: 'valueText' | 'label', plain: string, fmt: FormattedFieldValue) => {
      const updated = stats.map((st, i) => (i === idx ? { ...st, [prop]: plain } : st));
      onUpdateOverride?.(slide, {
        stats4: updated,
        formatted: { ...(slidePatch?.formatted ?? {}), [`stat4:${idx}:${prop}`]: fmt }
      });
    };

    return wrapWithImageLayout(
      <div className="flex h-full flex-col justify-between gap-3 px-[80px] pt-[56px] pb-[84px]">
        <div className="shrink-0">
          <RedSealStamp
            label={renderEditable(
              'sealLabel',
              def.sealLabel,
              FIELD_CHAR_LIMITS.sealLabel,
              (p, f) => commitField('sealLabel', p, f),
              { singleLine: true, allowFormat: false }
            )}
          />
          <h2
            style={{ fontSize: titlePx }}
            className="font-display mt-3 leading-[1.1] font-extrabold text-[#1F1A17]"
          >
            {renderEditable('title', def.title, FIELD_CHAR_LIMITS.title, (p, f) => commitField('title', p, f))}
          </h2>
          <BrushUnderline className="mt-3 w-96" draw={!reduceMotion && isProjector} />
        </div>

        <DecorSpaceStrip id="dongSon2" color="#C8963E" className="h-[48px] w-full shrink-0 opacity-60" />

        <div className="grid flex-1 grid-cols-3 items-stretch gap-8">
          {stats.map((st, idx) => {
            const defaultStat = DEFAULT_STATS_4[idx];
            const isDefaultVal =
              st.valueText === defaultStat?.valueText &&
              !hasInlineFormatting(slidePatch?.formatted?.[`stat4:${idx}:valueText`]);
            const stepReached = step >= idx + 1;
            const statCardId = `stat-${idx}`;
            const isStatSelected =
              isEditing && selectedElement?.kind === 'card' && selectedElement.cardId === statCardId;
            const StatIcon = statIcons[idx % statIcons.length];

            return (
              <Reveal
                key={idx}
                effect="zoom-pop"
                disabled={reduceMotion}
                speed="medium"
                staggerMs={100}
                staggerIndex={0}
                visible={stepReached}
                dimWhenHidden={true}
                highlightIndex={idx + 1}
                activeHighlight={highlight}
                style={getCardStyle(statCardId)}
                onClick={
                  isEditing
                    ? (e) => {
                        e.stopPropagation();
                        onSelectElement?.({
                          kind: 'card',
                          cardId: statCardId,
                          cardIndex: idx,
                          listKind: 'cards'
                        });
                      }
                    : undefined
                }
                className={`relative flex flex-col justify-between overflow-hidden rounded-[24px] border border-[#C8963E]/60 bg-[#FBF8F1]/92 py-7 pr-8 pl-10 shadow-[0_14px_34px_rgba(31,26,23,0.08)] ${
                  isStatSelected ? 'ring-4 ring-[#C8963E]' : ''
                }`}
              >
                {renderCardResizeHandles(statCardId)}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 left-0 w-[10px] ${
                    stripeColors[idx % stripeColors.length]
                  }`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none font-display tabular-nums absolute right-6 top-4 text-[112px] leading-none font-extrabold text-[#1F1A17]/[0.06]"
                >
                  0{idx + 1}
                </span>

                <div className="flex items-center justify-between gap-2">
                  <div className={numColors[idx % numColors.length]}>
                    <StatIcon className="h-[72px] w-[72px]" strokeWidth={1.75} />
                  </div>
                  {renderCardDragHandle(statCardId, idx)}
                </div>

                <div
                  className={`font-display relative z-10 my-auto py-2 font-extrabold ${
                    numColors[idx % numColors.length]
                  }`}
                >
                  {renderEditable(
                    `stat4:${idx}:valueText`,
                    st.valueText,
                    FIELD_CHAR_LIMITS.statValue,
                    (p, f) => commitStat3(idx, 'valueText', p, f),
                    {
                      singleLine: true,
                      children: isDefaultVal ? (
                        idx === 0 ? (
                          <div className="flex flex-col">
                            <span className="font-sans text-[28px] font-bold tracking-wide uppercase text-[#1F1A17]/75">
                              Khoảng
                            </span>
                            <div className="flex items-baseline gap-3">
                              <span className="text-[152px] leading-[0.95]">
                                <CountUpStat
                                  target={78}
                                  animate={isProjector && !reduceMotion}
                                  visible={stepReached}
                                />
                              </span>
                              <span className="text-[46px] font-bold">triệu</span>
                            </div>
                          </div>
                        ) : idx === 1 ? (
                          <div className="flex flex-col">
                            <span className="font-sans text-[28px] font-bold tracking-wide uppercase text-[#1F1A17]/75">
                              Ước tính
                            </span>
                            <div className="flex items-baseline gap-3">
                              <span className="text-[152px] leading-[0.95]">
                                ~
                                <CountUpStat
                                  target={70}
                                  animate={isProjector && !reduceMotion}
                                  visible={stepReached}
                                />
                              </span>
                              <span className="text-[46px] font-bold">triệu</span>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-col">
                            <span className="font-sans text-[28px] font-bold tracking-wide uppercase text-[#1F1A17]/75">
                              Hơn
                            </span>
                            <div className="flex items-baseline gap-3">
                              <span className="text-[152px] leading-[0.95]">
                                <CountUpStat
                                  target={2}
                                  animate={isProjector && !reduceMotion}
                                  visible={stepReached}
                                />
                              </span>
                              <span className="text-[44px] font-bold">giờ/ngày</span>
                            </div>
                          </div>
                        )
                      ) : (
                        <span className="block text-[82px] leading-[1.08]">{st.valueText}</span>
                      )
                    }
                  )}
                </div>

                <div className="relative z-10 text-[36px] leading-[1.35] font-semibold text-[#1F1A17]">
                  {renderEditable(
                    `stat4:${idx}:label`,
                    st.label,
                    FIELD_CHAR_LIMITS.statLabel,
                    (p, f) => commitStat3(idx, 'label', p, f)
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>

        <DecorSpaceStrip id="dongSon6" color="#C8963E" className="h-[48px] w-full shrink-0 opacity-60" />

        {/* Dải thanh tiến trình "~80% dân số" (hiện cùng ô đầu) + Nguồn ở góc */}
        <div className="flex shrink-0 flex-col gap-3">
          <Reveal
            effect="float-in"
            disabled={reduceMotion}
            speed="medium"
            visible={step >= 1}
            dimWhenHidden={true}
            className="flex items-center gap-8 rounded-[24px] border border-[#C8963E]/60 bg-[#FBF8F1]/92 px-9 py-4 shadow-xs"
          >
            <span className="shrink-0 text-[28px] font-bold text-[#1F1A17]">
              Tỉ lệ tiếp cận Internet
            </span>
            <div className="relative h-6 flex-1 overflow-hidden rounded-full bg-[#EDE2C8]">
              <motion.div
                initial={reduceMotion || !isProjector ? false : { scaleX: 0 }}
                animate={{ scaleX: step >= 1 ? 0.8 : 0 }}
                transition={
                  reduceMotion
                    ? { duration: MOTION_TOKENS.duration.reduced }
                    : { duration: 0.6, ease: MORPH_EASE }
                }
                style={{ transformOrigin: 'left center' }}
                className="h-full w-full rounded-full bg-gradient-to-r from-[#2F6F6B] to-[#C8963E]"
              />
            </div>
            <span className="tabular-nums font-display shrink-0 text-[38px] font-extrabold text-[#2F6F6B]">
              ~80% dân số
            </span>
          </Reveal>

          <div className="text-right text-[24px] italic text-[#1F1A17]/80">
            {renderEditable(
              'footnote',
              def.footnote ?? '',
              FIELD_CHAR_LIMITS.footnote,
              (p, f) => commitField('footnote', p, f),
              { singleLine: true }
            )}
          </div>
        </div>
      </div>
    );
  }

  // SLIDE 4 — QR Khảo sát (0 bước; QR static, đếm ngược 02:30 + số người tham gia to dần 120px->280px)
  if (slide === 4) {
    const surveyUrl = buildHashSurveyUrl(live.publicUrl);
    const count = r1Agg.totalResponses;
    const headerLayoutId = lid('survey1-header-card');
    const questions = def.surveyQuestions ?? [];
    const titlePx = getAdaptiveTitlePx(def.title);

    const remainingMs = getEffectiveRemainingMs(live, serverNowMs);
    const remainingSec = Math.ceil(remainingMs / 1000);
    const isSurveyClosed =
      !isViewer &&
      (live.surveyStatus === 'closed' ||
        (live.surveyStatus === 'running' &&
          typeof live.closesAtMs === 'number' &&
          serverNowMs >= live.closesAtMs));
    const isUrgent = !isSurveyClosed && live.surveyStatus === 'running' && remainingSec <= 10;

    return (
      <div className="relative grid h-full grid-cols-12 items-center gap-12 px-[80px] pt-[52px] pb-[84px] text-[#F6EEDC]">
        {/* Trống đồng vàng đồng mờ góc phải (tránh xa vùng QR bên trái) */}
        <div className="pointer-events-none absolute -top-24 -right-24 z-0 opacity-[0.08]" aria-hidden="true">
          <BronzeDrumHero className="h-[460px] w-[460px]" spin={false} />
        </div>

        {/* Static QR column + countdown clock above — replaced with read-only notice on #/xem */}
        <div className="relative z-10 col-span-5 flex h-full flex-col items-center justify-center">
          {!isViewer && (
            <div
              data-testid="projector-survey-timer"
              className={`mb-4 flex items-center gap-3.5 rounded-2xl border px-7 py-2.5 shadow-lg transition-colors duration-300 ${
                isSurveyClosed
                  ? 'border-[#B3261E]/75 bg-[#B3261E]/25 text-[#F6EEDC]'
                  : isUrgent
                    ? 'border-[#B3261E] bg-[#B3261E] text-white'
                    : 'border-[#C8963E]/65 bg-[#2A231F]/95 text-[#F6EEDC]'
              }`}
            >
              <Clock className="h-10 w-10 shrink-0" strokeWidth={2.2} />
              <span className="font-display tabular-nums text-[52px] leading-none font-extrabold tracking-wide">
                {isSurveyClosed ? '00:00' : formatSecondsClock(remainingSec)}
              </span>
              {live.surveyStatus === 'paused' && (
                <span className="ml-1 rounded-lg bg-[#C8963E]/30 px-2.5 py-1 text-[20px] font-bold text-[#E3B462]">
                  TẠM DỪNG
                </span>
              )}
            </div>
          )}

          {isViewer ? (
            <div
              data-testid="viewer-qr-disabled"
              className="flex h-[520px] w-[520px] flex-col items-center justify-center gap-5 rounded-[32px] border-2 border-[#C8963E]/60 bg-[#2A231F]/95 px-10 text-center shadow-2xl"
            >
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-[#C8963E]/50 bg-[#C8963E]/15 text-[#E3B462]">
                <ShieldAlert className="h-11 w-11" strokeWidth={1.8} />
              </div>
              <p className="font-display text-[42px] leading-snug font-extrabold text-[#F6EEDC]">
                Khảo sát chỉ mở trong buổi trình bày
              </p>
              <p className="text-[26px] leading-relaxed font-medium text-[#E3B462]/90">
                Trang xem nội bộ chỉ hiển thị nội dung tham khảo.
              </p>
            </div>
          ) : (
            <StaticQrCard
              url={surveyUrl}
              size={500}
              dark={true}
              closed={isSurveyClosed}
              reduceMotion={reduceMotion}
              viewerRole={viewerRole}
            />
          )}
        </div>

        {/* Info column — fade-only, zero scale/shake */}
        <motion.div
          initial={reduceMotion || !isProjector ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={
            reduceMotion
              ? { duration: MOTION_TOKENS.duration.reduced }
              : { duration: 0.3, ease: MORPH_EASE }
          }
          className="relative z-10 col-span-7 flex h-full flex-col justify-between gap-4 py-1"
        >
          <div className="shrink-0">
            <RedSealStamp
              dark
              label={renderEditable(
                'sealLabel',
                def.sealLabel,
                FIELD_CHAR_LIMITS.sealLabel,
                (p, f) => commitField('sealLabel', p, f),
                { dark: true, singleLine: true, allowFormat: false }
              )}
            />
            <h2
              style={{ fontSize: titlePx }}
              className="font-display mt-2.5 leading-[1.08] font-extrabold text-[#F6EEDC]"
            >
              {renderEditable(
                'title',
                def.title,
                FIELD_CHAR_LIMITS.title,
                (p, f) => commitField('title', p, f),
                { dark: true }
              )}
            </h2>
            <div className="mt-1.5 text-[30px] font-semibold text-[#E3B462]">
              {renderEditable(
                'subtitle',
                def.subtitle ?? '',
                FIELD_CHAR_LIMITS.subtitle,
                (p, f) => commitField('subtitle', p, f),
                { dark: true }
              )}
            </div>
          </div>

          <div className="flex flex-col justify-center gap-3.5 rounded-[24px] border border-[#C8963E]/50 bg-[#2A231F]/92 px-7 py-5">
            {questions.map((q, idx) => (
              <div key={`${idx}-${q.slice(0, 12)}`} className="flex items-start gap-4">
                <span className="font-display tabular-nums shrink-0 text-[34px] leading-[1.2] font-extrabold text-[#E3B462]">
                  0{idx + 1}
                </span>
                <div className="flex-1 text-[34px] leading-[1.28] font-medium text-[#F6EEDC]">
                  {renderEditable(
                    `surveyQuestions:${idx}`,
                    q,
                    FIELD_CHAR_LIMITS.listItem,
                    (p, f) => commitArrayItem('surveyQuestions', questions, idx, p, f),
                    { dark: true }
                  )}
                </div>
              </div>
            ))}
          </div>

          <motion.div
            layout={Boolean(headerLayoutId)}
            layoutId={headerLayoutId}
            transition={{ layout: { duration: MOTION_TOKENS.duration.slow, ease: MORPH_EASE } }}
            className="flex h-[296px] shrink-0 items-center justify-between gap-4 rounded-[24px] border-2 border-[#C8963E]/60 bg-[#2A231F] px-9"
          >
            <div className="flex flex-col justify-center">
              <span className="text-[32px] font-bold text-[#F6EEDC]/90">
                Khảo sát · Đã có
              </span>
              <span className="tabular-nums mt-1 text-[36px] font-semibold text-[#E3B462]">
                / {live.classSize} bạn
              </span>
            </div>

            <ParticipantCountDisplay count={count} reduceMotion={reduceMotion} />
          </motion.div>
        </motion.div>
      </div>
    );
  }

  // SLIDE 5 — Kết quả Khảo sát 1 (CHỈ hiển thị 3 biểu đồ + câu kết, KHÔNG có mã QR nhỏ)
  if (slide === 5) {
    const animateCharts = isProjector && Boolean(effects.chartGrow) && !reduceMotion;
    const chartTitles4: string[] = def.chartTitles4 ?? DEFAULT_CHART_TITLES_4;
    const titlePx = getAdaptiveTitlePx(def.title, hasSideImageSplit);
    const chartDatasets = [r1Agg.hours, r1Agg.culture, r1Agg.view];

    const topView = [...r1Agg.view].sort((a, b) => b.count - a.count)[0];
    const takeawaySummary =
      def.bottomLine?.trim() ||
      (r1Agg.totalResponses > 0 && topView
        ? `Tổng hợp từ ${r1Agg.totalResponses}/${live.classSize} bạn: "${topView.label}" chiếm ${topView.percent}% (${topView.count} ý kiến).`
        : `Dữ liệu khảo sát trực tiếp của lớp (${r1Agg.totalResponses}/${live.classSize} bạn) làm cơ sở phân tích Bệ phóng & Lực cản.`);

    return wrapWithImageLayout(
      <div className="flex h-full flex-col justify-between gap-3 px-[68px] pt-[46px] pb-[78px]">
        <div className="flex shrink-0 items-center justify-between gap-6">
          <div>
            <RedSealStamp
              label={renderEditable(
                'sealLabel',
                def.sealLabel,
                FIELD_CHAR_LIMITS.sealLabel,
                (p, f) => commitField('sealLabel', p, f),
                { singleLine: true, allowFormat: false }
              )}
            />
            <h2
              style={{ fontSize: titlePx }}
              className="font-display mt-1.5 leading-[1.08] font-extrabold text-[#1F1A17]"
            >
              {renderEditable('title', def.title, FIELD_CHAR_LIMITS.title, (p, f) => commitField('title', p, f))}
            </h2>
          </div>

          <motion.div
            layout={Boolean(lid('survey1-header-card'))}
            layoutId={lid('survey1-header-card')}
            transition={{ layout: { duration: MOTION_TOKENS.duration.slow, ease: MORPH_EASE } }}
            className="tabular-nums shrink-0 rounded-[20px] bg-[#2F6F6B] px-7 py-3.5 text-[32px] font-bold text-[#F6EEDC] shadow-md"
          >
            Đã có {r1Agg.totalResponses} bạn trả lời
          </motion.div>
        </div>

        <DecorSpaceStrip id="dongSon4" color="#C8963E" className="h-[26px] w-full shrink-0 opacity-55" />

        {isViewer && r1Agg.totalResponses === 0 ? (
          <div
            data-testid="viewer-empty-results-r1"
            className="flex flex-1 flex-col items-center justify-center rounded-[24px] border-2 border-dashed border-[#C8963E]/60 bg-[#FBF8F1]/90 px-10 text-center"
          >
            <p className="font-display text-[54px] font-extrabold text-[#1F1A17]">
              Chưa có kết quả
            </p>
            <p className="mt-3 text-[28px] font-medium text-[#1F1A17]/70">
              Dữ liệu khảo sát sẽ hiển thị tại đây sau khi lớp tham gia trả lời.
            </p>
          </div>
        ) : (
          <div className="grid flex-1 grid-cols-3 items-stretch gap-7">
            {chartDatasets.map((chartData, cIdx) => {
              const chartStep = cIdx + 1;
              const chartVisible = step >= chartStep;
              const defaultChartTitle = chartTitles4[cIdx] ?? DEFAULT_CHART_TITLES_4[cIdx];

              return (
                <Reveal
                  key={cIdx}
                  effect="float-in"
                  disabled={reduceMotion}
                  speed="medium"
                  visible={chartVisible}
                  dimWhenHidden={true}
                  highlightIndex={chartStep}
                  activeHighlight={highlight}
                  className="h-full min-w-0"
                >
                  <HorizontalResultChart
                    title={defaultChartTitle}
                    titleNode={renderEditable(
                      `chartTitles4:${cIdx}`,
                      defaultChartTitle,
                      FIELD_CHAR_LIMITS.chartTitle,
                      (p, f) => commitArrayItem('chartTitles4', chartTitles4, cIdx, p, f),
                      { singleLine: true }
                    )}
                    data={chartData}
                    titleFontSize={40}
                    fontSize={hasSideImageSplit ? 28 : 30}
                    numberFontSize={hasSideImageSplit ? 30 : 36}
                    animate={animateCharts}
                    visible={chartVisible}
                    staggerMs={staggerMs}
                  />
                </Reveal>
              );
            })}
          </div>
        )}

        <div className="flex shrink-0 items-center">
          <Reveal
            effect="float-in"
            disabled={reduceMotion}
            speed="medium"
            visible={isViewer && r1Agg.totalResponses === 0 ? true : step >= 4}
            dimWhenHidden={!(isViewer && r1Agg.totalResponses === 0)}
            highlightIndex={4}
            activeHighlight={highlight}
            className="min-w-0 flex-1"
          >
            <div className="flex items-center rounded-[24px] border border-[#C8963E]/65 bg-[#2F6F6B] px-8 py-4 text-[30px] leading-snug font-bold text-[#F6EEDC] shadow-md">
              {isViewer && r1Agg.totalResponses === 0 ? 'Chưa có kết quả khảo sát.' : takeawaySummary}
            </div>
          </Reveal>
        </div>
      </div>
    );
  }

  // SLIDE 6 — Mặt "Bệ phóng": Làm mới & lan tỏa bản sắc (3 cột 560px: ảnh 560×340 ở trên + thẻ chữ ở dưới)
  if (slide === 6) {
    const cards = def.cards ?? [];
    const s6Icons = [Music2, Clapperboard, Sparkles];
    const layout6 = customImageLayout;
    const useIntegratedS6 = Boolean(isIntegratedCustomLayout && layout6 && cards.length <= 3);
    const titlePx = getAdaptiveTitlePx(def.title, hasSideImageSplit);
    const compactS6 = hasBottomImageStrip || hasSideImageSplit;
    const marginX = layout6?.marginX ?? 80;
    const gapX6 = layout6?.gapX ?? 40;
    const gapY6 = layout6?.gapY ?? 18;

    const s6Inner = (
      <div
        style={useIntegratedS6 ? { paddingLeft: marginX, paddingRight: marginX } : undefined}
        className={`relative flex h-full flex-col justify-between ${
          useIntegratedS6
            ? 'gap-4 pt-[44px] pb-[84px]'
            : `px-[80px] pt-[56px] pb-[84px] ${compactS6 ? 'gap-4' : 'gap-7'}`
        }`}
      >
        {/* Cụm hoa sen giữa làm watermark góc dưới phải */}
        <div className="pointer-events-none absolute right-10 bottom-16 z-0 opacity-[0.16]" aria-hidden="true">
          <Decor id="mau2CumGiua" className="w-[260px]" />
        </div>

        <div className="relative z-10 flex shrink-0 items-start justify-between gap-6">
          <div>
            <RedSealStamp
              label={renderEditable(
                'sealLabel',
                def.sealLabel,
                FIELD_CHAR_LIMITS.sealLabel,
                (p, f) => commitField('sealLabel', p, f),
                { singleLine: true, allowFormat: false }
              )}
            />
            <h2
              style={{ fontSize: titlePx }}
              className="font-display mt-2 leading-[1.08] font-extrabold text-[#2F6F6B]"
            >
              {renderEditable('title', def.title, FIELD_CHAR_LIMITS.title, (p, f) => commitField('title', p, f))}
            </h2>
            <BrushUnderline color="#2F6F6B" className="mt-2 w-96" draw={!reduceMotion && isProjector} />
            <Decor
              id="daiHoaVan1"
              filter="hue-rotate(155deg) saturate(0.72) brightness(0.95)"
              className={useIntegratedS6 || compactS6 ? 'mt-1.5 h-[22px]' : 'mt-2 h-[30px]'}
            />
          </div>
          <Decor id="hoaSenXanh" className="h-[88px] shrink-0 opacity-90" />
        </div>

        <div
          style={useIntegratedS6 ? { gap: gapX6 } : undefined}
          className={`relative z-10 grid min-h-0 flex-1 items-stretch ${
            useIntegratedS6
              ? cards.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-3'
              : hasSideImageSplit
                ? 'grid-cols-1 gap-4'
                : `gap-8 ${cards.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`
          }`}
        >
          {cards.map((card, idx) => {
            const isCardSelected =
              isEditing && selectedElement?.kind === 'card' && selectedElement.cardId === card.id;
            const CardIcon = s6Icons[idx % s6Icons.length];
            const hasRichDesc = hasInlineFormatting(slidePatch?.formatted?.[`card:${card.id}:description`]);
            const chipParts = card.description
              .split(/\s*;\s*/)
              .map((s) => s.trim())
              .filter(Boolean);
            const showExampleChips = !isEditing && !hasRichDesc && chipParts.length > 0;

            const frameSpec = useIntegratedS6
              ? layout6?.frames.find((f) => f.colIndex === idx)
              : undefined;
            const resolvedSlotId = frameSpec ? resolveIntegratedSlotId(frameSpec, idx) : undefined;
            const showColImage =
              Boolean(frameSpec && resolvedSlotId) &&
              (isEditing || Boolean(resolvedSlotId && assets[resolvedSlotId]?.dataUrl));

            const cardElement = (
              <Reveal
                key={card.id}
                layoutId={card.layoutId ? lid(card.layoutId) : undefined}
                effect={effects.revealEffect ?? 'stagger'}
                disabled={reduceMotion}
                speed="medium"
                staggerIndex={0}
                staggerMs={staggerMs}
                enterY={40}
                stationaryMorph={activePairEffect === 'tone-morph'}
                visible={step >= idx + 1}
                dimWhenHidden={true}
                highlightIndex={idx + 1}
                activeHighlight={highlight}
                style={getCardStyle(card.id)}
                onClick={
                  isEditing
                    ? (e) => {
                        e.stopPropagation();
                        onSelectElement?.({ kind: 'card', cardId: card.id, cardIndex: idx, listKind: 'cards' });
                      }
                    : undefined
                }
                data-overflow-guard="true"
                className={`relative flex min-h-0 flex-1 overflow-hidden rounded-[24px] border border-[#2F6F6B]/60 bg-[#FBF8F1]/92 shadow-[0_14px_34px_rgba(31,26,23,0.08)] transition-colors duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  useIntegratedS6
                    ? showColImage
                      ? 'flex-col justify-between py-4 pr-6 pl-8'
                      : 'flex-col justify-center gap-4 py-6 pr-8 pl-10'
                    : hasSideImageSplit
                      ? 'flex-row items-center gap-6 py-4 pr-7 pl-9'
                      : compactS6
                        ? 'flex-col justify-between py-4 pr-7 pl-10'
                        : 'flex-col justify-between py-7 pr-8 pl-11'
                } ${isCardSelected ? 'ring-4 ring-[#C8963E]' : ''}`}
              >
                {renderCardResizeHandles(card.id)}
                <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-[10px] bg-[#2F6F6B]" />
                <span
                  aria-hidden="true"
                  className={`pointer-events-none font-display tabular-nums absolute right-5 text-[#2F6F6B]/[0.08] leading-none font-extrabold ${
                    useIntegratedS6 || compactS6 ? 'top-2 text-[76px]' : 'top-4 text-[118px]'
                  }`}
                >
                  0{idx + 1}
                </span>

                {useIntegratedS6 && showColImage ? (
                  <>
                    <div className="relative z-10 flex items-center gap-3.5">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] bg-[#2F6F6B]/12 text-[#2F6F6B]">
                        <CardIcon className="h-8 w-8" strokeWidth={1.75} />
                      </div>
                      <h3 className="font-display min-w-0 flex-1 text-[38px] leading-[1.12] font-extrabold text-[#2F6F6B]">
                        {renderEditable(
                          `card:${card.id}:title`,
                          card.title,
                          FIELD_CHAR_LIMITS.cardTitle,
                          (p, f) => commitCardField(cards, idx, 'title', p, f)
                        )}
                      </h3>
                      {renderCardDragHandle(card.id, idx)}
                    </div>

                    <div className="relative z-10 mt-2.5 flex min-h-0 flex-1 flex-col justify-center text-[34px] leading-[1.26] font-medium text-[#1F1A17]">
                      {renderEditable(
                        `card:${card.id}:description`,
                        card.description,
                        FIELD_CHAR_LIMITS.cardDescription,
                        (p, f) => commitCardField(cards, idx, 'description', p, f),
                        {
                          children: showExampleChips ? (
                            <div className="flex flex-col gap-2">
                              {chipParts.map((part, pIdx) => (
                                <div
                                  key={pIdx}
                                  className="rounded-2xl border border-[#2F6F6B]/30 bg-[#2F6F6B]/[0.08] px-4 py-1.5 text-[34px] leading-[1.26] font-semibold text-[#1F1A17]"
                                >
                                  {part}
                                </div>
                              ))}
                            </div>
                          ) : undefined
                        }
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <div className={`flex items-center justify-between gap-2 ${hasSideImageSplit ? 'shrink-0' : ''}`}>
                      <div
                        className={`flex items-center justify-center rounded-[20px] bg-[#2F6F6B]/12 text-[#2F6F6B] ${
                          compactS6 ? 'h-[72px] w-[72px]' : 'h-24 w-24'
                        }`}
                      >
                        <CardIcon className={compactS6 ? 'h-12 w-12' : 'h-[72px] w-[72px]'} strokeWidth={1.75} />
                      </div>
                      {!hasSideImageSplit && renderCardDragHandle(card.id, idx)}
                    </div>

                    <div className={`flex flex-1 flex-col justify-center ${compactS6 ? 'py-1' : 'my-auto py-4'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-[44px] leading-[1.15] font-extrabold text-[#2F6F6B]">
                          {renderEditable(
                            `card:${card.id}:title`,
                            card.title,
                            FIELD_CHAR_LIMITS.cardTitle,
                            (p, f) => commitCardField(cards, idx, 'title', p, f)
                          )}
                        </h3>
                        {hasSideImageSplit && renderCardDragHandle(card.id, idx)}
                      </div>
                      <div className={`${compactS6 ? 'mt-3' : 'mt-5'} text-[34px] leading-[1.36] font-medium text-[#1F1A17]`}>
                        {renderEditable(
                          `card:${card.id}:description`,
                          card.description,
                          FIELD_CHAR_LIMITS.cardDescription,
                          (p, f) => commitCardField(cards, idx, 'description', p, f),
                          {
                            children: showExampleChips ? (
                              <div className="flex flex-col gap-2.5">
                                {chipParts.map((part, pIdx) => (
                                  <div
                                    key={pIdx}
                                    className={`rounded-2xl border border-[#2F6F6B]/30 bg-[#2F6F6B]/[0.08] px-5 ${
                                      compactS6 ? 'py-2' : 'py-3'
                                    } text-[34px] leading-[1.32] font-semibold text-[#1F1A17]`}
                                  >
                                    {part}
                                  </div>
                                ))}
                              </div>
                            ) : undefined
                          }
                        )}
                      </div>
                    </div>

                    {!compactS6 && <div className="h-1" />}
                  </>
                )}
              </Reveal>
            );

            if (!useIntegratedS6) {
              return cardElement;
            }

            return (
              <div
                key={card.id}
                style={{ gap: gapY6 }}
                className="flex min-h-0 flex-col items-stretch"
              >
                {showColImage && frameSpec && (
                  <Reveal
                    effect="float-in"
                    enterY={activePairEffect === 'tone-morph' ? 0 : undefined}
                    durationSec={activePairEffect === 'tone-morph' ? 0.3 : undefined}
                    disabled={reduceMotion}
                    speed="medium"
                    staggerIndex={0}
                    visible={isEditing || step >= frameSpec.revealStep}
                    dimWhenHidden={true}
                    style={{ height: frameSpec.height }}
                    className="w-full shrink-0"
                  >
                    {renderIntegratedImageFrame(
                      frameSpec,
                      idx,
                      idx === 0
                        ? 'âm nhạc dân gian đương đại kết nối người trẻ'
                        : idx === 1
                          ? 'Việt phục, áo dài và điện ảnh lịch sử Việt Nam'
                          : 'văn hóa dân tộc lan tỏa tích cực trên mạng xã hội',
                      false,
                      resolvedSlotId
                    )}
                  </Reveal>
                )}
                {cardElement}
              </div>
            );
          })}
        </div>
      </div>
    );

    return useIntegratedS6 ? s6Inner : wrapWithImageLayout(s6Inner);
  }

  // SLIDE 7 — Mặt "Lực cản": Nguy cơ phai nhạt & lệch chuẩn (3 cột 560px khớp Bệ phóng: thẻ chữ ở trên + khe 32px + khung ảnh 560×300 ở dưới)
  if (slide === 7) {
    const cards = def.cards ?? [];
    const s7Icons = [MessageSquareWarning, EyeOff, ShieldAlert];
    const layout7 = customImageLayout;
    const useIntegratedS7 = Boolean(isIntegratedCustomLayout && layout7 && cards.length <= 3);
    const titlePx = getAdaptiveTitlePx(def.title, hasSideImageSplit);
    const compactS7 = hasSideImageSplit || hasBottomImageStrip;
    const marginX = layout7?.marginX ?? 80;
    const gapX7 = layout7?.gapX ?? 40;
    const gapY7 = layout7?.gapY ?? 32;

    const warningLine =
      def.bottomLine?.trim() ||
      cards
        .map((c) => c.title)
        .filter(Boolean)
        .join(' · ');

    const driftActive = Boolean(!reduceMotion && isProjector && live.slide === 7);

    const s7Inner = (
      <div
        style={useIntegratedS7 ? { paddingLeft: marginX, paddingRight: marginX } : undefined}
        className={`relative flex h-full flex-col justify-between ${
          useIntegratedS7
            ? 'gap-3 pt-[44px] pb-[84px]'
            : `px-[80px] pt-[56px] pb-[84px] ${compactS7 ? 'gap-4' : 'gap-6'}`
        }`}
      >
        {/* Rồng đỏ và mây cuộn trôi chậm ngang <= 12px dưới nội dung & ảnh */}
        <div
          className={`pointer-events-none absolute top-14 right-[80px] z-0 opacity-[0.18] ${
            driftActive ? 'animate-decor-drift-slow' : ''
          }`}
          aria-hidden="true"
        >
          <Decor id="rongDo" filter="saturate(1.1) brightness(0.88)" className="w-[420px]" />
        </div>
        <div
          className={`pointer-events-none absolute bottom-24 left-12 z-0 opacity-[0.18] ${
            driftActive ? 'animate-decor-drift-slow' : ''
          }`}
          style={driftActive ? { animationDirection: 'reverse' } : undefined}
          aria-hidden="true"
        >
          <Decor id="mayCuon1" filter="saturate(1.1) brightness(0.9)" className="w-[170px]" />
        </div>

        <div className="relative z-10 shrink-0">
          <RedSealStamp
            label={renderEditable(
              'sealLabel',
              def.sealLabel,
              FIELD_CHAR_LIMITS.sealLabel,
              (p, f) => commitField('sealLabel', p, f),
              { singleLine: true, allowFormat: false }
            )}
          />
          <h2
            style={{ fontSize: titlePx }}
            className="font-display mt-2 leading-[1.08] font-extrabold text-[#B3261E]"
          >
            {renderEditable('title', def.title, FIELD_CHAR_LIMITS.title, (p, f) => commitField('title', p, f))}
          </h2>
          <BrushUnderline color="#B3261E" className="mt-2 w-96" draw={!reduceMotion && isProjector} />
        </div>

        <div
          style={useIntegratedS7 ? { gap: gapX7 } : undefined}
          className={`relative z-10 grid min-h-0 flex-1 items-stretch ${
            useIntegratedS7
              ? cards.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-3'
              : hasSideImageSplit
                ? 'grid-cols-1 gap-4'
                : `gap-8 ${cards.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`
          }`}
        >
          {cards.map((card, idx) => {
            const isCardSelected =
              isEditing && selectedElement?.kind === 'card' && selectedElement.cardId === card.id;
            const CardIcon = s7Icons[idx % s7Icons.length];
            const bodyPx = Math.max(34, getAdaptiveBodyPx(card.description));
            const frameSpec = useIntegratedS7
              ? layout7?.frames.find((f) => f.colIndex === idx)
              : undefined;
            const resolvedSlotId = frameSpec ? resolveIntegratedSlotId(frameSpec, idx) : undefined;
            const showColImage =
              Boolean(frameSpec && resolvedSlotId) &&
              (isEditing || Boolean(resolvedSlotId && assets[resolvedSlotId]?.dataUrl));

            const cardNode = (
              <motion.div
                key={card.id}
                variants={{
                  initial: (c?: SlideTransitionCustom) =>
                    c && !c.reduceMotion && c.effect === 'merge-columns' && c.dir === -1
                      ? {
                          scale: idx === 1 ? 0.65 : 0.76,
                          x: idx === 0 ? 110 : idx === 2 ? -110 : 0,
                          y: idx === 1 ? -16 : 0,
                          opacity: 0
                        }
                      : { scale: 1, x: 0, y: 0, opacity: 1 },
                  animate: (c?: SlideTransitionCustom) => ({
                    scale: 1,
                    x: 0,
                    y: 0,
                    opacity: 1,
                    transition:
                      c && !c.reduceMotion && c.effect === 'merge-columns' && c.dir === -1
                        ? { delay: 0.14 + (idx === 1 ? 0.04 : 0), duration: 0.48, ease: MORPH_EASE }
                        : { duration: 0.2 }
                  }),
                  exit: (c?: SlideTransitionCustom) =>
                    c && !c.reduceMotion && c.effect === 'merge-columns' && c.dir === 1
                      ? {
                          scale: idx === 1 ? 0.65 : 0.76,
                          x: idx === 0 ? 110 : idx === 2 ? -110 : 0,
                          y: idx === 1 ? -16 : 0,
                          opacity: 0,
                          transition: { duration: 0.34, ease: MORPH_EASE }
                        }
                      : { scale: 1, x: 0, y: 0, opacity: 1 }
                }}
                className="flex min-h-0 flex-1"
              >
                <Reveal
                  layoutId={card.layoutId ? lid(card.layoutId) : undefined}
                  effect={effects.revealEffect ?? 'stagger'}
                  disabled={reduceMotion}
                  speed="medium"
                  staggerIndex={0}
                  staggerMs={staggerMs}
                  stationaryMorph={activePairEffect === 'tone-morph'}
                  visible={step >= idx + 1}
                  dimWhenHidden={true}
                  highlightIndex={idx + 1}
                  activeHighlight={highlight}
                  style={getCardStyle(card.id)}
                  onClick={
                    isEditing
                      ? (e) => {
                          e.stopPropagation();
                          onSelectElement?.({ kind: 'card', cardId: card.id, cardIndex: idx, listKind: 'cards' });
                        }
                      : undefined
                  }
                  data-overflow-guard="true"
                  className={`relative flex w-full min-h-0 flex-1 overflow-hidden rounded-[24px] border border-[#B3261E]/60 bg-[#FBF8F1]/92 shadow-[0_14px_34px_rgba(31,26,23,0.08)] transition-colors duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    useIntegratedS7
                      ? showColImage
                        ? 'flex-col justify-between py-4 pr-6 pl-8'
                        : 'flex-col justify-center gap-4 py-6 pr-8 pl-10'
                      : hasSideImageSplit
                        ? 'flex-row items-center gap-6 py-4 pr-7 pl-9'
                        : compactS7
                          ? 'flex-col justify-between py-4 pr-7 pl-10'
                          : 'flex-col justify-between py-7 pr-8 pl-11'
                  } ${isCardSelected ? 'ring-4 ring-[#C8963E]' : ''}`}
                >
                  {renderCardResizeHandles(card.id)}
                  <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-[10px] bg-[#B3261E]" />
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none font-display tabular-nums absolute right-5 leading-none font-extrabold text-[#B3261E]/[0.08] ${
                      useIntegratedS7 || compactS7 ? 'top-2 text-[74px]' : 'top-4 text-[118px]'
                    }`}
                  >
                    0{idx + 1}
                  </span>

                  {useIntegratedS7 ? (
                    <>
                      <div className="relative z-10 flex items-center gap-3.5">
                        <div className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[15px] bg-[#B3261E]/12 text-[#B3261E]">
                          <CardIcon className="h-7 w-7" strokeWidth={1.75} />
                        </div>
                        <h3 className="font-display min-w-0 flex-1 text-[38px] leading-[1.1] font-extrabold text-[#B3261E]">
                          {renderEditable(
                            `card:${card.id}:title`,
                            card.title,
                            FIELD_CHAR_LIMITS.cardTitle,
                            (p, f) => commitCardField(cards, idx, 'title', p, f)
                          )}
                        </h3>
                        {renderCardDragHandle(card.id, idx)}
                      </div>

                      <div
                        style={{ fontSize: bodyPx }}
                        className="relative z-10 mt-2.5 flex min-h-0 flex-1 items-center leading-[1.3] font-medium text-[#1F1A17]"
                      >
                        {renderEditable(
                          `card:${card.id}:description`,
                          card.description,
                          FIELD_CHAR_LIMITS.cardDescription,
                          (p, f) => commitCardField(cards, idx, 'description', p, f)
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className={`flex items-center justify-between gap-2 ${hasSideImageSplit ? 'shrink-0' : ''}`}>
                        <div
                          className={`flex items-center justify-center rounded-[20px] bg-[#B3261E]/12 text-[#B3261E] ${
                            compactS7 ? 'h-[72px] w-[72px]' : 'h-24 w-24'
                          }`}
                        >
                          <CardIcon className={compactS7 ? 'h-12 w-12' : 'h-[72px] w-[72px]'} strokeWidth={1.75} />
                        </div>
                        {!hasSideImageSplit && renderCardDragHandle(card.id, idx)}
                      </div>

                      <div className={`flex flex-1 flex-col justify-center ${compactS7 ? 'py-1' : 'my-auto py-3'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-[44px] leading-[1.15] font-extrabold text-[#B3261E]">
                            {renderEditable(
                              `card:${card.id}:title`,
                              card.title,
                              FIELD_CHAR_LIMITS.cardTitle,
                              (p, f) => commitCardField(cards, idx, 'title', p, f)
                            )}
                          </h3>
                          {hasSideImageSplit && renderCardDragHandle(card.id, idx)}
                        </div>
                        <div
                          style={{ fontSize: bodyPx }}
                          className={`${compactS7 ? 'mt-2' : 'mt-4'} leading-[1.38] font-medium text-[#1F1A17]`}
                        >
                          {renderEditable(
                            `card:${card.id}:description`,
                            card.description,
                            FIELD_CHAR_LIMITS.cardDescription,
                            (p, f) => commitCardField(cards, idx, 'description', p, f)
                          )}
                        </div>
                      </div>

                      {!compactS7 && <div className="h-1" />}
                    </>
                  )}
                </Reveal>
              </motion.div>
            );

            if (!useIntegratedS7) {
              return cardNode;
            }

            return (
              <div
                key={card.id}
                style={{ gap: gapY7 }}
                className="flex min-h-0 flex-col items-stretch"
              >
                {cardNode}
                {showColImage && frameSpec && (
                  <Reveal
                    effect="float-in"
                    enterY={activePairEffect === 'tone-morph' ? 0 : undefined}
                    durationSec={activePairEffect === 'tone-morph' ? 0.3 : undefined}
                    disabled={reduceMotion}
                    speed="medium"
                    staggerIndex={0}
                    visible={isEditing || step >= frameSpec.revealStep}
                    dimWhenHidden={true}
                    style={{ height: frameSpec.height }}
                    className="w-full shrink-0"
                  >
                    {renderIntegratedImageFrame(
                      frameSpec,
                      idx,
                      idx === 0
                        ? 'dẫn chứng thực tế về ngôn ngữ mạng thiếu chuẩn mực'
                        : idx === 1
                          ? 'dẫn chứng sáng tạo phản cảm, lệch chuẩn văn hóa'
                          : 'dẫn chứng tin giả, thông tin sai lệch về lịch sử – văn hóa',
                      true,
                      resolvedSlotId
                    )}
                  </Reveal>
                )}
              </div>
            );
          })}
        </div>

        {/* Ô cảnh báo to ở dưới */}
        <div
          className={`relative z-10 flex shrink-0 items-center gap-5 rounded-[22px] border-2 border-[#B3261E]/70 bg-[#B3261E]/[0.10] px-7 shadow-xs ${
            useIntegratedS7 ? 'py-2' : compactS7 ? 'py-3' : 'py-4'
          }`}
        >
          <div
            className={`flex shrink-0 items-center justify-center rounded-2xl bg-[#B3261E] text-[#F6EEDC] ${
              useIntegratedS7 ? 'h-10 w-10' : 'h-14 w-14'
            }`}
          >
            <AlertTriangle className={useIntegratedS7 ? 'h-6 w-6' : 'h-9 w-9'} strokeWidth={2.2} />
          </div>
          <div className={`${useIntegratedS7 ? 'text-[27px]' : 'text-[32px]'} leading-snug font-extrabold text-[#7C1D16]`}>
            {warningLine}
          </div>
        </div>
      </div>
    );

    return useIntegratedS7 ? s7Inner : wrapWithImageLayout(s7Inner);
  }

  // SLIDE 8 — Định hướng hành động cho người trẻ (2 cột A | B ~840px, mỗi cột có ảnh tối đa 840×400 ở trên + tiêu đề 44px + nội dung 36-40px)
  if (slide === 8) {
    const cols = def.cards ?? [];
    const layout8 = customImageLayout;
    const useIntegratedS8 = Boolean(isIntegratedCustomLayout && layout8);
    const titlePx = getAdaptiveTitlePx(def.title, hasSideImageSplit);
    const compactS8 = hasBottomImageStrip || hasSideImageSplit;
    const marginX = layout8?.marginX ?? 80;
    const gapX8 = layout8?.gapX ?? 80;
    const gapY8 = layout8?.gapY ?? 16;

    const s8Inner = (
      <div
        style={useIntegratedS8 ? { paddingLeft: marginX, paddingRight: marginX } : undefined}
        className={`relative flex h-full flex-col justify-between ${
          useIntegratedS8
            ? 'gap-4 pt-[44px] pb-[84px]'
            : `px-[80px] pt-[56px] pb-[84px] ${compactS8 ? 'gap-3' : 'gap-4'}`
        }`}
      >
        <div className="pointer-events-none absolute top-10 right-24 opacity-[0.12]" aria-hidden="true">
          <BalanceScaleSvg
            tilt="balanced"
            spring={false}
            layoutId={lid('balance-scale')}
            className="h-36 w-56"
          />
        </div>

        <div className="relative z-10 shrink-0">
          <RedSealStamp
            label={renderEditable(
              'sealLabel',
              def.sealLabel,
              FIELD_CHAR_LIMITS.sealLabel,
              (p, f) => commitField('sealLabel', p, f),
              { singleLine: true, allowFormat: false }
            )}
          />
          <h2
            style={{ fontSize: titlePx }}
            className="font-display mt-2 leading-[1.08] font-extrabold text-[#1F1A17]"
          >
            {renderEditable('title', def.title, FIELD_CHAR_LIMITS.title, (p, f) => commitField('title', p, f))}
          </h2>
          <BrushUnderline className="mt-2 w-96" draw={!reduceMotion && isProjector} />
        </div>

        <div
          style={useIntegratedS8 ? { gap: gapX8 } : undefined}
          className={`relative z-10 grid min-h-0 flex-1 items-stretch ${
            useIntegratedS8
              ? 'grid-cols-2'
              : hasSideImageSplit
                ? 'grid-cols-1 gap-4'
                : 'grid-cols-2 gap-28'
          }`}
        >
          {!hasSideImageSplit && (
            <div
              className="pointer-events-none absolute inset-y-4 left-1/2 z-20 flex -translate-x-1/2 items-center justify-center"
              aria-hidden="true"
            >
              <div className="-rotate-90">
                <Decor id="mau2DaiDuoi" className="h-[90px] max-w-none shrink-0 opacity-90" />
              </div>
            </div>
          )}
          {cols.map((col, idx) => {
            const isA = idx % 2 === 0;
            const ColIcon = isA ? Filter : Video;
            const isCardSelected =
              isEditing && selectedElement?.kind === 'card' && selectedElement.cardId === col.id;
            const bodyPx = Math.max(36, getAdaptiveBodyPx(col.description));
            const frameSpec = useIntegratedS8
              ? layout8?.frames.find((f) => f.colIndex === idx)
              : undefined;
            const showColImage =
              Boolean(frameSpec) &&
              (isEditing || Boolean(frameSpec && assets[frameSpec.slotId]?.dataUrl));

            return (
              <motion.div
                key={col.id}
                variants={{
                  initial: (c?: SlideTransitionCustom) =>
                    c && !c.reduceMotion && c.effect === 'merge-columns' && c.dir === 1
                      ? { scale: 0.78, x: isA ? -70 : 70, opacity: 0 }
                      : { scale: 1, x: 0, opacity: 1 },
                  animate: (c?: SlideTransitionCustom) => ({
                    scale: 1,
                    x: 0,
                    opacity: 1,
                    transition:
                      c && !c.reduceMotion && c.effect === 'merge-columns' && c.dir === 1
                        ? { delay: 0.16 + idx * 0.06, duration: 0.48, ease: MORPH_EASE }
                        : { duration: 0.2 }
                  }),
                  exit: (c?: SlideTransitionCustom) =>
                    c && !c.reduceMotion && c.effect === 'merge-columns' && c.dir === -1
                      ? {
                          scale: 0.78,
                          x: isA ? -70 : 70,
                          opacity: 0,
                          transition: { duration: 0.34, ease: MORPH_EASE }
                        }
                      : { scale: 1, x: 0, opacity: 1 }
                }}
                className="flex h-full min-h-0"
              >
                <Reveal
                  layoutId={col.layoutId ? lid(col.layoutId) : undefined}
                  effect="float-in"
                  disabled={reduceMotion || activePairEffect === 'merge-columns'}
                  speed="medium"
                  staggerIndex={0}
                  visible={step >= idx + 1}
                  dimWhenHidden={true}
                  highlightIndex={idx + 1}
                  activeHighlight={highlight}
                  style={getCardStyle(col.id)}
                  onClick={
                    isEditing
                      ? (e) => {
                          e.stopPropagation();
                          onSelectElement?.({ kind: 'card', cardId: col.id, cardIndex: idx, listKind: 'cards' });
                        }
                      : undefined
                  }
                  data-overflow-guard="true"
                  className={`relative flex w-full min-h-0 flex-col overflow-hidden rounded-[24px] border bg-[#FBF8F1]/92 shadow-[0_14px_34px_rgba(31,26,23,0.08)] ${
                    useIntegratedS8
                      ? showColImage
                        ? 'p-5 pl-7'
                        : 'justify-center py-8 pr-10 pl-12'
                      : compactS8
                        ? 'justify-center py-4 pr-7 pl-9'
                        : 'justify-center py-8 pr-10 pl-12'
                  } ${
                    isA ? 'border-[#2F6F6B]/65' : 'border-[#B3261E]/65'
                  } ${isCardSelected ? 'ring-4 ring-[#C8963E]' : ''}`}
                >
                  {renderCardResizeHandles(col.id)}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-0 w-[10px] ${
                      isA ? 'bg-[#2F6F6B]' : 'bg-[#B3261E]'
                    }`}
                  />

                  {useIntegratedS8 && frameSpec ? (
                    <Slide8ColumnFrame
                      defaultHeight={frameSpec.height}
                      minHeight={frameSpec.minHeight ?? 360}
                      hasImageBox={showColImage}
                      titleText={col.title}
                      descText={col.description}
                      renderContent={(imgHeightPx) => (
                        <div style={{ gap: gapY8 }} className="flex min-h-0 flex-1 flex-col">
                          {showColImage && (
                            <div
                              style={{ height: imgHeightPx }}
                              className="w-full shrink-0"
                            >
                              {renderIntegratedImageFrame(
                                frameSpec,
                                idx,
                                isA
                                  ? 'bộ lọc văn hóa và tư duy phản biện trước trào lưu mạng'
                                  : 'người trẻ sáng tạo video, podcast, nội dung số văn hóa',
                                true
                              )}
                            </div>
                          )}

                          <div
                            className={`flex min-h-0 flex-1 flex-col ${
                              showColImage ? 'justify-center px-1' : 'justify-center'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div
                                  className={`flex items-center justify-center rounded-[16px] ${
                                    showColImage ? 'h-12 w-12' : 'h-20 w-20 rounded-[20px]'
                                  } ${
                                    isA ? 'bg-[#2F6F6B]/12 text-[#2F6F6B]' : 'bg-[#B3261E]/12 text-[#B3261E]'
                                  }`}
                                >
                                  <ColIcon
                                    className={showColImage ? 'h-7 w-7' : 'h-12 w-12'}
                                    strokeWidth={1.75}
                                  />
                                </div>
                                <span
                                  className={`text-[24px] font-extrabold tracking-wide uppercase ${
                                    isA ? 'text-[#2F6F6B]' : 'text-[#B3261E]'
                                  }`}
                                >
                                  {isA ? 'Định hướng A' : 'Định hướng B'}
                                </span>
                              </div>
                              {renderCardDragHandle(col.id, idx)}
                            </div>

                            <h3
                              className={`font-display ${
                                showColImage ? 'mt-2.5' : 'mt-5'
                              } text-[44px] leading-[1.12] font-extrabold ${
                                isA ? 'text-[#2F6F6B]' : 'text-[#B3261E]'
                              }`}
                            >
                              {renderEditable(
                                `card:${col.id}:title`,
                                col.title,
                                FIELD_CHAR_LIMITS.cardTitle,
                                (p, f) => commitCardField(cols, idx, 'title', p, f)
                              )}
                            </h3>

                            <div
                              style={{ fontSize: bodyPx }}
                              className={`${showColImage ? 'mt-2.5' : 'mt-4'} leading-[1.35] font-medium text-[#1F1A17]`}
                            >
                              {renderEditable(
                                `card:${col.id}:description`,
                                col.description,
                                FIELD_CHAR_LIMITS.cardDescription,
                                (p, f) => commitCardField(cols, idx, 'description', p, f)
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    />
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-4">
                        <div
                          className={`flex items-center justify-center rounded-[20px] ${
                            compactS8 ? 'h-[72px] w-[72px]' : 'h-24 w-24'
                          } ${
                            isA ? 'bg-[#2F6F6B]/12 text-[#2F6F6B]' : 'bg-[#B3261E]/12 text-[#B3261E]'
                          }`}
                        >
                          <ColIcon className={compactS8 ? 'h-12 w-12' : 'h-[72px] w-[72px]'} strokeWidth={1.75} />
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[24px] font-extrabold tracking-wide uppercase ${
                              isA ? 'text-[#2F6F6B]' : 'text-[#B3261E]'
                            }`}
                          >
                            {isA ? 'Định hướng A' : 'Định hướng B'}
                          </span>
                          {renderCardDragHandle(col.id, idx)}
                        </div>
                      </div>

                      <h3
                        className={`font-display ${compactS8 ? 'mt-3' : 'mt-6'} text-[44px] leading-[1.14] font-extrabold ${
                          isA ? 'text-[#2F6F6B]' : 'text-[#B3261E]'
                        }`}
                      >
                        {renderEditable(
                          `card:${col.id}:title`,
                          col.title,
                          FIELD_CHAR_LIMITS.cardTitle,
                          (p, f) => commitCardField(cols, idx, 'title', p, f)
                        )}
                      </h3>
                      <div
                        style={{ fontSize: bodyPx }}
                        className={`${compactS8 ? 'mt-3' : 'mt-5'} leading-[1.38] font-medium text-[#1F1A17]`}
                      >
                        {renderEditable(
                          `card:${col.id}:description`,
                          col.description,
                          FIELD_CHAR_LIMITS.cardDescription,
                          (p, f) => commitCardField(cols, idx, 'description', p, f)
                        )}
                      </div>
                    </>
                  )}
                </Reveal>
              </motion.div>
            );
          })}
        </div>
      </div>
    );

    return useIntegratedS8 ? s8Inner : wrapWithImageLayout(s8Inner);
  }

  // SLIDE 9 — Từ nhận thức đến hành động: 4 việc làm ngay (lưới 2×2 đều nhau, số thứ tự lớn, chữ >= 36px)
  if (slide === 9) {
    const cards = def.cards ?? [];
    const titlePx = getAdaptiveTitlePx(def.title, hasSideImageSplit);
    const compactS9 = hasBottomImageStrip || hasSideImageSplit;
    const stripePalette = ['bg-[#2F6F6B]', 'bg-[#C8963E]', 'bg-[#B3261E]', 'bg-[#1F1A17]'];
    const numPalette = ['text-[#2F6F6B]', 'text-[#9A6A16]', 'text-[#B3261E]', 'text-[#1F1A17]'];
    const badgeBgPalette = ['bg-[#2F6F6B]/12', 'bg-[#C8963E]/16', 'bg-[#B3261E]/12', 'bg-[#1F1A17]/10'];

    return wrapWithImageLayout(
      <div
        className={`relative flex h-full flex-col justify-between px-[80px] pt-[54px] pb-[84px] ${
          compactS9 ? 'gap-4' : 'gap-6'
        }`}
      >
        {/* Họa tiết góc phải dưới (hinh-hoa-sen cỡ nhỏ, không che chữ) */}
        <div className="pointer-events-none absolute right-8 bottom-14 z-0 opacity-[0.14]" aria-hidden="true">
          <Decor id="hinhHoaSen" color="#2F6F6B" className="w-[175px]" />
        </div>

        <div className="relative z-10 shrink-0">
          <RedSealStamp
            label={renderEditable(
              'sealLabel',
              def.sealLabel,
              FIELD_CHAR_LIMITS.sealLabel,
              (p, f) => commitField('sealLabel', p, f),
              { singleLine: true, allowFormat: false }
            )}
          />
          <h2
            style={{ fontSize: titlePx }}
            className="font-display mt-2.5 leading-[1.1] font-extrabold text-[#1F1A17]"
          >
            {renderEditable('title', def.title, FIELD_CHAR_LIMITS.title, (p, f) => commitField('title', p, f))}
          </h2>
          <BrushUnderline className="mt-2.5 w-96" draw={!reduceMotion && isProjector} />
          <DecorSpaceStrip id="dongSon2" color="#C8963E" className="mt-2.5 h-[30px] w-full shrink-0 opacity-65" />
        </div>

        <div
          className={`relative z-10 grid flex-1 items-stretch ${
            hasSideImageSplit ? 'grid-cols-1 gap-4' : 'grid-cols-2 gap-8'
          }`}
        >
          {cards.map((card, idx) => {
            const isCardSelected =
              isEditing && selectedElement?.kind === 'card' && selectedElement.cardId === card.id;
            const bodyPx = Math.max(36, getAdaptiveBodyPx(card.description));

            return (
              <Reveal
                key={card.id}
                effect={effects.revealEffect ?? 'zoom-pop'}
                disabled={reduceMotion}
                speed="medium"
                staggerIndex={0}
                staggerMs={staggerMs}
                visible={step >= idx + 1}
                dimWhenHidden={true}
                highlightIndex={idx + 1}
                activeHighlight={highlight}
                style={getCardStyle(card.id)}
                onClick={
                  isEditing
                    ? (e) => {
                        e.stopPropagation();
                        onSelectElement?.({ kind: 'card', cardId: card.id, cardIndex: idx, listKind: 'cards' });
                      }
                    : undefined
                }
                data-overflow-guard="true"
                className={`relative flex items-center overflow-hidden rounded-[24px] border border-[#C8963E]/60 bg-[#FBF8F1]/94 shadow-[0_14px_34px_rgba(31,26,23,0.08)] ${
                  hasSideImageSplit ? 'gap-5 py-4 pr-6 pl-8' : 'gap-7 py-7 pr-9 pl-11'
                } ${isCardSelected ? 'ring-4 ring-[#C8963E]' : ''}`}
              >
                {renderCardResizeHandles(card.id)}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 left-0 w-[10px] ${
                    stripePalette[idx % stripePalette.length]
                  }`}
                />

                <div
                  aria-hidden="true"
                  className={`flex shrink-0 items-center justify-center rounded-[22px] ${
                    hasSideImageSplit ? 'h-[88px] w-[88px]' : 'h-[124px] w-[124px]'
                  } ${badgeBgPalette[idx % badgeBgPalette.length]}`}
                >
                  <span
                    className={`font-display tabular-nums leading-none font-extrabold ${
                      hasSideImageSplit ? 'text-[48px]' : 'text-[68px]'
                    } ${numPalette[idx % numPalette.length]}`}
                  >
                    0{idx + 1}
                  </span>
                </div>

                <div className="relative z-10 flex min-w-0 flex-1 items-center justify-between gap-3">
                  <div
                    style={{ fontSize: bodyPx }}
                    className="flex-1 leading-[1.34] font-semibold text-[#1F1A17]"
                  >
                    {renderEditable(
                      `card:${card.id}:description`,
                      card.description,
                      FIELD_CHAR_LIMITS.cardDescription,
                      (p, f) => commitCardField(cards, idx, 'description', p, f)
                    )}
                  </div>
                  {renderCardDragHandle(card.id, idx)}
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    );
  }

  // SLIDE 10 — Cùng đồng hành (3 thẻ ngang bằng nhau + mau2-dai-duoi làm chân slide)
  if (slide === 10) {
    const cards = def.cards ?? [];
    const s10Icons = [Home, GraduationCap, Sparkles];
    const titlePx = getAdaptiveTitlePx(def.title, hasSideImageSplit);
    const compactS10 = hasBottomImageStrip || hasSideImageSplit;
    const accents: Array<'gold' | 'jade' | 'crimson'> = ['gold', 'jade', 'crimson'];

    return wrapWithImageLayout(
      <div
        className={`relative flex h-full flex-col justify-between px-[80px] pt-[56px] pb-[84px] ${
          compactS10 ? 'gap-4' : 'gap-6'
        }`}
      >
        <div className="relative z-10 shrink-0">
          <RedSealStamp
            label={renderEditable(
              'sealLabel',
              def.sealLabel,
              FIELD_CHAR_LIMITS.sealLabel,
              (p, f) => commitField('sealLabel', p, f),
              { singleLine: true, allowFormat: false }
            )}
          />
          <h2
            style={{ fontSize: titlePx }}
            className="font-display mt-2.5 leading-[1.08] font-extrabold text-[#1F1A17]"
          >
            {renderEditable('title', def.title, FIELD_CHAR_LIMITS.title, (p, f) => commitField('title', p, f))}
          </h2>
          <BrushUnderline className="mt-2.5 w-96" draw={!reduceMotion && isProjector} />
        </div>

        <div
          className={`relative z-10 grid flex-1 items-stretch ${
            hasSideImageSplit
              ? 'grid-cols-1 gap-4'
              : `gap-8 ${cards.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`
          }`}
        >
          {cards.map((card, idx) => {
            const accent = card.accent ?? accents[idx % accents.length];
            const stripeColor =
              accent === 'jade'
                ? 'bg-[#2F6F6B]'
                : accent === 'crimson'
                  ? 'bg-[#B3261E]'
                  : 'bg-[#C8963E]';
            const borderColor =
              accent === 'jade'
                ? 'border-[#2F6F6B]/60'
                : accent === 'crimson'
                  ? 'border-[#B3261E]/60'
                  : 'border-[#C8963E]/65';
            const titleColor =
              accent === 'jade'
                ? 'text-[#2F6F6B]'
                : accent === 'crimson'
                  ? 'text-[#B3261E]'
                  : 'text-[#855814]';
            const iconBox =
              accent === 'jade'
                ? 'bg-[#2F6F6B]/12 text-[#2F6F6B]'
                : accent === 'crimson'
                  ? 'bg-[#B3261E]/12 text-[#B3261E]'
                  : 'bg-[#C8963E]/16 text-[#855814]';
            const CardIcon = s10Icons[idx % s10Icons.length];
            const bodyPx = Math.max(36, getAdaptiveBodyPx(card.description));
            const isCardSelected =
              isEditing && selectedElement?.kind === 'card' && selectedElement.cardId === card.id;

            return (
              <Reveal
                key={card.id}
                effect={effects.revealEffect ?? 'stagger'}
                disabled={reduceMotion}
                speed="medium"
                staggerIndex={0}
                staggerMs={staggerMs}
                visible={step >= idx + 1}
                dimWhenHidden={true}
                highlightIndex={idx + 1}
                activeHighlight={highlight}
                style={getCardStyle(card.id)}
                onClick={
                  isEditing
                    ? (e) => {
                        e.stopPropagation();
                        onSelectElement?.({ kind: 'card', cardId: card.id, cardIndex: idx, listKind: 'cards' });
                      }
                    : undefined
                }
                data-overflow-guard="true"
                className={`relative flex overflow-hidden rounded-[24px] border bg-[#FBF8F1]/94 shadow-[0_14px_34px_rgba(31,26,23,0.08)] ${
                  hasSideImageSplit
                    ? 'flex-row items-center gap-6 py-4 pr-7 pl-9'
                    : compactS10
                      ? 'flex-col justify-between py-5 pr-7 pl-10'
                      : 'flex-col justify-between py-8 pr-8 pl-11'
                } ${borderColor} ${isCardSelected ? 'ring-4 ring-[#C8963E]' : ''}`}
              >
                {renderCardResizeHandles(card.id)}
                <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 left-0 w-[10px] ${stripeColor}`} />
                <span
                  aria-hidden="true"
                  className={`pointer-events-none font-display tabular-nums absolute right-6 leading-none font-extrabold text-[#1F1A17]/[0.06] ${
                    compactS10 ? 'top-2 text-[84px]' : 'top-4 text-[118px]'
                  }`}
                >
                  0{idx + 1}
                </span>

                <div className={`flex items-center justify-between gap-2 ${hasSideImageSplit ? 'shrink-0' : ''}`}>
                  <div
                    className={`flex items-center justify-center rounded-[20px] ${iconBox} ${
                      compactS10 ? 'h-[72px] w-[72px]' : 'h-24 w-24'
                    }`}
                  >
                    <CardIcon className={compactS10 ? 'h-12 w-12' : 'h-[64px] w-[64px]'} strokeWidth={1.75} />
                  </div>
                  {!hasSideImageSplit && renderCardDragHandle(card.id, idx)}
                </div>

                <div className={`flex flex-1 flex-col justify-center ${compactS10 ? 'py-1' : 'my-auto py-4'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className={`font-display text-[44px] leading-[1.15] font-extrabold ${titleColor}`}>
                      {renderEditable(
                        `card:${card.id}:title`,
                        card.title,
                        FIELD_CHAR_LIMITS.cardTitle,
                        (p, f) => commitCardField(cards, idx, 'title', p, f)
                      )}
                    </h3>
                    {hasSideImageSplit && renderCardDragHandle(card.id, idx)}
                  </div>
                  <div
                    style={{ fontSize: bodyPx }}
                    className={`${compactS10 ? 'mt-3' : 'mt-5'} leading-[1.38] font-medium text-[#1F1A17]`}
                  >
                    {renderEditable(
                      `card:${card.id}:description`,
                      card.description,
                      FIELD_CHAR_LIMITS.cardDescription,
                      (p, f) => commitCardField(cards, idx, 'description', p, f)
                    )}
                  </div>
                </div>

                {!compactS10 && <div className="h-1" />}
              </Reveal>
            );
          })}
        </div>

        <Decor
          id="mau2DaiDuoi"
          className="relative z-10 h-[56px] self-center shrink-0 opacity-90"
        />
      </div>
    );
  }

  // SLIDE 11 — Kết quả Khảo sát 2: Cam kết hành động (CHỈ hiển thị biểu đồ & tổng kết, KHÔNG có QR)
  if (slide === 11) {
    const r2Visible = filterVisibleResponses(
      responses,
      2,
      live.rehearsalMode,
      live.round2ClearedAt
    );
    const r2Agg = aggregateRound2(r2Visible);
    const r2Sorted = sortChartDataDesc(r2Agg.actions);
    const animateCharts = isProjector && Boolean(effects.chartGrow) && !reduceMotion;
    const titlePx = getAdaptiveTitlePx(def.title, hasSideImageSplit);
    const chartTitle = def.chartTitle11 ?? 'Cam kết hành động tuần này';
    const commitPrefix = def.commitSummaryPrefix11 ?? 'Cả lớp cùng cam kết';
    const summaryText =
      def.bottomLine?.trim() ||
      (r2Agg.totalRespondents > 0
        ? `${commitPrefix}: ${r2Agg.totalActionsCommitted} lượt cam kết hành động từ ${r2Agg.totalRespondents}/${live.classSize} bạn.`
        : `${commitPrefix}: Số liệu cam kết tuần này của lớp sẽ cập nhật tại đây.`);

    return wrapWithImageLayout(
      <div className="flex h-full flex-col justify-between gap-3 px-[68px] pt-[46px] pb-[78px]">
        <div className="flex shrink-0 items-center justify-between gap-6">
          <div>
            <RedSealStamp
              label={renderEditable(
                'sealLabel',
                def.sealLabel,
                FIELD_CHAR_LIMITS.sealLabel,
                (p, f) => commitField('sealLabel', p, f),
                { singleLine: true, allowFormat: false }
              )}
            />
            <h2
              style={{ fontSize: titlePx }}
              className="font-display mt-1.5 leading-[1.08] font-extrabold text-[#1F1A17]"
            >
              {renderEditable('title', def.title, FIELD_CHAR_LIMITS.title, (p, f) => commitField('title', p, f))}
            </h2>
          </div>

          <div className="tabular-nums shrink-0 rounded-[20px] bg-[#B3261E] px-7 py-3.5 text-[32px] font-bold text-[#F6EEDC] shadow-md">
            Đã có {r2Agg.totalRespondents} bạn cam kết
          </div>
        </div>

        <DecorSpaceStrip id="dongSon4" color="#C8963E" className="h-[26px] w-full shrink-0 opacity-55" />

        {isViewer && r2Agg.totalRespondents === 0 ? (
          <div
            data-testid="viewer-empty-results-r2"
            className="flex flex-1 flex-col items-center justify-center rounded-[24px] border-2 border-dashed border-[#C8963E]/60 bg-[#FBF8F1]/90 px-10 text-center"
          >
            <p className="font-display text-[54px] font-extrabold text-[#1F1A17]">
              Chưa có kết quả
            </p>
            <p className="mt-3 text-[28px] font-medium text-[#1F1A17]/70">
              Cam kết hành động tuần này sẽ hiển thị tại đây sau khi lớp tham gia khảo sát.
            </p>
          </div>
        ) : (
          <Reveal
            effect="float-in"
            disabled={reduceMotion}
            speed="medium"
            visible={step >= 1}
            dimWhenHidden={true}
            highlightIndex={1}
            activeHighlight={highlight}
            className="min-h-0 flex-1"
          >
            <HorizontalResultChart
              title={chartTitle}
              titleNode={renderEditable(
                'chartTitle11',
                chartTitle,
                FIELD_CHAR_LIMITS.chartTitle,
                (p, f) => commitField('chartTitle11', p, f),
                { singleLine: true }
              )}
              data={r2Sorted}
              titleFontSize={42}
              fontSize={hasSideImageSplit ? 28 : 32}
              numberFontSize={hasSideImageSplit ? 30 : 36}
              animate={animateCharts}
              visible={step >= 1}
              staggerMs={staggerMs}
              equalHeightRows
              showCommitmentLabel
            />
          </Reveal>
        )}

        <Reveal
          effect="float-in"
          disabled={reduceMotion}
          speed="medium"
          visible={isViewer && r2Agg.totalRespondents === 0 ? true : step >= 2}
          dimWhenHidden={!(isViewer && r2Agg.totalRespondents === 0)}
          highlightIndex={2}
          activeHighlight={highlight}
          className="shrink-0"
        >
          <div className="flex items-center justify-between gap-4 rounded-[24px] border border-[#C8963E]/65 bg-[#2F6F6B] px-8 py-4 text-[30px] leading-snug font-bold text-[#F6EEDC] shadow-md">
            <span>
              {isViewer && r2Agg.totalRespondents === 0
                ? 'Chưa có cam kết hành động.'
                : summaryText}
            </span>
          </div>
        </Reveal>
      </div>
    );
  }

  // SLIDE 12 — Ý nghĩa thuyết trình & Kết thúc (1: Ý nghĩa, 2: Thông điệp, 3-5: 3 từ khóa, bước 5 kèm Nguồn ảnh)
  const cards11 = def.cards ?? [];
  const credits = collectImageCredits(assets, ALLOWED_ASSET_SLOTS);
  const messageStep = Math.max(2, cards11.length + 1);
  const lastStep11 = messageStep + 3;
  const titlePx11 = getAdaptiveTitlePx(def.title);

  return wrapWithImageLayout(
    <div className="relative flex h-full flex-col justify-between gap-4 px-[80px] pt-[56px] pb-[84px] text-[#F6EEDC]">
      {/* Trống đồng vàng đồng cỡ vừa góc phải nền tối */}
      <motion.div
        variants={{
          initial: (c?: SlideTransitionCustom) =>
            c && !c.reduceMotion && c.effect === 'return-drum' && c.dir === 1
              ? { scale: 0.78, opacity: 0 }
              : { scale: 1, opacity: 0.12 },
          animate: (c?: SlideTransitionCustom) => ({
            scale: 1,
            opacity: 0.12,
            transition:
              c && !c.reduceMotion && c.effect === 'return-drum' && c.dir === 1
                ? { delay: 0.14, duration: 0.45, ease: MORPH_EASE }
                : { duration: 0.2 }
          }),
          exit: (c?: SlideTransitionCustom) =>
            c && !c.reduceMotion && c.effect === 'return-drum' && c.dir === -1
              ? { scale: 0.78, opacity: 0, transition: { duration: 0.32, ease: MORPH_EASE } }
              : { scale: 1, opacity: 0 }
        }}
        className="pointer-events-none absolute -top-16 -right-16 z-0"
        aria-hidden="true"
      >
        <BronzeDrumHero className="h-[380px] w-[380px]" spin={false} />
      </motion.div>

      <motion.div
        variants={{
          initial: (c?: SlideTransitionCustom) =>
            c && !c.reduceMotion && c.effect === 'return-drum' && c.dir === 1
              ? { opacity: 0, y: 14 }
              : { opacity: 1, y: 0 },
          animate: (c?: SlideTransitionCustom) => ({
            opacity: 1,
            y: 0,
            transition:
              c && !c.reduceMotion && c.effect === 'return-drum' && c.dir === 1
                ? { delay: 0.2, duration: 0.38, ease: MORPH_EASE }
                : { duration: 0.2 }
          }),
          exit: { opacity: 0, transition: { duration: 0.25 } }
        }}
        className="relative z-10 shrink-0"
      >
        <RedSealStamp
          dark
          label={renderEditable(
            'sealLabel',
            def.sealLabel,
            FIELD_CHAR_LIMITS.sealLabel,
            (p, f) => commitField('sealLabel', p, f),
            { dark: true, singleLine: true, allowFormat: false }
          )}
        />
        <h2
          style={{ fontSize: titlePx11 }}
          className="font-display mt-3 leading-[1.1] font-extrabold text-[#F6EEDC]"
        >
          {renderEditable(
            'title',
            def.title,
            FIELD_CHAR_LIMITS.title,
            (p, f) => commitField('title', p, f),
            { dark: true }
          )}
        </h2>
      </motion.div>

      <div className="relative z-10 grid flex-1 grid-cols-12 items-stretch gap-9">
        <div className="col-span-6 flex flex-col justify-center gap-6">
          {cards11.map((card, idx) => {
            const isCardSelected =
              isEditing && selectedElement?.kind === 'card' && selectedElement.cardId === card.id;
            const bodyPx = getAdaptiveBodyPx(card.description);
            return (
              <Reveal
                key={card.id}
                effect={effects.revealEffect ?? 'stagger'}
                disabled={reduceMotion}
                speed="medium"
                staggerIndex={0}
                staggerMs={staggerMs}
                visible={step >= idx + 1}
                dimWhenHidden={true}
                highlightIndex={idx + 1}
                activeHighlight={highlight}
                style={getCardStyle(card.id)}
                onClick={
                  isEditing
                    ? (e) => {
                        e.stopPropagation();
                        onSelectElement?.({ kind: 'card', cardId: card.id, cardIndex: idx, listKind: 'cards' });
                      }
                    : undefined
                }
                className={`relative flex flex-1 flex-col justify-center overflow-hidden rounded-[24px] border border-[#C8963E]/55 bg-[#2A231F]/92 py-7 pr-9 pl-11 shadow-[0_14px_34px_rgba(0,0,0,0.28)] ${
                  isCardSelected ? 'ring-4 ring-[#C8963E]' : ''
                }`}
              >
                {renderCardResizeHandles(card.id)}
                <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 w-[10px] bg-[#2F6F6B]" />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-20 w-20 items-center justify-center rounded-[20px] bg-[#2F6F6B]/25 text-[#58B5AE]">
                    <Compass className="h-[64px] w-[64px]" strokeWidth={1.75} />
                  </div>
                  {renderCardDragHandle(card.id, idx)}
                </div>
                <h3 className="font-display mt-5 text-[46px] leading-[1.15] font-extrabold text-[#E3B462]">
                  {renderEditable(
                    `card:${card.id}:title`,
                    card.title,
                    FIELD_CHAR_LIMITS.cardTitle,
                    (p, f) => commitCardField(cards11, idx, 'title', p, f),
                    { dark: true }
                  )}
                </h3>
                <div
                  style={{ fontSize: bodyPx }}
                  className="mt-4 leading-[1.42] font-medium text-[#F6EEDC]/95"
                >
                  {renderEditable(
                    `card:${card.id}:description`,
                    card.description,
                    FIELD_CHAR_LIMITS.cardDescription,
                    (p, f) => commitCardField(cards11, idx, 'description', p, f),
                    { dark: true }
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>

        <Reveal
          effect="float-in"
          disabled={reduceMotion}
          speed="medium"
          staggerIndex={0}
          staggerMs={staggerMs}
          visible={step >= messageStep}
          dimWhenHidden={true}
          highlightIndex={messageStep}
          activeHighlight={highlight}
          className="col-span-6 flex"
        >
          <div className="relative flex w-full flex-col justify-center rounded-[24px] border-2 border-[#C8963E]/65 bg-gradient-to-br from-[#2F6F6B]/30 via-[#2A231F]/95 to-[#2A231F] px-11 py-9 shadow-[0_18px_40px_rgba(0,0,0,0.3)]">
            <span
              aria-hidden="true"
              className="pointer-events-none font-display absolute top-4 left-7 text-[110px] leading-none text-[#C8963E]/40"
            >
              “
            </span>
            <span
              aria-hidden="true"
              className="pointer-events-none font-display absolute right-8 bottom-0 text-[110px] leading-none text-[#C8963E]/40"
            >
              ”
            </span>
            <div className="relative z-10 inline-block self-start text-[26px] font-extrabold tracking-widest uppercase text-[#E3B462]">
              <Reveal
                effect="underline-sweep"
                underlineColor="#C8963E"
                disabled={reduceMotion}
                speed="medium"
                visible={step >= messageStep}
              >
                {renderEditable(
                  'bottomStripLabel',
                  def.bottomStripLabel ?? 'Thông điệp',
                  FIELD_CHAR_LIMITS.title,
                  (p, f) => commitField('bottomStripLabel', p, f),
                  { dark: true, singleLine: true }
                )}
              </Reveal>
            </div>
            <h3 className="font-display relative z-10 mt-6 text-[52px] leading-[1.28] font-bold italic text-[#F6EEDC]">
              {renderEditable(
                'bottomLine',
                def.bottomLine ?? '',
                FIELD_CHAR_LIMITS.bottomLine,
                (p, f) => commitField('bottomLine', p, f),
                { dark: true }
              )}
            </h3>
          </div>
        </Reveal>
      </div>

      {/* Dải 3 từ khóa (từng bước) + tem giấy dó & Nguồn ảnh/họa tiết (hiện cùng bước cuối) */}
      <div className="relative z-10 flex shrink-0 flex-col gap-3">
        <div className="grid grid-cols-3 gap-6">
          {['Bản lĩnh', 'Đối thoại', 'Bản sắc'].map((kw, kIdx) => {
            const kwStep = messageStep + 1 + kIdx;
            return (
              <Reveal
                key={kw}
                effect="zoom-pop"
                disabled={reduceMotion}
                speed="medium"
                staggerIndex={0}
                visible={step >= kwStep}
                dimWhenHidden={true}
                highlightIndex={kwStep}
                activeHighlight={highlight}
                className="rounded-[20px] border border-[#C8963E]/50 bg-[#2A231F]/85 py-3 text-center font-display text-[32px] font-extrabold tracking-wide text-[#E3B462]"
              >
                0{kIdx + 1} · {kw}
              </Reveal>
            );
          })}
        </div>

        <Reveal
          effect="float-in"
          disabled={reduceMotion}
          speed="medium"
          staggerIndex={0}
          visible={step >= lastStep11}
          dimWhenHidden={true}
          className="flex flex-col gap-2"
        >
          <Decor
            id="mau2DaiDuoi"
            darkStamp
            className="h-[58px] self-center shrink-0"
          />

          <div className="border-t border-[#F6EEDC]/20 pt-2.5 text-[24px] leading-snug text-[#F6EEDC]/90">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-bold text-[#E3B462]">Nguồn ảnh/họa tiết:</span>
              <span>{DECOR_ATTRIBUTION_CREDITS.join(' · ')}</span>
              {credits.map((c) => (
                <span key={c.slotId}>· {c.caption}</span>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
};

export const SlideCanvas: React.FC<SlideCanvasProps> = React.memo(
  ({
    live,
    overrides,
    responses,
    assets,
    viewerRole,
    viewerStepByStep = false,
    viewerStaticPreview = false,
    editMode = false,
    showGrid = false,
    selectedImageSlot,
    selectedElement,
    onSelectImageSlot,
    onSelectElement,
    onUpdateOverride,
    onSaveAssetOverride,
    onUpdateCaptionOverride,
    onUpdateTransformOverride,
    onDeleteAssetOverride
  }) => {
    const prefersReduced = useReducedMotion();
    const [snapGuides, setSnapGuides] = useState<{ xPct: number | null; yPct: number | null }>({
      xPct: null,
      yPct: null
    });
    const [overflowAlert, setOverflowAlert] = useState<string | null>(null);
    const stageContentRef = useRef<HTMLDivElement>(null);
    const baseDef = SLIDES[live.slide - 1] ?? SLIDES[0];
    const slidePatch = overrides?.slides?.[baseDef.number];
    const def = mergeSlideWithOverride(baseDef, slidePatch);

    const isEditing = Boolean(editMode && viewerRole === 'console');
    const isDisabled = Boolean(def.effects?.disabled);
    const reduceMotion = Boolean(prefersReduced || isDisabled || isEditing);

    const transitionStateRef = useRef<{
      from: number;
      to: number;
      dir: 1 | -1;
      skipS1Intro: boolean;
      seq: number;
    }>({
      from: live.slide,
      to: live.slide,
      dir: 1,
      skipS1Intro: false,
      seq: 0
    });

    if (transitionStateRef.current.to !== live.slide) {
      const prev = transitionStateRef.current.to;
      transitionStateRef.current = {
        from: prev,
        to: live.slide,
        dir: live.slide >= prev ? 1 : -1,
        skipS1Intro: live.slide === 1 && prev > 1,
        seq: transitionStateRef.current.seq + 1
      };
    }

    const { from: fromSlide, to: toSlide, dir: direction, skipS1Intro, seq: transitionSeq } =
      transitionStateRef.current;

    useLayoutEffect(() => {
      const checkOverflow = () => {
        const root = stageContentRef.current;
        if (!root) {
          setOverflowAlert(null);
          return;
        }
        const rootOverflow =
          root.scrollHeight > root.clientHeight + 8 || root.scrollWidth > root.clientWidth + 8;
        let cardOverflow = false;
        const guarded = root.querySelectorAll<HTMLElement>('[data-overflow-guard="true"]');
        guarded.forEach((el) => {
          if (el.scrollHeight > el.clientHeight + 6 || el.scrollWidth > el.clientWidth + 6) {
            cardOverflow = true;
          }
        });
        if (rootOverflow || cardOverflow) {
          setOverflowAlert(
            'Cảnh báo tràn khung: chữ đã chạm ngưỡng tối thiểu chuẩn (72/34px) — hãy rút gọn chữ hoặc đổi bố cục ảnh.'
          );
        } else {
          setOverflowAlert(null);
        }
      };
      const raf = requestAnimationFrame(checkOverflow);
      const timer = window.setTimeout(checkOverflow, 180);
      return () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(timer);
      };
    }, [live.slide, live.step, def, assets, isEditing]);

    useEffect(() => {
      preloadPresentationFonts();
    }, []);

    useEffect(() => {
      preloadSlideImages(assets);
    }, [assets]);

    useEffect(() => {
      preloadImageUrls([
        ...getDecorUrlsForSlide(live.slide),
        ...getDecorUrlsForSlide(live.slide + 1),
        ...getDecorUrlsForSlide(live.slide - 1)
      ]);
      const nextDef = SLIDES[live.slide];
      if (nextDef) {
        const nextLayout = resolveEffectiveImageLayout(nextDef, overrides?.slides?.[nextDef.number], assets);
        preloadSpecificSlideAssets([...nextLayout.activeSlots, ...nextLayout.vaultSlots], assets);
      }
    }, [live.slide, overrides, assets]);

    const isDarkSlide = live.slide === 4 || live.slide === 12;
    const tone: 'paper' | 'jade' | 'dusk' | 'dark' = isDarkSlide
      ? 'dark'
      : live.slide === 6
        ? 'jade'
        : live.slide === 7
          ? 'dusk'
          : 'paper';

    const idPrefix = viewerRole === 'projector' ? 'proj' : undefined;
    const pairTransition = getSlidePairTransition(fromSlide, toSlide);
    const activeEffect: PairTransitionEffectId = reduceMotion ? 'fade-through' : pairTransition.effect;
    const activeDurationSec = reduceMotion
      ? MOTION_TOKENS.duration.reduced
      : Math.min(0.7, pairTransition.durationMs / 1000);

    const transitionCustom: SlideTransitionCustom = {
      dir: direction,
      effect: activeEffect,
      durationSec: activeDurationSec,
      reduceMotion
    };

    const slideVariants = {
      initial: (c: SlideTransitionCustom) => {
        if (c.reduceMotion) return { opacity: 0 };
        switch (c.effect) {
          case 'push-horizontal':
            return { x: c.dir * 320, opacity: 0 };
          case 'return-drum':
            return c.dir === 1 ? { opacity: 0 } : { scale: 0.94, opacity: 0 };
          case 'drum-ripple':
          case 'open-light':
          case 'tone-morph':
          case 'merge-columns':
          case 'fade-through':
          default:
            return { opacity: 0 };
        }
      },
      animate: (c: SlideTransitionCustom) => {
        if (c.reduceMotion) {
          return {
            opacity: 1,
            x: 0,
            scale: 1,
            transition: { duration: MOTION_TOKENS.duration.reduced }
          };
        }
        const delay =
          c.effect === 'drum-ripple' && c.dir === 1
            ? 0.22
            : c.effect === 'open-light' && c.dir === 1
              ? 0.14
              : c.effect === 'return-drum' && c.dir === -1
                ? 0.12
                : 0;
        const dur =
          c.effect === 'tone-morph'
            ? 0.3
            : Math.max(0.22, c.durationSec - delay);
        return {
          opacity: 1,
          x: 0,
          scale: 1,
          transition: { duration: dur, delay, ease: MORPH_EASE }
        };
      },
      exit: (c: SlideTransitionCustom) => {
        if (c.reduceMotion) {
          return { opacity: 0, transition: { duration: MOTION_TOKENS.duration.reduced } };
        }
        switch (c.effect) {
          case 'push-horizontal':
            return {
              x: -c.dir * 320,
              opacity: 0,
              transition: { duration: Math.min(0.48, c.durationSec), ease: MORPH_EASE }
            };
          case 'drum-ripple':
            return {
              opacity: 0,
              transition: {
                duration: 0.36,
                delay: c.dir === 1 ? 0.12 : 0,
                ease: MORPH_EASE
              }
            };
          case 'open-light':
            return {
              opacity: 0,
              transition: { duration: 0.36, ease: MORPH_EASE }
            };
          case 'tone-morph':
            return {
              opacity: 0,
              transition: { duration: 0.3, ease: MORPH_EASE }
            };
          case 'merge-columns':
            return {
              opacity: 0,
              transition: { duration: 0.36, delay: 0.04, ease: MORPH_EASE }
            };
          case 'return-drum':
            return c.dir === 1
              ? { scale: 0.88, opacity: 0, transition: { duration: 0.42, ease: MORPH_EASE } }
              : { opacity: 0, transition: { duration: 0.36, ease: MORPH_EASE } };
          case 'fade-through':
          default:
            return {
              opacity: 0,
              transition: { duration: 0.26, ease: MORPH_EASE }
            };
        }
      }
    };

    const sharedInnerProps = {
      def,
      slidePatch,
      live,
      responses,
      assets,
      viewerStepByStep,
      isEditing,
      selectedImageSlot,
      selectedElement,
      onSelectImageSlot,
      onSelectElement,
      onUpdateOverride,
      onSaveAssetOverride,
      onUpdateCaptionOverride,
      onUpdateTransformOverride,
      onDeleteAssetOverride,
      onSnapGuideChange: setSnapGuides,
      skipHeavyIntro: skipS1Intro,
      activePairEffect: activeEffect
    };

    const fallbackStatic = (
      <div className="relative z-10 h-full w-full">
        <SlideContentInner {...sharedInnerProps} viewerRole={viewerRole} />
      </div>
    );

    return (
      <div
        onClick={() => {
          if (isEditing) {
            if (selectedImageSlot) onSelectImageSlot?.(null);
            if (selectedElement) onSelectElement?.(null);
          }
        }}
        className={`relative h-full w-full overflow-hidden transition-colors duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          isDarkSlide ? 'bg-[#1F1A17] text-[#F6EEDC]' : 'bg-[#F6EEDC] text-[#1F1A17]'
        }`}
      >
        <PaperGrainAndVignette dark={isDarkSlide} tone={tone} showCornerMotif={false} />

        <ParallaxLayer
          enabled={Boolean(def.effects?.parallax && !reduceMotion && viewerRole === 'projector')}
          triggerKey={live.slide + (live.step || 0) * 0.5}
          depthX={7}
          depthY={5}
          className="pointer-events-none absolute inset-0"
        >
          {live.slide !== 1 && live.slide !== 3 && live.slide !== 8 && live.slide !== 10 && live.slide !== 12 && (
            <WaterWaveFooter dark={isDarkSlide} />
          )}
        </ParallaxLayer>

        {/* Creative circular morph overlays for drum-ripple (S1↔S2), open-light (S5↔S6), return-drum (S10↔S11) */}
        {viewerRole === 'projector' && !reduceMotion && transitionSeq > 0 && (
          <div className="pointer-events-none absolute inset-0 z-[15] overflow-hidden" aria-hidden="true">
            {activeEffect === 'drum-ripple' && (
              <motion.div
                key={`ripple-${transitionSeq}`}
                initial={
                  direction === 1
                    ? { scale: 0.04, opacity: 0.95 }
                    : { scale: 1, opacity: 0.78 }
                }
                animate={
                  direction === 1
                    ? { scale: [0.04, 1, 1], opacity: [0.95, 0.92, 0] }
                    : { scale: 0.04, opacity: 0 }
                }
                transition={
                  direction === 1
                    ? { duration: 0.68, times: [0, 0.62, 1], ease: MORPH_EASE }
                    : { duration: 0.62, ease: MORPH_EASE }
                }
                style={{
                  left: 1575,
                  top: 600,
                  width: 3200,
                  height: 3200,
                  marginLeft: -1600,
                  marginTop: -1600,
                  willChange: 'transform, opacity'
                }}
                className="absolute rounded-full border-[6px] border-[#C8963E]/55 bg-[#F6EEDC]"
              />
            )}

            {activeEffect === 'open-light' && (
              <motion.div
                key={`openlight-${transitionSeq}`}
                initial={
                  direction === 1
                    ? { scale: 0.04, opacity: 0.92 }
                    : { scale: 1, opacity: 0.78 }
                }
                animate={
                  direction === 1
                    ? { scale: [0.04, 1, 1], opacity: [0.92, 0.85, 0] }
                    : { scale: 0.04, opacity: 0 }
                }
                transition={
                  direction === 1
                    ? { duration: 0.64, times: [0, 0.6, 1], ease: MORPH_EASE }
                    : { duration: 0.58, ease: MORPH_EASE }
                }
                style={{
                  left: 0,
                  top: 1080,
                  width: 4600,
                  height: 4600,
                  marginLeft: -2300,
                  marginTop: -2300,
                  background:
                    'radial-gradient(circle, rgba(227,239,237,0.92) 0%, rgba(47,111,107,0.22) 55%, rgba(246,238,220,0.88) 100%)',
                  willChange: 'transform, opacity'
                }}
                className="absolute rounded-full"
              />
            )}

            {activeEffect === 'return-drum' && (
              <motion.div
                key={`returndrum-${transitionSeq}`}
                initial={
                  direction === 1
                    ? { scale: 1, opacity: 0.88 }
                    : { scale: 0.04, opacity: 0.85 }
                }
                animate={
                  direction === 1
                    ? { scale: 0.04, opacity: 0 }
                    : { scale: 1, opacity: 0 }
                }
                transition={{ duration: 0.58, ease: MORPH_EASE }}
                style={{
                  left: 960,
                  top: 540,
                  width: 2300,
                  height: 2300,
                  marginLeft: -1150,
                  marginTop: -1150,
                  willChange: 'transform, opacity'
                }}
                className="absolute rounded-full border-[6px] border-[#C8963E]/60 bg-[#F6EEDC]/30"
              />
            )}
          </div>
        )}

        <SlideAnimationSafetyBoundary fallback={fallbackStatic}>
          {viewerRole === 'console' ? (
            <div ref={stageContentRef} className="relative z-10 h-full w-full">
              <SlideContentInner {...sharedInnerProps} viewerRole="console" />
            </div>
          ) : viewerRole === 'viewer' ? (
            viewerStaticPreview || prefersReduced ? (
              <div
                ref={stageContentRef}
                key={live.slide}
                className="relative z-10 h-full w-full"
              >
                <SlideContentInner
                  {...sharedInnerProps}
                  viewerRole="viewer"
                  isEditing={false}
                />
              </div>
            ) : (
              <AnimatePresence initial={false}>
                <motion.div
                  ref={stageContentRef}
                  key={live.slide}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { duration: 0.25, ease: MORPH_EASE } }}
                  exit={{ opacity: 0, transition: { duration: 0.25, ease: MORPH_EASE } }}
                  style={{ willChange: 'opacity' }}
                  className="absolute inset-0 z-10 h-full w-full"
                >
                  <SlideContentInner
                    {...sharedInnerProps}
                    viewerRole="viewer"
                    isEditing={false}
                  />
                </motion.div>
              </AnimatePresence>
            )
          ) : (
            <LayoutGroup id="projector-morph-group">
              {reduceMotion ? (
                <div
                  ref={stageContentRef}
                  key={live.slide}
                  className="animate-reduced-fade relative z-10 h-full w-full"
                >
                  <SlideContentInner
                    {...sharedInnerProps}
                    viewerRole="projector"
                    isEditing={false}
                    idPrefix={idPrefix}
                  />
                </div>
              ) : (
                <AnimatePresence initial={false} custom={transitionCustom}>
                  <motion.div
                    ref={stageContentRef}
                    key={live.slide}
                    custom={transitionCustom}
                    variants={slideVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    style={{ willChange: 'transform, opacity' }}
                    className="absolute inset-0 z-10 h-full w-full"
                  >
                    <SlideContentInner
                      {...sharedInnerProps}
                      viewerRole="projector"
                      isEditing={false}
                      idPrefix={idPrefix}
                    />
                  </motion.div>
                </AnimatePresence>
              )}

              <FivePartTracker
                activePart={def.partIndex}
                dark={isDarkSlide}
                idPrefix={idPrefix}
                isCover={live.slide === 1}
                skipCoverIntro={skipS1Intro}
                isProjector={true}
              />
            </LayoutGroup>
          )}
        </SlideAnimationSafetyBoundary>

        {(viewerRole === 'console' || viewerRole === 'viewer') && (
          <FivePartTracker
            activePart={def.partIndex}
            dark={isDarkSlide}
            isCover={live.slide === 1}
          />
        )}

        {(isEditing || viewerRole === 'console') && overflowAlert && (
          <div
            role="alert"
            className="pointer-events-none absolute top-4 right-6 z-50 flex max-w-[780px] items-center gap-3 rounded-2xl border-2 border-[#B3261E] bg-[#FFF4F2]/95 px-5 py-2.5 text-[24px] font-bold text-[#8E1B14] shadow-xl"
          >
            <AlertTriangle className="h-7 w-7 shrink-0 text-[#B3261E]" strokeWidth={2.2} />
            <span>{overflowAlert}</span>
          </div>
        )}

        {/* Editor Safe Area (5% margin) + Faint Grid Overlay */}
        {isEditing && showGrid && (
          <div className="pointer-events-none absolute inset-0 z-30" aria-hidden="true">
            <div className="absolute inset-x-[96px] inset-y-[54px] border-2 border-dashed border-[#2F6F6B]/55">
              <span className="absolute right-2 bottom-1 rounded bg-[#2F6F6B]/85 px-2 py-0.5 text-[16px] font-bold text-white">
                Khung an toàn máy chiếu (5%)
              </span>
            </div>
            <div className="absolute top-0 bottom-0 left-1/3 border-l border-[#C8963E]/25" />
            <div className="absolute top-0 bottom-0 left-2/3 border-l border-[#C8963E]/25" />
            <div className="absolute top-0 bottom-0 left-1/2 border-l border-dashed border-[#B3261E]/30" />
            <div className="absolute top-1/2 right-0 left-0 border-t border-dashed border-[#B3261E]/30" />
          </div>
        )}

        {/* Dynamic Snap Alignment Guides when dragging cards/image frames */}
        {isEditing && (snapGuides.xPct !== null || snapGuides.yPct !== null) && (
          <div className="pointer-events-none absolute inset-0 z-40" aria-hidden="true">
            {snapGuides.xPct !== null && (
              <div className="absolute top-0 bottom-0 left-1/2 border-l-2 border-dashed border-[#B3261E]" />
            )}
            {snapGuides.yPct !== null && (
              <div className="absolute top-1/2 right-0 left-0 border-t-2 border-dashed border-[#B3261E]" />
            )}
          </div>
        )}
      </div>
    );
  }
);
SlideCanvas.displayName = 'SlideCanvas';
