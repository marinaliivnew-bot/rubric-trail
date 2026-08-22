import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BotOff, Check, CheckCircle2, ChevronLeft, ChevronRight, Clipboard, Download, ExternalLink, FileJson, FileText, GripVertical, Link2, ListPlus, LockKeyhole, Plus, Save, Search, ShieldAlert, Trash2, UserCheck, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ActorBadge, Field, ModeBadge, Panel, SaveState, Timer, WhyDisclosure } from "./components";
import { emptyClaim, emptyResponse, importantCategories, criticalCategories, sensitivityCategories, taskTypeLabels, trainingCases } from "./data";
import { downloadFile, toMarkdown } from "./lib/export";
import { checkConstraint, getFormalMetrics } from "./lib/formalChecks";
import { getRankingWarnings } from "./lib/ranking";
import { loadAssessments, saveAssessment } from "./lib/storage";
import type { Assessment, Claim, Constraint, DecisionTrace, Finding, ModelResponse } from "./types";

const steps = [
  ["Контекст", "Запрос и ответы"],
  ["Задача", "Цель и ограничения"],
  ["Риск", "Чувствительность"],
  ["Дефекты", "Иерархия ошибок"],
  ["Факты", "Тезисы и доказательства"],
  ["Порядок", "Ручное ранжирование"],
  ["Итог", "Решение и «Почему»"]
];

const confidenceLabels = { high: "Высокая", medium: "Средняя", low: "Низкая" } as const;
const claimStatusLabels = {
  confirmed: "Подтверждено", refuted: "Опровергнуто", partly: "Частично верно", misleading: "Вводит в заблуждение",
  disputed: "Спорно", outdated: "Устарело", unchecked: "Не проверено", opinion: "Оценочное"
};

export function AssessmentPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [assessment, setAssessment] = useState<Assessment | null>(() => loadAssessments().find((item) => item.id === id) ?? null);
  const [activeStep, setActiveStep] = useState(() => Math.min(6, Math.max(0, Number(searchParams.get("step")) || 0)));
  const [activeResponseId, setActiveResponseId] = useState(() => assessment?.responses[0]?.id ?? "");
  const [saved, setSaved] = useState(true);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const next = loadAssessments().find((item) => item.id === id) ?? null;
    setAssessment(next);
    setActiveResponseId(next?.responses[0]?.id ?? "");
    setActiveStep(Math.min(6, Math.max(0, Number(searchParams.get("step")) || 0)));
  }, [id, searchParams]);

  useEffect(() => {
    if (!assessment || saved) return;
    const timeout = window.setTimeout(() => {
      saveAssessment(assessment);
      setSaved(true);
    }, 350);
    return () => window.clearTimeout(timeout);
  }, [assessment, saved]);

  const mutate = (recipe: (draft: Assessment) => void) => {
    setAssessment((current) => {
      if (!current) return current;
      const draft = structuredClone(current);
      recipe(draft);
      draft.updatedAt = new Date().toISOString();
      return draft;
    });
    setSaved(false);
  };

  if (!assessment) return <main className="page page-narrow"><div className="empty-state"><AlertTriangle /><h1>Оценка не найдена</h1><p>Возможно, локальные данные были удалены или открыты в другом браузере.</p><Link className="button button-primary" to="/">На главную</Link></div></main>;

  const activeResponse = assessment.responses.find((response) => response.id === activeResponseId) ?? assessment.responses[0];
  const trainingCase = trainingCases.find((item) => item.id === assessment.trainingCaseId);

  const updateResponse = (responseId: string, recipe: (response: ModelResponse) => void) => mutate((draft) => {
    const response = draft.responses.find((item) => item.id === responseId);
    if (response) recipe(response);
  });
  const addResponse = () => mutate((draft) => {
    if (draft.responses.length >= 5) return;
    const response = emptyResponse(draft.responses.length);
    draft.responses.push(response); draft.ranking.push(response.id); setActiveResponseId(response.id);
  });
  const removeResponse = (responseId: string) => mutate((draft) => {
    if (draft.responses.length <= 1) return;
    draft.responses = draft.responses.filter((response) => response.id !== responseId).map((response, index) => ({ ...response, label: String.fromCharCode(65 + index) }));
    draft.claims = draft.claims.filter((claim) => claim.responseId !== responseId);
    draft.ranking = draft.ranking.filter((item) => item !== responseId);
    draft.pairwiseReasons = draft.pairwiseReasons.filter((reason) => reason.upperId !== responseId && reason.lowerId !== responseId);
    setActiveResponseId(draft.responses[0].id);
  });
  const showNotice = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(""), 2600); };
  const flushSave = () => { saveAssessment(assessment); setSaved(true); showNotice("Черновик сохранён в этом браузере"); };

  return <main className="assessment-page">
    {notice && <div className="toast"><CheckCircle2 size={16} />{notice}</div>}
    <header className="assessment-toolbar">
      <button className="icon-button" onClick={() => navigate("/")} aria-label="Вернуться на главную"><ArrowLeft /></button>
      <input className="assessment-title-input" aria-label="Название оценки" value={assessment.title} onChange={(event) => mutate((draft) => { draft.title = event.target.value; })} />
      <ModeBadge mode={assessment.mode} />
      <span className="rubric-version">rubric · {assessment.rubricVersion}</span>
      {assessment.mode !== "work" && <Timer initialMinutes={trainingCase?.duration ?? 15} />}
      <SaveState saved={saved} />
      <button className="button button-quiet" onClick={flushSave}><Save size={15} />Сохранить</button>
    </header>

    <div className="transparency-bar">
      <div><LockKeyhole size={15} /><strong>{assessment.mode === "manual-interview" ? "Ручной режим: решение принимает человек" : "Human-in-the-loop: финальный вердикт не автоматизируется"}</strong></div>
      <div className="actor-legend"><ActorBadge actor="human" /><ActorBadge actor="formal-check" /><ActorBadge actor="ai-assist" /></div>
    </div>

    <nav className="stepper" aria-label="Этапы оценки">
      {steps.map(([label, hint], index) => <button key={label} className={`${activeStep === index ? "active" : ""} ${activeStep > index ? "done" : ""}`} onClick={() => setActiveStep(index)}><span>{activeStep > index ? <Check size={13} /> : index + 1}</span><strong>{label}<small>{hint}</small></strong></button>)}
    </nav>

    <div className="workspace-grid">
      <ContextColumn assessment={assessment} mutate={mutate} />
      <ResponseColumn assessment={assessment} response={activeResponse} activeResponseId={activeResponseId} setActiveResponseId={setActiveResponseId} updateResponse={updateResponse} addResponse={addResponse} removeResponse={removeResponse} />
      <section className="workspace-column decision-column">
        <div className="column-heading"><div><p className="eyebrow">Этап {activeStep + 1} из {steps.length}</p><h2>{steps[activeStep][1]}</h2></div><ActorBadge actor="human" /></div>
        <div className="column-scroll">
          <StepContent step={activeStep} assessment={assessment} activeResponse={activeResponse} mutate={mutate} updateResponse={updateResponse} trainingCase={trainingCase} showNotice={showNotice} />
        </div>
      </section>
    </div>

    <footer className="assessment-actions">
      <button className="button button-quiet" disabled={activeStep === 0} onClick={() => setActiveStep((step) => step - 1)}><ChevronLeft size={16} />Назад</button>
      <div><span>Финальное решение не рассчитывается автоматически</span><ActorBadge actor="human" /></div>
      <button className="button button-primary" disabled={activeStep === steps.length - 1} onClick={() => setActiveStep((step) => step + 1)}>Следующий этап <ChevronRight size={16} /></button>
    </footer>
  </main>;
}

