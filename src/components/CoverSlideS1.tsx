import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { BronzeDrumHero, Decor } from './Decor';
import { ParallaxLayer } from './Reveal';
import { DECOR_FILES } from '../content/decor';
import { MOTION_TOKENS } from '../styles/motionTokens';
import { decodeImageWithTimeout } from '../utils/preloadAssets';
import type {
  FormattedFieldValue,
  ImageAssetRecord,
  ImageLayoutPresetId,
  ImageTransform,
  SelectedEditorElement,
  SharedAssetSlotId,
  SlideDefinition,
  SlideOverridePatch
} from '../types/survey';

const COVER_EASE = MOTION_TOKENS.ease;

interface CoverParticle {
  id: number;
  leftPct: number;
  topPct: number;
  size: number;
  kind: 'gold' | 'lotus';
  dx: number;
  dy: number;
  dur: number;
  delay: number;
  opacity: number;
}

/** 14 đốm sáng nhỏ (vàng đồng / cánh sen) trôi chậm từ dưới lên và mờ dần ở đỉnh */
const COVER_PARTICLES: CoverParticle[] = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  leftPct: 6 + ((i * 6.4) % 86),
  topPct: 82 + ((i * 3.7) % 16),
  size: i % 3 === 0 ? 9 : i % 3 === 1 ? 7 : 5,
  kind: i % 2 === 0 ? 'gold' : 'lotus',
  dx: (i % 2 === 0 ? 1 : -1) * (12 + ((i * 7) % 18)),
  dy: -(660 + ((i * 43) % 240)),
  dur: 14 + (i % 5) * 2.4,
  delay: -((i * 1.35) % 14),
  opacity: i % 3 === 0 ? 0.56 : 0.44
}));

/** Static pixel-to-geometric-fret transition grid on left edge */
const PIXEL_GRID_POINTS: Array<{ x: number; y: number; size: number; op: number; diamond?: boolean }> = [
  { x: 56, y: 120, size: 12, op: 0.14 },
  { x: 96, y: 164, size: 10, op: 0.11 },
  { x: 148, y: 112, size: 8, op: 0.12 },
  { x: 210, y: 152, size: 10, op: 0.1 },
  { x: 280, y: 130, size: 9, op: 0.09, diamond: true },
  { x: 356, y: 158, size: 11, op: 0.1, diamond: true },
  { x: 64, y: 310, size: 11, op: 0.12 },
  { x: 118, y: 348, size: 9, op: 0.1 },
  { x: 186, y: 298, size: 10, op: 0.09 },
  { x: 256, y: 332, size: 11, op: 0.09, diamond: true },
  { x: 74, y: 540, size: 12, op: 0.13 },
  { x: 132, y: 586, size: 9, op: 0.1 },
  { x: 196, y: 552, size: 11, op: 0.09, diamond: true },
  { x: 274, y: 598, size: 10, op: 0.09, diamond: true },
  { x: 348, y: 556, size: 12, op: 0.1, diamond: true },
  { x: 84, y: 748, size: 11, op: 0.14 },
  { x: 146, y: 792, size: 10, op: 0.12 },
  { x: 218, y: 762, size: 12, op: 0.11, diamond: true },
  { x: 302, y: 804, size: 12, op: 0.11, diamond: true },
  { x: 392, y: 774, size: 13, op: 0.12, diamond: true },
  { x: 486, y: 812, size: 13, op: 0.12, diamond: true },
  { x: 576, y: 780, size: 12, op: 0.11, diamond: true }
];

