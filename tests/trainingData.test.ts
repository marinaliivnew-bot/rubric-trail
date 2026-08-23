import { describe, expect, it } from "vitest";
import { assessmentFromTrainingCase, trainingCases } from "../src/data";

describe("training and demonstration separation", () => {
  const factCase = trainingCases.find((item) => item.id === "mars-moons")!;

  it("не раскрывает эталонные метки и доказательства в тренировке", () => {
    const assessment = assessmentFromTrainingCase(factCase);
    expect(assessment.mode).toBe("training");
    expect(assessment.sensitivity.isSensitive).toBeNull();
    expect(assessment.claims).toEqual([]);
    expect(assessment.responses.flatMap((response) => response.findings).some((finding) => finding.status === "confirmed")).toBe(false);
  });

  it("показывает полную синтетическую цепочку только в явном демо", () => {
    const assessment = assessmentFromTrainingCase(factCase, true);
    expect(assessment.mode).toBe("work");
    expect(assessment.claims).toHaveLength(1);
    expect(assessment.claims[0]).toMatchObject({
      status: "refuted",
      impact: "central",
      sourceTitle: "NASA Science — Mars Moons"
    });
    expect(assessment.claims[0].evidenceQuote).not.toBe("");
    expect(assessment.claims[0].applicability).not.toBe("");
  });

  it("после фиксации решения может объяснить применённые правила во всех шести кейсах", () => {
    expect(trainingCases).toHaveLength(6);
    expect(trainingCases.every((item) => item.debrief.rules.length >= 1 && item.debrief.rules.length <= 3)).toBe(true);
  });
});
