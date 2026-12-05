import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Cell, Pie, PieChart } from 'recharts';
import { MOTION_TOKENS } from '../styles/motionTokens';
import type { ChartDatum } from '../types/survey';

import { CountUpStat } from './Reveal';

interface HorizontalResultChartProps {
  title: string;
  titleNode?: React.ReactNode;
  data: ChartDatum[];
  height?: number;
  labelWidth?: number;
  fontSize?: number;
  numberFontSize?: number;
  titleFontSize?: number;
  animate?: boolean;
  visible?: boolean;
  staggerMs?: number;
  variant?: 'stacked' | 'inline';
  equalHeightRows?: boolean;
  showCommitmentLabel?: boolean;
  className?: string;
}

export const HorizontalResultChart: React.FC<HorizontalResultChartProps> = ({
  title,
  titleNode,
  data,
  height,
  labelWidth = 200,
  fontSize = 30,
  numberFontSize = 36,
  titleFontSize = 40,
  animate = true,
  visible = true,
  staggerMs = 100,
  variant = 'stacked',
  equalHeightRows = false,
  showCommitmentLabel = false,
  className = ''
}) => {
  const prefersReduced = useReducedMotion();
  const skipAnim = Boolean(prefersReduced || !animate);
  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const stepSec = Math.max(0.08, Math.min(0.12, staggerMs / 1000));
  const effectiveLabelFont = Math.max(28, fontSize);
  const effectiveNumFont = Math.max(28, numberFontSize);
  const effectiveTitleFont = Math.max(40, titleFontSize);

  return (
    <div
      data-overflow-guard="true"
      className={`flex h-full flex-col justify-between rounded-[24px] border border-[#C8963E]/55 bg-[#FBF8F1]/92 px-6 py-5 shadow-[0_14px_34px_rgba(31,26,23,0.08)] ${className}`}
    >
      <h3
        style={{ fontSize: effectiveTitleFont }}
        className="font-display mb-3 shrink-0 leading-[1.15] font-extrabold text-[#1F1A17] whitespace-normal break-words"
      >
        {titleNode ?? title}
      </h3>
      <div
        className={
          equalHeightRows
            ? 'grid flex-1 grid-rows-4 gap-3.5'
            : 'flex flex-1 flex-col justify-evenly gap-3.5'
        }
        style={height ? { minHeight: height } : undefined}
      >
        {data.map((entry, idx) => {
          const targetRatio = visible
            ? entry.count === 0
              ? 0.02
              : Math.max(0.04, entry.count / maxCount)
            : 0;
          const adaptiveRowLabelFont =
            entry.label.length > 42
              ? Math.max(28, effectiveLabelFont - 4)
              : effectiveLabelFont;

          if (variant === 'inline') {
            return (
              <div key={entry.key} className="flex items-center gap-4">
                <div
                  className="shrink-0 text-right font-bold text-[#1F1A17] whitespace-normal break-words leading-[1.2]"
                  style={{ width: labelWidth, fontSize: adaptiveRowLabelFont }}
                >
                  {entry.label}
                </div>

                <div className="relative h-9 min-w-0 flex-1 overflow-hidden rounded-r-xl bg-[#EDE2C8]/70">
                  <motion.div
                    initial={skipAnim ? false : { scaleX: 0 }}
                    animate={{ scaleX: targetRatio }}
                    transition={
                      skipAnim
                        ? { duration: prefersReduced ? MOTION_TOKENS.duration.reduced : 0 }
                        : {
                            duration: 0.6,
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
                  className="tabular-nums shrink-0 text-right font-extrabold text-[#1F1A17] whitespace-nowrap"
                  style={{ fontSize: effectiveNumFont }}
                >
                  <CountUpStat
                    target={entry.percent}
                    suffix="%"
                    durationMs={600}
                    animate={!skipAnim}
                    visible={visible}
                  />{' '}
                  <span className="text-[0.86em] font-bold opacity-80">
                    (
                    <CountUpStat
                      target={entry.count}
                      durationMs={600}
                      animate={!skipAnim}
                      visible={visible}
                    />
                    )
                  </span>
                </div>
              </div>
            );
          }

          return (
            <div
              key={entry.key}
              className={`flex flex-col justify-center ${
                equalHeightRows
                  ? 'h-full rounded-2xl border border-[#C8963E]/25 bg-[#F6EEDC]/55 px-5 py-2.5'
                  : ''
              }`}
            >
              <div
                className="font-bold text-[#1F1A17] whitespace-normal break-words leading-[1.2]"
                style={{ fontSize: adaptiveRowLabelFont }}
              >
                {entry.label}
              </div>

              <div className="mt-1.5 flex items-center gap-4">
                <div
                  className={`relative min-w-0 flex-1 overflow-hidden rounded-r-xl rounded-l-md bg-[#EDE2C8]/75 ${
                    equalHeightRows ? 'h-8' : 'h-7'
                  }`}
                >
                  <motion.div
                    initial={skipAnim ? false : { scaleX: 0 }}
                    animate={{ scaleX: targetRatio }}
                    transition={
                      skipAnim
                        ? { duration: prefersReduced ? MOTION_TOKENS.duration.reduced : 0 }
                        : {
                            duration: 0.6,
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
                  className="tabular-nums shrink-0 text-right font-extrabold text-[#1F1A17] whitespace-nowrap leading-none"
                  style={{ fontSize: effectiveNumFont }}
                >
                  {showCommitmentLabel ? (
                    <>
                      <CountUpStat
                        target={entry.count}
                        durationMs={600}
                        animate={!skipAnim}
                        visible={visible}
                      />{' '}
                      <span className="text-[0.76em] font-bold opacity-80">cam kết · </span>
                      <CountUpStat
                        target={entry.percent}
                        suffix="%"
                        durationMs={600}
                        animate={!skipAnim}
                        visible={visible}
                      />
                    </>
                  ) : (
                    <>
                      <CountUpStat
                        target={entry.percent}
                        suffix="%"
                        durationMs={600}
                        animate={!skipAnim}
                        visible={visible}
                      />{' '}
                      <span className="text-[0.82em] font-bold opacity-80">
                        (
                        <CountUpStat
                          target={entry.count}
                          durationMs={600}
                          animate={!skipAnim}
                          visible={visible}
                        />
                        )
                      </span>
                    </>
                  )}
                </div>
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
