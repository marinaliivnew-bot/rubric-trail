import { BookOpenCheck, FlaskConical, FolderClock, Home, Info, Menu, Route, X } from "lucide-react";
import { useState } from "react";
import { NavLink, Route as RouterRoute, Routes } from "react-router-dom";
import { AssessmentPage } from "./AssessmentPage";
import { AboutPage, DashboardPage, DemoCasePage, HistoryPage, MethodologyPage, OriginPage, RubricPage, TrainingPage } from "./Pages";

const navigation = [
  { to: "/", label: "Главная", icon: Home },
  { to: "/history", label: "История", icon: FolderClock },
  { to: "/training", label: "Тренировка", icon: FlaskConical },
  { to: "/rubric", label: "Рубрика", icon: BookOpenCheck },
  { to: "/origin", label: "Как создана", icon: Route },
  { to: "/about", label: "О проекте", icon: Info }
];

export function App() {
  const [open, setOpen] = useState(false);
  return (
    <div className="app-shell">
      <header className="app-header">
        <NavLink to="/" className="brand" aria-label="RubricTrail, главная"><span className="brand-mark">RT</span><span>RubricTrail<small>рабочее место AI‑тренера</small></span></NavLink>
        <nav className={open ? "main-nav is-open" : "main-nav"} aria-label="Основная навигация">
          {navigation.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} onClick={() => setOpen(false)} end={to === "/"}><Icon size={16} />{label}</NavLink>)}
        </nav>
        <div className="header-proof"><span className="privacy-dot" />Локально · без AI/API</div>
        <button className="menu-button" onClick={() => setOpen((value) => !value)} aria-label="Открыть меню">{open ? <X /> : <Menu />}</button>
      </header>
      <Routes>
        <RouterRoute path="/" element={<DashboardPage />} />
        <RouterRoute path="/assessment/:id" element={<AssessmentPage />} />
        <RouterRoute path="/history" element={<HistoryPage />} />
        <RouterRoute path="/training" element={<TrainingPage />} />
        <RouterRoute path="/demo/:caseId" element={<DemoCasePage />} />
        <RouterRoute path="/rubric" element={<RubricPage />} />
        <RouterRoute path="/methodology" element={<MethodologyPage />} />
        <RouterRoute path="/origin" element={<OriginPage />} />
        <RouterRoute path="/about" element={<AboutPage />} />
      </Routes>
      <footer className="app-footer">Независимый учебный прототип Марины Лийв · Не является продуктом Яндекса и не связан с Яндексом.</footer>
    </div>
  );
}
