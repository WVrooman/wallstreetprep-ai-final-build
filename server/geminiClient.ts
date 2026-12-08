import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type Content,
  type Schema,
} from '@google/genai';
import {
  detectDeterministicNonAttempt,
  findPreparedQuestionByPrompt,
  getExpectedCategoryForQuestion,
  selectPreparedQuestion,
} from '../shared/practiceBank.ts';
import {
  EDUCATIONAL_DISCLAIMER,
  buildZeroAssessedSummary,
  compileSummaryFromAssessments,
  extractAssessedSummariesFromHistory,
} from '../shared/summaryCompiler.ts';
import { WALLSTREETPREP_SYSTEM_INSTRUCTION } from './systemInstruction.ts';
import type {
  AssessedQuestionSummary,
  AssessmentRating,
  ConversationTurn,
  DifficultyLevel,
  InterviewCategory,
  InterviewQuestion,
  OutcomeCounts,
  QuestionAssessmentFeedback,
  SessionConfig,
  SessionLength,
  SessionSummaryData,
  TargetRole,
} from '../src/types/interview.ts';

export const PRIMARY_GEMINI_MODEL = 'gemini-3.1-flash-lite';
export const FALLBACK_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const OVERALL_DEADLINE_MS = 28000;
const MIN_ATTEMPT_BUDGET_MS = 5500;
const PROBE_DEADLINE_MS = 8000;

const DIFFICULTY_ORDER: DifficultyLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

export const VALID_ROLES: TargetRole[] = [
  'Investment banking',
  'Private equity',
  'Asset management',
];

export const VALID_CATEGORIES: InterviewCategory[] = [
  'Technical',
  'Behavioural',
  'Mixed',
];

export const VALID_DIFFICULTIES: DifficultyLevel[] = [
  'Beginner',
  'Intermediate',
  'Advanced',
];

export const VALID_LENGTHS: SessionLength[] = [3, 5, 10];

const HINT_SYSTEM_INSTRUCTION =
  'You are WallStreetPrep AI, a finance interview coach. Provide a concise, constructive hint that nudges the candidate toward the right analytical framework or STAR structure without revealing the complete answer.';

const SKIP_SYSTEM_INSTRUCTION =
  'You are WallStreetPrep AI, a finance interview coach. Generate an original finance interview question appropriate to the target role, category, and difficulty, and when asked, provide a concise illustrative strong answer.';

const SUMMARY_SYSTEM_INSTRUCTION =
  'You are WallStreetPrep AI, a finance interview coach. Synthesize a concise final session report strictly from the provided pre-assessed question summaries and exact session counts. Do not reassess answers, do not fabricate strengths or gaps, never treat skipped questions as knowledge gaps, and include a clear educational practice disclaimer.';

export class GeminiServiceError extends Error {
  statusCode: number;
  code: string;
  retryable: boolean;

  constructor(
    message: string,
    statusCode = 502,
    code = 'GEMINI_GENERATION_FAILED',
    retryable = true,
  ) {
    super(message);
    this.name = 'GeminiServiceError';
    this.statusCode = statusCode;
    this.code = code;
    this.retryable = retryable;
  }
}

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

function createGenAIClient(timeoutMs: number): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiServiceError(
      'Server Gemini credentials are not configured. Live AI coaching is unavailable until GEMINI_API_KEY is configured in Settings > Secrets.',
      500,
      'MISSING_API_KEY',
      false,
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
      timeout: Math.max(2000, timeoutMs),
    },
  });
}

function extractAskedPrompts(history: ConversationTurn[]): string[] {
  const prompts: string[] = [];
  for (const turn of history) {
    if (turn.role !== 'model') continue;
    try {
      const parsed = JSON.parse(turn.text) as {
        question?: { prompt?: string };
        nextQuestion?: { prompt?: string };
      };
      const prompt = parsed.question?.prompt ?? parsed.nextQuestion?.prompt;
      if (typeof prompt === 'string' && prompt.trim()) {
        prompts.push(prompt.trim());
      }
    } catch {
      // Ignore non-JSON history entries
    }
  }
  return prompts;
}

function extractCompactPriorContext(
  history: ConversationTurn[],
  maxEntries = 6,
): string[] {
  const entries: string[] = [];
  for (let i = 0; i < history.length; i++) {
    const turn = history[i];
    if (turn.role !== 'model') continue;
    try {
      const parsed = JSON.parse(turn.text) as {
        outcomeType?: string;
        assessment?: {
          rating?: string;
          adaptedDifficulty?: string;
        };
        skippedNotice?: string;
        question?: { number?: number; category?: string; difficulty?: string; prompt?: string };
        nextQuestion?: { number?: number; category?: string; difficulty?: string; prompt?: string };
      };

      const prevUserText = i > 0 && history[i - 1].role === 'user' ? history[i - 1].text : '';
      const qMatch = prevUserText.match(/^Question\s+(\d+)\s+of\s+\d+\s+\([^,]+,\s*([^,]+),\s*([^)]+)\):\s*"([^"]+)"/m);

      if (parsed.outcomeType === 'ASSESSED' && parsed.assessment) {
        const label = qMatch
          ? `Q${qMatch[1]} (${qMatch[2]}, ${qMatch[3]})`
          : 'Prior question';
        const promptText = qMatch ? qMatch[4] : '';
        entries.push(
          `- ${label} [${parsed.assessment.rating ?? 'Assessed'} -> ${parsed.assessment.adaptedDifficulty ?? ''}]: "${promptText}"`,
        );
      } else if (parsed.skippedNotice) {
        entries.push(`- ${parsed.skippedNotice}`);
      } else if (parsed.question?.prompt) {
        entries.push(
          `- Q${parsed.question.number ?? 1} (${parsed.question.category ?? ''}, ${parsed.question.difficulty ?? ''}): "${parsed.question.prompt}"`,
        );
      }
    } catch {
      // Ignore non-JSON history entries
    }
  }
  return entries.slice(-maxEntries);
}



function toGenAIContents(
  history: ConversationTurn[],
  nextUserMessage: string,
): Content[] {
  const contents: Content[] = history.map((turn) => ({
    role: turn.role,
    parts: [{ text: turn.text }],
  }));
  contents.push({
    role: 'user',
    parts: [{ text: nextUserMessage }],
  });
  return contents;
}

export { getExpectedCategoryForQuestion };

export function computeAdaptedDifficulty(
  current: DifficultyLevel,
  rating: AssessmentRating,
): DifficultyLevel {
  const idx = DIFFICULTY_ORDER.indexOf(current);
  if (rating === 'Strong') {
    return DIFFICULTY_ORDER[Math.min(idx + 1, DIFFICULTY_ORDER.length - 1)];
  }
  if (rating === 'Needs Improvement') {
    return DIFFICULTY_ORDER[Math.max(idx - 1, 0)];
  }
  return current;
}

