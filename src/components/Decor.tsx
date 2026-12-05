import React from 'react';
import {
  motion,
  useReducedMotion,
  type TargetAndTransition,
  type Transition,
  type VariantLabels
} from 'framer-motion';
import { DECOR_FILES, type DecorAssetId } from '../content/decor';
import { MOTION_TOKENS } from '../styles/motionTokens';

export interface DecorProps {
  id: DecorAssetId;
  /** Màu tô cho các file nét đen (dùng CSS mask-image + background-color) */
  color?: string;
  /** Bộ lọc màu nhẹ (nếu cần điều chỉnh tông cho file PNG màu) */
  filter?: string;
  /** Đặt họa tiết màu trong "tem" giấy dó bo góc 24px khi hiển thị trên nền tối */
  darkStamp?: boolean;
  className?: string;
  style?: React.CSSProperties;
  alt?: string;
}

/**
 * Hiển thị họa tiết PNG nền trong suốt (từ public/assets/aistudio/).
 * - Không dùng mix-blend-mode.
 * - Các file nét đen (kind === 'mask') được tô màu bằng CSS mask-image + background-color.
 * - Các file màu (kind === 'color') hiển thị trực tiếp bằng <img>.
 */
export const Decor: React.FC<DecorProps> = ({
  id,
  color = '#5A3E2B',
  filter,
  darkStamp = false,
  className = '',
  style,
  alt = ''
}) => {
  const asset = DECOR_FILES[id];
  const ratio = `${asset.width} / ${asset.height}`;

  const content =
    asset.kind === 'mask' ? (
      <div
        className={darkStamp ? 'h-full w-auto' : className}
        style={{
          aspectRatio: ratio,
          backgroundColor: color,
          maskImage: `url(${asset.src})`,
          WebkitMaskImage: `url(${asset.src})`,
          maskSize: 'contain',
          WebkitMaskSize: 'contain',
          maskRepeat: 'no-repeat',
          WebkitMaskRepeat: 'no-repeat',
          maskPosition: 'center',
          WebkitMaskPosition: 'center',
          ...(darkStamp ? undefined : style)
        }}
        aria-hidden={alt === '' ? true : undefined}
      />
    ) : (
      <img
        src={asset.src}
        alt={alt}
        draggable={false}
        decoding="async"
        className={`pointer-events-none block select-none object-contain ${
          darkStamp ? 'h-full w-auto' : className
        }`}
        style={{
          aspectRatio: ratio,
          filter,
          ...(darkStamp ? undefined : style)
        }}
        aria-hidden={alt === '' ? true : undefined}
      />
    );

  if (darkStamp) {
    return (
      <div
        className={`overflow-hidden rounded-[24px] border border-[#C8963E]/70 bg-[#F6EEDC] px-4 py-2 shadow-sm ${className}`}
        style={style}
        aria-hidden={alt === '' ? true : undefined}
      >
        {content}
      </div>
    );
  }

  return content;
};

export interface DecorSpaceStripProps {
  id: DecorAssetId;
  color?: string;
  filter?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Lặp ngang dải hoa văn kín chiều rộng bằng background/mask repeat: space (không kéo dãn, không cắt nửa hình).
 */
export const DecorSpaceStrip: React.FC<DecorSpaceStripProps> = ({
  id,
  color = '#C8963E',
  filter,
  className = '',
  style
}) => {
  const asset = DECOR_FILES[id];

  if (asset.kind === 'mask') {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none w-full select-none ${className}`}
        style={{
          backgroundColor: color,
          maskImage: `url(${asset.src})`,
          WebkitMaskImage: `url(${asset.src})`,
          maskSize: 'auto 100%',
          WebkitMaskSize: 'auto 100%',
          maskRepeat: 'space',
          WebkitMaskRepeat: 'space',
          maskPosition: 'left center',
          WebkitMaskPosition: 'left center',
          ...style
        }}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none w-full select-none ${className}`}
      style={{
        backgroundImage: `url(${asset.src})`,
        backgroundSize: 'auto 100%',
        backgroundRepeat: 'space',
        backgroundPosition: 'center',
        filter,
        ...style
      }}
    />
  );
};

export interface BronzeDrumHeroProps {
  className?: string;
  style?: React.CSSProperties;
  layoutId?: string;
  spin?: boolean;
  pauseSpin?: boolean;
  spinDurationSec?: 90 | 120;
  initial?: boolean | TargetAndTransition | VariantLabels;
  animate?: boolean | TargetAndTransition | VariantLabels;
  transition?: Transition;
}

/**
 * Hiển thị Trống đồng Đông Sơn vàng thật (/assets/aistudio/trong-dong-vang_565a855a.png)
 * trên nền trong suốt, xoay rất chậm qua transform trên wrapper (will-change: transform).
 */
export const BronzeDrumHero: React.FC<BronzeDrumHeroProps> = ({
  className = 'h-[580px] w-[580px]',
  style,
  layoutId,
  spin = true,
  pauseSpin = false,
  spinDurationSec = 90,
  initial = false,
  animate,
  transition
}) => {
  const reduceMotion = useReducedMotion();
  const canSpin = Boolean(spin && !reduceMotion);
  const spinClass = spinDurationSec === 120 ? 'animate-spin-120s' : 'animate-spin-very-slow';

  return (
    <motion.div
      layout={Boolean(layoutId) && !reduceMotion}
      layoutId={!reduceMotion ? layoutId : undefined}
      initial={initial}
      animate={animate}
      transition={
        transition ?? {
          layout: { duration: MOTION_TOKENS.duration.slow, ease: MOTION_TOKENS.ease }
        }
      }
      style={style}
      className={className}
      aria-hidden="true"
    >
      <div
        className={canSpin ? `${spinClass} h-full w-full` : 'h-full w-full'}
        style={{
          animationPlayState: canSpin && !pauseSpin ? 'running' : 'paused',
          willChange: canSpin ? 'transform' : undefined
        }}
      >
        <img
          src={DECOR_FILES.trongDongVang.src}
          alt=""
          draggable={false}
          decoding="async"
          className="pointer-events-none h-full w-full select-none object-contain"
        />
      </div>
    </motion.div>
  );
};
