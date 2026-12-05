import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Cell, Pie, PieChart } from 'recharts';
import { MOTION_TOKENS } from '../styles/motionTokens';
import type { ChartDatum } from '../types/survey';

interface HorizontalResultChartProps {
  title: string;
  titleNode?: React.ReactNode;
  data: ChartDatum[];
  height?: number;
  labelWidth?: number;
  fontSize?: number;
  animate?: boolean;
  visible?: boolean;
  staggerMs?: number;
  className?: string;
}

export const HorizontalResultChart: React.FC<HorizontalResultChartProps> = ({
  title,
  titleNode,
  data,
  height,
  labelWidth = 200,
  fontSize = 28,
  animate = true,
  visible = true,
  staggerMs = 100,
  className = ''
}) => {
  const prefersReduced = useReducedMotion();
  const skipAnim = Boolean(prefersReduced || !animate);
  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const stepSec = Math.max(0.08, Math.min(0.12, staggerMs / 1000));
  const effectiveFont = Math.max(24, fontSize);

  return (
    <div
      className={`flex h-full flex-col justify-between rounded-[24px] border border-[#C8963E]/55 bg-[#FBF8F1]/92 px-7 py-6 shadow-[0_14px_34px_rgba(31,26,23,0.08)] ${className}`}
    >
      <h3 className="font-display mb-4 text-[32px] leading-tight font-extrabold text-[#1F1A17]">
        {titleNode ?? title}
      </h3>
      <div
        className="flex flex-1 flex-col justify-around gap-3"
        style={height ? { minHeight: height } : undefined}
      >
        {data.map((entry, idx) => {
          const ratio = visible ? Math.max(0.04, entry.count / maxCount) : 0;
          return (
            <div key={entry.key} className="flex items-center gap-4">
              <div
                className="shrink-0 truncate text-right font-bold text-[#1F1A17]"
                style={{ width: labelWidth, fontSize: effectiveFont }}
                title={entry.label}
              >
                {entry.shortLabel}
              </div>

              <div className="relative h-10 min-w-0 flex-1 overflow-hidden rounded-r-xl bg-[#EDE2C8]/65">
                <motion.div
                  initial={skipAnim ? false : { scaleX: 0 }}
                  animate={{ scaleX: entry.count === 0 && visible ? 0.02 : ratio }}
                  transition={
                    skipAnim
                      ? { duration: prefersReduced ? MOTION_TOKENS.duration.reduced : 0 }
                      : {
                          duration: MOTION_TOKENS.duration.medium,
                          delay: visible ? idx * stepSec : 0,
                          ease: MOTION_TOKENS.easeOut
                        }
                  }
                  style={{
                    backgroundColor: entry.color,
                    transformOrigin: 'left center',
                    willChange: skipAnim ? undefined : 'transform'
                  }}
                  className="h-full w-full rounded-r-xl"
                />
              </div>

              <div
                className="tabular-nums shrink-0 text-right font-extrabold text-[#1F1A17]"
                style={{ minWidth: effectiveFont >= 32 ? 156 : 132, fontSize: effectiveFont }}
              >
                {entry.percent}%{' '}
                <span className="text-[0.82em] font-semibold opacity-75">({entry.count})</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface DonutResultChartProps {
  title: string;
  titleNode?: React.ReactNode;
  data: ChartDatum[];
  height?: number;
  fontSize?: number;
  className?: string;
}

export const DonutResultChart: React.FC<DonutResultChartProps> = ({
  title,
  titleNode,
  data,
  height = 280,
  fontSize = 26,
  className = ''
}) => {
  const total = data.reduce((sum, item) => sum + item.count, 0);
  const activeData = total > 0 ? data.filter((d) => d.count > 0) : data;
  const effectiveFont = Math.max(24, fontSize);

  return (
    <div
      className={`flex h-full flex-col justify-between rounded-[24px] border border-[#C8963E]/55 bg-[#FBF8F1]/92 px-7 py-6 shadow-[0_14px_34px_rgba(31,26,23,0.08)] ${className}`}
    >
      <h3 className="font-display mb-3 text-[32px] leading-tight font-extrabold text-[#1F1A17]">
        {titleNode ?? title}
      </h3>
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <div className="flex shrink-0 items-center justify-center" style={{ width: 220, height: Math.min(230, height) }}>
          <PieChart width={220} height={Math.min(230, height)}>
            <Pie
              data={total > 0 ? activeData : [{ key: 'empty', count: 1, color: '#E6DCC8' }]}
              dataKey="count"
              nameKey="shortLabel"
              cx={110}
              cy={Math.floor(Math.min(230, height) / 2)}
              innerRadius={50}
              outerRadius={92}
              paddingAngle={total > 0 ? 3 : 0}
              isAnimationActive={false}
            >
              {(total > 0 ? activeData : [{ key: 'empty', color: '#E6DCC8' }]).map((entry) => (
                <Cell key={entry.key} fill={entry.color} stroke="none" />
              ))}
            </Pie>
          </PieChart>
        </div>

        <div className="flex w-full flex-col justify-center gap-2.5">
          {data.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3"
              style={{ fontSize: effectiveFont }}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="inline-block h-4 w-4 shrink-0 rounded-sm"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate font-bold text-[#1F1A17]">{item.shortLabel}</span>
              </div>
              <span className="tabular-nums shrink-0 font-extrabold text-[#1F1A17]">
                {item.percent}%{' '}
                <span className="text-[0.82em] font-semibold opacity-75">({item.count})</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
