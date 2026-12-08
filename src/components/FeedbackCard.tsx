import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  SkipForward,
  TrendingUp,
} from 'lucide-react';
import type {
  InterviewQuestion,
  QuestionAssessmentFeedback,
} from '../types/interview.ts';

interface FeedbackCardProps {
  question: InterviewQuestion;
  status: 'assessed' | 'skipped';
  submittedAnswer?: string;
  feedback?: QuestionAssessmentFeedback;
  skippedNotice?: string;
  illustrativeStrongAnswer?: string;
  headingPrefix?: string;
  showQuestionPrompt?: boolean;
  showSubmittedAnswer?: boolean;
}

function getRatingPresentation(rating: QuestionAssessmentFeedback['rating']) {
  switch (rating) {
    case 'Strong':
      return {
        label: 'Strong',
        containerClass: 'border-[#14532D]/30 bg-[#ECFDF5] text-[#14532D]',
        Icon: CheckCircle2,
      };
    case 'Developing':
      return {
        label: 'Developing',
        containerClass: 'border-[#92400E]/30 bg-[#FFFBEB] text-[#92400E]',
        Icon: TrendingUp,
      };
    case 'Needs Improvement':
      return {
        label: 'Needs Improvement',
        containerClass: 'border-[#991B1B]/30 bg-[#FEF2F2] text-[#991B1B]',
        Icon: AlertCircle,
      };
  }
}

export const FeedbackCard: React.FC<FeedbackCardProps> = ({
  question,
  status,
  submittedAnswer,
  feedback,
  skippedNotice,
  illustrativeStrongAnswer,
  headingPrefix = 'Assessment & Feedback',
  showQuestionPrompt = true,
  showSubmittedAnswer = true,
}) => {
  const answerExample =
    feedback?.illustrativeStrongAnswer ?? illustrativeStrongAnswer ?? '';

  return (
    <article
      aria-label={`${headingPrefix} for Question ${question.number}`}
      className="border border-[#DCD6C8] bg-[#FFFFFF] p-5 sm:p-7 rounded-sm"
    >
      {/* Distinct Header + Rating Separation */}
      <div className="flex flex-col gap-4 border-b border-[#DCD6C8] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-xs font-medium text-[#57665D] tabular-nums">
            {headingPrefix} · Question {question.number} · {question.category} ·{' '}
            {question.difficulty}
          </p>
          {showQuestionPrompt && (
            <p className="mt-1.5 text-sm font-medium text-[#16201A]">
              {question.prompt}
            </p>
          )}
        </div>

        {/* Distinct Rating Block (Never hue-only: icon + explicit label) */}
        <div className="shrink-0">
          {status === 'assessed' && feedback ? (
            (() => {
              const { label, containerClass, Icon } = getRatingPresentation(
                feedback.rating,
              );
              return (
                <div
                  className={`inline-flex items-center gap-2 border px-3.5 py-2 text-sm font-semibold rounded-sm ${containerClass}`}
                  aria-label={`Rating: ${label}`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="whitespace-nowrap">Rating: {label}</span>
                </div>
              );
            })()
          ) : (
            <div
              className="inline-flex items-center gap-2 border border-[#DCD6C8] bg-[#F3EFE7] px-3.5 py-2 text-sm font-semibold text-[#3D4B42] rounded-sm"
              aria-label="Status: Not Assessed (Skipped)"
            >
              <SkipForward className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">Not Assessed (Skipped)</span>
            </div>
          )}
        </div>
      </div>

      {/* Candidate Submitted Response (preserved for session review) */}
      {showSubmittedAnswer && submittedAnswer && (
        <div className="border-b border-[#ECE7DC] py-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#57665D]">
            Your Submitted Response (Preserved)
          </h4>
          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[#3D4B42]">
            {submittedAnswer}
          </p>
        </div>
      )}

      {/* Skipped Notice */}
      {status === 'skipped' && skippedNotice && (
        <div className="border-b border-[#ECE7DC] py-4">
          <p className="text-sm font-medium text-[#3D4B42]">{skippedNotice}</p>
        </div>
      )}

      {/* Distinct Structured Feedback Body (Live AI Assessed only) */}
      {status === 'assessed' && feedback && (
        <div className="divide-y divide-[#ECE7DC]">
          <div className="grid gap-6 py-5 md:grid-cols-2">
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#14452F]">
                Strengths & Correct Foundation
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-[#16201A]">
                {feedback.correctPart}
              </p>
              {feedback.strengths.length > 0 && (
                <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-[#3D4B42]">
                  {feedback.strengths.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#92400E]">
                {question.category === 'Technical'
                  ? 'Key Missing Link & Areas for Improvement'
                  : 'Areas for Improvement'}
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-[#16201A]">
                {feedback.missingLinkOrImprovementSummary}
              </p>
              {feedback.areasForImprovement.length > 0 && (
                <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-sm leading-relaxed text-[#3D4B42]">
                  {feedback.areasForImprovement.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="py-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#14452F]">
              Next Practice Action
            </h4>
            <p className="mt-1.5 text-sm font-medium leading-relaxed text-[#16201A]">
              {feedback.practiceAction}
            </p>
          </div>
        </div>
      )}

      {/* Illustrative Strong Answer */}
      {answerExample && (
        <div className="mt-2 border border-[#DCD6C8] bg-[#FBF9F5] p-4 sm:p-5 rounded-sm">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[#57665D]">
            {status === 'skipped'
              ? 'Illustrative Strong Answer (Skipped Question)'
              : 'Illustrative Strong Answer'}
          </h4>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#16201A]">
            {answerExample}
          </p>
        </div>
      )}
    </article>
  );
};
