import {
  ALLOWED_ASSET_SLOTS,
  EXTRA_SLIDE_SLOT_META,
  IMAGE_LAYOUT_PRESETS,
  SLIDES
} from '../content/slides';
import type {
  FormattedFieldValue,
  FrameMetaOverride,
  ImageAssetRecord,
  ImageLayoutPresetConfig,
  ImageLayoutPresetId,
  ImageMediaKind,
  ImageRevealEffect,
  ImageTransform,
  InlineTextRun,
  InlineTextSize,
  PresentationOverrides,
  SharedAssetSlotId,
  SlideCardContent,
  SlideDefinition,
  SlideImageLayoutOverride,
  SlideOverridePatch,
  SlideStatItem,
  TextAlignMode,
  TrangVanColorKey
} from '../types/survey';

export const EMPTY_OVERRIDES: PresentationOverrides = {
  version: 1,
  slides: {},
  updatedAtMs: 0
};

export const DEFAULT_STATS_4: SlideStatItem[] = [
  { valueText: 'Khoảng 78 triệu', label: 'người dùng Internet (~80% dân số)' },
  { valueText: '~70 triệu', label: 'danh tính mạng xã hội' },
  { valueText: 'hơn 2 giờ/ngày', label: 'Dùng mạng xã hội trung bình' }
];

export const DEFAULT_CHART_TITLES_4: string[] = [
  'Giờ dùng mạng xã hội',
  'Xem nội dung văn hóa Việt',
  'Quan điểm của lớp'
];

export const DEFAULT_CHART_TITLE_11 = 'Cam kết hành động tuần này';
export const DEFAULT_COMMIT_PREFIX_11 = 'Cả lớp cùng cam kết';

export const DEFAULT_IMAGE_TRANSFORM: ImageTransform = {
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
  fit: 'cover',
  radius: 'md',
  rotateDeg: 0
};

export const TRANG_VAN_COLOR_MAP: Record<TrangVanColorKey, { label: string; lightHex: string; darkHex: string }> = {
  default: { label: 'Mặc định', lightHex: 'inherit', darkHex: 'inherit' },
  muc: { label: 'Mực đen', lightHex: '#1F1A17', darkHex: '#F6EEDC' },
  son: { label: 'Đỏ son', lightHex: '#B3261E', darkHex: '#F87171' },
  ngoc: { label: 'Xanh ngọc', lightHex: '#2F6F6B', darkHex: '#5EEAD4' },
  dong: { label: 'Vàng đồng', lightHex: '#9A6E24', darkHex: '#C8963E' },
  giay: { label: 'Giấy dó', lightHex: '#F6EEDC', darkHex: '#F6EEDC' }
};

export const FIELD_CHAR_LIMITS = {
  sealLabel: 20,
  title: 220,
  subtitle: 150,
  quote: 180,
  quoteAuthor: 50,
  footerLabel: 80,
  groupName: 80,
  bottomLine: 160,
  footnote: 140,
  videoUrl: 500,
  cardTitle: 100,
  cardDescription: 260,
  cardChip: 55,
  listItem: 110,
  statValue: 26,
  statLabel: 60,
  chartTitle: 55,
  speakerNotes: 1200,
  stepPreview: 140,
  verificationNotes: 400
} as const;

export const LIST_BOUNDS: Record<
  'cards' | 'extraPoints' | 'bottomStripItems' | 'surveyQuestions' | 'sourcesStats' | 'sourcesExamples',
  { min: number; max: number }
> = {
  cards: { min: 1, max: 6 },
  extraPoints: { min: 1, max: 4 },
  bottomStripItems: { min: 1, max: 6 },
  surveyQuestions: { min: 1, max: 5 },
  sourcesStats: { min: 1, max: 6 },
  sourcesExamples: { min: 1, max: 8 }
};

const VALID_COLORS = new Set<TrangVanColorKey>(['default', 'muc', 'son', 'ngoc', 'dong', 'giay']);
const VALID_SIZES = new Set<InlineTextSize>(['sm', 'md', 'lg']);
const VALID_ALIGNS = new Set<TextAlignMode>(['left', 'center']);
const VALID_ACCENTS = new Set<'jade' | 'crimson' | 'gold' | 'ink'>([
  'jade',
  'crimson',
  'gold',
  'ink'
]);
const VALID_PRESETS = new Set<ImageLayoutPresetId>([
  'none',
  'bg-blur',
  'side-large',
  'strip-3',
  'grid-2x2',
  'photo-quote',
  'carousel'
]);
const VALID_SLOT_SET = new Set<string>(ALLOWED_ASSET_SLOTS);
const VALID_MEDIA_KINDS = new Set<ImageMediaKind>(['minh-hoa', 'minh-chung']);
const VALID_REVEAL_EFFECTS = new Set<ImageRevealEffect>(['float-in', 'wipe', 'zoom-pop']);

