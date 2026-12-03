import {createHash} from 'node:crypto';
import {z} from 'zod';
import {db} from './db.js';
import {effectiveAccess,effectiveAccessBatch} from './access.js';
import {matchesAssignment,teacherAssignments} from './student-register.js';
import {classKey} from '../shared/student-register.js';
import {canMarkEmployeeAttendance} from '../shared/employee-attendance.js';
const moduleName='attendanceShares';
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const scope=z.object({className:z.string().trim().min(1).max(100),section:z.string().trim().max(100),session:z.string().trim().max(100)});
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v,'Choose a valid date.');
const same=(s:any,c:any)=>matchesAssignment(s,[{title:c.className,data:c}]);
const managers=(account:any)=>canMarkEmployeeAttendance(account.role);
async function classesFor(req:any){
 const rows=managers(req.account)?await db.entry.findMany({where:{module:'academics',archived:false},select:{title:true,data:true}}):['Teacher','Class Teacher'].includes(req.account.role)?await teacherAssignments(req):[];
 return [...new Map(rows.map(row=>{const d=row.data as any,c={className:row.title,section:String(d.section||'').trim(),session:String(d.session||'').trim()};return [JSON.stringify([classKey(c.className),c.section,c.session]),c];})).values()];
}
async function validOwner(tx:any,row:any){
 const owner=await tx.user.findUnique({where:{id:row.userId}});
 if(!owner?.active)return false;
 const access=await effectiveAccess(owner);
 if(access.permissions.attendance==='none')return false;
 if(managers(owner))return true;
 if(!['Teacher','Class Teacher'].includes(owner.role)||access.permissions.attendance!=='manage')return false;
 const employee=await tx.employee.findFirst({where:{userId:owner.id,archived:false}});if(!employee)return false;
 const classes=await tx.entry.findMany({where:{module:'academics',archived:false,data:{path:['teacherId'],equals:employee.id}}});
 return classes.some((c:any)=>same(row.data,{className:c.title,...c.data}));
}
async function studentsFor(tx:any,grant:any){
 const [students,drafts]=await Promise.all([tx.student.findMany({where:{archived:false,section:grant.section,session:grant.session}}),tx.entry.findMany({where:{module:'studentDrafts',archived:false}})]);
 // Expose only the fields needed to take attendance, never contacts, fees or personal documents.
 return [...students.map((s:any)=>({...s,isDraft:false})),...drafts.map((d:any)=>({...d.data,id:d.id,isDraft:true,admissionNo:''}))].filter(s=>same(s,grant)).map(s=>({id:s.id,name:s.name,className:s.className,section:s.section||'',session:s.session||'',admissionNo:s.admissionNo||'',isDraft:s.isDraft,details:{rollNumber:s.details?.rollNumber||''}}));
}
export function registerAttendanceSharing(router:any,{wrap,fail,audit}:any){
 const staff=(req:any)=>{if(['Student','Parent'].includes(req.account.role))fail(403,'Staff access is required.');};
 async function authorised(tx:any,req:any,id:string){
  const row=await tx.entry.findUnique({where:{id}});
  if(!row||row.module!==moduleName||row.archived||row.status!=='Active'||(row.data as any).recipientUserId!==req.account.id)fail(403,'This attendance assignment is no longer available.');
  if((row.data as any).date!==today())fail(403,'Shared attendance access is available only on its assigned date.');
  if(!await tx.employee.findFirst({where:{userId:req.account.id,archived:false}})||!await validOwner(tx,row))fail(403,'This attendance assignment is no longer available.');
  return row;
 }
 router.get('/attendance/shares',wrap(async(req:any,res:any)=>{
  staff(req);
  const [classes,rows,employees]=await Promise.all([classesFor(req),db.entry.findMany({where:{module:moduleName,archived:false,...(managers(req.account)?{}:{OR:[{userId:req.account.id},{data:{path:['recipientUserId'],equals:req.account.id}}]})},orderBy:{updatedAt:'desc'},take:200}),db.employee.findMany({where:{archived:false,user:{active:true,role:{notIn:['Student','Parent']}}},include:{user:true}})]);
  const access=await effectiveAccessBatch(employees.map(e=>e.user));
  const recipients=classes.length?employees.filter(e=>e.userId!==req.account.id&&access.get(e.userId)?.permissions.attendance!=='none').map(e=>({userId:e.userId,name:e.name,designation:e.designation})):[];
  res.json({classes,recipients,shares:rows.map(row=>({id:row.id,...row.data as any,ownerId:row.userId,status:row.status,canRevoke:managers(req.account)||row.userId===req.account.id}))});
 }));
 router.post('/attendance/shares',wrap(async(req:any,res:any)=>{
  staff(req);
  const d=scope.extend({date:day,recipientUserId:z.string().min(1)}).strict().parse(req.body);
  if(d.date<today())fail(400,'Choose today or a future date to share attendance.');
  if(!managers(req.account)&&(!['Teacher','Class Teacher'].includes(req.account.role)||req.account.permissions.attendance!=='manage'))fail(403,'Only a class teacher or administrator can share their class attendance.');
  if(!(await classesFor(req)).some(c=>same(d,c)))fail(403,'You can share only your assigned class, section and session.');
  const recipient=await db.employee.findFirst({where:{userId:d.recipientUserId,archived:false,user:{active:true,role:{notIn:['Student','Parent']}}},include:{user:true}});
  if(!recipient||recipient.userId===req.account.id||(await effectiveAccess(recipient.user)).permissions.attendance==='none')fail(400,'Choose another active employee with attendance access.');
  const id='attendance-share-'+createHash('sha256').update(JSON.stringify([classKey(d.className),d.section,d.session,d.date])).digest('hex');
  const data={...d,ownerName:req.account.name,recipientName:recipient!.name};
  const row=await db.entry.upsert({where:{id},create:{id,module:moduleName,title:`${d.className} ${d.section} · ${d.date}`,data,userId:req.account.id},update:{data,userId:req.account.id,status:'Active',archived:false}});
  await audit(req,'share','attendanceShares',id);res.json({ok:true,id:row.id});
 }));
 router.post('/attendance/shares/:id/revoke',wrap(async(req:any,res:any)=>{
  staff(req);const row=await db.entry.findUnique({where:{id:req.params.id}});
  if(!row||row.module!==moduleName||(!managers(req.account)&&row.userId!==req.account.id))fail(403,'You cannot revoke this attendance assignment.');
  await db.entry.update({where:{id:row!.id},data:{status:'Revoked'}});await audit(req,'revoke','attendanceShares',row!.id);res.json({ok:true});
 }));
 router.get('/attendance/shared/:id',wrap(async(req:any,res:any)=>{
  staff(req);const row=await authorised(db,req,req.params.id),grant=row.data as any;
  const students=await studentsFor(db,grant);
  const records=await db.attendance.findMany({where:{personKey:{in:students.map(s=>s.id)},date:grant.date,period:'Daily'}});
  res.json({assignment:{id:row.id,...grant},students,records});
 }));
 router.post('/attendance/shared/:id',wrap(async(req:any,res:any)=>{
  staff(req);const d=z.object({records:z.array(z.object({studentId:z.string().min(1),status:z.enum(['Present','Absent','Leave'])}).strict()).min(1).max(500)}).strict().parse(req.body);
  if(new Set(d.records.map(r=>r.studentId)).size!==d.records.length)fail(400,'Duplicate students.');
  const date=await db.$transaction(async tx=>{
   const row=await authorised(tx,req,req.params.id),grant=row.data as any,students=await studentsFor(tx,grant),ids=new Map(students.map(s=>[s.id,s]));
   if(d.records.some(r=>!ids.has(r.studentId)))fail(403,'A student is outside this shared class.');
   // A conflicting revoke/reassignment rolls back this save under serializable isolation.
   await tx.entry.update({where:{id:row.id},data:{updatedAt:new Date()}});
   await tx.attendance.createMany({skipDuplicates:true,data:d.records.map(r=>({personKey:r.studentId,studentId:ids.get(r.studentId)!.isDraft?null:r.studentId,date:grant.date,period:'Daily',status:r.status,markedBy:req.account.id}))});
   for(const status of [...new Set(d.records.map(r=>r.status))])await tx.attendance.updateMany({where:{personKey:{in:d.records.filter(r=>r.status===status).map(r=>r.studentId)},date:grant.date,period:'Daily'},data:{status,markedBy:req.account.id}});
   return grant.date;
  },{isolationLevel:'Serializable'});
  req.body={date,period:'Daily',records:d.records};await audit(req,'mark','attendance',date);res.json({ok:true});
 }));
}
