import {useEffect,useRef,useState,lazy,Suspense} from 'react';
import {useStudentAccount, useStudentSync} from '../student-sync';
import {canAccessModule} from '../../shared/portals';
import {ArrowLeft,Menu} from 'lucide-react';
import {portalForRole,portalHome,portalNames,moduleCatalog} from '../../shared/portals';
import {Login} from './Login';
import {featureByKey,available,navigation,activeTab,groups,type Row} from './catalog';
import {Icon,Loading} from './ui';
import {PortalSidebar} from '../PortalSidebar';
import {ApkScreen} from './Screens';
const Portal=lazy(()=>import('../Portal').then(m=>({default:m.Portal})));
const custom=new Set(['overview',...Object.keys(groups),'attendance-calendar','results','fee-history','support']);
function dirtyAttendance(){return !!document.querySelector('.rw-review-state.is-pending');}
export function ApkApp(){
 const [route,setRoute]=useState(location.hash.slice(1)||'/login/admin'),[user,setUser]=useState<Row|null>(null),[message,setMessage]=useState(''),[drawer,setDrawer]=useState(false);
 useStudentSync(!!user && canAccessModule(user.role,'students',user.permissions),user?.id||'');
 useStudentAccount(user,setUser);
 const previous=useRef(route);
 useEffect(()=>{
  const change=()=>{const next=location.hash.slice(1)||'/login/admin';if(next!==previous.current&&dirtyAttendance()&&!window.confirm('Leave this screen and discard unsaved attendance changes?')){history.replaceState(null,'',`#${previous.current}`);return;}previous.current=next;setRoute(next);setDrawer(false);window.scrollTo(0,0);};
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

 return <div className="apk-app">
  {ownCustom&&<header className="apk-header"><button className="apk-icon-button" aria-label="Open navigation" aria-expanded={drawer} onClick={()=>setDrawer(true)}><Menu size={23}/></button><div><span>OPEN MIND'S</span><strong>{screen==='overview'?portalNames[kind]+' portal':title}</strong></div><button className="apk-icon-button" aria-label="Open notifications" onClick={()=>go('notifications')}><Icon name="bell"/></button><button className="apk-avatar" aria-label="Your profile" onClick={()=>go('profile')}>{user.name.slice(0,2).toUpperCase()}</button></header>}
  {ownCustom?<main className="apk-content">{screen!=='overview'&&<button className="apk-back" onClick={()=>go('overview')}><ArrowLeft size={16}/> Home</button>}<ApkScreen key={`${user.id}:${screen}`} screen={screen} user={user} go={go} access={access}/></main>:<Suspense fallback={<Loading/>}><Portal route={route} user={user} onLogout={()=>{setUser(null);setMessage('You have signed out securely.');location.hash=`/login/${kind}`;}}/></Suspense>}
  <nav className="apk-bottom-nav" aria-label="Main app navigation">{nav.map(([key,label,icon])=><button key={key} aria-label={label} aria-current={activeTab(screen,user.role)===key?'page':undefined} onClick={()=>go(key)}><Icon name={icon}/><span>{label==='Management'?'Manage':label==='Notifications'?'Inbox':label}</span></button>)}</nav>
  {ownCustom&&<div className="portal-shell apk-navigation-shell"><PortalSidebar user={user} tab={screen} open={drawer} onClose={()=>setDrawer(false)} go={go}/></div>}
 </div>;
}