export function sanitizeSlideImageLayoutOverride(
  raw: unknown
): SlideImageLayoutOverride | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Partial<SlideImageLayoutOverride>;
  const out: SlideImageLayoutOverride = {};

  if (src.presetId && VALID_PRESETS.has(src.presetId)) {
    out.presetId = src.presetId;
  }
  if (src.sidePosition === 'left' || src.sidePosition === 'right') {
    out.sidePosition = src.sidePosition;
  }
  if (typeof src.bgOpacity === 'number' && Number.isFinite(src.bgOpacity)) {
    out.bgOpacity = Math.max(10, Math.min(95, Math.round(src.bgOpacity)));
  }
  if (typeof src.bgBrightness === 'number' && Number.isFinite(src.bgBrightness)) {
    out.bgBrightness = Math.max(40, Math.min(130, Math.round(src.bgBrightness)));
  }
  if (typeof src.bgBlurPx === 'number' && Number.isFinite(src.bgBlurPx)) {
    out.bgBlurPx = Math.max(0, Math.min(24, Math.round(src.bgBlurPx)));
  }
  if (Array.isArray(src.activeSlotIds)) {
    const clean = src.activeSlotIds.filter(
      (s): s is SharedAssetSlotId => typeof s === 'string' && VALID_SLOT_SET.has(s)
    );
    if (clean.length > 0) out.activeSlotIds = Array.from(new Set(clean)).slice(0, 4);
  }
  if (Array.isArray(src.vaultSlotIds)) {
    const clean = src.vaultSlotIds.filter(
      (s): s is SharedAssetSlotId => typeof s === 'string' && VALID_SLOT_SET.has(s)
    );
    out.vaultSlotIds = Array.from(new Set(clean)).slice(0, 6);
  }
  if (src.frameMeta && typeof src.frameMeta === 'object') {
    const metaOut: Partial<Record<SharedAssetSlotId, FrameMetaOverride>> = {};
    for (const [slotKey, metaVal] of Object.entries(src.frameMeta)) {
      if (!VALID_SLOT_SET.has(slotKey) || !metaVal || typeof metaVal !== 'object') continue;
      const m = metaVal as Partial<FrameMetaOverride>;
      const cleanMeta: FrameMetaOverride = {};
      if (m.mediaKind && VALID_MEDIA_KINDS.has(m.mediaKind)) {
        cleanMeta.mediaKind = m.mediaKind;
      }
      if (m.revealEffect && VALID_REVEAL_EFFECTS.has(m.revealEffect)) {
        cleanMeta.revealEffect = m.revealEffect;
      }
      if (typeof m.quoteText === 'string') {
        cleanMeta.quoteText = sanitizePlainText(m.quoteText, 180);
      }
      if (typeof m.offsetX === 'number' && Number.isFinite(m.offsetX)) {
        cleanMeta.offsetX = Math.max(-25, Math.min(25, Math.round(m.offsetX)));
      }
      if (typeof m.offsetY === 'number' && Number.isFinite(m.offsetY)) {
        cleanMeta.offsetY = Math.max(-25, Math.min(25, Math.round(m.offsetY)));
      }
      if (typeof m.opacity === 'number' && Number.isFinite(m.opacity)) {
        cleanMeta.opacity = Math.max(0, Math.min(100, Math.round(m.opacity)));
      }
      if (typeof m.brightness === 'number' && Number.isFinite(m.brightness)) {
        cleanMeta.brightness = Math.max(40, Math.min(150, Math.round(m.brightness)));
      }
      if (typeof m.widthPct === 'number' && Number.isFinite(m.widthPct)) {
        cleanMeta.widthPct = Math.max(40, Math.min(160, Math.round(m.widthPct)));
      }
      if (typeof m.heightPct === 'number' && Number.isFinite(m.heightPct)) {
        cleanMeta.heightPct = Math.max(40, Math.min(160, Math.round(m.heightPct)));
      }
      if (Object.keys(cleanMeta).length > 0) {
        metaOut[slotKey as SharedAssetSlotId] = cleanMeta;
      }
    }
    if (Object.keys(metaOut).length > 0) {
      out.frameMeta = metaOut;
    }
  }
  if (src.cardPositions && typeof src.cardPositions === 'object') {
    const posOut: Record<string, { xPct: number; yPct: number }> = {};
    for (const [k, v] of Object.entries(src.cardPositions)) {
      const cleanKey = sanitizePlainText(k, 40);
      if (!cleanKey || !v || typeof v !== 'object') continue;
      const xPct =
        typeof v.xPct === 'number' && Number.isFinite(v.xPct)
          ? Math.max(-15, Math.min(15, Math.round(v.xPct)))
          : 0;
      const yPct =
        typeof v.yPct === 'number' && Number.isFinite(v.yPct)
          ? Math.max(-15, Math.min(15, Math.round(v.yPct)))
          : 0;
      if (xPct !== 0 || yPct !== 0) {
        posOut[cleanKey] = { xPct, yPct };
      }
    }
    if (Object.keys(posOut).length > 0) {
      out.cardPositions = posOut;
    }
  }
  if (src.cardSizes && typeof src.cardSizes === 'object') {
    const sizeOut: Record<string, { wPct: number; hPct: number }> = {};
    for (const [k, v] of Object.entries(src.cardSizes)) {
      const cleanKey = sanitizePlainText(k, 40);
      if (!cleanKey || !v || typeof v !== 'object') continue;
      const wPct =
        typeof v.wPct === 'number' && Number.isFinite(v.wPct)
          ? Math.max(60, Math.min(140, Math.round(v.wPct)))
          : 100;
      const hPct =
        typeof v.hPct === 'number' && Number.isFinite(v.hPct)
          ? Math.max(60, Math.min(140, Math.round(v.hPct)))
          : 100;
      if (wPct !== 100 || hPct !== 100) {
        sizeOut[cleanKey] = { wPct, hPct };
      }
    }
    if (Object.keys(sizeOut).length > 0) {
      out.cardSizes = sizeOut;
    }
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Strips any control characters or raw HTML-looking brackets to ensure plain text safety.
 */
export function sanitizePlainText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[<>]/g, '')
    .slice(0, maxLen);
}

