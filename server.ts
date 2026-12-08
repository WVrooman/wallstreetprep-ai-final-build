import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  FALLBACK_GEMINI_MODEL,
  GeminiServiceError,
  PRIMARY_GEMINI_MODEL,
  VALID_CATEGORIES,
  VALID_DIFFICULTIES,
  VALID_LENGTHS,
  VALID_ROLES,
  generateSummaryTurn,
  isGeminiConfigured,
  probeGeminiConnectivity,
  requestHintTurn,
  skipQuestionTurn,
  startInterviewTurn,
  submitAnswerTurn,
} from './server/geminiClient.ts';
import type {
  AssessedQuestionSummary,
  ConversationTurn,
  InterviewQuestion,
  OutcomeCounts,
  SessionConfig,
} from './src/types/interview.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_HISTORY_TURNS = 60;
const MAX_TEXT_LENGTH = 16000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateHistory(raw: unknown): ConversationTurn[] {
  if (!Array.isArray(raw)) {
    throw new GeminiServiceError(
      'Invalid session conversation history format.',
      400,
      'INVALID_HISTORY',
      false,
    );
  }
  if (raw.length > MAX_HISTORY_TURNS) {
    throw new GeminiServiceError(
      'Session conversation history exceeds supported turn limit.',
      400,
      'HISTORY_TOO_LONG',
      false,
    );
  }
  return raw.map((item) => {
    if (
      !isRecord(item) ||
      (item.role !== 'user' && item.role !== 'model') ||
      typeof item.text !== 'string' ||
      item.text.length > MAX_TEXT_LENGTH * 4
    ) {
      throw new GeminiServiceError(
        'Invalid entry in session conversation history.',
        400,
        'INVALID_HISTORY_ITEM',
        false,
      );
    }
    return { role: item.role, text: item.text };
  });
}

function validateConfig(raw: unknown): SessionConfig {
  if (!isRecord(raw)) {
    throw new GeminiServiceError(
      'Please choose one of the three supported target roles: Investment banking, Private equity, or Asset management.',
      400,
      'INVALID_CONFIG',
      false,
    );
  }
  const role = raw.role;
  if (
    typeof role !== 'string' ||
    !VALID_ROLES.includes(role as SessionConfig['role'])
  ) {
    throw new GeminiServiceError(
      'Target finance role is required. Please choose Investment banking, Private equity, or Asset management.',
      400,
      'INVALID_ROLE',
      false,
    );
  }

  const category =
    raw.category === undefined ? 'Mixed' : raw.category;
  if (
    typeof category !== 'string' ||
    !VALID_CATEGORIES.includes(category as SessionConfig['category'])
  ) {
    throw new GeminiServiceError(
      'Interview category must be Technical, Behavioural, or Mixed.',
      400,
      'INVALID_CATEGORY',
      false,
    );
  }

  const startingDifficulty =
    raw.startingDifficulty === undefined ? 'Beginner' : raw.startingDifficulty;
  if (
    typeof startingDifficulty !== 'string' ||
    !VALID_DIFFICULTIES.includes(
      startingDifficulty as SessionConfig['startingDifficulty'],
    )
  ) {
    throw new GeminiServiceError(
      'Starting difficulty must be Beginner, Intermediate, or Advanced.',
      400,
      'INVALID_DIFFICULTY',
      false,
    );
  }

  const length = raw.length === undefined ? 5 : Number(raw.length);
  if (!VALID_LENGTHS.includes(length as SessionConfig['length'])) {
    throw new GeminiServiceError(
      'Session length must be 3, 5, or 10 questions.',
      400,
      'INVALID_LENGTH',
      false,
    );
  }

  return {
    role: role as SessionConfig['role'],
    category: category as SessionConfig['category'],
    startingDifficulty:
      startingDifficulty as SessionConfig['startingDifficulty'],
    length: length as SessionConfig['length'],
  };
}

