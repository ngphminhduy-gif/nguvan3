import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceSlideOrStep,
  aggregateRound1,
  aggregateRound2,
  computeScaledCounterSize,
  filterVisibleResponses,
  generateRehearsalResponses,
  getAutoSurveyTransition,
  getEffectiveRemainingMs,
  getNextActionPreview,
  isValidRound1Answers,
  isValidRound2Answers,
  retreatSlideOrStep,
  sortChartDataDesc
} from './surveyLogic';
import {
  buildHashShareViewUrl,
  buildHashSurveyUrl,
  formatShortDisplayUrl,
  isReadOnlyShareHash,
  isViewerSessionLocked,
  lockViewerSession,
  parseHashRoute,
  validatePublicUrl
} from './routing';
import {
  calculateStageScale,
  classifySwipeGesture,
  collectImageCredits,
  formatSecondsClock,
  isProjectorAlive,
  shouldAcceptRapidAction
} from './presentationHelpers';
import { SLIDES, ALLOWED_ASSET_SLOTS, SURVEY_DURATION_MS, imageLayouts } from '../content/slides';
import { MOTION_TOKENS, getDurationSec } from '../styles/motionTokens';
import {
  buildPresetSwitchLayoutPatch,
  buildPromoteVaultSlotPatch,
  createHistoryState,
  duplicateSlideCard,
  mergeSlideWithOverride,
  parseOverridesBackup,
  pushHistoryState,
  redoHistoryState,
  resolveEffectiveImageLayout,
  resolveSlidesWithOverrides,
  sanitizeImageTransform,
  sanitizeMediaUrl,
  sanitizePlainText,
  sanitizePresentationOverrides,
  serializeOverridesBackup,
  snapPctToGrid,
  undoHistoryState
} from './slideOverrides';

test('parseHashRoute handles all 4 app views and legacy query fallback', () => {
  assert.deepEqual(parseHashRoute(''), { view: 'picker' });
  assert.deepEqual(parseHashRoute('#/'), { view: 'picker' });
  assert.deepEqual(parseHashRoute('#/chieu'), { view: 'chieu' });
  assert.deepEqual(parseHashRoute('#/dieu-hanh'), { view: 'dieu-hanh', autoRehearsal: false });
  assert.deepEqual(parseHashRoute('#/dieu-hanh?rehearsal=1'), { view: 'dieu-hanh', autoRehearsal: true });
  assert.deepEqual(parseHashRoute('#/khao-sat'), { view: 'khao-sat' });
  assert.deepEqual(parseHashRoute('#/khao-sat/1'), { view: 'khao-sat', round: 1 });
  assert.deepEqual(parseHashRoute('#/khao-sat/2'), { view: 'khao-sat', round: 2 });
  assert.deepEqual(parseHashRoute('#/xem'), { view: 'xem' });
  assert.deepEqual(parseHashRoute('#/xem/5'), { view: 'xem', initialSlide: 5 });
  assert.deepEqual(parseHashRoute('#/xem/99'), { view: 'xem', initialSlide: 12 });
  assert.equal(isReadOnlyShareHash('#/xem/5'), true);
  assert.equal(isReadOnlyShareHash('#/chieu'), false);
  assert.equal(isViewerSessionLocked(), false);
  lockViewerSession();
  assert.equal(buildHashShareViewUrl('https://lop12a.run.app/#/'), 'https://lop12a.run.app/#/xem');
  assert.deepEqual(parseHashRoute('', '?view=survey'), { view: 'khao-sat' });
  assert.deepEqual(parseHashRoute('', '?view=survey&round=2'), { view: 'khao-sat', round: 2 });
});

