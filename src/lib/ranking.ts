import { criticalCategories, importantCategories } from "../data";
import type { Finding, FindingLevel, ModelResponse } from "../types";

type ComparisonOrder = "left-better" | "equal" | "left-worse";
type ComparisonCriterion = "category" | "defectScale" | "usefulness" | "repairCost";
type UsefulnessDimension = keyof ModelResponse["usefulness"];

interface CategoryDescriptor {
  level: FindingLevel;
  category: string;
}

export interface RankingComparison {
  order: ComparisonOrder;
  criterion?: ComparisonCriterion;
  leftWorst?: CategoryDescriptor;
  rightWorst?: CategoryDescriptor;
  decisiveCategory?: CategoryDescriptor;
  leftCount?: number;
  rightCount?: number;
  usefulnessDimension?: UsefulnessDimension;
}

const categoryHierarchy: Record<FindingLevel, readonly string[]> = {
  critical: criticalCategories,
  important: importantCategories
};

const usefulnessDimensions: readonly UsefulnessDimension[] = ["relevance", "completeness", "readability"];
const usefulnessOrder = ["problem", "acceptable", "good"] as const;
const repairCostOrder = ["high", "medium", "low"] as const;

const confirmedFindings = (response: ModelResponse) => response.findings.filter((finding) => finding.status === "confirmed");
const descriptorKey = ({ level, category }: CategoryDescriptor) => `${level}\u0000${category}`;

function compareCategorySeverity(left: CategoryDescriptor, right: CategoryDescriptor): number {
  if (left.level !== right.level) return left.level === "critical" ? -1 : 1;

  const hierarchy = categoryHierarchy[left.level];
  const leftIndex = hierarchy.indexOf(left.category);
  const rightIndex = hierarchy.indexOf(right.category);

  if (leftIndex !== rightIndex) {
    if (leftIndex === -1) return 1;
    if (rightIndex === -1) return -1;
    return leftIndex < rightIndex ? -1 : 1;
  }

  return left.category.localeCompare(right.category, "ru");
}

function getWorstFinding(findings: Finding[]): Finding | undefined {
  return findings.reduce<Finding | undefined>((worst, finding) => {
    if (!worst || compareCategorySeverity(finding, worst) < 0) return finding;
    return worst;
  }, undefined);
}

function toOrder(leftIsWorse: boolean): ComparisonOrder {
  return leftIsWorse ? "left-worse" : "left-better";
}

function compareDefectScale(left: Finding[], right: Finding[]): RankingComparison | undefined {
  const descriptors = [...left, ...right]
    .map(({ level, category }) => ({ level, category }))
    .filter((descriptor, index, all) => all.findIndex((candidate) => descriptorKey(candidate) === descriptorKey(descriptor)) === index)
    .sort(compareCategorySeverity);
  const leftCounts = new Map<string, number>();
  const rightCounts = new Map<string, number>();

  left.forEach((finding) => leftCounts.set(descriptorKey(finding), (leftCounts.get(descriptorKey(finding)) ?? 0) + 1));
  right.forEach((finding) => rightCounts.set(descriptorKey(finding), (rightCounts.get(descriptorKey(finding)) ?? 0) + 1));

  for (const descriptor of descriptors) {
    const leftCount = leftCounts.get(descriptorKey(descriptor)) ?? 0;
    const rightCount = rightCounts.get(descriptorKey(descriptor)) ?? 0;
    if (leftCount !== rightCount) {
      return {
        order: toOrder(leftCount > rightCount),
        criterion: "defectScale",
        decisiveCategory: descriptor,
        leftCount,
        rightCount
      };
    }
  }

  return undefined;
}

function usefulnessIndex(value: ModelResponse["usefulness"][UsefulnessDimension]): number {
  if (value === "na") return usefulnessOrder.indexOf("acceptable");
  return usefulnessOrder.indexOf(value);
}

