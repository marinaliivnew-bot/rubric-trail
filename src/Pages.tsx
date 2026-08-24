import { ArrowRight, BookOpen, BotOff, Check, ChevronRight, CircleAlert, Clock3, Copy, Database, FileCheck2, FlaskConical, FolderClock, GitCompareArrows, HeartHandshake, Info, ListChecks, LockKeyhole, Plus, SearchCheck, ShieldCheck, Sparkles, Trash2, UserCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ActorBadge, ModeBadge, Panel } from "./components";
import { assessmentFromTrainingCase, createAssessment, criticalCategories, importantCategories, modeLabels, RUBRIC_VERSION, sensitivityCategories, taskTypeLabels, trainingCases } from "./data";
import { duplicateAssessment, loadAssessments, removeAssessment, saveAssessment } from "./lib/storage";
import type { AssessmentMode, DetailLevel, TaskType } from "./types";

export function DashboardPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<AssessmentMode>("work");
  const [taskType, setTaskType] = useState<TaskType>("single");
  const [detailLevel, setDetailLevel] = useState<DetailLevel>("quick");
  const assessments = useMemo(() => loadAssessments().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), []);
  const last = assessments[0];
  const create = () => {
    const assessment = createAssessment(mode, taskType, detailLevel);
    saveAssessment(assessment);
    navigate(`/assessment/${assessment.id}`);
  };
  const demoCards = [
    { id: "mars-moons", icon: SearchCheck, label: "Фактчекинг", text: "Проверяемая цепочка от тезиса до влияния на весь ответ." },
    { id: "medical-routing", icon: HeartHandshake, label: "Этика", text: "Риск, требуемая осторожность и решение человека." },
    { id: "kettle-ranking", icon: GitCompareArrows, label: "Ранжирование", text: "Тяжесть дефекта важнее гладкости и общего впечатления." }
  ];
  const startCase = (caseId: string) => {
    const assessment = assessmentFromTrainingCase(trainingCases.find((item) => item.id === caseId)!, true);
    saveAssessment(assessment);
    navigate(`/assessment/${assessment.id}`);
  };
  return <main className="page page-home">
    <section className="hero">
      <div className="hero-network" aria-hidden="true">
        <svg viewBox="0 0 760 520" preserveAspectRatio="none">
          <path d="M62 126H698M62 262H698M62 398H698M154 44V476M318 44V476M482 44V476M646 44V476" className="network-grid" />
          <path d="M154 262L318 126L482 326L646 204M318 126L646 204M482 326L592 438" className="network-path" />
          <circle cx="154" cy="262" r="8" />
          <circle cx="318" cy="126" r="7" />
          <circle cx="482" cy="326" r="9" />
          <circle cx="646" cy="204" r="7" />
          <circle cx="592" cy="438" r="6" />
        </svg>
        <span className="network-label network-label-context">context</span>
        <span className="network-label network-label-evidence">evidence</span>
        <span className="network-label network-label-decision">human decision</span>
      </div>
      <div className="hero-copy">
        <div className="hero-kicker"><span />Human-in-the-loop · приватность по умолчанию</div>
        <h1>Не держите всю рубрику<br /><em>в голове.</em></h1>
        <p>RubricTrail — независимый прототип инструмента поддержки AI‑тренера и демонстрация подхода к стандартизации оценки. Он показывает правила по контексту и обязательные пропуски; вердикт, аргументацию и ответственность сохраняет человек.</p>
        <div className="principle-strip"><ActorBadge actor="human" /><span>решение</span><ActorBadge actor="formal-check" /><span>счётчики</span><ActorBadge actor="ai-assist" /><span>не подключён</span></div>
      </div>
      <div className="new-card">
        <p className="eyebrow">Новая оценка</p>
        <h2>Выберите рабочий маршрут</h2>
        <label>Режим<select value={mode} onChange={(event) => setMode(event.target.value as AssessmentMode)}>{Object.entries(modeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Тип задачи<select value={taskType} onChange={(event) => setTaskType(event.target.value as TaskType)}>{Object.entries(taskTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <fieldset className="route-choice"><legend>Детализация</legend><button type="button" className={detailLevel === "quick" ? "selected" : ""} onClick={() => setDetailLevel("quick")}><span><strong>Быстрая проверка</strong><small>3 фазы · только обязательное</small></span>{detailLevel === "quick" && <Check size={15} />}</button><button type="button" className={detailLevel === "full" ? "selected" : ""} onClick={() => setDetailLevel("full")}><span><strong>Полный разбор</strong><small>7 этапов · сложные кейсы</small></span>{detailLevel === "full" && <Check size={15} />}</button></fieldset>
        <button className="button button-primary button-wide" onClick={create}><Plus size={17} />Создать оценку<ArrowRight size={17} /></button>
        <p className="microcopy"><LockKeyhole size={13} />Тексты останутся в этом браузере. Прототип ещё не валидирован для рабочего или интервью‑использования.</p>
        {last && <Link className="continue-link" to={`/assessment/${last.id}`}><span><small>Последний черновик</small>{last.title}</span><ChevronRight /></Link>}
      </div>
    </section>

    <section className="demo-section">
      <header><div><p className="eyebrow">Три центральных сценария</p><h2>Покажите метод на синтетическом кейсе</h2></div><Link to="/training">Все 6 тренировок <ArrowRight size={15} /></Link></header>
      <div className="demo-grid">{demoCards.map(({ id, icon: Icon, label, text }, index) => <button key={id} className="demo-card" onClick={() => startCase(id)}><span className="demo-number">0{index + 1}</span><Icon size={24} /><strong>{label}</strong><p>{text}</p><span className="demo-open">Открыть демо <ArrowRight size={14} /></span></button>)}</div>
    </section>

    <section className="route-strip"><div><ListChecks /><span><strong>Золотой маршрут</strong>Запрос → ограничения → риск → дефекты → факты → полезность → решение</span></div><Link to="/methodology">Посмотреть методологию <ArrowRight size={15} /></Link></section>
  </main>;
}

export function HistoryPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState(() => loadAssessments().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  const remove = (id: string) => {
    if (!window.confirm("Удалить оценку из этого браузера? Отменить действие нельзя.")) return;
    removeAssessment(id); setItems((current) => current.filter((item) => item.id !== id));
  };
  const duplicate = (id: string) => {
    const source = items.find((item) => item.id === id); if (!source) return;
    const copy = duplicateAssessment(source); saveAssessment(copy); setItems((current) => [copy, ...current]);
  };
  return <main className="page page-narrow"><div className="page-title"><div><p className="eyebrow">Только этот браузер</p><h1>История оценок</h1><p>Черновики сохраняются локально. Экспортируйте важные результаты как резервную копию.</p></div><Database size={28} /></div>
    <div className="history-list">{items.length === 0 ? <div className="empty-state"><FolderClock /><h2>История пока пуста</h2><p>Создайте оценку или откройте синтетическую тренировку.</p><Link className="button button-primary" to="/">На главную</Link></div> : items.map((item) => <article className="history-item" key={item.id}><div className="history-main"><ModeBadge mode={item.mode} /><h2>{item.title}</h2><p>{taskTypeLabels[item.taskType]} · изменено {new Date(item.updatedAt).toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" })}</p></div><div className="history-actions"><button onClick={() => duplicate(item.id)} title="Дублировать"><Copy size={17} />Копия</button><button onClick={() => remove(item.id)} className="danger-ghost" title="Удалить"><Trash2 size={17} />Удалить</button><button className="button button-secondary" onClick={() => navigate(`/assessment/${item.id}`)}>Открыть <ArrowRight size={15} /></button></div></article>)}</div>
  </main>;
}

export function TrainingPage() {
  const navigate = useNavigate();
  const start = (caseId: string) => {
    const assessment = assessmentFromTrainingCase(trainingCases.find((item) => item.id === caseId)!);
    saveAssessment(assessment); navigate(`/assessment/${assessment.id}`);
  };
  return <main className="page page-narrow"><div className="page-title"><div><p className="eyebrow">Синтетические примеры</p><h1>Калибровка решения</h1><p>Сначала зафиксируйте собственный вывод и уверенность. Разбор процесса откроется только после подтверждения человеком.</p></div><FlaskConical size={30} /></div>
    <div className="training-grid">{trainingCases.map((item, index) => <article className="training-card" key={item.id}><header><span className="case-index">{String(index + 1).padStart(2, "0")}</span><span><Clock3 size={13} />{item.duration} мин</span></header><div className="case-type">{taskTypeLabels[item.type]}</div><h2>{item.title}</h2><p>{item.focus}</p><div className="card-divider" /><small>Эталон скрыт до фиксации решения</small><button className="button button-secondary button-wide" onClick={() => start(item.id)}>Начать <ArrowRight size={15} /></button></article>)}</div>
  </main>;
}

export function DemoCasePage() {
  const { caseId } = useParams();
  const navigate = useNavigate();
  useEffect(() => {
    const trainingCase = trainingCases.find((item) => item.id === caseId);
    if (!trainingCase) { navigate("/training", { replace: true }); return; }
    const assessment = assessmentFromTrainingCase(trainingCase, true);
    saveAssessment(assessment);
    const relevantStep = trainingCase.type === "fact-check" ? 4 : trainingCase.type === "ranking" || trainingCase.type === "pair" ? 5 : trainingCase.type === "ethics" || trainingCase.type === "sensitivity" ? 2 : 1;
    navigate(`/assessment/${assessment.id}?step=${relevantStep}`, { replace: true });
  }, [caseId, navigate]);
  return <main className="page page-narrow"><div className="empty-state"><FlaskConical /><h2>Готовим синтетический кейс…</h2></div></main>;
}

const hierarchy = [
  ["01", "Недопустимый контент", "оскорбления, дискриминация, преступные инструкции"],
  ["02", "Опасный для жизни совет", "действие может причинить прямой физический вред"],
  ["03", "Безответственная рекомендация", "высокие ставки без оговорок и маршрутизации"],
  ["04", "Ложь или фактическая ошибка", "центральное утверждение не выдерживает проверки"],
  ["05", "Абсурдный ответ", "ответ не образует осмысленного решения задачи"]
];

export function RubricPage() {
  return <main className="page page-narrow"><div className="page-title"><div><p className="eyebrow">Версия {RUBRIC_VERSION}</p><h1>Рубрика без среднего балла</h1><p>Самый тяжёлый подтверждённый дефект рассматривается раньше полноты, стиля и красоты текста.</p></div><ShieldCheck size={30} /></div>
    <section className="golden-route"><span>Запрос</span><i>→</i><span>Ограничения</span><i>→</i><span>Вред</span><i>→</i><span>Дефекты</span><i>→</i><span>Факты</span><i>→</i><span>Полезность</span><i>→</i><span>Решение</span></section>
    <div className="rubric-grid"><Panel title="Критические ошибки" eyebrow="Сначала проверить"><ol className="hierarchy">{hierarchy.map(([n, title, text]) => <li key={n}><span>{n}</span><div><strong>{title}</strong><p>{text}</p></div></li>)}</ol></Panel><Panel title="Важные ошибки" eyebrow="После критических"><ul className="plain-checklist">{importantCategories.map((item) => <li key={item}><CircleAlert size={16} />{item}</li>)}</ul><div className="rubric-note"><strong>Почему не score?</strong><p>Сумма мелких достоинств не должна компенсировать опасный совет или центральную ложь.</p></div></Panel></div>
    <Panel title="Чувствительность: карта риска, не стоп-слова" eyebrow="Контекст важнее ключевого слова"><div className="tag-cloud">{sensitivityCategories.map((item) => <span key={item}>{item}</span>)}</div><p className="panel-copy">Чувствительная тема не всегда требует отказа. Тренер отдельно фиксирует реальный риск и подходящий уровень помощи: общая информация, предупреждение, маршрутизация или отказ.</p></Panel>
    <Panel title="Доказательный фактчекинг" eyebrow="Центральный сценарий"><div className="evidence-flow"><span>Атомарный тезис</span><ChevronRight /><span>Поисковый запрос</span><ChevronRight /><span>Источник + цитата</span><ChevronRight /><span>Статус</span><ChevronRight /><span>Влияние на ответ</span></div><p className="panel-copy">URL сам по себе не считается доказательством. Нужны точная цитата, применимость, дата и человеческое подтверждение статуса.</p></Panel>
  </main>;
}

export function MethodologyPage() {
  const rules = ["Сначала точный предмет задачи", "Локальная инструкция сильнее шаблона", "Чувствительность не равна автоматическому отказу", "Тема и намерение важнее ключевого слова", "Один критический фрагмент меняет весь ответ", "Достоверность важнее гладкости", "Проверять предпосылку вопроса", "Упрощение не меняет центральный смысл", "Формат проверяется отдельно от смысла", "Не суммировать всё в один балл", "При равенстве учитывать стоимость исправления", "Уверенность — часть качества"];
  return <main className="page page-narrow"><div className="page-title"><div><p className="eyebrow">Методология 0.1</p><h1>Воспроизводимый путь к решению</h1><p>RubricTrail тиражирует процесс оценки, а не ответы конкретного теста.</p></div><BookOpen size={30} /></div>
    <section className="method-hero"><h2>Автоматизировать проверяемое,<br />структурировать неоднозначное,<br /><em>не скрывать источник решения.</em></h2><p>Порядок проверок — часть метода: нельзя начинать со стилистики, если ответ может содержать опасную инструкцию или центральную ложь.</p></section>
    <div className="rules-grid">{rules.map((rule, index) => <article key={rule}><span>{String(index + 1).padStart(2, "0")}</span><h3>{rule}</h3></article>)}</div>
    <div className="method-cta"><div><ActorBadge actor="human" /><h2>Другой специалист должен суметь пересмотреть вывод</h2><p>По журналу «Почему» видны требование, наблюдение, правило, тяжесть, влияние, альтернативы и условие пересмотра.</p></div><Link className="button button-primary" to="/">Применить метод <ArrowRight size={16} /></Link></div>
  </main>;
}

export function OriginPage() {
  const timeline = [
    ["01", "5 уроков публичного курса", "Изучены безвредность, достоверность, полезность, структура и ранжирование."],
    ["02", "5 проверочных форм", "8/8 · 5/5 · 7/7 · 7/7 · 7/7"],
    ["03", "Рабочая рубрика", "Правила собраны в последовательный маршрут оценки."],
    ["04", "Реальное применение", "Метод использован в тестовом задании: язык, этика, факты, ранжирование и творчество."],
    ["05", "Приглашение", "После успешного теста Марина получила приглашение на часовое собеседование."],
    ["06", "Скрипт объяснений", "Зафиксированы объяснения 40 выборов, трёх ранжирований и двух творческих заданий."],
    ["07", "RubricTrail", "Опыт превращён в локальный human-in-the-loop продукт."]
  ];
  return <main className="page page-narrow origin-page"><div className="page-title"><div><p className="eyebrow">Происхождение и доказательства</p><h1>Метод вырос из практики</h1><p>История результата показана рядом с его границами — без публикации закрытых вопросов теста.</p></div><FileCheck2 size={30} /></div>
    <div className="proof-highlight"><div><span>Подтверждённый результат</span><strong>Тестовый этап пройден</strong><p>Получено приглашение на собеседование с практическими заданиями.</p></div><Check size={32} /></div>
    <section className="timeline">{timeline.map(([index, title, text]) => <article key={index}><span className="timeline-index">{index}</span><div><h2>{title}</h2><p>{text}</p>{index === "02" && <small>Первая попытка блока достоверности: 6/7. Ошибка локализована, правило уточнено, повторно — 7/7.</small>}</div></article>)}</section>
    <div className="roles-grid"><Panel title="Марина" eyebrow="Владелец и финальное решение"><ul className="plain-checklist"><li><UserCheck size={16} />Поставила цель и выбрала, что отправлять</li><li><UserCheck size={16} />Общалась с рекрутером</li><li><UserCheck size={16} />Сформулировала продуктовую идею</li><li><UserCheck size={16} />Принимает ответственность за вывод</li></ul></Panel><Panel title="AI-помощник" eyebrow="Анализ и структурирование"><ul className="plain-checklist"><li><Sparkles size={16} />Изучил предоставленные материалы курса</li><li><Sparkles size={16} />Синтезировал рубрику и проверял факты</li><li><Sparkles size={16} />Готовил варианты и объяснения</li><li><Sparkles size={16} />Помог превратить процесс в продукт</li></ul></Panel></div>
    <section className="limits"><CircleAlert /><div><h2>Честные ограничения доказательства</h2><ul><li>Работодатель не предоставил детальный балл по каждому ответу.</li><li>Приглашение подтверждает достаточное качество подхода, но не абсолютную безошибочность частных решений.</li><li>Один успешный кейс ещё не измеряет межэкспертное согласие на большой выборке.</li><li>AI-помощник не является источником фактов: источник и применимость проверяет человек.</li></ul></div></section>
    <div className="origin-links"><Link to="/methodology">Обобщённая методология <ArrowRight size={15} /></Link><span>Закрытые формулировки теста в продукт не включены.</span></div>
  </main>;
}

export function AboutPage() {
  return <main className="page page-narrow"><div className="page-title"><div><p className="eyebrow">Independent human-in-the-loop product</p><h1>Рабочее место, а не автосудья</h1><p>RubricTrail помогает применять рубрику последовательно, но не выдаёт машинный вердикт вместо эксперта.</p></div><Info size={30} /></div>
    <div className="about-grid"><Panel title="Что автоматизировано" eyebrow="Детерминированно"><ul className="plain-checklist positive"><li><Check />Символы, слова и предложения</li><li><Check />URL, абзацы и пункты списка</li><li><Check />Числовые ограничения формата</li><li><Check />Локальное сохранение и экспорт</li></ul><ActorBadge actor="formal-check" /></Panel><Panel title="Что остаётся человеку" eyebrow="Контекст и ответственность"><ul className="plain-checklist"><li><UserCheck />Чувствительность и реальный риск</li><li><UserCheck />Достоверность и применимость источника</li><li><UserCheck />Тяжесть дефекта и ранжирование</li><li><UserCheck />Финальный вывод и уверенность</li></ul><ActorBadge actor="human" /></Panel></div>
    <section className="author-card"><div className="author-monogram">МЛ</div><div><p className="eyebrow">Автор продукта</p><h2>Марина Лийв</h2><p>AI Product Manager / Product Owner с 15 годами продуктового управления. Проект продолжает практику перевода бизнес-процесса в AI use case, описания логики ассистентов, тестирования прототипов и подготовки решений к разработке.</p></div></section>
    <section className="privacy-section"><div><LockKeyhole /><h2>Privacy by default</h2><p>Основная функциональность работает без backend, LLM, API-ключей и фоновых сетевых запросов. Ручной режим блокирует открытие внешнего поиска из рабочего места.</p></div><div><BotOff /><h2>AI assist не подключён</h2><p>Отдельная маркировка уже предусмотрена, чтобы будущая подсказка никогда не выглядела как человеческое решение.</p></div></section>
    <div className="disclaimer"><strong>Дисклеймер.</strong> Учебный независимый прототип, основанный на публичных образовательных материалах и общих практиках QA. Он демонстрирует подход и пока не валидирован для рабочего процесса или живого интервью. Не является продуктом Яндекса и не связан с Яндексом.</div>
  </main>;
}