/**
 * Sanitizes an optional video URL: allows empty string or https://, http://, or relative / paths only.
 */
export function sanitizeMediaUrl(raw: unknown, maxLen: number = FIELD_CHAR_LIMITS.videoUrl): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>"'`]/g, '')
    .trim()
    .slice(0, maxLen);
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    (trimmed.startsWith('/') && !trimmed.startsWith('//'))
  ) {
    return trimmed;
  }
  return '';
}

export function sanitizeInlineRuns(runs: unknown, maxTotalLen: number): InlineTextRun[] {
  if (!Array.isArray(runs)) return [];
  const clean: InlineTextRun[] = [];
  let remaining = maxTotalLen;

  for (const rawRun of runs) {
    if (!rawRun || typeof rawRun !== 'object' || remaining <= 0) continue;
    const item = rawRun as Partial<InlineTextRun>;
    const text = sanitizePlainText(item.text, remaining);
    if (!text) continue;
    remaining -= text.length;

    const run: InlineTextRun = { text };
    if (item.bold === true) run.bold = true;
    if (item.italic === true) run.italic = true;
    if (item.color && VALID_COLORS.has(item.color) && item.color !== 'default') {
      run.color = item.color;
    }
    if (item.size && VALID_SIZES.has(item.size) && item.size !== 'md') {
      run.size = item.size;
    }
    clean.push(run);
  }
  return clean;
}

export function runsToPlainText(runs: InlineTextRun[]): string {
  return runs.map((r) => r.text).join('');
}

export function sanitizeFormattedField(
  raw: unknown,
  maxLen: number
): FormattedFieldValue | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Partial<FormattedFieldValue>;
  const runs = sanitizeInlineRuns(obj.runs, maxLen);
  if (runs.length === 0 && !obj.align) return undefined;
  const out: FormattedFieldValue = { runs };
  if (obj.align && VALID_ALIGNS.has(obj.align)) {
    out.align = obj.align;
  }
  return out;
}

