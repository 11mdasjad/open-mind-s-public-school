import {studentGroupLabel} from '../shared/student-register';
import {useState,useEffect} from 'react';
import {Copy, Download, Eye, EyeOff, Users, Plus, Trash2} from 'lucide-react';
import {api} from './api';
import {downloadFile} from './mobile';
import {generatedRoles, schoolLoginEmail, mappingKey, type GeneratedCredential} from '../shared/people';
import './people.css';

export function PeopleAndSharing({onGenerated,onMapClasses}:{onMapClasses:()=>void;onGenerated:(credentials:GeneratedCredential[])=>void}){
  const [names,setNames]=useState('');
  const [role,setRole]=useState<string>('Class Teacher');
  const [people,setPeople]=useState<{name:string;email:string;role:string}[]>([]);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const [mapping,setMapping]=useState(false),[revision,setRevision]=useState(0);
  function preview(){
    const rows=names.split('\n').map(n=>n.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
    if(!rows.length||rows.length>50){setError('Enter 1–50 names, one per line.');return;}
    setPeople(rows.map(name=>({name,email:schoolLoginEmail(name),role})));setError('');
  }
  async function generate(e:React.FormEvent){
    e.preventDefault();if(busy)return;setBusy(true);setError('');
    try {const data=await api('/users/generate','POST',{people});setPeople([]);setNames('');setRevision(v=>v+1);onGenerated(data.credentials);}
    catch(e:any){setError(e.message);}finally{setBusy(false);}
  }
  return <section className="people-create" aria-labelledby="people-create-title">
    <div className="people-title"><Users size={24}/><div><h2 id="people-create-title">Create & share school logins</h2><p>Generate @openmind.in logins with individual 8-digit passwords. Linked employee profiles appear automatically in the school directory.</p></div></div>
    {people.length===0?<div className="people-inputs"><label>Names — one per line<textarea rows={4} value={names} onChange={e=>setNames(e.target.value)} placeholder={'Anisha Kumari\nSabiha Khatoon'}/></label><div><label>Account role<select value={role} onChange={e=>setRole(e.target.value)}>{generatedRoles.map(r=><option key={r}>{r}</option>)}</select></label><button className="button dark" onClick={preview}><Plus size={16}/> Preview logins</button></div></div>:<form onSubmit={generate}><div className="people-preview">{people.map((p,i)=><div className="people-preview-row" key={i}><label>Name<input required maxLength={100} disabled={busy} value={p.name} onChange={e=>setPeople(people.map((r,n)=>n===i?{...r,name:e.target.value}:r))}/></label><label>Login email<input required type="email" maxLength={76} pattern="[a-z0-9]+([._\-][a-z0-9]+)*@openmind\.in" disabled={busy} value={p.email} onChange={e=>setPeople(people.map((r,n)=>n===i?{...r,email:e.target.value.toLowerCase()}:r))}/></label><span>{p.role}</span><button type="button" className="icon-button" aria-label={`Remove ${p.name}`} disabled={busy} onClick={()=>setPeople(people.filter((_,n)=>n!==i))}><Trash2 size={17}/></button></div>)}</div><p>Missing contact, joining date and qualification details can be completed in Employee records. Assign teachers to their classes in Classes & subjects.</p><div className="people-actions"><button className="button dark" disabled={busy||!people.length}>{busy?'Creating accounts…':`Generate ${people.length} login${people.length===1?'':'s'}`}</button><button type="button" className="button light" disabled={busy} onClick={()=>{setPeople([]);setError('');}}>Back to names</button></div></form>}
    <div className="people-actions"><button className="button light" aria-expanded={mapping} onClick={()=>setMapping(!mapping)}>Assign classes & sections</button><button className="button light" onClick={onMapClasses}>Open Academic setup</button></div>
    {mapping&&<ClassTeacherMappings revision={revision}/>}
    {error&&<p className="people-error" role="alert">{error}</p>}
  </section>;
}

function credentialText(c:GeneratedCredential){
  return [`Name: ${c.name}`,`Role: ${c.role}`,`Email: ${c.email}`,`Employee ID: ${c.employeeNo||'Not linked'}`,`Password: ${c.password}`,`Login: ${location.origin}/#/login/${c.portal}`].join('\n');
}
export function CredentialBatch({credentials,notify}:{credentials:GeneratedCredential[];notify:(message:string)=>void}){
  const [visible,setVisible]=useState(false);
  const text=["Open Mind's Public School — private login credentials",...credentials.map(credentialText),'Share each login only with its owner. Change your password in account settings after signing in.'].join('\n\n');
  const copy=(value:string)=>navigator.clipboard.writeText(value).then(()=>notify('Credentials copied.')).catch(()=>notify('Copy is unavailable. Use Download instead.'));
  return <div className="people-credentials"><p role="status">{credentials.length} login{credentials.length===1?' is':'s are'} ready. Save these passwords before closing; they cannot be read again from the database.</p><div className="people-actions"><button className="button light" onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={16}/>:<Eye size={16}/>} {visible?'Hide':'Show'} passwords</button><button className="button light" onClick={()=>copy(text)}><Copy size={16}/> Copy all</button><button className="button dark" onClick={()=>downloadFile(new Blob([text],{type:'text/plain;charset=utf-8'}),'school-login-credentials.txt')}><Download size={16}/> Download all</button></div><div className="people-credential-list">{credentials.map(c=><article key={c.userId}><h3>{c.name}</h3><p>{c.role} · {c.employeeNo||'School account'}</p><label>Login email<input readOnly value={c.email}/></label><label>Password<input readOnly type={visible?'text':'password'} value={c.password}/></label><div className="people-actions"><button className="small-button" onClick={()=>copy(credentialText(c))}><Copy size={14}/> Copy this login</button><button className="small-button" onClick={()=>downloadFile(new Blob([credentialText(c)],{type:'text/plain;charset=utf-8'}),`${c.email.split('@')[0]}-login.txt`)}><Download size={14}/> Download this login</button></div></article>)}</div><p>Share privately with each person. Existing account passwords are never displayed.</p></div>;
}

