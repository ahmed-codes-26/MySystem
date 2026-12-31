import { useLocation } from 'react-router';
import PageSkeleton from './PageSkeleton';

export default function ShellSkeleton({ label = 'Loading MySystem', showSidebar = true }) {
  const { pathname } = useLocation();
  const finance = pathname === '/finance';
  const actions = finance || pathname === '/passwords';

  return <div className="shell-skeleton" role="status" aria-label={label} aria-busy="true">
    {showSidebar && <aside className="sidebar skeleton-sidebar" aria-hidden="true">
      <div className="skeleton-bar skeleton-brand"/>
      <div className="skeleton-nav">{Array.from({ length: 6 }, (_, index) => <div className="skeleton-bar" key={index}/>)}</div>
      <div className="skeleton-sidebar-bottom"><div className="skeleton-bar"/><div className="skeleton-bar"/></div>
    </aside>}
    <div className="app-main" aria-hidden="true">
      <div className="topbar"><div className="nav-main flex items-center gap-3">
        <div className="skeleton-bar skeleton-heading"/>
        <div className="skeleton-bar skeleton-menu"/>
        {actions && <div className={`page-actions skeleton-actions${finance ? ' skeleton-actions--finance' : ''}`}>
          {finance && <><div className="skeleton-bar"/><div className="skeleton-bar"/></>}
          <div className="skeleton-bar"/>
        </div>}
      </div></div>
      <main><PageSkeleton/></main>
    </div>
  </div>;
}