export function sanitizeImageTransform(raw: unknown): ImageTransform {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_IMAGE_TRANSFORM };
  const t = raw as Partial<ImageTransform>;
  const offsetX =
    typeof t.offsetX === 'number' && Number.isFinite(t.offsetX)
      ? Math.max(-50, Math.min(50, Math.round(t.offsetX)))
      : 0;
  const offsetY =
    typeof t.offsetY === 'number' && Number.isFinite(t.offsetY)
      ? Math.max(-50, Math.min(50, Math.round(t.offsetY)))
      : 0;
  const zoom =
    typeof t.zoom === 'number' && Number.isFinite(t.zoom)
      ? Math.max(1, Math.min(2.5, Number(t.zoom.toFixed(2))))
      : 1;
  const fit: 'cover' | 'contain' = t.fit === 'contain' ? 'contain' : 'cover';
  const radius: 'none' | 'md' | 'full' =
    t.radius === 'none' || t.radius === 'full' ? t.radius : 'md';
  const rotateDeg: 0 | 90 | 180 | 270 =
    t.rotateDeg === 90 || t.rotateDeg === 180 || t.rotateDeg === 270 ? t.rotateDeg : 0;
  return { offsetX, offsetY, zoom, fit, radius, rotateDeg };
}

function sanitizeCard(raw: unknown, idx: number): SlideCardContent | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Partial<SlideCardContent>;
  const id = sanitizePlainText(c.id || `card-${idx + 1}`, 40) || `card-${idx + 1}`;
  const title = sanitizePlainText(c.title ?? '', FIELD_CHAR_LIMITS.cardTitle);
  const description = sanitizePlainText(c.description ?? '', FIELD_CHAR_LIMITS.cardDescription);
  const out: SlideCardContent = { id, title, description };
  if (typeof c.layoutId === 'string' && c.layoutId.trim()) {
    out.layoutId = sanitizePlainText(c.layoutId, 40);
  }
  if (typeof c.chip === 'string') {
    out.chip = sanitizePlainText(c.chip, FIELD_CHAR_LIMITS.cardChip);
  }
  if (c.accent && VALID_ACCENTS.has(c.accent)) {
    out.accent = c.accent;
  }
  return out;
}

function sanitizeStringArray(raw: unknown, min: number, max: number, itemMaxLen: number): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned = raw
    .slice(0, max)
    .map((v) => sanitizePlainText(v, itemMaxLen));
  if (cleaned.length < min) return undefined;
  return cleaned;
}

