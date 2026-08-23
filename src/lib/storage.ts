import type { Assessment } from "../types";
import { migrateAssessment } from "./migration";

export const STORAGE_KEY = "rubrictrail.assessments.v1";
const LEGACY_STORAGE_KEY = "evalflow.assessments.v1";

export function loadAssessments(): Assessment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(migrateAssessment).filter((item): item is Assessment => item !== null);
  } catch {
    return [];
  }
}

export function saveAssessment(assessment: Assessment): void {
  const others = loadAssessments().filter((item) => item.id !== assessment.id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify([{ ...assessment, updatedAt: new Date().toISOString() }, ...others]));
}

export function removeAssessment(id: string): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(loadAssessments().filter((item) => item.id !== id)));
}

export function duplicateAssessment(assessment: Assessment): Assessment {
  const now = new Date().toISOString();
  return {
    ...structuredClone(assessment),
    id: crypto.randomUUID(),
    title: `${assessment.title} — копия`,
    createdAt: now,
    updatedAt: now
  };
}
