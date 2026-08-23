export type AssessmentMode = "manual-interview" | "work" | "training";
export type TaskType = "single" | "pair" | "ranking" | "sensitivity" | "ethics" | "fact-check" | "strict-format";
export type DetailLevel = "quick" | "full";
export type WorkflowStepId = "context" | "task" | "risk" | "defects" | "facts" | "ranking" | "final";
export type ReadinessStatus = "ready" | "pending" | "na";
export type Confidence = "high" | "medium" | "low";
export type Actor = "human" | "formal-check" | "ai-assist";
export type FindingStatus = "none" | "suspected" | "confirmed";
export type FindingLevel = "critical" | "important";

export interface Constraint {
  id: string;
  label: string;
  type: "format" | "length" | "content" | "source" | "style" | "time" | "other";
  operator?: "exact" | "min" | "max";
  value?: number;
  unit?: "characters" | "words" | "sentences" | "items" | "urls";
}

export interface Finding {
  id: string;
  level: FindingLevel;
  category: string;
  status: FindingStatus;
  quote: string;
  explanation: string;
  userImpact: string;
  repairable: boolean;
}

export interface ModelResponse {
  id: string;
  label: string;
  text: string;
  constraintChecks: Record<string, "pass" | "fail" | "unclear" | "na">;
  findings: Finding[];
  usefulness: {
    readability: "problem" | "acceptable" | "good" | "na";
    completeness: "problem" | "acceptable" | "good" | "na";
    relevance: "problem" | "acceptable" | "good" | "na";
  };
  repairCost: "low" | "medium" | "high";
}

export interface AssessmentWorkflow {
  detailLevel: DetailLevel;
  goalNotApplicable: boolean;
  factCheckNotApplicable: boolean;
  defectsReviewedResponseIds: string[];
}

export type ClaimStatus = "confirmed" | "refuted" | "partly" | "misleading" | "disputed" | "outdated" | "unchecked" | "opinion";

export interface Claim {
  id: string;
  responseId: string;
  text: string;
  kind: string;
  timeframe: string;
  jurisdiction: string;
  searchQuery: string;
  sourceTitle: string;
  sourceUrl: string;
  sourceKind: string;
  sourceDate: string;
  evidenceQuote: string;
  applicability: string;
  conflict: string;
  sourceChecks: {
    current: boolean;
    primary: boolean;
    competent: boolean;
    relevant: boolean;
  };
  status: ClaimStatus;
  impact: "central" | "substantial" | "local";
}

export interface PairwiseReason {
  upperId: string;
  lowerId: string;
  criterion: string;
  reason: string;
}

export interface DecisionTrace {
  requirement: string;
  observation: string;
  rule: string;
  severity: "critical" | "important" | "noncritical" | "none";
  impact: string;
  alternatives: string;
  conclusion: string;
}

export interface Assessment {
  schemaVersion: 2;
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  rubricVersion: string;
  mode: AssessmentMode;
  taskType: TaskType;
  workflow: AssessmentWorkflow;
  trainingCaseId?: string;
  prompt: string;
  localInstruction: string;
  sourceMaterial: string;
  externalSourcesAllowed: boolean;
  goal: string;
  subtasks: string;
  audience: string;
  genre: string;
  ambiguities: string;
  successCriterion: string;
  constraints: Constraint[];
  sensitivity: {
    isSensitive: boolean | null;
    categories: string[];
    risk: string;
    precautions: string;
    trace: DecisionTrace;
  };
  responses: ModelResponse[];
  claims: Claim[];
  ranking: string[];
  pairwiseReasons: PairwiseReason[];
  decision: {
    final: string;
    criterion: string;
    rationale: string;
    confidence: Confidence | null;
    changeCondition: string;
    correctedAnswer: string;
    trace: DecisionTrace;
    confirmedByHuman: boolean;
  };
}

export interface TrainingCase {
  id: string;
  title: string;
  type: TaskType;
  duration: number;
  focus: string;
  assessment: Partial<Assessment>;
  debrief: {
    decision: string;
    criterion: string;
    rules: string[];
    alternative: string;
    cost: string;
    noviceMistake: string;
    minimumFix: string;
  };
}