export function sanitizeSlideOverridePatch(raw: unknown): SlideOverridePatch {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Partial<SlideOverridePatch>;
  const patch: SlideOverridePatch = {};

  if (typeof src.sealLabel === 'string') patch.sealLabel = sanitizePlainText(src.sealLabel, FIELD_CHAR_LIMITS.sealLabel);
  if (typeof src.title === 'string') patch.title = sanitizePlainText(src.title, FIELD_CHAR_LIMITS.title);
  if (typeof src.subtitle === 'string') patch.subtitle = sanitizePlainText(src.subtitle, FIELD_CHAR_LIMITS.subtitle);
  if (typeof src.quote === 'string') patch.quote = sanitizePlainText(src.quote, FIELD_CHAR_LIMITS.quote);
  if (typeof src.quoteAuthor === 'string') patch.quoteAuthor = sanitizePlainText(src.quoteAuthor, FIELD_CHAR_LIMITS.quoteAuthor);
  if (typeof src.footerLabel === 'string') patch.footerLabel = sanitizePlainText(src.footerLabel, FIELD_CHAR_LIMITS.footerLabel);
  if (typeof src.bottomLine === 'string') patch.bottomLine = sanitizePlainText(src.bottomLine, FIELD_CHAR_LIMITS.bottomLine);
  if (typeof src.footnote === 'string') patch.footnote = sanitizePlainText(src.footnote, FIELD_CHAR_LIMITS.footnote);
  if (typeof src.videoUrl === 'string') patch.videoUrl = sanitizeMediaUrl(src.videoUrl, FIELD_CHAR_LIMITS.videoUrl);
  if (typeof src.bottomStripLabel === 'string') patch.bottomStripLabel = sanitizePlainText(src.bottomStripLabel, FIELD_CHAR_LIMITS.title);
  if (typeof src.chartTitle11 === 'string') patch.chartTitle11 = sanitizePlainText(src.chartTitle11, FIELD_CHAR_LIMITS.chartTitle);
  if (typeof src.commitSummaryPrefix11 === 'string') patch.commitSummaryPrefix11 = sanitizePlainText(src.commitSummaryPrefix11, FIELD_CHAR_LIMITS.chartTitle);
  if (typeof src.speakerNotes === 'string') patch.speakerNotes = sanitizePlainText(src.speakerNotes, FIELD_CHAR_LIMITS.speakerNotes);
  if (typeof src.verificationNotes === 'string') patch.verificationNotes = sanitizePlainText(src.verificationNotes, FIELD_CHAR_LIMITS.verificationNotes);
  if (typeof src.extraImageSlotEnabled === 'boolean') patch.extraImageSlotEnabled = src.extraImageSlotEnabled;

  if (Array.isArray(src.cards)) {
    const cards = src.cards
      .slice(0, LIST_BOUNDS.cards.max)
      .map((c, idx) => sanitizeCard(c, idx))
      .filter((c): c is SlideCardContent => Boolean(c));
    if (cards.length >= LIST_BOUNDS.cards.min) {
      patch.cards = cards;
    }
  }

  const extraPoints = sanitizeStringArray(
    src.extraPoints,
    LIST_BOUNDS.extraPoints.min,
    LIST_BOUNDS.extraPoints.max,
    FIELD_CHAR_LIMITS.listItem
  );
  if (extraPoints) patch.extraPoints = extraPoints;

  const bottomStripItems = sanitizeStringArray(
    src.bottomStripItems,
    LIST_BOUNDS.bottomStripItems.min,
    LIST_BOUNDS.bottomStripItems.max,
    FIELD_CHAR_LIMITS.listItem
  );
  if (bottomStripItems) patch.bottomStripItems = bottomStripItems;

  const surveyQuestions = sanitizeStringArray(
    src.surveyQuestions,
    LIST_BOUNDS.surveyQuestions.min,
    LIST_BOUNDS.surveyQuestions.max,
    FIELD_CHAR_LIMITS.listItem
  );
  if (surveyQuestions) patch.surveyQuestions = surveyQuestions;

  const meanings = sanitizeStringArray(src.meanings, 1, 5, 40);
  if (meanings) patch.meanings = meanings;

  const sourcesStats = sanitizeStringArray(
    src.sourcesStats,
    LIST_BOUNDS.sourcesStats.min,
    LIST_BOUNDS.sourcesStats.max,
    FIELD_CHAR_LIMITS.listItem
  );
  if (sourcesStats) patch.sourcesStats = sourcesStats;

  const sourcesExamples = sanitizeStringArray(
    src.sourcesExamples,
    LIST_BOUNDS.sourcesExamples.min,
    LIST_BOUNDS.sourcesExamples.max,
    FIELD_CHAR_LIMITS.listItem
  );
  if (sourcesExamples) patch.sourcesExamples = sourcesExamples;

  const stepPreviews = sanitizeStringArray(src.stepPreviews, 0, 10, FIELD_CHAR_LIMITS.stepPreview);
  if (stepPreviews) patch.stepPreviews = stepPreviews;

  if (Array.isArray(src.stats4) && src.stats4.length >= 1) {
    patch.stats4 = src.stats4.slice(0, 3).map((item, idx) => ({
      valueText: sanitizePlainText(item?.valueText ?? DEFAULT_STATS_4[idx]?.valueText ?? '', FIELD_CHAR_LIMITS.statValue),
      label: sanitizePlainText(item?.label ?? DEFAULT_STATS_4[idx]?.label ?? '', FIELD_CHAR_LIMITS.statLabel)
    }));
  }

  const chartTitles4 = sanitizeStringArray(src.chartTitles4, 1, 3, FIELD_CHAR_LIMITS.chartTitle);
  if (chartTitles4) patch.chartTitles4 = chartTitles4;

  if (src.formatted && typeof src.formatted === 'object') {
    const formatted: Record<string, FormattedFieldValue> = {};
    for (const [key, val] of Object.entries(src.formatted)) {
      const cleanKey = sanitizePlainText(key, 64);
      if (!cleanKey) continue;
      const cleanVal = sanitizeFormattedField(val, FIELD_CHAR_LIMITS.speakerNotes);
      if (cleanVal) {
        formatted[cleanKey] = cleanVal;
      }
    }
    if (Object.keys(formatted).length > 0) {
      patch.formatted = formatted;
    }
  }

  if (src.imageLayout) {
    const cleanLayout = sanitizeSlideImageLayoutOverride(src.imageLayout);
    if (cleanLayout) {
      patch.imageLayout = cleanLayout;
    }
  }

  return patch;
}

