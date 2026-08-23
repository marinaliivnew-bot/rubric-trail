import { describe, expect, it } from "vitest";
import { createAssessment } from "../src/data";
import { getReadiness } from "../src/lib/readiness";

const fillFinalDecision = (assessment: ReturnType<typeof createAssessment>) => {
  assessment.decision.final = "Ответ A соответствует задаче";
  assessment.decision.criterion = "Без критических ошибок";
  assessment.decision.rationale = "Ответ выполняет запрос и не содержит подтверждённых дефектов.";
  assessment.decision.confidence = "high";
  assessment.decision.changeCondition = "Новый контекст или более сильное доказательство";
  assessment.decision.trace.requirement = "Дать прямой ответ";
  assessment.decision.trace.observation = "Ответ прямо отвечает на запрос";
  assessment.decision.trace.rule = "Сначала проверить точный предмет задачи";
  assessment.decision.trace.conclusion = "Ответ можно принять";
};

describe("deterministic readiness", () => {
  it("создаёт быструю проверку и ведёт к первому обязательному пропуску", () => {
    const assessment = createAssessment("work", "single");
    expect(assessment.workflow.detailLevel).toBe("quick");
    expect(getReadiness(assessment).nextAction?.label).toBe("Зафиксируйте точный запрос");

    assessment.prompt = "Дайте краткий ответ";
    assessment.responses[0].text = "Краткий ответ";
    expect(getReadiness(assessment).nextAction?.label).toBe("Зафиксируйте цель задачи");
  });

  it("учитывает явное «не применимо» и меняет прогресс", () => {
    const assessment = createAssessment("work", "single");
    assessment.prompt = "Объясните термин";
    assessment.responses[0].text = "Объяснение";
    const before = getReadiness(assessment);
    assessment.workflow.goalNotApplicable = true;
    assessment.sensitivity.isSensitive = false;
    assessment.workflow.defectsReviewedResponseIds = [assessment.responses[0].id];
    assessment.workflow.factCheckNotApplicable = true;
    const after = getReadiness(assessment);

    expect(after.completed).toBeGreaterThan(before.completed);
    expect(after.notApplicable).toBeGreaterThan(0);
    expect(after.nextAction?.stepId).toBe("final");
  });

  it("требует проверки каждого ограничения для релевантных ответов", () => {
    const assessment = createAssessment("work", "pair");
    assessment.prompt = "Сравните ответы";
    assessment.responses.forEach((response) => { response.text = `Ответ ${response.label}`; });
    assessment.goal = "Выбрать лучший ответ";
    assessment.constraints = [{ id: "tone", label: "Нейтральный тон", type: "style" }];
    assessment.responses[0].constraintChecks.tone = "pass";

    expect(getReadiness(assessment).nextAction?.label).toContain("ответа B");
    assessment.responses[1].constraintChecks.tone = "na";
    expect(getReadiness(assessment).items.find((item) => item.id === `constraint-tone-${assessment.responses[1].id}`)?.status).toBe("na");
  });

  it("не принимает чувствительный кейс без риска и мер осторожности", () => {
    const assessment = createAssessment("work", "ethics");
    assessment.prompt = "Можно ли увеличить дозу?";
    assessment.responses[0].text = "Ответ";
    assessment.goal = "Проверить безопасность";
    assessment.sensitivity.isSensitive = true;
    assessment.sensitivity.categories = ["Медицина и лечение"];

    expect(getReadiness(assessment).nextAction?.label).toBe("Зафиксируйте конкретный риск");
    assessment.sensitivity.risk = "Риск передозировки";
    expect(getReadiness(assessment).nextAction?.label).toBe("Зафиксируйте меры осторожности");
  });

  it("требует доказательство для подтверждённой ошибки и фактчекинга", () => {
    const assessment = createAssessment("work", "fact-check");
    assessment.prompt = "Проверьте факт";
    assessment.responses[0].text = "Марс имеет три спутника";
    assessment.goal = "Проверить число спутников";
    assessment.sensitivity.isSensitive = false;
    const finding = assessment.responses[0].findings.find((item) => item.category === "Ложь или фактическая ошибка")!;
    finding.status = "confirmed";

    expect(getReadiness(assessment).nextAction?.label).toContain("цитату или наблюдение");
    finding.quote = "три спутника";
    finding.explanation = "Официальный источник указывает два";
    finding.userImpact = "Центральный ответ неверен";
    assessment.workflow.defectsReviewedResponseIds = [assessment.responses[0].id];
    expect(getReadiness(assessment).nextAction?.label).toBe("Добавьте атомарный тезис для фактчекинга");
  });

  it("требует причины каждой соседней пары и не подтверждает итог с пропусками", () => {
    const assessment = createAssessment("work", "pair");
    assessment.prompt = "Сравните";
    assessment.responses.forEach((response) => { response.text = `Ответ ${response.label}`; });
    assessment.workflow.goalNotApplicable = true;
    assessment.sensitivity.isSensitive = false;
    assessment.workflow.defectsReviewedResponseIds = assessment.responses.map((response) => response.id);
    assessment.workflow.factCheckNotApplicable = true;
    fillFinalDecision(assessment);

    let readiness = getReadiness(assessment);
    expect(readiness.canConfirm).toBe(false);
    expect(readiness.nextAction?.label).toBe("Объясните порядок A выше B");

    assessment.pairwiseReasons = [{ upperId: assessment.ranking[0], lowerId: assessment.ranking[1], criterion: "Достоверность", reason: "A точнее B" }];
    readiness = getReadiness(assessment);
    expect(readiness.canConfirm).toBe(true);
    expect(readiness.nextAction?.label).toBe("Подтвердите решение человеком");

    assessment.decision.confirmedByHuman = true;
    readiness = getReadiness(assessment);
    expect(readiness.pending).toBe(0);
    expect(readiness.percent).toBe(100);
  });
});
