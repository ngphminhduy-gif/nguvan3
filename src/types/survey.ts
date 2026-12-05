export type Round1Hours = 'lt1' | '1to3' | '3to5' | 'gt5';
export type Round1Culture = 'often' | 'sometimes' | 'rarely' | 'never';
export type Round1View = 'booster' | 'barrier' | 'depends';
export type Round2Action = 'follow' | 'share' | 'vietnamese' | 'reduce';

export interface Round1Answers {
  hours: Round1Hours;
  culture: Round1Culture;
  view: Round1View;
}

export interface Round2Answers {
  actions: Round2Action[];
}

export interface SurveyResponseDoc {
  id: string;
  round: 1 | 2;
  answers: Round1Answers | Round2Answers;
  createdAtMs: number;
  fake?: boolean;
}

export type SharedAssetSlotId =
  | 'slide1_hero'
  | 'slide1_f2'
  | 'slide1_f3'
  | 'slide1_f4'
  | 'slide2_main'
  | 'slide2_f2'
  | 'slide2_f3'
  | 'slide2_f4'
  | 'slide3_main'
  | 'slide3_f2'
  | 'slide3_f3'
  | 'slide3_f4'
  | 'slide4_main'
  | 'slide5_main'
  | 'slide5_f2'
  | 'slide5_f3'
  | 'slide5_f4'
  | 'slide6_main'
  | 'slide6_f2'
  | 'slide6_f3'
  | 'slide6_f4'
  | 'slide7_main'
  | 'slide7_f2'
  | 'slide7_f3'
  | 'slide7_f4'
  | 'slide8_main'
  | 'slide8_f2'
  | 'slide8_f3'
  | 'slide8_f4'
  | 'slide9_main'
  | 'slide9_f2'
  | 'slide9_f3'
  | 'slide9_f4'
  | 'slide10_main'
  | 'slide10_f2'
  | 'slide10_f3'
  | 'slide10_f4'
  | 'slide11_main'
  | 'slide11_f2'
  | 'slide11_f3'
  | 'slide11_f4'
  | 'slide12_main'
  | 'slide12_f2'
  | 'slide12_f3'
  | 'slide12_f4';

export interface ImageTransform {
  offsetX: number; // -50..50 (%)
  offsetY: number; // -50..50 (%)
  zoom: number; // 1..2.5
  fit: 'cover' | 'contain';
  radius: 'none' | 'md' | 'full';
  rotateDeg: 0 | 90 | 180 | 270;
}

export type ImageLayoutPresetId =
  | 'none'
  | 'bg-blur'
  | 'side-large'
  | 'strip-3'
  | 'grid-2x2'
  | 'photo-quote'
  | 'carousel';

export type ImageMediaKind = 'minh-hoa' | 'minh-chung';
export type ImageRevealEffect = 'float-in' | 'wipe' | 'zoom-pop';