function formatDifficultyTransitionFallback(
  prev: DifficultyLevel,
  next: DifficultyLevel,
  rating: AssessmentRating,
): string {
  if (prev === next) {
    if (rating === 'Strong' && prev === 'Advanced') {
      return 'Following your Strong rating, difficulty remains at Advanced (already at the highest supported level).';
    }
    if (rating === 'Needs Improvement' && prev === 'Beginner') {
      return 'Following a Needs Improvement rating, difficulty remains at Beginner (already at the foundational supported level).';
    }
    return `Following a ${rating} rating, difficulty remains at ${next}.`;
  }
  return `Following a ${rating} rating, difficulty moves from ${prev} to ${next}.`;
}

function getUpstreamStatus(err: unknown): number {
  if (
    typeof err === 'object' &&
    err !== null &&
    'status' in err &&
    typeof (err as { status?: unknown }).status === 'number'
  ) {
    return (err as { status: number }).status;
  }
  return 502;
}

function parseRetryAfterMs(err: unknown): number | null {
  if (typeof err !== 'object' || err === null) {
    return null;
  }

  const record = err as Record<string, unknown>;
  const headers = record.headers as Record<string, unknown> | undefined;
  const rawHeader =
    headers?.['retry-after'] ??
    headers?.['Retry-After'] ??
    (typeof (record.response as { headers?: { get?: (k: string) => string | null } } | undefined)
      ?.headers?.get === 'function'
      ? (
          record.response as { headers: { get: (k: string) => string | null } }
        ).headers.get('retry-after')
      : undefined);

  if (typeof rawHeader === 'string' && rawHeader.trim()) {
    const seconds = Number(rawHeader.trim());
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.round(seconds * 1000);
    }
    const parsedDate = Date.parse(rawHeader.trim());
    if (!Number.isNaN(parsedDate)) {
      return Math.max(0, parsedDate - Date.now());
    }
  }

  const message = err instanceof Error ? err.message : String(err);
  const retryDelayMatch = message.match(/retry(?:Delay| in)\s*[:=]?\s*"?(\d+(?:\.\d+)?)s"?/i);
  if (retryDelayMatch) {
    const sec = Number(retryDelayMatch[1]);
    if (Number.isFinite(sec) && sec >= 0) {
      return Math.round(sec * 1000);
    }
  }

  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isPermanentError(status: number, message: string): boolean {
  return (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404 ||
    message.includes('PERMISSION_DENIED') ||
    message.includes('API_KEY_INVALID') ||
    message.includes('INVALID_ARGUMENT') ||
    message.includes('NOT_FOUND')
  );
}

function isTransientError(status: number, message: string): boolean {
  return (
    status === 408 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    message.includes('DEADLINE_EXCEEDED') ||
    message.includes('UNAVAILABLE') ||
    message.includes('RESOURCE_EXHAUSTED') ||
    message.includes('high demand') ||
    message.includes('timeout') ||
    message.includes('Timeout') ||
    message.includes('aborted') ||
    message.includes('ECONNRESET') ||
    message.includes('fetch failed')
  );
}

function mapUpstreamError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) {
    return err;
  }

  const message =
    err instanceof Error ? err.message : 'Unexpected upstream AI error.';
  const status = getUpstreamStatus(err);

  if (
    status === 401 ||
    status === 403 ||
    message.includes('PERMISSION_DENIED') ||
    message.includes('API_KEY_INVALID')
  ) {
    return new GeminiServiceError(
      'Gemini API authentication failed. Please verify the server GEMINI_API_KEY in Settings > Secrets.',
      403,
      'API_KEY_INVALID',
      false,
    );
  }

  if (status === 404 || message.includes('NOT_FOUND')) {
    return new GeminiServiceError(
      'Configured Gemini model endpoint returned not found. Please check model configuration.',
      404,
      'MODEL_NOT_FOUND',
      false,
    );
  }

  if (status === 400 || message.includes('INVALID_ARGUMENT')) {
    return new GeminiServiceError(
      'The AI request format was rejected by the model service. Please retry.',
      400,
      'INVALID_MODEL_REQUEST',
      false,
    );
  }

  if (status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
    return new GeminiServiceError(
      'Gemini API rate limit reached temporarily. Your active question, answer, and progress are preserved—please wait briefly and retry.',
      429,
      'RATE_LIMITED',
      true,
    );
  }

  if (status === 504 || status === 408 || message.includes('DEADLINE_EXCEEDED')) {
    return new GeminiServiceError(
      'The AI service exceeded the response deadline. Your active question, answer, and interview progress are preserved—please retry.',
      504,
      'DEADLINE_EXCEEDED',
      true,
    );
  }

  if (status === 503 || message.includes('UNAVAILABLE')) {
    return new GeminiServiceError(
      'Gemini is temporarily unavailable due to high demand (503). Your active question, answer, and progress are preserved—please retry shortly.',
      503,
      'SERVICE_UNAVAILABLE',
      true,
    );
  }

  return new GeminiServiceError(
    'Unable to reach the live AI coaching service right now. Your active question, answer, and progress are preserved—please retry.',
    502,
    'UPSTREAM_ERROR',
    true,
  );
}

interface GeminiAttemptSpec {
  model: string;
  thinkingLevel: ThinkingLevel;
  maxAttemptTimeoutMs: number;
}

const MODEL_COOLDOWN_MS = 45000;
const modelCooldownUntil = new Map<string, number>();
const modelRateLimitUntil = new Map<string, number>();

function isModelInCooldown(model: string, now = Date.now()): boolean {
  const rateUntil = modelRateLimitUntil.get(model);
  if (rateUntil && now < rateUntil) {
    return true;
  }
  if (rateUntil && now >= rateUntil) {
    modelRateLimitUntil.delete(model);
  }
  const until = modelCooldownUntil.get(model);
  if (!until) return false;
  if (now >= until) {
    modelCooldownUntil.delete(model);
    return false;
  }
  return true;
}

function isModelRateLimited(model: string, now = Date.now()): boolean {
  const rateUntil = modelRateLimitUntil.get(model);
  if (!rateUntil) return false;
  if (now >= rateUntil) {
    modelRateLimitUntil.delete(model);
    return false;
  }
  return true;
}

function markModelCooldown(
  model: string,
  status: number,
  retryAfterMs: number | null,
): void {
  const durationMs = Math.min(
    120000,
    Math.max(MODEL_COOLDOWN_MS, retryAfterMs ?? 0),
  );
  const until = Date.now() + durationMs;
  modelCooldownUntil.set(model, until);
  if (status === 429) {
    const rateDurationMs = Math.min(
      120000,
      Math.max(15000, retryAfterMs ?? MODEL_COOLDOWN_MS),
    );
    modelRateLimitUntil.set(model, Date.now() + rateDurationMs);
  }
}

const PRIMARY_ATTEMPT_SPEC: GeminiAttemptSpec = {
  model: PRIMARY_GEMINI_MODEL,
  thinkingLevel: ThinkingLevel.MINIMAL,
  maxAttemptTimeoutMs: 20000,
};

const FALLBACK_ATTEMPT_SPEC: GeminiAttemptSpec = {
  model: FALLBACK_GEMINI_MODEL,
  thinkingLevel: ThinkingLevel.MINIMAL,
  maxAttemptTimeoutMs: 14000,
};