export interface CoverSlideS1Props {
  def: SlideDefinition;
  slidePatch?: SlideOverridePatch;
  assets: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>;
  step: number;
  viewerRole: 'projector' | 'console' | 'viewer';
  isEditing: boolean;
  reduceMotion: boolean;
  skipHeavyIntro: boolean;
  isActiveSlide: boolean;
  parallaxTrigger: number;
  hasRichTitle: boolean;
  presetId: ImageLayoutPresetId;
  primarySlot: SharedAssetSlotId;
  selectedImageSlot?: SharedAssetSlotId | null;
  drumLayoutId?: string;
  heroTitleLayoutId?: string;
  titleMaxLen: number;
  subtitleMaxLen: number;
  sealMaxLen: number;
  renderEditable: (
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
  ) => React.ReactNode;
  commitField: (
    field: keyof SlideOverridePatch,
    plainText: string,
    nextFmt: FormattedFieldValue,
    fmtKey?: string
  ) => void;
  onSelectImageSlot?: (slotId: SharedAssetSlotId | null) => void;
  onSelectElement?: (el: SelectedEditorElement) => void;
  onSaveAssetOverride?: (
    slotId: SharedAssetSlotId,
    dataUrl: string,
    caption: string,
    transform?: ImageTransform
  ) => Promise<void> | void;
  onUpdateCaptionOverride?: (slotId: SharedAssetSlotId, caption: string) => Promise<void> | void;
  onUpdateTransformOverride?: (slotId: SharedAssetSlotId, transform: ImageTransform) => Promise<void> | void;
  onDeleteAssetOverride?: (slotId: SharedAssetSlotId) => Promise<void> | void;
  wrapWithImageLayout: (node: React.ReactNode) => React.ReactNode;
}

interface ParsedCoverTitle {
  prefix: string;
  booster: string;
  hay: string;
  barrier: string;
  suffix: string;
}

function parseCoverTitle(title: string): ParsedCoverTitle | null {
  const m = title.match(
    /^(.*?)\s*([“"]?Bệ phóng[”"]?)\s+(hay)\s+([“"]?Lực cản[”"]?)\s*(.*)$/i
  );
  if (!m) return null;
  return {
    prefix: m[1].trim(),
    booster: m[2].trim(),
    hay: m[3].trim(),
    barrier: m[4].trim(),
    suffix: m[5].trim()
  };
}

