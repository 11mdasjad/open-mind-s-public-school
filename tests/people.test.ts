import {test} from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import {createHash} from 'node:crypto';
import {app} from '../server/app';
import {db} from '../server/db';
import {flushActivity} from '../server/activity';
import {effectiveAccessBatch} from '../server/access';
import {allowedDraftStudents,teacherAssignments} from '../server/student-register';
import {schoolLoginEmail} from '../shared/people';

test('People and Sharing: generation, access, duplicates, mapping and password rotation',async()=>{
  assert.match(process.env.DATABASE_URL||'',/\/test_people/,'Use the isolated test runner');
  const server=app.listen(0,'127.0.0.1');await new Promise<void>(resolve=>server.once('listening',resolve));
  const origin=`http://127.0.0.1:${(server.address() as any).port}`;
  type Client={cookie?:string;csrf?:string};
  async function request(path:string,method='GET',body?:any,client:Client={}){
    const response=await fetch(origin+'/api'+path,{method,headers:{'x-school-request':'1',...(body?{'Content-Type':'application/json'}:{}),...(client.cookie?{cookie:client.cookie}:{}),...(client.csrf?{'x-csrf-token':client.csrf}:{})},body:body?JSON.stringify(body):undefined});
    return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0],cache:response.headers.get('cache-control')};
  }
  async function login(email:string,password:string,portal='teacher'){
    const r=await request('/auth/login','POST',{email,password,portal});assert.equal(r.status,200,JSON.stringify(r.data));return {cookie:r.cookie,csrf:r.data.csrf};
  }
  try {
    const password='Test administrator 8472';
    await db.user.create({data:{name:'Test Admin',email:'qa-admin@openmind.in',role:'Super Admin',passwordHash:await bcrypt.hash(password,12)}});
    const admin=await login('qa-admin@openmind.in',password,'admin');
    assert.equal(schoolLoginEmail('MD. Aashkarim'),'md.aashkarim@openmind.in');
    assert.equal((await request('/users/generate','POST',{people:[{name:'Denied Teacher'}]})).status,401);
    assert.equal((await request('/users/generate','POST',{people:[{name:'No CSRF'}]},{cookie:admin.cookie})).status,403);
    const created=await request('/users/generate','POST',{people:[{name:'First Teacher'},{name:'Second Teacher'}]},admin);
    assert.equal(created.status,201,JSON.stringify(created.data));assert.equal(created.cache,'no-store');
    assert.equal(created.data.credentials.length,2);
    const first=created.data.credentials[0],second=created.data.credentials[1];
    for(const credential of created.data.credentials){
      assert.match(credential.password,/^[1-9][0-9]{7}$/);assert.equal(credential.portal,'teacher');assert.equal(credential.role,'Class Teacher');
      const user=await db.user.findUniqueOrThrow({where:{id:credential.userId},include:{employees:true}});
      assert.equal(user.employees.length,1);assert.equal(user.employees[0].email,credential.email);assert.equal(user.employees[0].designation,'Class Teacher');
      assert.equal(await bcrypt.compare(credential.password,user.passwordHash),true);
    }
    const teacher=await login(first.email,first.password);
    assert.equal((await request('/users','GET',undefined,teacher)).status,403);
    assert.equal((await request('/users/generate','POST',{people:[{name:'Forbidden Teacher'}]},teacher)).status,403);
    assert.equal((await request(`/users/${second.userId}/generated-credentials`,'POST',{},teacher)).status,403);
    assert.equal((await request('/auth/login','POST',{email:first.email,password:first.password,portal:'admin'})).status,403);
    const users=await request('/users','GET',undefined,admin);
    assert.equal(JSON.stringify(users.data).includes('password'),false);
    const directory=await request('/directory','GET',undefined,admin);assert.equal(directory.data.length,2);
    const duplicate=await request('/users/generate','POST',{people:[{name:'Must Roll Back'},{name:'First Teacher'}]},admin);
    assert.equal(duplicate.status,409);assert.equal(await db.user.count({where:{email:'must.roll.back@openmind.in'}}),0);
    assert.equal((await request('/users/generate','POST',{people:[{name:'Same Name'},{name:'Same Name'}]},admin)).status,409);
    assert.equal((await request('/users/generate','POST',{people:[{name:'Escalation',role:'Super Admin'}]},admin)).status,400);
    assert.equal((await request('/users/generate','POST',{people:[{name:'Outside Domain',email:'test@example.com'}]},admin)).status,400);
    const [a,b,c]=await Promise.all(['A','B','C'].map((section,i)=>db.entry.create({data:{module:'studentDrafts',title:`Student ${section}`,data:{name:`Student ${section}`,className:'Class 1',section:i===2?'A':section,session:i===2?'2025–2026':'2026–2027'}}})));
    assert.deepEqual((await request('/attendance/roster','GET',undefined,teacher)).data,[]);
    assert.equal((await request('/attendance','POST',{date:'2026-01-01',records:[{studentId:a.id,status:'Present'}]},teacher)).status,403);
    const employee=await db.employee.findUniqueOrThrow({where:{userId:first.userId}});
    const mapping=await request('/records/academics','POST',{title:'Class 1',session:'2026–2027',section:'A',subjects:'English, Hindi',teacherId:employee.id},admin);
    assert.equal(mapping.status,201,JSON.stringify(mapping.data));
    const roster=await request('/attendance/roster','GET',undefined,teacher);assert.deepEqual(roster.data.map((s:any)=>s.id),[a.id]);
    const register=await request('/students/register','GET',undefined,teacher);
    assert.deepEqual(register.data.map((s:any)=>s.id),[a.id]);
    assert.equal((await request('/portal-summary','GET',undefined,teacher)).data.assignedStudents,1);
    assert.equal((await request(`/students/${a.id}/profile?month=2026-01`,'GET',undefined,teacher)).status,200);
    assert.equal((await request(`/students/${b.id}/profile?month=2026-01`,'GET',undefined,teacher)).status,404);
    const homework={title:'Assigned section work',className:'Class 1',section:'A',subject:'English',dueDate:'2026-12-04',instructions:'Practice the alphabet.'};
    assert.equal((await request('/records/homework','POST',homework,teacher)).status,201);
    assert.equal((await request('/records/homework','POST',{...homework,section:'B'},teacher)).status,403);
    const sharedHomework=await db.entry.create({data:{module:'homework',title:'Shared assigned work',data:homework}});
    assert.ok((await request('/records/homework','GET',undefined,teacher)).data.some((r:any)=>r.id===sharedHomework.id));

    assert.equal((await request('/attendance','POST',{date:'2026-01-01',records:[{studentId:a.id,status:'Present'}]},teacher)).status,200);
    for(const student of [b,c])assert.equal((await request('/attendance','POST',{date:'2026-01-01',records:[{studentId:student.id,status:'Present'}]},teacher)).status,403);
    assert.equal((await request('/attendance/register?className=Class%201&month=2026-01','GET',undefined,teacher)).data.records.length,1);
    assert.equal((await request('/attendance/register?className=Class%201&section=B&month=2026-01','GET',undefined,teacher)).data.records.length,0);
    assert.equal((await request('/attendance/register?className=One&section=A&month=2026-01','GET',undefined,teacher)).data.records.length,1);
    assert.equal((await request('/attendance/register?className=Class%201&section=&month=2026-01','GET',undefined,admin)).data.records.length,0);
    const scopedRequest={account:{id:first.userId,role:'Class Teacher',permissions:{students:'view'}}};
    assert.equal(teacherAssignments(scopedRequest),teacherAssignments(scopedRequest),'Parallel consumers share one mapping query per request');
    assert.equal(allowedDraftStudents(scopedRequest),allowedDraftStudents(scopedRequest),'Parallel consumers share one draft query per request');
    assert.deepEqual((await allowedDraftStudents(scopedRequest)).map(row=>row.id),[a.id]);
    const accessUsers=created.data.credentials.map((credential:any)=>({id:credential.userId,role:credential.role}));
    await db.configuration.create({data:{id:'access-role:batch-test',data:{name:'Limited teacher',baseRole:'Class Teacher',permissions:{notices:'none'}}}});
    await db.configuration.create({data:{id:`user-access:${first.userId}`,data:{roleId:'batch-test'}}});
    const batchAccess=await effectiveAccessBatch(accessUsers);
    assert.equal(batchAccess.get(first.userId)?.permissions.notices,'none');
    assert.notEqual(batchAccess.get(second.userId)?.permissions.notices,'none','Permission overrides remain recipient-specific');
    await db.configuration.update({where:{id:'access-role:batch-test'},data:{data:{name:'Limited teacher',baseRole:'Class Teacher',permissions:{notices:'view'}}}});
    assert.equal((await effectiveAccessBatch(accessUsers)).get(first.userId)?.permissions.notices,'view','Role changes apply to the next request');

    await db.entry.update({where:{id:mapping.data.id},data:{data:{...mapping.data.data,teacherId:(await db.employee.findUniqueOrThrow({where:{userId:second.userId}})).id}}});
    assert.deepEqual((await request('/attendance/roster','GET',undefined,teacher)).data,[]);
    assert.deepEqual((await request('/attendance','GET',undefined,teacher)).data,[]);
    const unsectioned=await db.entry.create({data:{module:'studentDrafts',title:'Imported student',data:{name:'Imported student',className:'Nursery',section:'',session:''}}});
    const groups=await request('/users/class-mappings','GET',undefined,admin);
    assert.equal(groups.status,200);assert.equal(groups.data.groups.find((g:any)=>g.className==='Nursery').count,1);
    const blankMapping={className:'Nursery',section:'',session:'',teacherId:employee.id};
    assert.equal((await request('/users/class-mappings','GET',undefined,teacher)).status,403);
    assert.equal((await request('/users/class-mappings','PUT',blankMapping,teacher)).status,403);
    assert.equal((await request('/users/class-mappings','PUT',blankMapping,admin)).status,200);
    assert.equal((await request('/users/class-mappings','PUT',blankMapping,admin)).status,200);
    assert.equal(await db.entry.count({where:{module:'academics',title:'Nursery',archived:false}}),1);
    assert.deepEqual((await request('/attendance/roster','GET',undefined,teacher)).data.map((s:any)=>s.id),[unsectioned.id]);
    assert.equal((await request('/records/homework','POST',{...homework,className:'Nursery',section:''},teacher)).status,201);
    assert.equal((await request('/attendance','POST',{date:'2026-01-01',records:[{studentId:unsectioned.id,status:'Present'}]},teacher)).status,200);
    const otherSession=await db.entry.create({data:{module:'studentDrafts',title:'Different session',data:{name:'Different session',className:'Nursery',section:'',session:'2026–2027'}}});
    assert.equal((await request('/attendance','POST',{date:'2026-01-01',records:[{studentId:otherSession.id,status:'Present'}]},teacher)).status,403);
    const batchStudents=Array.from({length:120},(_,i)=>({id:`bulk-student-${i}`,module:'studentDrafts',title:`Bulk student ${i}`,data:{name:`Bulk student ${i}`,className:'Nursery',section:'',session:''}}));
    await db.entry.createMany({data:batchStudents});
    const statuses=['Present','Absent','Late','Half Day','Leave'];
    const batch={date:'2026-01-04',records:batchStudents.map((row,i)=>({studentId:row.id,status:statuses[i%5]}))};
    assert.equal((await request('/attendance','POST',batch,teacher)).status,200);
    const saved=await db.attendance.findMany({where:{date:batch.date}});assert.equal(saved.length,120);
    for(const row of saved)assert.equal(row.status,batch.records.find(item=>item.studentId===row.personKey)?.status);
    const checkIn=new Date('2026-01-04T03:00:00Z');await db.attendance.update({where:{id:saved[0].id},data:{checkIn}});
    assert.equal((await request('/attendance','POST',{...batch,records:batch.records.map(row=>({...row,status:'Present'}))},teacher)).status,200);
    const resaved=await db.attendance.findMany({where:{date:batch.date}});assert.equal(resaved.length,120);assert.ok(resaved.every(row=>row.status==='Present'));
    assert.deepEqual(new Set(resaved.map(row=>row.id)),new Set(saved.map(row=>row.id)),'Batch updates preserve record IDs');
    assert.equal(resaved.find(row=>row.id===saved[0].id)?.checkIn?.toISOString(),checkIn.toISOString());
    const invalidBatch=await request('/attendance','POST',{date:'2026-01-05',records:[{studentId:batchStudents[0].id,status:'Absent'},{employeeId:'nonexistent-employee',status:'Present'}]},admin);
    assert.ok(invalidBatch.status>=400);assert.equal(await db.attendance.count({where:{date:'2026-01-05'}}),0,'A failed batch cannot partly save attendance');
    const studentLogin=await db.user.create({data:{email:'registered-student@openmind.in',name:'Registered student',role:'Student',passwordHash:await bcrypt.hash('Fixture Student 1234',4)}});
    const parent=await db.user.create({data:{email:'registered-parent@example.com',name:'Parent',role:'Parent',passwordHash:studentLogin.passwordHash}});
    const selfCreated=await db.student.create({data:{name:studentLogin.name,email:studentLogin.email,userId:studentLogin.id,parentId:parent.id,parentName:parent.name,parentEmail:parent.email,admissionNo:'TEST-SELF',dob:'2015-01-01',gender:'Female',className:'Class 9',section:'A',session:'2026–2027',phone:'1234567890',address:'Test',details:{}}});
    await db.auditLog.create({data:{actorId:first.userId,action:'create',entity:'student',entityId:selfCreated.id}});
    assert.equal((await request('/students','GET',undefined,teacher)).data.some((s:any)=>s.id===selfCreated.id),true);
    assert.equal((await request('/attendance','POST',{date:'2026-01-01',records:[{studentId:selfCreated.id,status:'Present'}]},teacher)).status,403);
    // Employee attendance is admin/principal managed; student marking stays section-scoped.
    const staffDay='2026-02-03';
    const employeeMark=(status:string,employeeId=employee.id,period='Daily')=>({date:staffDay,period,records:[{employeeId,status}]});
    const staffClients:Record<string,Client>={};
    for(const role of ['Principal','School Admin','HR Manager','Vice Principal','Employee']){
      const email=role.toLowerCase().replaceAll(' ','-')+'@staff-test.invalid';
      await db.user.create({data:{email,name:role,role,passwordHash:await bcrypt.hash(password,4)}});
      staffClients[role]=await login(email,password,role==='Principal'||role==='Vice Principal'?'principal':role==='School Admin'?'admin':role==='HR Manager'?'hr':'employee');
    }
    assert.equal((await request('/attendance','POST',employeeMark('Present'),admin)).status,200);
    const savedStaff=await db.attendance.findUniqueOrThrow({where:{personKey_date_period:{personKey:employee.id,date:staffDay,period:'Daily'}}});
    assert.equal((await request('/attendance','POST',employeeMark('Absent'),staffClients.Principal)).status,200,'Principal can record staff despite view-only student attendance permission');
    assert.equal((await request('/attendance','POST',employeeMark('Leave'),staffClients['School Admin'])).status,200);
    for(const client of [teacher,staffClients['HR Manager'],staffClients['Vice Principal'],staffClients.Employee]){
      assert.equal((await request('/attendance','POST',employeeMark('Present'),client)).status,403);
      for(const action of ['in','out'])assert.equal((await request('/attendance/check','POST',{action},client)).status,403);
    }
    assert.equal((await request('/attendance/check','POST',{action:'in'},admin)).status,403);
    for(const status of ['Late','Half Day'])assert.equal((await request('/attendance','POST',employeeMark(status),admin)).status,400);
    assert.equal((await request('/attendance','POST',employeeMark('Present',employee.id,'Period 1'),admin)).status,400);
    assert.equal((await request('/attendance','POST',employeeMark('Present','missing-employee'),admin)).status,400);
    const finalStaff=await db.attendance.findUniqueOrThrow({where:{id:savedStaff.id}});
    assert.equal(finalStaff.status,'Leave');assert.equal(finalStaff.checkIn,null);assert.equal(finalStaff.checkOut,null);
    const secondEmployee=await db.employee.findUniqueOrThrow({where:{userId:second.userId}});
    assert.equal((await request('/attendance','POST',employeeMark('Present',secondEmployee.id),admin)).status,200);
    const own=(await request('/attendance/self','GET',undefined,teacher)).data;
    assert.equal(own.find((r:any)=>r.date===staffDay)?.status,'Leave');assert.ok(own.every((r:any)=>r.employeeId===employee.id));
    assert.equal((await request('/portal-summary','GET',undefined,teacher)).data.attendance.find((r:any)=>r.date===staffDay)?.status,'Leave');
    assert.ok(!(await request('/attendance','GET',undefined,staffClients['HR Manager'])).data.some((r:any)=>r.employeeId),'HR cannot read other staff attendance');
    assert.equal((await request('/attendance','POST',{date:staffDay,records:[{studentId:batchStudents[0].id,status:'Present'},{employeeId:employee.id,status:'Present'}]},teacher)).status,403);
    assert.equal(await db.attendance.count({where:{personKey:batchStudents[0].id,date:staffDay}}),0,'Rejected mixed staff/student batch is atomic');
    // Clearing a saved mark is employee-only and affects only the selected date/person.
    const otherDay='2026-02-04';
    assert.equal((await request('/attendance','POST',{...employeeMark('Absent'),date:otherDay},admin)).status,200);
    for(const client of [teacher,staffClients['HR Manager'],staffClients['Vice Principal'],staffClients.Employee])assert.equal((await request('/attendance','POST',employeeMark('Not marked'),client)).status,403);
    for(const status of ['Present','Absent','Leave']){
      assert.equal((await request('/attendance','POST',employeeMark(status),admin)).status,200);
      assert.equal((await request('/attendance','POST',employeeMark('Not marked'),staffClients.Principal)).status,200);
      assert.equal(await db.attendance.count({where:{employeeId:employee.id,date:staffDay}}),0);
      const history=(await request('/attendance/self','GET',undefined,teacher)).data;
      assert.equal(history.some((r:any)=>r.date===staffDay),false);
      assert.equal(history.find((r:any)=>r.date===otherDay)?.status,'Absent');
      assert.equal(await db.attendance.count({where:{employeeId:secondEmployee.id,date:staffDay,status:'Present'}}),1);
    }
    assert.equal((await request('/attendance','POST',employeeMark('Not marked'),admin)).status,200,'Clearing twice is safe');
    assert.equal((await request('/attendance','POST',{date:staffDay,records:[{studentId:batchStudents[0].id,status:'Not marked'}]},admin)).status,400);
    const tokenHash=createHash('sha256').update('old-reset').digest('hex');await db.passwordReset.create({data:{tokenHash,userId:first.userId,expiresAt:new Date(Date.now()+60000)}});
    const reset=await request(`/users/${first.userId}/generated-credentials`,'POST',{},admin);assert.equal(reset.status,200,JSON.stringify(reset.data));assert.match(reset.data.credentials.password,/^[1-9][0-9]{7}$/);
    assert.equal((await request('/auth/me','GET',undefined,teacher)).status,401);assert.equal(await db.passwordReset.count({where:{userId:first.userId}}),0);
    await login(first.email,reset.data.credentials.password);
    assert.equal((await request('/auth/login','POST',{email:first.email,password:first.password})).status,401);
    await db.user.update({where:{id:first.userId},data:{active:false}});
    assert.equal((await request(`/users/${first.userId}/generated-credentials`,'POST',{},admin)).status,400);
    await flushActivity();
    const logs=JSON.stringify(await db.auditLog.findMany())+JSON.stringify(await db.entry.findMany({where:{module:'activity'}}));
    for(const value of [first.password,second.password,reset.data.credentials.password])assert.equal(logs.includes(value),false);
  }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));await flushActivity();await db.$disconnect();}
});
