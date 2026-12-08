import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  HelpCircle,
  MessageSquareWarning,
  RotateCcw,
  Send,
  SkipForward,
  Square,
} from 'lucide-react';
import type {
  CompletedQuestionRecord,
  InterviewQuestion,
  PendingQuestionReview,
  SessionConfig,
} from '../types/interview.ts';
import { FeedbackCard } from './FeedbackCard.tsx';
import { SessionProgressBar } from './SessionProgressBar.tsx';

interface InterviewViewProps {
  config: SessionConfig;
  activeQuestion: InterviewQuestion | null;
  pendingReview: PendingQuestionReview | null;
  completedRecords: CompletedQuestionRecord[];
  activeHints: string[];
  clarificationMessage: string | null;
  draftAnswer: string;
  onDraftChange: (value: string) => void;
  pendingAction: 'answer' | 'hint' | 'skip' | 'end' | null;
  apiError: string | null;
  canRetry: boolean;
  onSubmitAnswer: () => void;
  onContinueToNextQuestion: () => void;
  onRequestHint: () => void;
  onSkipQuestion: () => void;
  onEndInterview: () => void;
  onRetryFailedAction: () => void;
  onDismissError: () => void;
}

export const InterviewView: React.FC<InterviewViewProps> = ({
  config,
  activeQuestion,
  pendingReview,
  completedRecords,
  activeHints,
  clarificationMessage,
  draftAnswer,
  onDraftChange,
  pendingAction,
  apiError,
  canRetry,
  onSubmitAnswer,
  onContinueToNextQuestion,
  onRequestHint,
  onSkipQuestion,
  onEndInterview,
  onRetryFailedAction,
  onDismissError,
}) => {
  const [inputError, setInputError] = useState<string | null>(null);

  useEffect(() => {
    setInputError(null);
  }, [activeQuestion?.number, pendingReview]);

  const isBusy = pendingAction !== null;
  const assessedCount = completedRecords.filter(
    (r) => r.status === 'assessed',
  ).length;
  const skippedCount = completedRecords.filter(
    (r) => r.status === 'skipped',
  ).length;

  const currentQuestionNumber = pendingReview
    ? pendingReview.record.question.number
    : (activeQuestion?.number ?? 1);
  const currentDifficulty = pendingReview
    ? pendingReview.record.question.difficulty
    : activeQuestion?.difficulty;

  const handleFormSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draftAnswer.trim()) {
      setInputError(
        'Please write your answer before submitting, or use Hint or Skip.',
      );
      return;
    }
    setInputError(null);
    onSubmitAnswer();
  };

  const handleTextareaKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && !isBusy) {
      event.preventDefault();
      if (!draftAnswer.trim()) {
        setInputError(
          'Please write your answer before submitting, or use Hint or Skip.',
        );
        return;
      }
      setInputError(null);
      onSubmitAnswer();
    }
  };

  return (
    <>
      <SessionProgressBar
        config={config}
        currentQuestionNumber={currentQuestionNumber}
        completedCount={completedRecords.length}
        assessedCount={assessedCount}
        skippedCount={skippedCount}
        activeDifficulty={currentDifficulty}
        sticky={true}
      />

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
        {/* Non-Advancing API Error Banner */}
        {apiError && (
          <div
            role="alert"
            className="mb-6 border border-[#991B1B]/40 bg-[#FEF2F2] p-4 sm:p-5 text-sm text-[#991B1B] rounded-sm"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <div className="flex-1">
                <p className="font-semibold">
                  Action paused — your interview progress has not changed.
                </p>
                <p className="mt-1 text-[#7F1D1D]">{apiError}</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  {canRetry && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={onRetryFailedAction}
                      className="inline-flex min-h-[40px] items-center gap-1.5 bg-[#991B1B] px-4 py-2 text-xs font-semibold text-[#FFFFFF] hover:bg-[#7F1D1D] disabled:opacity-50 cursor-pointer rounded-sm"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retry Action</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onDismissError}
                    className="inline-flex min-h-[40px] items-center border border-[#991B1B]/40 bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer rounded-sm"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dedicated Post-Submission Feedback Panel (Hides previous question/answer & waits for Continue) */}
        {pendingReview ? (
          <section
            aria-label="Dedicated assessment feedback panel"
            className="space-y-6"
          >
            {pendingReview.transitionNote && (
              <div
                aria-label="Difficulty adaptation"
                className="border border-[#14452F]/25 bg-[#F2F7F4] px-5 py-3.5 text-sm font-medium text-[#14452F] rounded-sm"
              >
                {pendingReview.transitionNote}
              </div>
            )}

            <FeedbackCard
              question={pendingReview.record.question}
              status={pendingReview.record.status}
              feedback={pendingReview.record.feedback}
              skippedNotice={pendingReview.record.skippedNotice}
              illustrativeStrongAnswer={
                pendingReview.record.illustrativeStrongAnswer
              }
              headingPrefix="Assessment Feedback"
              showQuestionPrompt={false}
              showSubmittedAnswer={false}
            />

            <div className="flex flex-col gap-3 border-t border-[#DCD6C8] pt-5 sm:flex-row sm:items-center sm:justify-between">
              {!pendingReview.isFinalQuestion ? (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onEndInterview}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-[#991B1B]/35 bg-transparent px-4 py-2.5 text-sm font-semibold text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer rounded-sm"
                >
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>End interview</span>
                </button>
              ) : (
                <p className="text-xs font-medium text-[#14452F]">
                  All {config.length} questions completed — ready for your
                  session summary.
                </p>
              )}

              <button
                type="button"
                disabled={isBusy}
                onClick={onContinueToNextQuestion}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 bg-[#14452F] px-6 py-3 text-sm font-semibold text-[#FBF9F5] hover:bg-[#0F3826] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-sm"
              >
                <span>
                  {pendingReview.isFinalQuestion
                    ? 'Continue to Session Summary'
                    : 'Continue to Next Question'}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        ) : (
          activeQuestion && (
            /* Active Question & Clean Empty/Current Composer */
            <section
              aria-label={`Active Question ${activeQuestion.number}`}
              className="border border-[#DCD6C8] bg-[#FFFFFF] p-6 sm:p-8 rounded-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD6C8] pb-4">
                <div className="font-mono text-xs font-semibold text-[#14452F] tabular-nums">
                  Active Question {activeQuestion.number} of {config.length} ·{' '}
                  {activeQuestion.category} · {activeQuestion.difficulty}
                </div>
                <span className="text-xs text-[#57665D]">
                  Answer directly in the composer below
                </span>
              </div>

              <h1 className="mt-5 font-display text-xl font-semibold leading-snug text-[#16201A] sm:text-2xl">
                {activeQuestion.prompt}
              </h1>

              {activeQuestion.assumptions && (
                <div className="mt-5 border border-[#DCD6C8] bg-[#FBF9F5] p-4 rounded-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#57665D]">
                    Given Assumptions
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#3D4B42]">
                    {activeQuestion.assumptions}
                  </p>
                </div>
              )}

              {/* Clarification Requested (Without Advancing) */}
              {clarificationMessage && (
                <div
                  role="status"
                  className="mt-5 flex items-start gap-3 border border-[#92400E]/30 bg-[#FFFBEB] p-4 text-sm text-[#92400E] rounded-sm"
                >
                  <MessageSquareWarning
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold">Clarification Requested</p>
                    <p className="mt-1 leading-relaxed text-[#78350F]">
                      {clarificationMessage}
                    </p>
                  </div>
                </div>
              )}

              {/* Hints Received for Active Question */}
              {activeHints.length > 0 && (
                <div className="mt-5 space-y-2.5">
                  {activeHints.map((hint, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 border border-[#14452F]/25 bg-[#F2F7F4] p-4 text-sm text-[#16201A] rounded-sm"
                    >
                      <HelpCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#14452F]"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#14452F]">
                          Coaching Hint {activeHints.length > 1 ? idx + 1 : ''}
                        </p>
                        <p className="mt-1 leading-relaxed text-[#3D4B42]">
                          {hint}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Response Composer */}
              <form
                onSubmit={handleFormSubmit}
                className="mt-6 border-t border-[#DCD6C8] pt-6"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <label
                    htmlFor="candidate-response"
                    className="text-sm font-semibold text-[#16201A]"
                  >
                    Your Response
                  </label>
                  <span
                    data-testid="char-counter"
                    className="font-mono text-xs text-[#57665D] tabular-nums"
                  >
                    {draftAnswer.length} chars · Ctrl/Cmd + Enter to submit
                  </span>
                </div>

                <textarea
                  id="candidate-response"
                  rows={6}
                  value={draftAnswer}
                  disabled={isBusy}
                  onChange={(e) => {
                    onDraftChange(e.target.value);
                    if (inputError) setInputError(null);
                  }}
                  onKeyDown={handleTextareaKeyDown}
                  placeholder={
                    activeQuestion.category === 'Technical'
                      ? 'Walk through your reasoning step-by-step, state key assumptions, and trace the financial impact...'
                      : 'Structure your response using Situation, Task, Action, and measurable Result...'
                  }
                  className="mt-2.5 w-full min-h-[150px] resize-y border border-[#C8C0B0] bg-[#FBF9F5] p-4 text-sm leading-relaxed text-[#16201A] placeholder:text-[#76847C] focus:border-[#14452F] focus:bg-[#FFFFFF] disabled:opacity-60 rounded-sm"
                />

                {inputError && (
                  <p
                    role="alert"
                    className="mt-2 text-xs font-medium text-[#991B1B]"
                  >
                    {inputError}
                  </p>
                )}

                {/* Action Bar: Submit, Hint, Skip, End interview */}
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="submit"
                      disabled={isBusy}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-[#14452F] px-5 py-2.5 text-sm font-semibold text-[#FBF9F5] hover:bg-[#0F3826] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-sm"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {pendingAction === 'answer'
                          ? 'Evaluating Response...'
                          : 'Submit Response'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setInputError(null);
                        onRequestHint();
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-[#DCD6C8] bg-[#FBF9F5] px-4 py-2.5 text-sm font-semibold text-[#16201A] hover:border-[#14452F] hover:bg-[#F2F7F4] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-sm"
                    >
                      <HelpCircle
                        className="h-4 w-4 text-[#14452F]"
                        aria-hidden="true"
                      />
                      <span>
                        {pendingAction === 'hint' ? 'Getting Hint...' : 'Hint'}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => {
                        setInputError(null);
                        onSkipQuestion();
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-[#DCD6C8] bg-[#FBF9F5] px-4 py-2.5 text-sm font-semibold text-[#16201A] hover:border-[#14452F] hover:bg-[#F3EFE7] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-sm"
                    >
                      <SkipForward
                        className="h-4 w-4 text-[#57665D]"
                        aria-hidden="true"
                      />
                      <span>
                        {pendingAction === 'skip' ? 'Skipping...' : 'Skip'}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setInputError(null);
                      onEndInterview();
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-[#991B1B]/35 bg-transparent px-4 py-2.5 text-sm font-semibold text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-sm"
                  >
                    <Square className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {pendingAction === 'end'
                        ? 'Ending Session...'
                        : 'End interview'}
                    </span>
                  </button>
                </div>
              </form>
            </section>
          )
        )}
      </main>
    </>
  );
};
