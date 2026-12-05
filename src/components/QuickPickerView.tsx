import React from 'react';
import { FlaskConical, MonitorPlay, SlidersHorizontal } from 'lucide-react';
import {
  BambooAndLotusMargin,
  BrushUnderline,
  PaperGrainAndVignette,
  RedSealStamp,
  SpinningBronzeDrum,
  WaterWaveFooter
} from './TrangVanMotifs';

export const QuickPickerView: React.FC = () => {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#F6EEDC] px-6 py-12 text-[#1F1A17]">
      <PaperGrainAndVignette />
      <BambooAndLotusMargin />
      <WaterWaveFooter />

      <div className="pointer-events-none absolute -top-28 -right-28 opacity-20" aria-hidden="true">
        <SpinningBronzeDrum className="h-[440px] w-[440px]" />
      </div>

      <main className="relative z-10 w-full max-w-4xl space-y-10 text-center">
        <div className="space-y-4">
          <div>
            <RedSealStamp label="NGỮ VĂN 12" />
          </div>
          <h1 className="font-display text-4xl leading-tight font-extrabold text-[#1F1A17] sm:text-6xl">
            <span className="text-[#2F6F6B]">BỆ PHÓNG</span>{' '}
            <span className="italic font-semibold">hay</span>{' '}
            <span className="text-[#B3261E]">LỰC CẢN?</span>
          </h1>
          <div className="flex justify-center">
            <BrushUnderline className="w-72" />
          </div>
          <p className="mx-auto max-w-2xl text-lg font-medium text-[#1F1A17]/80">
            Công nghệ số, mạng xã hội và bản sắc văn hóa dân tộc của người trẻ
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <a
            href="#/chieu"
            className="group flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-[#2F6F6B]/35 bg-[#FBF8F1] p-8 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#2F6F6B] hover:shadow-md"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2F6F6B] text-[#F6EEDC]">
              <MonitorPlay className="h-8 w-8" />
            </div>
            <div>
              <div className="font-display text-xl font-bold text-[#1F1A17] sm:text-2xl">
                Mở màn hình
                <br />
                CHIẾU
              </div>
              <p className="mt-1.5 text-sm text-[#1F1A17]/70">
                Dành cho máy chiếu lớp học (#/chieu)
              </p>
            </div>
          </a>

          <a
            href="#/dieu-hanh"
            className="group flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-[#B3261E]/35 bg-[#FBF8F1] p-8 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#B3261E] hover:shadow-md"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#B3261E] text-[#F6EEDC]">
              <SlidersHorizontal className="h-8 w-8" />
            </div>
            <div>
              <div className="font-display text-xl font-bold text-[#1F1A17] sm:text-2xl">
                Mở màn hình
                <br />
                ĐIỀU HÀNH
              </div>
              <p className="mt-1.5 text-sm text-[#1F1A17]/70">
                Ghi chú, điều khiển slide &amp; QR (#/dieu-hanh)
              </p>
            </div>
          </a>

          <a
            href="#/dieu-hanh?rehearsal=1"
            className="group flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-[#C8963E]/45 bg-[#FBF8F1] p-8 shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#C8963E] hover:shadow-md"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#C8963E] text-white">
              <FlaskConical className="h-8 w-8" />
            </div>
            <div>
              <div className="font-display text-2xl font-bold text-[#1F1A17]">
                Diễn tập
              </div>
              <p className="mt-1.5 text-sm text-[#1F1A17]/70">
                Chạy thử bài thuyết trình &amp; biểu đồ giả
              </p>
            </div>
          </a>
        </div>
      </main>
    </div>
  );
};
