import {useEffect,useRef} from 'react';
import {LayoutDashboard,GraduationCap,Users,BriefcaseBusiness,BookOpen,CalendarDays,ClipboardCheck,FileCheck,NotebookPen,FileText,CalendarClock,Wallet,Receipt,Library,Megaphone,BarChart3,Bell,ShieldCheck,Globe,History,Settings,ArrowUpRight,X,HelpCircle} from 'lucide-react';
import {canAccessModule,portalForRole,portalNames} from '../shared/portals';
import {admins} from '../shared/modules';
import {Brand} from './Brand';
import {mobileApp} from './mobile';
export const portalNav = [
  {
    group: "YOUR WORKSPACE",
    items: [
      ["overview", "Overview", LayoutDashboard],
      ["admissions", "Admissions", GraduationCap],
      ["students", "Students", Users],
      ["employees", "Employees", BriefcaseBusiness],
    ],
  },
  {
    group: "LEARNING & CARE",
    items: [
      ["academics", "Academic setup", BookOpen],
      ["timetable", "Timetable", CalendarDays],
      ["attendance", "Attendance", ClipboardCheck],
      ["exams", "Examinations", FileCheck],
      ["homework", "Homework", NotebookPen],
      ["submissions", "Submissions", FileText],
      ["leave", "Leave requests", CalendarClock],
      ["progress", "Student progress", NotebookPen],
      ["studentAssessments", "Student assessments", GraduationCap],
    ],
  },
  {
    group: "SCHOOL OPERATIONS",
    items: [
      ["fees", "Fees & payments", Wallet],
      ["feeStructures", "Fee structures", Receipt],
      ["payroll", "HR & payroll", BriefcaseBusiness],
      ["departments", "Departments", Users],
      ["recruitment", "Recruitment & onboarding", Users],
      ["appraisals", "Employee appraisals", FileCheck],
      ["employeeAssessments", "Employee assessments", ClipboardCheck],
      ["workReports", "Work reports", FileText],
      ["paymentVerifications", "Payment verification", Wallet],
      ["library", "Library", Library],
      ["loans", "Book circulation", BookOpen],
      ["events", "School calendar", CalendarDays],
      ["notices", "Communication", Megaphone],
    ],
  },
  {
    group: "MANAGE",
    items: [
      ["reports", "Reports", BarChart3],
      ["analytics", "Central reports & analytics", BarChart3],
      ["schoolReports", "School reports", FileText],
      ["approvals", "Approval workflow", ClipboardCheck],
      ["notifications", "Notifications", Bell],
      ["permissions", "Roles & permissions", ShieldCheck],
      ["cms", "Website CMS", Globe],
      ["users", "People and Sharing", ShieldCheck],
      ["accessRequests", "Account recovery", ShieldCheck],
      ["documents", "Documents", FileText],
      ["audit", "Activity log", History],
      ["settings", "Settings", Settings],
    ],
  },
];

export const portalLabel=(key:string)=>(portalNav.flatMap(g=>g.items).find(i=>i[0]===key)?.[1] as string)||key;
export function portalDisplayLabel(key:string,role:string){
 const family=['Student','Parent'].includes(role),member=!admins.includes(role);
 return key==='overview'?`${portalNames[portalForRole(role)]} dashboard`:key==='students'&&family?(role==='Parent'?'My children':'My profile'):key==='employees'&&member&&role!=='HR Manager'?'My profile':key==='payroll'&&member&&!['HR Manager','Accountant'].includes(role)?'My payslips':key==='submissions'&&family?'My submissions':portalLabel(key);
}
const appExtras=[['attendance-calendar','Attendance calendar',ClipboardCheck,'attendance'],['results','Results & report card',FileCheck,'exams'],['fee-history','Fee history & receipts',Receipt,'fees'],['support','Help & contact',HelpCircle,null]];
export function PortalSidebar({user,tab,open,onClose,go}:{user:Record<string,any>;tab:string;open:boolean;onClose:()=>void;go:(key:string)=>void}){
 const root=useRef<HTMLElement>(null),close=useRef(onClose);close.current=onClose;
 useEffect(()=>{
  if(!open)return;
  const old=document.activeElement as HTMLElement,overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';root.current?.querySelector<HTMLElement>('button')?.focus();
  const key=(event:KeyboardEvent)=>{
   if(event.key==='Escape')close.current();
   if(event.key==='Tab'){
    const nodes=Array.from(root.current?.querySelectorAll<HTMLElement>('button,a[href]')||[]).filter(n=>!n.hasAttribute('disabled')&&n.getClientRects().length>0),first=nodes[0],last=nodes.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
   }
  };
  document.addEventListener('keydown',key);
  return()=>{document.body.style.overflow=overflow;document.removeEventListener('keydown',key);old?.focus();};
 },[open]);
 const canSee=(key:string)=>canAccessModule(user.role,key,user.permissions);
 return <><aside ref={root} className={`portal-sidebar ${open?'open':''}`} aria-label="School navigation" role={open?'dialog':undefined} aria-modal={open?true:undefined} inert={mobileApp&&!open}>
  {open&&<button className="sidebar-close" aria-label="Close navigation" onClick={onClose}><X size={20}/></button>}
  <Brand/><div className="school-tag"><span className="green-dot"/>{portalNames[portalForRole(user.role)]} portal <span>ERP</span></div>
  <nav aria-label="Portal navigation">{portalNav.map(group=>{
   const items=group.items.filter(([key])=>canSee(key as string));
   return items.length?<div className="nav-group" key={group.group}><span>{group.group}</span>{items.map(([key,label,Icon]:any)=><button key={key} className={tab===key?'active':''} aria-current={tab===key?'page':undefined} onClick={()=>{go(key);onClose();}}><Icon size={17}/>{portalDisplayLabel(key,user.role)}{tab===key&&<span className="nav-dot"/>}</button>)}</div>:null;
  })}{mobileApp&&<div className="nav-group"><span>MORE TOOLS</span>{appExtras.filter(([, , ,permission])=>!permission||canSee(permission as string)).map(([key,label,Icon]:any)=><button key={key} className={tab===key?'active':''} onClick={()=>{go(key);onClose();}}><Icon size={17}/>{label}</button>)}</div>}</nav>
  <a href="#/" className="back-to-site"><Globe size={16}/> View school website <ArrowUpRight size={15}/></a>
  <button className="sidebar-user" onClick={()=>{go('settings');onClose();}}><span className="avatar">{user.name.slice(0,2).toUpperCase()}</span><span><strong>{user.name}</strong><small>{user.accessRole||user.role}</small></span><Settings size={17}/></button>
 </aside>{open&&<div className="sidebar-scrim" onClick={onClose}/>}</>;
}
