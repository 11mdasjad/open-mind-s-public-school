import {useEffect,useMemo,useState} from 'react';
import {CheckCircle2,XCircle,CalendarDays,MinusCircle,RefreshCw,Save,Undo2,Pencil} from 'lucide-react';
import {api,today} from './api';
import {canMarkEmployeeAttendance,employeeAttendanceStatuses} from '../shared/employee-attendance';
import './employee-attendance.css';
type Row=Record<string,any>;
const icons={Present:CheckCircle2,Absent:XCircle,Leave:CalendarDays};
export function AttendanceBadge({status='Not marked'}:{status?:string}){
 const Icon=icons[status as keyof typeof icons]||MinusCircle;
 return <span className={`ea-badge ea-${status.toLowerCase().replaceAll(' ','-')}`}><Icon size={19} aria-hidden="true"/>{status}</span>;
}
function useOwnAttendance(revision=0){
 const [rows,setRows]=useState<Row[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{let live=true;const read=()=>{setLoading(true);api('/attendance/self').then(data=>{if(live){setRows(data.filter((r:Row)=>r.period==='Daily'));setError('');}}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setLoading(false);});};read();window.addEventListener('focus',read);const timer=window.setInterval(read,60000);return()=>{live=false;window.removeEventListener('focus',read);clearInterval(timer);};},[revision,retry]);
 return {rows,loading,error,reload:()=>setRetry(v=>v+1)};
}
export function MyEmployeeAttendance(){
 const {rows,loading,error,reload}=useOwnAttendance();const day=today(),record=rows.find(row=>row.date===day);
 return <section className="ea-today" aria-label="My attendance today"><div><h3>My attendance today</h3><p>{day} · Recorded by Admin / Principal</p></div>{error?<p role="alert" className="error">{error}</p>:loading?<span role="status">Loading attendance…</span>:<AttendanceBadge status={record?.status}/>}<button className="small-button" aria-label="Refresh my attendance" onClick={reload}><RefreshCw size={16}/><span>Refresh</span></button></section>;
}
export function EmployeeAttendance({user}:{user:Row}){
 const manage=canMarkEmployeeAttendance(user.role)&&user.permissions?.attendance!=='none';
 const [tab,setTab]=useState(manage?'employees':'self'),[day,setDay]=useState(today()),[search,setSearch]=useState(''),[revision,setRevision]=useState(0);
 const [employees,setEmployees]=useState<Row[]>([]),[records,setRecords]=useState<Row[]>([]),[edits,setEdits]=useState<Record<string,string>>({}),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[editing,setEditing]=useState(false);
 const own=useOwnAttendance(revision),dirty=Object.keys(edits).length>0;
 useEffect(()=>{if(!manage)return;let live=true;setLoading(true);setError('');Promise.all([api('/directory'),api('/attendance?'+new URLSearchParams({date:day}))]).then(([people,rows])=>{if(live){setEmployees(people);setRecords(rows.filter((r:Row)=>r.employeeId&&r.period==='Daily'));}}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[manage,day,revision]);
 useEffect(()=>{if(!dirty)return;const protect=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',protect);return()=>window.removeEventListener('beforeunload',protect);},[dirty]);
 const saved=useMemo(()=>new Map(records.map(r=>[r.employeeId,r.status])),[records]);
 const hasSaved=records.length>0,locked=hasSaved&&!editing;
 const people=employees.filter(p=>p.name.toLowerCase().includes(search.toLowerCase()));
 const change=(fn:()=>void)=>{if(busy||dirty&&!window.confirm('Discard unsaved employee attendance changes?'))return;setEdits({});setEditing(false);setMessage('');setError('');fn();};
 const counts=Object.fromEntries([...employeeAttendanceStatuses,'Not marked'].map(status=>[status,employees.filter(p=>(edits[p.id]||saved.get(p.id)||'Not marked')===status).length]));
 const ownSelected=own.rows.find(r=>r.date===day);
 const monthHistory=own.rows.filter(r=>r.date.startsWith(day.slice(0,7)));
 async function save(){if(locked||!dirty)return;setBusy(true);setError('');setMessage('');try{await api('/attendance','POST',{date:day,period:'Daily',records:Object.entries(edits).map(([employeeId,status])=>({employeeId,status}))});setEdits({});setEditing(false);setMessage(`Employee attendance saved for ${day}.`);setRevision(v=>v+1);}catch(e:any){setError(`${e.message} Your selections are still here.`);}finally{setBusy(false);}}
 return <section className="data-panel ea-workspace" aria-label="Employee attendance">
  <div className="ea-heading"><div><h2>{tab==='employees'?'Employee attendance':'My attendance'}</h2><p>{manage?'Click a status to select it; click it again to clear it. Then save changes.':'Choose a date to view your attendance recorded by Admin or Principal.'}</p></div>{manage&&<div className="segmented"><button className={tab==='employees'?'active':''} onClick={()=>change(()=>setTab('employees'))}>Employees</button><button className={tab==='self'?'active':''} onClick={()=>change(()=>setTab('self'))}>My attendance</button></div>}</div>
  <div className="ea-controls"><label>Date<input aria-label="Employee attendance date" type="date" value={day} max={today()} disabled={busy} onChange={e=>{const value=e.target.value;if(value&&value<=today())change(()=>setDay(value));}}/></label>{tab==='employees'&&<label>Find employee<input aria-label="Find employee" placeholder="Search by name" value={search} onChange={e=>setSearch(e.target.value)}/></label>}<button className="small-button" disabled={busy} onClick={()=>change(()=>{setRevision(v=>v+1);})}><RefreshCw size={16}/> Refresh</button></div>
  {tab==='self'?<><div className="ea-own-status">{own.error?<p role="alert" className="error">{own.error}</p>:own.loading?<p role="status">Loading your attendance…</p>:<><strong>{day}</strong><AttendanceBadge status={ownSelected?.status}/><p>{ownSelected?'Saved in the school attendance register.':'Attendance has not been marked for this date.'}</p></>}</div><div className="ea-history"><h3>My attendance history · {day.slice(0,7)}</h3>{monthHistory.length?<div className="table-scroll"><table><thead><tr><th>Date</th><th>Attendance</th></tr></thead><tbody>{monthHistory.map(r=><tr key={r.id}><td><button className="small-button" aria-label={`View attendance for ${r.date}`} onClick={()=>change(()=>setDay(r.date))}>{r.date}</button></td><td><AttendanceBadge status={r.status}/></td></tr>)}</tbody></table></div>:<p>No recorded attendance for this month.</p>}</div></>:<>
   {message&&<p className="ea-message" role="status"><CheckCircle2 size={20}/>{message}</p>}
   {error&&<p className="error ea-error" role="alert">{error}</p>}
   {loading?<p className="ea-pad" role="status">Loading employee attendance…</p>:!error||dirty?<>
    {hasSaved&&<div className="ea-edit-state"><div><strong>{editing?'Editing attendance':'Attendance already recorded'} · {day}</strong><p>{editing?'Change the required statuses, then save changes.':'Review the saved statuses below. Select Edit attendance to make changes.'}</p></div><button className="button light" disabled={busy} onClick={()=>editing?change(()=>{}):setEditing(true)}><Pencil size={18}/>{editing?'Cancel edit':'Edit attendance'}</button></div>}
    <div className="ea-counts">{Object.entries(counts).map(([status,count])=><div key={status}><AttendanceBadge status={status}/><strong>{count}</strong></div>)}</div>
    <div className="table-scroll"><table className="ea-table"><thead><tr><th>Employee</th><th>Attendance</th><th>Saved status</th></tr></thead><tbody>{people.map(p=><tr key={p.id}><td><strong>{p.name}</strong><small className="subtext">{p.designation}</small></td><td><div className="ea-options" role="group" aria-label={`Employee attendance for ${p.name}`}>{employeeAttendanceStatuses.map(status=>{const Icon=icons[status],selected=(edits[p.id]||saved.get(p.id))===status;return <button key={status} aria-pressed={selected} className={`ea-choice ea-${status.toLowerCase()}`} disabled={busy||locked} onClick={()=>{setMessage('');setEdits(previous=>{const next={...previous};const current=previous[p.id]||saved.get(p.id)||'Not marked';const value=current===status?'Not marked':status;if(value===(saved.get(p.id)||'Not marked'))delete next[p.id];else next[p.id]=value;return next;});}}><Icon size={20}/><span>{status}</span></button>;})}</div></td><td>{edits[p.id]?<div className="ea-pending"><span>{edits[p.id]==='Not marked'?'Clear attendance · unsaved':'Unsaved'}</span><button className="small-button" disabled={busy} aria-label={`Undo change for ${p.name}`} onClick={()=>setEdits(previous=>{const next={...previous};delete next[p.id];return next;})}><Undo2 size={16}/> Undo</button></div>:<AttendanceBadge status={saved.get(p.id)}/>}</td></tr>)}</tbody></table></div>
    {!people.length&&<p className="ea-pad">No employees match this search.</p>}
    <div className="ea-footer"><p>{employees.length} employees · {Object.keys(edits).length} unsaved changes</p><button className="button light" disabled={busy||locked||!people.some(p=>!saved.has(p.id)&&!edits[p.id])} onClick={()=>{setMessage('');setEdits(previous=>({...previous,...Object.fromEntries(people.filter(p=>!saved.has(p.id)&&!previous[p.id]).map(p=>[p.id,'Present']))}));}}>Mark unmarked present</button><button className="button dark" disabled={busy||locked||!dirty} onClick={save}><Save size={18}/>{busy?'Saving…':hasSaved?'Save changes':'Save employee attendance'}</button></div>
   </>:null}
  </>}
 </section>;
}