export const CoverSlideS1: React.FC<CoverSlideS1Props> = ({
  def,
  viewerRole,
  isEditing,
  reduceMotion,
  skipHeavyIntro,
  isActiveSlide,
  parallaxTrigger,
  hasRichTitle,
  presetId,
  drumLayoutId,
  heroTitleLayoutId,
  titleMaxLen,
  subtitleMaxLen,
  sealMaxLen,
  renderEditable,
  commitField,
  wrapWithImageLayout
}) => {
  const isProjector = viewerRole === 'projector';
  const introActive = Boolean(!reduceMotion && !skipHeavyIntro && isProjector);
  const backFadeOnly = Boolean(!reduceMotion && skipHeavyIntro && isProjector);
  const ambientActive = Boolean(!reduceMotion && isActiveSlide && !isEditing && isProjector);

  const useCustomOuterImageLayout = presetId === 'strip-3' || presetId === 'grid-2x2' || presetId === 'bg-blur';

  const [drumReady, setDrumReady] = useState<boolean>(() => !introActive);
  const [allowDrumSpin, setAllowDrumSpin] = useState<boolean>(true);

  // Preload + img.decode() trống đồng vàng trước khi chạy intro (tối đa 1,5s)
  useEffect(() => {
    let active = true;
    if (!introActive) {
      setDrumReady(true);
      return;
    }
    void decodeImageWithTimeout(DECOR_FILES.trongDongVang.src, 1500).then(() => {
      if (active) setDrumReady(true);
    });
    return () => {
      active = false;
    };
  }, [introActive]);

  // Theo dõi FPS trong 2 giây đầu; nếu trung bình < 45fps thì tắt tự xoay trống đồng
  useEffect(() => {
    if (!ambientActive || !isProjector || reduceMotion || !drumReady) return;
    let rafId = 0;
    let frameCount = 0;
    const startTime = performance.now();
    const sample = (now: number) => {
      frameCount += 1;
      const elapsed = now - startTime;
      if (elapsed >= 2000) {
        const avgFps = (frameCount * 1000) / elapsed;
        if (avgFps < 45) {
          setAllowDrumSpin(false);
        }
        return;
      }
      rafId = window.requestAnimationFrame(sample);
    };
    rafId = window.requestAnimationFrame(sample);
    return () => window.cancelAnimationFrame(rafId);
  }, [ambientActive, isProjector, reduceMotion, drumReady]);

  const parsedTitle = !isEditing && !hasRichTitle ? parseCoverTitle(def.title) : null;

  const coverBody = (
    <motion.div
      initial={
        reduceMotion
          ? false
          : backFadeOnly
            ? { opacity: 0 }
            : introActive
              ? { opacity: 0.01 }
              : false
      }
      animate={{ opacity: 1 }}
      transition={
        reduceMotion
          ? { duration: MOTION_TOKENS.duration.reduced }
          : backFadeOnly
            ? { duration: 0.3, ease: COVER_EASE }
            : { duration: 0.42, ease: COVER_EASE }
      }
      className="relative h-full w-full overflow-hidden bg-[#F6EEDC] text-[#1F1A17]"
    >
      {/* 1. SPLIT BLENDED BACKGROUND SVG + PIXEL-TO-HERITAGE MATRIX (max 8px parallax) */}
      <ParallaxLayer
        enabled={Boolean(def.effects?.parallax && ambientActive)}
        triggerKey={parallaxTrigger}
        depthX={7}
        depthY={5}
        className="pointer-events-none absolute -inset-2"
      >
        <svg
          viewBox="0 0 1920 1080"
          preserveAspectRatio="none"
          className="pointer-events-none h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="s1-jade-field" x1="0%" y1="100%" x2="70%" y2="0%">
              <stop offset="0%" stopColor="#2F6F6B" stopOpacity="0.24" />
              <stop offset="55%" stopColor="#4F9691" stopOpacity="0.11" />
              <stop offset="100%" stopColor="#F6EEDC" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="s1-crimson-field" x1="25%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B3261E" stopOpacity="0.22" />
              <stop offset="55%" stopColor="#6D1E19" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#3B1512" stopOpacity="0.48" />
            </linearGradient>
            <linearGradient id="s1-paper-scrim" x1="0%" y1="50%" x2="72%" y2="50%">
              <stop offset="0%" stopColor="#F6EEDC" stopOpacity="0.96" />
              <stop offset="68%" stopColor="#F6EEDC" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#F6EEDC" stopOpacity="0" />
            </linearGradient>
          </defs>

          <rect width="1920" height="1080" fill="#F6EEDC" />
          <path
            d="M 0 0 L 1220 0 C 1080 340, 1260 720, 990 1080 L 0 1080 Z"
            fill="url(#s1-jade-field)"
          />
          <path
            d="M 1220 0 L 1920 0 L 1920 1080 L 990 1080 C 1260 720, 1080 340, 1220 0 Z"
            fill="url(#s1-crimson-field)"
          />
          <path
            d="M 1220 0 C 1080 340, 1260 720, 990 1080"
            fill="none"
            stroke="#C8963E"
            strokeWidth="2.5"
            strokeOpacity="0.45"
          />
          <path
            d="M 0 0 L 1180 0 C 1055 340, 1180 720, 960 1080 L 0 1080 Z"
            fill="url(#s1-paper-scrim)"
          />

          <g>
            {PIXEL_GRID_POINTS.map((pt, idx) =>
              pt.diamond ? (
                <polygon
                  key={idx}
                  points={`${pt.x},${pt.y - pt.size} ${pt.x + pt.size},${pt.y} ${pt.x},${pt.y + pt.size} ${pt.x - pt.size},${pt.y}`}
                  fill="none"
                  stroke="#C8963E"
                  strokeWidth="1.8"
                  opacity={pt.op * 1.45}
                />
              ) : (
                <rect
                  key={idx}
                  x={pt.x}
                  y={pt.y}
                  width={pt.size}
                  height={pt.size}
                  rx="1.5"
                  fill="#2F6F6B"
                  opacity={pt.op}
                />
              )
            )}
            <g fill="#2F6F6B" opacity="0.14">
              <rect x="64" y="218" width="12" height="12" rx="2" />
              <rect x="82" y="218" width="6" height="12" rx="1.5" />
              <rect x="94" y="218" width="12" height="12" rx="2" />
              <rect x="156" y="446" width="6" height="12" rx="1.5" />
              <rect x="168" y="446" width="12" height="12" rx="2" />
              <rect x="186" y="446" width="6" height="12" rx="1.5" />
              <rect x="86" y="656" width="12" height="12" rx="2" />
              <rect x="106" y="656" width="12" height="12" rx="2" fill="#855814" />
            </g>
          </g>
        </svg>
      </ParallaxLayer>

      {/* 2. 14 ĐỐM SÁNG NHỎ (VÀNG ĐỒNG / CÁNH SEN) TRÔI CHẬM TỪ DƯỚI LÊN, MỜ DẦN Ở ĐỈNH */}
      {!reduceMotion && (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
          {COVER_PARTICLES.map((p) => (
            <span
              key={p.id}
              className="animate-cover-particle absolute block rounded-full"
              style={
                {
                  left: `${p.leftPct}%`,
                  top: `${p.topPct}%`,
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.kind === 'gold' ? '#E3B462' : '#E89BAE',
                  animationPlayState: ambientActive ? 'running' : 'paused',
                  '--p-dx': `${p.dx}px`,
                  '--p-dy': `${p.dy}px`,
                  '--p-dur': `${p.dur}s`,
                  '--p-delay': `${p.delay}s`,
                  '--p-opacity': p.opacity
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* 2B. RỒNG MỜ LƯỚT NGANG RẤT CHẬM (±10px, 14s) KÈM HƠI THỞ OPACITY NHẸ */}
      <div
        className={`pointer-events-none absolute top-[176px] left-[120px] z-10 ${
          !reduceMotion ? 'animate-cover-dragon' : 'opacity-[0.12]'
        }`}
        style={!reduceMotion ? { animationPlayState: ambientActive ? 'running' : 'paused' } : undefined}
        aria-hidden="true"
      >
        <Decor
          id="rongDo"
          filter="hue-rotate(-12deg) saturate(0.78) sepia(0.2) brightness(0.92)"
          className="w-[620px]"
        />
      </div>

      {/* 3. TRỐNG ĐỒNG ĐÔNG SƠN NGUYÊN VẸN (không ảnh đè giữa, đĩa nền sẫm phủ kín, quầng sáng thở 0.5↔0.9, vòng đứt quay ngược 180s) */}
      {presetId !== 'grid-2x2' && presetId !== 'strip-3' && (
        <>
          <motion.div
            initial={introActive ? { scale: 0.85, opacity: 0 } : false}
            animate={
              drumReady
                ? { scale: 1, opacity: 1 }
                : { scale: 0.85, opacity: 0 }
            }
            transition={
              reduceMotion
                ? { duration: MOTION_TOKENS.duration.reduced }
                : { duration: 0.7, ease: COVER_EASE }
            }
            style={{
              right: '-185px',
              top: '50%',
              marginTop: '-470px',
              willChange: introActive ? 'transform, opacity' : undefined
            }}
            className="pointer-events-none absolute z-10 h-[1060px] w-[1060px]"
            aria-hidden="true"
          >
            {/* Quầng sáng vàng đồng "thở" (opacity 0.5 ↔ 0.9, 5s) */}
            <div
              className={`absolute -inset-12 rounded-full ${
                !reduceMotion ? 'animate-cover-halo' : 'opacity-65'
              }`}
              style={{
                background:
                  'radial-gradient(circle, rgba(200,150,62,0.16) 40%, rgba(200,150,62,0.44) 56%, rgba(200,150,62,0.14) 68%, transparent 76%)',
                ...(reduceMotion ? undefined : { animationPlayState: ambientActive ? 'running' : 'paused' })
              }}
            />

            {/* Vòng tròn mảnh vàng đồng nét đứt quay NGƯỢC chiều bao quanh trống (1 vòng/180s, opacity 0.35) */}
            <svg
              viewBox="0 0 1100 1100"
              className={`absolute -inset-5 h-[1100px] w-[1100px] opacity-[0.35] ${
                !reduceMotion ? 'animate-spin-reverse-180s' : ''
              }`}
              style={
                !reduceMotion
                  ? { animationPlayState: ambientActive ? 'running' : 'paused' }
                  : undefined
              }
              fill="none"
            >
              <circle
                cx="550"
                cy="550"
                r="536"
                stroke="#C8963E"
                strokeWidth="2"
                strokeDasharray="12 12"
              />
            </svg>

            {/* Đĩa nền tròn tối / đỏ sẫm nằm dưới trống đồng phủ kín để không lộ nền */}
            <div
              className="absolute inset-[10px] rounded-full shadow-[0_24px_70px_rgba(31,26,23,0.45)]"
              style={{
                background:
                  'radial-gradient(circle, #5D1D16 0%, #3F1410 58%, #241614 88%, rgba(31,26,23,0.96) 96%, transparent 100%)'
              }}
            />
          </motion.div>

          <BronzeDrumHero
            layoutId={drumLayoutId}
            initial={introActive ? { scale: 0.85, opacity: 0 } : false}
            animate={
              drumReady
                ? { scale: 1, opacity: 0.96 }
                : { scale: 0.85, opacity: 0 }
            }
            transition={
              reduceMotion
                ? { duration: MOTION_TOKENS.duration.reduced }
                : {
                    duration: 0.7,
                    ease: COVER_EASE,
                    layout: { duration: MOTION_TOKENS.duration.slow, ease: COVER_EASE }
                  }
            }
            spin={!reduceMotion && allowDrumSpin}
            spinDurationSec={120}
            pauseSpin={!ambientActive}
            style={{
              right: '-185px',
              top: '50%',
              marginTop: '-470px',
              willChange: introActive ? 'transform, opacity' : undefined
            }}
            className="pointer-events-none absolute z-10 h-[1060px] w-[1060px]"
          />
        </>
      )}

      {/* 4. LEFT CONTENT COLUMN (margin 80px, no text < 36px, balanced vertical fill without bottom frieze strip) */}
      <div className="relative z-20 flex h-full w-full flex-col justify-between px-[80px] pt-[52px] pb-[88px]">
        {/* Top corner heritage crest + Seal (>= 36px) */}
        <div className="flex items-center gap-5">
          <svg
            viewBox="0 0 110 48"
            className="h-12 w-[110px] shrink-0"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M 4 8 L 94 8 L 106 24 L 94 40 L 4 40 Z"
              fill="#B3261E"
              stroke="#C8963E"
              strokeWidth="2.5"
            />
            <path d="M 10 13 L 90 13 M 10 35 L 90 35" stroke="#C8963E" strokeWidth="1.2" strokeOpacity="0.8" />
            <polygon
              points="52,12 55.5,20.5 64,20.5 57.5,25.5 60,34 52,29 44,34 46.5,25.5 40,20.5 48.5,20.5"
              fill="#F6EEDC"
              stroke="#C8963E"
              strokeWidth="1"
            />
          </svg>

          <div className="inline-flex items-center border-2 border-[#B3261E] bg-[#B3261E]/8 px-5 py-1 text-[#B3261E] shadow-xs">
            <span className="font-display text-[36px] leading-tight font-extrabold tracking-wider">
              {renderEditable(
                'sealLabel',
                def.sealLabel,
                sealMaxLen,
                (p, f) => commitField('sealLabel', p, f),
                { singleLine: true, allowFormat: false, ariaLabel: 'Nhãn con dấu Slide 1' }
              )}
            </span>
          </div>
        </div>

        {/* Main Cover Title: từng dòng stagger 120ms + shimmer rất nhẹ mỗi 8s trên "Bệ phóng" và "Lực cản" */}
        <div className="my-auto max-w-[1060px] pr-4">
          <motion.h1
            layout={Boolean(heroTitleLayoutId) && !reduceMotion}
            layoutId={!reduceMotion ? heroTitleLayoutId : undefined}
            transition={{ layout: { duration: MOTION_TOKENS.duration.slow, ease: COVER_EASE } }}
            className="font-display font-extrabold text-[#1F1A17]"
          >
            {parsedTitle ? (
              <span className="flex flex-col gap-3">
                {/* Line 1 */}
                <motion.span
                  initial={introActive ? { opacity: 0, y: 18 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    introActive
                      ? { delay: 0.16, duration: 0.45, ease: COVER_EASE }
                      : { duration: 0.15 }
                  }
                  className="block text-[58px] leading-[1.16] font-bold tracking-tight text-[#1F1A17]"
                >
                  {parsedTitle.prefix}
                </motion.span>

                {/* Line 2 (92px focal): "Bệ phóng" + "hay" + "Lực cản" */}
                <motion.span
                  initial={introActive ? { opacity: 0, y: 20 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    introActive
                      ? { delay: 0.28, duration: 0.48, ease: COVER_EASE }
                      : { duration: 0.15 }
                  }
                  className="my-1 flex flex-wrap items-center gap-x-5 gap-y-2"
                >
                  <span className="inline-flex items-center gap-2.5 text-[92px] leading-[1.02] font-black text-[#1B5E5A]">
                    <span className="relative inline-block">
                      <span>{parsedTitle.booster}</span>
                      {!reduceMotion && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 overflow-hidden"
                        >
                          <span
                            className="animate-cover-shimmer pointer-events-none absolute inset-y-0 left-0 w-24 -skew-x-12 bg-gradient-to-r from-transparent via-[#FFF9EC]/55 to-transparent"
                            style={{ animationPlayState: ambientActive ? 'running' : 'paused' }}
                          />
                        </span>
                      )}
                    </span>
                    <svg
                      viewBox="0 0 48 64"
                      className="h-16 w-12 shrink-0"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M 24 58 L 24 10 M 10 24 L 24 8 L 38 24"
                        stroke="#2F6F6B"
                        strokeWidth="5.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <path
                        d="M 11 50 L 11 32 M 37 50 L 37 32"
                        stroke="#C8963E"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeOpacity="0.85"
                      />
                    </svg>
                  </span>

                  <span className="relative inline-flex items-center justify-center px-3">
                    <svg
                      viewBox="0 0 112 88"
                      className="pointer-events-none absolute inset-0 h-full w-full"
                      fill="none"
                      aria-hidden="true"
                    >
                      <line x1="2" y1="44" x2="18" y2="44" stroke="#C8963E" strokeWidth="3" strokeLinecap="round" />
                      <line x1="94" y1="44" x2="110" y2="44" stroke="#C8963E" strokeWidth="3" strokeLinecap="round" />
                      <circle cx="56" cy="44" r="39" fill="#FBF8F1" stroke="#C8963E" strokeWidth="3.5" />
                      <circle cx="56" cy="44" r="33" stroke="#855814" strokeWidth="1" strokeDasharray="3 3" strokeOpacity="0.55" />
                    </svg>
                    <span className="relative z-10 flex h-[84px] w-[84px] items-center justify-center text-[36px] font-bold italic text-[#7A4E0D]">
                      {parsedTitle.hay}
                    </span>
                  </span>

                  <span
                    style={{
                      textShadow: '0 8px 0 rgba(179,38,30,0.14), 0 16px 26px rgba(31,26,23,0.18)'
                    }}
                    className="relative inline-block text-[92px] leading-[1.02] font-black text-[#B3261E]"
                  >
                    <span>{parsedTitle.barrier}</span>
                    {!reduceMotion && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 overflow-hidden"
                      >
                        <span
                          className="animate-cover-shimmer pointer-events-none absolute inset-y-0 left-0 w-24 -skew-x-12 bg-gradient-to-r from-transparent via-[#FFF9EC]/55 to-transparent"
                          style={{
                            animationPlayState: ambientActive ? 'running' : 'paused',
                            animationDelay: '0.35s'
                          }}
                        />
                      </span>
                    )}
                  </span>
                </motion.span>

                {/* Line 3 */}
                {parsedTitle.suffix && (
                  <motion.span
                    initial={introActive ? { opacity: 0, y: 18 } : false}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      introActive
                        ? { delay: 0.4, duration: 0.45, ease: COVER_EASE }
                        : { duration: 0.15 }
                    }
                    className="block text-[56px] leading-[1.2] font-bold text-[#1F1A17]"
                  >
                    {parsedTitle.suffix}
                  </motion.span>
                )}
              </span>
            ) : (
              <motion.span
                initial={introActive ? { opacity: 0, y: 18 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  introActive
                    ? { delay: 0.18, duration: 0.48, ease: COVER_EASE }
                    : { duration: 0.15 }
                }
                className="block text-[64px] leading-[1.16] font-extrabold"
              >
                {renderEditable(
                  'title',
                  def.title,
                  titleMaxLen,
                  (p, f) => commitField('title', p, f),
                  { ariaLabel: 'Tiêu đề chính Slide 1' }
                )}
              </motion.span>
            )}
          </motion.h1>
        </div>

        {/* Subtitle inside bronze-bordered ribbon: wipe từ trái + 2 biểu tượng hai đầu nhấp nháy nhẹ */}
        <motion.div
          initial={introActive ? { opacity: 0, x: -32, scaleX: 0.92 } : false}
          animate={{ opacity: 1, x: 0, scaleX: 1 }}
          transition={
            introActive
              ? { delay: 0.54, duration: 0.52, ease: COVER_EASE }
              : { duration: 0.15 }
          }
          style={{ transformOrigin: 'left center' }}
          className="relative flex max-w-[1020px] items-center gap-4 border-y-2 border-[#C8963E] bg-gradient-to-r from-[#F3E4C2]/95 via-[#FBF6EA]/95 to-[#F3E4C2]/95 px-6 py-4 shadow-sm"
        >
          {/* Left traditional scroll endcap */}
          <svg
            viewBox="0 0 34 44"
            className={`h-11 w-8 shrink-0 text-[#855814] ${!reduceMotion ? 'animate-cover-endcap' : ''}`}
            style={!reduceMotion ? { animationPlayState: ambientActive ? 'running' : 'paused' } : undefined}
            fill="none"
            aria-hidden="true"
          >
            <path d="M 30 4 C 14 4, 6 14, 6 22 C 6 30, 14 40, 30 40" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="16" cy="22" r="5" fill="#B3261E" fillOpacity="0.85" />
            <path d="M 26 12 L 20 22 L 26 32" stroke="#C8963E" strokeWidth="2" strokeLinecap="round" />
          </svg>

          <div className="flex-1 text-[38px] leading-snug font-bold text-[#1F1A17]">
            {renderEditable(
              'subtitle',
              def.subtitle ?? '',
              subtitleMaxLen,
              (p, f) => commitField('subtitle', p, f),
              { ariaLabel: 'Phụ đề Slide 1' }
            )}
          </div>

          {/* Right traditional scroll endcap */}
          <svg
            viewBox="0 0 34 44"
            className={`h-11 w-8 shrink-0 text-[#855814] ${!reduceMotion ? 'animate-cover-endcap' : ''}`}
            style={
              !reduceMotion
                ? { animationPlayState: ambientActive ? 'running' : 'paused', animationDelay: '1.8s' }
                : undefined
            }
            fill="none"
            aria-hidden="true"
          >
            <path d="M 4 4 C 20 4, 28 14, 28 22 C 28 30, 20 40, 4 40" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="18" cy="22" r="5" fill="#2F6F6B" fillOpacity="0.85" />
            <path d="M 8 12 L 14 22 L 8 32" stroke="#C8963E" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </motion.div>
      </div>
    </motion.div>
  );

  return useCustomOuterImageLayout ? wrapWithImageLayout(coverBody) : coverBody;
};