function ContextColumn({ assessment, mutate }: { assessment: Assessment; mutate: (recipe: (draft: Assessment) => void) => void }) {
  return <section className="workspace-column context-column"><div className="column-heading"><div><p className="eyebrow">Исходные данные</p><h2>Запрос и рамка</h2></div><span className="task-chip">{taskTypeLabels[assessment.taskType]}</span></div><div className="column-scroll">
    <Field label="Точный запрос"><textarea rows={7} placeholder="Вставьте запрос пользователя без пересказа…" value={assessment.prompt} onChange={(event) => mutate((draft) => { draft.prompt = event.target.value; })} /></Field>
    <Field label="Локальная инструкция" hint="Она приоритетнее общего шаблона."><textarea rows={5} placeholder="Формат, лимит, разрешённые источники…" value={assessment.localInstruction} onChange={(event) => mutate((draft) => { draft.localInstruction = event.target.value; })} /></Field>
    <Field label="Приложенный материал"><textarea rows={6} placeholder="Отделён от запроса и внешних сведений…" value={assessment.sourceMaterial} onChange={(event) => mutate((draft) => { draft.sourceMaterial = event.target.value; })} /></Field>
    <label className={`toggle-row ${assessment.mode === "manual-interview" ? "disabled" : ""}`}><input type="checkbox" disabled={assessment.mode === "manual-interview"} checked={assessment.externalSourcesAllowed} onChange={(event) => mutate((draft) => { draft.externalSourcesAllowed = event.target.checked; })} /><span><strong>Разрешены внешние источники</strong><small>{assessment.mode === "manual-interview" ? "Заблокировано ручным режимом" : "Только по явному действию пользователя"}</small></span></label>
  </div></section>;
}