function validateActiveQuestion(
  raw: unknown,
  maxLength: number,
): InterviewQuestion {
  if (!isRecord(raw)) {
    throw new GeminiServiceError(
      'Active question details are missing.',
      400,
      'INVALID_QUESTION',
      false,
    );
  }
  const number = Number(raw.number);
  if (!Number.isInteger(number) || number < 1 || number > maxLength) {
    throw new GeminiServiceError(
      'Invalid active question number.',
      400,
      'INVALID_QUESTION_NUMBER',
      false,
    );
  }
  if (raw.category !== 'Technical' && raw.category !== 'Behavioural') {
    throw new GeminiServiceError(
      'Invalid active question category.',
      400,
      'INVALID_QUESTION_CATEGORY',
      false,
    );
  }
  if (
    typeof raw.difficulty !== 'string' ||
    !VALID_DIFFICULTIES.includes(
      raw.difficulty as InterviewQuestion['difficulty'],
    )
  ) {
    throw new GeminiServiceError(
      'Invalid active question difficulty.',
      400,
      'INVALID_QUESTION_DIFFICULTY',
      false,
    );
  }
  if (typeof raw.prompt !== 'string' || !raw.prompt.trim()) {
    throw new GeminiServiceError(
      'Active question prompt is empty.',
      400,
      'INVALID_QUESTION_PROMPT',
      false,
    );
  }

  return {
    number,
    category: raw.category,
    difficulty: raw.difficulty as InterviewQuestion['difficulty'],
    prompt: raw.prompt,
    assumptions: typeof raw.assumptions === 'string' ? raw.assumptions : '',
  };
}

function validateCounts(raw: unknown, expectedLength: number): OutcomeCounts {
  if (!isRecord(raw)) {
    throw new GeminiServiceError(
      'Session outcome counts are required.',
      400,
      'INVALID_COUNTS',
      false,
    );
  }
  const assessed = Number(raw.assessed);
  const skipped = Number(raw.skipped);
  const unanswered = Number(raw.unanswered);
  const notPresented = Number(raw.notPresented);
  const totalLength = Number(raw.totalLength);

  if (
    !Number.isInteger(assessed) ||
    !Number.isInteger(skipped) ||
    !Number.isInteger(unanswered) ||
    !Number.isInteger(notPresented) ||
    assessed < 0 ||
    skipped < 0 ||
    unanswered < 0 ||
    notPresented < 0 ||
    totalLength !== expectedLength ||
    assessed + skipped + unanswered + notPresented !== expectedLength
  ) {
    throw new GeminiServiceError(
      'Session outcome counts do not sum to the requested session length.',
      400,
      'INVALID_COUNTS_SUM',
      false,
    );
  }

  return {
    assessed,
    skipped,
    unanswered,
    notPresented,
    totalLength: expectedLength as OutcomeCounts['totalLength'],
  };
}

function validateAssessedSummaries(raw: unknown): AssessedQuestionSummary[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    throw new GeminiServiceError(
      'Invalid assessed question summaries format.',
      400,
      'INVALID_ASSESSED_SUMMARIES',
      false,
    );
  }

  return raw
    .filter((item): item is Record<string, unknown> => isRecord(item))
    .slice(0, 20)
    .map((item, index) => {
      const rating =
        item.rating === 'Strong' ||
        item.rating === 'Developing' ||
        item.rating === 'Needs Improvement'
          ? item.rating
          : 'Developing';
      const category =
        item.category === 'Behavioural' ? 'Behavioural' : 'Technical';
      const difficulty = VALID_DIFFICULTIES.includes(
        item.difficulty as AssessedQuestionSummary['difficulty'],
      )
        ? (item.difficulty as AssessedQuestionSummary['difficulty'])
        : 'Beginner';

      return {
        questionNumber:
          Number.isInteger(Number(item.questionNumber)) &&
          Number(item.questionNumber) > 0
            ? Number(item.questionNumber)
            : index + 1,
        category,
        difficulty,
        topic: typeof item.topic === 'string' ? item.topic.trim() : '',
        rating,
        correctPart:
          typeof item.correctPart === 'string' ? item.correctPart.trim() : '',
        strengths: Array.isArray(item.strengths)
          ? item.strengths
              .filter((s): s is string => typeof s === 'string')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        missingLinkOrImprovementSummary:
          typeof item.missingLinkOrImprovementSummary === 'string'
            ? item.missingLinkOrImprovementSummary.trim()
            : '',
        areasForImprovement: Array.isArray(item.areasForImprovement)
          ? item.areasForImprovement
              .filter((s): s is string => typeof s === 'string')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
        practiceAction:
          typeof item.practiceAction === 'string'
            ? item.practiceAction.trim()
            : '',
      };
    });
}

