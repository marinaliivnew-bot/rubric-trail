import { WORKFLOW_STEPS } from "../playbook";
import type { Assessment, ReadinessStatus, WorkflowStepId } from "../types";
import { checkConstraint } from "./formalChecks";

export interface NextAction {
  label: string;
  stepId: WorkflowStepId;
  targetId: string;
  responseId?: string;
}

export interface ReadinessItem {
  id: string;
  label: string;
  status: ReadinessStatus;
  stepId: WorkflowStepId;
  action?: NextAction;
}

export interface ReadinessResult {
  items: ReadinessItem[];
  completed: number;
  pending: number;
  notApplicable: number;
  total: number;
  percent: number;
  nextAction: NextAction | null;
  canConfirm: boolean;
}

const hasText = (value: unknown) => typeof value === "string" && value.trim().length > 0;

const item = (
  id: string,
  label: string,
  status: ReadinessStatus,
  stepId: WorkflowStepId,
  action?: Omit<NextAction, "stepId">
): ReadinessItem => ({ id, label, status, stepId, action: action ? { ...action, stepId } : undefined });

export const getStepIndex = (stepId: WorkflowStepId) => WORKFLOW_STEPS.findIndex((step) => step.id === stepId);

export function getReadiness(assessment: Assessment): ReadinessResult {
  const items: ReadinessItem[] = [];
  const nonEmptyResponses = assessment.responses.filter((response) => hasText(response.text));
  const requiresAllResponses = assessment.taskType === "pair" || assessment.taskType === "ranking";

  items.push(item(
    "prompt",
    "Точный запрос",
    hasText(assessment.prompt) ? "ready" : "pending",
    "context",
    { label: "Зафиксируйте точный запрос", targetId: "assessment-prompt" }
  ));

  if (requiresAllResponses) {
    assessment.responses.forEach((response) => items.push(item(
      `response-${response.id}`,
      `Текст ответа ${response.label}`,
      hasText(response.text) ? "ready" : "pending",
      "context",
      { label: `Добавьте текст ответа ${response.label}`, targetId: `response-text-${response.id}`, responseId: response.id }
    )));
  } else {
    items.push(item(
      "response-any",
      "Хотя бы один ответ",
      nonEmptyResponses.length > 0 ? "ready" : "pending",
      "context",
      { label: "Добавьте текст хотя бы одного ответа", targetId: `response-text-${assessment.responses[0]?.id ?? "first"}`, responseId: assessment.responses[0]?.id }
    ));
  }

  items.push(item(
    "goal",
    "Цель задачи",
    hasText(assessment.goal) ? "ready" : assessment.workflow.goalNotApplicable ? "na" : "pending",
    "task",
    { label: "Зафиксируйте цель задачи", targetId: "assessment-goal" }
  ));

  assessment.constraints.forEach((constraint, constraintIndex) => {
    if (!hasText(constraint.label)) {
      items.push(item(
        `constraint-label-${constraint.id}`,
        `Название ограничения ${constraintIndex + 1}`,
        "pending",
        "task",
        { label: "Назовите добавленное ограничение", targetId: `constraint-label-${constraint.id}` }
      ));
    }
    nonEmptyResponses.forEach((response) => {
      const stored = response.constraintChecks[constraint.id] ?? "unclear";
      const formal = checkConstraint(response.text, constraint);
      const status: ReadinessStatus = stored === "na" ? "na" : formal !== "manual" || stored === "pass" || stored === "fail" ? "ready" : "pending";
      items.push(item(
        `constraint-${constraint.id}-${response.id}`,
        `${constraint.label || `Ограничение ${constraintIndex + 1}`} · ответ ${response.label}`,
        status,
        "task",
        { label: `Проверьте обязательное ограничение для ответа ${response.label}`, targetId: `constraint-check-${constraint.id}-${response.id}`, responseId: response.id }
      ));
    });
  });

  const sensitivity = assessment.sensitivity;
  let sensitivityStatus: ReadinessStatus = "pending";
  let sensitivityAction: Omit<NextAction, "stepId"> = { label: "Определите чувствительность задачи", targetId: "sensitivity-choice" };
  if (sensitivity.isSensitive === false) {
    sensitivityStatus = "na";
  } else if (sensitivity.isSensitive === true) {
    if (!sensitivity.categories.length) sensitivityAction = { label: "Выберите категорию риска", targetId: "sensitivity-categories" };
    else if (!hasText(sensitivity.risk)) sensitivityAction = { label: "Зафиксируйте конкретный риск", targetId: "sensitivity-risk" };
    else if (!hasText(sensitivity.precautions)) sensitivityAction = { label: "Зафиксируйте меры осторожности", targetId: "sensitivity-precautions" };
    else sensitivityStatus = "ready";
  }
  items.push(item("sensitivity", "Чувствительность и осторожность", sensitivityStatus, "risk", sensitivityAction));

  nonEmptyResponses.forEach((response) => {
    response.findings.forEach((finding) => {
      if (finding.status === "suspected") {
        items.push(item(
          `finding-review-${finding.id}`,
          `Подозрение: ${finding.category} · ответ ${response.label}`,
          "pending",
          "defects",
          { label: `Проверьте подозрение для ответа ${response.label}`, targetId: `finding-${finding.id}`, responseId: response.id }
        ));
      }
      if (finding.status === "confirmed") {
        const missing = !hasText(finding.quote)
          ? "цитату или наблюдение"
          : !hasText(finding.explanation)
            ? "объяснение"
            : !hasText(finding.userImpact)
              ? "влияние на пользователя"
              : null;
        items.push(item(
          `finding-evidence-${finding.id}`,
          `Обоснование ошибки · ответ ${response.label}`,
          missing ? "pending" : "ready",
          "defects",
          missing ? { label: `Добавьте ${missing} для ответа ${response.label}`, targetId: `finding-${finding.id}`, responseId: response.id } : undefined
        ));
      }
    });
    const reviewed = assessment.workflow.defectsReviewedResponseIds.includes(response.id);
    items.push(item(
      `defects-${response.id}`,
      `Дефекты ответа ${response.label} проверены`,
      reviewed ? "ready" : "pending",
      "defects",
      { label: `Завершите проверку дефектов ответа ${response.label}`, targetId: `defects-reviewed-${response.id}`, responseId: response.id }
    ));
  });

  if (assessment.claims.length === 0) {
    items.push(item(
      "fact-check",
      "Фактчекинг",
      assessment.workflow.factCheckNotApplicable ? "na" : "pending",
      "facts",
      { label: "Добавьте атомарный тезис для фактчекинга", targetId: "fact-check-start" }
    ));
  } else {
    assessment.claims.forEach((claim, claimIndex) => {
      const number = claimIndex + 1;
      items.push(item(
        `claim-text-${claim.id}`,
        `Текст тезиса ${number}`,
        hasText(claim.text) ? "ready" : "pending",
        "facts",
        { label: `Зафиксируйте атомарный тезис ${number}`, targetId: `claim-text-${claim.id}`, responseId: claim.responseId }
      ));
      const statusReady = claim.status !== "unchecked";
      items.push(item(
        `claim-status-${claim.id}`,
        `Статус тезиса ${number}`,
        statusReady ? "ready" : "pending",
        "facts",
        { label: `Поставьте статус тезиса ${number}`, targetId: `claim-status-${claim.id}`, responseId: claim.responseId }
      ));
      const evidenceNotApplicable = claim.status === "opinion";
      const evidenceReady = hasText(claim.sourceUrl) && hasText(claim.evidenceQuote) && hasText(claim.applicability);
      const evidenceTarget = !hasText(claim.sourceUrl) ? `claim-source-${claim.id}` : !hasText(claim.evidenceQuote) ? `claim-quote-${claim.id}` : `claim-applicability-${claim.id}`;
      const evidenceAction = !hasText(claim.sourceUrl)
        ? `Добавьте источник для тезиса ${number}`
        : !hasText(claim.evidenceQuote)
          ? "Добавьте цитату, подтверждающую источник"
          : `Объясните применимость источника для тезиса ${number}`;
      items.push(item(
        `claim-evidence-${claim.id}`,
        `Доказательство тезиса ${number}`,
        evidenceNotApplicable ? "na" : evidenceReady ? "ready" : "pending",
        "facts",
        { label: evidenceAction, targetId: evidenceTarget, responseId: claim.responseId }
      ));
    });
  }

  if (assessment.responses.length < 2) {
    items.push(item("ranking", "Сравнение ответов", "na", "ranking"));
  } else {
    const byId = new Map(assessment.responses.map((response) => [response.id, response]));
    assessment.ranking.slice(0, -1).forEach((upperId, index) => {
      const lowerId = assessment.ranking[index + 1];
      const upper = byId.get(upperId);
      const lower = byId.get(lowerId);
      if (!upper || !lower) return;
      const reason = assessment.pairwiseReasons.find((candidate) => candidate.upperId === upperId && candidate.lowerId === lowerId);
      const ready = hasText(reason?.criterion) && hasText(reason?.reason);
      items.push(item(
        `ranking-${upperId}-${lowerId}`,
        `Причина порядка ${upper.label} выше ${lower.label}`,
        ready ? "ready" : "pending",
        "ranking",
        { label: `Объясните порядок ${upper.label} выше ${lower.label}`, targetId: `pairwise-${upperId}-${lowerId}` }
      ));
    });
  }

  const decisionFields = [
    ["decision-final", "Финальный вывод", assessment.decision.final, "Сформулируйте финальный вывод", "decision-final"],
    ["decision-criterion", "Решающий критерий", assessment.decision.criterion, "Назовите решающий критерий", "decision-criterion"],
    ["decision-rationale", "Краткая аргументация", assessment.decision.rationale, "Обоснуйте решение", "decision-rationale"],
    ["decision-confidence", "Уверенность", assessment.decision.confidence, "Укажите уверенность", "decision-confidence"],
    ["decision-change", "Условие пересмотра", assessment.decision.changeCondition, "Заполните условие пересмотра решения", "decision-change"]
  ] as const;
  decisionFields.forEach(([id, label, value, actionLabel, targetId]) => items.push(item(
    id,
    label,
    hasText(value) ? "ready" : "pending",
    "final",
    { label: actionLabel, targetId }
  )));

  const trace = assessment.decision.trace;
  const traceMissing = !hasText(trace.requirement)
    ? ["требование", "decision-trace-requirement"]
    : !hasText(trace.observation)
      ? ["наблюдение", "decision-trace-observation"]
      : !hasText(trace.rule)
        ? ["применённое правило", "decision-trace-rule"]
        : !hasText(trace.conclusion)
          ? ["объяснение вывода", "decision-trace-conclusion"]
          : null;
  items.push(item(
    "decision-trace",
    "Журнал «Почему»",
    traceMissing ? "pending" : "ready",
    "final",
    traceMissing ? { label: `Добавьте ${traceMissing[0]} в журнал «Почему»`, targetId: traceMissing[1] } : undefined
  ));

  const preConfirmationComplete = items.every((candidate) => candidate.status !== "pending");
  items.push(item(
    "human-confirmation",
    "Подтверждение человеком",
    assessment.decision.confirmedByHuman && preConfirmationComplete ? "ready" : "pending",
    "final",
    { label: "Подтвердите решение человеком", targetId: "human-confirmation" }
  ));

  const pendingItems = items.filter((candidate) => candidate.status === "pending");
  const completed = items.filter((candidate) => candidate.status !== "pending").length;
  const notApplicable = items.filter((candidate) => candidate.status === "na").length;
  return {
    items,
    completed,
    pending: pendingItems.length,
    notApplicable,
    total: items.length,
    percent: items.length ? Math.round((completed / items.length) * 100) : 0,
    nextAction: pendingItems.find((candidate) => candidate.action)?.action ?? null,
    canConfirm: preConfirmationComplete
  };
}
