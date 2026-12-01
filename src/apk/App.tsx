import {useEffect,useRef,useState,lazy,Suspense} from 'react';
import {ArrowLeft,Menu,X,Search} from 'lucide-react';
import {portalForRole,portalHome,portalNames,moduleCatalog} from '../../shared/portals';
import {Login} from './Login';
import {features,featureByKey,available,navigation,activeTab,groups,type Row} from './catalog';
import {Icon,Loading,Tile} from './ui';
import {ApkScreen} from './Screens';
const Portal=lazy(()=>import('../Portal').then(m=>({default:m.Portal})));
const custom=new Set(['overview',...Object.keys(groups),'attendance-calendar','results','fee-history','support']);
function dirtyAttendance(){return !!document.querySelector('.rw-review-state.is-pending');}
export function ApkApp(){
 const [route,setRoute]=useState(location.hash.slice(1)||'/login/admin'),[user,setUser]=useState<Row|null>(null),[message,setMessage]=useState(''),[drawer,setDrawer]=useState(false),[search,setSearch]=useState('');
 const previous=useRef(route);
 useEffect(()=>{
  if(!drawer)return;const previousFocus=document.activeElement as HTMLElement;
  const key=(event:KeyboardEvent)=>{if(event.key==='Escape')setDrawer(false);if(event.key==='Tab'){const nodes=Array.from(document.querySelectorAll<HTMLElement>('.apk-drawer button,.apk-drawer input,.apk-drawer a[href]')).filter(node=>!node.hasAttribute('disabled'));const first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}}};
  const oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';document.addEventListener('keydown',key);
  return()=>{document.body.style.overflow=oldOverflow;document.removeEventListener('keydown',key);previousFocus?.focus();};
 },[drawer]);
 useEffect(()=>{
  const change=()=>{const next=location.hash.slice(1)||'/login/admin';if(next!==previous.current&&dirtyAttendance()&&!window.confirm('Leave this screen and discard unsaved attendance changes?')){history.replaceState(null,'',`#${previous.current}`);return;}previous.current=next;setRoute(next);setDrawer(false);setSearch('');window.scrollTo(0,0);};
  const expired=()=>{setUser(null);setMessage('Your session has expired. Please sign in again.');location.hash='/login/admin';};
  window.addEventListener('hashchange',change);window.addEventListener('apk-session-expired',expired);
  return()=>{window.removeEventListener('hashchange',change);window.removeEventListener('apk-session-expired',expired);};
 },[]);
 const auth=route.startsWith('/login')||route.startsWith('/activate/');
 const kind=user?portalForRole(user.role):'admin',screen=route.split('/')[2]?.split('?')[0]||'overview';
 useEffect(()=>{
  if(auth)return;
  if(!user){location.hash='/login/admin';return;}
  if(route.split('/')[1]!==kind||(!featureByKey[screen]&&!groups[screen]&&!moduleCatalog[screen]))location.hash=portalHome(user.role);
 },[route,user,auth,kind,screen]);
 if(!user||auth)return <Login route={auth?route:'/login/admin'} message={message} onSuccess={value=>{setUser(value);setMessage('');}}/>;
 const nav=navigation(user.role),feature=featureByKey[screen],access=!!(feature||groups[screen]||moduleCatalog[screen])&&(!feature||available(feature,user));
 const go=(key:string)=>{location.hash=portalHome(user.role,key);};
 const title=groups[screen]?.title||feature?.label||'School portal';
 const ownCustom=custom.has(screen)||!access;
 const menuItems=features.filter(f=>available(f,user)&&`${f.label} ${f.description}`.toLowerCase().includes(search.toLowerCase()));
 return <div className="apk-app">
  {ownCustom&&<header className="apk-header"><button className="apk-icon-button" aria-label="Open all features" onClick={()=>setDrawer(true)}><Menu size={23}/></button><div><span>OPEN MIND'S</span><strong>{screen==='overview'?portalNames[kind]+' portal':title}</strong></div><button className="apk-icon-button" aria-label="Open notifications" onClick={()=>go('notifications')}><Icon name="bell"/></button><button className="apk-avatar" aria-label="Your profile" onClick={()=>go('profile')}>{user.name.slice(0,2).toUpperCase()}</button></header>}
  {ownCustom?<main className="apk-content">{screen!=='overview'&&<button className="apk-back" onClick={()=>go('overview')}><ArrowLeft size={16}/> Home</button>}<ApkScreen key={`${user.id}:${screen}`} screen={screen} user={user} go={go} access={access}/></main>:<Suspense fallback={<Loading/>}><Portal route={route} user={user} onLogout={()=>{setUser(null);setMessage('You have signed out securely.');location.hash=`/login/${kind}`;}}/></Suspense>}
  <nav className="apk-bottom-nav" aria-label="Main app navigation">{nav.map(([key,label,icon])=><button key={key} aria-current={activeTab(screen,user.role)===key?'page':undefined} onClick={()=>go(key)}><Icon name={icon}/><span>{label}</span></button>)}</nav>
  {!ownCustom&&<button className="apk-all-features" aria-label="Open all features" onClick={()=>setDrawer(true)}><Menu size={18}/> All features</button>}
  {drawer&&<div className="apk-drawer-backdrop" onClick={e=>{if(e.target===e.currentTarget)setDrawer(false);}}><section className="apk-drawer" role="dialog" aria-modal="true" aria-label="All school features"><header><div><span className="apk-eyebrow">YOUR SCHOOL WORKSPACE</span><h2>All features</h2></div><button autoFocus className="apk-icon-button" onClick={()=>setDrawer(false)} aria-label="Close dialog"><X/></button></header><label className="apk-search"><Search size={18}/><input aria-label="Search school features" placeholder="Search features…" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="apk-drawer-list">{menuItems.map(f=><Tile key={f.key} title={f.label} description={f.description} icon={f.icon} onClick={()=>go(f.key)}/>)}</div></section></div>}
 </div>;
}
