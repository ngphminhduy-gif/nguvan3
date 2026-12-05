import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  FlaskConical,
  ImagePlus,
  KeyRound,
  Maximize2,
  Minimize2,
  Monitor,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { EXTRA_SLIDE_SLOT_META, SLIDES, SURVEY_DURATION_MS } from '../content/slides';
import { compressImageToSharedJpeg } from '../services/imageStorage';
import { surveyStore } from '../services/surveyStore';
import { formatSecondsClock } from '../utils/presentationHelpers';
import { getEffectiveRemainingMs } from '../utils/surveyLogic';
import { sanitizeImageTransform } from '../utils/slideOverrides';
import {
  buildHashShareViewUrl,
  buildHashSurveyUrl,
  formatShortDisplayUrl,
  validatePublicUrl
} from '../utils/routing';
import type {
  ImageAssetRecord,
  LivePresentationState,
  SharedAssetSlotId
} from '../types/survey';

export type ToolsTabId = 'survey' | 'qr' | 'images' | 'rehearsal' | 'settings';

interface ToolsDrawerProps {
  open: boolean;
  onClose: () => void;
  live: LivePresentationState;
  assets: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>;
  r1RealCount: number;
  r1FakeCount: number;
  projectorConnected?: boolean;
  projectorAudioUnlocked?: boolean;
  onUpdateLive: (patch: Partial<LivePresentationState>) => void;
  onSetHighlight: (idx: number) => void;
  onJumpToSlide?: (slideNum: number) => void;
  showTimer: boolean;
  onToggleTimer: () => void;
  elapsedSeconds: number;
  timerRunning: boolean;
  onToggleTimerRun: () => void;
  onResetTimer: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  currentPin: string;
  onChangePin: (nextPin: string) => void;
}