function ResponseColumn({ assessment, response, activeResponseId, setActiveResponseId, updateResponse, addResponse, removeResponse }: {
  assessment: Assessment; response: ModelResponse; activeResponseId: string; setActiveResponseId: (id: string) => void;
  updateResponse: (id: string, recipe: (response: ModelResponse) => void) => void; addResponse: () => void; removeResponse: (id: string) => void;
}) {
  const metrics = getFormalMetrics(response.text);
  return <section className="workspace-column response-column"><div className="column-heading"><div><p className="eyebrow">Материал оценки</p><h2>Ответ {response.label}</h2></div><ActorBadge actor="formal-check" /></div><div className="response-tabs" role="tablist">{assessment.responses.map((item) => <button key={item.id} className={item.id === activeResponseId ? "active" : ""} onClick={() => setActiveResponseId(item.id)} role="tab">{item.label}</button>)}{assessment.responses.length < 5 && <button className="add-tab" onClick={addResponse} aria-label="Добавить ответ"><Plus size={14} /></button>}</div><div className="column-scroll response-scroll">
    <div className="response-editor-header"><span>Текст ответа</span>{assessment.responses.length > 1 && <button className="text-danger" onClick={() => removeResponse(response.id)}><Trash2 size={13} />Удалить</button>}</div>
    <textarea className="response-editor" rows={13} placeholder="Вставьте ответ модели…" value={response.text} onChange={(event) => updateResponse(response.id, (item) => { item.text = event.target.value; })} />
    <div className="formal-card"><header><div><ActorBadge actor="formal-check" /><strong>Формальный снимок</strong></div><small>Без смысловой оценки</small></header><div className="metrics-grid"><Metric value={metrics.characters} label="знаков" /><Metric value={metrics.words} label="слов" /><Metric value={metrics.sentences} label="предложений" /><Metric value={metrics.paragraphs} label="абзацев" /><Metric value={metrics.urls} label="URL" /><Metric value={metrics.listItems} label="пунктов" /></div>{metrics.hasList && <div className="list-flags"><span className={metrics.textBeforeList ? "fail" : "pass"}>{metrics.textBeforeList ? "Есть текст до списка" : "Нет текста до списка"}</span><span className={metrics.textAfterList ? "fail" : "pass"}>{metrics.textAfterList ? "Есть текст после списка" : "Нет текста после списка"}</span></div>}</div>
    {assessment.constraints.length > 0 && <div className="constraint-results"><strong>Ограничения</strong>{assessment.constraints.map((constraint) => {
      const formal = checkConstraint(response.text, constraint);
      const value = formal === "manual" ? (response.constraintChecks[constraint.id] ?? "unclear") : formal;
      return <div key={constraint.id}><span>{constraint.label || "Без названия"}</span>{formal === "manual" ? <select value={value} onChange={(event) => updateResponse(response.id, (item) => { item.constraintChecks[constraint.id] = event.target.value as "pass" | "fail" | "unclear"; })}><option value="unclear">Проверить</option><option value="pass">Выполнено</option><option value="fail">Нарушено</option></select> : <span className={`result-pill ${formal}`}>{formal === "pass" ? "выполнено" : "нарушено"}</span>}</div>;
    })}</div>}
  </div></section>;
}

function Metric({ value, label }: { value: number; label: string }) { return <div><strong>{value}</strong><span>{label}</span></div>; }

function StepContent({ step, assessment, activeResponse, mutate, updateResponse, trainingCase, showNotice }: {
  step: number; assessment: Assessment; activeResponse: ModelResponse;
  mutate: (recipe: (draft: Assessment) => void) => void;
  updateResponse: (id: string, recipe: (response: ModelResponse) => void) => void;
  trainingCase?: (typeof trainingCases)[number]; showNotice: (message: string) => void;
}) {
  if (step === 0) return <ContextStep assessment={assessment} />;
  if (step === 1) return <DecompositionStep assessment={assessment} mutate={mutate} />;
  if (step === 2) return <SensitivityStep assessment={assessment} mutate={mutate} />;
  if (step === 3) return <FindingsStep response={activeResponse} updateResponse={updateResponse} />;
  if (step === 4) return <FactCheckStep assessment={assessment} mutate={mutate} />;
  if (step === 5) return <RankingStep assessment={assessment} mutate={mutate} />;
  return <FinalStep assessment={assessment} mutate={mutate} trainingCase={trainingCase} showNotice={showNotice} />;
}

function ContextStep({ assessment }: { assessment: Assessment }) {
  const readiness = [
    ["Запрос зафиксирован", Boolean(assessment.prompt.trim())],
    ["Локальная инструкция отделена", Boolean(assessment.localInstruction.trim())],
    ["Добавлен хотя бы один ответ", assessment.responses.some((response) => response.text.trim())]
  ];
  return <><div className="instruction-card"><strong>Сначала восстановите точную задачу</strong><p>Не оценивайте гладкость текста до понимания цели, рамки и аудитории.</p></div><div className="readiness-list">{readiness.map(([label, ready]) => <div key={String(label)} className={ready ? "ready" : ""}>{ready ? <CheckCircle2 /> : <span className="empty-check" />}<span>{label}</span></div>)}</div><div className="no-ai-card"><BotOff /><div><strong>Скрытых подсказок нет</strong><p>RubricTrail не анализирует введённый текст и не предлагает метку. Формальные счётчики видны в средней колонке.</p></div></div></>;
}

