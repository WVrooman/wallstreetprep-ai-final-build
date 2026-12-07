/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useRef, useState } from 'react';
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
  SessionConfig,
  SessionSummaryData,
  SkipInterviewResponse,
  StartInterviewResponse,
  SummaryInterviewResponse,
} from './types/interview.ts';

type AppPhase = 'setup' | 'interview' | 'summary';
type PendingAction = 'start' | 'answer' | 'hint' | 'skip' | 'end' | 'summary' | null;

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      payload && typeof payload.error === 'string'
        ? payload.error
        : 'Unable to reach the coaching service. Please retry.';
    const error = new Error(message) as Error & { retryable?: boolean };
    error.retryable = payload?.retryable !== false;
    throw error;
  }

  if (!payload || !Array.isArray(payload.history)) {
    throw new Error('The coaching service returned an incomplete response. Please retry.');
  }

  return payload as T;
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
  const [completedRecords, setCompletedRecords] = useState<
    CompletedQuestionRecord[]
  >([]);
  const [activeHints, setActiveHints] = useState<string[]>([]);
  const [clarificationMessage, setClarificationMessage] = useState<
    string | null
  >(null);
  const [lastTransitionNote, setLastTransitionNote] = useState<string | null>(
    null,
  );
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

  const resetToSetup = useCallback(() => {
    setPhase('setup');
    setSessionConfig(null);
    setHistory([]);
    setActiveQuestion(null);
    setCompletedRecords([]);
    setActiveHints([]);
    setClarificationMessage(null);
    setLastTransitionNote(null);
    setDraftAnswer('');
    setFinalCounts(null);
    setSummaryData(null);
    setPendingAction(null);
    setApiError(null);
    setCanRetry(false);
    lastFailedActionRef.current = null;
  }, []);

  const fetchSummaryForSession = useCallback(
    async (
      config: SessionConfig,
      counts: OutcomeCounts,
      sessionHistory: ConversationTurn[],
    ) => {
      const execute = async () => {
        setPendingAction('summary');
        setApiError(null);
        setCanRetry(false);
        try {
          const data = await postJson<SummaryInterviewResponse>(
            '/api/interview/summary',
            {
              config,
              counts,
              history: sessionHistory,
            },
          );
          setHistory(data.history);
          setSummaryData(data.summary);
          lastFailedActionRef.current = null;
        } catch (err) {
          const errorObj = err as Error & { retryable?: boolean };
          setApiError(errorObj.message);
          setCanRetry(errorObj.retryable !== false);
          lastFailedActionRef.current = execute;
        } finally {
          setPendingAction(null);
        }
      };

      await execute();
    },
    [],
  );

  const handleStartInterview = useCallback(async (config: SessionConfig) => {
    const execute = async () => {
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
        setCompletedRecords([]);
        setActiveHints([]);
        setClarificationMessage(null);
        setLastTransitionNote(null);
        setDraftAnswer('');
        setFinalCounts(null);
        setSummaryData(null);
        setPhase('interview');
        lastFailedActionRef.current = null;
      } catch (err) {
        const errorObj = err as Error & { retryable?: boolean };
        setApiError(errorObj.message);
        setCanRetry(errorObj.retryable !== false);
        lastFailedActionRef.current = execute;
      } finally {
        setPendingAction(null);
      }
    };

    await execute();
  }, []);

  const handleSubmitAnswer = useCallback(async () => {
    if (!sessionConfig || !activeQuestion) return;

    const currentConfig = sessionConfig;
    const currentQuestion = activeQuestion;
    const currentHistory = history;
    const submittedText = draftAnswer.trim();

    const execute = async () => {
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

        setHistory(data.history);

        if (data.outcomeType === 'CLARIFICATION_NEEDED') {
          setClarificationMessage(
            data.clarificationMessage ??
              'Could you clarify or expand on your answer to address the question directly?',
          );
          lastFailedActionRef.current = null;
          return;
        }

        if (!data.feedback) {
          throw new Error('Assessment feedback was incomplete. Please retry.');
        }

        const newRecord: CompletedQuestionRecord = {
          question: currentQuestion,
          status: 'assessed',
          submittedAnswer: submittedText,
          feedback: data.feedback,
          hintsUsed: [...activeHints],
        };

        const updatedRecords = [...completedRecords, newRecord];
        setCompletedRecords(updatedRecords);
        setClarificationMessage(null);
        setActiveHints([]);
        setDraftAnswer('');
        lastFailedActionRef.current = null;

        if (data.nextQuestion) {
          setLastTransitionNote(data.feedback.difficultyTransitionNote);
          setActiveQuestion(data.nextQuestion);
        } else {
          const assessed = updatedRecords.filter(
            (r) => r.status === 'assessed',
          ).length;
          const skipped = updatedRecords.filter(
            (r) => r.status === 'skipped',
          ).length;
          const counts: OutcomeCounts = {
            assessed,
            skipped,
            unanswered: 0,
            notPresented: Math.max(0, currentConfig.length - assessed - skipped),
            totalLength: currentConfig.length,
          };
          setFinalCounts(counts);
          setActiveQuestion(null);
          setLastTransitionNote(null);
          setPhase('summary');
          setPendingAction(null);
          await fetchSummaryForSession(currentConfig, counts, data.history);
        }
      } catch (err) {
        const errorObj = err as Error & { retryable?: boolean };
        setApiError(errorObj.message);
        setCanRetry(errorObj.retryable !== false);
        lastFailedActionRef.current = execute;
      } finally {
        setPendingAction((prev) => (prev === 'answer' ? null : prev));
      }
    };

    await execute();
  }, [
    activeHints,
    activeQuestion,
    completedRecords,
    draftAnswer,
    fetchSummaryForSession,
    history,
    sessionConfig,
  ]);

  const handleRequestHint = useCallback(async () => {
    if (!sessionConfig || !activeQuestion) return;

    const currentConfig = sessionConfig;
    const currentQuestion = activeQuestion;
    const currentHistory = history;

    const execute = async () => {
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
        const errorObj = err as Error & { retryable?: boolean };
        setApiError(errorObj.message);
        setCanRetry(errorObj.retryable !== false);
        lastFailedActionRef.current = execute;
      } finally {
        setPendingAction(null);
      }
    };

    await execute();
  }, [activeQuestion, history, sessionConfig]);

  const handleSkipQuestion = useCallback(async () => {
    if (!sessionConfig || !activeQuestion) return;

    const currentConfig = sessionConfig;
    const currentQuestion = activeQuestion;
    const currentHistory = history;

    const execute = async () => {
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

        const updatedRecords = [...completedRecords, newRecord];
        setHistory(data.history);
        setCompletedRecords(updatedRecords);
        setClarificationMessage(null);
        setActiveHints([]);
        setDraftAnswer('');
        lastFailedActionRef.current = null;

        if (data.nextQuestion) {
          setLastTransitionNote(
            `Question ${currentQuestion.number} skipped (Not Assessed). Difficulty remains at ${currentQuestion.difficulty}.`,
          );
          setActiveQuestion(data.nextQuestion);
        } else {
          const assessed = updatedRecords.filter(
            (r) => r.status === 'assessed',
          ).length;
          const skipped = updatedRecords.filter(
            (r) => r.status === 'skipped',
          ).length;
          const counts: OutcomeCounts = {
            assessed,
            skipped,
            unanswered: 0,
            notPresented: Math.max(0, currentConfig.length - assessed - skipped),
            totalLength: currentConfig.length,
          };
          setFinalCounts(counts);
          setActiveQuestion(null);
          setLastTransitionNote(null);
          setPhase('summary');
          setPendingAction(null);
          await fetchSummaryForSession(currentConfig, counts, data.history);
        }
      } catch (err) {
        const errorObj = err as Error & { retryable?: boolean };
        setApiError(errorObj.message);
        setCanRetry(errorObj.retryable !== false);
        lastFailedActionRef.current = execute;
      } finally {
        setPendingAction((prev) => (prev === 'skip' ? null : prev));
      }
    };

    await execute();
  }, [
    activeHints,
    activeQuestion,
    completedRecords,
    fetchSummaryForSession,
    history,
    sessionConfig,
  ]);

  const handleEndInterview = useCallback(async () => {
    if (!sessionConfig) return;

    const assessed = completedRecords.filter(
      (r) => r.status === 'assessed',
    ).length;
    const skipped = completedRecords.filter(
      (r) => r.status === 'skipped',
    ).length;
    const unanswered = activeQuestion ? 1 : 0;
    const notPresented = Math.max(
      0,
      sessionConfig.length - assessed - skipped - unanswered,
    );

    const counts: OutcomeCounts = {
      assessed,
      skipped,
      unanswered,
      notPresented,
      totalLength: sessionConfig.length,
    };

    setFinalCounts(counts);
    setActiveQuestion(null);
    setPhase('summary');
    await fetchSummaryForSession(sessionConfig, counts, history);
  }, [
    activeQuestion,
    completedRecords,
    fetchSummaryForSession,
    history,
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

      {phase === 'interview' && sessionConfig && activeQuestion && (
        <InterviewView
          config={sessionConfig}
          activeQuestion={activeQuestion}
          completedRecords={completedRecords}
          activeHints={activeHints}
          clarificationMessage={clarificationMessage}
          lastTransitionNote={lastTransitionNote}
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
