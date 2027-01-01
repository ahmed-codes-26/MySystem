import Button from '../Button';
import ShellSkeleton from '../ShellSkeleton';
import PageMotion from '../PageMotion';
import { AppReadyContext } from '../../context/AppReadyContext';
import { useLocation } from 'react-router';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Sidebar from './Sidebar';
import Icon from '../Icon';
const pageNames = { '/finance': 'Finance', '/passwords': 'Passwords', '/memories': 'Memories', '/tips': 'Tips and Tricks', '/year-letter': 'Year Letter', '/settings': 'Settings' };
export default function AppShell({ children }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const visit = useMemo(() => ({ pathname }), [pathname]);
  const [readyVisit, setReadyVisit] = useState(null);
  const starting = readyVisit === null;
  const loading = readyVisit !== visit;
  const ready = useCallback(() => setReadyVisit(visit), [visit]);
  const main = useRef(null);

  useLayoutEffect(() => { main.current.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);

  return <AppReadyContext.Provider value={ready}>
    {loading && <ShellSkeleton showSidebar={starting} label={`Loading ${pageNames[pathname] ?? 'Habit Tracking'}`}/>}
    <div className={`shell-navigation ${starting ? 'booting' : 'boot-ready'}`} inert={starting} aria-hidden={starting || undefined}>
      <Sidebar open={open} close={() => setOpen(false)}/>
    </div>
    <div className={`shell-boot-content ${loading ? 'booting' : 'boot-ready'}`} inert={loading} aria-hidden={loading || undefined}>
      <div className={`app-main${pathname === '/passwords' ? ' app-main--passwords' : ''}`} ref={main}>
        <header className="topbar"><div className="nav-main flex items-center gap-3">
          <Button variant="icon" className="menu-button" onClick={() => setOpen(!open)} aria-label="Toggle navigation" aria-expanded={open}><Icon name="menu"/></Button>
          <span className="mobile-brand">My<span>System</span></span>
          <span className="breadcrumb">{pageNames[pathname] ?? 'Habit Tracking'}</span>
          <div id="page-actions" className="page-actions"/>
        </div></header>
        <main id="main-content"><PageMotion key={pathname} ready={!loading}>{children}</PageMotion></main>
        <footer className="page-footer"><span>MySystem <span>·</span> Built around you.</span><span>One day at a time.</span></footer>
      </div>
    </div>
  </AppReadyContext.Provider>;
}