function buildAttemptSchedule(
  allowFallbackRetries: boolean,
  maxAttempts?: number,
): GeminiAttemptSpec[] {
  const now = Date.now();
  const primaryRateLimited = isModelRateLimited(PRIMARY_GEMINI_MODEL, now);
  const fallbackRateLimited = isModelRateLimited(FALLBACK_GEMINI_MODEL, now);

  if (primaryRateLimited && fallbackRateLimited) {
    const earliestResetMs = Math.min(
      (modelRateLimitUntil.get(PRIMARY_GEMINI_MODEL) ?? now) - now,
      (modelRateLimitUntil.get(FALLBACK_GEMINI_MODEL) ?? now) - now,
    );
    const waitSec = Math.max(1, Math.ceil(earliestResetMs / 1000));
    throw new GeminiServiceError(
      `Gemini API rate limit cooldown active. Your progress and answer are preserved—please wait ~${waitSec}s before retrying.`,
      429,
      'RATE_LIMITED',
      true,
    );
  }

  const primaryCooling = isModelInCooldown(PRIMARY_GEMINI_MODEL, now);
  const fallbackCooling = isModelInCooldown(FALLBACK_GEMINI_MODEL, now);

  const candidates: GeminiAttemptSpec[] = [];
  if (primaryCooling && !fallbackCooling && !fallbackRateLimited) {
    candidates.push(FALLBACK_ATTEMPT_SPEC);
    if (!primaryRateLimited) {
      candidates.push(PRIMARY_ATTEMPT_SPEC);
    }
  } else {
    if (!primaryRateLimited) {
      candidates.push(PRIMARY_ATTEMPT_SPEC);
    }
    if (!fallbackRateLimited) {
      candidates.push(FALLBACK_ATTEMPT_SPEC);
    }
  }

  if (!allowFallbackRetries) {
    return candidates.slice(0, 1);
  }

  return maxAttempts ? candidates.slice(0, maxAttempts) : candidates;
}

async function executeGeminiStructuredRequest<T>(params: {
  contents: Content[];
  systemInstruction: string;
  responseSchema: Schema;
  deadlineAt?: number;
  allowFallbackRetries?: boolean;
  maxAttempts?: number;
}): Promise<{ parsed: T; rawText: string; deadlineAt: number }> {
  const deadlineAt = params.deadlineAt ?? Date.now() + OVERALL_DEADLINE_MS;
  const schedule = buildAttemptSchedule(
    params.allowFallbackRetries !== false,
    params.maxAttempts,
  );

  let lastError: unknown;

  for (let i = 0; i < schedule.length; i++) {
    const remainingBudgetMs = deadlineAt - Date.now();
    const requiredBudget = i === 0 ? 2000 : MIN_ATTEMPT_BUDGET_MS;
    if (remainingBudgetMs < requiredBudget) {
      break;
    }

    const attempt = schedule[i];
    const attemptTimeoutMs = Math.min(
      attempt.maxAttemptTimeoutMs,
      Math.max(2000, remainingBudgetMs - 400),
    );
    const ai = createGenAIClient(attemptTimeoutMs);

    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config: {
          systemInstruction: params.systemInstruction,
          thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        throw new GeminiServiceError(
          'The coaching model returned an empty response. Your progress and answer are preserved—please retry.',
          502,
          'EMPTY_MODEL_RESPONSE',
          true,
        );
      }

      try {
        const parsed = JSON.parse(rawText) as T;
        modelCooldownUntil.delete(attempt.model);
        modelRateLimitUntil.delete(attempt.model);
        return { parsed, rawText, deadlineAt };
      } catch (parseErr) {
        console.error(
          '[geminiClient] Invalid JSON from model:',
          parseErr instanceof Error ? parseErr.message : parseErr,
        );
        throw new GeminiServiceError(
          'The coaching response could not be parsed cleanly. Please retry without advancing the interview.',
          502,
          'INVALID_JSON_RESPONSE',
          true,
        );
      }
    } catch (err: unknown) {
      if (err instanceof GeminiServiceError) {
        throw err;
      }

      lastError = err;
      const status = getUpstreamStatus(err);
      const message = err instanceof Error ? err.message : String(err);
      const permanentOrUnexpected =
        isPermanentError(status, message) || !isTransientError(status, message);

      const retryAfterMs = parseRetryAfterMs(err);
      if (
        status === 503 ||
        status === 429 ||
        status === 504 ||
        message.includes('UNAVAILABLE') ||
        message.includes('RESOURCE_EXHAUSTED') ||
        message.includes('DEADLINE_EXCEEDED')
      ) {
        markModelCooldown(attempt.model, status, retryAfterMs);
      }

      if (permanentOrUnexpected || i + 1 >= schedule.length) {
        console.error(
          `[geminiClient] Attempt ${i + 1}/${schedule.length} (${attempt.model}, ${attempt.thinkingLevel}) failed with status ${status}: ${message.slice(0, 200)}`,
        );
      } else {
        console.info(
          `[geminiClient] Attempt ${i + 1}/${schedule.length} (${attempt.model}, ${attempt.thinkingLevel}) hit transient status ${status}; failing over.`,
        );
      }

      if (permanentOrUnexpected) {
        throw mapUpstreamError(err);
      }

      if (i + 1 >= schedule.length) {
        break;
      }

      const nextAttempt = schedule[i + 1];
      const switchingModels = nextAttempt.model !== attempt.model;

      const baseBackoffMs = 450 * Math.pow(2, i);
      const jitterMs = Math.floor(Math.random() * 400);
      const waitMs = switchingModels
        ? 250
        : Math.min(
            3500,
            retryAfterMs !== null ? Math.max(retryAfterMs, 300) : baseBackoffMs + jitterMs,
          );

      const budgetAfterWait = deadlineAt - (Date.now() + waitMs);
      if (
        (!switchingModels &&
          retryAfterMs !== null &&
          retryAfterMs > deadlineAt - Date.now() - MIN_ATTEMPT_BUDGET_MS) ||
        budgetAfterWait < MIN_ATTEMPT_BUDGET_MS
      ) {
        console.error(
          `[geminiClient] Stopping retries early: remaining budget (${deadlineAt - Date.now()}ms) insufficient after ${waitMs}ms backoff.`,
        );
        break;
      }

      await sleep(waitMs);
    }
  }

  throw mapUpstreamError(lastError);
}

export async function probeGeminiConnectivity(): Promise<{
  available: boolean;
  latencyMs: number;
  message?: string;
}> {
  const startedAt = Date.now();
  if (!isGeminiConfigured()) {
    return {
      available: false,
      latencyMs: Date.now() - startedAt,
      message: 'GEMINI_API_KEY is not configured on the server.',
    };
  }

  try {
    await executeGeminiStructuredRequest<{ ok: boolean }>({
      contents: [{ role: 'user', parts: [{ text: 'Return {"ok":true}.' }] }],
      systemInstruction: 'Respond only with {"ok":true}.',
      responseSchema: {
        type: Type.OBJECT,
        properties: { ok: { type: Type.BOOLEAN } },
        required: ['ok'],
      },
      deadlineAt: Date.now() + PROBE_DEADLINE_MS,
      allowFallbackRetries: false,
      maxAttempts: 1,
    });
    return { available: true, latencyMs: Date.now() - startedAt };
  } catch (err: unknown) {
    const mapped = mapUpstreamError(err);
    return {
      available: false,
      latencyMs: Date.now() - startedAt,
      message: mapped.message,
    };
  }
}

