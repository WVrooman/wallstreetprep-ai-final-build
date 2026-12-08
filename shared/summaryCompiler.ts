import type {
  AssessedQuestionSummary,
  AssessmentRating,
  CompletedQuestionRecord,
  ConversationTurn,
  DifficultyLevel,
  OutcomeCounts,
  SessionConfig,
  SessionSummaryData,
} from '../src/types/interview.ts';

export const EDUCATIONAL_DISCLAIMER =
  'These assessments and summaries are provided solely for educational interview practice and do not represent official employer evaluations or guarantee internship or employment outcomes.';

const RATING_PRIORITY: Record<AssessmentRating, number> = {
  'Needs Improvement': 0,
  Developing: 1,
  Strong: 2,
};

function deduplicateCleanList(items: string[], maxItems = 8): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of items) {
    const cleaned = raw.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase().replace(/[.!?;:]+$/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= maxItems) break;
  }

  return result;
}

export function extractAssessedSummariesFromRecords(
  records: CompletedQuestionRecord[],
): AssessedQuestionSummary[] {
  return records
    .filter(
      (record): record is CompletedQuestionRecord & { feedback: NonNullable<CompletedQuestionRecord['feedback']> } =>
        record.status === 'assessed' && Boolean(record.feedback),
    )
    .map((record) => ({
      questionNumber: record.question.number,
      category: record.question.category,
      difficulty: record.question.difficulty,
      topic: record.question.prompt,
      rating: record.feedback.rating,
      correctPart: record.feedback.correctPart,
      strengths: record.feedback.strengths,
      missingLinkOrImprovementSummary:
        record.feedback.missingLinkOrImprovementSummary,
      areasForImprovement: record.feedback.areasForImprovement,
      practiceAction: record.feedback.practiceAction,
    }));
}

export function extractAssessedSummariesFromHistory(
  history: ConversationTurn[],
): AssessedQuestionSummary[] {
  const digests: AssessedQuestionSummary[] = [];

  for (let i = 0; i < history.length; i++) {
    const turn = history[i];
    if (turn.role !== 'model') continue;

    try {
      const parsed = JSON.parse(turn.text) as {
        outcomeType?: string;
        assessment?: {
          rating?: AssessmentRating;
          correctPart?: string;
          strengths?: string[];
          missingLinkOrImprovementSummary?: string;
          areasForImprovement?: string[];
          practiceAction?: string;
        };
      };

      if (parsed.outcomeType !== 'ASSESSED' || !parsed.assessment) {
        continue;
      }

      const prevUserText =
        i > 0 && history[i - 1].role === 'user' ? history[i - 1].text : '';
      const headerMatch = prevUserText.match(
        /^Question\s+(\d+)\s+of\s+\d+\s+\([^,]+,\s*(Technical|Behavioural),\s*(Beginner|Intermediate|Advanced)\):\s*"([^"]+)"/m,
      );

      const questionNumber = headerMatch
        ? Number(headerMatch[1])
        : digests.length + 1;
      const category = (headerMatch?.[2] as 'Technical' | 'Behavioural') ?? 'Technical';
      const difficulty =
        (headerMatch?.[3] as DifficultyLevel) ?? 'Beginner';
      const topic = headerMatch?.[4]?.trim() || `Question ${questionNumber}`;
      const a = parsed.assessment;

      digests.push({
        questionNumber,
        category,
        difficulty,
        topic,
        rating: a.rating ?? 'Developing',
        correctPart: a.correctPart?.trim() ?? '',
        strengths: Array.isArray(a.strengths) ? a.strengths : [],
        missingLinkOrImprovementSummary:
          a.missingLinkOrImprovementSummary?.trim() ?? '',
        areasForImprovement: Array.isArray(a.areasForImprovement)
          ? a.areasForImprovement
          : [],
        practiceAction: a.practiceAction?.trim() ?? '',
      });
    } catch {
      // Ignore non-JSON history entries
    }
  }

  return digests;
}

export function buildZeroAssessedSummary(params: {
  config: SessionConfig;
  counts: OutcomeCounts;
  isPartialSession: boolean;
}): SessionSummaryData {
  const { config, counts, isPartialSession } = params;

  const overviewParts = [
    isPartialSession
      ? `This partial ${config.role} (${config.category}, starting at ${config.startingDifficulty}) session ended before any responses were assessed.`
      : `This ${config.role} (${config.category}, starting at ${config.startingDifficulty}) session concluded with zero assessed responses.`,
    `Session statistics: ${counts.assessed} assessed, ${counts.skipped} skipped (Not Assessed), ${counts.unanswered} unanswered, and ${counts.notPresented} not presented out of ${counts.totalLength} requested questions.`,
    'Because no answers were assessed, there is insufficient evidence to identify demonstrated strengths or knowledge gaps.',
  ];

  return {
    isPartialSession,
    generationSource: 'insufficient_evidence',
    counts,
    sessionOverview: overviewParts.join(' '),
    demonstratedStrengths: [
      'Insufficient evidence to identify demonstrated strengths because zero questions were assessed in this session.',
    ],
    identifiedKnowledgeGaps: [
      'Insufficient evidence to identify knowledge gaps because zero questions were assessed in this session (skipped, unanswered, and not-presented questions are not treated as knowledge gaps).',
    ],
    recommendedStudyPriorities: [
      `Review core ${config.role} technical fundamentals and practice structured step-by-step explanations.`,
      'Prepare 2–3 concise STAR behavioural examples from coursework, campus activities, volunteering, or work experience.',
      'Start a new mock interview and submit at least one complete response to receive rubric-based feedback.',
    ],
    educationalDisclaimer: EDUCATIONAL_DISCLAIMER,
  };
}