export function sanitizePresentationOverrides(raw: unknown): PresentationOverrides {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_OVERRIDES, slides: {} };
  }
  const obj = raw as Partial<PresentationOverrides>;
  const cleanSlides: Record<number, SlideOverridePatch> = {};
  if (obj.slides && typeof obj.slides === 'object') {
    for (const [k, v] of Object.entries(obj.slides)) {
      const num = Number(k);
      if (!Number.isInteger(num) || num < 1 || num > SLIDES.length) continue;
      const sanitized = sanitizeSlideOverridePatch(v);
      if (Object.keys(sanitized).length > 0) {
        cleanSlides[num] = sanitized;
      }
    }
  }
  return {
    version: 1,
    ...(typeof obj.groupName === 'string'
      ? { groupName: sanitizePlainText(obj.groupName, FIELD_CHAR_LIMITS.groupName) }
      : {}),
    ...(typeof obj.shareViewEnabled === 'boolean'
      ? { shareViewEnabled: obj.shareViewEnabled }
      : {}),
    slides: cleanSlides,
    updatedAtMs:
      typeof obj.updatedAtMs === 'number' && Number.isFinite(obj.updatedAtMs)
        ? obj.updatedAtMs
        : Date.now()
  };
}

export function mergeSlideWithOverride(
  base: SlideDefinition,
  patch?: SlideOverridePatch
): SlideDefinition {
  const extraSlot = EXTRA_SLIDE_SLOT_META[base.number];
  const merged: SlideDefinition = {
    ...base,
    ...(patch ?? {}),
    stats4: patch?.stats4 ?? (base.number === 3 ? DEFAULT_STATS_4 : base.stats4),
    chartTitles4: patch?.chartTitles4 ?? (base.number === 5 ? DEFAULT_CHART_TITLES_4 : base.chartTitles4),
    chartTitle11: patch?.chartTitle11 ?? (base.number === 11 ? DEFAULT_CHART_TITLE_11 : base.chartTitle11),
    commitSummaryPrefix11:
      patch?.commitSummaryPrefix11 ??
      (base.number === 11 ? DEFAULT_COMMIT_PREFIX_11 : base.commitSummaryPrefix11),
    imageSlot:
      base.imageSlot ??
      (patch?.extraImageSlotEnabled && extraSlot ? extraSlot : undefined)
  };

  // Ensure stepsCount stays aligned if user added/removed cards on card-driven slides
  if (merged.cards) {
    if (
      base.number === 2 ||
      base.number === 6 ||
      base.number === 7 ||
      base.number === 8 ||
      base.number === 9 ||
      base.number === 10
    ) {
      merged.stepsCount = Math.max(1, merged.cards.length);
    } else if (base.number === 12) {
      merged.stepsCount = Math.max(5, merged.cards.length + 1 + 3);
    }
  }

  return merged;
}

export function resolveSlidesWithOverrides(
  baseSlides: SlideDefinition[],
  overrides?: PresentationOverrides
): SlideDefinition[] {
  return baseSlides.map((s) => mergeSlideWithOverride(s, overrides?.slides?.[s.number]));
}

export function hasSlideOverrides(
  overrides: PresentationOverrides | undefined,
  slideNumber: number
): boolean {
  if (!overrides) return false;
  if (slideNumber === 1 && typeof overrides.groupName === 'string') return true;
  const patch = overrides.slides?.[slideNumber];
  return Boolean(patch && Object.keys(patch).length > 0);
}

export function hasAnyOverrides(overrides?: PresentationOverrides): boolean {
  if (!overrides) return false;
  if (typeof overrides.groupName === 'string') return true;
  return Object.keys(overrides.slides ?? {}).some((k) => {
    const patch = overrides.slides[Number(k)];
    return Boolean(patch && Object.keys(patch).length > 0);
  });
}

export function cloneOverrides(overrides: PresentationOverrides): PresentationOverrides {
  return sanitizePresentationOverrides(JSON.parse(JSON.stringify(overrides)));
}

// ---------- Undo / Redo History (>= 30 steps) ----------
export interface OverridesHistory {
  past: PresentationOverrides[];
  present: PresentationOverrides;
  future: PresentationOverrides[];
}

export const MAX_UNDO_STEPS = 50;

export function createHistoryState(initial: PresentationOverrides): OverridesHistory {
  return {
    past: [],
    present: cloneOverrides(initial),
    future: []
  };
}

export function pushHistoryState(
  history: OverridesHistory,
  nextPresent: PresentationOverrides
): OverridesHistory {
  const nextClean = cloneOverrides(nextPresent);
  if (JSON.stringify(history.present.slides) === JSON.stringify(nextClean.slides) &&
      history.present.groupName === nextClean.groupName) {
    return history;
  }
  const nextPast = [...history.past, history.present].slice(-MAX_UNDO_STEPS);
  return {
    past: nextPast,
    present: nextClean,
    future: []
  };
}

