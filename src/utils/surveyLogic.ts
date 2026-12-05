import type {
  ChartDatum,
  LivePresentationState,
  Round1Aggregation,
  Round1Answers,
  Round1Culture,
  Round1Hours,
  Round1View,
  Round2Action,
  Round2Aggregation,
  Round2Answers,
  SurveyConfigState,
  SurveyResponseDoc
} from '../types/survey';
import { SLIDES, SURVEY_COUNT_SCALE_CONFIG, SURVEY_DURATION_MS } from '../content/slides';

export const HOURS_OPTIONS: Array<{ value: Round1Hours; label: string; shortLabel: string; color: string }> = [
  { value: 'lt1', label: 'Dưới 1 giờ', shortLabel: '< 1 giờ', color: '#2F6F6B' },
  { value: '1to3', label: '1–3 giờ', shortLabel: '1–3 giờ', color: '#C8963E' },
  { value: '3to5', label: '3–5 giờ', shortLabel: '3–5 giờ', color: '#B3261E' },
  { value: 'gt5', label: 'Trên 5 giờ', shortLabel: '> 5 giờ', color: '#1F1A17' }
];

export const CULTURE_OPTIONS: Array<{ value: Round1Culture; label: string; shortLabel: string; color: string }> = [
  { value: 'often', label: 'Thường xuyên', shortLabel: 'Thường xuyên', color: '#2F6F6B' },
  { value: 'sometimes', label: 'Thỉnh thoảng', shortLabel: 'Thỉnh thoảng', color: '#C8963E' },
  { value: 'rarely', label: 'Hiếm khi', shortLabel: 'Hiếm khi', color: '#B3261E' },
  { value: 'never', label: 'Không', shortLabel: 'Không', color: '#1F1A17' }
];

export const VIEW_OPTIONS: Array<{ value: Round1View; label: string; shortLabel: string; color: string }> = [
  { value: 'booster', label: 'Chủ yếu là BỆ PHÓNG', shortLabel: 'Bệ phóng', color: '#2F6F6B' },
  { value: 'barrier', label: 'Chủ yếu là LỰC CẢN', shortLabel: 'Lực cản', color: '#B3261E' },
  { value: 'depends', label: 'Tùy cách sử dụng', shortLabel: 'Tùy cách dùng', color: '#C8963E' }
];

export const ROUND2_ACTION_OPTIONS: Array<{
  value: Round2Action;
  label: string;
  shortLabel: string;
  color: string;
}> = [
  {
    value: 'follow',
    label: 'Theo dõi 1 kênh văn hóa Việt',
    shortLabel: 'Theo dõi kênh văn hóa',
    color: '#2F6F6B'
  },
  {
    value: 'share',
    label: 'Chia sẻ hoặc tạo 1 nội dung về văn hóa',
    shortLabel: 'Chia sẻ / tạo nội dung',
    color: '#C8963E'
  },
  {
    value: 'vietnamese',
    label: 'Dùng tiếng Việt chuẩn trên mạng xã hội',
    shortLabel: 'Tiếng Việt chuẩn',
    color: '#B3261E'
  },
  {
    value: 'reduce',
    label: 'Giảm 30 phút lướt mạng vô thức',
    shortLabel: 'Giảm 30p lướt vô thức',
    color: '#1F1A17'
  }
];

export function filterVisibleResponses(
  responses: SurveyResponseDoc[],
  round: 1 | 2,
  includeFake: boolean,
  clearedAtMs?: number
): SurveyResponseDoc[] {
  return responses.filter((item) => {
    if (item.round !== round) return false;
    if (!includeFake && item.fake === true) return false;
    if (clearedAtMs && item.createdAtMs > 0 && item.createdAtMs <= clearedAtMs) {
      return false;
    }
    return true;
  });
}

function buildDistribution<T extends string>(
  values: T[],
  options: Array<{ value: T; label: string; shortLabel: string; color: string }>,
  denominator: number
): ChartDatum[] {
  const counts = new Map<T, number>();
  for (const opt of options) {
    counts.set(opt.value, 0);
  }
  for (const val of values) {
    if (counts.has(val)) {
      counts.set(val, (counts.get(val) ?? 0) + 1);
    }
  }
  return options.map((opt) => {
    const count = counts.get(opt.value) ?? 0;
    const percent = denominator > 0 ? Math.round((count / denominator) * 100) : 0;
    return {
      key: opt.value,
      label: opt.label,
      shortLabel: opt.shortLabel,
      count,
      percent,
      color: opt.color
    };
  });
}

