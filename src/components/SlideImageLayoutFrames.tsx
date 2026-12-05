import React from 'react';
import { Reveal } from './Reveal';
import { BookPhotoFrame } from './ImageSlot';
import { EditableText } from './EditableText';
import type {
  FormattedFieldValue,
  ImageAssetRecord,
  ImageTransform,
  SharedAssetSlotId,
  SlideDefinition,
  SlideOverridePatch
} from '../types/survey';
import { resolveEffectiveImageLayout, snapPctToGrid } from '../utils/slideOverrides';

interface SlideImageLayoutShellProps {
  def: SlideDefinition;
  slidePatch?: SlideOverridePatch;
  assets: Partial<Record<SharedAssetSlotId, ImageAssetRecord>>;
  step: number;
  isEditing: boolean;
  reduceMotion: boolean;
  selectedImageSlot?: SharedAssetSlotId | null;
  onSelectImageSlot?: (slotId: SharedAssetSlotId | null) => void;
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
  children: React.ReactNode;
}

/**
 * Wraps editable slide content with the active Image Layout Preset (0..6):
 * - 'none': renders children untouched.
 * - 'bg-blur': renders atmospheric full-bleed backdrop behind children + small edit dropzone if empty.
 * - 'side-large' / 'grid-2x2' / 'photo-quote' / 'carousel' / 'strip-3':
 *   On Projector: if ZERO frames in activeSlots have an uploaded photo, hides image panel completely (returns children untouched at 100%).
 *   When photos exist (or in Edit mode): arranges frames cleanly beside/below content without overflow, synced with <Reveal>.
 */
