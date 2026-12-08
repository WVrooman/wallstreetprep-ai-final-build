import React, { useState } from 'react';
import { AlertCircle, ArrowRight, RotateCcw } from 'lucide-react';
import type {
  DifficultyLevel,
  InterviewCategory,
  SessionConfig,
  SessionLength,
  TargetRole,
} from '../types/interview.ts';

interface SetupViewProps {
  initialConfig: Partial<SessionConfig>;
  isLoading: boolean;
  apiError: string | null;
  onStartInterview: (config: SessionConfig) => void;
  onRetryStart: () => void;
  onClearError: () => void;
}

const ROLE_OPTIONS: Array<{
  value: TargetRole;
  focus: string;
}> = [
  {
    value: 'Investment banking',
    focus: 'Accounting linkages, valuation, DCF, comps, and M&A mechanics.',
  },
  {
    value: 'Private equity',
    focus: 'LBO modeling, debt capacity, IRR drivers, and deal thesis evaluation.',
  },
  {
    value: 'Asset management',
    focus: 'Security selection, market drivers, portfolio risk, and stock pitches.',
  },
];

const CATEGORY_OPTIONS: Array<{
  value: InterviewCategory;
  description: string;
}> = [
  { value: 'Mixed', description: 'Alternates Technical & Behavioural' },
  { value: 'Technical', description: 'Accounting, valuation & markets' },
  { value: 'Behavioural', description: 'Motivation, teamwork & STAR' },
];

const DIFFICULTY_OPTIONS: DifficultyLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

const LENGTH_OPTIONS: SessionLength[] = [3, 5, 10];

