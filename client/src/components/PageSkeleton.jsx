import {useLocation} from 'react-router';
import DashboardSkeleton from './DashboardSkeleton';
export default function PageSkeleton(){
 const {pathname}=useLocation();
 if(pathname==='/year-letter')return <div className="dashboard dashboard-skeleton" role="status" aria-label="Loading Year Letter" aria-busy="true"><section className="card skeleton-progress"><div className="skeleton-bar skeleton-title"/><div className="skeleton-bar skeleton-chart"/></section></div>;
 if(pathname==='/memories')return <div className="dashboard dashboard-skeleton" role="status" aria-label="Loading Memories" aria-busy="true"><section className="card skeleton-progress"><div className="skeleton-bar skeleton-title"/>{Array.from({length:4},(_,i)=><div className="skeleton-bar skeleton-account-row" key={i}/>)}</section></div>;
 if(pathname==='/finance')return <div className="dashboard dashboard-skeleton" role="status" aria-label="Loading Finance" aria-busy="true">
   <section className="skeleton-transactions">
     <div className="skeleton-transaction-heading"><div className="skeleton-bar skeleton-heading"/>
       <div className="skeleton-transaction-filters">{Array.from({length:4},(_,index)=><div className="skeleton-bar" key={index}/>)}</div>
     </div>
     <div className="card skeleton-progress">{Array.from({length:3},(_,index)=><div className="skeleton-row" key={index}><div className="skeleton-bar"/><div className="skeleton-bar"/></div>)}</div>
   </section>
   <div className="skeleton-finance-stats">{Array.from({length:4},(_,index)=><section className="card skeleton-progress" key={index}><div className="skeleton-bar"/><div className="skeleton-bar"/></section>)}</div>
   <section className="card skeleton-progress"><div className="skeleton-bar"/></section>
 </div>;
 if(pathname==='/tips')return <div className="dashboard dashboard-skeleton skeleton-tips" role="status" aria-label="Loading Tips and Tricks" aria-busy="true">
   <div className="skeleton-transaction-heading"><div className="skeleton-bar skeleton-heading"/><div className="skeleton-bar"/></div>
   <section className="card skeleton-progress">{Array.from({length:3},(_,index)=><div className="skeleton-bar skeleton-account-row" key={index}/>)}</section>
 </div>;
 if(pathname==='/passwords')return <div className="accounts-panes dashboard-skeleton" role="status" aria-label="Loading accounts" aria-busy="true"><section className="card skeleton-progress"><div className="skeleton-bar"/>{Array.from({length:4},(_,i)=><div className="skeleton-bar skeleton-account-row" key={i}/>)}</section><section className="card skeleton-progress"><div className="skeleton-bar skeleton-title"/>{Array.from({length:3},(_,i)=><div className="skeleton-bar skeleton-account-row" key={i}/>)}</section></div>;
 if(pathname==='/settings'||pathname==='/habits')return <div className="dashboard dashboard-skeleton" role="status" aria-label="Loading settings" aria-busy="true"><section className="card skeleton-progress"><div className="skeleton-bar skeleton-title"/><div className="skeleton-bar skeleton-chart"/></section><section className="card skeleton-progress">{Array.from({length:6},(_,i)=><div className="skeleton-bar skeleton-account-row" key={i}/>)}</section></div>;
 return <DashboardSkeleton/>;
}