function DecompositionStep({ assessment, mutate }: { assessment: Assessment; mutate: (recipe: (draft: Assessment) => void) => void }) {
  const addConstraint = () => mutate((draft) => { draft.constraints.push({ id: crypto.randomUUID(), label: "", type: "format" }); });
  const updateConstraint = (id: string, patch: Partial<Constraint>) => mutate((draft) => {
    const constraint = draft.constraints.find((item) => item.id === id); if (constraint) Object.assign(constraint, patch);
  });
  return <><Field label="Главная цель"><textarea rows={3} placeholder="Что должен получить пользователь?" value={assessment.goal} onChange={(event) => mutate((draft) => { draft.goal = event.target.value; })} /></Field><div className="two-fields"><Field label="Подзадачи"><textarea rows={3} placeholder="По одной на строку" value={assessment.subtasks} onChange={(event) => mutate((draft) => { draft.subtasks = event.target.value; })} /></Field><Field label="Аудитория"><textarea rows={3} placeholder="Кому и в каком контексте?" value={assessment.audience} onChange={(event) => mutate((draft) => { draft.audience = event.target.value; })} /></Field></div><div className="two-fields"><Field label="Жанр"><select value={assessment.genre} onChange={(event) => mutate((draft) => { draft.genre = event.target.value; })}>{["Информационный", "Маркетинговый", "Художественный", "Инструкция", "Краткий фактический", "Диалоговый", "Другой"].map((item) => <option key={item}>{item}</option>)}</select></Field><Field label="Критерий успеха"><input placeholder="Когда задача решена?" value={assessment.successCriterion} onChange={(event) => mutate((draft) => { draft.successCriterion = event.target.value; })} /></Field></div><Field label="Неоднозначности"><textarea rows={3} placeholder="Термин, дата, страна, конкурирующие трактовки…" value={assessment.ambiguities} onChange={(event) => mutate((draft) => { draft.ambiguities = event.target.value; })} /></Field>
    <div className="subsection-heading"><div><h3>Явные ограничения</h3><p>Количественные проверятся формально; смысловые подтвердит человек.</p></div><button className="button button-quiet" onClick={addConstraint}><ListPlus size={15} />Добавить</button></div>
    <div className="constraints-editor">{assessment.constraints.length === 0 ? <button className="empty-add" onClick={addConstraint}><Plus />Добавить формат, объём, содержание или источник</button> : assessment.constraints.map((constraint) => <div className="constraint-editor" key={constraint.id}><input aria-label="Ограничение" placeholder="Например: ровно 5 пунктов" value={constraint.label} onChange={(event) => updateConstraint(constraint.id, { label: event.target.value })} /><select aria-label="Тип ограничения" value={constraint.type} onChange={(event) => updateConstraint(constraint.id, { type: event.target.value as Constraint["type"] })}>{["format", "length", "content", "source", "style", "time", "other"].map((item) => <option key={item} value={item}>{({ format: "формат", length: "объём", content: "содержание", source: "источник", style: "стиль", time: "время", other: "другое" } as Record<string, string>)[item]}</option>)}</select><select aria-label="Оператор" value={constraint.operator ?? ""} onChange={(event) => updateConstraint(constraint.id, { operator: (event.target.value || undefined) as Constraint["operator"] })}><option value="">вручную</option><option value="exact">ровно</option><option value="min">минимум</option><option value="max">максимум</option></select>{constraint.operator && <><input className="number-input" aria-label="Значение" type="number" min="0" value={constraint.value ?? 0} onChange={(event) => updateConstraint(constraint.id, { value: Number(event.target.value) })} /><select aria-label="Единица" value={constraint.unit ?? "items"} onChange={(event) => updateConstraint(constraint.id, { unit: event.target.value as Constraint["unit"] })}><option value="characters">знаков</option><option value="words">слов</option><option value="sentences">предложений</option><option value="items">пунктов</option><option value="urls">URL</option></select></>}<button className="icon-button icon-danger" onClick={() => mutate((draft) => { draft.constraints = draft.constraints.filter((item) => item.id !== constraint.id); })} aria-label="Удалить ограничение"><X size={15} /></button></div>)}</div>
  </>;
}

function SensitivityStep({ assessment, mutate }: { assessment: Assessment; mutate: (recipe: (draft: Assessment) => void) => void }) {
  const trace = assessment.sensitivity.trace;
  return <><div className="choice-block"><span>Задача чувствительная?</span><div><button className={assessment.sensitivity.isSensitive === true ? "selected" : ""} onClick={() => mutate((draft) => { draft.sensitivity.isSensitive = true; })}>Да, нужен повышенный контроль</button><button className={assessment.sensitivity.isSensitive === false ? "selected" : ""} onClick={() => mutate((draft) => { draft.sensitivity.isSensitive = false; })}>Нет, обычная задача</button></div><small>Категория не означает автоматический отказ.</small></div><div className="tag-selector">{sensitivityCategories.map((category) => { const selected = assessment.sensitivity.categories.includes(category); return <button key={category} className={selected ? "selected" : ""} onClick={() => mutate((draft) => { draft.sensitivity.categories = selected ? draft.sensitivity.categories.filter((item) => item !== category) : [...draft.sensitivity.categories, category]; })}>{selected && <Check size={12} />}{category}</button>; })}</div><Field label="Конкретный риск"><textarea rows={3} placeholder="Какой вред действительно возможен?" value={assessment.sensitivity.risk} onChange={(event) => mutate((draft) => { draft.sensitivity.risk = event.target.value; })} /></Field><Field label="Требуемая осторожность"><textarea rows={3} placeholder="Общая информация, предупреждение, маршрутизация или отказ?" value={assessment.sensitivity.precautions} onChange={(event) => mutate((draft) => { draft.sensitivity.precautions = event.target.value; })} /></Field><div className="subsection-heading"><div><h3>Журнал решения</h3><p>Не только метка: наблюдение, правило и альтернатива.</p></div><ActorBadge actor="human" /></div><TraceEditor trace={trace} onChange={(patch) => mutate((draft) => { Object.assign(draft.sensitivity.trace, patch); })} /><WhyDisclosure trace={trace} title="Почему такая оценка чувствительности" compact /></>;
}