export const SetupView: React.FC<SetupViewProps> = ({
  initialConfig,
  isLoading,
  apiError,
  onStartInterview,
  onRetryStart,
  onClearError,
}) => {
  const [role, setRole] = useState<TargetRole | null>(
    initialConfig.role ?? null,
  );
  const [category, setCategory] = useState<InterviewCategory>(
    initialConfig.category ?? 'Mixed',
  );
  const [startingDifficulty, setStartingDifficulty] = useState<DifficultyLevel>(
    initialConfig.startingDifficulty ?? 'Beginner',
  );
  const [length, setLength] = useState<SessionLength>(
    initialConfig.length ?? 5,
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const buildValidatedConfig = (): SessionConfig | null => {
    if (!role) {
      setValidationError(
        'Please select your target finance role before beginning: Investment banking, Private equity, or Asset management.',
      );
      return null;
    }
    setValidationError(null);
    return {
      role,
      category,
      startingDifficulty,
      length,
    };
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const validConfig = buildValidatedConfig();
    if (!validConfig) return;
    onClearError();
    onStartInterview(validConfig);
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        {/* Left Editorial Column */}
        <section className="lg:col-span-5 lg:pt-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#14452F]">
            Undergraduate Internship & Analyst Prep
          </p>
          <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-[#16201A] sm:text-4xl">
            Adaptive finance mock interviews with structured coaching.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#3D4B42]">
            Practice answering technical and behavioural finance questions one
            prompt at a time. Receive rubric-grounded feedback, difficulty
            adaptation matched to your performance, and a session summary of
            your study priorities.
          </p>

          <dl className="mt-8 space-y-5 border-t border-[#DCD6C8] pt-6 text-sm">
            <div>
              <dt className="font-semibold text-[#16201A]">
                Adaptive Difficulty Calibration
              </dt>
              <dd className="mt-1 text-[#3D4B42]">
                Questions step up after a Strong response, hold steady on
                Developing answers, and step down to reinforce fundamentals on
                Needs Improvement.
              </dd>
            </div>
            <div className="border-t border-[#ECE7DC] pt-4">
              <dt className="font-semibold text-[#16201A]">
                Distinct Technical & Behavioural Rubrics
              </dt>
              <dd className="mt-1 text-[#3D4B42]">
                Technical feedback separates your correct foundation from the
                missing analytical link. Behavioural feedback coaches STAR
                specificity and measurable outcomes.
              </dd>
            </div>
            <div className="border-t border-[#ECE7DC] pt-4">
              <dt className="font-semibold text-[#16201A]">
                Single-Session Privacy
              </dt>
              <dd className="mt-1 text-[#3D4B42]">
                Conversation history stays strictly within your active browser
                session for focused, distraction-free practice.
              </dd>
            </div>
          </dl>
        </section>

        {/* Right Primary Setup Form Card */}
        <section className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="border border-[#DCD6C8] bg-[#FFFFFF] p-6 sm:p-8 rounded-sm"
          >
            <div className="border-b border-[#DCD6C8] pb-5">
              <h2 className="font-display text-2xl font-semibold text-[#16201A]">
                Configure Interview Session
              </h2>
              <p className="mt-1 text-sm text-[#57665D]">
                Select your target career path to begin. Optional preferences
                default to Mixed, Beginner, and 5 questions.
              </p>
            </div>

            {validationError && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-3 border border-[#991B1B]/30 bg-[#FEF2F2] p-4 text-sm text-[#991B1B] rounded-sm"
              >
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{validationError}</span>
              </div>
            )}

            {apiError && (
              <div
                role="alert"
                className="mt-5 border border-[#991B1B]/30 bg-[#FEF2F2] p-4 text-sm text-[#991B1B] rounded-sm"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div className="flex-1">
                    <p className="font-medium">{apiError}</p>
                    <div className="mt-3 flex flex-wrap gap-3">
                      <button
                        type="button"
                        disabled={isLoading}
                        onClick={onRetryStart}
                        className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#991B1B] bg-[#FFFFFF] px-3.5 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer rounded-sm"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Retry Starting Session</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Required Target Finance Role */}
            <fieldset className="mt-6">
              <legend className="text-sm font-semibold text-[#16201A]">
                Target Finance Role{' '}
                <span className="font-normal text-[#991B1B]">(Required)</span>
              </legend>
              <div className="mt-3 grid gap-3">
                {ROLE_OPTIONS.map((option) => {
                  const selected = role === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`flex min-h-[56px] cursor-pointer items-start gap-3 border p-4 transition-colors rounded-sm ${
                        selected
                          ? 'border-[#14452F] bg-[#F2F7F4]'
                          : 'border-[#DCD6C8] bg-[#FBF9F5] hover:border-[#14452F]/60'
                      }`}
                    >
                      <input
                        type="radio"
                        name="targetRole"
                        value={option.value}
                        checked={selected}
                        disabled={isLoading}
                        onChange={() => {
                          setRole(option.value);
                          setValidationError(null);
                        }}
                        className="mt-1 h-4 w-4 shrink-0 accent-[#14452F] cursor-pointer"
                      />
                      <div>
                        <span className="block text-sm font-semibold text-[#16201A]">
                          {option.value}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-[#57665D]">
                          {option.focus}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Optional Preferences */}
            <div className="mt-7 space-y-6 border-t border-[#DCD6C8] pt-6">
              {/* Interview Category */}
              <fieldset>
                <legend className="text-sm font-semibold text-[#16201A]">
                  Interview Category{' '}
                  <span className="font-normal text-[#57665D]">
                    · Default: Mixed
                  </span>
                </legend>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                  {CATEGORY_OPTIONS.map((item) => {
                    const selected = category === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        disabled={isLoading}
                        aria-pressed={selected}
                        onClick={() => setCategory(item.value)}
                        className={`flex min-h-[48px] flex-col items-start justify-center border px-3.5 py-2.5 text-left transition-colors cursor-pointer rounded-sm ${
                          selected
                            ? 'border-[#14452F] bg-[#14452F] text-[#FBF9F5]'
                            : 'border-[#DCD6C8] bg-[#FBF9F5] text-[#16201A] hover:border-[#14452F]/60'
                        }`}
                      >
                        <span className="text-sm font-semibold whitespace-nowrap">
                          {item.value}
                        </span>
                        <span
                          className={`mt-0.5 text-xs ${
                            selected ? 'text-[#DCE8E0]' : 'text-[#57665D]'
                          }`}
                        >
                          {item.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Starting Difficulty */}
              <fieldset>
                <legend className="text-sm font-semibold text-[#16201A]">
                  Starting Difficulty{' '}
                  <span className="font-normal text-[#57665D]">
                    · Default: Beginner
                  </span>
                </legend>
                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  {DIFFICULTY_OPTIONS.map((level) => {
                    const selected = startingDifficulty === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        disabled={isLoading}
                        aria-pressed={selected}
                        onClick={() => setStartingDifficulty(level)}
                        className={`min-h-[44px] border px-3 py-2 text-center text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer rounded-sm ${
                          selected
                            ? 'border-[#14452F] bg-[#14452F] text-[#FBF9F5]'
                            : 'border-[#DCD6C8] bg-[#FBF9F5] text-[#16201A] hover:border-[#14452F]/60'
                        }`}
                      >
                        {level}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              {/* Session Length */}
              <fieldset>
                <legend className="text-sm font-semibold text-[#16201A]">
                  Session Length{' '}
                  <span className="font-normal text-[#57665D]">
                    · Default: 5 questions
                  </span>
                </legend>
                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  {LENGTH_OPTIONS.map((count) => {
                    const selected = length === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        disabled={isLoading}
                        aria-pressed={selected}
                        onClick={() => setLength(count)}
                        className={`min-h-[44px] border px-3 py-2 text-center font-mono text-sm font-semibold tabular-nums transition-colors whitespace-nowrap cursor-pointer rounded-sm ${
                          selected
                            ? 'border-[#14452F] bg-[#14452F] text-[#FBF9F5]'
                            : 'border-[#DCD6C8] bg-[#FBF9F5] text-[#16201A] hover:border-[#14452F]/60'
                        }`}
                      >
                        {count} questions
                      </button>
                    );
                  })}
                </div>
              </fieldset>

            </div>

            <div className="mt-8 flex flex-col gap-3 border-t border-[#DCD6C8] pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#57665D]">
                Educational coaching practice · Not an official employer test
              </p>
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 bg-[#14452F] px-6 py-3 text-sm font-semibold text-[#FBF9F5] hover:bg-[#0F3826] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer rounded-sm"
              >
                <span>
                  {isLoading
                    ? 'Preparing Question 1...'
                    : 'Start Mock Interview'}
                </span>
                {!isLoading && (
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
};