export const ToolsDrawer: React.FC<ToolsDrawerProps> = ({
  open,
  onClose,
  live,
  assets,
  r1RealCount,
  r1FakeCount,
  projectorConnected = false,
  projectorAudioUnlocked = false,
  onUpdateLive,
  onSetHighlight,
  onJumpToSlide,
  showTimer,
  onToggleTimer,
  elapsedSeconds,
  timerRunning,
  onToggleTimerRun,
  onResetTimer,
  isFullscreen,
  onToggleFullscreen,
  currentPin,
  onChangePin
}) => {
  const [activeTab, setActiveTab] = useState<ToolsTabId>('survey');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmClearResults, setConfirmClearResults] = useState(false);
  const [confirmClearFake, setConfirmClearFake] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<{
    slotId: SharedAssetSlotId;
    pct: number;
    label: string;
  } | null>(null);
  const [dragSlotId, setDragSlotId] = useState<SharedAssetSlotId | null>(null);
  const [assetError, setAssetError] = useState<string | null>(null);
  const [newPin, setNewPin] = useState(currentPin);
  const [pinSavedMsg, setPinSavedMsg] = useState<string | null>(null);
  const [serverNowMs, setServerNowMs] = useState<number>(() => surveyStore.getServerNowMs());

  useEffect(() => {
    if (!open || activeTab !== 'survey') return;
    setServerNowMs(surveyStore.getServerNowMs());
    const id = window.setInterval(() => {
      setServerNowMs(surveyStore.getServerNowMs());
    }, 250);
    return () => window.clearInterval(id);
  }, [open, activeTab]);

  if (!open) return null;

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const publicUrlCheck = validatePublicUrl(live.publicUrl, isInIframe);
  const testQrUrl = buildHashSurveyUrl(live.publicUrl);
  const shareViewUrl = buildHashShareViewUrl(live.publicUrl);
  const projectorLink =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}#/chieu`
      : '#/chieu';

  const surveyStatus = live.surveyStatus ?? (live.round1Open ? 'running' : 'idle');
  const remainingMs = getEffectiveRemainingMs(live, serverNowMs);
  const remainingSec = Math.ceil(remainingMs / 1000);
  const isSurveyRunning = surveyStatus === 'running' && remainingMs > 0;
  const isSurveyPaused = surveyStatus === 'paused';
  const isSurveyClosed =
    surveyStatus === 'closed' || (surveyStatus === 'running' && remainingMs <= 0);
  const soundEnabled = live.soundEnabled !== false;
  const soundVolume = live.soundVolume ?? 70;
  const muteInRehearsal = live.muteInRehearsal !== false;

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleOpenProjectorWindow = () => {
    try {
      window.open(projectorLink, 'nv12_projector_window', 'noopener,noreferrer');
    } catch {
      // ignore
    }
  };

  const handleFileUpload = async (slotId: SharedAssetSlotId, file: File) => {
    setAssetError(null);
    setUploadingSlot({ slotId, pct: 10, label: 'Đang chuẩn bị…' });
    try {
      const compressedDataUrl = await compressImageToSharedJpeg(file, {
        maxLongEdge: 1600,
        initialQuality: 0.82,
        onProgress: (pct, label) => setUploadingSlot({ slotId, pct, label })
      });
      const existingCaption = assets[slotId]?.caption ?? '';
      await surveyStore.saveAsset(
        slotId,
        compressedDataUrl,
        existingCaption,
        assets[slotId]?.transform
      );
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : 'Không thể tải ảnh.');
    } finally {
      setUploadingSlot(null);
    }
  };

  const tabs: Array<{ id: ToolsTabId; label: string }> = [
    { id: 'survey', label: 'Khảo sát' },
    { id: 'qr', label: 'Link & QR' },
    { id: 'images', label: 'Hình ảnh' },
    { id: 'rehearsal', label: 'Diễn tập' },
    { id: 'settings', label: 'Cài đặt' }
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#1F1A17]/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-label="Ngăn kéo Công cụ"
        data-testid="tools-drawer"
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#C8963E]/50 bg-[#F6EEDC] text-[#1F1A17] shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#C8963E]/35 bg-[#FBF8F1] px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg font-bold text-[#B3261E]">Công cụ điều hành</h2>
            <p className="text-xs text-[#1F1A17]/65">Nhấn phím G hoặc Esc để đóng nhanh</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng ngăn Công cụ"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#1F1A17]/15 bg-white hover:bg-[#EDE2C8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 5 Tabs */}
        <div
          role="tablist"
          aria-label="Nhóm công cụ"
          className="grid shrink-0 grid-cols-5 gap-1 border-b border-[#C8963E]/30 bg-[#EDE2C8]/65 p-2"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[44px] rounded-xl px-2 py-1.5 text-xs font-bold ${
                activeTab === tab.id
                  ? 'bg-[#2F6F6B] text-white shadow-xs'
                  : 'text-[#1F1A17]/80 hover:bg-white/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Independently scrollable tab content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {activeTab === 'survey' && (
            <>
              <section className="space-y-3 rounded-2xl border border-[#C8963E]/35 bg-[#FBF8F1] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#1F1A17]">
                      Khảo sát lớp &amp; Đếm ngược 2:30 (S4–S5, S11)
                    </h3>
                    <div className="tabular-nums text-xs text-[#1F1A17]/75">
                      {r1RealCount} phản hồi thật
                      {live.rehearsalMode && r1FakeCount > 0 ? ` (+${r1FakeCount} giả)` : ''}
                    </div>
                  </div>
                  <div
                    data-testid="drawer-survey-countdown"
                    className={`rounded-xl border px-3 py-1.5 text-lg font-extrabold tabular-nums ${
                      isSurveyClosed || (isSurveyRunning && remainingSec <= 10)
                        ? 'border-[#B3261E]/60 bg-[#B3261E]/10 text-[#B3261E]'
                        : isSurveyPaused
                          ? 'border-[#C8963E] bg-[#C8963E]/15 text-[#7C2D12]'
                          : 'border-[#2F6F6B]/40 bg-white text-[#2F6F6B]'
                    }`}
                  >
                    {isSurveyClosed ? '00:00' : formatSecondsClock(remainingSec)}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isSurveyRunning ? (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLive({
                          round1Open: false,
                          surveyStatus: 'paused',
                          pausedRemainingMs: remainingMs,
                          closesAtMs: null
                        })
                      }
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#C8963E] px-3 text-xs font-bold text-white hover:bg-[#b58431]"
                    >
                      <Pause className="h-4 w-4" />
                      <span>Tạm dừng</span>
                    </button>
                  ) : isSurveyPaused ? (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLive({
                          round1Open: true,
                          surveyStatus: 'running',
                          closesAtMs:
                            surveyStore.getServerNowMs() +
                            (live.pausedRemainingMs ?? SURVEY_DURATION_MS),
                          pausedRemainingMs: null
                        })
                      }
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2F6F6B] px-3 text-xs font-bold text-white hover:bg-[#245956]"
                    >
                      <Play className="h-4 w-4" />
                      <span>Tiếp tục</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLive({
                          round1Open: true,
                          surveyStatus: 'running',
                          closesAtMs: surveyStore.getServerNowMs() + SURVEY_DURATION_MS,
                          pausedRemainingMs: null
                        })
                      }
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2F6F6B] px-3 text-xs font-bold text-white hover:bg-[#245956]"
                    >
                      <Play className="h-4 w-4" />
                      <span>Bắt đầu 2:30</span>
                    </button>
                  )}

                  {(isSurveyRunning || isSurveyPaused) && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isSurveyRunning) {
                          const base = live.closesAtMs ?? surveyStore.getServerNowMs();
                          onUpdateLive({ closesAtMs: base + 30_000 });
                        } else {
                          onUpdateLive({
                            pausedRemainingMs: (live.pausedRemainingMs ?? 0) + 30_000
                          });
                        }
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#1F1A17]/20 bg-white px-3 text-xs font-bold hover:bg-[#EDE2C8]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>30 giây</span>
                    </button>
                  )}

                  {surveyStatus !== 'idle' && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLive({
                          round1Open: false,
                          surveyStatus: 'idle',
                          closesAtMs: null,
                          pausedRemainingMs: null
                        })
                      }
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#1F1A17]/20 bg-white px-3 text-xs font-semibold hover:bg-[#EDE2C8]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Đặt lại</span>
                    </button>
                  )}

                  {(isSurveyRunning || isSurveyPaused) && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateLive({
                          round1Open: false,
                          surveyStatus: 'closed',
                          closesAtMs: null,
                          pausedRemainingMs: null
                        })
                      }
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-[#B3261E]/40 bg-white px-3 text-xs font-bold text-[#B3261E] hover:bg-[#B3261E]/10"
                    >
                      <Square className="h-3.5 w-3.5" />
                      <span>Đóng sớm</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setConfirmClearResults(true)}
                    className="min-h-[44px] rounded-xl border border-[#B3261E]/35 bg-white px-3 text-xs font-semibold text-[#B3261E] hover:bg-[#B3261E]/10"
                  >
                    Xóa kết quả
                  </button>
                </div>

                {confirmClearResults && (
                  <div className="rounded-xl border border-[#B3261E]/40 bg-[#B3261E]/10 p-3 text-xs">
                    <p className="font-bold text-[#B3261E]">
                      Xác nhận xóa toàn bộ kết quả khảo sát (Phần 1 &amp; Phần 2)?
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void surveyStore.clearAllSurveyResults();
                          setConfirmClearResults(false);
                        }}
                        className="min-h-[40px] rounded-lg bg-[#B3261E] px-3.5 font-bold text-white"
                      >
                        Xác nhận xóa
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearResults(false)}
                        className="min-h-[40px] rounded-lg border border-[#1F1A17]/20 bg-white px-3.5 font-semibold"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <section className="space-y-3 rounded-2xl border border-[#C8963E]/35 bg-[#FBF8F1] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#1F1A17]">
                    {soundEnabled ? (
                      <Volume2 className="h-4 w-4 text-[#2F6F6B]" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-[#B3261E]" />
                    )}
                    <span>Âm thanh màn Chiếu</span>
                  </div>
                  <button
                    type="button"
                    data-testid="toggle-projector-sound-btn"
                    onClick={() => onUpdateLive({ soundEnabled: !soundEnabled })}
                    className={`min-h-[40px] rounded-xl px-3.5 text-xs font-bold ${
                      soundEnabled
                        ? 'bg-[#2F6F6B] text-white'
                        : 'border border-[#1F1A17]/20 bg-white text-[#1F1A17]'
                    }`}
                  >
                    {soundEnabled ? 'Đang BẬT' : 'Đang TẮT'}
                  </button>
                </div>

                {projectorConnected && !projectorAudioUnlocked && soundEnabled && (
                  <div
                    data-testid="drawer-projector-audio-warning"
                    className="flex items-start gap-2 rounded-xl border border-[#C8963E]/60 bg-[#C8963E]/15 px-3 py-2 text-xs font-semibold text-[#7C2D12]"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B3261E]" />
                    <span>
                      Màn CHIẾU chưa kích hoạt âm thanh. Hãy nhấp chuột 1 lần trên tab CHIẾU để trình duyệt cho phép phát tiếng.
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-3">
                  <label
                    htmlFor="projector-sound-volume"
                    className="shrink-0 text-xs font-semibold tabular-nums text-[#1F1A17]/80"
                  >
                    Âm lượng ({soundVolume}%)
                  </label>
                  <input
                    id="projector-sound-volume"
                    type="range"
                    min={0}
                    max={100}
                    value={soundVolume}
                    disabled={!soundEnabled}
                    onChange={(e) => onUpdateLive({ soundVolume: Number(e.target.value) })}
                    className="flex-1 accent-[#2F6F6B] disabled:opacity-40"
                  />
                  <button
                    type="button"
                    data-testid="test-projector-sound-btn"
                    onClick={() => onUpdateLive({ soundTestAt: Date.now() })}
                    className="min-h-[40px] shrink-0 rounded-xl border border-[#C8963E]/60 bg-white px-3 text-xs font-bold text-[#1F1A17] hover:bg-[#EDE2C8]"
                  >
                    Thử âm thanh
                  </button>
                </div>
              </section>

              <section className="space-y-3 rounded-2xl border border-[#C8963E]/35 bg-[#FBF8F1] p-4">
                <h3 className="text-sm font-bold text-[#1F1A17]">
                  Nhấn mạnh thẻ trên slide (phím 1–5 · 0/Esc để bỏ)
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => onSetHighlight(num)}
                      className={`min-h-[44px] min-w-[44px] rounded-xl text-sm font-bold transition-colors ${
                        live.highlight === num
                          ? 'bg-[#B3261E] text-white'
                          : 'border border-[#1F1A17]/20 bg-white text-[#1F1A17] hover:bg-[#EDE2C8]'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => onSetHighlight(0)}
                    disabled={live.highlight === 0}
                    className="min-h-[44px] rounded-xl border border-[#1F1A17]/20 bg-white px-4 text-xs font-semibold disabled:opacity-40"
                  >
                    Bỏ nhấn mạnh
                  </button>
                </div>
              </section>
            </>
          )}

          {activeTab === 'qr' && (
            <>
              <section className="space-y-3 rounded-2xl border border-[#C8963E]/35 bg-[#FBF8F1] p-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleOpenProjectorWindow}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#2F6F6B] px-4 text-xs font-bold text-white hover:bg-[#245956]"
                  >
                    <Monitor className="h-4 w-4" />
                    <span>Mở cửa sổ CHIẾU</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText('projector', projectorLink)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#1F1A17]/20 bg-white px-4 text-xs font-semibold hover:bg-[#EDE2C8]"
                  >
                    {copiedKey === 'projector' ? (
                      <>
                        <Check className="h-4 w-4 text-[#2F6F6B]" />
                        <span>Đã chép link chiếu</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>Chép link chiếu</span>
                      </>
                    )}
                  </button>
                </div>

                <div>
                  <label htmlFor="console-public-url" className="block text-xs font-bold text-[#1F1A17]">
                    Địa chỉ công khai của app (tạo mã QR)
                  </label>
                  <input
                    id="console-public-url"
                    type="url"
                    value={live.publicUrl}
                    onChange={(e) => onUpdateLive({ publicUrl: e.target.value })}
                    placeholder="https://ten-app-da-deploy.run.app"
                    className="mt-1 w-full rounded-xl border border-[#1F1A17]/25 bg-white px-3 py-2.5 text-sm text-[#1F1A17] focus:border-[#2F6F6B] focus:outline-none"
                  />
                  {publicUrlCheck.warnings.map((w) => (
                    <p key={w} className="mt-1.5 text-xs font-semibold text-[#B3261E]">
                      ⚠ {w}
                    </p>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="console-group-name" className="block text-xs font-bold text-[#1F1A17]">
                      Nhóm – Lớp
                    </label>
                    <input
                      id="console-group-name"
                      type="text"
                      value={live.groupName}
                      onChange={(e) => onUpdateLive({ groupName: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#1F1A17]/25 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="console-class-size" className="block text-xs font-bold text-[#1F1A17]">
                      Sĩ số lớp
                    </label>
                    <input
                      id="console-class-size"
                      type="number"
                      min={1}
                      max={500}
                      value={live.classSize}
                      onChange={(e) => {
                        const num = parseInt(e.target.value, 10);
                        if (!Number.isNaN(num) && num > 0) {
                          onUpdateLive({ classSize: num });
                        }
                      }}
                      className="mt-1 w-full rounded-xl border border-[#1F1A17]/25 bg-white px-3 py-2 text-sm tabular-nums"
                    />
                  </div>
                </div>
              </section>

              <section
                data-testid="tools-share-view-section"
                className="space-y-3 rounded-2xl border border-[#C8963E]/35 bg-[#FBF8F1] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#1F1A17]">Link xem slide (chỉ xem)</h3>
                    <p className="text-xs text-[#1F1A17]/65">
                      Hiển thị đúng các slide cho người xem nội bộ, không ảnh hưởng buổi thuyết trình.
                    </p>
                  </div>
                </div>

                {publicUrlCheck.isEmpty ? (
                  <p className="rounded-xl border border-dashed border-[#B3261E]/40 bg-white p-3 text-xs font-semibold text-[#B3261E]">
                    ⚠ Chưa nhập Link công khai hợp lệ (https://..., không dùng localhost/iframe). Hãy dán link đã Deploy ở trên để tạo Link xem slide.
                  </p>
                ) : (
                  <div className="space-y-2.5 rounded-xl border border-[#1F1A17]/15 bg-white p-3.5">
                    {(!publicUrlCheck.isValidHttps || publicUrlCheck.warnings.length > 0) && (
                      <p className="text-xs font-semibold text-[#B3261E]">
                        ⚠ Link công khai chưa đạt chuẩn chia sẻ ngoài (cần https://, không dùng localhost/iframe).
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 rounded-lg border border-[#1F1A17]/12 bg-[#FBF8F1] px-3 py-2">
                      <span className="min-w-0 flex-1 text-xs font-semibold text-[#1F1A17] break-all">
                        {shareViewUrl}
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyText('share-view', shareViewUrl)}
                        className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-[#2F6F6B] px-3 text-xs font-bold text-white hover:bg-[#245956]"
                      >
                        {copiedKey === 'share-view' ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Sao chép</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <section className="space-y-3 rounded-2xl border border-[#C8963E]/35 bg-[#FBF8F1] p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[#1F1A17]">Kiểm tra mã QR khảo sát</h3>
                </div>

                {testQrUrl ? (
                  <div className="flex flex-col items-center gap-3 rounded-xl border border-[#1F1A17]/15 bg-white p-4">
                    <QRCodeSVG
                      value={testQrUrl}
                      size={180}
                      level="M"
                      fgColor="#000000"
                      bgColor="#FFFFFF"
                      marginSize={4}
                      shapeRendering="crispEdges"
                    />
                    <div className="text-center text-xs font-semibold text-[#1F1A17] break-all">
                      {formatShortDisplayUrl(testQrUrl)}
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      <a
                        href={testQrUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#2F6F6B] px-3.5 text-xs font-semibold text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Mở khảo sát
                      </a>
                      <button
                        type="button"
                        onClick={() => void copyText('qr-test', testQrUrl)}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[#1F1A17]/20 px-3.5 text-xs font-semibold"
                      >
                        {copiedKey === 'qr-test' ? 'Đã sao chép' : 'Sao chép link'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-[#B3261E]/40 bg-white p-3 text-xs font-semibold text-[#B3261E]">
                    Hãy Deploy app rồi dán địa chỉ công khai ở trên để tạo và kiểm tra mã QR.
                  </p>
                )}
              </section>
            </>
          )}

          {activeTab === 'images' && (
            <section className="space-y-3 rounded-2xl border border-[#C8963E]/35 bg-[#FBF8F1] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#1F1A17]">
                    Ảnh minh họa {SLIDES.length} slide (kéo thả / chọn tệp · tự nén &amp; đồng bộ)
                  </h3>
                  <p className="mt-0.5 text-xs text-[#1F1A17]/65">
                    Khung trống tự động ẩn trên màn CHIẾU. Mở Trình chỉnh sửa (E) để chọn bố cục nhiều khung, kéo căn hoặc dán Ctrl+V.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    window.location.hash = '#/dieu-hanh/sua';
                  }}
                  className="min-h-[40px] shrink-0 rounded-xl bg-[#C8963E] px-3 text-xs font-bold text-[#1F1A17] hover:bg-[#b58431]"
                >
                  Mở Trình sửa bố cục ảnh
                </button>
              </div>
              {assetError && (
                <p className="rounded-lg border border-[#B3261E]/35 bg-[#B3261E]/10 px-3 py-2 text-xs font-semibold text-[#B3261E]">
                  {assetError}
                </p>
              )}
              <div className="space-y-2.5">
                {SLIDES.map((slideMeta) => {
                  const extraMeta = EXTRA_SLIDE_SLOT_META[slideMeta.number];
                  const slot = slideMeta.imageSlot ?? extraMeta;
                  if (!slot) return null;
                  const isOptional = !slideMeta.imageSlot;
                  const existing = assets[slot.slotId];
                  const isBusy = uploadingSlot?.slotId === slot.slotId;
                  const isDragged = dragSlotId === slot.slotId;
                  const hasCaption = Boolean(existing?.caption.trim());
                  const transform = sanitizeImageTransform(existing?.transform);

                  return (
                    <div
                      key={slot.slotId}
                      data-testid={`drawer-image-row-${slot.slotId}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragSlotId(slot.slotId);
                      }}
                      onDragLeave={() => setDragSlotId(null)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragSlotId(null);
                        const file = e.dataTransfer.files?.[0];
                        if (file) void handleFileUpload(slot.slotId, file);
                      }}
                      className={`rounded-xl border p-3 transition-colors ${
                        isDragged
                          ? 'border-[#2F6F6B] bg-[#2F6F6B]/10'
                          : 'border-[#1F1A17]/12 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-[#B3261E]">
                              Slide {slideMeta.number}: {slideMeta.shortName}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                !existing
                                  ? 'bg-[#EDE2C8] text-[#1F1A17]/70'
                                  : hasCaption
                                    ? 'bg-[#2F6F6B]/15 text-[#2F6F6B]'
                                    : 'bg-[#C8963E]/25 text-[#7C2D12]'
                              }`}
                            >
                              {!existing
                                ? isOptional
                                  ? 'Tùy chọn · Trống'
                                  : 'Chưa có ảnh'
                                : hasCaption
                                  ? 'Đã có ảnh & nguồn'
                                  : 'Đã có ảnh · Thiếu nguồn'}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-xs text-[#1F1A17]/65">
                            {slideMeta.title} · Gợi ý: {slot.hint}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {onJumpToSlide && (
                            <button
                              type="button"
                              onClick={() => onJumpToSlide(slideMeta.number)}
                              title={`Nhảy tới Slide ${slideMeta.number}`}
                              className="inline-flex min-h-[44px] items-center rounded-xl border border-[#1F1A17]/20 bg-[#FBF8F1] px-2.5 text-xs font-semibold text-[#1F1A17] hover:bg-[#EDE2C8]"
                            >
                              Tới slide
                            </button>
                          )}
                          <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-xl bg-[#2F6F6B] px-3 text-xs font-semibold text-white hover:bg-[#245956]">
                            <ImagePlus className="h-3.5 w-3.5" />
                            <span>
                              {isBusy
                                ? `${uploadingSlot.pct}%`
                                : existing
                                  ? 'Đổi ảnh'
                                  : 'Chọn ảnh'}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void handleFileUpload(slot.slotId, file);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {existing && (
                            <button
                              type="button"
                              onClick={() => void surveyStore.deleteAsset(slot.slotId)}
                              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#B3261E]/35 text-[#B3261E] hover:bg-[#B3261E]/10"
                              aria-label={`Xóa ảnh slide ${slideMeta.number}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isBusy && (
                        <div className="mt-2 space-y-1">
                          <div className="text-[11px] font-semibold text-[#2F6F6B]">
                            {uploadingSlot.label}
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EDE2C8]">
                            <div
                              className="h-full bg-[#2F6F6B] transition-all"
                              style={{ width: `${uploadingSlot.pct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {existing && (
                        <div className="mt-2 flex items-center gap-2.5">
                          <div className="h-12 w-16 shrink-0 overflow-hidden rounded border border-[#C8963E]/35 bg-[#F6EEDC]">
                            <img
                              src={existing.dataUrl}
                              alt={existing.caption || slot.hint}
                              className={`h-full w-full ${
                                transform.fit === 'contain' ? 'object-contain' : 'object-cover'
                              }`}
                              style={{
                                transform: `translate(${transform.offsetX}%, ${transform.offsetY}%) scale(${transform.zoom}) rotate(${transform.rotateDeg}deg)`
                              }}
                            />
                          </div>
                          <input
                            type="text"
                            value={existing.caption}
                            maxLength={300}
                            onChange={(e) =>
                              void surveyStore.updateAssetCaption(slot.slotId, e.target.value)
                            }
                            placeholder="Chú thích nguồn ảnh (tác giả / nguồn, CC BY-SA…)"
                            className="min-w-0 flex-1 rounded-lg border border-[#1F1A17]/20 px-2.5 py-2 text-xs"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {activeTab === 'rehearsal' && (
            <section className="space-y-4 rounded-2xl border border-[#C8963E]/35 bg-[#FBF8F1] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <FlaskConical className="h-4 w-4 text-[#C8963E]" />
                  <span>Chế độ diễn tập</span>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateLive({ rehearsalMode: !live.rehearsalMode })}
                  className={`min-h-[44px] rounded-xl px-4 text-xs font-bold ${
                    live.rehearsalMode
                      ? 'bg-[#C8963E] text-white'
                      : 'border border-[#1F1A17]/20 bg-white'
                  }`}
                >
                  {live.rehearsalMode ? 'Đang BẬT' : 'Đang TẮT'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#1F1A17]/12 bg-white px-3 py-2.5">
                <div>
                  <div className="text-xs font-bold text-[#1F1A17]">Tắt âm khi Diễn tập</div>
                  <div className="text-[11px] text-[#1F1A17]/65">
                    Giữ im lặng khi thêm dữ liệu giả lúc diễn tập
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateLive({ muteInRehearsal: !muteInRehearsal })}
                  className={`min-h-[38px] rounded-xl px-3 text-xs font-bold ${
                    muteInRehearsal
                      ? 'bg-[#2F6F6B] text-white'
                      : 'border border-[#1F1A17]/20 bg-white text-[#1F1A17]'
                  }`}
                >
                  {muteInRehearsal ? 'Đang TẮT âm' : 'Đang BẬT âm'}
                </button>
              </div>

              <div className="flex">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateLive({ rehearsalMode: true });
                    void surveyStore.addRehearsalResponses(1, 32);
                    void surveyStore.addRehearsalResponses(2, 32);
                  }}
                  className="min-h-[44px] w-full rounded-xl bg-[#2F6F6B] px-3 text-xs font-bold text-white hover:bg-[#245956]"
                >
                  +32 phản hồi giả (Cả Phần 1 &amp; Phần 2)
                </button>
              </div>

              {!confirmClearFake ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearFake(true)}
                  className="min-h-[44px] w-full rounded-xl border border-[#B3261E]/35 bg-white px-4 text-xs font-bold text-[#B3261E] hover:bg-[#B3261E]/10"
                >
                  Xóa dữ liệu giả
                </button>
              ) : (
                <div className="rounded-xl border border-[#B3261E]/40 bg-[#B3261E]/10 p-3 text-xs">
                  <p className="font-bold text-[#B3261E]">
                    Xác nhận xóa toàn bộ phản hồi giả diễn tập?
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void surveyStore.clearFakeResponses();
                        setConfirmClearFake(false);
                      }}
                      className="min-h-[40px] rounded-lg bg-[#B3261E] px-3.5 font-bold text-white"
                    >
                      Xác nhận xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearFake(false)}
                      className="min-h-[40px] rounded-lg border border-[#1F1A17]/20 bg-white px-3.5 font-semibold"
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {activeTab === 'settings' && (
            <>
              <section className="space-y-3 rounded-2xl border border-[#C8963E]/35 bg-[#FBF8F1] p-4">
                <h3 className="text-sm font-bold text-[#1F1A17]">Đồng hồ bấm giờ (chỉ hiện ở Điều hành)</h3>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onToggleTimer}
                    className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-bold ${
                      showTimer
                        ? 'bg-[#2F6F6B] text-white'
                        : 'border border-[#1F1A17]/20 bg-white text-[#1F1A17]'
                    }`}
                  >
                    <Timer className="h-4 w-4" />
                    <span>{showTimer ? 'Đang hiện đồng hồ' : 'Bật đồng hồ bấm giờ'}</span>
                  </button>

                  {showTimer && (
                    <div className="flex items-center gap-2 rounded-xl border border-[#C8963E]/50 bg-white px-3 py-1.5 text-sm font-bold">
                      <span className="tabular-nums">{formatSecondsClock(elapsedSeconds)}</span>
                      <button
                        type="button"
                        onClick={onToggleTimerRun}
                        className="min-h-[36px] min-w-[36px] rounded-lg p-1.5 hover:bg-[#EDE2C8]"
                        aria-label={timerRunning ? 'Tạm dừng đồng hồ' : 'Bắt đầu đồng hồ'}
                      >
                        {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={onResetTimer}
                        className="min-h-[36px] min-w-[36px] rounded-lg p-1.5 hover:bg-[#EDE2C8]"
                        aria-label="Đặt lại đồng hồ"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#1F1A17]/20 bg-white px-4 text-xs font-bold hover:bg-[#EDE2C8]"
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="h-4 w-4" />
                      <span>Thoát toàn màn hình (F)</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-4 w-4" />
                      <span>Bật toàn màn hình (F)</span>
                    </>
                  )}
                </button>
              </section>

              <section className="space-y-3 rounded-2xl border border-[#C8963E]/35 bg-[#FBF8F1] p-4">
                <div className="flex items-center gap-2 text-sm font-bold text-[#1F1A17]">
                  <KeyRound className="h-4 w-4 text-[#B3261E]" />
                  <span>Đổi mã PIN mở Điều hành (4 số)</span>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (/^\d{4}$/.test(newPin)) {
                      onChangePin(newPin);
                      setPinSavedMsg('Đã lưu mã PIN mới.');
                      window.setTimeout(() => setPinSavedMsg(null), 2200);
                    }
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="min-h-[44px] w-32 rounded-xl border border-[#1F1A17]/25 bg-white px-3 text-center text-base font-bold tracking-[0.4em]"
                  />
                  <button
                    type="submit"
                    disabled={!/^\d{4}$/.test(newPin)}
                    className="min-h-[44px] rounded-xl bg-[#B3261E] px-4 text-xs font-bold text-white disabled:opacity-40"
                  >
                    Lưu PIN
                  </button>
                </form>
                {pinSavedMsg && <p className="text-xs font-semibold text-[#2F6F6B]">{pinSavedMsg}</p>}
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};
