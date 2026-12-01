import {useEffect,useState,type FormEvent} from 'react';
import {Eye,EyeOff,LockKeyhole,ArrowRight,ShieldCheck,LoaderCircle,ArrowLeft,Mail,CheckCircle2} from 'lucide-react';
import {portalKinds,portalNames,portalHome,type PortalKind} from '../../shared/portals';
import {api} from './service';
import {Icon} from './ui';
import type {Row} from './catalog';
const memoryKey='om-apk-remembered-identifier';
function remembered(){try{return JSON.parse(localStorage.getItem(memoryKey)||'null');}catch{return null;}}
export function Login({route,onSuccess,message}:{route:string;onSuccess:(user:Row)=>void;message:string}){
 const requested=route.split('/')[2]||'admin';
 const kind=portalKinds.includes(requested as PortalKind)?requested as PortalKind:'admin';
 const [identifier,setIdentifier]=useState(()=>remembered()?.identifier||''),[password,setPassword]=useState(''),[remember,setRemember]=useState(()=>!!remembered()),[show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[recovery,setRecovery]=useState(false),[done,setDone]=useState(false),[offline,setOffline]=useState(!navigator.onLine);
 const activate=route.startsWith('/activate/');
 useEffect(()=>{setError('');setPassword('');setRecovery(false);setDone(false);setShow(false);},[route]);
 useEffect(()=>{const update=()=>setOffline(!navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setBusy(true);setError('');
  try{
   if(activate){const data=new FormData(event.currentTarget);if(password!==data.get('confirm'))throw new Error('Passwords do not match.');await api('/auth/reset','POST',{token:route.split('/')[2],password});setDone(true);return;}
   if(recovery){await api('/auth/recovery','POST',{identifier:identifier.trim()});setDone(true);return;}
   const result=await api('/auth/login','POST',{identifier:identifier.trim(),password,portal:kind});
   try{if(remember)localStorage.setItem(memoryKey,JSON.stringify({identifier:identifier.trim()}));else localStorage.removeItem(memoryKey);}catch{}
   setPassword('');onSuccess(result.user);location.hash=portalHome(result.user.role);
  }catch(e:any){setError(e.message);}finally{setBusy(false);}
 }
 return <main className="apk-login"><div className="apk-login-top"><img src="/images/school-logo.jpeg" alt="Open Mind's Public School logo"/><div><strong>OPEN MIND'S</strong><span>PUBLIC SCHOOL</span></div><span className="apk-secure"><ShieldCheck size={15}/> Secure</span></div>
  <div className="apk-login-heading"><span className="apk-eyebrow">YOUR SCHOOL. ALWAYS WITH YOU.</span><h1>{activate?'Set your password':recovery?'Let’s get you back in.':'A brighter school day.'}</h1><p>{activate?'Use the secure activation link provided by your school.':recovery?'Request help from your school administrator.':'Learning, progress and school life. All together.'}</p></div>
  <section className="apk-login-card">
  {!activate&&!recovery&&<><h2>Welcome back</h2><p className="apk-muted">Choose your school portal to sign in.</p><div className="apk-role-grid" aria-label="Choose your portal">{portalKinds.map(key=><a key={key} href={`#/login/${key}`} aria-current={kind===key?'page':undefined} className={kind===key?'selected':''}><Icon name={key==='student'?'study':key==='teacher'?'classes':key==='accounts'?'fees':key==='hr'?'users':key==='employee'?'profile':'school'}/><span>{portalNames[key]}</span></a>)}</div></>}
  {message&&<p className="apk-inline-note" role="status">{message}</p>}{offline&&<p className="apk-inline-note" role="status">You’re offline. Connect to the internet to sign in.</p>}
  {done?<div className="apk-success" role="status"><CheckCircle2 size={32}/><h3>{activate?'Password saved':'Request received'}</h3><p>{activate?'Sign in with your school account to continue.':'If a matching account exists, the school administrator can provide a secure reset link. Please contact the school office.'}</p><button className="apk-primary" onClick={()=>{setDone(false);setRecovery(false);location.hash=`/login/${kind}`;}}>Back to sign in</button></div>:<form onSubmit={submit} className="apk-login-form">
   {!activate&&<label>{kind==='student'?'Username or admission number':'Email or employee ID'}<div className="apk-input-wrap"><Mail size={18}/><input name="identifier" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={200} required value={identifier} onChange={e=>setIdentifier(e.target.value)} placeholder={kind==='student'?'Admission number or email':'Your school email or ID'}/></div></label>}
   {!recovery&&<label>Password<div className="apk-input-wrap"><LockKeyhole size={18}/><input name="password" autoComplete={activate?'new-password':'current-password'} required minLength={activate?12:1} maxLength={128} type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder={activate?'At least 12 characters':'Enter your password'}/><button type="button" aria-label={show?'Hide password':'Show password'} onClick={()=>setShow(v=>!v)}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button></div></label>}
   {activate&&<label>Confirm password<input type="password" name="confirm" autoComplete="new-password" minLength={12} maxLength={128} required/></label>}
   {!activate&&!recovery&&<><div className="apk-login-options"><label><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/> Remember me</label><button type="button" className="apk-link" onClick={()=>{setRecovery(true);setError('');setPassword('');setShow(false);}}>Forgot password?</button></div><small className="apk-muted">Remembers your username only. Passwords are never saved.</small></>}
   {error&&<div className="apk-error" role="alert">{error}</div>}
   <button className="apk-primary" disabled={busy||offline}>{busy?<><LoaderCircle className="apk-spin" size={20}/> Please wait…</>:<>{recovery?'Request a reset link':activate?'Save password':`Sign in as ${portalNames[kind].toLowerCase()}`}<ArrowRight size={18}/></>}</button>
   {recovery&&<button className="apk-link" type="button" onClick={()=>{setRecovery(false);setError('');}}><ArrowLeft size={16}/> Back to sign in</button>}
  </form>}
  </section><details className="apk-login-help"><summary>Need help signing in?</summary><p>Use the account issued by your school. Students can use their admission number. Contact the school office for account activation or a password reset link.</p><a href="https://www.openmindspublicschool.in/#/contact">School contact information <ArrowRight size={15}/></a></details><footer className="apk-login-footer"><ShieldCheck size={15}/> Your school account. A secure connection.</footer>
 </main>;
}
