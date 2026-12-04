import {useEffect,useState} from 'react';
import {Share2,RefreshCw,ArrowLeft,CheckCircle2,Save} from 'lucide-react';
import {api,today} from './api';
import {studentChangeEvent} from './student-events';
import {classLabel,compareStudentRoll} from '../shared/student-register';
import './attendance-sharing.css';
type Row=Record<string,any>;
const groupLabel=(row:Row)=>`${classLabel(row.className)}${row.section?' '+row.section:''}${row.session?' · '+row.session:''}`;
export function AttendanceSharing({user}:{user:Row}){
 const [open,setOpen]=useState(false),[data,setData]=useState<Row>({}),[error,setError]=useState(''),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0),[selected,setSelected]=useState(''),[group,setGroup]=useState(''),[recipient,setRecipient]=useState(''),[day,setDay]=useState(today()),[message,setMessage]=useState(''),[childDirty,setChildDirty]=useState(false);
 useEffect(()=>{let live=true;setLoading(true);api('/attendance/shares').then(value=>{if(live){setData(value);setError('');}}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[revision]);
 const classes:Row[]=data.classes||[],recipients:Row[]=data.recipients||[],shares:Row[]=data.shares||[];
 const incoming=shares.filter(s=>s.recipientUserId===user.id),outgoing=shares.filter(s=>s.canRevoke);
 async function share(){const chosen=classes[Number(group)];if(!chosen||!recipient)return;setBusy(true);setError('');setMessage('');try{await api('/attendance/shares','POST',{...chosen,recipientUserId:recipient,date:day});setMessage(`Attendance shared for ${groupLabel(chosen)} · ${day}.`);setRevision(v=>v+1);}catch(e:any){setError(e.message);}finally{setBusy(false);}}
 async function revoke(id:string){setBusy(true);setError('');try{await api(`/attendance/shares/${id}/revoke`,'POST',{});setMessage('Attendance assignment withdrawn.');setRevision(v=>v+1);}catch(e:any){setError(e.message);}finally{setBusy(false);}}
 return <section className="attendance-sharing" aria-label="Attendance sharing"><div className="as-heading"><div><h2><Share2 size={20}/> Attendance sharing</h2><p>Share your class attendance for a day, or take attendance assigned to you.</p></div><button className="button light" aria-expanded={open} onClick={()=>{if(!childDirty||window.confirm('Discard unsaved shared attendance changes?'))setOpen(v=>!v);}}>{open?'Close sharing':'Share / take class attendance'}{incoming.some(s=>s.date===today()&&s.status==='Active')?' · Assigned today':''}</button></div>
 {open&&<><div className="as-toolbar"><button className="small-button" disabled={busy||!!selected} onClick={()=>setRevision(v=>v+1)}><RefreshCw size={16}/> Refresh assignments</button></div>{loading?<p role="status">Loading assignments…</p>:<>
 {error&&<p className="error" role="alert">{error}</p>}{message&&<p className="as-success" role="status">{message}</p>}
 {selected?<SharedAttendance onDirtyChange={setChildDirty} id={selected} onClose={()=>{setSelected('');setRevision(v=>v+1);}}/>:<>
 {classes.length>0&&<div className="as-create"><h3>Share class attendance</h3><p>The employee gets access only on the selected date. Sharing again replaces the previous employee for that class and date.</p><div className="as-fields"><label>My class<select aria-label="Share attendance class" value={group} onChange={e=>setGroup(e.target.value)}><option value="">Choose class</option>{classes.map((c,i)=><option key={i} value={i}>{groupLabel(c)}</option>)}</select></label><label>Date<input aria-label="Share attendance date" type="date" min={today()} value={day} onChange={e=>setDay(e.target.value)}/></label><label>Assign to employee<select aria-label="Attendance recipient" value={recipient} onChange={e=>setRecipient(e.target.value)}><option value="">Choose employee</option>{recipients.map(e=><option key={e.userId} value={e.userId}>{e.name} · {e.designation}</option>)}</select></label><button className="button dark" disabled={busy||group===''||!recipient||!day||day<today()} onClick={share}><Share2 size={17}/>{busy?'Saving…':'Share attendance'}</button></div></div>}
 <div className="as-lists"><section><h3>Shared with me</h3>{!incoming.length&&<p>No class attendance has been assigned to you.</p>}{incoming.map(s=><article className="as-assignment" key={s.id}><strong>{groupLabel(s)}</strong><span>{s.date} · From {s.ownerName}</span><span>{s.status==='Revoked'?'Withdrawn':s.date<today()?'Expired':s.date>today()?'Scheduled':'Available today'}</span>{s.status==='Active'&&s.date===today()&&<button className="button light" onClick={()=>setSelected(s.id)}>Open shared attendance</button>}</article>)}</section>
 <section><h3>Shared by me / managed by me</h3>{!outgoing.length&&<p>No outgoing assignments.</p>}{outgoing.map(s=><article className="as-assignment" key={s.id}><strong>{groupLabel(s)}</strong><span>{s.date} · To {s.recipientName}</span><span>{s.status==='Revoked'?'Withdrawn':s.date<today()?'Expired':s.date>today()?'Scheduled':'Active today'}</span>{s.status==='Active'&&s.date>=today()&&<button className="small-button" disabled={busy} onClick={()=>revoke(s.id)}>Withdraw sharing</button>}</article>)}</section></div>
 </>}
 </>}</>}
 </section>;
}
function SharedAttendance({id,onClose,onDirtyChange}:{id:string;onClose:()=>void;onDirtyChange:(value:boolean)=>void}){
 const [data,setData]=useState<Row|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[edits,setEdits]=useState<Record<string,string>>({}),[busy,setBusy]=useState(false),[editing,setEditing]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{
  let live=true,pending=false;
  const refresh=async()=>{
   if(pending||document.visibilityState==='hidden')return;pending=true;
   try{const value=await api(`/attendance/shared/${id}`);if(live){setData(value);setError('');const ids=new Set(value.students.map((student:Row)=>student.id));setEdits(previous=>Object.fromEntries(Object.entries(previous).filter(([key])=>ids.has(key))));}}
   catch(e:any){if(live){setData(null);setError(e.message);}}
   finally{pending=false;if(live)setLoading(false);}
  };
  void refresh();const timer=window.setInterval(refresh,5000);
  window.addEventListener(studentChangeEvent,refresh);window.addEventListener('online',refresh);document.addEventListener('visibilitychange',refresh);
  return()=>{live=false;clearInterval(timer);window.removeEventListener(studentChangeEvent,refresh);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',refresh);};
 },[id]);
 const dirty=Object.keys(edits).length>0;
 useEffect(()=>{onDirtyChange(dirty);return()=>onDirtyChange(false);},[dirty,onDirtyChange]);
 useEffect(()=>{if(!dirty)return;const protect=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',protect);return()=>window.removeEventListener('beforeunload',protect);},[dirty]);
 const students:Row[]=[...(data?.students||[])].sort(compareStudentRoll),records:Row[]=data?.records||[],saved=new Map(records.map(r=>[r.personKey,r.status])),locked=records.length>0&&!editing;
 async function save(){setBusy(true);setError('');setMessage('');try{await api(`/attendance/shared/${id}`,'POST',{records:Object.entries(edits).map(([studentId,status])=>({studentId,status}))});setData(previous=>({...previous,records:[...(previous?.records||[]).filter((r:Row)=>!(r.personKey in edits)),...Object.entries(edits).map(([personKey,status])=>({personKey,status,date:previous?.assignment.date}))]}));setEdits({});setEditing(false);setMessage('Attendance saved. Students can see it in their portals.');}catch(e:any){setError(`${e.message} Your selections are still here.`);}finally{setBusy(false);}}
 return <section className="as-register" aria-label="Shared class attendance"><button className="small-button" disabled={busy} onClick={()=>{if(!dirty||window.confirm('Discard unsaved attendance changes?'))onClose();}}><ArrowLeft size={16}/> Back to assignments</button>{loading?<p role="status">Loading shared register…</p>:<>
 {data&&<><h3>{groupLabel(data.assignment)} · {data.assignment.date}</h3><p>Assigned by {data.assignment.ownerName}. Access ends after this date or when sharing is withdrawn.</p>{locked&&<button className="button light" onClick={()=>setEditing(true)}>Edit attendance</button>}
 <div className="as-students">{students.map((s,i)=><div className="as-student" key={s.id}><div><strong>{i+1}. {s.name}</strong><small>Roll {s.details?.rollNumber||'—'} · {saved.get(s.id)||'Not marked'}</small></div><div className="as-options" role="group" aria-label={`Shared attendance for ${s.name}`}>{['Present','Absent','Leave'].map(status=><button key={status} aria-pressed={(edits[s.id]||saved.get(s.id))===status} disabled={busy||locked} onClick={()=>{setMessage('');setEdits(previous=>{const next={...previous};if(previous[s.id]===status||saved.get(s.id)===status)delete next[s.id];else next[s.id]=status;return next;});}}>{status}</button>)}</div></div>)}</div>{!students.length&&<p>No active students in this class.</p>}
 <div className="as-toolbar"><span className={`rw-review-state ${dirty?'is-pending':'is-saved'}`} data-shared-dirty={dirty}>{Object.keys(edits).length} unsaved changes</span><button className="button dark" disabled={busy||locked||!dirty} onClick={save}><Save size={17}/>{busy?'Saving…':'Save shared attendance'}</button></div></>}
 {error&&<p className="error" role="alert">{error}</p>}{message&&<p className="as-success" role="status"><CheckCircle2 size={18}/>{message}</p>}
 </>}</section>;
}
