/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useRef, useState } from 'react';
import {
  buildZeroAssessedSummary,
  compileSummaryFromAssessments,
  extractAssessedSummariesFromRecords,
} from '../shared/summaryCompiler.ts';
import { GuideModal } from './components/GuideModal.tsx';
import { InterviewView } from './components/InterviewView.tsx';
import { SetupView } from './components/SetupView.tsx';
import { SummaryView } from './components/SummaryView.tsx';
import { TopBar } from './components/TopBar.tsx';
import type {
  AnswerInterviewResponse,
  CompletedQuestionRecord,
  ConversationTurn,
  HintInterviewResponse,
  InterviewQuestion,
  OutcomeCounts,
  PendingQuestionReview,
  SessionConfig,
  SessionSummaryData,
  SkipInterviewResponse,
  StartInterviewResponse,
  SummaryInterviewResponse,
} from './types/interview.ts';

type AppPhase = 'setup' | 'interview' | 'summary';
type PendingAction =
  | 'start'
  | 'answer'
  | 'hint'
  | 'skip'
  | 'end'
  | 'summary'
  | null;

interface ApiRequestError extends Error {
  retryable: boolean;
}

const CLIENT_FETCH_TIMEOUT_MS = 30000;

function isValidSummaryResponse(payload: unknown): payload is SummaryInterviewResponse {
  if (!payload || typeof payload !== 'object') return false;
  const s = (payload as { summary?: unknown }).summary;
  if (!s || typeof s !== 'object') return false;
  const rec = s as Record<string, unknown>;
  return (
    typeof rec.sessionOverview === 'string' &&
    rec.sessionOverview.trim().length > 0 &&
    Array.isArray(rec.demonstratedStrengths) &&
    Array.isArray(rec.identifiedKnowledgeGaps) &&
    Array.isArray(rec.recommendedStudyPriorities) &&
    typeof rec.educationalDisclaimer === 'string' &&
    rec.educationalDisclaimer.trim().length > 0
  );
}

async function postJson<T>(
  url: string,
  body: unknown,
  validatePayload?: (payload: unknown) => boolean,
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(
    () => controller.abort(),
    CLIENT_FETCH_TIMEOUT_MS,
  );

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') ?? '';
    const payload = contentType.includes('application/json')
      ? await response.json().catch(() => null)
      : null;

    if (!response.ok) {
      const message =
        payload && typeof payload.error === 'string'
          ? payload.error
          : 'Unable to reach the coaching service. Please retry.';
      const error = new Error(message) as ApiRequestError;
      error.retryable = payload?.retryable !== false;
      throw error;
    }

    const isValid = validatePayload
      ? validatePayload(payload)
      : Boolean(payload && Array.isArray((payload as { history?: unknown }).history));

    if (!isValid) {
      const error = new Error(
        'The coaching service returned an unexpected response format. Please retry.',
      ) as ApiRequestError;
      error.retryable = true;
      throw error;
    }

    return payload as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      const timeoutError = new Error(
        'The request took longer than expected to respond. Your active question, answer, and interview progress are preserved—please retry.',
      ) as ApiRequestError;
      timeoutError.retryable = true;
      throw timeoutError;
    }
    if (err instanceof Error && 'retryable' in err) {
      throw err;
    }
    const networkError = new Error(
      'Network connection interrupted while contacting the coaching service. Your progress and draft answer are preserved—please retry.',
    ) as ApiRequestError;
    networkError.retryable = true;
    throw networkError;
  } finally {
    window.clearTimeout(timer);
  }
}

function buildOutcomeCounts(
  records: CompletedQuestionRecord[],
  totalLength: SessionConfig['length'],
  hasActiveUnanswered: boolean,
): OutcomeCounts {
  const assessed = records.filter((r) => r.status === 'assessed').length;
  const skipped = records.filter((r) => r.status === 'skipped').length;
  const unanswered = hasActiveUnanswered ? 1 : 0;
  const notPresented = Math.max(0, totalLength - assessed - skipped - unanswered);

  return {
    assessed,
    skipped,
    unanswered,
    notPresented,
    totalLength,
  };
}