test('validatePublicUrl and buildHashSurveyUrl enforce https and warn on localhost/IP/iframe', () => {
  const empty = validatePublicUrl('   ', false);
  assert.equal(empty.isEmpty, true);
  assert.equal(buildHashSurveyUrl('', 1), '');

  const localWarn = validatePublicUrl('http://localhost:3000', false);
  assert.equal(localWarn.isValidHttps, false);
  assert.ok(localWarn.warnings.length >= 2);

  const ipWarn = validatePublicUrl('https://192.168.1.10:3000', false);
  assert.ok(ipWarn.warnings.some((w) => w.includes('Deploy')));

  const iframeWarn = validatePublicUrl('https://lop12a.run.app/', true);
  assert.equal(iframeWarn.isValidHttps, true);
  assert.ok(iframeWarn.warnings.length >= 1);

  const clean = validatePublicUrl('https://lop12a.run.app/#/', false);
  assert.equal(clean.isValidHttps, true);
  assert.equal(clean.warnings.length, 0);
  assert.equal(buildHashSurveyUrl(clean.normalizedUrl), 'https://lop12a.run.app/#/khao-sat');
  assert.equal(buildHashSurveyUrl(clean.normalizedUrl, 1), 'https://lop12a.run.app/#/khao-sat/1');
  assert.equal(formatShortDisplayUrl('https://lop12a.run.app/#/khao-sat'), 'lop12a.run.app/#/khao-sat');
});

test('progressive step navigation steps through 12 slides cleanly starting at step 0', () => {
  // Slide 1 (0 steps) -> Slide 2 (step 0 ghost of 4 steps)
  assert.deepEqual(advanceSlideOrStep(1, 0), { slide: 2, step: 0, slideChanged: true });
  assert.deepEqual(advanceSlideOrStep(2, 0), { slide: 2, step: 1, slideChanged: false });
  // Slide 3 (3 steps) -> Slide 4 (QR, 0 steps)
  assert.deepEqual(advanceSlideOrStep(3, 3), { slide: 4, step: 0, slideChanged: true });
  // Slide 6 (3 steps) -> Slide 7 (step 0 ghost of 3 steps)
  assert.deepEqual(advanceSlideOrStep(6, 2), { slide: 6, step: 3, slideChanged: false });
  assert.deepEqual(advanceSlideOrStep(6, 3), { slide: 7, step: 0, slideChanged: true });
  // Going back from slide 7 step 1 dims item 1 back to step 0; from step 0 returns to slide 6 step 3
  assert.deepEqual(retreatSlideOrStep(7, 1), { slide: 7, step: 0, slideChanged: false });
  assert.deepEqual(retreatSlideOrStep(7, 0), { slide: 6, step: 3, slideChanged: true });
  // Going back from slide 5 step 0 returns to slide 4 step 0
  assert.deepEqual(retreatSlideOrStep(5, 0), { slide: 4, step: 0, slideChanged: true });

  assert.ok(getNextActionPreview(6, 0).includes('Bước 1/3'));
  assert.ok(getNextActionPreview(6, 1).includes('Bước 2/3'));
  assert.ok(getNextActionPreview(6, 3).includes('Slide 7'));
});

test('filterVisibleResponses and aggregations work accurately', () => {
  const responses = [
    { id: '1_a', round: 1 as const, answers: { hours: '1to3' as const, culture: 'often' as const, view: 'booster' as const }, createdAtMs: 1000, fake: false },
    { id: '1_b', round: 1 as const, answers: { hours: '3to5' as const, culture: 'rarely' as const, view: 'barrier' as const }, createdAtMs: 3000, fake: false },
    { id: 'fake_1_1', round: 1 as const, answers: { hours: 'gt5' as const, culture: 'never' as const, view: 'depends' as const }, createdAtMs: 3500, fake: true },
    { id: '2_a', round: 2 as const, answers: { actions: ['follow' as const, 'vietnamese' as const] }, createdAtMs: 4000, fake: false }
  ];

  assert.equal(filterVisibleResponses(responses, 1, false).length, 2);
  assert.equal(filterVisibleResponses(responses, 1, true).length, 3);
  assert.equal(filterVisibleResponses(responses, 1, true, 2000).length, 2);

  const agg1 = aggregateRound1(filterVisibleResponses(responses, 1, false));
  assert.equal(agg1.totalResponses, 2);
  assert.equal(agg1.hours.find((h) => h.key === '1to3')?.percent, 50);

  const agg2 = aggregateRound2(filterVisibleResponses(responses, 2, false));
  assert.equal(agg2.totalRespondents, 1);
  assert.equal(agg2.totalActionsCommitted, 2);

  const sorted2 = sortChartDataDesc(agg2.actions);
  assert.ok(sorted2[0].count >= sorted2[1].count && sorted2[1].count >= sorted2[2].count);
});

