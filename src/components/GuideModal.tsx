import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface GuideModalProps {
  mode: 'rubric' | 'tracks' | null;
  onClose: () => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({ mode, onClose }) => {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mode) return;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, onClose]);

  if (!mode) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#16201A]/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto border border-[#DCD6C8] bg-[#FBF9F5] p-6 sm:p-8 shadow-xl rounded-sm">
        <div className="flex items-start justify-between gap-4 border-b border-[#DCD6C8] pb-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-[#57665D]">
              WallStreetPrep AI Coaching Guide
            </p>
            <h2
              id="guide-modal-title"
              className="mt-1 font-display text-2xl font-semibold text-[#16201A]"
            >
              {mode === 'rubric'
                ? 'Assessment Rubric & Difficulty Adaptation'
                : 'Supported Finance Career Tracks'}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#DCD6C8] text-[#16201A] hover:bg-[#F3EFE7] cursor-pointer rounded-sm"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {mode === 'rubric' ? (
          <div className="mt-6 space-y-6 text-sm leading-relaxed text-[#3D4B42]">
            <section>
              <h3 className="font-display text-lg font-semibold text-[#16201A]">
                Evaluation Criteria
              </h3>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div className="border border-[#DCD6C8] bg-[#FFFFFF] p-4 rounded-sm">
                  <p className="font-semibold text-[#14452F]">
                    Technical Responses
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4">
                    <li>Financial accuracy</li>
                    <li>Completeness of mechanics</li>
                    <li>Logical reasoning</li>
                    <li>Clarity of explanation</li>
                  </ul>
                </div>
                <div className="border border-[#DCD6C8] bg-[#FFFFFF] p-4 rounded-sm">
                  <p className="font-semibold text-[#14452F]">
                    Behavioural Responses
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4">
                    <li>Relevance to the prompt</li>
                    <li>Specificity of personal actions and outcomes</li>
                    <li>STAR structure (Situation, Task, Action, Result)</li>
                    <li>Clarity and conciseness</li>
                  </ul>
                </div>
              </div>
            </section>

            <section className="border-t border-[#DCD6C8] pt-5">
              <h3 className="font-display text-lg font-semibold text-[#16201A]">
                Rating Scale & Adaptive Progression
              </h3>
              <dl className="mt-3 space-y-3">
                <div className="border-b border-[#ECE7DC] pb-3">
                  <dt className="font-semibold text-[#14532D]">
                    Strong — Difficulty increases by one level
                  </dt>
                  <dd className="mt-1">
                    Accurate, complete, and well-structured explanation. Moves
                    from Beginner to Intermediate, or Intermediate to Advanced
                    (remains at Advanced if already at the top level).
                  </dd>
                </div>
                <div className="border-b border-[#ECE7DC] pb-3">
                  <dt className="font-semibold text-[#92400E]">
                    Developing — Difficulty remains unchanged
                  </dt>
                  <dd className="mt-1">
                    Correct core concept, but missing an important explanatory
                    link, assumption, or STAR outcome detail.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold text-[#991B1B]">
                    Needs Improvement — Difficulty decreases by one level
                  </dt>
                  <dd className="mt-1">
                    Materially incorrect financial explanation or missing the
                    core concept. Moves down one level (remains at Beginner if
                    already at the foundational level).
                  </dd>
                </div>
              </dl>
            </section>

            <section className="border-t border-[#DCD6C8] pt-5">
              <h3 className="font-display text-lg font-semibold text-[#16201A]">
                Hints & Skipped Questions
              </h3>
              <p className="mt-2">
                Requesting a hint provides limited guidance without revealing
                the complete answer or advancing the question count. Explicitly
                skipping marks a question as Not Assessed, provides an
                illustrative strong answer, keeps difficulty unchanged, and is
                never treated as evidence of a knowledge gap.
              </p>
            </section>
          </div>
        ) : (
          <div className="mt-6 space-y-5 text-sm leading-relaxed text-[#3D4B42]">
            <div className="border border-[#DCD6C8] bg-[#FFFFFF] p-5 rounded-sm">
              <h3 className="font-display text-lg font-semibold text-[#14452F]">
                Investment Banking
              </h3>
              <p className="mt-1.5">
                Covers three-statement accounting linkages, enterprise vs.
                equity value, DCF and comparable company valuation, M&A
                accretion/dilution, capital structure, and deal motivation.
              </p>
            </div>
            <div className="border border-[#DCD6C8] bg-[#FFFFFF] p-5 rounded-sm">
              <h3 className="font-display text-lg font-semibold text-[#14452F]">
                Private Equity
              </h3>
              <p className="mt-1.5">
                Covers LBO mechanics, debt tranches and deleveraging, IRR vs.
                MOIC drivers, business quality assessment, investment thesis
                structuring, and operational value creation.
              </p>
            </div>
            <div className="border border-[#DCD6C8] bg-[#FFFFFF] p-5 rounded-sm">
              <h3 className="font-display text-lg font-semibold text-[#14452F]">
                Asset Management
              </h3>
              <p className="mt-1.5">
                Covers equity and credit valuation, financial markets and macro
                drivers, risk-adjusted return, portfolio construction, stock
                pitch reasoning, and investment judgment.
              </p>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end border-t border-[#DCD6C8] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] bg-[#14452F] px-5 py-2 text-sm font-semibold text-[#FBF9F5] hover:bg-[#0F3826] cursor-pointer rounded-sm"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
};