export default function App() {
  const [phase, setPhase] = useState<AppPhase>('setup');
  const [guideMode, setGuideMode] = useState<'rubric' | 'tracks' | null>(null);

  // Single-session state (in memory only; never persisted across sessions)
  const [sessionConfig, setSessionConfig] = useState<SessionConfig | null>(
    null,
  );
  const [history, setHistory] = useState<ConversationTurn[]>([]);
  const [activeQuestion, setActiveQuestion] =
    useState<InterviewQuestion | null>(null);
  const [pendingReview, setPendingReview] =
    useState<PendingQuestionReview | null>(null);
  const [completedRecords, setCompletedRecords] = useState<
    CompletedQuestionRecord[]
  >([]);
  const [activeHints, setActiveHints] = useState<string[]>([]);
  const [clarificationMessage, setClarificationMessage] = useState<
    string | null
  >(null);
  const [draftAnswer, setDraftAnswer] = useState('');

  // Summary state
  const [finalCounts, setFinalCounts] = useState<OutcomeCounts | null>(null);
  const [summaryData, setSummaryData] = useState<SessionSummaryData | null>(
    null,
  );

  // Request & retry state (never advances interview state on failure)
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const lastFailedActionRef = useRef<(() => Promise<void>) | null>(null);
  const inFlightRef = useRef(false);

  const resetToSetup = useCallback(() => {
    setPhase('setup');
    setSessionConfig(null);
    setHistory([]);
    setActiveQuestion(null);
    setPendingReview(null);
    setCompletedRecords([]);
    setActiveHints([]);
    setClarificationMessage(null);
    setDraftAnswer('');
    setFinalCounts(null);
    setSummaryData(null);
    setPendingAction(null);
    setApiError(null);
    setCanRetry(false);
    lastFailedActionRef.current = null;
    inFlightRef.current = false;
  }, []);

  const fetchSummaryForSession = useCallback(
    async (
      config: SessionConfig,
      counts: OutcomeCounts,
      recordsSnapshot: CompletedQuestionRecord[],
    ) => {
      const isPartialSession =
        counts.assessed + counts.skipped < counts.totalLength;
      const assessedSummaries =
        extractAssessedSummariesFromRecords(recordsSnapshot);

      if (counts.assessed === 0 || assessedSummaries.length === 0) {
        setSummaryData(
          buildZeroAssessedSummary({ config, counts, isPartialSession }),
        );
        setApiError(null);
        setCanRetry(false);
        lastFailedActionRef.current = null;
        return;
      }

      const execute = async () => {
        if (inFlightRef.current) return;
        inFlightRef.current = true;
        setPendingAction('summary');
        setApiError(null);
        setCanRetry(false);
        try {
          const data = await postJson<SummaryInterviewResponse>(
            '/api/interview/summary',
            {
              config,
              counts,
              assessedSummaries,
            },
            isValidSummaryResponse,
          );
          if (Array.isArray(data.history) && data.history.length > 0) {
            setHistory(data.history);
          }
          setSummaryData(data.summary);
          lastFailedActionRef.current =
            data.summary.generationSource === 'compiled_assessments'
              ? execute
              : null;
        } catch (err) {
          const errorObj = err as Partial<ApiRequestError>;
          const compiled = compileSummaryFromAssessments({
            config,
            counts,
            isPartialSession,
            assessedSummaries,
            compilationNotice: `Compiled deterministically from your recorded interview assessments (${errorObj.message || 'live narrative synthesis unavailable'}).`,
          });
          setSummaryData(compiled);
          setApiError(null);
          setCanRetry(errorObj.retryable !== false);
          lastFailedActionRef.current = execute;
        } finally {
          inFlightRef.current = false;
          setPendingAction(null);
        }
      };

      await execute();
    },
    [],
  );

  const handleStartInterview = useCallback(async (config: SessionConfig) => {
    const execute = async () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setPendingAction('start');
      setApiError(null);
      setCanRetry(false);
      try {
        const data = await postJson<StartInterviewResponse>(
          '/api/interview/start',
          { config },
        );
        setSessionConfig(config);
        setHistory(data.history);
        setActiveQuestion(data.question);
        setPendingReview(null);
        setCompletedRecords([]);
        setActiveHints([]);
        setClarificationMessage(null);
        setDraftAnswer('');
        setFinalCounts(null);
        setSummaryData(null);
        setPhase('interview');
        lastFailedActionRef.current = null;
      } catch (err) {
        const errorObj = err as Partial<ApiRequestError>;
        setApiError(errorObj.message || 'Unable to start the interview.');
        setCanRetry(errorObj.retryable !== false);
        lastFailedActionRef.current = execute;
      } finally {
        inFlightRef.current = false;
        setPendingAction(null);
      }
    };

    await execute();
  }, []);

  const handleContinueToNextQuestion = useCallback(async () => {
    if (!sessionConfig || !pendingReview) return;

    if (!pendingReview.isFinalQuestion && pendingReview.nextQuestion) {
      setActiveQuestion(pendingReview.nextQuestion);
      setPendingReview(null);
      setActiveHints([]);
      setClarificationMessage(null);
      setDraftAnswer('');
      setApiError(null);
      return;
    }

    const counts = buildOutcomeCounts(
      completedRecords,
      sessionConfig.length,
      false,
    );
    setFinalCounts(counts);
    setActiveQuestion(null);
    setPendingReview(null);
    setActiveHints([]);
    setClarificationMessage(null);
    setDraftAnswer('');
    setPhase('summary');
    await fetchSummaryForSession(sessionConfig, counts, completedRecords);
  }, [
    completedRecords,
    fetchSummaryForSession,
    pendingReview,
    sessionConfig,
  ]);

  const handleSubmitAnswer = useCallback(async () => {
    if (!sessionConfig || !activeQuestion || pendingReview) return;

    const currentConfig = sessionConfig;
    const currentQuestion = activeQuestion;
    const currentHistory = history;
    const submittedText = draftAnswer.trim();

    const execute = async () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setPendingAction('answer');
      setApiError(null);
      setCanRetry(false);
      try {
        const data = await postJson<AnswerInterviewResponse>(
          '/api/interview/answer',
          {
            config: currentConfig,
            activeQuestion: currentQuestion,
            answerText: submittedText,
            history: currentHistory,
          },
        );

        if (
          data.outcomeType !== 'ASSESSED' &&
          data.outcomeType !== 'CLARIFICATION_NEEDED'
        ) {
          throw new Error(
            'The coaching service returned an unrecognized outcome. Please retry.',
          );
        }

        if (data.outcomeType === 'CLARIFICATION_NEEDED') {
          if (!data.clarificationMessage?.trim()) {
            throw new Error(
              'The clarification message was empty. Please retry.',
            );
          }
          setHistory(data.history);
          setClarificationMessage(data.clarificationMessage.trim());
          lastFailedActionRef.current = null;
          return;
        }

        if (
          !data.feedback ||
          !data.feedback.rating ||
          !data.feedback.correctPart ||
          !data.feedback.illustrativeStrongAnswer
        ) {
          throw new Error('Assessment feedback was incomplete. Please retry.');
        }

        const isFinalQuestion = currentQuestion.number >= currentConfig.length;
        if (!isFinalQuestion && !data.nextQuestion?.prompt?.trim()) {
          throw new Error(
            'The next interview question was missing from the response. Please retry.',
          );
        }

        const newRecord: CompletedQuestionRecord = {
          question: currentQuestion,
          status: 'assessed',
          submittedAnswer: submittedText,
          feedback: data.feedback,
          hintsUsed: [...activeHints],
        };

        const updatedRecords = [...completedRecords, newRecord];
        setHistory(data.history);
        setCompletedRecords(updatedRecords);
        setActiveQuestion(null);
        setActiveHints([]);
        setClarificationMessage(null);
        setDraftAnswer('');
        lastFailedActionRef.current = null;
        setPendingReview({
          record: newRecord,
          nextQuestion: data.nextQuestion,
          transitionNote: !isFinalQuestion
            ? data.feedback.difficultyTransitionNote
            : null,
          isFinalQuestion,
        });
      } catch (err) {
        const errorObj = err as Partial<ApiRequestError>;
        setApiError(
          errorObj.message ||
            'Unable to evaluate response right now. Your answer has been preserved.',
        );
        setCanRetry(errorObj.retryable !== false);
        lastFailedActionRef.current = execute;
      } finally {
        inFlightRef.current = false;
        setPendingAction((prev) => (prev === 'answer' ? null : prev));
      }
    };

    await execute();
  }, [
    activeHints,
    activeQuestion,
    completedRecords,
    draftAnswer,
    history,
    pendingReview,
    sessionConfig,
  ]);

  const handleRequestHint = useCallback(async () => {
    if (!sessionConfig || !activeQuestion) return;

    const currentConfig = sessionConfig;
    const currentQuestion = activeQuestion;
    const currentHistory = history;

    const execute = async () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setPendingAction('hint');
      setApiError(null);
      setCanRetry(false);
      try {
        const data = await postJson<HintInterviewResponse>(
          '/api/interview/hint',
          {
            config: currentConfig,
            activeQuestion: currentQuestion,
            history: currentHistory,
          },
        );
        setHistory(data.history);
        setActiveHints((prev) => [...prev, data.hintText]);
        lastFailedActionRef.current = null;
      } catch (err) {
        const errorObj = err as Partial<ApiRequestError>;
        setApiError(
          errorObj.message || 'Unable to fetch hint right now. Please retry.',
        );
        setCanRetry(errorObj.retryable !== false);
        lastFailedActionRef.current = execute;
      } finally {
        inFlightRef.current = false;
        setPendingAction(null);
      }
    };

    await execute();
  }, [activeQuestion, history, sessionConfig]);

  const handleSkipQuestion = useCallback(async () => {
    if (!sessionConfig || !activeQuestion || pendingReview) return;

    const currentConfig = sessionConfig;
    const currentQuestion = activeQuestion;
    const currentHistory = history;

    const execute = async () => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setPendingAction('skip');
      setApiError(null);
      setCanRetry(false);
      try {
        const data = await postJson<SkipInterviewResponse>(
          '/api/interview/skip',
          {
            config: currentConfig,
            activeQuestion: currentQuestion,
            history: currentHistory,
          },
        );

        const newRecord: CompletedQuestionRecord = {
          question: currentQuestion,
          status: 'skipped',
          skippedNotice: data.skippedNotice,
          illustrativeStrongAnswer: data.illustrativeStrongAnswer,
          hintsUsed: [...activeHints],
        };

        const isFinalQuestion = currentQuestion.number >= currentConfig.length;
        const updatedRecords = [...completedRecords, newRecord];
        setHistory(data.history);
        setCompletedRecords(updatedRecords);
        setActiveQuestion(null);
        setActiveHints([]);
        setClarificationMessage(null);
        setDraftAnswer('');
        lastFailedActionRef.current = null;
        setPendingReview({
          record: newRecord,
          nextQuestion: data.nextQuestion,
          transitionNote: !isFinalQuestion
            ? `Question ${currentQuestion.number} skipped (Not Assessed). Difficulty remains at ${currentQuestion.difficulty}.`
            : null,
          isFinalQuestion,
        });
      } catch (err) {
        const errorObj = err as Partial<ApiRequestError>;
        setApiError(
          errorObj.message || 'Unable to skip question right now. Please retry.',
        );
        setCanRetry(errorObj.retryable !== false);
        lastFailedActionRef.current = execute;
      } finally {
        inFlightRef.current = false;
        setPendingAction((prev) => (prev === 'skip' ? null : prev));
      }
    };

    await execute();
  }, [
    activeHints,
    activeQuestion,
    completedRecords,
    history,
    pendingReview,
    sessionConfig,
  ]);

  const handleEndInterview = useCallback(async () => {
    if (!sessionConfig || inFlightRef.current) return;

    const counts = buildOutcomeCounts(
      completedRecords,
      sessionConfig.length,
      Boolean(activeQuestion && !pendingReview),
    );

    setFinalCounts(counts);
    setActiveQuestion(null);
    setPendingReview(null);
    setActiveHints([]);
    setClarificationMessage(null);
    setDraftAnswer('');
    setPhase('summary');
    await fetchSummaryForSession(sessionConfig, counts, completedRecords);
  }, [
    activeQuestion,
    completedRecords,
    fetchSummaryForSession,
    pendingReview,
    sessionConfig,
  ]);

  const handleRetryFailedAction = useCallback(async () => {
    if (lastFailedActionRef.current) {
      await lastFailedActionRef.current();
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#FBF9F5] text-[#16201A]">
      <TopBar
        phase={phase}
        onOpenRubric={() => setGuideMode('rubric')}
        onOpenTracks={() => setGuideMode('tracks')}
        onResetToSetup={resetToSetup}
      />

      {phase === 'setup' && (
        <SetupView
          initialConfig={sessionConfig ?? {}}
          isLoading={pendingAction === 'start'}
          apiError={apiError}
          onStartInterview={handleStartInterview}
          onRetryStart={handleRetryFailedAction}
          onClearError={() => setApiError(null)}
        />
      )}

      {phase === 'interview' && sessionConfig && (activeQuestion || pendingReview) && (
        <InterviewView
          config={sessionConfig}
          activeQuestion={activeQuestion}
          pendingReview={pendingReview}
          completedRecords={completedRecords}
          activeHints={activeHints}
          clarificationMessage={clarificationMessage}
          draftAnswer={draftAnswer}
          onDraftChange={setDraftAnswer}
          pendingAction={
            pendingAction === 'answer' ||
            pendingAction === 'hint' ||
            pendingAction === 'skip' ||
            pendingAction === 'end'
              ? pendingAction
              : null
          }
          apiError={apiError}
          canRetry={canRetry}
          onSubmitAnswer={handleSubmitAnswer}
          onContinueToNextQuestion={handleContinueToNextQuestion}
          onRequestHint={handleRequestHint}
          onSkipQuestion={handleSkipQuestion}
          onEndInterview={handleEndInterview}
          onRetryFailedAction={handleRetryFailedAction}
          onDismissError={() => setApiError(null)}
        />
      )}

      {phase === 'summary' && sessionConfig && finalCounts && (
        <SummaryView
          config={sessionConfig}
          counts={finalCounts}
          isPartialSession={
            finalCounts.assessed + finalCounts.skipped < finalCounts.totalLength
          }
          summary={summaryData}
          completedRecords={completedRecords}
          isLoading={pendingAction === 'summary'}
          apiError={apiError}
          onRetrySummary={handleRetryFailedAction}
          onStartNewSession={resetToSetup}
        />
      )}

      <GuideModal mode={guideMode} onClose={() => setGuideMode(null)} />
    </div>
  );
}