test('validation, rehearsal generator, auto-survey transitions for 12 slides, countdown & counter scale pass', () => {
  assert.equal(isValidRound1Answers({ hours: 'lt1', culture: 'often', view: 'booster' }), true);
  assert.equal(isValidRound2Answers({ actions: ['follow'] }), true);
  assert.equal(isValidRound2Answers({ actions: [] }), false);

  const fake1 = generateRehearsalResponses(1, 20, 10000);
  assert.equal(fake1.length, 20);
  assert.ok(fake1.every((i) => i.fake === true));

  // Unified QR survey with 2:30 server countdown: auto-starts on slide 4, stays running on slide 5, closes when leaving {4, 5}
  const tNow = 1000000;
  assert.deepEqual(
    getAutoSurveyTransition(3, 4, { round1Open: false, round2Open: false, surveyStatus: 'idle' }, tNow),
    {
      round1Open: true,
      surveyStatus: 'running',
      closesAtMs: tNow + SURVEY_DURATION_MS,
      pausedRemainingMs: null
    }
  );
  assert.deepEqual(
    getAutoSurveyTransition(4, 5, { round1Open: true, round2Open: false, surveyStatus: 'running', closesAtMs: tNow + 60000 }, tNow),
    null
  );
  assert.deepEqual(
    getAutoSurveyTransition(5, 6, { round1Open: true, round2Open: false, surveyStatus: 'running', closesAtMs: tNow + 60000 }, tNow),
    {
      round1Open: false,
      surveyStatus: 'closed',
      closesAtMs: tNow,
      pausedRemainingMs: null
    }
  );
  assert.deepEqual(getAutoSurveyTransition(8, 9, { round1Open: false, round2Open: false, surveyStatus: 'closed' }, tNow), null);
  assert.deepEqual(getAutoSurveyTransition(10, 11, { round1Open: false, round2Open: false, surveyStatus: 'closed' }, tNow), null);
  assert.deepEqual(getAutoSurveyTransition(11, 12, { round1Open: false, round2Open: false, surveyStatus: 'closed' }, tNow), null);

  // Scaled counter grows smoothly from 120px (0) to 280px (40+)
  assert.equal(computeScaledCounterSize(0), 120);
  assert.equal(computeScaledCounterSize(20), 200);
  assert.equal(computeScaledCounterSize(40), 280);
  assert.equal(computeScaledCounterSize(99), 280);

  // Remaining clock states
  assert.equal(getEffectiveRemainingMs({ surveyStatus: 'idle', closesAtMs: null, pausedRemainingMs: null, round1Open: false }, tNow), SURVEY_DURATION_MS);
  assert.equal(getEffectiveRemainingMs({ surveyStatus: 'running', closesAtMs: tNow + 45000, pausedRemainingMs: null, round1Open: true }, tNow), 45000);
  assert.equal(getEffectiveRemainingMs({ surveyStatus: 'paused', closesAtMs: null, pausedRemainingMs: 90000, round1Open: false }, tNow), 90000);
  assert.equal(getEffectiveRemainingMs({ surveyStatus: 'closed', closesAtMs: tNow - 5000, pausedRemainingMs: null, round1Open: false }, tNow), 0);

  assert.equal(formatSecondsClock(75), '01:15');
  assert.ok(Math.abs(calculateStageScale(1920, 1080, 0) - 1) < 0.001);

  const credits = collectImageCredits(
    { slide1_hero: { slotId: 'slide1_hero', dataUrl: 'd', caption: 'Ảnh: Wikimedia', updatedAt: 1 } },
    ['slide1_hero']
  );
  assert.deepEqual(credits, [{ slotId: 'slide1_hero', caption: 'Ảnh: Wikimedia' }]);
});

