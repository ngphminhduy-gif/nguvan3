import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Lock,
  PauseCircle,
  ShieldCheck
} from 'lucide-react';
import { SURVEY_DURATION_MS, SURVEY_GRACE_MS } from '../content/slides';
import { formatSecondsClock } from '../utils/presentationHelpers';
import {
  CULTURE_OPTIONS,
  HOURS_OPTIONS,
  isValidRound1Answers,
  isValidRound2Answers,
  ROUND2_ACTION_OPTIONS,
  VIEW_OPTIONS
} from '../utils/surveyLogic';
import { DEFAULT_LIVE_STATE, surveyStore, type SyncBackendMode } from '../services/surveyStore';
import type {
  LivePresentationState,
  Round1Answers,
  Round1Culture,
  Round1Hours,
  Round1View,
  Round2Action
} from '../types/survey';

interface SurveyViewProps {
  round?: 1 | 2;
}

export const SurveyView: React.FC<SurveyViewProps> = ({ round }) => {
  const isCombined = round === undefined;

  const [backendMode, setBackendMode] = useState<SyncBackendMode>('connecting');
  const [live, setLive] = useState<LivePresentationState>(DEFAULT_LIVE_STATE);
  const [nowMs, setNowMs] = useState<number>(() => surveyStore.getServerNowMs());

  const [p1Submitted, setP1Submitted] = useState<boolean>(false);
  const [p2Submitted, setP2Submitted] = useState<boolean>(false);
  const [checkingDuplicate, setCheckingDuplicate] = useState<boolean>(true);
  const [hasStartedSession, setHasStartedSession] = useState<boolean>(false);

  const [activePart, setActivePart] = useState<1 | 2>(() => (round === 2 ? 2 : 1));
  const [step, setStep] = useState<number>(1);

  const [hours, setHours] = useState<Round1Hours | undefined>(undefined);
  const [culture, setCulture] = useState<Round1Culture | undefined>(undefined);
  const [view, setView] = useState<Round1View | undefined>(undefined);
  const [actions, setActions] = useState<Round2Action[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitErrorCode, setSubmitErrorCode] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  useEffect(() => {
    const unsub = surveyStore.subscribe((snap) => {
      setBackendMode(snap.mode);
      setLive(snap.live);
      setNowMs(surveyStore.getServerNowMs());
    });
    return unsub;
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(surveyStore.getServerNowMs());
    }, 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    setCheckingDuplicate(true);

    const check = async () => {
      if (isCombined) {
        const [done1, done2] = await Promise.all([
          surveyStore.checkAlreadySubmitted(1),
          surveyStore.checkAlreadySubmitted(2)
        ]);
        if (!active) return;
        setP1Submitted(done1);
        setP2Submitted(done2);
        if (done1 && !done2) {
          setActivePart(2);
        }
        setCheckingDuplicate(false);
        return;
      }

      const done = await surveyStore.checkAlreadySubmitted(round);
      if (!active) return;
      if (round === 1) {
        setP1Submitted(done);
        setActivePart(1);
      } else {
        setP2Submitted(done);
        setActivePart(2);
      }
      setCheckingDuplicate(false);
    };

    void check();
    return () => {
      active = false;
    };
  }, [isCombined, round, backendMode]);

  const effectiveStatus = live.surveyStatus ?? (live.round1Open ? 'running' : 'idle');
  const hasClosesAt = typeof live.closesAtMs === 'number';
  const mainRemainingMs = hasClosesAt
    ? Math.max(0, (live.closesAtMs as number) - nowMs)
    : effectiveStatus === 'paused'
      ? Math.max(0, live.pausedRemainingMs ?? SURVEY_DURATION_MS)
      : SURVEY_DURATION_MS;

  const isLegacyExplicitOpen =
    (round === 1 && live.round1Open) ||
    (round === 2 && (live.round2Open || live.round1Open)) ||
    (isCombined && live.round1Open);

  const isActivelyOpen =
    (effectiveStatus === 'running' || (effectiveStatus !== 'closed' && effectiveStatus !== 'paused' && isLegacyExplicitOpen)) &&
    (!hasClosesAt || nowMs < (live.closesAtMs as number));

  const isPaused = effectiveStatus === 'paused';

  const graceRemainingMs =
    hasStartedSession &&
    hasClosesAt &&
    nowMs >= (live.closesAtMs as number) &&
    nowMs <= (live.closesAtMs as number) + SURVEY_GRACE_MS &&
    effectiveStatus !== 'idle'
      ? Math.max(0, (live.closesAtMs as number) + SURVEY_GRACE_MS - nowMs)
      : 0;
  const inGrace = graceRemainingMs > 0;

  useEffect(() => {
    if (!checkingDuplicate && isActivelyOpen && !hasStartedSession) {
      setHasStartedSession(true);
    }
  }, [checkingDuplicate, isActivelyOpen, hasStartedSession]);

  const alreadyCompleted = isCombined
    ? p1Submitted && p2Submitted
    : round === 1
      ? p1Submitted
      : p2Submitted;

  const isClosed = !isActivelyOpen && !inGrace && !isPaused;
  const isClosedExplicitly =
    effectiveStatus === 'closed' ||
    (hasClosesAt && nowMs > (live.closesAtMs as number) + SURVEY_GRACE_MS);

  const totalSteps = activePart === 1 ? 3 : 1;
  const currentPartStep = activePart === 1 ? step : 1;
  const progressPercent = isCombined
    ? Math.round((((activePart === 1 ? step : 4) / 4) * 100))
    : Math.round((currentPartStep / totalSteps) * 100);

  const toggleAction = (val: Round2Action) => {
    setActions((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
    setSubmitError(null);
    setSubmitErrorCode(null);
  };

  const canProceedCurrentStep = () => {
    if (activePart === 2) return actions.length >= 1;
    if (step === 1) return Boolean(hours);
    if (step === 2) return Boolean(culture);
    return Boolean(view);
  };

  const handleSubmitPart1AndAdvance = async () => {
    setSubmitError(null);
    setSubmitErrorCode(null);

    const payload: Partial<Round1Answers> = { hours, culture, view };
    if (!isValidRound1Answers(payload)) {
      setSubmitError('Vui lòng chọn đầy đủ câu trả lời trước khi tiếp tục.');
      return;
    }

    setIsSubmitting(true);
    const res = await surveyStore.submitStudentResponse(1, payload);
    setIsSubmitting(false);

    if (res.ok || res.reason === 'already_submitted') {
      setP1Submitted(true);
      if (isCombined) {
        setActivePart(2);
        setStep(1);
      } else {
        if (res.ok) setSubmittedSuccess(true);
      }
      return;
    }

    setSubmitError(res.reason ?? 'Không thể gửi Phần 1.');
    setSubmitErrorCode(res.errorCode ?? null);
  };

  const handleSubmitPart2 = async () => {
    setSubmitError(null);
    setSubmitErrorCode(null);

    const payload = { actions };
    if (!isValidRound2Answers(payload)) {
      setSubmitError('Vui lòng chọn ít nhất 1 hành động.');
      return;
    }

    setIsSubmitting(true);
    const res = await surveyStore.submitStudentResponse(2, payload);
    setIsSubmitting(false);

    if (res.ok) {
      setSubmittedSuccess(true);
      setP2Submitted(true);
    } else if (res.reason === 'already_submitted') {
      setP2Submitted(true);
    } else {
      setSubmitError(res.reason ?? 'Không thể gửi câu trả lời.');
      setSubmitErrorCode(res.errorCode ?? null);
    }
  };

  const mainRemainingSec = Math.ceil(mainRemainingMs / 1000);
  const graceRemainingSec = Math.ceil(graceRemainingMs / 1000);

  return (
    <div className="min-h-screen bg-[#F6EEDC] text-[#1F1A17]">
      <header className="border-b border-[#C8963E]/35 bg-[#FBF8F1]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="text-xs font-bold tracking-wider text-[#B3261E]">
              {isCombined
                ? `NGỮ VĂN 12 · PHẦN ${activePart}/2`
                : `NGỮ VĂN 12 · PHẦN ${round}`}
            </div>
            <h1 className="font-display text-lg font-bold text-[#1F1A17]">
              Bệ phóng hay Lực cản?
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            {(isActivelyOpen || isPaused || inGrace) && (
              <div
                data-testid="student-countdown-pill"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                  inGrace || mainRemainingSec <= 10
                    ? 'border-[#B3261E]/50 bg-[#B3261E]/10 text-[#B3261E]'
                    : 'border-[#C8963E]/45 bg-white text-[#1F1A17]'
                }`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {inGrace
                    ? `+${graceRemainingSec}s`
                    : formatSecondsClock(mainRemainingSec)}
                </span>
              </div>
            )}

            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2F6F6B]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Khảo sát ẩn danh</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-2xl flex-col px-5 py-6">
        {checkingDuplicate || backendMode === 'connecting' ? (
          <div className="rounded-2xl border border-[#C8963E]/35 bg-[#FBF8F1] p-8 text-center">
            <p className="text-base font-medium text-[#1F1A17]/80">
              Đang kết nối khảo sát lớp học…
            </p>
          </div>
        ) : submittedSuccess ? (
          <div
            data-testid="survey-thank-you"
            className="rounded-3xl border border-[#2F6F6B]/35 bg-[#FBF8F1] p-8 text-center shadow-xs"
          >
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#2F6F6B]/12 text-[#2F6F6B]">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1F1A17]">
              Cảm ơn bạn! Hãy nhìn lên màn hình chiếu
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#1F1A17]/80">
              {isCombined
                ? 'Cả 2 phần khảo sát ẩn danh của bạn đã được ghi nhận và đang cập nhật trực tiếp trên màn hình lớp.'
                : 'Câu trả lời ẩn danh của bạn đã được ghi nhận và đang cập nhật trực tiếp trên biểu đồ.'}
            </p>
          </div>
        ) : alreadyCompleted ? (
          <div
            data-testid="survey-already-joined"
            className="rounded-3xl border border-[#2F6F6B]/35 bg-[#FBF8F1] p-8 text-center shadow-xs"
          >
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#2F6F6B]/12 text-[#2F6F6B]">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1F1A17]">
              Bạn đã tham gia
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#1F1A17]/80">
              Thiết bị này đã gửi câu trả lời cho buổi khảo sát này rồi. Hãy theo dõi kết quả trên màn hình chiếu nhé!
            </p>
          </div>
        ) : isPaused ? (
          <div className="rounded-3xl border border-[#C8963E]/45 bg-[#FBF8F1] p-8 text-center shadow-xs">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#C8963E]/15 text-[#855814]">
              <PauseCircle className="h-9 w-9" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1F1A17]">
              Khảo sát đang tạm dừng
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#1F1A17]/75">
              Người điều hành đang tạm dừng đồng hồ ({formatSecondsClock(mainRemainingSec)} còn lại). Lựa chọn của bạn vẫn được giữ nguyên.
            </p>
          </div>
        ) : isClosed ? (
          <div
            data-testid="survey-closed-notice"
            className="rounded-3xl border border-[#C8963E]/40 bg-[#FBF8F1] p-8 text-center shadow-xs"
          >
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#B3261E]/10 text-[#B3261E]">
              <Lock className="h-9 w-9" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1F1A17]">
              {isClosedExplicitly ? 'Khảo sát đã đóng' : 'Khảo sát chưa mở hoặc đã đóng'}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#1F1A17]/75">
              {isClosedExplicitly
                ? 'Cảm ơn các bạn đã theo dõi. Vui lòng xem tổng kết số liệu trên màn hình chiếu.'
                : 'Vui lòng đợi người điều hành chuyển tới slide mã QR hoặc mở khảo sát.'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {inGrace && (
              <div
                data-testid="survey-grace-banner"
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#B3261E]/45 bg-[#B3261E]/10 px-4 py-3 text-sm font-bold text-[#B3261E]"
              >
                <span>Đã hết giờ — bạn có thêm thời gian hoàn tất bài gửi:</span>
                <span className="tabular-nums text-base">{graceRemainingSec}s</span>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm font-semibold text-[#1F1A17]/80">
                <span>
                  {isCombined
                    ? activePart === 1
                      ? `Phần 1/2 · Câu ${step}/3`
                      : 'Phần 2/2 · Cam kết hành động'
                    : activePart === 1
                      ? `Câu ${step}/3`
                      : 'Cam kết hành động'}
                </span>
                <span className="tabular-nums">{progressPercent}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E8DEC8]">
                <div
                  className="h-full rounded-full bg-[#2F6F6B] transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="rounded-3xl border border-[#C8963E]/40 bg-[#FBF8F1] p-6 shadow-xs sm:p-8">
              {activePart === 1 && step === 1 && (
                <div className="space-y-4">
                  <h2 className="font-display text-2xl leading-snug font-bold text-[#1F1A17]">
                    Bạn dùng mạng xã hội khoảng bao nhiêu giờ mỗi ngày?
                  </h2>
                  <div className="space-y-3">
                    {HOURS_OPTIONS.map((opt) => {
                      const selected = hours === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setHours(opt.value);
                            setSubmitError(null);
                          }}
                          className={`flex min-h-[58px] w-full items-center justify-between rounded-2xl border-2 px-5 py-3.5 text-left text-lg font-semibold transition-all ${
                            selected
                              ? 'border-[#2F6F6B] bg-[#2F6F6B] text-white'
                              : 'border-[#1F1A17]/15 bg-white text-[#1F1A17] hover:border-[#C8963E]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {selected && <Check className="h-5 w-5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activePart === 1 && step === 2 && (
                <div className="space-y-4">
                  <h2 className="font-display text-2xl leading-snug font-bold text-[#1F1A17]">
                    Gần đây bạn có xem nội dung về văn hóa Việt (áo dài, lễ hội, nhạc dân gian, lịch sử…) trên mạng xã hội không?
                  </h2>
                  <div className="space-y-3">
                    {CULTURE_OPTIONS.map((opt) => {
                      const selected = culture === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setCulture(opt.value);
                            setSubmitError(null);
                          }}
                          className={`flex min-h-[58px] w-full items-center justify-between rounded-2xl border-2 px-5 py-3.5 text-left text-lg font-semibold transition-all ${
                            selected
                              ? 'border-[#2F6F6B] bg-[#2F6F6B] text-white'
                              : 'border-[#1F1A17]/15 bg-white text-[#1F1A17] hover:border-[#C8963E]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {selected && <Check className="h-5 w-5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activePart === 1 && step === 3 && (
                <div className="space-y-4">
                  <h2 className="font-display text-2xl leading-snug font-bold text-[#1F1A17]">
                    Theo bạn, mạng xã hội đối với việc gìn giữ bản sắc văn hóa của người trẻ là…
                  </h2>
                  <div className="space-y-3">
                    {VIEW_OPTIONS.map((opt) => {
                      const selected = view === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setView(opt.value);
                            setSubmitError(null);
                          }}
                          className={`flex min-h-[60px] w-full items-center justify-between rounded-2xl border-2 px-5 py-3.5 text-left text-lg font-semibold transition-all ${
                            selected
                              ? 'border-[#B3261E] bg-[#B3261E] text-white'
                              : 'border-[#1F1A17]/15 bg-white text-[#1F1A17] hover:border-[#C8963E]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          {selected && <Check className="h-5 w-5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activePart === 2 && (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-display text-2xl leading-snug font-bold text-[#1F1A17]">
                      Tuần này tôi sẽ…
                    </h2>
                    <p className="mt-1 text-sm font-medium text-[#1F1A17]/70">
                      Có thể chọn nhiều hành động (tối thiểu 1).
                    </p>
                  </div>
                  <div className="space-y-3">
                    {ROUND2_ACTION_OPTIONS.map((opt) => {
                      const selected = actions.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => toggleAction(opt.value)}
                          className={`flex min-h-[62px] w-full items-center justify-between gap-3 rounded-2xl border-2 px-5 py-3.5 text-left text-lg font-semibold transition-all ${
                            selected
                              ? 'border-[#2F6F6B] bg-[#2F6F6B] text-white'
                              : 'border-[#1F1A17]/15 bg-white text-[#1F1A17] hover:border-[#C8963E]'
                          }`}
                        >
                          <span>{opt.label}</span>
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                              selected
                                ? 'border-white bg-white text-[#2F6F6B]'
                                : 'border-[#1F1A17]/30 bg-white'
                            }`}
                          >
                            {selected && <Check className="h-4 w-4 stroke-[3]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {submitError && (
                <div className="mt-4 rounded-xl bg-[#B3261E]/10 px-4 py-3 text-sm font-semibold text-[#B3261E]">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                  {submitErrorCode && (
                    <div className="mt-1 text-xs opacity-80">Mã lỗi: {submitErrorCode}</div>
                  )}
                </div>
              )}

              <div className="mt-7 flex items-center gap-3">
                {activePart === 1 && step > 1 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => Math.max(1, s - 1))}
                    className="inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border border-[#1F1A17]/25 px-5 text-base font-semibold text-[#1F1A17] hover:bg-[#EDE2C8]"
                  >
                    <ArrowLeft className="h-5 w-5" />
                    Quay lại
                  </button>
                )}

                {activePart === 1 && step < 3 ? (
                  <button
                    type="button"
                    disabled={!canProceedCurrentStep()}
                    onClick={() => setStep((s) => Math.min(3, s + 1))}
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#1F1A17] px-6 text-lg font-bold text-white hover:bg-black disabled:opacity-40"
                  >
                    Tiếp
                    <ArrowRight className="h-5 w-5" />
                  </button>
                ) : activePart === 1 && step === 3 ? (
                  <button
                    type="button"
                    disabled={!canProceedCurrentStep() || isSubmitting}
                    onClick={() => void handleSubmitPart1AndAdvance()}
                    className="inline-flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#B3261E] px-6 text-lg font-bold text-white hover:bg-[#961f18] disabled:opacity-40"
                  >
                    {isSubmitting
                      ? 'Đang lưu Phần 1…'
                      : isCombined
                        ? 'Tiếp sang Phần 2'
                        : 'Gửi'}
                    {isCombined && !isSubmitting && <ArrowRight className="h-5 w-5" />}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canProceedCurrentStep() || isSubmitting}
                    onClick={() => void handleSubmitPart2()}
                    className="inline-flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#B3261E] px-6 text-lg font-bold text-white hover:bg-[#961f18] disabled:opacity-40"
                  >
                    {isSubmitting ? 'Đang gửi…' : 'Gửi'}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1 text-center text-xs text-[#1F1A17]/65">
              <p>Không thu thập tên, email hay thông tin cá nhân.</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
