export type TargetRole =
  | 'Investment banking'
  | 'Private equity'
  | 'Asset management';

export type InterviewCategory = 'Technical' | 'Behavioural' | 'Mixed';
export type QuestionCategory = 'Technical' | 'Behavioural';
export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type SessionLength = 3 | 5 | 10;
export type AssessmentRating = 'Strong' | 'Developing' | 'Needs Improvement';

export interface SessionConfig {
  role: TargetRole;
  category: InterviewCategory;
  startingDifficulty: DifficultyLevel;
  length: SessionLength;
}

export interface InterviewQuestion {
  number: number;
  category: QuestionCategory;
  difficulty: DifficultyLevel;
  prompt: string;
  assumptions: string;
}

export interface ConversationTurn {
  role: 'user' | 'model';
  text: string;
}

export interface QuestionAssessmentFeedback {
  rating: AssessmentRating;
  correctPart: string;
  strengths: string[];
  missingLinkOrImprovementSummary: string;
  areasForImprovement: string[];
  practiceAction: string;
  illustrativeStrongAnswer: string;
  adaptedDifficulty: DifficultyLevel;
  difficultyTransitionNote: string;
}

export interface CompletedQuestionRecord {
  question: InterviewQuestion;
  status: 'assessed' | 'skipped';
  submittedAnswer?: string;
  feedback?: QuestionAssessmentFeedback;
  skippedNotice?: string;
  illustrativeStrongAnswer?: string;
  hintsUsed: string[];
}

export interface PendingQuestionReview {
  record: CompletedQuestionRecord;
  nextQuestion?: InterviewQuestion;
  transitionNote?: string | null;
  isFinalQuestion: boolean;
}

export interface OutcomeCounts {
  assessed: number;
  skipped: number;
  unanswered: number;
  notPresented: number;
  totalLength: SessionLength;
}

export interface AssessedQuestionSummary {
  questionNumber: number;
  category: QuestionCategory;
  difficulty: DifficultyLevel;
  topic: string;
  rating: AssessmentRating;
  correctPart: string;
  strengths: string[];
  missingLinkOrImprovementSummary: string;
  areasForImprovement: string[];
  practiceAction: string;
}

export interface SessionSummaryData {
  isPartialSession: boolean;
  generationSource?: 'ai' | 'compiled_assessments' | 'insufficient_evidence';
  compilationNotice?: string;
  counts: OutcomeCounts;
  sessionOverview: string;
  demonstratedStrengths: string[];
  identifiedKnowledgeGaps: string[];
  recommendedStudyPriorities: string[];
  educationalDisclaimer: string;
}

export interface StartInterviewResponse {
  question: InterviewQuestion;
  history: ConversationTurn[];
}

export interface AnswerInterviewResponse {
  outcomeType: 'ASSESSED' | 'CLARIFICATION_NEEDED';
  clarificationMessage?: string;
  feedback?: QuestionAssessmentFeedback;
  nextQuestion?: InterviewQuestion;
  history: ConversationTurn[];
}

export interface HintInterviewResponse {
  hintText: string;
  history: ConversationTurn[];
}

export interface SkipInterviewResponse {
  skippedNotice: string;
  illustrativeStrongAnswer: string;
  nextQuestion?: InterviewQuestion;
  history: ConversationTurn[];
}

export interface SummaryInterviewResponse {
  summary: SessionSummaryData;
  history?: ConversationTurn[];
}

export interface HealthProbeResponse {
  status: 'ok';
  geminiConfigured: boolean;
  serviceStatus: 'available' | 'unavailable' | 'unconfigured';
  primaryModel: string;
  fallbackModel: string;
  latencyMs?: number;
  message?: string;
}