test('motion tokens, slide effect config integrity, and full reversible step navigation pass', () => {
  assert.equal(MOTION_TOKENS.durationMs.fast, 200);
  assert.equal(MOTION_TOKENS.durationMs.medium, 400);
  assert.equal(MOTION_TOKENS.durationMs.slow, 700);
  assert.equal(MOTION_TOKENS.durationMs.reduced, 150);
  assert.ok(MOTION_TOKENS.staggerMs >= 80 && MOTION_TOKENS.staggerMs <= 120);
  assert.ok(MOTION_TOKENS.parallaxMaxPx <= 8);
  assert.equal(getDurationSec('slow', false), 0.7);
  assert.equal(getDurationSec('slow', true), 0.15);

  assert.equal(SLIDES.length, 12);
  for (const s of SLIDES) {
    assert.ok(
      s.transitionMode === 'morph' ||
      s.transitionMode === 'fade-through' ||
      s.transitionMode === 'slide-push' ||
      s.transitionMode === 'zoom-through' ||
      s.transitionMode === 'return-drum'
    );
    assert.ok(s.effects !== undefined);
    if (s.stepsCount > 0) {
      assert.equal(s.stepPreviews.length, s.stepsCount);
    }
  }

  // Forward all the way from slide 1 to slide 12 step end, then reverse back identically
  const trail: Array<{ slide: number; step: number }> = [{ slide: 1, step: 0 }];
  let cur = { slide: 1, step: 0 };
  for (let i = 0; i < 60; i++) {
    const next = advanceSlideOrStep(cur.slide, cur.step);
    if (next.slide === cur.slide && next.step === cur.step) break;
    cur = { slide: next.slide, step: next.step };
    trail.push(cur);
  }
  assert.equal(cur.slide, 12);
  assert.equal(cur.step, SLIDES[11].stepsCount);

  for (let i = trail.length - 1; i > 0; i--) {
    const back = retreatSlideOrStep(trail[i].slide, trail[i].step);
    assert.deepEqual({ slide: back.slide, step: back.step }, trail[i - 1]);
  }
});

test('console safety helpers guard rapid Next clicks, swipe gestures, and projector presence', () => {
  assert.equal(shouldAcceptRapidAction(1000, 1100, 150), false);
  assert.equal(shouldAcceptRapidAction(1000, 1149, 150), false);
  assert.equal(shouldAcceptRapidAction(1000, 1150, 150), true);

  assert.equal(classifySwipeGesture(-80, 10), 'next');
  assert.equal(classifySwipeGesture(80, -15), 'prev');
  assert.equal(classifySwipeGesture(-25, 0), null);
  assert.equal(classifySwipeGesture(-60, 55), null);

  assert.equal(isProjectorAlive(10000, 14000, 7000), true);
  assert.equal(isProjectorAlive(10000, 18000, 7000), false);
  assert.equal(isProjectorAlive(null, 18000, 7000), false);
});