const QUESTION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    number: { type: Type.INTEGER },
    category: { type: Type.STRING, enum: ['Technical', 'Behavioural'] },
    difficulty: {
      type: Type.STRING,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
    },
    prompt: { type: Type.STRING },
    assumptions: {
      type: Type.STRING,
      description:
        'Necessary assumptions for numerical or hypothetical questions, or empty string if none needed.',
    },
  },
  required: ['number', 'category', 'difficulty', 'prompt', 'assumptions'],
};

export async function startInterviewTurn(config: SessionConfig): Promise<{
  question: InterviewQuestion;
  history: ConversationTurn[];
}> {
  const { question } = selectPreparedQuestion({
    config,
    questionNumber: 1,
    difficulty: config.startingDifficulty,
  });

  return {
    question,
    history: [
      {
        role: 'user',
        text: `Start mock interview: role=${config.role}, category=${config.category}, startingDifficulty=${config.startingDifficulty}, length=${config.length}`,
      },
      { role: 'model', text: JSON.stringify({ question }) },
    ],
  };
}

const PLACEHOLDER_TEXTS = new Set([
  'n/a',
  'na',
  'none',
  'null',
  'undefined',
  'tbd',
  'core points acknowledged.',
  'review the areas for improvement noted below.',
  'practice structuring your explanation step-by-step and state assumptions clearly.',
  'no illustrative answer provided.',
]);

function isMeaningfulText(value: unknown, minLength = 8): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length < minLength) return false;
  if (PLACEHOLDER_TEXTS.has(trimmed.toLowerCase())) return false;
  return true;
}

function extractMeaningfulList(value: unknown, minLength = 5): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(
      (item) =>
        item.length >= minLength && !PLACEHOLDER_TEXTS.has(item.toLowerCase()),
    );
}

interface RawAssessmentPayload {
  rating?: AssessmentRating;
  correctPart?: string;
  strengths?: string[];
  missingLinkOrImprovementSummary?: string;
  areasForImprovement?: string[];
  practiceAction?: string;
  illustrativeStrongAnswer?: string;
  adaptedDifficulty?: DifficultyLevel;
  difficultyTransitionNote?: string;
}

const VALID_RATINGS: AssessmentRating[] = [
  'Strong',
  'Developing',
  'Needs Improvement',
];

const ASSESSMENT_SCHEMA: Schema = {
  type: Type.OBJECT,
  description:
    'Required when outcomeType is ASSESSED. Populate every field with concise, personalized coaching.',
  properties: {
    rating: {
      type: Type.STRING,
      enum: ['Strong', 'Developing', 'Needs Improvement'],
    },
    correctPart: {
      type: Type.STRING,
      description:
        'Specific points the candidate got right, or explicit statement if no correct knowledge was demonstrated.',
    },
    strengths: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '1-3 concise strengths or candid note if none demonstrated yet.',
    },
    missingLinkOrImprovementSummary: {
      type: Type.STRING,
      description: 'Primary technical missing link/error or behavioural STAR gap.',
    },
    areasForImprovement: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '1-3 specific actionable improvements tied to this response.',
    },
    practiceAction: {
      type: Type.STRING,
      description: 'One concrete next practice action.',
    },
    illustrativeStrongAnswer: {
      type: Type.STRING,
      description: 'Concise, complete illustrative strong answer (2-4 sentences).',
    },
    adaptedDifficulty: {
      type: Type.STRING,
      enum: ['Beginner', 'Intermediate', 'Advanced'],
    },
    difficultyTransitionNote: {
      type: Type.STRING,
      description: 'One sentence stating prior difficulty, new difficulty, and rating.',
    },
  },
  required: [
    'rating',
    'correctPart',
    'strengths',
    'missingLinkOrImprovementSummary',
    'areasForImprovement',
    'practiceAction',
    'illustrativeStrongAnswer',
    'adaptedDifficulty',
    'difficultyTransitionNote',
  ],
};

function validateAssessmentPayload(
  raw: RawAssessmentPayload | undefined,
  currentDifficulty: DifficultyLevel,
):
  | { valid: true; feedback: QuestionAssessmentFeedback }
  | { valid: false; missingFields: string[] } {
  const missingFields: string[] = [];

  if (!raw || typeof raw !== 'object') {
    return {
      valid: false,
      missingFields: [
        'rating',
        'correctPart',
        'strengths',
        'missingLinkOrImprovementSummary',
        'areasForImprovement',
        'practiceAction',
        'illustrativeStrongAnswer',
        'adaptedDifficulty',
        'difficultyTransitionNote',
      ],
    };
  }

  const rating = raw.rating;
  if (!rating || !VALID_RATINGS.includes(rating)) {
    missingFields.push('rating');
  }
  if (!isMeaningfulText(raw.correctPart, 8)) {
    missingFields.push('correctPart');
  }
  const strengths = extractMeaningfulList(raw.strengths, 5);
  if (strengths.length === 0) {
    missingFields.push('strengths');
  }
  if (!isMeaningfulText(raw.missingLinkOrImprovementSummary, 8)) {
    missingFields.push('missingLinkOrImprovementSummary');
  }
  const areasForImprovement = extractMeaningfulList(raw.areasForImprovement, 5);
  if (areasForImprovement.length === 0) {
    missingFields.push('areasForImprovement');
  }
  if (!isMeaningfulText(raw.practiceAction, 8)) {
    missingFields.push('practiceAction');
  }
  if (!isMeaningfulText(raw.illustrativeStrongAnswer, 20)) {
    missingFields.push('illustrativeStrongAnswer');
  }
  if (
    !raw.adaptedDifficulty ||
    !VALID_DIFFICULTIES.includes(raw.adaptedDifficulty)
  ) {
    missingFields.push('adaptedDifficulty');
  }
  if (!isMeaningfulText(raw.difficultyTransitionNote, 10)) {
    missingFields.push('difficultyTransitionNote');
  }

  if (missingFields.length > 0 || !rating) {
    return { valid: false, missingFields };
  }

  const expectedDifficulty = computeAdaptedDifficulty(currentDifficulty, rating);

  return {
    valid: true,
    feedback: {
      rating,
      correctPart: raw.correctPart!.trim(),
      strengths,
      missingLinkOrImprovementSummary:
        raw.missingLinkOrImprovementSummary!.trim(),
      areasForImprovement,
      practiceAction: raw.practiceAction!.trim(),
      illustrativeStrongAnswer: raw.illustrativeStrongAnswer!.trim(),
      adaptedDifficulty: expectedDifficulty,
      difficultyTransitionNote:
        raw.adaptedDifficulty === expectedDifficulty
          ? raw.difficultyTransitionNote!.trim()
          : formatDifficultyTransitionFallback(
              currentDifficulty,
              expectedDifficulty,
              rating,
            ),
    },
  };
}