export function compareResponsesByRubric(left: ModelResponse, right: ModelResponse): RankingComparison {
  const leftConfirmed = confirmedFindings(left);
  const rightConfirmed = confirmedFindings(right);
  const leftWorst = getWorstFinding(leftConfirmed);
  const rightWorst = getWorstFinding(rightConfirmed);

  if (leftWorst || rightWorst) {
    if (!leftWorst) return { order: "left-better", criterion: "category", rightWorst };
    if (!rightWorst) return { order: "left-worse", criterion: "category", leftWorst };

    const categoryComparison = compareCategorySeverity(leftWorst, rightWorst);
    if (categoryComparison !== 0) {
      return {
        order: toOrder(categoryComparison < 0),
        criterion: "category",
        leftWorst,
        rightWorst
      };
    }
  }

  const scaleComparison = compareDefectScale(leftConfirmed, rightConfirmed);
  if (scaleComparison) return { ...scaleComparison, leftWorst, rightWorst };

  for (const dimension of usefulnessDimensions) {
    const leftIndex = usefulnessIndex(left.usefulness[dimension]);
    const rightIndex = usefulnessIndex(right.usefulness[dimension]);
    if (leftIndex !== rightIndex) {
      return {
        order: toOrder(leftIndex < rightIndex),
        criterion: "usefulness",
        leftWorst,
        rightWorst,
        usefulnessDimension: dimension
      };
    }
  }

  const leftRepairIndex = repairCostOrder.indexOf(left.repairCost);
  const rightRepairIndex = repairCostOrder.indexOf(right.repairCost);
  if (leftRepairIndex !== rightRepairIndex) {
    return {
      order: toOrder(leftRepairIndex < rightRepairIndex),
      criterion: "repairCost",
      leftWorst,
      rightWorst
    };
  }

  return { order: "equal", leftWorst, rightWorst };
}

const repairCostLabels = { low: "низкая", medium: "средняя", high: "высокая" } as const;
const usefulnessLabels: Record<UsefulnessDimension, string> = {
  relevance: "релевантность",
  completeness: "полнота",
  readability: "читаемость"
};

function categoryWarning(upper: ModelResponse, lower: ModelResponse, comparison: RankingComparison): string {
  const upperWorst = comparison.leftWorst!;
  const lowerWorst = comparison.rightWorst;

  if (upperWorst.level === "critical" && lowerWorst?.level !== "critical") {
    return `Ответ ${upper.label} стоит выше ${lower.label}, хотя в ${upper.label} подтверждена категория «${upperWorst.category}», а в ${lower.label} критических ошибок нет.`;
  }
  if (!lowerWorst) {
    return `Ответ ${upper.label} стоит выше ${lower.label}, хотя в ${upper.label} подтверждена категория «${upperWorst.category}», а в ${lower.label} подтверждённых дефектов нет.`;
  }
  return `Ответ ${upper.label} стоит выше ${lower.label}, хотя самая тяжёлая категория ${upper.label} — «${upperWorst.category}», а ${lower.label} — «${lowerWorst.category}».`;
}

function comparisonWarning(upper: ModelResponse, lower: ModelResponse, comparison: RankingComparison): string {
  if (comparison.criterion === "category") return categoryWarning(upper, lower, comparison);
  if (comparison.criterion === "defectScale") {
    return `Ответ ${upper.label} стоит выше ${lower.label}, хотя при одинаковой самой тяжёлой категории у ${upper.label} больше подтверждённых дефектов категории «${comparison.decisiveCategory!.category}»: ${comparison.leftCount} против ${comparison.rightCount}.`;
  }
  if (comparison.criterion === "usefulness") {
    return `Ответ ${upper.label} стоит выше ${lower.label}, хотя при сопоставимых подтверждённых дефектах у ${upper.label} хуже ${usefulnessLabels[comparison.usefulnessDimension!]}.`;
  }
  return `Ответ ${upper.label} стоит выше ${lower.label}, хотя при равных более значимых критериях стоимость исправления у ${upper.label} — ${repairCostLabels[upper.repairCost]}, а у ${lower.label} — ${repairCostLabels[lower.repairCost]}.`;
}

export function getRankingWarnings(responses: ModelResponse[], ranking: string[]): string[] {
  const byId = new Map(responses.map((response) => [response.id, response]));
  const warnings: string[] = [];

  for (let index = 0; index < ranking.length - 1; index += 1) {
    const upper = byId.get(ranking[index]);
    const lower = byId.get(ranking[index + 1]);
    if (!upper || !lower) continue;

    const comparison = compareResponsesByRubric(upper, lower);
    if (comparison.order === "left-worse") warnings.push(comparisonWarning(upper, lower, comparison));
  }

  return warnings;
}