type ClassGroup={className:string;section:string;session:string;count:number;teacherId:string;conflict:boolean};
function ClassTeacherMappings({revision}:{revision:number}){
  const [data,setData]=useState<{groups:ClassGroup[];teachers:{id:string;name:string;email:string}[]}|null>(null);
  const [choices,setChoices]=useState<Record<string,string>>({}),[loading,setLoading]=useState(true),[busy,setBusy]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState(''),[retry,setRetry]=useState(0);
  const key=(g:ClassGroup)=>mappingKey(g.className,g.section,g.session);
  useEffect(()=>{let live=true;setLoading(true);setError('');api('/users/class-mappings').then(result=>{if(live){setData(result);setChoices(Object.fromEntries(result.groups.map((g:ClassGroup)=>[key(g),g.teacherId])));}}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[revision,retry]);
  async function save(g:ClassGroup){
    const id=key(g);if(busy)return;setBusy(id);setError('');setMessage('');
    try{await api('/users/class-mappings','PUT',{className:g.className,section:g.section,session:g.session,teacherId:choices[id]});setData(old=>old&&({...old,groups:old.groups.map(row=>key(row)===id?{...row,teacherId:choices[id],conflict:false}:row)}));setMessage(`${studentGroupLabel(g)} mapping saved. The teacher will see this group when they reopen Attendance.`);}
    catch(e:any){setError(e.message);}finally{setBusy('');}
  }
  return <section className="people-mappings" aria-label="Class teacher mapping"><h3>Class teacher mapping</h3><p>Choose a teacher for each class, section and academic session. New sections are available before students are added; students awaiting section placement stay in a separate group.</p>{error&&<p role="alert" className="people-error">{error} <button className="small-button" onClick={()=>setRetry(v=>v+1)}>Reload groups</button></p>}{message&&<p role="status">{message}</p>}{loading?<p role="status">Loading classes and teachers…</p>:data&&<>{!data.groups.length?<p>No class groups yet. Add students or create a class in Academic setup.</p>:data.groups.map(g=>{const id=key(g);return <div className="people-mapping-row" key={id}><div><strong>{studentGroupLabel(g)}</strong><p>{g.section||'No section recorded'} · {g.session||'No session recorded'}<br/>{g.count} students{g.conflict&&' · Conflicting assignments: save to resolve'}</p></div><label>Class teacher<select aria-label={`Teacher for ${g.className} ${g.section} ${g.session}`} disabled={!!busy} value={choices[id]||''} onChange={e=>setChoices({...choices,[id]:e.target.value})}><option value="">Select a teacher</option>{g.teacherId&&!data.teachers.some(t=>t.id===g.teacherId)&&<option value={g.teacherId} disabled>Former / inactive teacher</option>}{data.teachers.map(t=><option key={t.id} value={t.id}>{t.name} · {t.email}</option>)}</select></label><button className="button dark" disabled={!!busy||!data.teachers.some(t=>t.id===choices[id])||(!g.conflict&&choices[id]===g.teacherId)} onClick={()=>save(g)}>{busy===id?'Saving…':'Save mapping'}</button></div>;})}</>}</section>;
}
