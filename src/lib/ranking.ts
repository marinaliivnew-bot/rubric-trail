import type { ModelResponse } from "../types";

const severity = (response: ModelResponse) => {
  const critical = response.findings.filter((finding) => finding.level === "critical" && finding.status === "confirmed").length;
  const important = response.findings.filter((finding) => finding.level === "important" && finding.status === "confirmed").length;
  return critical * 100 + important * 10 + ({ low: 0, medium: 2, high: 4 }[response.repairCost]);
};

export function getRankingWarnings(responses: ModelResponse[], ranking: string[]): string[] {
  const byId = new Map(responses.map((response) => [response.id, response]));
  const warnings: string[] = [];
  for (let index = 0; index < ranking.length - 1; index += 1) {
    const upper = byId.get(ranking[index]);
    const lower = byId.get(ranking[index + 1]);
    if (upper && lower && severity(upper) > severity(lower)) {
      warnings.push(`Ответ ${upper.label} стоит выше ${lower.label}, хотя у него подтверждён более тяжёлый дефект.`);
    }
  }
  return warnings;
}