export interface ImageFrameBoxPct {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ImageLayoutPresetConfig {
  id: ImageLayoutPresetId;
  code: number;
  label: string;
  shortLabel: string;
  description: string;
  frameCount: number;
  frameBoxesPct: ImageFrameBoxPct[];
  defaultRevealEffect: ImageRevealEffect;
}

export interface SlideCustomImageFrameSpec {
  slotId: SharedAssetSlotId;
  x: number;
  y: number;
  width: number;
  height: number;
  minHeight?: number;
  colIndex?: number;
  alignedRow?: number;
  badgeText: string;
  badgeTone: 'jade' | 'crimson' | 'gold';
  revealStep: number;
}

export interface SlideCustomImageLayoutConfig {
  slide: number;
  canvasWidth: number;
  canvasHeight: number;
  marginX: number;
  contentWidth: number;
  contentHeight: number;
  columns?: number;
  colWidth?: number;
  gridWidth?: number;
  cardWidth?: number;
  cardHeight?: number;
  imageColWidth?: number;
  gapX: number;
  gapY: number;
  frames: SlideCustomImageFrameSpec[];
}

export interface FrameMetaOverride {
  mediaKind?: ImageMediaKind;
  revealEffect?: ImageRevealEffect;
  quoteText?: string;
  offsetX?: number;
  offsetY?: number;
  opacity?: number; // 0..100
  brightness?: number; // 40..150
  widthPct?: number; // 40..160
  heightPct?: number; // 40..160
}

export interface SlideImageLayoutOverride {
  presetId?: ImageLayoutPresetId;
  sidePosition?: 'left' | 'right';
  bgOpacity?: number;
  bgBrightness?: number;
  bgBlurPx?: number;
  activeSlotIds?: SharedAssetSlotId[];
  vaultSlotIds?: SharedAssetSlotId[];
  frameMeta?: Partial<Record<SharedAssetSlotId, FrameMetaOverride>>;
  cardPositions?: Record<string, { xPct: number; yPct: number }>;
  cardSizes?: Record<string, { wPct: number; hPct: number }>;
}

export type SelectedEditorElement =
  | {
      kind: 'text';
      fieldKey: string;
      label: string;
      dark?: boolean;
      allowFormat?: boolean;
      singleLine?: boolean;
      maxLength: number;
    }
  | {
      kind: 'card';
      cardId: string;
      cardIndex: number;
      listKind: 'cards';
    }
  | {
      kind: 'image';
      slotId: SharedAssetSlotId;
      frameIndex: number;
    }
  | null;

export type SurveyTimerStatus = 'idle' | 'running' | 'paused' | 'closed';

export interface LivePresentationState {
  slide: number;
  step: number;
  highlight: number;
  blackout: boolean;
  round1Open: boolean;
  round2Open: boolean;
  surveyStatus?: SurveyTimerStatus;
  closesAtMs?: number | null;
  pausedRemainingMs?: number | null;
  soundEnabled?: boolean;
  soundVolume?: number; // 0..100
  soundTestAt?: number;
  muteInRehearsal?: boolean;
  groupName: string;
  classSize: number;
  publicUrl: string;
  rehearsalMode: boolean;
  round1ClearedAt?: number;
  round2ClearedAt?: number;
  laserActive?: boolean;
  laserX?: number;
  laserY?: number;
  updatedAtMs: number;
}

export interface SurveyConfigState {
  round1Open: boolean;
  round2Open: boolean;
  surveyStatus?: SurveyTimerStatus;
  closesAtMs?: number | null;
  pausedRemainingMs?: number | null;
  round1ClearedAt?: number;
  round2ClearedAt?: number;
}

export interface ImageAssetRecord {
  slotId: SharedAssetSlotId;
  dataUrl: string;
  caption: string;
  transform?: ImageTransform;
  updatedAt: number;
}

export type SlideTransitionMode =
  | 'morph'
  | 'fade-through'
  | 'slide-push'
  | 'zoom-through';

export type PairTransitionEffectId =
  | 'drum-ripple'
  | 'push-horizontal'
  | 'open-light'
  | 'tone-morph'
  | 'merge-columns'
  | 'return-drum'
  | 'fade-through';

export interface SlidePairTransitionConfig {
  effect: PairTransitionEffectId;
  durationMs: number;
  label: string;
}

export type SlideTransitionKind =
  | 'morph-cover'
  | 'morph-cover-to-p1'
  | 'zoom-qr'
  | 'morph-survey-to-chart'
  | 'push-horizontal'
  | 'morph-cards'
  | 'morph-cards-dusk'
  | 'morph-to-scale'
  | 'morph-scale-to-cols'
  | 'morph-meanings-to-close';

export interface SlideEffectConfig {
  /** Tắt toàn bộ hiệu ứng động trên slide này khi true */
  disabled?: boolean;
  /** Kiểu xuất hiện chính của các thẻ/khối */
  revealEffect?:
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
  /** Độ trễ giữa các thẻ liên tiếp (80–120ms) */
  staggerMs?: number;
  /** Parallax nền nhẹ (tối đa 8px) */
  parallax?: boolean;
  /** Hiện tiêu đề từng từ (Slide 1) */
  titleWordReveal?: boolean;
  /** Hiệu ứng gõ chữ cho câu trích/câu chốt */
  quoteTypewriter?: boolean;
  /** Dòng sông SVG vẽ dần + hạt sáng chảy (Slide 2) */
  riverFlow?: boolean;
  /** Biểu đồ cột mọc từ 0 + đếm số easeOut (Slide 4, 11) */
  chartGrow?: boolean;
  /** Đĩa cân lò xo có độ nảy (Slide 8) */
  springScale?: boolean;
  /** Nhịp sáng nhẹ cho từ khóa (Slide 11, 12) */
  keywordGlow?: boolean;
  /** Tốc độ mặc định theo token: fast (200ms), medium (400ms), slow (700ms) */
  speed?: 'fast' | 'medium' | 'slow';
}

export interface SlideCardContent {
  id: string;
  layoutId?: string;
  title: string;
  description: string;
  chip?: string;
  accent?: 'jade' | 'crimson' | 'gold' | 'ink';
}

export type TrangVanColorKey = 'default' | 'muc' | 'son' | 'ngoc' | 'dong' | 'giay';
export type InlineTextSize = 'sm' | 'md' | 'lg';
export type TextAlignMode = 'left' | 'center';

export interface InlineTextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  color?: TrangVanColorKey;
  size?: InlineTextSize;
}

