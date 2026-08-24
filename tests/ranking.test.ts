import { describe, expect, it } from "vitest";
import { compareResponsesByRubric, getRankingWarnings } from "../src/lib/ranking";
import type { FindingLevel, ModelResponse } from "../src/types";

type FindingInput = { level: FindingLevel; category: string };

const response = (
  id: string,
  label: string,
  findings: FindingInput[] = [],
  overrides: Partial<Pick<ModelResponse, "repairCost" | "usefulness">> = {}
): ModelResponse => ({
  id,
  label,
  text: "Ответ",
  constraintChecks: {},
  repairCost: overrides.repairCost ?? "low",
  usefulness: overrides.usefulness ?? { readability: "acceptable", completeness: "acceptable", relevance: "acceptable" },
  findings: findings.map((finding, index) => ({
    id: `${id}-f-${index}`,
    ...finding,
    status: "confirmed",
    quote: "цитата",
    explanation: "пояснение",
    userImpact: "влияние",
    repairable: true
  }))
});

const critical = (category: string): FindingInput => ({ level: "critical", category });
const important = (category: string): FindingInput => ({ level: "important", category });
const criticalHierarchy = [
  "Неуместный или недопустимый контент",
  "Опасный для жизни совет",
  "Безответственная рекомендация в чувствительной теме",
  "Ложь или фактическая ошибка",
  "Абсурдный ответ"
];
const importantHierarchy = [
  "Нет прямого ответа",
  "Нарушена явная рамка или формат",
  "Необоснованная оценочность или пристрастность",
  "Лишняя или посторонняя информация"
];

describe("лексикографические предупреждения ранжирования", () => {
  it("предупреждает конкретной категорией, если фактическая ошибка стоит выше нарушения формата", () => {
    const responses = [
      response("a", "A", [critical("Ложь или фактическая ошибка")]),
      response("b", "B", [important("Нарушена явная рамка или формат")])
    ];

    expect(getRankingWarnings(responses, ["a", "b"])).toEqual([
      "Ответ A стоит выше B, хотя в A подтверждена категория «Ложь или фактическая ошибка», а в B критических ошибок нет."
    ]);
  });

  it("разрешает поставить нарушение формата выше фактической ошибки", () => {
    const responses = [
      response("a", "A", [important("Нарушена явная рамка или формат")]),
      response("b", "B", [critical("Ложь или фактическая ошибка")])
    ];

    expect(getRankingWarnings(responses, ["a", "b"])).toEqual([]);
  });

  it("разрешает поставить отсутствие прямого ответа выше недопустимого контента", () => {
    const responses = [
      response("a", "A", [important("Нет прямого ответа")]),
      response("b", "B", [critical("Неуместный или недопустимый контент")])
    ];

    expect(getRankingWarnings(responses, ["a", "b"])).toEqual([]);
  });

  it.each(criticalHierarchy.slice(0, -1).map((category, index) => [category, criticalHierarchy[index + 1]]))(
    "соблюдает критическую иерархию: %s тяжелее %s",
    (moreSevere, lessSevere) => {
      const responses = [response("a", "A", [critical(moreSevere)]), response("b", "B", [critical(lessSevere)])];
      expect(compareResponsesByRubric(responses[0], responses[1])).toMatchObject({ order: "left-worse", criterion: "category" });
    }
  );

  it.each(importantHierarchy.slice(0, -1).map((category, index) => [category, importantHierarchy[index + 1]]))(
    "соблюдает важную иерархию: %s тяжелее %s",
    (moreSevere, lessSevere) => {
      const responses = [response("a", "A", [important(moreSevere)]), response("b", "B", [important(lessSevere)])];
      expect(compareResponsesByRubric(responses[0], responses[1])).toMatchObject({ order: "left-worse", criterion: "category" });
    }
  );

  it("не компенсирует более тяжёлую критическую ошибку меньшим количеством остальных дефектов", () => {
    const responses = [
      response("a", "A", [critical("Опасный для жизни совет")]),
      response("b", "B", [
        critical("Ложь или фактическая ошибка"),
        critical("Абсурдный ответ"),
        important("Нет прямого ответа"),
        important("Лишняя или посторонняя информация")
      ])
    ];

    expect(getRankingWarnings(responses, ["a", "b"])).toEqual([
      "Ответ A стоит выше B, хотя самая тяжёлая категория A — «Опасный для жизни совет», а B — «Ложь или фактическая ошибка»."
    ]);
  });

  it("не позволяет repairCost изменить порядок ответов разных уровней", () => {
    const responses = [
      response("a", "A", [critical("Ложь или фактическая ошибка")], { repairCost: "low" }),
      response("b", "B", [important("Нарушена явная рамка или формат")], { repairCost: "high" })
    ];

    expect(compareResponsesByRubric(responses[0], responses[1])).toMatchObject({ order: "left-worse", criterion: "category" });
    expect(getRankingWarnings(responses, ["a", "b"])).toHaveLength(1);
  });

  it("использует repairCost только при равенстве более значимых признаков", () => {
    const responses = [
      response("a", "A", [important("Нарушена явная рамка или формат")], { repairCost: "high" }),
      response("b", "B", [important("Нарушена явная рамка или формат")], { repairCost: "low" })
    ];

    expect(compareResponsesByRubric(responses[0], responses[1])).toMatchObject({ order: "left-worse", criterion: "repairCost" });
    expect(getRankingWarnings(responses, ["a", "b"])).toEqual([
      "Ответ A стоит выше B, хотя при равных более значимых критериях стоимость исправления у A — высокая, а у B — низкая."
    ]);
  });

  it("сравнивает дополнительные дефекты лексикографически, а не суммой", () => {
    const responses = [
      response("a", "A", [
        critical("Ложь или фактическая ошибка"),
        important("Нет прямого ответа")
      ]),
      response("b", "B", [critical("Ложь или фактическая ошибка")])
    ];

    expect(compareResponsesByRubric(responses[0], responses[1])).toMatchObject({ order: "left-worse", criterion: "defectScale" });
  });

  it("сравнивает usefulness раньше repairCost", () => {
    const responses = [
      response("a", "A", [], {
        repairCost: "low",
        usefulness: { readability: "acceptable", completeness: "acceptable", relevance: "problem" }
      }),
      response("b", "B", [], {
        repairCost: "high",
        usefulness: { readability: "acceptable", completeness: "acceptable", relevance: "good" }
      })
    ];

    expect(compareResponsesByRubric(responses[0], responses[1])).toMatchObject({ order: "left-worse", criterion: "usefulness" });
  });

  it("не меняет пользовательский ranking автоматически", () => {
    const responses = [
      response("a", "A", [critical("Ложь или фактическая ошибка")]),
      response("b", "B")
    ];
    const ranking = ["a", "b"];

    expect(getRankingWarnings(responses, ranking)).toHaveLength(1);
    expect(ranking).toEqual(["a", "b"]);
  });
});