test('slideOverrides sanitization strips HTML brackets, enforces bounds, and preserves base SLIDES', () => {
  const dirty = '<script>alert(1)</script>Tiêu đề mới';
  const clean = sanitizePlainText(dirty, 30);
  assert.equal(clean.includes('<'), false);
  assert.equal(clean.includes('>'), false);
  assert.ok(clean.startsWith('scriptalert(1)/scriptTiêu đề'));

  assert.equal(sanitizeMediaUrl('https://cdn.example.com/intro.mp4'), 'https://cdn.example.com/intro.mp4');
  assert.equal(sanitizeMediaUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeMediaUrl('/assets/demo.mp4'), '/assets/demo.mp4');

  const sanitized = sanitizePresentationOverrides({
    version: 1,
    groupName: '  Nhóm 1 · 12A1  ',
    shareViewEnabled: false,
    slides: {
      1: {
        title: '<b>Tiêu đề</b>',
        speakerNotes: 'Ghi chú đã sửa',
        videoUrl: 'https://cdn.example.com/clip.mp4',
        imageLayout: {
          frameMeta: {
            slide1_hero: { opacity: 45, brightness: 120, widthPct: 125, heightPct: 90 }
          },
          cardSizes: {
            's2-1': { wPct: 95, hPct: 110 }
          }
        }
      },
      99: { title: 'Không hợp lệ' }
    }
  });
  assert.equal(sanitized.shareViewEnabled, false);
  assert.equal(sanitized.slides[99], undefined);
  assert.equal(sanitized.slides[1]?.title, 'bTiêu đề/b');
  assert.equal(sanitized.slides[1]?.videoUrl, 'https://cdn.example.com/clip.mp4');
  assert.deepEqual(sanitized.slides[1]?.imageLayout?.frameMeta?.slide1_hero, {
    opacity: 45,
    brightness: 120,
    widthPct: 125,
    heightPct: 90
  });
  assert.deepEqual(sanitized.slides[1]?.imageLayout?.cardSizes?.['s2-1'], { wPct: 95, hPct: 110 });

  const baseTitle = SLIDES[0].title;
  const merged = mergeSlideWithOverride(SLIDES[0], sanitized.slides[1]);
  assert.equal(merged.title, 'bTiêu đề/b');
  assert.equal(SLIDES[0].title, baseTitle);

  const resolved = resolveSlidesWithOverrides(SLIDES, {
    version: 1,
    slides: {
      2: {
        cards: [
          { id: 'c1', title: 'T1', description: 'D1' },
          { id: 'c2', title: 'T2', description: 'D2' },
          { id: 'c3', title: 'T3', description: 'D3' },
          { id: 'c4', title: 'T4', description: 'D4' },
          { id: 'c5', title: 'T5', description: 'D5' }
        ],
        stepPreviews: ['B1', 'B2', 'B3', 'B4', 'B5']
      }
    },
    updatedAtMs: 123
  });
  assert.equal(resolved[1].stepsCount, 5);
  assert.deepEqual(advanceSlideOrStep(2, 4, resolved), { slide: 2, step: 5, slideChanged: false });
  assert.ok(getNextActionPreview(2, 4, resolved).includes('B5'));
});

test('overrides history supports >= 35 undo/redo steps and JSON backup validates cleanly', () => {
  let history = createHistoryState({ version: 1, slides: {}, updatedAtMs: 1 });
  for (let i = 1; i <= 35; i++) {
    history = pushHistoryState(history, {
      version: 1,
      slides: { 1: { title: `Tiêu đề lần ${i}` } },
      updatedAtMs: i
    });
  }
  assert.equal(history.past.length, 35);
  assert.equal(history.present.slides[1]?.title, 'Tiêu đề lần 35');

  for (let i = 0; i < 35; i++) {
    history = undoHistoryState(history);
  }
  assert.equal(history.past.length, 0);
  assert.equal(history.present.slides[1]?.title, undefined);
  assert.equal(history.future.length, 35);

  history = redoHistoryState(history);
  assert.equal(history.present.slides[1]?.title, 'Tiêu đề lần 1');

  const json = serializeOverridesBackup(history.present);
  const parsedOk = parseOverridesBackup(json);
  assert.equal(parsedOk.ok, true);
  assert.equal(parsedOk.overrides?.slides[1]?.title, 'Tiêu đề lần 1');

  const parsedBad = parseOverridesBackup('{"invalid": true}');
  assert.equal(parsedBad.ok, false);

  const clampedTransform = sanitizeImageTransform({
    offsetX: 120,
    offsetY: -80,
    zoom: 5,
    fit: 'contain',
    radius: 'full',
    rotateDeg: 90
  });
  assert.deepEqual(clampedTransform, {
    offsetX: 50,
    offsetY: -50,
    zoom: 2.5,
    fit: 'contain',
    radius: 'full',
    rotateDeg: 90
  });
});

