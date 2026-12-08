import React, { useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Info,
  RotateCcw,
} from 'lucide-react';
import type {
  CompletedQuestionRecord,
  OutcomeCounts,
  SessionConfig,
  SessionSummaryData,
} from '../types/interview.ts';
import { FeedbackCard } from './FeedbackCard.tsx';
import { SessionProgressBar } from './SessionProgressBar.tsx';

interface SummaryViewProps {
  config: SessionConfig;
  counts: OutcomeCounts;
  isPartialSession: boolean;
  summary: SessionSummaryData | null;
  completedRecords: CompletedQuestionRecord[];
  isLoading: boolean;
  apiError: string | null;
  onRetrySummary: () => void;
  onStartNewSession: () => void;
}

export const SummaryView: React.FC<SummaryViewProps> = ({
  config,
  counts,
  isPartialSession,
  summary,
  completedRecords,
  isLoading,
  apiError,
  onRetrySummary,
  onStartNewSession,
}) => {
  const [expandedQuestionNumber, setExpandedQuestionNumber] = useState<
    number | null
  >(
    completedRecords.length > 0
      ? completedRecords[completedRecords.length - 1].question.number
      : null,
  );

  const completedCount = counts.assessed + counts.skipped;

  const outcomeTiles = [
    {
      label: 'Assessed',
      value: counts.assessed,
      note: 'Submitted & evaluated',
      emphasis: 'text-[#14452F]',
    },
    {
      label: 'Skipped',
      value: counts.skipped,
      note: 'Not Assessed (excluded from gaps)',
      emphasis: 'text-[#3D4B42]',
    },
    {
      label: 'Unanswered',
      value: counts.unanswered,
      note: 'Active prompt left unanswered',
      emphasis: 'text-[#92400E]',
    },
    {
      label: 'Not Presented',
      value: counts.notPresented,
      note: 'Remaining prompts not shown',
      emphasis: 'text-[#57665D]',
    },
  ];

  return (
    <>
      <SessionProgressBar
        config={config}
        currentQuestionNumber={counts.totalLength}
        completedCount={completedCount}
        assessedCount={counts.assessed}
        skippedCount={counts.skipped}
        sticky={false}
        isSummary={true}
      />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* Header */}
        <section className="border-b border-[#DCD6C8] pb-6">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#14452F]">
            {isPartialSession
              ? 'Partial Session Summary (Incomplete)'
              : 'Completed Session Summary'}
          </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[#16201A] sm:text-4xl">
          {config.role} Interview Review
        </h1>
        <p className="mt-2 font-mono text-xs text-[#57665D] tabular-nums">
          Category: {config.category} · Starting Difficulty:{' '}
          {config.startingDifficulty} · Requested Length: {counts.totalLength}{' '}
          questions
        </p>
      </section>

      {/* Four Separate Outcome Counts */}
      <section aria-label="Question outcome counts" className="mt-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {outcomeTiles.map((tile) => (
            <div
              key={tile.label}
              className="border border-[#DCD6C8] bg-[#FFFFFF] p-4 rounded-sm"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-[#57665D]">
                {tile.label}
              </p>
              <p
                className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${tile.emphasis}`}
              >
                {tile.value}
              </p>
              <p className="mt-1 text-xs leading-snug text-[#57665D]">
                {tile.note}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-2.5 font-mono text-xs text-[#57665D] tabular-nums">
          Outcome breakdown: {counts.assessed} assessed + {counts.skipped}{' '}
          skipped + {counts.unanswered} unanswered + {counts.notPresented} not
          presented = {counts.totalLength} requested questions
        </p>
      </section>

      {/* Summary Loading / Error / Content */}
      <section aria-label="Coaching summary" className="mt-8">
        {isLoading && (
          <div className="border border-[#DCD6C8] bg-[#FFFFFF] p-6 sm:p-8 rounded-sm">
            <p className="font-display text-xl font-semibold text-[#16201A]">
              Compiling your session summary...
            </p>
            <p className="mt-2 text-sm text-[#57665D]">
              Synthesizing your observed responses, strengths, and study
              priorities.
            </p>
          </div>
        )}

        {apiError && !summary && (
          <div className="space-y-6">
            <div
              role="alert"
              className="border border-[#991B1B]/40 bg-[#FEF2F2] p-5 text-sm text-[#991B1B] rounded-sm"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">
                    Could not generate the AI narrative summary.
                  </p>
                  <p className="mt-1 text-[#7F1D1D]">{apiError}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#7F1D1D]">
                    Your recorded session outcome statistics above and all
                    completed question assessments below remain preserved without
                    inferred strengths or unsupported conclusions.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={onRetrySummary}
                      className="inline-flex min-h-[40px] items-center gap-1.5 bg-[#991B1B] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#7F1D1D] disabled:opacity-50 cursor-pointer rounded-sm"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry Summary Generation</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <aside
              aria-label="Educational practice disclaimer"
              className="flex items-start gap-3 border border-[#DCD6C8] bg-[#F3EFE7] p-5 text-xs leading-relaxed text-[#3D4B42] rounded-sm"
            >
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-[#14452F]"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-[#16201A]">
                  Educational Practice Disclaimer
                </p>
                <p className="mt-1">
                  These assessments are provided solely for educational
                  interview practice and do not represent official employer
                  evaluations or guarantee internship or employment outcomes.
                </p>
              </div>
            </aside>
          </div>
        )}

        {summary && (
          <div className="space-y-6">
            {summary.generationSource === 'compiled_assessments' && (
              <div
                role="status"
                className="flex flex-col gap-3 border border-[#14452F]/25 bg-[#F2F7F4] p-4 text-xs text-[#14452F] rounded-sm sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="leading-relaxed">
                  {summary.compilationNotice ||
                    'Compiled deterministically from the individual AI assessments already recorded in this session.'}
                </p>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={onRetrySummary}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 border border-[#14452F] bg-[#FFFFFF] px-3 py-1.5 font-semibold text-[#14452F] hover:bg-[#FBF9F5] disabled:opacity-50 cursor-pointer rounded-sm"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Retry AI Narrative</span>
                </button>
              </div>
            )}

            <div className="border border-[#DCD6C8] bg-[#FFFFFF] p-6 sm:p-8 rounded-sm divide-y divide-[#ECE7DC]">
              {/* Overview */}
              <div className="pb-6">
                <h2 className="font-display text-xl font-semibold text-[#16201A]">
                  {summary.generationSource === 'compiled_assessments'
                    ? 'Session Summary — Compiled from Your Interview Assessments'
                    : isPartialSession
                      ? 'Partial Session Overview'
                      : 'Session Overview'}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#3D4B42]">
                  {summary.sessionOverview}
                </p>
              </div>

              {/* Strengths & Knowledge Gaps */}
              <div className="grid gap-6 py-6 md:grid-cols-2">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#14452F]">
                    Demonstrated Strengths
                  </h3>
                  <ul className="mt-3 list-disc space-y-2 pl-4 text-sm leading-relaxed text-[#3D4B42]">
                    {summary.demonstratedStrengths.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="font-display text-lg font-semibold text-[#92400E]">
                    Identified Knowledge Gaps &amp; Areas for Improvement
                  </h3>
                  <ul className="mt-3 list-disc space-y-2 pl-4 text-sm leading-relaxed text-[#3D4B42]">
                    {summary.identifiedKnowledgeGaps.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                  {counts.skipped > 0 && (
                    <p className="mt-3 text-xs text-[#57665D]">
                      Note: Skipped questions ({counts.skipped}) are marked Not
                      Assessed and are not treated as knowledge gaps.
                    </p>
                  )}
                </div>
              </div>

              {/* Recommended Study Priorities */}
              <div className="pt-6">
                <h3 className="font-display text-lg font-semibold text-[#16201A]">
                  Recommended Study Priorities
                </h3>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#3D4B42]">
                  {summary.recommendedStudyPriorities.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Educational Disclaimer */}
            <aside
              aria-label="Educational practice disclaimer"
              className="flex items-start gap-3 border border-[#DCD6C8] bg-[#F3EFE7] p-5 text-xs leading-relaxed text-[#3D4B42] rounded-sm"
            >
              <Info
                className="mt-0.5 h-4 w-4 shrink-0 text-[#14452F]"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-[#16201A]">
                  Educational Practice Disclaimer
                </p>
                <p className="mt-1">{summary.educationalDisclaimer}</p>
              </div>
            </aside>
          </div>
        )}
      </section>

      {/* Question-by-Question Review */}
      {completedRecords.length > 0 && (
        <section
          aria-label="Question-by-question feedback review"
          className="mt-10 border-t border-[#DCD6C8] pt-8"
        >
          <h2 className="font-display text-2xl font-semibold text-[#16201A]">
            Question-by-Question Feedback
          </h2>
          <p className="mt-1 text-sm text-[#57665D]">
            Expand any question from this session to review your response,
            assessment feedback, or illustrative strong answer.
          </p>

          <div className="mt-5 space-y-4">
            {completedRecords.map((record) => {
              const isExpanded =
                expandedQuestionNumber === record.question.number;
              return (
                <div key={record.question.number}>
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedQuestionNumber(
                        isExpanded ? null : record.question.number,
                      )
                    }
                    className="flex min-h-[48px] w-full items-center justify-between gap-4 border border-[#DCD6C8] bg-[#FFFFFF] px-5 py-3.5 text-left hover:bg-[#F3EFE7] transition-colors cursor-pointer rounded-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs text-[#57665D] tabular-nums">
                        Question {record.question.number} ·{' '}
                        {record.question.category} ·{' '}
                        {record.question.difficulty} ·{' '}
                        {record.status === 'assessed' && record.feedback
                          ? `Rating: ${record.feedback.rating}`
                          : 'Not Assessed (Skipped)'}
                      </p>
                      <p className="mt-1 truncate text-sm font-semibold text-[#16201A]">
                        {record.question.prompt}
                      </p>
                    </div>
                    {isExpanded ? (
                      <ChevronUp
                        className="h-4 w-4 shrink-0 text-[#57665D]"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-[#57665D]"
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="mt-2">
                      <FeedbackCard
                        question={record.question}
                        status={record.status}
                        submittedAnswer={record.submittedAnswer}
                        feedback={record.feedback}
                        skippedNotice={record.skippedNotice}
                        illustrativeStrongAnswer={
                          record.illustrativeStrongAnswer
                        }
                        headingPrefix="Session Review"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Primary Action Footer */}
      <div className="mt-10 flex justify-end border-t border-[#DCD6C8] pt-6">
        <button
          type="button"
          onClick={onStartNewSession}
          className="min-h-[48px] bg-[#14452F] px-6 py-3 text-sm font-semibold text-[#FBF9F5] hover:bg-[#0F3826] transition-colors whitespace-nowrap cursor-pointer rounded-sm"
        >
          Start New Mock Interview
        </button>
      </div>
    </main>
    </>
  );
};