export function aggregateRound1(responses: SurveyResponseDoc[]): Round1Aggregation {
  const valid = responses.filter((r): r is SurveyResponseDoc & { answers: Round1Answers } => {
    if (r.round !== 1 || !r.answers || typeof r.answers !== 'object') return false;
    const a = r.answers as Partial<Round1Answers>;
    return Boolean(a.hours && a.culture && a.view);
  });

  const total = valid.length;
  return {
    totalResponses: total,
    hours: buildDistribution(
      valid.map((v) => v.answers.hours),
      HOURS_OPTIONS,
      total
    ),
    culture: buildDistribution(
      valid.map((v) => v.answers.culture),
      CULTURE_OPTIONS,
      total
    ),
    view: buildDistribution(
      valid.map((v) => v.answers.view),
      VIEW_OPTIONS,
      total
    )
  };
}

export function aggregateRound2(responses: SurveyResponseDoc[]): Round2Aggregation {
  const valid = responses.filter((r): r is SurveyResponseDoc & { answers: Round2Answers } => {
    if (r.round !== 2 || !r.answers || typeof r.answers !== 'object') return false;
    const a = r.answers as Partial<Round2Answers>;
    return Array.isArray(a.actions) && a.actions.length > 0;
  });

  const totalRespondents = valid.length;
  const allActions: Round2Action[] = [];
  for (const item of valid) {
    const unique = Array.from(new Set(item.answers.actions));
    for (const act of unique) {
      allActions.push(act);
    }
  }

  return {
    totalRespondents,
    totalActionsCommitted: allActions.length,
    actions: buildDistribution(allActions, ROUND2_ACTION_OPTIONS, totalRespondents)
  };
}

export function sortChartDataDesc(items: ChartDatum[]): ChartDatum[] {
  return [...items].sort((a, b) => b.count - a.count);
}

export function isValidRound1Answers(input: Partial<Round1Answers> | null | undefined): input is Round1Answers {
  if (!input) return false;
  return (
    HOURS_OPTIONS.some((o) => o.value === input.hours) &&
    CULTURE_OPTIONS.some((o) => o.value === input.culture) &&
    VIEW_OPTIONS.some((o) => o.value === input.view)
  );
}

export function isValidRound2Answers(input: Partial<Round2Answers> | null | undefined): input is Round2Answers {
  if (!input || !Array.isArray(input.actions) || input.actions.length < 1 || input.actions.length > 4) {
    return false;
  }
  return input.actions.every((a) => ROUND2_ACTION_OPTIONS.some((o) => o.value === a));
}

export function generateRehearsalResponses(round: 1 | 2, count = 32, baseTimestampMs = Date.now()): SurveyResponseDoc[] {
  const results: SurveyResponseDoc[] = [];
  const hoursPool: Round1Hours[] = ['lt1', '1to3', '1to3', '1to3', '3to5', '3to5', '3to5', '3to5', 'gt5', 'gt5'];
  const culturePool: Round1Culture[] = ['often', 'often', 'sometimes', 'sometimes', 'sometimes', 'sometimes', 'rarely', 'rarely', 'rarely', 'never'];
  const viewPool: Round1View[] = ['booster', 'booster', 'booster', 'depends', 'depends', 'depends', 'depends', 'depends', 'barrier', 'barrier'];

  const actionCombinations: Round2Action[][] = [
    ['follow', 'vietnamese'],
    ['follow'],
    ['vietnamese', 'reduce'],
    ['share', 'follow'],
    ['reduce'],
    ['follow', 'share', 'vietnamese'],
    ['vietnamese'],
    ['reduce', 'follow'],
    ['share', 'vietnamese'],
    ['follow', 'reduce', 'vietnamese', 'share']
  ];

  for (let i = 0; i < count; i++) {
    const id = `fake_${round}_${baseTimestampMs}_${i}`;
    if (round === 1) {
      results.push({
        id,
        round: 1,
        answers: {
          hours: hoursPool[i % hoursPool.length],
          culture: culturePool[(i * 3 + 1) % culturePool.length],
          view: viewPool[(i * 7 + 2) % viewPool.length]
        },
        createdAtMs: baseTimestampMs + i,
        fake: true
      });
    } else {
      results.push({
        id,
        round: 2,
        answers: {
          actions: actionCombinations[i % actionCombinations.length]
        },
        createdAtMs: baseTimestampMs + i,
        fake: true
      });
    }
  }
  return results;
}

