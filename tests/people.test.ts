import {test} from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import {createHash} from 'node:crypto';
import {app} from '../server/app';
import {db} from '../server/db';
import {flushActivity} from '../server/activity';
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
    assert.equal((await request('/attendance','POST',{date:'2026-01-01',records:[{studentId:a.id,status:'Present'}]},teacher)).status,200);
    for(const student of [b,c])assert.equal((await request('/attendance','POST',{date:'2026-01-01',records:[{studentId:student.id,status:'Present'}]},teacher)).status,403);
    assert.equal((await request('/attendance/register?className=Class%201&month=2026-01','GET',undefined,teacher)).data.records.length,1);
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
    assert.equal((await request('/attendance','POST',{date:'2026-01-01',records:[{studentId:unsectioned.id,status:'Present'}]},teacher)).status,200);
    const otherSession=await db.entry.create({data:{module:'studentDrafts',title:'Different session',data:{name:'Different session',className:'Nursery',section:'',session:'2026–2027'}}});
    assert.equal((await request('/attendance','POST',{date:'2026-01-01',records:[{studentId:otherSession.id,status:'Present'}]},teacher)).status,403);
    const studentLogin=await db.user.create({data:{email:'registered-student@openmind.in',name:'Registered student',role:'Student',passwordHash:await bcrypt.hash('Fixture Student 1234',4)}});
    const parent=await db.user.create({data:{email:'registered-parent@example.com',name:'Parent',role:'Parent',passwordHash:studentLogin.passwordHash}});
    const selfCreated=await db.student.create({data:{name:studentLogin.name,email:studentLogin.email,userId:studentLogin.id,parentId:parent.id,parentName:parent.name,parentEmail:parent.email,admissionNo:'TEST-SELF',dob:'2015-01-01',gender:'Female',className:'Class 9',section:'A',session:'2026–2027',phone:'1234567890',address:'Test',details:{}}});
    await db.auditLog.create({data:{actorId:first.userId,action:'create',entity:'student',entityId:selfCreated.id}});
    assert.equal((await request('/students','GET',undefined,teacher)).data.some((s:any)=>s.id===selfCreated.id),true);
    assert.equal((await request('/attendance','POST',{date:'2026-01-01',records:[{studentId:selfCreated.id,status:'Present'}]},teacher)).status,403);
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