export async function submitAnswerTurn(params: {
  config: SessionConfig;
  activeQuestion: InterviewQuestion;
  answerText: string;
  history: ConversationTurn[];
}): Promise<{
  outcomeType: 'ASSESSED' | 'CLARIFICATION_NEEDED';
  clarificationMessage?: string;
  feedback?: QuestionAssessmentFeedback;
  nextQuestion?: InterviewQuestion;
  history: ConversationTurn[];
}> {
  const { config, activeQuestion, answerText, history } = params;

  // Deterministic short-circuit for predictable uncertainty / non-attempt inputs
  const deterministicMatch = detectDeterministicNonAttempt(
    answerText,
    activeQuestion,
  );
  if (deterministicMatch) {
    return {
      outcomeType: 'CLARIFICATION_NEEDED',
      clarificationMessage: deterministicMatch.clarificationMessage,
      history: [
        ...history,
        {
          role: 'user',
          text: `Question ${activeQuestion.number}: "${answerText}"`,
        },
        {
          role: 'model',
          text: JSON.stringify({
            outcomeType: 'CLARIFICATION_NEEDED',
            clarificationMessage: deterministicMatch.clarificationMessage,
          }),
        },
      ],
    };
  }

  const isFinalQuestion = activeQuestion.number >= config.length;
  const nextNumber = activeQuestion.number + 1;
  const nextExpectedCategory = getExpectedCategoryForQuestion(
    config.category,
    nextNumber,
  );
  const askedPrompts = extractAskedPrompts(history);
  const priorContext = extractCompactPriorContext(history, 6);

  const userPrompt = [
    `Session: ${config.role} | Category: ${config.category} | Question ${activeQuestion.number} of ${config.length}`,
    `Active Question (${activeQuestion.category}, ${activeQuestion.difficulty}): "${activeQuestion.prompt}"`,
    activeQuestion.assumptions
      ? `Given assumptions: ${activeQuestion.assumptions}`
      : '',
    priorContext.length > 0
      ? `Prior session turns (do not repeat prompts):\n${priorContext.join('\n')}`
      : askedPrompts.length > 0
        ? `Previously asked prompts (do not repeat): ${askedPrompts.slice(-6).join(' | ')}`
        : '',
    '',
    'Candidate submission:',
    '"""',
    answerText,
    '"""',
    '',
    'Turn directives:',
    '- Classify outcomeType: "ASSESSED" for any substantive attempt (strong, partial, or incorrect); "CLARIFICATION_NEEDED" only if asking for a hint, unrelated/ambiguous, or declining without trying (omit assessment & nextQuestion).',
    `- If ASSESSED (applies to both Technical and Behavioural): populate EVERY field of "assessment" concisely (1-2 sentences per text field, 1-2 bullets per array, 2-4 sentences for illustrativeStrongAnswer). From ${activeQuestion.difficulty}, set adaptedDifficulty (Strong -> +1 max Advanced, Developing -> same, Needs Improvement -> -1 min Beginner).`,
    isFinalQuestion
      ? '- Final question reached: omit nextQuestion.'
      : `- If ASSESSED, include nextQuestion as Question ${nextNumber} of ${config.length} (${nextExpectedCategory}, at adaptedDifficulty) without repeating earlier prompts.`,
  ]
    .filter(Boolean)
    .join('\n');

  const primarySchema: Schema = {
    type: Type.OBJECT,
    properties: {
      outcomeType: {
        type: Type.STRING,
        enum: ['ASSESSED', 'CLARIFICATION_NEEDED'],
      },
      clarificationMessage: {
        type: Type.STRING,
      },
      assessment: ASSESSMENT_SCHEMA,
      ...(isFinalQuestion ? {} : { nextQuestion: QUESTION_SCHEMA }),
    },
    required: ['outcomeType'],
  };

  interface RawAnswerPayload {
    outcomeType?: 'ASSESSED' | 'CLARIFICATION_NEEDED';
    clarificationMessage?: string;
    assessment?: RawAssessmentPayload;
    nextQuestion?: InterviewQuestion;
  }

  const { parsed, rawText, deadlineAt } =
    await executeGeminiStructuredRequest<RawAnswerPayload>({
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      systemInstruction: WALLSTREETPREP_SYSTEM_INSTRUCTION,
      responseSchema: primarySchema,
    });

  if (
    parsed.outcomeType !== 'ASSESSED' &&
    parsed.outcomeType !== 'CLARIFICATION_NEEDED'
  ) {
    throw new GeminiServiceError(
      'The coaching response returned an unrecognized outcome. Please retry without advancing the interview.',
      502,
      'INVALID_OUTCOME_TYPE',
      true,
    );
  }

  const compactUserHistory = [
    `Question ${activeQuestion.number} of ${config.length} (${config.role}, ${activeQuestion.category}, ${activeQuestion.difficulty}): "${activeQuestion.prompt}"`,
    activeQuestion.assumptions
      ? `Assumptions: ${activeQuestion.assumptions}`
      : '',
    `Candidate submission: "${answerText}"`,
  ]
    .filter(Boolean)
    .join('\n');

  if (parsed.outcomeType === 'CLARIFICATION_NEEDED') {
    const clarificationMessage = parsed.clarificationMessage?.trim();
    if (!clarificationMessage) {
      throw new GeminiServiceError(
        'The clarification prompt was incomplete. Please retry.',
        502,
        'INCOMPLETE_CLARIFICATION',
        true,
      );
    }
    return {
      outcomeType: 'CLARIFICATION_NEEDED',
      clarificationMessage,
      history: [
        ...history,
        { role: 'user', text: compactUserHistory },
        {
          role: 'model',
          text: JSON.stringify({
            outcomeType: 'CLARIFICATION_NEEDED',
            clarificationMessage,
          }),
        },
      ],
    };
  }

  let assessmentValidation = validateAssessmentPayload(
    parsed.assessment,
    activeQuestion.difficulty,
  );
  let candidateNextQuestion = parsed.nextQuestion;
  let needsNextQuestion =
    !isFinalQuestion && !candidateNextQuestion?.prompt?.trim();

  // At most one targeted single-attempt repair if remaining deadline allows
  if (
    (!assessmentValidation.valid || needsNextQuestion) &&
    deadlineAt - Date.now() >= MIN_ATTEMPT_BUDGET_MS
  ) {
    const repairHistory: ConversationTurn[] = [
      { role: 'user', text: userPrompt },
      { role: 'model', text: rawText },
    ];

    if (!assessmentValidation.valid) {
      const repairSchema: Schema = {
        type: Type.OBJECT,
        properties: {
          assessment: ASSESSMENT_SCHEMA,
          ...(needsNextQuestion ? { nextQuestion: QUESTION_SCHEMA } : {}),
        },
        required: needsNextQuestion
          ? ['assessment', 'nextQuestion']
          : ['assessment'],
      };

      const repairPrompt = [
        `Your previous JSON response omitted or under-filled required assessment fields: ${assessmentValidation.missingFields.join(', ')}.`,
        needsNextQuestion
          ? `Also generate nextQuestion as Question ${nextNumber} of ${config.length} with category "${nextExpectedCategory}".`
          : '',
        'Return a complete, personalized assessment object with every field meaningfully populated.',
      ]
        .filter(Boolean)
        .join('\n');

      const repaired = await executeGeminiStructuredRequest<{
        assessment?: RawAssessmentPayload;
        nextQuestion?: InterviewQuestion;
      }>({
        contents: toGenAIContents(repairHistory, repairPrompt),
        systemInstruction: WALLSTREETPREP_SYSTEM_INSTRUCTION,
        responseSchema: repairSchema,
        deadlineAt,
        allowFallbackRetries: false,
      });

      assessmentValidation = validateAssessmentPayload(
        repaired.parsed?.assessment,
        activeQuestion.difficulty,
      );

      if (needsNextQuestion && repaired.parsed?.nextQuestion?.prompt?.trim()) {
        candidateNextQuestion = repaired.parsed.nextQuestion;
        needsNextQuestion = false;
      }
    } else if (needsNextQuestion) {
      const expectedDifficulty = assessmentValidation.feedback.adaptedDifficulty;
      const followUpPrompt = `Generate only question ${nextNumber} of ${config.length} for the ${config.role} interview (${nextExpectedCategory}, ${expectedDifficulty}). Avoid repeating earlier prompts.`;
      const generated = await executeGeminiStructuredRequest<{
        question: InterviewQuestion;
      }>({
        contents: toGenAIContents(repairHistory, followUpPrompt),
        systemInstruction: SKIP_SYSTEM_INSTRUCTION,
        responseSchema: {
          type: Type.OBJECT,
          properties: { question: QUESTION_SCHEMA },
          required: ['question'],
        },
        deadlineAt,
        allowFallbackRetries: false,
      });

      if (generated.parsed?.question?.prompt?.trim()) {
        candidateNextQuestion = generated.parsed.question;
        needsNextQuestion = false;
      }
    }
  }

  if (!assessmentValidation.valid || needsNextQuestion) {
    throw new GeminiServiceError(
      'The coaching model returned incomplete assessment feedback. Your current question, answer, and progress remain intact—please retry.',
      502,
      'INCOMPLETE_ASSESSMENT',
      true,
    );
  }

  const feedback = assessmentValidation.feedback;

  let nextQuestion: InterviewQuestion | undefined;
  if (!isFinalQuestion) {
    if (!candidateNextQuestion?.prompt?.trim()) {
      throw new GeminiServiceError(
        'The follow-up question was incomplete. Please retry.',
        502,
        'MISSING_NEXT_QUESTION',
        true,
      );
    }
    nextQuestion = {
      number: nextNumber,
      category: nextExpectedCategory,
      difficulty: feedback.adaptedDifficulty,
      prompt: candidateNextQuestion.prompt.trim(),
      assumptions: candidateNextQuestion.assumptions?.trim() ?? '',
    };
  }

  const compactModelHistory = JSON.stringify({
    outcomeType: 'ASSESSED',
    assessment: {
      rating: feedback.rating,
      correctPart: feedback.correctPart,
      strengths: feedback.strengths,
      missingLinkOrImprovementSummary: feedback.missingLinkOrImprovementSummary,
      areasForImprovement: feedback.areasForImprovement,
      practiceAction: feedback.practiceAction,
      adaptedDifficulty: feedback.adaptedDifficulty,
    },
    ...(nextQuestion ? { nextQuestion } : {}),
  });

  return {
    outcomeType: 'ASSESSED',
    feedback,
    nextQuestion,
    history: [
      ...history,
      { role: 'user', text: compactUserHistory },
      { role: 'model', text: compactModelHistory },
    ],
  };
}

