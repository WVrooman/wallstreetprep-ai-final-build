import React from 'react';
import type { DifficultyLevel, SessionConfig } from '../types/interview.ts';

interface SessionProgressBarProps {
  config: SessionConfig;
  currentQuestionNumber: number;
  completedCount: number;
  assessedCount: number;
  skippedCount: number;
  activeDifficulty?: DifficultyLevel;
  sticky?: boolean;
  isSummary?: boolean;
}

export const SessionProgressBar: React.FC<SessionProgressBarProps> = ({
  config,
  currentQuestionNumber,
  completedCount,
  assessedCount,
  skippedCount,
  activeDifficulty,
  sticky = true,
  isSummary = false,
}) => {
  const clampedCompleted = Math.max(0, Math.min(completedCount, config.length));
  const progressPercent = Math.round((clampedCompleted / config.length) * 100);
  const displayQuestionNumber = Math.max(
    1,
    Math.min(currentQuestionNumber, config.length),
  );

  return (
    <section
      aria-label="Interview progress"
      className={`border-b border-[#DCD6C8] bg-[#FBF9F5]/95 backdrop-blur-xs ${
        sticky ? 'sticky top-0 z-20' : ''
      }`}
    >
      <div className="mx-auto max-w-4xl px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-[#16201A] tabular-nums">
            <span className="font-semibold text-[#14452F]">
              {isSummary
                ? `Completed ${clampedCompleted} of ${config.length}`
                : `Question ${displayQuestionNumber} of ${config.length}`}
            </span>
            <span aria-hidden="true" className="text-[#A8A090]">
              ·
            </span>
            <span className="text-[#57665D]">
              {config.role} · {config.category}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs text-[#3D4B42] tabular-nums">
            <span>
              {clampedCompleted}/{config.length} completed
            </span>
            <span aria-hidden="true" className="text-[#A8A090]">
              ·
            </span>
            <span
              data-testid="progress-percent"
              className="font-semibold text-[#14452F]"
            >
              {progressPercent}%
            </span>
            {activeDifficulty && !isSummary && (
              <>
                <span aria-hidden="true" className="text-[#A8A090]">
                  ·
                </span>
                <span>Level: {activeDifficulty}</span>
              </>
            )}
          </div>
        </div>

        <div
          className="mt-2.5 h-2 w-full overflow-hidden rounded-sm bg-[#E6E1D6]"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={
            isSummary
              ? `Session completion: ${progressPercent}% (${clampedCompleted} of ${config.length} questions completed)`
              : `Question ${displayQuestionNumber} of ${config.length} — ${progressPercent}% completed`
          }
        >
          <div
            className="h-full bg-[#14452F] transition-[width] duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#57665D] tabular-nums">
          <span>Assessed: {assessedCount}</span>
          <span aria-hidden="true">·</span>
          <span>Skipped: {skippedCount}</span>
        </div>
      </div>
    </section>
  );
};
