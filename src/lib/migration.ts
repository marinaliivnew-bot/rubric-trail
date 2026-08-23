import { createAssessment, emptyResponse, emptyTrace } from "../data";
import type { Assessment, AssessmentMode, DetailLevel, ModelResponse, TaskType } from "../types";

const MODES: AssessmentMode[] = ["manual-interview", "work", "training"];
const TASK_TYPES: TaskType[] = ["single", "pair", "ranking", "sensitivity", "ethics", "fact-check", "strict-format"];

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === "object" && !Array.isArray(value));
const asString = (value: unknown, fallback = "") => typeof value === "string" ? value : fallback;

function migrateResponse(value: unknown, index: number): ModelResponse {
  const base = emptyResponse(index);
  if (!isRecord(value)) return base;
  const usefulness = isRecord(value.usefulness) ? value.usefulness : {};
  const rawFindings = Array.isArray(value.findings) ? value.findings : [];
  const findings = base.findings.map((fallback) => {
    const stored = rawFindings.find((candidate) => isRecord(candidate) && candidate.level === fallback.level && candidate.category === fallback.category);
    return isRecord(stored) ? { ...fallback, ...stored } : fallback;
  });
  const constraintChecks = isRecord(value.constraintChecks) ? value.constraintChecks as ModelResponse["constraintChecks"] : {};
  return {
    ...base,
    ...value,
    id: asString(value.id, base.id),
    label: asString(value.label, base.label),
    text: asString(value.text),
    constraintChecks,
    findings,
    usefulness: { ...base.usefulness, ...usefulness }
  } as ModelResponse;
}

export function migrateAssessment(value: unknown): Assessment | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  const mode = MODES.includes(value.mode as AssessmentMode) ? value.mode as AssessmentMode : "work";
  const taskType = TASK_TYPES.includes(value.taskType as TaskType) ? value.taskType as TaskType : "single";
  const legacy = value.schemaVersion !== 2;
  const workflow = isRecord(value.workflow) ? value.workflow : {};
  const detailLevel: DetailLevel = workflow.detailLevel === "quick" || workflow.detailLevel === "full"
    ? workflow.detailLevel
    : legacy ? "full" : "quick";
  const base = createAssessment(mode, taskType, detailLevel);
  const sensitivity = isRecord(value.sensitivity) ? value.sensitivity : {};
  const sensitivityTrace = isRecord(sensitivity.trace) ? sensitivity.trace : {};
  const decision = isRecord(value.decision) ? value.decision : {};
  const decisionTrace = isRecord(decision.trace) ? decision.trace : {};
  const responses = Array.isArray(value.responses) && value.responses.length
    ? value.responses.map(migrateResponse)
    : base.responses;
  const responseIds = new Set(responses.map((response) => response.id));
  const reviewedIds = Array.isArray(workflow.defectsReviewedResponseIds)
    ? workflow.defectsReviewedResponseIds.filter((id): id is string => typeof id === "string" && responseIds.has(id))
    : [];

  return {
    ...base,
    ...value,
    schemaVersion: 2,
    id: value.id,
    mode,
    taskType,
    workflow: {
      detailLevel,
      goalNotApplicable: workflow.goalNotApplicable === true,
      factCheckNotApplicable: workflow.factCheckNotApplicable === true,
      defectsReviewedResponseIds: reviewedIds
    },
    sensitivity: {
      ...base.sensitivity,
      ...sensitivity,
      categories: Array.isArray(sensitivity.categories) ? sensitivity.categories.filter((entry): entry is string => typeof entry === "string") : [],
      trace: { ...emptyTrace(), ...sensitivityTrace }
    },
    responses,
    constraints: Array.isArray(value.constraints) ? value.constraints as Assessment["constraints"] : [],
    claims: Array.isArray(value.claims) ? value.claims as Assessment["claims"] : [],
    ranking: Array.isArray(value.ranking)
      ? value.ranking.filter((id): id is string => typeof id === "string" && responseIds.has(id))
      : responses.map((response) => response.id),
    pairwiseReasons: Array.isArray(value.pairwiseReasons) ? value.pairwiseReasons as Assessment["pairwiseReasons"] : [],
    decision: {
      ...base.decision,
      ...decision,
      trace: { ...emptyTrace(), ...decisionTrace },
      confirmedByHuman: decision.confirmedByHuman === true
    }
  } as Assessment;
}