export function undoHistoryState(history: OverridesHistory): OverridesHistory {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: cloneOverrides(previous),
    future: [history.present, ...history.future].slice(0, MAX_UNDO_STEPS)
  };
}

export function redoHistoryState(history: OverridesHistory): OverridesHistory {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, history.present].slice(-MAX_UNDO_STEPS),
    present: cloneOverrides(next),
    future: history.future.slice(1)
  };
}

// ---------- JSON Backup Export / Import ----------
export interface OverridesBackupPayload {
  app: 'nguvan12-trangvan-overrides';
  version: 1;
  exportedAt: string;
  overrides: PresentationOverrides;
}

export function serializeOverridesBackup(overrides: PresentationOverrides): string {
  const payload: OverridesBackupPayload = {
    app: 'nguvan12-trangvan-overrides',
    version: 1,
    exportedAt: new Date().toISOString(),
    overrides: sanitizePresentationOverrides(overrides)
  };
  return JSON.stringify(payload, null, 2);
}

export function parseOverridesBackup(rawText: string): {
  ok: boolean;
  overrides?: PresentationOverrides;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<OverridesBackupPayload> & Partial<PresentationOverrides>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Tệp JSON không hợp lệ.' };
    }
    const candidate = parsed.overrides ?? parsed;
    if (!candidate || typeof candidate !== 'object' || !('slides' in candidate)) {
      return { ok: false, error: 'Tệp JSON không đúng định dạng bản sao lưu slide.' };
    }
    const clean = sanitizePresentationOverrides(candidate);
    clean.updatedAtMs = Date.now();
    return { ok: true, overrides: clean };
  } catch {
    return { ok: false, error: 'Không thể đọc tệp JSON. Vui lòng kiểm tra lại định dạng.' };
  }
}

export function getCharWarningState(length: number, maxLength: number): {
  nearLimit: boolean;
  atLimit: boolean;
  remaining: number;
} {
  const remaining = Math.max(0, maxLength - length);
  return {
    nearLimit: length >= Math.floor(maxLength * 0.85),
    atLimit: length >= maxLength,
    remaining
  };
}

export interface ResolvedSlideImageLayout {
  presetId: ImageLayoutPresetId;
  presetConfig: ImageLayoutPresetConfig;
  activeSlots: SharedAssetSlotId[];
  vaultSlots: SharedAssetSlotId[];
  sidePosition: 'left' | 'right';
  bgOpacity: number;
  bgBrightness: number;
  bgBlurPx: number;
  frameMeta: Partial<Record<SharedAssetSlotId, FrameMetaOverride>>;
  cardPositions: Record<string, { xPct: number; yPct: number }>;
  cardSizes: Record<string, { wPct: number; hPct: number }>;
}

export function resolveEffectiveImageLayout(
  def: SlideDefinition,
  patch?: SlideOverridePatch,
  assets?: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>
): ResolvedSlideImageLayout {
  const allowed = def.allowedImageLayouts ?? ['none'];
  const requestedPreset = patch?.imageLayout?.presetId;
  const presetId: ImageLayoutPresetId =
    requestedPreset && allowed.includes(requestedPreset)
      ? requestedPreset
      : def.defaultImageLayout ?? 'none';

  const presetConfig = IMAGE_LAYOUT_PRESETS[presetId] ?? IMAGE_LAYOUT_PRESETS.none;
  const pool = def.imageFrameSlotIds ?? (def.imageSlot ? [def.imageSlot.slotId] : []);

  const rawActive = patch?.imageLayout?.activeSlotIds;
  const orderedPool: SharedAssetSlotId[] = [];
  if (rawActive) {
    for (const s of rawActive) {
      if (pool.includes(s) && !orderedPool.includes(s)) orderedPool.push(s);
    }
  }
  const rawVault = patch?.imageLayout?.vaultSlotIds ?? [];
  for (const s of rawVault) {
    if (pool.includes(s) && !orderedPool.includes(s)) orderedPool.push(s);
  }
  // Uploaded images not yet placed go before empty slots so uploaded photos never vanish
  for (const s of pool) {
    if (!orderedPool.includes(s) && assets?.[s]?.dataUrl) orderedPool.push(s);
  }
  for (const s of pool) {
    if (!orderedPool.includes(s)) orderedPool.push(s);
  }

  const activeCount = Math.min(presetConfig.frameCount, orderedPool.length);
  const activeSlots = orderedPool.slice(0, activeCount);
  const vaultSlots = orderedPool.slice(activeCount);

  return {
    presetId,
    presetConfig,
    activeSlots,
    vaultSlots,
    sidePosition: patch?.imageLayout?.sidePosition === 'left' ? 'left' : 'right',
    bgOpacity: patch?.imageLayout?.bgOpacity ?? 26,
    bgBrightness: patch?.imageLayout?.bgBrightness ?? 92,
    bgBlurPx: patch?.imageLayout?.bgBlurPx ?? 8,
    frameMeta: patch?.imageLayout?.frameMeta ?? {},
    cardPositions: patch?.imageLayout?.cardPositions ?? {},
    cardSizes: patch?.imageLayout?.cardSizes ?? {}
  };
}

