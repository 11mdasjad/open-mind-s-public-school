import {db} from './db.js';
import {admins} from '../shared/modules.js';
import {classKey} from '../shared/student-register.js';

// Reuse scope only within one HTTP request. Mapping and permission changes apply on the next request.
export function teacherAssignments(req:any):Promise<{title:string;data:any}[]> {
  return req.teacherAssignmentsPromise ||= (async()=>{
    const employee=await db.employee.findFirst({where:{userId:req.account.id,archived:false},select:{id:true}});
    if(!employee)return [];
    return db.entry.findMany({where:{module:'academics',archived:false,data:{path:['teacherId'],equals:employee.id}},select:{title:true,data:true}});
  })();
}
export function matchesAssignment(student:any,classes:{title:string;data:any}[]){
  return classes.some(row=>classKey(row.title)===classKey(student.className)&&String(row.data.section||'').trim()===String(student.section||'').trim()&&String(row.data.session||'').trim()===String(student.session||'').trim());
}
export function allowedDraftStudents(req:any):Promise<(Record<string,any>&{id:string;isDraft:boolean})[]> {
  return req.draftScopePromise ||= queryDraftStudents(req);
}
async function queryDraftStudents(req:any){
  if(req.account.permissions?.students==='none')return [];
  const staff=[...admins,'Accountant','Fee Clerk','Receptionist','HR Manager'].includes(req.account.role);
  const teacher=['Teacher','Class Teacher'].includes(req.account.role);
  if(!staff&&!teacher)return [];
  const classes=staff?[]:await teacherAssignments(req);
  if(!staff&&!classes.length)return [];
  const drafts=await db.entry.findMany({where:{module:'studentDrafts',archived:false},select:{id:true,data:true,updatedAt:true}});
  const records=drafts.map(row=>({...row.data as Record<string,any>,id:row.id,isDraft:true,admissionNo:'',updatedAt:row.updatedAt}));
  return staff?records:records.filter(student=>matchesAssignment(student,classes));
}
export const invoiceScope = (students: {id:string}[], drafts: {id:string}[]) => ({OR:[{studentId:{in:students.map(row=>row.id)}},{draftStudentId:{in:drafts.map(row=>row.id)}}]});
