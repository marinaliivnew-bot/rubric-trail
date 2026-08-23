import type { Assessment } from "../types";
import { getFormalMetrics } from "./formalChecks";
import { getReadiness } from "./readiness";

const labels: Record<string, string> = {
  high: "высокая", medium: "средняя", low: "низкая",
  confirmed: "подтверждено", refuted: "опровергнуто", partly: "частично верно",
  misleading: "вводит в заблуждение", disputed: "спорно", outdated: "устарело",
  unchecked: "не проверено", opinion: "оценочное"
};

export function toMarkdown(a: Assessment): string {
  const readiness = getReadiness(a);
  const responseLines = a.responses.map((response) => {
    const m = getFormalMetrics(response.text);
    const findings = response.findings.filter((finding) => finding.status === "confirmed");
    return `### Ответ ${response.label}\n\n${response.text || "—"}\n\n**Формальная проверка:** ${m.characters} знаков, ${m.words} слов, ${m.sentences} предложений, ${m.listItems} пунктов.\n\n**Подтверждённые ошибки:** ${findings.length ? findings.map((f) => `${f.level === "critical" ? "критическая" : "важная"}: ${f.category}`).join("; ") : "нет отмеченных"}.`;
  }).join("\n\n");
  const claims = a.claims.map((claim) => `- **${claim.text || "Тезис не заполнен"}** → ${claim.evidenceQuote || "цитата не добавлена"} → ${labels[claim.status]} → влияние: ${claim.impact}`).join("\n") || "- Нет тезисов.";
  const ranking = a.ranking.map((id) => a.responses.find((response) => response.id === id)?.label).filter(Boolean).join(" → ") || "—";

  return `# ${a.title}\n\n- Режим: ${a.mode}\n- Тип задачи: ${a.taskType}\n- Маршрут: ${a.workflow.detailLevel === "quick" ? "быстрая проверка" : "полный разбор"}\n- Рубрика: ${a.rubricVersion}\n- Готовность: ${readiness.completed}/${readiness.total}; не применимо: ${readiness.notApplicable}; осталось: ${readiness.pending}\n- Финальное решение подтверждено человеком: ${a.decision.confirmedByHuman ? "да" : "нет"}\n\n## Запрос\n\n${a.prompt || "—"}\n\n## Декомпозиция\n\n**Цель:** ${a.goal || (a.workflow.goalNotApplicable ? "не требует отдельной записи" : "—")}\n\n**Ограничения:** ${a.constraints.map((c) => c.label).join("; ") || "—"}\n\n## Ответы\n\n${responseLines}\n\n## Фактчекинг\n\n${a.workflow.factCheckNotApplicable && a.claims.length === 0 ? "- Не применимо: проверяемые фактические тезисы отсутствуют." : claims}\n\n## Ранжирование\n\n${ranking}\n\n## Итог\n\n**Решение:** ${a.decision.final || "—"}\n\n**Решающий критерий:** ${a.decision.criterion || "—"}\n\n**Обоснование:** ${a.decision.rationale || "—"}\n\n**Уверенность:** ${a.decision.confidence ? labels[a.decision.confidence] : "не указана"}\n\n**Что изменит решение:** ${a.decision.changeCondition || "—"}\n\n## Почему\n\n- Требование: ${a.decision.trace.requirement || "—"}\n- Наблюдение: ${a.decision.trace.observation || "—"}\n- Правило: ${a.decision.trace.rule || "—"}\n- Тяжесть: ${a.decision.trace.severity}\n- Влияние: ${a.decision.trace.impact || "—"}\n- Альтернативы: ${a.decision.trace.alternatives || "—"}\n- Вывод: ${a.decision.trace.conclusion || "—"}\n\n_Автор решения: human. Счётчики и готовность: formal check. AI assist: не подключён._\n`;
}

export function downloadFile(name: string, contents: string, type: string): void {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}