export function compileSummaryFromAssessments(params: {
  config: SessionConfig;
  counts: OutcomeCounts;
  isPartialSession: boolean;
  assessedSummaries: AssessedQuestionSummary[];
  compilationNotice?: string;
}): SessionSummaryData {
  const {
    config,
    counts,
    isPartialSession,
    assessedSummaries,
    compilationNotice,
  } = params;

  if (counts.assessed === 0 || assessedSummaries.length === 0) {
    return buildZeroAssessedSummary({ config, counts, isPartialSession });
  }

  const strongCount = assessedSummaries.filter((a) => a.rating === 'Strong').length;
  const developingCount = assessedSummaries.filter(
    (a) => a.rating === 'Developing',
  ).length;
  const needsImprovementCount = assessedSummaries.filter(
    (a) => a.rating === 'Needs Improvement',
  ).length;

  const ratingBreakdown = [
    strongCount > 0 ? `${strongCount} Strong` : '',
    developingCount > 0 ? `${developingCount} Developing` : '',
    needsImprovementCount > 0
      ? `${needsImprovementCount} Needs Improvement`
      : '',
  ]
    .filter(Boolean)
    .join(', ');

  const overviewParts = [
    isPartialSession
      ? `This partial ${config.role} (${config.category}, starting at ${config.startingDifficulty}) interview recorded ${counts.assessed} assessed response${counts.assessed === 1 ? '' : 's'} (${ratingBreakdown}) out of ${counts.totalLength} requested questions.`
      : `This completed ${config.role} (${config.category}, starting at ${config.startingDifficulty}) interview recorded ${counts.assessed} assessed response${counts.assessed === 1 ? '' : 's'} (${ratingBreakdown}).`,
    `Exact outcome counts: ${counts.assessed} assessed, ${counts.skipped} skipped (Not Assessed), ${counts.unanswered} unanswered, and ${counts.notPresented} not presented.`,
    counts.skipped > 0
      ? 'Skipped questions are excluded from knowledge-gap conclusions.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  const rawStrengths: string[] = [];
  for (const item of assessedSummaries) {
    for (const s of item.strengths) {
      if (s.trim()) {
        rawStrengths.push(`Q${item.questionNumber} (${item.category}): ${s.trim()}`);
      }
    }
    if (item.strengths.length === 0 && item.correctPart.trim()) {
      rawStrengths.push(
        `Q${item.questionNumber} (${item.category}): ${item.correctPart.trim()}`,
      );
    }
  }
  const demonstratedStrengths = deduplicateCleanList(rawStrengths, 8);

  // Order improvement areas from Needs Improvement -> Developing -> Strong
  const sortedByNeed = [...assessedSummaries].sort(
    (a, b) => RATING_PRIORITY[a.rating] - RATING_PRIORITY[b.rating],
  );

  const rawGaps: string[] = [];
  for (const item of sortedByNeed) {
    if (item.missingLinkOrImprovementSummary.trim()) {
      rawGaps.push(
        `Q${item.questionNumber} (${item.category}): ${item.missingLinkOrImprovementSummary.trim()}`,
      );
    }
    for (const area of item.areasForImprovement) {
      if (area.trim()) {
        rawGaps.push(`Q${item.questionNumber} (${item.category}): ${area.trim()}`);
      }
    }
  }
  const identifiedKnowledgeGaps = deduplicateCleanList(rawGaps, 8);

  const rawPriorities: string[] = [];
  for (const item of sortedByNeed) {
    if (item.practiceAction.trim()) {
      rawPriorities.push(item.practiceAction.trim());
    }
  }
  const recommendedStudyPriorities = deduplicateCleanList(rawPriorities, 6);

  return {
    isPartialSession,
    generationSource: 'compiled_assessments',
    compilationNotice:
      compilationNotice ||
      'Compiled deterministically from the individual AI question assessments already recorded in this session.',
    counts,
    sessionOverview: overviewParts,
    demonstratedStrengths:
      demonstratedStrengths.length > 0
        ? demonstratedStrengths
        : [
            'Review your question-by-question assessments below for specific points credited during the session.',
          ],
    identifiedKnowledgeGaps:
      identifiedKnowledgeGaps.length > 0
        ? identifiedKnowledgeGaps
        : [
            'No material knowledge gaps were flagged across your assessed responses; continue reinforcing depth and precision.',
          ],
    recommendedStudyPriorities:
      recommendedStudyPriorities.length > 0
        ? recommendedStudyPriorities
        : [
            `Continue practicing ${config.role} questions with structured explanations and concrete examples.`,
          ],
    educationalDisclaimer: EDUCATIONAL_DISCLAIMER,
  };
}
