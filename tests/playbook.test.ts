import { describe, expect, it } from "vitest";
import { getPlaybook, WORKFLOW_PHASES, WORKFLOW_STEPS } from "../src/playbook";

describe("trainer playbook and routing", () => {
  it("объединяет семь внутренних этапов ровно в три фазы", () => {
    expect(WORKFLOW_PHASES).toHaveLength(3);
    expect(WORKFLOW_PHASES.flatMap((phase) => phase.steps)).toEqual(WORKFLOW_STEPS.map((step) => step.id));
  });

  it("ограничивает шпаргалку тремя правилами, тремя флагами и одним примером", () => {
    for (const step of WORKFLOW_STEPS) {
      const entry = getPlaybook(step.id, "fact-check");
      expect(entry.rules.length).toBeGreaterThan(0);
      expect(entry.rules.length).toBeLessThanOrEqual(3);
      expect(entry.redFlags.length).toBeGreaterThan(0);
      expect(entry.redFlags.length).toBeLessThanOrEqual(3);
      expect(entry.example.trim()).not.toBe("");
      expect(entry.nextStep.trim()).not.toBe("");
    }
  });

  it("уточняет правило по типу задачи без скрытого анализа текста", () => {
    expect(getPlaybook("facts", "fact-check").rules.join(" ")).toContain("цитат");
    expect(getPlaybook("task", "strict-format").rules.join(" ")).toContain("формат");
  });
});