function handleApiError(res: Response, err: unknown) {
  if (err instanceof GeminiServiceError) {
    res.status(err.statusCode).json({
      error: err.message,
      code: err.code,
      retryable: err.retryable,
    });
    return;
  }
  res.status(500).json({
    error: 'Unexpected server error while processing interview request.',
    code: 'INTERNAL_ERROR',
    retryable: true,
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', async (req: Request, res: Response) => {
    const geminiConfigured = isGeminiConfigured();
    const shouldProbe = req.query.probe === '1' || req.query.probe === 'true';

    if (!shouldProbe) {
      res.json({
        status: 'ok',
        geminiConfigured,
        serviceStatus: geminiConfigured ? 'available' : 'unconfigured',
        primaryModel: PRIMARY_GEMINI_MODEL,
        fallbackModel: FALLBACK_GEMINI_MODEL,
      });
      return;
    }

    const probe = await probeGeminiConnectivity();
    res.json({
      status: 'ok',
      geminiConfigured,
      serviceStatus: !geminiConfigured
        ? 'unconfigured'
        : probe.available
          ? 'available'
          : 'unavailable',
      primaryModel: PRIMARY_GEMINI_MODEL,
      fallbackModel: FALLBACK_GEMINI_MODEL,
      latencyMs: probe.latencyMs,
      ...(probe.message ? { message: probe.message } : {}),
    });
  });

  app.post('/api/interview/start', async (req: Request, res: Response) => {
    try {
      const config = validateConfig(req.body?.config);
      const result = await startInterviewTurn(config);
      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/interview/answer', async (req: Request, res: Response) => {
    try {
      const config = validateConfig(req.body?.config);
      const activeQuestion = validateActiveQuestion(
        req.body?.activeQuestion,
        config.length,
      );
      const history = validateHistory(req.body?.history);
      const answerText =
        typeof req.body?.answerText === 'string'
          ? req.body.answerText.trim()
          : '';

      if (!answerText) {
        throw new GeminiServiceError(
          'Please enter a response before submitting for assessment.',
          400,
          'EMPTY_ANSWER',
          false,
        );
      }
      if (answerText.length > MAX_TEXT_LENGTH) {
        throw new GeminiServiceError(
          'Response is too long. Please keep your answer concise (under 16,000 characters).',
          400,
          'ANSWER_TOO_LONG',
          false,
        );
      }

      const result = await submitAnswerTurn({
        config,
        activeQuestion,
        answerText,
        history,
      });
      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/interview/hint', async (req: Request, res: Response) => {
    try {
      const config = validateConfig(req.body?.config);
      const activeQuestion = validateActiveQuestion(
        req.body?.activeQuestion,
        config.length,
      );
      const history = validateHistory(req.body?.history);

      const result = await requestHintTurn({
        config,
        activeQuestion,
        history,
      });
      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/interview/skip', async (req: Request, res: Response) => {
    try {
      const config = validateConfig(req.body?.config);
      const activeQuestion = validateActiveQuestion(
        req.body?.activeQuestion,
        config.length,
      );
      const history = validateHistory(req.body?.history);

      const result = await skipQuestionTurn({
        config,
        activeQuestion,
        history,
      });
      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/interview/summary', async (req: Request, res: Response) => {
    try {
      const config = validateConfig(req.body?.config);
      const history =
        req.body?.history === undefined ? [] : validateHistory(req.body.history);
      const counts = validateCounts(req.body?.counts, config.length);
      const assessedSummaries = validateAssessedSummaries(
        req.body?.assessedSummaries,
      );
      const isPartialSession = counts.assessed + counts.skipped < config.length;

      const result = await generateSummaryTurn({
        config,
        counts,
        isPartialSession,
        assessedSummaries,
        history,
      });
      res.json(result);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'API endpoint not found.',
      code: 'API_NOT_FOUND',
      retryable: false,
    });
  });

  app.use(
    (
      err: unknown,
      req: Request,
      res: Response,
      next: express.NextFunction,
    ) => {
      if (req.path.startsWith('/api/')) {
        console.error('[server] API middleware error:', err);
        if (err instanceof SyntaxError) {
          res.status(400).json({
            error: 'Invalid JSON request payload.',
            code: 'INVALID_JSON_REQUEST',
            retryable: false,
          });
          return;
        }
        handleApiError(res, err);
        return;
      }
      next(err);
    },
  );

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const enableHmr = process.env.ENABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: enableHmr ? undefined : false,
        ws: enableHmr ? undefined : false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WallStreetPrep AI listening on http://localhost:${PORT}`);
  });
}

createServer();