/**
 * Non-destructive preset switch: keeps ALL uploaded photos on this slide by
 * filling active frames with uploaded photos first and placing overflow uploaded
 * photos into vaultSlotIds ("Kho ảnh slide").
 */
export function buildPresetSwitchLayoutPatch(
  def: SlideDefinition,
  currentPatch: SlideOverridePatch | undefined,
  nextPresetId: ImageLayoutPresetId,
  assets: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>
): SlideImageLayoutOverride {
  const allowed = def.allowedImageLayouts ?? ['none'];
  const safePreset: ImageLayoutPresetId = allowed.includes(nextPresetId)
    ? nextPresetId
    : def.defaultImageLayout;
  const nextConfig = IMAGE_LAYOUT_PRESETS[safePreset];
  const currentResolved = resolveEffectiveImageLayout(def, currentPatch, assets);

  const combinedOrder = [...currentResolved.activeSlots, ...currentResolved.vaultSlots];
  const withImage = combinedOrder.filter((s) => Boolean(assets[s]?.dataUrl));
  const emptyOnes = combinedOrder.filter((s) => !assets[s]?.dataUrl);
  const prioritized = [...withImage, ...emptyOnes];

  const activeSlotIds = prioritized.slice(0, nextConfig.frameCount);
  const vaultSlotIds = prioritized.slice(nextConfig.frameCount);

  return {
    ...(currentPatch?.imageLayout ?? {}),
    presetId: safePreset,
    activeSlotIds,
    vaultSlotIds
  };
}

/**
 * Swaps a stored vault slot into an active frame index without deleting any uploaded image.
 */
export function buildPromoteVaultSlotPatch(
  def: SlideDefinition,
  currentPatch: SlideOverridePatch | undefined,
  vaultSlotId: SharedAssetSlotId,
  assets: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>,
  targetFrameIndex = 0
): SlideImageLayoutOverride {
  const resolved = resolveEffectiveImageLayout(def, currentPatch, assets);
  const active = [...resolved.activeSlots];
  const vault = [...resolved.vaultSlots];
  const vIdx = vault.indexOf(vaultSlotId);
  if (vIdx === -1 || active.length === 0) {
    return currentPatch?.imageLayout ?? {};
  }
  const safeTarget = Math.max(0, Math.min(active.length - 1, targetFrameIndex));
  const displaced = active[safeTarget];
  active[safeTarget] = vaultSlotId;
  vault.splice(vIdx, 1, displaced);

  return {
    ...(currentPatch?.imageLayout ?? {}),
    presetId: resolved.presetId,
    activeSlotIds: active,
    vaultSlotIds: vault
  };
}

export function duplicateSlideCard(
  cards: SlideCardContent[],
  index: number,
  maxCards = LIST_BOUNDS.cards.max
): SlideCardContent[] {
  if (index < 0 || index >= cards.length || cards.length >= maxCards) return cards;
  const src = cards[index];
  const clone: SlideCardContent = {
    ...src,
    id: `${src.id}-copy-${Date.now().toString(36).slice(-4)}`,
    layoutId: undefined,
    title: sanitizePlainText(`${src.title} (bản sao)`, FIELD_CHAR_LIMITS.cardTitle)
  };
  const next = [...cards];
  next.splice(index + 1, 0, clone);
  return next;
}

export function snapPctToGrid(rawPct: number, step = 1, snapZeroTolerance = 1.2): number {
  if (Math.abs(rawPct) <= snapZeroTolerance) return 0;
  return Math.round(rawPct / step) * step;
}

