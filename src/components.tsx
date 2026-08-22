import { BotOff, CheckCircle2, Clock3, Cpu, UserRound } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import type { Actor, AssessmentMode, DecisionTrace } from "./types";
import { modeLabels } from "./data";

export function ActorBadge({ actor }: { actor: Actor }) {
  const config = {
    human: { label: "human", icon: UserRound },
    "formal-check": { label: "formal check", icon: Cpu },
    "ai-assist": { label: "AI assist · off", icon: BotOff }
  }[actor];
  const Icon = config.icon;
  return <span className={`actor-badge actor-${actor}`}><Icon size={12} aria-hidden />{config.label}</span>;
}

export function ModeBadge({ mode }: { mode: AssessmentMode }) {
  return <span className={`mode-badge mode-${mode}`}><span className="status-dot" />{modeLabels[mode]}</span>;
}

export function WhyDisclosure({ trace, confidence, changeCondition, title = "Почему", compact = false }: {
  trace: DecisionTrace;
  confidence?: string | null;
  changeCondition?: string;
  title?: string;
  compact?: boolean;
}) {
  const rows = [
    ["Требование", trace.requirement],
    ["Наблюдение", trace.observation],
    ["Правило", trace.rule],
    ["Тяжесть", trace.severity === "none" ? "не указана" : trace.severity],
    ["Влияние", trace.impact],
    ["Альтернативы", trace.alternatives],
    ["Вывод", trace.conclusion],
    ["Уверенность", confidence ?? ""],
    ["Что изменит решение", changeCondition ?? ""]
  ];
  return (
    <details className={`why ${compact ? "why-compact" : ""}`}>
      <summary><span>{title}</span><ActorBadge actor="human" /></summary>
      <div className="why-grid">
        {rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || "Не зафиксировано"}</dd></div>)}
      </div>
      <div className="why-legend"><ActorBadge actor="formal-check" /><span>Счётчики формата — отдельно; в смысловой вывод не вмешиваются.</span></div>
    </details>
  );
}

export function Panel({ title, eyebrow, action, children, className = "" }: {
  title: string; eyebrow?: string; action?: ReactNode; children: ReactNode; className?: string;
}) {
  return <section className={`panel ${className}`}><header className="panel-header"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2>{title}</h2></div>{action}</header>{children}</section>;
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={`field ${className}`}><span className="field-label">{label}</span>{children}{hint && <span className="field-hint">{hint}</span>}</label>;
}

export function Timer({ initialMinutes = 15 }: { initialMinutes?: number }) {
  const [seconds, setSeconds] = useState(initialMinutes * 60);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running || seconds <= 0) return;
    const interval = window.setInterval(() => setSeconds((value) => value - 1), 1000);
    return () => window.clearInterval(interval);
  }, [running, seconds]);
  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const rest = String(seconds % 60).padStart(2, "0");
  return <button className="timer" onClick={() => setRunning((value) => !value)} aria-label={running ? "Приостановить таймер" : "Запустить таймер"}><Clock3 size={15} />{minutes}:{rest}<span>{running ? "пауза" : "старт"}</span></button>;
}

export function SaveState({ saved }: { saved: boolean }) {
  return <span className={`save-state ${saved ? "saved" : ""}`}><CheckCircle2 size={14} />{saved ? "Сохранено локально" : "Сохраняем…"}</span>;
}