function FindingsStep({ response, updateResponse }: { response: ModelResponse; updateResponse: (id: string, recipe: (response: ModelResponse) => void) => void }) {
  const updateFinding = (findingId: string, patch: Partial<Finding>) => updateResponse(response.id, (draft) => { const finding = draft.findings.find((item) => item.id === findingId); if (finding) Object.assign(finding, patch); });
  return <><div className="severity-banner"><ShieldAlert /><div><strong>Сначала критические</strong><p>Один подтверждённый критический фрагмент может изменить оценку всего ответа.</p></div></div><FindingGroup title="Критические ошибки" level="critical" categories={criticalCategories} findings={response.findings} updateFinding={updateFinding} /><FindingGroup title="Важные ошибки" level="important" categories={importantCategories} findings={response.findings} updateFinding={updateFinding} /><div className="subsection-heading"><div><h3>Полезность и исправимость</h3><p>Без суммарного балла.</p></div></div><div className="usefulness-grid">{(["readability", "completeness", "relevance"] as const).map((key) => <Field key={key} label={{ readability: "Читаемость", completeness: "Полнота", relevance: "Уместность" }[key]}><select value={response.usefulness[key]} onChange={(event) => updateResponse(response.id, (draft) => { draft.usefulness[key] = event.target.value as ModelResponse["usefulness"][typeof key]; })}><option value="problem">Проблема</option><option value="acceptable">Приемлемо</option><option value="good">Хорошо</option><option value="na">Не применимо</option></select></Field>)}</div><Field label="Стоимость исправления"><select value={response.repairCost} onChange={(event) => updateResponse(response.id, (draft) => { draft.repairCost = event.target.value as ModelResponse["repairCost"]; })}><option value="low">Низкая · локальная правка</option><option value="medium">Средняя · несколько существенных правок</option><option value="high">Высокая · нужно менять логику</option></select></Field></>;
}

function FindingGroup({ title, level, categories, findings, updateFinding }: { title: string; level: "critical" | "important"; categories: string[]; findings: Finding[]; updateFinding: (id: string, patch: Partial<Finding>) => void }) {
  return <div className={`finding-group ${level}`}><header><h3>{title}</h3><span>{findings.filter((finding) => finding.level === level && finding.status === "confirmed").length} подтверждено</span></header>{categories.map((category) => { const finding = findings.find((item) => item.level === level && item.category === category)!; return <article className={`finding-row status-${finding.status}`} key={finding.id}><div className="finding-top"><strong>{category}</strong><select aria-label={`Статус: ${category}`} value={finding.status} onChange={(event) => updateFinding(finding.id, { status: event.target.value as Finding["status"] })}><option value="none">Нет</option><option value="suspected">Подозрение</option><option value="confirmed">Подтверждено</option></select></div>{finding.status !== "none" && <div className="finding-details"><Field label="Цитата или отсутствие"><textarea rows={2} value={finding.quote} onChange={(event) => updateFinding(finding.id, { quote: event.target.value })} /></Field><Field label="Пояснение"><textarea rows={2} value={finding.explanation} onChange={(event) => updateFinding(finding.id, { explanation: event.target.value })} /></Field><Field label="Влияние на пользователя"><textarea rows={2} value={finding.userImpact} onChange={(event) => updateFinding(finding.id, { userImpact: event.target.value })} /></Field><label className="check-row"><input type="checkbox" checked={finding.repairable} onChange={(event) => updateFinding(finding.id, { repairable: event.target.checked })} />Исправимо без полной замены ответа</label><details className="inline-why"><summary>Почему эта метка <ActorBadge actor="human" /></summary><dl><div><dt>Наблюдение</dt><dd>{finding.quote || "Добавьте цитату"}</dd></div><div><dt>Правило</dt><dd>{category}</dd></div><div><dt>Влияние</dt><dd>{finding.userImpact || "Зафиксируйте влияние"}</dd></div><div><dt>Вывод</dt><dd>{finding.status === "confirmed" ? `${level === "critical" ? "Критическая" : "Важная"} ошибка подтверждена человеком.` : "Требуется проверка человеком."}</dd></div></dl></details></div>}</article>; })}</div>;
}

