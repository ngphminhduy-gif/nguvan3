import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Lock,
  ShieldCheck
} from 'lucide-react';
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
  round: 1 | 2;
}

export const SurveyView: React.FC<SurveyViewProps> = ({ round }) => {
  const [backendMode, setBackendMode] = useState<SyncBackendMode>('connecting');
  const [live, setLive] = useState<LivePresentationState>(DEFAULT_LIVE_STATE);
  const [alreadySubmitted, setAlreadySubmitted] = useState<boolean>(false);
  const [checkingDuplicate, setCheckingDuplicate] = useState<boolean>(true);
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
    });
    return unsub;
  }, []);

  useEffect(() => {
    let active = true;
    setCheckingDuplicate(true);
    void surveyStore.checkAlreadySubmitted(round).then((exists) => {
      if (active) {
        setAlreadySubmitted(exists);
        setCheckingDuplicate(false);
      }
    });
    return () => {
      active = false;
    };
  }, [round, backendMode]);

  if (Number(round) === 2) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6EEDC] p-6 text-[#1F1A17]">
        <div className="w-full max-w-md rounded-2xl border border-[#C8963E]/45 bg-[#FBF8F1] p-6 text-center shadow-sm">
          <h1 className="font-display text-xl font-bold text-[#B3261E]">Khảo sát chỉ mở 1 vòng</h1>
          <p className="mt-2 text-sm text-[#1F1A17]/80">
            Buổi trình bày hiện sử dụng một vòng khảo sát duy nhất.
          </p>
        </div>
      </div>
    );
  }

  const isRoundOpen = round === 1 ? live.round1Open : live.round2Open;
  const totalSteps = round === 1 ? 3 : 1;
  const progressPercent = Math.round((step / totalSteps) * 100);

  const toggleAction = (val: Round2Action) => {
    setActions((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
    setSubmitError(null);
    setSubmitErrorCode(null);
  };

  const canProceedCurrentStep = () => {
    if (round === 2) return actions.length >= 1;
    if (step === 1) return Boolean(hours);
    if (step === 2) return Boolean(culture);
    return Boolean(view);
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    setSubmitErrorCode(null);

    if (round === 1) {
      const payload: Partial<Round1Answers> = { hours, culture, view };
      if (!isValidRound1Answers(payload)) {
        setSubmitError('Vui lòng chọn đầy đủ câu trả lời trước khi gửi.');
        return;
      }
      setIsSubmitting(true);
      const res = await surveyStore.submitStudentResponse(1, payload);
      setIsSubmitting(false);
      if (res.ok) {
        setSubmittedSuccess(true);
        setAlreadySubmitted(true);
      } else if (res.reason === 'already_submitted') {
        setAlreadySubmitted(true);
      } else {
        setSubmitError(res.reason ?? 'Không thể gửi câu trả lời.');
        setSubmitErrorCode(res.errorCode ?? null);
      }
      return;
    }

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
      setAlreadySubmitted(true);
    } else if (res.reason === 'already_submitted') {
      setAlreadySubmitted(true);
    } else {
      setSubmitError(res.reason ?? 'Không thể gửi câu trả lời.');
      setSubmitErrorCode(res.errorCode ?? null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6EEDC] text-[#1F1A17]">
      <header className="border-b border-[#C8963E]/35 bg-[#FBF8F1]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-5 py-4">
          <div>
            <div className="text-xs font-bold tracking-wider text-[#B3261E]">
              NGỮ VĂN 12 · VÒNG {round}
            </div>
            <h1 className="font-display text-lg font-bold text-[#1F1A17]">
              Bệ phóng hay Lực cản?
            </h1>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2F6F6B]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Khảo sát ẩn danh</span>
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
        ) : submittedSuccess || alreadySubmitted ? (
          <div className="rounded-3xl border border-[#2F6F6B]/35 bg-[#FBF8F1] p-8 text-center shadow-xs">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#2F6F6B]/12 text-[#2F6F6B]">
              <CheckCircle2 className="h-10 w-10" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1F1A17]">
              Cảm ơn bạn! Hãy nhìn lên màn hình chiếu
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#1F1A17]/80">
              {submittedSuccess
                ? 'Câu trả lời ẩn danh của bạn đã được ghi nhận và đang cập nhật trực tiếp trên biểu đồ.'
                : 'Thiết bị này đã gửi câu trả lời cho vòng khảo sát này rồi.'}
            </p>
          </div>
        ) : !isRoundOpen ? (
          <div className="rounded-3xl border border-[#C8963E]/40 bg-[#FBF8F1] p-8 text-center shadow-xs">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#B3261E]/10 text-[#B3261E]">
              <Lock className="h-9 w-9" />
            </div>
            <h2 className="font-display text-2xl font-bold text-[#1F1A17]">
              Khảo sát chưa mở hoặc đã đóng
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#1F1A17]/75">
              Vui lòng đợi người điều hành chuyển tới slide mã QR hoặc mở lại Vòng {round}.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm font-semibold text-[#1F1A17]/80">
                <span>
                  Câu {step}/{totalSteps}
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
              {round === 1 && step === 1 && (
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

              {round === 1 && step === 2 && (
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

              {round === 1 && step === 3 && (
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

              {round === 2 && (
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
                {round === 1 && step > 1 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => Math.max(1, s - 1))}
                    className="inline-flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border border-[#1F1A17]/25 px-5 text-base font-semibold text-[#1F1A17] hover:bg-[#EDE2C8]"
                  >
                    <ArrowLeft className="h-5 w-5" />
                    Quay lại
                  </button>
                )}

                {round === 1 && step < 3 ? (
                  <button
                    type="button"
                    disabled={!canProceedCurrentStep()}
                    onClick={() => setStep((s) => Math.min(3, s + 1))}
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#1F1A17] px-6 text-lg font-bold text-white hover:bg-black disabled:opacity-40"
                  >
                    Tiếp
                    <ArrowRight className="h-5 w-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canProceedCurrentStep() || isSubmitting}
                    onClick={() => void handleSubmit()}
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