export function computeScaledCounterSize(count: number): number {
  const { minSize, maxSize, minCount, maxCount } = SURVEY_COUNT_SCALE_CONFIG;
  if (count <= minCount) return minSize;
  if (count >= maxCount) return maxSize;
  const ratio = (count - minCount) / Math.max(1, maxCount - minCount);
  return Math.round(minSize + (maxSize - minSize) * ratio);
}

export function getEffectiveRemainingMs(
  live: Pick<LivePresentationState, 'surveyStatus' | 'closesAtMs' | 'pausedRemainingMs' | 'round1Open'>,
  serverNowMs: number
): number {
  const status = live.surveyStatus ?? (live.round1Open ? 'running' : 'idle');
  if (status === 'idle') return SURVEY_DURATION_MS;
  if (status === 'paused') {
    return Math.max(0, live.pausedRemainingMs ?? SURVEY_DURATION_MS);
  }
  if (status === 'closed') {
    return 0;
  }
  if (typeof live.closesAtMs === 'number') {
    return Math.max(0, live.closesAtMs - serverNowMs);
  }
  return SURVEY_DURATION_MS;
}

export function getAutoSurveyTransition(
  prevSlideNumber: number,
  nextSlideNumber: number,
  current: SurveyConfigState,
  nowMs = Date.now()
): Partial<SurveyConfigState> | null {
  if (prevSlideNumber === nextSlideNumber) return null;

  const status = current.surveyStatus ?? (current.round1Open ? 'running' : 'idle');
  if (nextSlideNumber === 4 && status === 'idle' && !current.round1Open) {
    return {
      round1Open: true,
      surveyStatus: 'running',
      closesAtMs: nowMs + SURVEY_DURATION_MS,
      pausedRemainingMs: null
    };
  }
  if (
    (prevSlideNumber === 4 || prevSlideNumber === 5) &&
    nextSlideNumber !== 4 &&
    nextSlideNumber !== 5 &&
    (current.round1Open || status === 'running')
  ) {
    return {
      round1Open: false,
      surveyStatus: 'closed',
      closesAtMs:
        typeof current.closesAtMs === 'number' && current.closesAtMs > nowMs
          ? nowMs
          : (current.closesAtMs ?? null),
      pausedRemainingMs: null
    };
  }

  return null;
}

export function getStepsCountForSlide(slideNumber: number, slidesList = SLIDES): number {
  const def = slidesList.find((s) => s.number === slideNumber);
  return def?.stepsCount ?? 0;
}

export function getInitialStepForSlide(_slideNumber: number, _slidesList = SLIDES): number {
  return 0;
}

export function advanceSlideOrStep(
  slide: number,
  step: number,
  slidesList = SLIDES
): { slide: number; step: number; slideChanged: boolean } {
  const maxSteps = getStepsCountForSlide(slide, slidesList);
  if (maxSteps > 0 && step < maxSteps) {
    return { slide, step: step + 1, slideChanged: false };
  }
  if (slide < slidesList.length) {
    const nextSlide = slide + 1;
    return {
      slide: nextSlide,
      step: getInitialStepForSlide(nextSlide, slidesList),
      slideChanged: true
    };
  }
  return { slide, step, slideChanged: false };
}

export function retreatSlideOrStep(
  slide: number,
  step: number,
  slidesList = SLIDES
): { slide: number; step: number; slideChanged: boolean } {
  const maxSteps = getStepsCountForSlide(slide, slidesList);
  if (maxSteps > 0 && step > 0) {
    return { slide, step: step - 1, slideChanged: false };
  }
  if (slide > 1) {
    const prevSlide = slide - 1;
    const prevMax = getStepsCountForSlide(prevSlide, slidesList);
    return {
      slide: prevSlide,
      step: prevMax > 0 ? prevMax : 0,
      slideChanged: true
    };
  }
  return { slide: 1, step: getInitialStepForSlide(1, slidesList), slideChanged: false };
}

export function getNextActionPreview(slideNumber: number, currentStep: number, slidesList = SLIDES): string {
  const def = slidesList.find((s) => s.number === slideNumber);
  if (!def) return '';
  if (def.stepsCount > 0 && currentStep < def.stepsCount) {
    const preview = def.stepPreviews[currentStep] ?? `Hiện bước ${currentStep + 1}/${def.stepsCount}`;
    return `Bước ${currentStep + 1}/${def.stepsCount}: ${preview}`;
  }
  const nextSlide = slidesList.find((s) => s.number === slideNumber + 1);
  if (nextSlide) {
    return `Chuyển sang Slide ${nextSlide.number}: ${nextSlide.title}`;
  }
  return 'Đã đến slide cuối cùng của bài thuyết trình.';
}
