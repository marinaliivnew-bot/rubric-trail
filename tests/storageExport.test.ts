import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAssessment } from "../src/data";
import { toMarkdown } from "../src/lib/export";
import { loadAssessments, saveAssessment, STORAGE_KEY } from "../src/lib/storage";

const memory = new Map<string, string>();
const localStorageMock = {
  getItem: vi.fn((key: string) => memory.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => { memory.set(key, value); }),
  removeItem: vi.fn((key: string) => { memory.delete(key); }),
  clear: vi.fn(() => memory.clear()),
  key: vi.fn(() => null),
  get length() { return memory.size; }
};

vi.stubGlobal("localStorage", localStorageMock);
vi.stubGlobal("crypto", { randomUUID: () => "00000000-0000-4000-8000-000000000001" });

describe("local storage and export", () => {
  beforeEach(() => { memory.clear(); vi.clearAllMocks(); });

  it("не ломает приложение на повреждённой записи", () => {
    memory.set(STORAGE_KEY, "{not-json");
    expect(loadAssessments()).toEqual([]);
  });

  it("сохраняет и восстанавливает оценку", () => {
    const assessment = createAssessment("manual-interview", "single");
    assessment.title = "Проверка";
    saveAssessment(assessment);
    expect(loadAssessments()).toHaveLength(1);
    expect(loadAssessments()[0].title).toBe("Проверка");
  });

  it("читает оценки из прежнего ключа после переименования", () => {
    const assessment = createAssessment("manual-interview", "single");
    assessment.title = "Сохранённая оценка";
    memory.set("evalflow.assessments.v1", JSON.stringify([assessment]));
    expect(loadAssessments()[0].title).toBe("Сохранённая оценка");
  });

  it("мигрирует оценку прежней схемы с безопасными значениями по умолчанию", () => {
    const legacy = createAssessment("work", "single") as unknown as Record<string, unknown>;
    legacy.schemaVersion = 1;
    delete legacy.workflow;
    memory.set("evalflow.assessments.v1", JSON.stringify([legacy]));

    const migrated = loadAssessments()[0];
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.workflow).toMatchObject({
      detailLevel: "full",
      goalNotApplicable: false,
      factCheckNotApplicable: false,
      defectsReviewedResponseIds: []
    });
  });

  it("экспортирует решение, фактчек, авторство и формальные метрики", () => {
    const assessment = createAssessment("work", "fact-check");
    assessment.title = "Доказательная оценка";
    assessment.prompt = "Проверьте тезис";
    assessment.decision.final = "Тезис опровергнут";
    assessment.decision.confirmedByHuman = true;
    const markdown = toMarkdown(assessment);
    expect(markdown).toContain("# Доказательная оценка");
    expect(markdown).toContain("Фактчекинг");
    expect(markdown).toContain("formal check");
    expect(markdown).toContain("human");
    expect(markdown).not.toContain("Суммарный балл");
  });
});