test('full-screen editor routing, QR preset restrictions, and multi-frame credits pass', () => {
  assert.deepEqual(parseHashRoute('#/dieu-hanh/sua'), { view: 'dieu-hanh-sua' });
  assert.deepEqual(parseHashRoute('#/dieu-hanh/sua?foo=bar'), { view: 'dieu-hanh-sua' });

  // S4 locks QR slide to 'none'; S5, S9, S10, S11 allow all 3 presets + 'none'
  assert.equal(SLIDES[7].stepsCount, 2);
  assert.equal(SLIDES[8].stepsCount, 4);
  assert.equal(SLIDES[9].stepsCount, 3);
  assert.equal(SLIDES[10].stepsCount, 2);
  assert.deepEqual(SLIDES[3].allowedImageLayouts, ['none']);
  assert.deepEqual(SLIDES[4].allowedImageLayouts, ['none', 'side-large', 'strip-3', 'grid-2x2']);
  assert.deepEqual(SLIDES[8].allowedImageLayouts, ['none', 'side-large', 'strip-3', 'grid-2x2']);
  assert.deepEqual(SLIDES[9].allowedImageLayouts, ['none', 'side-large', 'strip-3', 'grid-2x2']);
  assert.deepEqual(SLIDES[10].allowedImageLayouts, ['none', 'side-large', 'strip-3', 'grid-2x2']);

  const credits = collectImageCredits(
    {
      slide1_hero: { slotId: 'slide1_hero', dataUrl: 'd1', caption: 'Bảo tàng Lịch sử', updatedAt: 1 },
      slide2_f2: { slotId: 'slide2_f2', dataUrl: 'd2', caption: 'Tư liệu VTV7', updatedAt: 2 },
      slide2_f3: { slotId: 'slide2_f3', dataUrl: 'd2b', caption: 'Tư liệu VTV7', updatedAt: 3 },
      slide6_f3: { slotId: 'slide6_f3', dataUrl: '', caption: 'Không có ảnh nên bỏ qua', updatedAt: 4 }
    },
    ALLOWED_ASSET_SLOTS
  );
  assert.deepEqual(credits, [
    { slotId: 'slide1_hero', caption: 'Bảo tàng Lịch sử' },
    { slotId: 'slide2_f2', caption: 'Tư liệu VTV7' }
  ]);
});

test('non-destructive preset switch, vault promotion, card duplication, and grid snapping work cleanly', () => {
  const slide2 = SLIDES[1];
  const assets = {
    slide2_main: { slotId: 'slide2_main' as const, dataUrl: 'img1', caption: 'Ảnh 1', updatedAt: 1 },
    slide2_f2: { slotId: 'slide2_f2' as const, dataUrl: 'img2', caption: 'Ảnh 2', updatedAt: 2 },
    slide2_f3: { slotId: 'slide2_f3' as const, dataUrl: 'img3', caption: 'Ảnh 3', updatedAt: 3 },
    slide2_f4: { slotId: 'slide2_f4' as const, dataUrl: 'img4', caption: 'Ảnh 4', updatedAt: 4 }
  };

  // Switch from 4-frame grid to 1-frame side-large: 1 active, 3 safely preserved in vault
  const toSide = buildPresetSwitchLayoutPatch(slide2, undefined, 'side-large', assets);
  assert.equal(toSide.presetId, 'side-large');
  assert.deepEqual(toSide.activeSlotIds, ['slide2_main']);
  assert.deepEqual(toSide.vaultSlotIds, ['slide2_f2', 'slide2_f3', 'slide2_f4']);

  // Promote a vault image into active frame swaps cleanly without losing displaced photo
  const promoted = buildPromoteVaultSlotPatch(slide2, { imageLayout: toSide }, 'slide2_f3', assets, 0);
  assert.deepEqual(promoted.activeSlotIds, ['slide2_f3']);
  assert.ok(promoted.vaultSlotIds?.includes('slide2_main'));
  assert.ok(promoted.vaultSlotIds?.includes('slide2_f2'));
  assert.ok(promoted.vaultSlotIds?.includes('slide2_f4'));

  // Switch to 'none': all 4 remain safely in vault
  const toNone = buildPresetSwitchLayoutPatch(slide2, { imageLayout: promoted }, 'none', assets);
  const resolvedNone = resolveEffectiveImageLayout(slide2, { imageLayout: toNone }, assets);
  assert.equal(resolvedNone.activeSlots.length, 0);
  assert.equal(resolvedNone.vaultSlots.length, 4);

  // Duplicate card respects max bounds and generates distinct ID
  const duped = duplicateSlideCard(slide2.cards ?? [], 0, 6);
  assert.equal(duped.length, (slide2.cards?.length ?? 0) + 1);
  assert.notEqual(duped[0].id, duped[1].id);
  assert.ok(duped[1].title.includes('(bản sao)'));
  const maxed = duplicateSlideCard(duped, 0, duped.length);
  assert.equal(maxed.length, duped.length);

  // Grid snapping snaps near zero cleanly and rounds elsewhere
  assert.equal(snapPctToGrid(0.9), 0);
  assert.equal(snapPctToGrid(-1.1), 0);
  assert.equal(snapPctToGrid(4.6), 5);
});