export interface FormattedFieldValue {
  align?: TextAlignMode;
  runs: InlineTextRun[];
}

export interface SlideStatItem {
  valueText: string;
  label: string;
}

export interface SlideOverridePatch {
  sealLabel?: string;
  title?: string;
  subtitle?: string;
  quote?: string;
  quoteAuthor?: string;
  footerLabel?: string;
  bottomLine?: string;
  footnote?: string;
  videoUrl?: string;
  cards?: SlideCardContent[];
  extraPoints?: string[];
  bottomStripLabel?: string;
  bottomStripItems?: string[];
  surveyQuestions?: string[];
  meanings?: string[];
  sourcesStats?: string[];
  sourcesExamples?: string[];
  stats4?: SlideStatItem[];
  chartTitles4?: string[];
  chartTitle11?: string;
  commitSummaryPrefix11?: string;
  extraImageSlotEnabled?: boolean;
  imageLayout?: SlideImageLayoutOverride;
  speakerNotes?: string;
  stepPreviews?: string[];
  verificationNotes?: string;
  formatted?: Record<string, FormattedFieldValue>;
}

export interface PresentationOverrides {
  version: 1;
  groupName?: string;
  shareViewEnabled?: boolean;
  slides: Record<number, SlideOverridePatch>;
  updatedAtMs: number;
}

export type OverridesSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface SlideDefinition {
  number: number;
  shortName: string;
  partIndex: 0 | 1 | 2 | 3 | 4 | 5;
  partLabel: string;
  sealLabel: string;
  title: string;
  subtitle?: string;
  quote?: string;
  quoteAuthor?: string;
  footerLabel?: string;
  bottomLine?: string;
  footnote?: string;
  videoUrl?: string;
  stepsCount: number;
  stepPreviews: string[];
  transitionType: SlideTransitionKind;
  transitionMode?: SlideTransitionMode;
  effects?: SlideEffectConfig;
  cards?: SlideCardContent[];
  extraPoints?: string[];
  bottomStripLabel?: string;
  bottomStripItems?: string[];
  surveyQuestions?: string[];
  meanings?: string[];
  sourcesStats?: string[];
  sourcesExamples?: string[];
  stats4?: SlideStatItem[];
  chartTitles4?: string[];
  chartTitle11?: string;
  commitSummaryPrefix11?: string;
  extraImageSlotEnabled?: boolean;
  defaultImageLayout: ImageLayoutPresetId;
  allowedImageLayouts: ImageLayoutPresetId[];
  imageFrameSlotIds: SharedAssetSlotId[];
  imageLayoutLockedReason?: string;
  formatted?: Record<string, FormattedFieldValue>;
  speakerNotes: string;
  verificationNotes?: string;
  imageSlot?: {
    slotId: SharedAssetSlotId;
    hint: string;
  };
}

export interface ChartDatum {
  key: string;
  label: string;
  shortLabel: string;
  count: number;
  percent: number;
  color: string;
}

export interface Round1Aggregation {
  totalResponses: number;
  hours: ChartDatum[];
  culture: ChartDatum[];
  view: ChartDatum[];
}

export interface Round2Aggregation {
  totalRespondents: number;
  totalActionsCommitted: number;
  actions: ChartDatum[];
}

export type AppRoute =
  | { view: 'picker' }
  | { view: 'chieu' }
  | { view: 'xem'; initialSlide?: number }
  | { view: 'dieu-hanh'; autoRehearsal?: boolean }
  | { view: 'dieu-hanh-sua' }
  | { view: 'khao-sat'; round?: 1 | 2 };

export interface PublicUrlValidation {
  isEmpty: boolean;
  isValidHttps: boolean;
  warnings: string[];
  normalizedUrl: string;
}

export type TimerStatus = 'normal' | 'warning' | 'overtime';