export async function requestHintTurn(params: {
  config: SessionConfig;
  activeQuestion: InterviewQuestion;
  history: ConversationTurn[];
}): Promise<{ hintText: string; history: ConversationTurn[] }> {
  const { config, activeQuestion, history } = params;

  const userPrompt = [
    `Target role: ${config.role}`,
    `Question ${activeQuestion.number} (${activeQuestion.category}, ${activeQuestion.difficulty}): "${activeQuestion.prompt}"`,
    activeQuestion.assumptions
      ? `Given assumptions: ${activeQuestion.assumptions}`
      : '',
    'Provide a limited, constructive hint (2-3 sentences) nudging the candidate without revealing the full answer.',
  ]
    .filter(Boolean)
    .join('\n');

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      hintText: { type: Type.STRING },
    },
    required: ['hintText'],
  };

  const { parsed } = await executeGeminiStructuredRequest<{ hintText: string }>({
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    systemInstruction: HINT_SYSTEM_INSTRUCTION,
    responseSchema: schema,
  });

  const hintText = parsed.hintText?.trim();
  if (!hintText) {
    throw new GeminiServiceError(
      'Hint generation returned empty content. Please retry.',
      502,
      'EMPTY_HINT',
      true,
    );
  }

  return {
    hintText,
    history: [
      ...history,
      {
        role: 'user',
        text: `Requested hint for Question ${activeQuestion.number} (${activeQuestion.category}, ${activeQuestion.difficulty}): "${activeQuestion.prompt}"`,
      },
      { role: 'model', text: JSON.stringify({ hintText }) },
    ],
  };
}

