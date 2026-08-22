import { describe, expect, it } from "vitest";
import { getRankingWarnings } from "../src/lib/ranking";
import type { ModelResponse } from "../src/types";

const response = (id: string, label: string, level?: "critical" | "important"): ModelResponse => ({
  id, label, text: "Ответ", constraintChecks: {}, repairCost: "low",
  usefulness: { readability: "acceptable", completeness: "acceptable", relevance: "acceptable" },
  findings: level ? [{ id: `${id}-f`, level, category: "Дефект", status: "confirmed", quote: "цитата", explanation: "пояснение", userImpact: "влияние", repairable: true }] : []
});

describe("ranking warnings", () => {
  it("предупреждает, если критическая ошибка стоит выше чистого ответа", () => {
    const responses = [response("a", "A", "critical"), response("b", "B")];
    expect(getRankingWarnings(responses, ["a", "b"])).toEqual([
      "Ответ A стоит выше B, хотя у него подтверждён более тяжёлый дефект."
    ]);
  });

  it("не меняет и не критикует последовательный порядок", () => {
    const responses = [response("a", "A", "important"), response("b", "B", "critical")];
    const ranking = ["a", "b"];
    expect(getRankingWarnings(responses, ranking)).toEqual([]);
    expect(ranking).toEqual(["a", "b"]);
  });
});
