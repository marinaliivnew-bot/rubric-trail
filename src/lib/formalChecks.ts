import type { Constraint } from "../types";

export interface FormalMetrics {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  paragraphs: number;
  urls: number;
  hasList: boolean;
  listItems: number;
  textBeforeList: boolean;
  textAfterList: boolean;
  numericLabels: number;
  letterLabels: number;
}

export function getFormalMetrics(text: string): FormalMetrics {
  const trimmed = text.trim();
  const lines = text.split(/\r?\n/);
  const listPattern = /^\s*(?:[-*•]|\d+[.)])\s+/;
  const listIndexes = lines.map((line, index) => listPattern.test(line) ? index : -1).filter((index) => index >= 0);
  const firstList = listIndexes[0] ?? -1;
  const lastList = listIndexes.at(-1) ?? -1;
  const sentenceText = trimmed.replace(/^\s*\d+[.)]\s+/gm, "");
  const sentences = sentenceText ? (sentenceText.match(/[.!?…]+(?=\s|$)/g)?.length || 1) : 0;

  return {
    characters: text.length,
    charactersNoSpaces: text.replace(/\s/g, "").length,
    words: trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0,
    sentences,
    paragraphs: trimmed ? trimmed.split(/\n\s*\n/).filter((part) => part.trim()).length : 0,
    urls: text.match(/https?:\/\/[^\s)\]}>,]+/gi)?.length ?? 0,
    hasList: listIndexes.length > 0,
    listItems: listIndexes.length,
    textBeforeList: firstList > 0 && lines.slice(0, firstList).some((line) => line.trim()),
    textAfterList: lastList >= 0 && lines.slice(lastList + 1).some((line) => line.trim()),
    numericLabels: lines.filter((line) => /^\s*\d+[.)]\s+/.test(line)).length,
    letterLabels: lines.filter((line) => /^\s*[A-EА-Е][.)]\s+/i.test(line)).length
  };
}

const metricByUnit = (metrics: FormalMetrics, unit: Constraint["unit"]) => {
  switch (unit) {
    case "characters": return metrics.characters;
    case "words": return metrics.words;
    case "sentences": return metrics.sentences;
    case "items": return metrics.listItems;
    case "urls": return metrics.urls;
    default: return null;
  }
};

export function checkConstraint(text: string, constraint: Constraint): "pass" | "fail" | "manual" {
  if (!constraint.operator || constraint.value === undefined || !constraint.unit) return "manual";
  const actual = metricByUnit(getFormalMetrics(text), constraint.unit);
  if (actual === null) return "manual";
  if (constraint.operator === "exact") return actual === constraint.value ? "pass" : "fail";
  if (constraint.operator === "min") return actual >= constraint.value ? "pass" : "fail";
  return actual <= constraint.value ? "pass" : "fail";
}
