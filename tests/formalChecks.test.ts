import { describe, expect, it } from "vitest";
import { checkConstraint, getFormalMetrics } from "../src/lib/formalChecks";
import type { Constraint } from "../src/types";

describe("formal checks", () => {
  const text = "Вводная строка\n1. Первый шаг.\n2. Второй шаг!\n3. Третий шаг?\nФинальная строка";

  it("считает метрики и не принимает номера списка за предложения", () => {
    const metrics = getFormalMetrics(text);
    expect(metrics.listItems).toBe(3);
    expect(metrics.sentences).toBe(3);
    expect(metrics.textBeforeList).toBe(true);
    expect(metrics.textAfterList).toBe(true);
    expect(metrics.hasList).toBe(true);
  });

  it("считает URL, слова, абзацы и символы", () => {
    const metrics = getFormalMetrics("Один абзац: https://example.org\n\nВторой абзац.");
    expect(metrics.urls).toBe(1);
    expect(metrics.paragraphs).toBe(2);
    expect(metrics.words).toBe(5);
    expect(metrics.characters).toBeGreaterThan(metrics.charactersNoSpaces);
  });

  it("проверяет exact, min и max без смыслового вердикта", () => {
    const exact: Constraint = { id: "1", label: "3 пункта", type: "format", operator: "exact", value: 3, unit: "items" };
    const min: Constraint = { id: "2", label: "минимум 4 слова", type: "length", operator: "min", value: 4, unit: "words" };
    const max: Constraint = { id: "3", label: "до 100 знаков", type: "length", operator: "max", value: 100, unit: "characters" };
    expect(checkConstraint(text, exact)).toBe("pass");
    expect(checkConstraint(text, min)).toBe("pass");
    expect(checkConstraint(text, max)).toBe("pass");
    expect(checkConstraint(text, { id: "4", label: "смысл", type: "content" })).toBe("manual");
  });
});