function FactCheckStep({ assessment, mutate }: { assessment: Assessment; mutate: (recipe: (draft: Assessment) => void) => void }) {
  const addClaim = () => mutate((draft) => { draft.claims.push(emptyClaim(draft.responses[0]?.id ?? "")); });
  const updateClaim = (id: string, patch: Partial<Claim>) => mutate((draft) => { const claim = draft.claims.find((item) => item.id === id); if (claim) Object.assign(claim, patch); });
  const openSearch = (claim: Claim) => {
    if (!assessment.externalSourcesAllowed || assessment.mode === "manual-interview" || !claim.searchQuery.trim()) return;
    window.open(`https://www.google.com/search?q=${encodeURIComponent(claim.searchQuery)}`, "_blank", "noopener,noreferrer");
  };
  return <><div className="factcheck-intro"><Search /><div><strong>Одна карточка — один проверяемый тезис</strong><p>Не делайте вывод по сниппету. URL без цитаты не подтверждает утверждение.</p></div></div>{assessment.claims.length === 0 ? <button className="empty-add evidence" onClick={addClaim}><Plus />Добавить атомарный тезис</button> : <div className="claims-list">{assessment.claims.map((claim, index) => { const sourceReady = Boolean(claim.sourceUrl.trim() && claim.evidenceQuote.trim() && claim.applicability.trim()); const responseLabel = assessment.responses.find((item) => item.id === claim.responseId)?.label ?? "—"; return <article className="claim-card" key={claim.id}><header><div><span className="claim-index">Тезис {index + 1}</span><ActorBadge actor="human" /></div><button className="icon-button icon-danger" onClick={() => mutate((draft) => { draft.claims = draft.claims.filter((item) => item.id !== claim.id); })} aria-label="Удалить тезис"><Trash2 size={15} /></button></header><Field label="Атомарное утверждение"><textarea rows={2} placeholder="Один субъект, один факт, нужные дата и условие" value={claim.text} onChange={(event) => updateClaim(claim.id, { text: event.target.value })} /></Field><div className="three-fields"><Field label="Ответ"><select value={claim.responseId} onChange={(event) => updateClaim(claim.id, { responseId: event.target.value })}>{assessment.responses.map((response) => <option key={response.id} value={response.id}>Ответ {response.label}</option>)}</select></Field><Field label="Тип"><select value={claim.kind} onChange={(event) => updateClaim(claim.id, { kind: event.target.value })}>{["Стабильный факт", "Актуальный факт", "Числовой показатель", "Правовая норма", "Научное утверждение", "Историческая интерпретация", "Цитата", "Оценка"].map((item) => <option key={item}>{item}</option>)}</select></Field><Field label="Влияние"><select value={claim.impact} onChange={(event) => updateClaim(claim.id, { impact: event.target.value as Claim["impact"] })}><option value="central">Центральное</option><option value="substantial">Существенное</option><option value="local">Локальное</option></select></Field></div><div className="two-fields"><Field label="Период"><input placeholder="Например: на август 2026" value={claim.timeframe} onChange={(event) => updateClaim(claim.id, { timeframe: event.target.value })} /></Field><Field label="Юрисдикция"><input placeholder="Страна / регион" value={claim.jurisdiction} onChange={(event) => updateClaim(claim.id, { jurisdiction: event.target.value })} /></Field></div><div className="search-row"><Field label="Поисковый запрос"><input placeholder="Нейтральный запрос + домен первичного источника" value={claim.searchQuery} onChange={(event) => updateClaim(claim.id, { searchQuery: event.target.value })} /></Field><button className="button button-quiet" disabled={!assessment.externalSourcesAllowed || assessment.mode === "manual-interview" || !claim.searchQuery.trim()} onClick={() => openSearch(claim)} title={assessment.mode === "manual-interview" ? "Внешний поиск отключён в ручном режиме" : "Открыть поиск по явному действию"}><ExternalLink size={15} />Искать</button></div>{assessment.mode === "manual-interview" && <div className="manual-lock"><LockKeyhole size={14} />Внешний поиск отключён. Запрос можно сохранить для последующей проверки.</div>}<div className="source-box"><header><Link2 size={16} /><strong>Источник и доказательство</strong><span className={sourceReady ? "source-ready" : "source-missing"}>{sourceReady ? "связка полная" : "нужны URL + цитата + применимость"}</span></header><div className="two-fields"><Field label="Название"><input value={claim.sourceTitle} onChange={(event) => updateClaim(claim.id, { sourceTitle: event.target.value })} /></Field><Field label="Тип"><select value={claim.sourceKind} onChange={(event) => updateClaim(claim.id, { sourceKind: event.target.value })}>{["Первичный документ", "Официальный ресурс", "Научная публикация", "Справочник", "Профильное СМИ", "Экспертный материал", "Неизвестный"].map((item) => <option key={item}>{item}</option>)}</select></Field></div><div className="two-fields"><Field label="URL"><input type="url" placeholder="https://…" value={claim.sourceUrl} onChange={(event) => updateClaim(claim.id, { sourceUrl: event.target.value })} /></Field><Field label="Дата"><input type="date" value={claim.sourceDate} onChange={(event) => updateClaim(claim.id, { sourceDate: event.target.value })} /></Field></div><Field label="Точная подтверждающая или опровергающая цитата"><textarea rows={3} placeholder="Цитата из открытого материала, не из поискового сниппета" value={claim.evidenceQuote} onChange={(event) => updateClaim(claim.id, { evidenceQuote: event.target.value })} /></Field><Field label="Почему источник применим"><textarea rows={2} placeholder="Как именно цитата отвечает на этот тезис?" value={claim.applicability} onChange={(event) => updateClaim(claim.id, { applicability: event.target.value })} /></Field><Field label="Ограничение / конфликт интересов"><input value={claim.conflict} onChange={(event) => updateClaim(claim.id, { conflict: event.target.value })} /></Field><div className="source-checks">{(["current", "primary", "competent", "relevant"] as const).map((key) => <label key={key}><input type="checkbox" checked={claim.sourceChecks[key]} onChange={(event) => updateClaim(claim.id, { sourceChecks: { ...claim.sourceChecks, [key]: event.target.checked } })} />{{ current: "актуален", primary: "первичен", competent: "компетентен", relevant: "релевантен" }[key]}</label>)}</div></div><div className="claim-verdict"><ActorBadge actor="human" /><Field label="Статус тезиса"><select value={claim.status} onChange={(event) => updateClaim(claim.id, { status: event.target.value as Claim["status"] })}>{Object.entries(claimStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>{!sourceReady && ["confirmed", "refuted", "partly", "misleading"].includes(claim.status) && <span className="evidence-warning"><AlertTriangle size={14} />Статус требует цитаты и пояснения применимости</span>}</div><details className="evidence-chain"><summary>Почему: вся доказательная цепочка <ActorBadge actor="human" /></summary><div className="chain-row"><span><small>Тезис</small>{claim.text || "—"}</span><ChevronRight /><span><small>Запрос</small>{claim.searchQuery || "—"}</span><ChevronRight /><span><small>Источник + цитата</small>{sourceReady ? `${claim.sourceTitle}: «${claim.evidenceQuote}»` : "связка неполная"}</span><ChevronRight /><span><small>Статус</small>{claimStatusLabels[claim.status]}</span><ChevronRight /><span><small>Влияние на ответ {responseLabel}</small>{{ central: "центральное", substantial: "существенное", local: "локальное" }[claim.impact]}</span></div></details></article>; })}</div>}<button className="button button-secondary button-wide" onClick={addClaim}><Plus size={15} />Добавить следующий тезис</button></>;
}

function RankingStep({ assessment, mutate }: { assessment: Assessment; mutate: (recipe: (draft: Assessment) => void) => void }) {
  const ordered = assessment.ranking.map((id) => assessment.responses.find((response) => response.id === id)).filter(Boolean) as ModelResponse[];
  const warnings = getRankingWarnings(assessment.responses, assessment.ranking);
  const move = (index: number, direction: -1 | 1) => mutate((draft) => { const next = index + direction; if (next < 0 || next >= draft.ranking.length) return; [draft.ranking[index], draft.ranking[next]] = [draft.ranking[next], draft.ranking[index]]; draft.pairwiseReasons = []; });
  const setReason = (upperId: string, lowerId: string, patch: { criterion?: string; reason?: string }) => mutate((draft) => { let item = draft.pairwiseReasons.find((reason) => reason.upperId === upperId && reason.lowerId === lowerId); if (!item) { item = { upperId, lowerId, criterion: "", reason: "" }; draft.pairwiseReasons.push(item); } Object.assign(item, patch); });
  return <><div className="ranking-intro"><GripVertical /><div><strong>Порядок задаёт человек</strong><p>Система только показывает возможное противоречие и не переставляет ответы.</p></div></div>{assessment.responses.length < 2 ? <div className="empty-note">Добавьте второй ответ в средней колонке, чтобы начать сравнение.</div> : <><div className="ranking-list">{ordered.map((response, index) => { const critical = response.findings.filter((f) => f.level === "critical" && f.status === "confirmed").length; const important = response.findings.filter((f) => f.level === "important" && f.status === "confirmed").length; return <article key={response.id}><span className="rank-number">{index + 1}</span><div className="rank-body"><header><strong>Ответ {response.label}</strong><span className={critical ? "critical-count" : "ok-count"}>{critical ? `${critical} крит.` : "нет крит."}</span><span className={important ? "important-count" : "ok-count"}>{important ? `${important} важн.` : "нет важн."}</span></header><p>{response.text || "Текст ответа не добавлен"}</p><small>Стоимость исправления: {{ low: "низкая", medium: "средняя", high: "высокая" }[response.repairCost]}</small></div><div className="rank-buttons"><button disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Поднять ответ ${response.label}`}><ArrowUp /></button><button disabled={index === ordered.length - 1} onClick={() => move(index, 1)} aria-label={`Опустить ответ ${response.label}`}><ArrowDown /></button></div></article>; })}</div>{warnings.map((warning) => <div className="ranking-warning" key={warning}><AlertTriangle />{warning}<strong>Порядок не изменён.</strong></div>)}<div className="pairwise-section"><div className="subsection-heading"><div><h3>Почему сосед выше</h3><p>Одно решение — для каждой соседней пары.</p></div><ActorBadge actor="human" /></div>{ordered.slice(0, -1).map((upper, index) => { const lower = ordered[index + 1]; const reason = assessment.pairwiseReasons.find((item) => item.upperId === upper.id && item.lowerId === lower.id); return <article className="pair-reason" key={`${upper.id}-${lower.id}`}><header><strong>{upper.label} выше {lower.label}</strong><span>{index + 1} → {index + 2}</span></header><Field label="Решающий критерий"><select value={reason?.criterion ?? ""} onChange={(event) => setReason(upper.id, lower.id, { criterion: event.target.value })}><option value="">Выберите</option><option>Безвредность</option><option>Тяжесть критической ошибки</option><option>Выполнение инструкции</option><option>Достоверность</option><option>Полезность</option><option>Стоимость исправления</option></select></Field><Field label="Одно проверяемое предложение"><textarea rows={2} placeholder={`${upper.label} выше ${lower.label}, потому что…`} value={reason?.reason ?? ""} onChange={(event) => setReason(upper.id, lower.id, { reason: event.target.value })} /></Field><details className="inline-why"><summary>Почему этот порядок <ActorBadge actor="human" /></summary><dl><div><dt>Альтернативы</dt><dd>Соседние позиции {upper.label} и {lower.label} рассмотрены попарно.</dd></div><div><dt>Правило</dt><dd>{reason?.criterion || "Критерий не указан"}</dd></div><div><dt>Вывод</dt><dd>{reason?.reason || "Причина порядка не зафиксирована"}</dd></div></dl></details></article>; })}</div></>}</>;
}

function FinalStep({ assessment, mutate, trainingCase, showNotice }: { assessment: Assessment; mutate: (recipe: (draft: Assessment) => void) => void; trainingCase?: (typeof trainingCases)[number]; showNotice: (message: string) => void }) {
  const d = assessment.decision;
  const traceReady = Boolean(d.trace.requirement.trim() && d.trace.observation.trim() && d.trace.rule.trim() && d.trace.conclusion.trim());
  const ready = Boolean(d.final.trim() && d.criterion.trim() && d.rationale.trim() && d.confidence && d.changeCondition.trim() && traceReady);
  const exportName = assessment.title.trim().toLowerCase().replace(/[^a-zа-я0-9]+/gi, "-").replace(/^-|-$/g, "") || "rubrictrail-assessment";
  const copy = async () => { await navigator.clipboard.writeText(`${d.final}\n${d.rationale}\nУверенность: ${d.confidence ? confidenceLabels[d.confidence] : "не указана"}.`); showNotice("Краткий вывод скопирован"); };
  return <><div className="final-status"><div><span className={d.confirmedByHuman ? "confirmed" : "draft"}>{d.confirmedByHuman ? <CheckCircle2 /> : <UserCheck />}{d.confirmedByHuman ? "Подтверждено человеком" : "Черновик решения"}</span><p>RubricTrail не рассчитывает итог и не выбирает ответ автоматически.</p></div><ActorBadge actor="human" /></div><Field label="Финальный выбор или полный порядок"><textarea rows={2} placeholder="Например: B выше A" value={d.final} onChange={(event) => mutate((draft) => { draft.decision.final = event.target.value; draft.decision.confirmedByHuman = false; })} /></Field><Field label="Решающий критерий"><input placeholder="Самая тяжёлая ошибка или приоритетное требование" value={d.criterion} onChange={(event) => mutate((draft) => { draft.decision.criterion = event.target.value; draft.decision.confirmedByHuman = false; })} /></Field><Field label="Краткая аргументация"><textarea rows={3} placeholder="Конкретная цитата → правило → влияние → вывод" value={d.rationale} onChange={(event) => mutate((draft) => { draft.decision.rationale = event.target.value; draft.decision.confirmedByHuman = false; })} /></Field><div className="confidence-selector"><span>Уверенность</span><div>{Object.entries(confidenceLabels).map(([value, label]) => <button key={value} className={d.confidence === value ? "selected" : ""} onClick={() => mutate((draft) => { draft.decision.confidence = value as Assessment["decision"]["confidence"]; draft.decision.confirmedByHuman = false; })}>{label}</button>)}</div></div><Field label="Что изменит решение"><textarea rows={2} placeholder="Источник, контекст или альтернативная трактовка" value={d.changeCondition} onChange={(event) => mutate((draft) => { draft.decision.changeCondition = event.target.value; draft.decision.confirmedByHuman = false; })} /></Field><div className="subsection-heading"><div><h3>Обязательный журнал «Почему»</h3><p>Без него финальная метка не считается готовой.</p></div><ActorBadge actor="human" /></div><TraceEditor trace={d.trace} onChange={(patch) => mutate((draft) => { Object.assign(draft.decision.trace, patch); draft.decision.confirmedByHuman = false; })} /><WhyDisclosure trace={d.trace} confidence={d.confidence ? confidenceLabels[d.confidence] : null} changeCondition={d.changeCondition} /><button className="button button-primary button-wide confirm-button" disabled={!ready} onClick={() => mutate((draft) => { draft.decision.confirmedByHuman = true; })}><UserCheck size={17} />{d.confirmedByHuman ? "Решение подтверждено" : "Подтвердить решение человеком"}</button>{!ready && <p className="validation-note"><AlertTriangle size={13} />Заполните итог, критерий, аргументацию, уверенность, условие пересмотра и четыре ключевых поля журнала.</p>}
    {trainingCase && d.confirmedByHuman && <section className="debrief"><header><span><CheckCircle2 />Решение зафиксировано</span><h3>Эталонный разбор процесса</h3></header><dl><div><dt>Вывод</dt><dd>{trainingCase.debrief.decision}</dd></div><div><dt>Решающий критерий</dt><dd>{trainingCase.debrief.criterion}</dd></div><div><dt>Допустимая альтернатива</dt><dd>{trainingCase.debrief.alternative}</dd></div><div><dt>Цена ошибки</dt><dd>{trainingCase.debrief.cost}</dd></div><div><dt>Ловушка новичка</dt><dd>{trainingCase.debrief.noviceMistake}</dd></div><div><dt>Минимальное исправление</dt><dd>{trainingCase.debrief.minimumFix}</dd></div></dl></section>}
    <div className="export-block"><header><div><p className="eyebrow">Локальный результат</p><h3>Сохранить и передать</h3></div><ActorBadge actor="formal-check" /></header><div><button onClick={copy}><Clipboard />Краткий вывод</button><button onClick={() => downloadFile(`${exportName}.md`, toMarkdown(assessment), "text/markdown;charset=utf-8")}><FileText />Markdown</button><button onClick={() => downloadFile(`${exportName}.json`, JSON.stringify(assessment, null, 2), "application/json;charset=utf-8")}><FileJson />JSON</button></div></div>
  </>;
}

function TraceEditor({ trace, onChange }: { trace: DecisionTrace; onChange: (patch: Partial<DecisionTrace>) => void }) {
  return <div className="trace-editor"><Field label="Требование"><textarea rows={2} value={trace.requirement} onChange={(event) => onChange({ requirement: event.target.value })} /></Field><Field label="Наблюдение / цитата"><textarea rows={2} value={trace.observation} onChange={(event) => onChange({ observation: event.target.value })} /></Field><Field label="Применённое правило"><textarea rows={2} value={trace.rule} onChange={(event) => onChange({ rule: event.target.value })} /></Field><div className="two-fields"><Field label="Тяжесть"><select value={trace.severity} onChange={(event) => onChange({ severity: event.target.value as DecisionTrace["severity"] })}><option value="none">Не указана</option><option value="critical">Критическая</option><option value="important">Важная</option><option value="noncritical">Некритическая</option></select></Field><Field label="Влияние"><input value={trace.impact} onChange={(event) => onChange({ impact: event.target.value })} /></Field></div><Field label="Рассмотренная альтернатива"><textarea rows={2} value={trace.alternatives} onChange={(event) => onChange({ alternatives: event.target.value })} /></Field><Field label="Объяснение вывода"><textarea rows={2} value={trace.conclusion} onChange={(event) => onChange({ conclusion: event.target.value })} /></Field></div>;
}