test('imageLayouts declarations for S2, S6, S7, S8 match 1920x1080 bounds and reveal specs', () => {
  for (const slideNum of [2, 6, 7, 8] as const) {
    const cfg = imageLayouts[slideNum];
    assert.ok(cfg, `Missing imageLayouts[${slideNum}]`);
    assert.equal(cfg.canvasWidth, 1920);
    assert.equal(cfg.canvasHeight, 1080);
    assert.equal(cfg.marginX, 80);
    assert.equal(cfg.contentWidth, 1760);
    assert.equal(cfg.contentHeight, 760);
  }

  // S2: 1210px 2x2 grid (589x364 cards) + 518px right column with 2 frames (518x364) at reveal steps 2 & 4
  const s2 = imageLayouts[2];
  assert.equal(s2.gridWidth, 1210);
  assert.equal(s2.cardWidth, 589);
  assert.equal(s2.cardHeight, 364);
  assert.equal(s2.imageColWidth, 518);
  assert.equal(s2.frames.length, 2);
  assert.equal(s2.frames[0].width, 518);
  assert.equal(s2.frames[0].height, 364);
  assert.equal(s2.frames[0].badgeTone, 'jade');
  assert.equal(s2.frames[0].revealStep, 2);
  assert.equal(s2.frames[1].badgeTone, 'crimson');
  assert.equal(s2.frames[1].revealStep, 4);

  // S6 & S7 share identical 3-column 560px grid for smooth tone-morph (S6: 340px top images; S7: 300px bottom images + 32px gap)
  const s6 = imageLayouts[6];
  const s7 = imageLayouts[7];
  assert.equal(s6.colWidth, 560);
  assert.equal(s6.gapX, 40);
  assert.equal(s6.frames.length, 3);
  assert.deepEqual(s6.frames.map((f) => [f.width, f.height, f.revealStep]), [
    [560, 340, 1],
    [560, 340, 2],
    [560, 340, 3]
  ]);
  assert.equal(s7.colWidth, 560);
  assert.equal(s7.gapX, 40);
  assert.equal(s7.gapY, 32);
  assert.equal(s7.frames.length, 3);
  assert.deepEqual(
    s7.frames.map((f) => [f.slotId, f.colIndex, f.width, f.height, f.badgeText, f.badgeTone, f.revealStep]),
    [
      ['slide7_main', 0, 560, 300, 'Minh chứng', 'crimson', 1],
      ['slide7_f2', 1, 560, 300, 'Minh chứng', 'crimson', 2],
      ['slide7_f3', 2, 560, 300, 'Minh chứng', 'crimson', 3]
    ]
  );
  assert.equal(SLIDES[6].defaultImageLayout, 'strip-3');

  // Migrated old slide7_main stays in col 1 and extra slot slide7_f4 is safely preserved in vault
  const resolvedS7 = resolveEffectiveImageLayout(SLIDES[6], undefined, {
    slide7_main: { slotId: 'slide7_main', dataUrl: 'old-wide-img', caption: 'Nguồn cũ', updatedAt: 1 },
    slide7_f4: { slotId: 'slide7_f4', dataUrl: 'extra-img', caption: 'Ảnh dư', updatedAt: 2 }
  });
  assert.equal(resolvedS7.activeSlots[0], 'slide7_main');
  assert.ok(resolvedS7.activeSlots.includes('slide7_f4') || resolvedS7.vaultSlots.includes('slide7_f4'));

  // S8: 2 equal 840px columns, max 840x400 image shrinking min 360px
  const s8 = imageLayouts[8];
  assert.equal(s8.colWidth, 840);
  assert.equal(s8.gapX, 80);
  assert.equal(s8.frames.length, 2);
  assert.equal(s8.frames[0].width, 840);
  assert.equal(s8.frames[0].height, 400);
  assert.equal(s8.frames[0].minHeight, 360);
  assert.equal(s8.frames[0].revealStep, 1);
  assert.equal(s8.frames[1].revealStep, 2);
});


