import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { CalendarClock, FileText, Map, NotebookPen, Settings2, Sunrise } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useStore } from '../state/store';
import { Logo } from './Logo';
import { LangSwitch } from './LangSwitch';
import { LockScreen } from './LockScreen';
import { WhoBar } from './WhoBar';

export function AppShell() {
  const { t, space, lock } = useStore();
  const loc = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  // move focus to the page on route change so screen readers announce it
  useEffect(() => {
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [loc.pathname]);

  const nav = [
    { to: '/app', end: true, icon: Sunrise, label: t.nav.today },
    { to: '/app/map', icon: Map, label: t.nav.map },
    { to: '/app/journal', icon: NotebookPen, label: t.nav.journal },
    { to: '/app/report', icon: FileText, label: t.nav.report },
    { to: '/app/budget', icon: CalendarClock, label: t.nav.budget },
    { to: '/app/settings', icon: Settings2, label: t.nav.settings },
  ];

  return (
    <div className="shell">
      <a className="skip" href="#main">
        {t.common.skip}
      </a>

      <aside className="rail" aria-label={t.nav.menu}>
        <Link viewTransition to="/" className="rail__logo" aria-label={t.nav.landing}>
          <Logo />
        </Link>
        <nav className="rail__nav">
          {nav.map(({ to, end, icon: Icon, label }) => (
            <NavLink viewTransition key={to} to={to} end={end} className="rail__link">
              <Icon aria-hidden="true" strokeWidth={1.75} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="rail__foot">
          <Link viewTransition to="/sos" className="btn btn--sos btn--block rail__sos">
            <span className="sos-dot" aria-hidden="true" />
            {t.nav.sos}
          </Link>
          <LangSwitch />
        </div>
      </aside>

      <header className="topbar">
        <Link viewTransition to="/" aria-label={t.nav.landing}>
          <Logo />
        </Link>
        <div className="topbar__end">
          <LangSwitch compact />
          <NavLink viewTransition to="/app/budget" className="iconbtn" aria-label={t.nav.budget}>
            <CalendarClock strokeWidth={1.75} />
          </NavLink>
          <NavLink viewTransition to="/app/settings" className="iconbtn" aria-label={t.nav.settings}>
            <Settings2 strokeWidth={1.75} />
          </NavLink>
        </div>
      </header>

      <main id="main" className="main" ref={mainRef} tabIndex={-1}>
        <WhoBar />
        {space === 'real' && lock === 'locked' && loc.pathname !== '/app/map' ? <LockScreen /> : <Outlet />}
      </main>

      <nav className="tabbar" aria-label={t.nav.menu}>
        {nav.slice(0, 2).map(({ to, end, icon: Icon, label }) => (
          <NavLink viewTransition key={to} to={to} end={end} className="tabbar__link">
            <Icon aria-hidden="true" strokeWidth={1.75} />
            <span>{label}</span>
          </NavLink>
        ))}
        <Link viewTransition to="/sos" className="tabbar__sos" aria-label={t.nav.sos}>
          <span>SOS</span>
        </Link>
        {nav.slice(2, 4).map(({ to, icon: Icon, label }) => (
          <NavLink viewTransition key={to} to={to} className="tabbar__link">
            <Icon aria-hidden="true" strokeWidth={1.75} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