export async function skipQuestionTurn(params: {
  config: SessionConfig;
  activeQuestion: InterviewQuestion;
  history: ConversationTurn[];
}): Promise<{
  skippedNotice: string;
  illustrativeStrongAnswer: string;
  nextQuestion?: InterviewQuestion;
  history: ConversationTurn[];
}> {
  const { config, activeQuestion, history } = params;
  const isFinalQuestion = activeQuestion.number >= config.length;
  const nextNumber = activeQuestion.number + 1;
  const nextExpectedCategory = getExpectedCategoryForQuestion(
    config.category,
    nextNumber,
  );
  const askedPrompts = extractAskedPrompts(history);

  // Check if the active question already has a verified prepared reference answer
  const preparedMatch = findPreparedQuestionByPrompt(
    config.role,
    activeQuestion.category,
    activeQuestion.prompt,
  );

  if (preparedMatch && isFinalQuestion) {
    const skippedNotice = `Question ${activeQuestion.number} marked as Not Assessed. Difficulty remains at ${activeQuestion.difficulty}.`;
    return {
      skippedNotice,
      illustrativeStrongAnswer: preparedMatch.referenceAnswer,
      history: [
        ...history,
        {
          role: 'user',
          text: `Skipped Question ${activeQuestion.number} (${activeQuestion.category}, ${activeQuestion.difficulty}): "${activeQuestion.prompt}"`,
        },
        {
          role: 'model',
          text: JSON.stringify({ skippedNotice }),
        },
      ],
    };
  }

  const userPrompt = [
    `Role: ${config.role}`,
    `Skipped Question ${activeQuestion.number} of ${config.length} (${activeQuestion.category}, ${activeQuestion.difficulty}): "${activeQuestion.prompt}"`,
    preparedMatch
      ? 'An illustrative answer is already available; set illustrativeStrongAnswer to "Prepared" or provide a concise summary.'
      : 'Provide a concise illustrative strong answer for the skipped question.',
    isFinalQuestion
      ? 'This was the final question of the session, so omit nextQuestion.'
      : `Generate nextQuestion as Question ${nextNumber} of ${config.length} with category "${nextExpectedCategory}" and difficulty "${activeQuestion.difficulty}".`,
    askedPrompts.length > 0
      ? `Avoid repeating earlier prompts: ${askedPrompts.slice(-8).join(' | ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const schema: Schema = {
    type: Type.OBJECT,
    properties: {
      skippedNotice: { type: Type.STRING },
      ...(!preparedMatch ? { illustrativeStrongAnswer: { type: Type.STRING } } : {}),
      ...(isFinalQuestion ? {} : { nextQuestion: QUESTION_SCHEMA }),
    },
    required: isFinalQuestion
      ? ['skippedNotice', ...(!preparedMatch ? ['illustrativeStrongAnswer'] : [])]
      : [
          'skippedNotice',
          ...(!preparedMatch ? ['illustrativeStrongAnswer'] : []),
          'nextQuestion',
        ],
  };

  interface RawSkipPayload {
    skippedNotice?: string;
    illustrativeStrongAnswer?: string;
    nextQuestion?: InterviewQuestion;
  }

  const { parsed } = await executeGeminiStructuredRequest<RawSkipPayload>({
    contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
    systemInstruction: SKIP_SYSTEM_INSTRUCTION,
    responseSchema: schema,
  });

  const illustrativeStrongAnswer =
    preparedMatch?.referenceAnswer ?? parsed.illustrativeStrongAnswer?.trim();
  if (!illustrativeStrongAnswer) {
    throw new GeminiServiceError(
      'Could not generate the illustrative answer for the skipped question. Please retry.',
      502,
      'INCOMPLETE_SKIP_RESPONSE',
      true,
    );
  }

  let nextQuestion: InterviewQuestion | undefined;
  if (!isFinalQuestion) {
    if (!parsed.nextQuestion?.prompt?.trim()) {
      throw new GeminiServiceError(
        'Next question after skip was missing. Please retry.',
        502,
        'MISSING_NEXT_QUESTION',
        true,
      );
    }
    nextQuestion = {
      number: nextNumber,
      category: nextExpectedCategory,
      difficulty: activeQuestion.difficulty,
      prompt: parsed.nextQuestion.prompt.trim(),
      assumptions: parsed.nextQuestion.assumptions?.trim() ?? '',
    };
  }

  const skippedNotice =
    parsed.skippedNotice?.trim() ||
    `Question ${activeQuestion.number} marked as Not Assessed. Difficulty remains at ${activeQuestion.difficulty}.`;

  return {
    skippedNotice,
    illustrativeStrongAnswer,
    nextQuestion,
    history: [
      ...history,
      {
        role: 'user',
        text: `Skipped Question ${activeQuestion.number} (${activeQuestion.category}, ${activeQuestion.difficulty}): "${activeQuestion.prompt}"`,
      },
      {
        role: 'model',
        text: JSON.stringify({
          skippedNotice,
          ...(nextQuestion ? { nextQuestion } : {}),
        }),
      },
    ],
  };
}

interface RawSummaryPayload {
  sessionOverview?: unknown;
  demonstratedStrengths?: unknown;
  identifiedKnowledgeGaps?: unknown;
  recommendedStudyPriorities?: unknown;
  educationalDisclaimer?: unknown;
}

const SUMMARY_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    sessionOverview: { type: Type.STRING },
    demonstratedStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    identifiedKnowledgeGaps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    recommendedStudyPriorities: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    educationalDisclaimer: { type: Type.STRING },
  },
  required: [
    'sessionOverview',
    'demonstratedStrengths',
    'identifiedKnowledgeGaps',
    'recommendedStudyPriorities',
    'educationalDisclaimer',
  ],
};

function validateSummaryPayload(raw: RawSummaryPayload | undefined):
  | {
      valid: true;
      data: {
        sessionOverview: string;
        demonstratedStrengths: string[];
        identifiedKnowledgeGaps: string[];
        recommendedStudyPriorities: string[];
        educationalDisclaimer: string;
      };
    }
  | { valid: false; missingFields: string[] } {
  const missingFields: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      valid: false,
      missingFields: [
        'sessionOverview',
        'demonstratedStrengths',
        'identifiedKnowledgeGaps',
        'recommendedStudyPriorities',
        'educationalDisclaimer',
      ],
    };
  }

  if (!isMeaningfulText(raw.sessionOverview, 15)) {
    missingFields.push('sessionOverview');
  }
  const demonstratedStrengths = extractMeaningfulList(
    raw.demonstratedStrengths,
    5,
  );
  if (demonstratedStrengths.length === 0) {
    missingFields.push('demonstratedStrengths');
  }
  const identifiedKnowledgeGaps = extractMeaningfulList(
    raw.identifiedKnowledgeGaps,
    5,
  );
  if (identifiedKnowledgeGaps.length === 0) {
    missingFields.push('identifiedKnowledgeGaps');
  }
  const recommendedStudyPriorities = extractMeaningfulList(
    raw.recommendedStudyPriorities,
    5,
  );
  if (recommendedStudyPriorities.length === 0) {
    missingFields.push('recommendedStudyPriorities');
  }
  if (!isMeaningfulText(raw.educationalDisclaimer, 15)) {
    missingFields.push('educationalDisclaimer');
  }

  if (missingFields.length > 0) {
    return { valid: false, missingFields };
  }

  return {
    valid: true,
    data: {
      sessionOverview: (raw.sessionOverview as string).trim(),
      demonstratedStrengths,
      identifiedKnowledgeGaps,
      recommendedStudyPriorities,
      educationalDisclaimer: (raw.educationalDisclaimer as string).trim(),
    },
  };
}

function formatAssessedDigestsForSummaryPrompt(
  digests: AssessedQuestionSummary[],
): string {
  return digests
    .map((item) =>
      [
        `Q${item.questionNumber} (${item.category}, ${item.difficulty}) — Topic: "${item.topic}"`,
        `  Rating: ${item.rating}`,
        item.strengths.length > 0
          ? `  Strengths: ${item.strengths.join('; ')}`
          : item.correctPart
            ? `  Correct foundation: ${item.correctPart}`
            : '',
        item.missingLinkOrImprovementSummary || item.areasForImprovement.length > 0
          ? `  Improvement areas: ${[
              item.missingLinkOrImprovementSummary,
              ...item.areasForImprovement,
            ]
              .filter(Boolean)
              .join('; ')}`
          : '',
        item.practiceAction
          ? `  Practice action: ${item.practiceAction}`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n\n');
}

export type SummaryStructuredRunner = (params: {
  contents: Content[];
  systemInstruction: string;
  responseSchema: Schema;
  deadlineAt?: number;
  allowFallbackRetries?: boolean;
  maxAttempts?: number;
}) => Promise<{ parsed: RawSummaryPayload; rawText: string; deadlineAt: number }>;

export async function generateSummaryTurn(params: {
  config: SessionConfig;
  counts: OutcomeCounts;
  isPartialSession: boolean;
  assessedSummaries?: AssessedQuestionSummary[];
  history?: ConversationTurn[];
  _runner?: SummaryStructuredRunner;
}): Promise<{
  summary: SessionSummaryData;
  history: ConversationTurn[];
}> {
  const { config, counts, isPartialSession } = params;
  const history = Array.isArray(params.history) ? params.history : [];
  const digests =
    params.assessedSummaries && params.assessedSummaries.length > 0
      ? params.assessedSummaries
      : extractAssessedSummariesFromHistory(history);

  // Deterministic summary when 0 questions were assessed (avoids model call and prevents fabrication)
  if (counts.assessed === 0 || digests.length === 0) {
    const summary = buildZeroAssessedSummary({
      config,
      counts,
      isPartialSession,
    });

    return {
      summary,
      history,
    };
  }

  const userPrompt = [
    `Produce a concise final session summary for a ${config.role} mock interview (${config.category}, starting difficulty: ${config.startingDifficulty}).`,
    '',
    'Verified Session Outcome Counts (computed by application logic):',
    `- Assessed: ${counts.assessed}`,
    `- Skipped (Not Assessed): ${counts.skipped}`,
    `- Unanswered: ${counts.unanswered}`,
    `- Not presented: ${counts.notPresented}`,
    `- Requested session length: ${counts.totalLength}`,
    `- Status: ${isPartialSession ? 'Partial session (ended early)' : 'Completed session'}`,
    '',
    'Assessed Question Summaries:',
    formatAssessedDigestsForSummaryPrompt(digests),
    '',
    'Output instructions:',
    isPartialSession
      ? '- Begin sessionOverview by noting this was a partial session, and report the assessed/skipped/unanswered/not-presented counts accurately (2-3 sentences).'
      : '- Write a concise 2-3 sentence sessionOverview referencing the assessed and skipped counts accurately.',
    '- Synthesize 2-4 concise bullets for demonstratedStrengths, identifiedKnowledgeGaps, and recommendedStudyPriorities strictly from the assessed summaries above.',
    '- Do NOT treat skipped questions as knowledge gaps.',
    '- In educationalDisclaimer, state clearly that these assessments are for educational practice only and do not represent official employer evaluations or guarantee employment outcomes.',
  ].join('\n');

  const runner: SummaryStructuredRunner =
    params._runner ?? executeGeminiStructuredRequest<RawSummaryPayload>;
  const deadlineAt = Date.now() + OVERALL_DEADLINE_MS;

  let repairAttempted = false;
  let lastFailureReason = '';

  const tryParseAndValidate = async (
    contents: Content[],
    allowFallbackRetries: boolean,
  ): Promise<{
    ok: true;
    data: {
      sessionOverview: string;
      demonstratedStrengths: string[];
      identifiedKnowledgeGaps: string[];
      recommendedStudyPriorities: string[];
      educationalDisclaimer: string;
    };
  } | { ok: false; repairable: boolean; reason: string; rawText?: string }> => {
    try {
      const { parsed, rawText } = await runner({
        contents,
        systemInstruction: SUMMARY_SYSTEM_INSTRUCTION,
        responseSchema: SUMMARY_RESPONSE_SCHEMA,
        deadlineAt,
        allowFallbackRetries,
        maxAttempts: allowFallbackRetries ? 2 : 1,
      });

      const validation = validateSummaryPayload(parsed);
      if (validation.valid) {
        return { ok: true, data: validation.data };
      }

      return {
        ok: false,
        repairable: true,
        reason: `Incomplete summary fields (${validation.missingFields.join(', ')})`,
        rawText,
      };
    } catch (err) {
      if (
        err instanceof GeminiServiceError &&
        (err.code === 'INVALID_JSON_RESPONSE' ||
          err.code === 'EMPTY_MODEL_RESPONSE')
      ) {
        return {
          ok: false,
          repairable: true,
          reason: err.message,
        };
      }
      const message = err instanceof Error ? err.message : String(err);
      return {
        ok: false,
        repairable: false,
        reason: message,
      };
    }
  };

  let attemptResult = await tryParseAndValidate(
    [{ role: 'user', parts: [{ text: userPrompt }] }],
    true,
  );

  // At most ONE targeted repair attempt when JSON is malformed or required fields are incomplete
  if (
    !attemptResult.ok &&
    attemptResult.repairable &&
    !repairAttempted &&
    deadlineAt - Date.now() >= MIN_ATTEMPT_BUDGET_MS
  ) {
    repairAttempted = true;
    lastFailureReason = attemptResult.reason;
    const repairPrompt = [
      `Your previous summary output failed validation (${attemptResult.reason}).`,
      'Return valid JSON matching the schema with every required field meaningfully populated:',
      '- sessionOverview (2-3 sentence string)',
      '- demonstratedStrengths (non-empty array of concise strings)',
      '- identifiedKnowledgeGaps (non-empty array of concise strings)',
      '- recommendedStudyPriorities (non-empty array of concise strings)',
      `- educationalDisclaimer (string, e.g. "${EDUCATIONAL_DISCLAIMER}")`,
    ].join('\n');

    attemptResult = await tryParseAndValidate(
      [
        { role: 'user', parts: [{ text: userPrompt }] },
        ...(attemptResult.rawText
          ? [{ role: 'model' as const, parts: [{ text: attemptResult.rawText }] }]
          : []),
        { role: 'user', parts: [{ text: repairPrompt }] },
      ],
      false,
    );
  }

  if (attemptResult.ok) {
    const summary: SessionSummaryData = {
      isPartialSession,
      generationSource: 'ai',
      counts,
      sessionOverview: attemptResult.data.sessionOverview,
      demonstratedStrengths: attemptResult.data.demonstratedStrengths,
      identifiedKnowledgeGaps: attemptResult.data.identifiedKnowledgeGaps,
      recommendedStudyPriorities:
        attemptResult.data.recommendedStudyPriorities,
      educationalDisclaimer: attemptResult.data.educationalDisclaimer,
    };

    return {
      summary,
      history,
    };
  }

  const failureReason = attemptResult.reason || lastFailureReason;
  console.warn(
    `[geminiClient] AI narrative summary unavailable (${failureReason}); compiling summary deterministically from ${digests.length} existing assessment(s).`,
  );

  const compiledSummary = compileSummaryFromAssessments({
    config,
    counts,
    isPartialSession,
    assessedSummaries: digests,
    compilationNotice:
      'Compiled deterministically from your completed AI question assessments after the live narrative summary request could not complete.',
  });

  return {
    summary: compiledSummary,
    history,
  };
}