export const SlideImageLayoutShell: React.FC<SlideImageLayoutShellProps> = ({
  def,
  slidePatch,
  assets,
  step,
  isEditing,
  reduceMotion,
  selectedImageSlot,
  onSelectImageSlot,
  onUpdateOverride,
  onSaveAssetOverride,
  onUpdateCaptionOverride,
  onUpdateTransformOverride,
  onDeleteAssetOverride,
  onSnapGuideChange,
  children
}) => {
  const layout = resolveEffectiveImageLayout(def, slidePatch, assets);
  const { presetId, activeSlots, sidePosition, bgOpacity, bgBrightness, bgBlurPx, frameMeta } = layout;

  const uploadedSlots = activeSlots.filter((sid) => Boolean(assets[sid]?.dataUrl));
  const displaySlots = isEditing ? activeSlots : uploadedSlots;

  const dragStateRef = React.useRef<{
    slotId: SharedAssetSlotId;
    startX: number;
    startY: number;
    origOx: number;
    origOy: number;
    curOx: number;
    curOy: number;
  } | null>(null);

  const resizeStateRef = React.useRef<{
    slotId: SharedAssetSlotId;
    corner: 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    origW: number;
    origH: number;
    curW: number;
    curH: number;
  } | null>(null);

  const [liveDrag, setLiveDrag] = React.useState<{
    slotId: SharedAssetSlotId;
    ox: number;
    oy: number;
  } | null>(null);

  const [liveResize, setLiveResize] = React.useState<{
    slotId: SharedAssetSlotId;
    wPct: number;
    hPct: number;
  } | null>(null);

  const renderDraggableFrameWrapper = (
    slotId: SharedAssetSlotId,
    idx: number,
    content: React.ReactNode
  ) => {
    const meta = frameMeta[slotId];
    const ox = liveDrag?.slotId === slotId ? liveDrag.ox : (meta?.offsetX ?? 0);
    const oy = liveDrag?.slotId === slotId ? liveDrag.oy : (meta?.offsetY ?? 0);
    const wPct = liveResize?.slotId === slotId ? liveResize.wPct : (meta?.widthPct ?? 100);
    const hPct = liveResize?.slotId === slotId ? liveResize.hPct : (meta?.heightPct ?? 100);
    const revealEff = meta?.revealEffect ?? layout.presetConfig.defaultRevealEffect;
    const isFrameSelected = isEditing && selectedImageSlot === slotId;

    const startCornerResize = (corner: 'nw' | 'ne' | 'sw' | 'se') => (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      resizeStateRef.current = {
        slotId,
        corner,
        startX: e.clientX,
        startY: e.clientY,
        origW: wPct,
        origH: hPct,
        curW: wPct,
        curH: hPct
      };
      setLiveResize({ slotId, wPct, hPct });
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };

    const moveCornerResize = (e: React.PointerEvent<HTMLButtonElement>) => {
      const st = resizeStateRef.current;
      if (!st || st.slotId !== slotId) return;
      const dx = e.clientX - st.startX;
      const dy = e.clientY - st.startY;
      const xSign = st.corner === 'ne' || st.corner === 'se' ? 1 : -1;
      const ySign = st.corner === 'sw' || st.corner === 'se' ? 1 : -1;
      let nextW = Math.max(40, Math.min(160, Math.round(st.origW + xSign * dx * 0.28)));
      let nextH = Math.max(40, Math.min(160, Math.round(st.origH + ySign * dy * 0.28)));
      if (e.shiftKey && st.origW > 0 && st.origH > 0) {
        const ratio = st.origH / st.origW;
        if (Math.abs(xSign * dx) >= Math.abs(ySign * dy)) {
          nextH = Math.max(40, Math.min(160, Math.round(nextW * ratio)));
          nextW = Math.max(40, Math.min(160, Math.round(nextH / ratio)));
        } else {
          nextW = Math.max(40, Math.min(160, Math.round(nextH / ratio)));
          nextH = Math.max(40, Math.min(160, Math.round(nextW * ratio)));
        }
      }
      st.curW = nextW;
      st.curH = nextH;
      setLiveResize({ slotId, wPct: nextW, hPct: nextH });
    };

    const endCornerResize = (e: React.PointerEvent<HTMLButtonElement>) => {
      const st = resizeStateRef.current;
      resizeStateRef.current = null;
      setLiveResize(null);
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (st && (st.curW !== st.origW || st.curH !== st.origH)) {
        const prevMeta = slidePatch?.imageLayout?.frameMeta ?? {};
        onUpdateOverride?.(def.number, {
          imageLayout: {
            ...(slidePatch?.imageLayout ?? {}),
            frameMeta: {
              ...prevMeta,
              [st.slotId]: { ...(prevMeta[st.slotId] ?? {}), widthPct: st.curW, heightPct: st.curH }
            }
          }
        });
      }
    };

    return (
      <Reveal
        key={slotId}
        effect={revealEff}
        disabled={reduceMotion}
        speed="medium"
        staggerIndex={idx}
        staggerMs={90}
        visible={true}
        className="relative flex h-full w-full items-center justify-center"
      >
        <div
          style={{
            width: `${wPct}%`,
            height: `${hPct}%`,
            transform: ox !== 0 || oy !== 0 ? `translate(${ox}%, ${oy}%)` : undefined
          }}
          className="relative"
        >
          {isFrameSelected && (
            <>
              {(
                [
                  { id: 'nw', cls: '-top-2.5 -left-2.5 cursor-nwse-resize' },
                  { id: 'ne', cls: '-top-2.5 -right-2.5 cursor-nesw-resize' },
                  { id: 'sw', cls: '-bottom-2.5 -left-2.5 cursor-nesw-resize' },
                  { id: 'se', cls: '-bottom-2.5 -right-2.5 cursor-nwse-resize' }
                ] as const
              ).map((corner) => (
                <button
                  key={corner.id}
                  type="button"
                  title="Kéo góc để đổi cỡ khung (giữ Shift để giữ tỉ lệ)"
                  aria-label={`Đổi cỡ góc ${corner.id}`}
                  onPointerDown={startCornerResize(corner.id)}
                  onPointerMove={moveCornerResize}
                  onPointerUp={endCornerResize}
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute z-50 h-5 w-5 rounded-full border-2 border-white bg-[#B3261E] shadow-md hover:scale-110 ${corner.cls}`}
                />
              ))}

              <button
                type="button"
                title="Kéo để dời vị trí khung ảnh"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragStateRef.current = {
                    slotId,
                    startX: e.clientX,
                    startY: e.clientY,
                    origOx: ox,
                    origOy: oy,
                    curOx: ox,
                    curOy: oy
                  };
                  setLiveDrag({ slotId, ox, oy });
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  const st = dragStateRef.current;
                  if (!st || st.slotId !== slotId) return;
                  const nextOx = Math.max(-25, Math.min(25, snapPctToGrid(st.origOx + (e.clientX - st.startX) * 0.08)));
                  const nextOy = Math.max(-25, Math.min(25, snapPctToGrid(st.origOy + (e.clientY - st.startY) * 0.12)));
                  st.curOx = nextOx;
                  st.curOy = nextOy;
                  setLiveDrag({ slotId, ox: nextOx, oy: nextOy });
                  onSnapGuideChange?.({
                    xPct: nextOx === 0 ? 0 : null,
                    yPct: nextOy === 0 ? 0 : null
                  });
                }}
                onPointerUp={(e) => {
                  const st = dragStateRef.current;
                  dragStateRef.current = null;
                  setLiveDrag(null);
                  onSnapGuideChange?.({ xPct: null, yPct: null });
                  try {
                    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                  if (st && (st.curOx !== st.origOx || st.curOy !== st.origOy)) {
                    const prevMeta = slidePatch?.imageLayout?.frameMeta ?? {};
                    onUpdateOverride?.(def.number, {
                      imageLayout: {
                        ...(slidePatch?.imageLayout ?? {}),
                        frameMeta: {
                          ...prevMeta,
                          [st.slotId]: { ...(prevMeta[st.slotId] ?? {}), offsetX: st.curOx, offsetY: st.curOy }
                        }
                      }
                    });
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                className="absolute -top-5 left-1/2 z-50 -translate-x-1/2 cursor-move rounded-lg border border-[#C8963E] bg-[#1F1A17] px-3 py-0.5 text-[16px] font-bold whitespace-nowrap text-[#F6EEDC] shadow-lg"
              >
                ✥ Dời khung
              </button>
            </>
          )}
          {content}
        </div>
      </Reveal>
    );
  };

  const sharedFrameHandlers = {
    editMode: isEditing,
    onSelectSlot: (sid: SharedAssetSlotId) => onSelectImageSlot?.(sid),
    onSaveAssetOverride,
    onUpdateCaptionOverride,
    onUpdateTransformOverride,
    onDeleteAssetOverride
  };

  // Preset 0: none -> untouched
  if (presetId === 'none' || activeSlots.length === 0) {
    return <>{children}</>;
  }

  // Preset 1: bg-blur
  if (presetId === 'bg-blur') {
    const primarySlot = activeSlots[0];
    const asset = assets[primarySlot];
    return (
      <div className="relative h-full w-full">
        {asset?.dataUrl && (
          <BookPhotoFrame
            slotId={primarySlot}
            asset={asset}
            altFallback={`Ảnh nền ${def.shortName}`}
            bgMode
            bgOpacity={bgOpacity}
            bgBrightness={bgBrightness}
            bgBlurPx={bgBlurPx}
            selected={selectedImageSlot === primarySlot}
            {...sharedFrameHandlers}
          />
        )}
        {isEditing && !asset?.dataUrl && (
          <div className="absolute top-3 right-6 z-40">
            <BookPhotoFrame
              slotId={primarySlot}
              asset={asset}
              altFallback={`Ảnh nền ${def.shortName}`}
              bgMode
              selected={selectedImageSlot === primarySlot}
              {...sharedFrameHandlers}
            />
          </div>
        )}
        {isEditing && asset?.dataUrl && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onSelectImageSlot?.(primarySlot);
            }}
            className={`absolute top-3 right-6 z-40 inline-flex h-[44px] items-center gap-2 rounded-xl border px-3.5 text-[18px] font-bold shadow-md ${
              selectedImageSlot === primarySlot
                ? 'border-[#B3261E] bg-[#B3261E] text-white'
                : 'border-[#C8963E] bg-[#FBF8F1]/95 text-[#1F1A17] hover:bg-[#EDE2C8]'
            }`}
          >
            <span>🖼 Chỉnh ảnh nền mờ</span>
          </button>
        )}
        <div className="relative z-10 h-full w-full">{children}</div>
      </div>
    );
  }

  // On Projector (or non-edit), when ZERO frames have images, return children untouched (zero blank space!)
  if (!isEditing && displaySlots.length === 0) {
    return <>{children}</>;
  }

  // Preset 3: strip-3 (horizontal strip at bottom)
  if (presetId === 'strip-3') {
    const colsClass =
      displaySlots.length === 1
        ? 'grid-cols-1 max-w-[680px] mx-auto'
        : displaySlots.length === 2
          ? 'grid-cols-2 max-w-[1260px] mx-auto'
          : 'grid-cols-3';

    return (
      <div className="flex h-full flex-col justify-between">
        <div className="min-h-0 flex-1 overflow-hidden [&>div]:h-full [&>div]:pt-8 [&>div]:pb-2">
          {children}
        </div>
        <div className="relative z-20 shrink-0 px-20 pb-[72px] pt-1">
          <div className={`grid h-[184px] w-full gap-5 ${colsClass}`}>
            {displaySlots.map((slotId, idx) =>
              renderDraggableFrameWrapper(
                slotId,
                idx,
                <BookPhotoFrame
                  slotId={slotId}
                  asset={assets[slotId]}
                  altFallback={`${def.shortName} - Ảnh ${idx + 1}`}
                  frameLabel={`Khung ${idx + 1}`}
                  mediaKind={frameMeta[slotId]?.mediaKind ?? 'minh-hoa'}
                  hint={def.imageSlot?.hint}
                  tiltDeg={idx === 1 ? -0.8 : 0.8}
                  className="h-full w-full"
                  compact
                  frameOpacity={frameMeta[slotId]?.opacity ?? 100}
                  frameBrightness={frameMeta[slotId]?.brightness ?? 100}
                  selected={selectedImageSlot === slotId}
                  {...sharedFrameHandlers}
                />
              )
            )}
          </div>
        </div>
      </div>
    );
  }

  // Presets 2 (side-large), 4 (grid-2x2), 5 (photo-quote), 6 (carousel)
  const renderRightColumn = () => {
    if (presetId === 'side-large') {
      const slotId = displaySlots[0];
      if (!slotId) return null;
      return renderDraggableFrameWrapper(
        slotId,
        0,
        <BookPhotoFrame
          slotId={slotId}
          asset={assets[slotId]}
          altFallback={def.shortName}
          frameLabel="Ảnh chính"
          mediaKind={frameMeta[slotId]?.mediaKind ?? 'minh-hoa'}
          hint={def.imageSlot?.hint}
          tiltDeg={sidePosition === 'left' ? -1.2 : 1.2}
          className="h-full min-h-[380px] max-h-[620px] w-full"
          frameOpacity={frameMeta[slotId]?.opacity ?? 100}
          frameBrightness={frameMeta[slotId]?.brightness ?? 100}
          selected={selectedImageSlot === slotId}
          {...sharedFrameHandlers}
        />
      );
    }

    if (presetId === 'grid-2x2') {
      const gridCols = displaySlots.length === 1 ? 'grid-cols-1' : 'grid-cols-2';
      return (
        <div className={`grid h-[680px] w-full gap-4 ${gridCols}`}>
          {displaySlots.map((slotId, idx) =>
            renderDraggableFrameWrapper(
              slotId,
              idx,
              <BookPhotoFrame
                slotId={slotId}
                asset={assets[slotId]}
                altFallback={`${def.shortName} - Ô ${idx + 1}`}
                frameLabel={`Ô ${idx + 1}`}
                mediaKind={frameMeta[slotId]?.mediaKind ?? 'minh-hoa'}
                tiltDeg={idx % 2 === 0 ? -0.8 : 0.8}
                className="h-full w-full"
                compact
                frameOpacity={frameMeta[slotId]?.opacity ?? 100}
                frameBrightness={frameMeta[slotId]?.brightness ?? 100}
                selected={selectedImageSlot === slotId}
                {...sharedFrameHandlers}
              />
            )
          )}
        </div>
      );
    }

    if (presetId === 'photo-quote') {
      const slotId = displaySlots[0];
      if (!slotId) return null;
      const quoteText =
        frameMeta[slotId]?.quoteText ??
        (assets[slotId]?.caption?.trim() || def.quote || 'Ghi chú / trích dẫn nổi bật bên ảnh…');

      const commitQuoteText = (plain: string, _fmt: FormattedFieldValue) => {
        const prevMeta = slidePatch?.imageLayout?.frameMeta ?? {};
        onUpdateOverride?.(def.number, {
          imageLayout: {
            ...(slidePatch?.imageLayout ?? {}),
            frameMeta: {
              ...prevMeta,
              [slotId]: {
                ...(prevMeta[slotId] ?? {}),
                quoteText: plain
              }
            }
          }
        });
      };

      return (
        <div className="flex h-[700px] w-full flex-col justify-center gap-4">
          <div className="min-h-0 flex-1">
            {renderDraggableFrameWrapper(
              slotId,
              0,
              <BookPhotoFrame
                slotId={slotId}
                asset={assets[slotId]}
                altFallback={def.shortName}
                frameLabel="Ảnh + Trích dẫn"
                mediaKind={frameMeta[slotId]?.mediaKind ?? 'minh-hoa'}
                hint={def.imageSlot?.hint}
                tiltDeg={1}
                className="h-full w-full"
                frameOpacity={frameMeta[slotId]?.opacity ?? 100}
                frameBrightness={frameMeta[slotId]?.brightness ?? 100}
                selected={selectedImageSlot === slotId}
                {...sharedFrameHandlers}
              />
            )}
          </div>
          <div className="shrink-0 rounded-2xl border-2 border-[#C8963E] bg-[#FBF8F1] px-6 py-4 shadow-sm">
            <div className="font-calligraphy text-[30px] leading-snug text-[#7C2D12]">
              <EditableText
                value={quoteText}
                editMode={isEditing}
                maxLength={180}
                allowFormat={false}
                placeholder="Nhập trích dẫn hoặc chú thích lớn…"
                onCommit={commitQuoteText}
              />
            </div>
          </div>
        </div>
      );
    }

    // Preset 6: carousel ("Phim lật theo bước")
    if (isEditing) {
      // Show active selected/first frame big + 4 compact frame thumbnails below so user can fill all 4 slots easily
      const activeIdx = Math.max(
        0,
        displaySlots.findIndex((s) => s === selectedImageSlot)
      );
      const focusSlot = displaySlots[activeIdx] ?? displaySlots[0];
      return (
        <div className="flex h-[700px] w-full flex-col gap-3">
          <div className="min-h-0 flex-1">
            {renderDraggableFrameWrapper(
              focusSlot,
              activeIdx,
              <BookPhotoFrame
                slotId={focusSlot}
                asset={assets[focusSlot]}
                altFallback={`Phim lật ${activeIdx + 1}`}
                frameLabel={`Bước ảnh ${activeIdx + 1}/${displaySlots.length}`}
                mediaKind={frameMeta[focusSlot]?.mediaKind ?? 'minh-hoa'}
                tiltDeg={0.8}
                className="h-full w-full"
                frameOpacity={frameMeta[focusSlot]?.opacity ?? 100}
                frameBrightness={frameMeta[focusSlot]?.brightness ?? 100}
                selected={selectedImageSlot === focusSlot}
                {...sharedFrameHandlers}
              />
            )}
          </div>
          <div className="grid h-[126px] shrink-0 grid-cols-4 gap-2">
            {displaySlots.map((sid, idx) => {
              const a = assets[sid];
              const isFocus = sid === focusSlot;
              return (
                <button
                  key={sid}
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectImageSlot?.(sid);
                  }}
                  className={`relative flex flex-col items-center justify-center overflow-hidden rounded-xl border-2 bg-[#FBF8F1] text-[16px] font-bold ${
                    isFocus ? 'border-[#B3261E] ring-2 ring-[#B3261E]/30' : 'border-[#C8963E]/50'
                  }`}
                >
                  {a?.dataUrl ? (
                    <img src={a.dataUrl} alt={`Ảnh ${idx + 1}`} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-[#1F1A17]/60">Ảnh {idx + 1}</span>
                  )}
                  <span className="absolute bottom-1 left-1 rounded bg-[#1F1A17]/80 px-1.5 text-[14px] text-white">
                    {idx + 1}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    // Projector/Preview mode for carousel: step-driven Reveal slide deck
    const activeSlideIdx = displaySlots.length > 0 ? Math.max(0, step - 1) % displaySlots.length : 0;
    const activeCarouselSlot = displaySlots[activeSlideIdx];
    return (
      <div className="flex h-[680px] w-full flex-col justify-center gap-3">
        <div className="min-h-0 flex-1">
          {renderDraggableFrameWrapper(
            activeCarouselSlot,
            activeSlideIdx,
            <BookPhotoFrame
              key={activeCarouselSlot}
              slotId={activeCarouselSlot}
              asset={assets[activeCarouselSlot]}
              altFallback={`${def.shortName} (${activeSlideIdx + 1}/${displaySlots.length})`}
              mediaKind={frameMeta[activeCarouselSlot]?.mediaKind ?? 'minh-hoa'}
              tiltDeg={1}
              className="h-full w-full"
              frameOpacity={frameMeta[activeCarouselSlot]?.opacity ?? 100}
              frameBrightness={frameMeta[activeCarouselSlot]?.brightness ?? 100}
              editMode={false}
            />
          )}
        </div>
        {displaySlots.length > 1 && (
          <div className="flex items-center justify-center gap-2">
            {displaySlots.map((sid, idx) => (
              <span
                key={sid}
                className={`h-2.5 rounded-full transition-all ${
                  idx === activeSlideIdx ? 'w-8 bg-[#B3261E]' : 'w-2.5 bg-[#C8963E]/45'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="grid h-full grid-cols-12 items-center gap-8 px-20 pt-8 pb-20">
      <div
        className={`col-span-7 h-full min-w-0 [&>div]:h-full [&>div]:px-2 [&>div]:pt-3 [&>div]:pb-2 ${
          sidePosition === 'left' ? 'order-last' : 'order-first'
        }`}
      >
        {children}
      </div>
      <div
        className={`relative z-20 col-span-5 flex h-full items-center justify-center ${
          sidePosition === 'left' ? 'order-first' : 'order-last'
        }`}
      >
        {renderRightColumn()}
      </div>
    </div>
  );
};
