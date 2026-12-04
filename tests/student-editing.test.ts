import {test} from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import {app} from '../server/app';
import {db} from '../server/db';
import {flushActivity} from '../server/activity';

test('Student edits persist across scoped registers, profiles and linked histories', async () => {
  assert.match(process.env.DATABASE_URL || '', /\/test_people/, 'Use the disposable database runner');
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${(server.address() as any).port}`;
  type Client = {cookie?: string; csrf?: string};
  async function request(path: string, method = 'GET', body?: any, client: Client = {}) {
    const response = await fetch(origin + '/api' + path, {method, headers: {
      'x-school-request': '1', 'content-type': 'application/json', ...(client.cookie ? {cookie: client.cookie} : {}), ...(client.csrf ? {'x-csrf-token': client.csrf} : {}),
    }, body: body ? JSON.stringify(body) : undefined});
    return {status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0]};
  }
  try {
    const passwordHash = await bcrypt.hash('fixture-password', 4);
    const admin = await db.user.create({data: {name:'Admin', email:'admin@fixture.test', role:'Super Admin', passwordHash}});
    const teacher = await db.user.create({data: {name:'Teacher', email:'teacher@fixture.test', role:'Class Teacher', passwordHash}});
    const employee = await db.employee.create({data: {name:'Teacher', email:teacher.email, employeeNo:'EMP-EDIT', userId:teacher.id, phone:'', department:'', designation:'Class Teacher', joiningDate:'', qualification:'', details:{}}});
    await db.entry.create({data: {module:'academics', title:'Nursery', data:{section:'A', session:'2026–2027', teacherId:employee.id}}});
    const parent = await db.user.create({data: {name:'Guardian', email:'guardian@fixture.test', role:'Parent', active:false, passwordHash}});
    const studentUser = await db.user.create({data: {name:'Original Child', email:'child@fixture.test', role:'Student', passwordHash}});
    const values = {name:'Original Child', email:studentUser.email, className:'Nursery', section:'A', session:'2026–2027', dob:'2020-01-01', gender:'Female', parentName:parent.name, parentEmail:parent.email, phone:'9876543210', address:'Original address', details:{rollNumber:'9', motherName:'Keep this name', extraNote:'Keep this note'}};
    const student = await db.student.create({data: {...values, admissionNo:'OM-EDIT', userId:studentUser.id, parentId:parent.id}});
    const draft = await db.entry.create({data: {module:'studentDrafts', title:'Imported Child', data:{name:'Imported Child', className:'Nursery', section:'A', session:'2026–2027', details:{rollNumber:'3', importNote:'Original import'}}}});
    await db.attendance.create({data: {personKey:draft.id, date:'2026-12-03', period:'Daily', status:'Present', markedBy:admin.id}});
    await db.attendance.create({data: {personKey:student.id, studentId:student.id, date:'2026-12-03', period:'Daily', status:'Absent', markedBy:admin.id}});
    const signIn = async (email: string) => {const r = await request('/auth/login','POST',{email,password:'fixture-password'});assert.equal(r.status,200);return {cookie:r.cookie,csrf:r.data.csrf};};
    const adminClient = await signIn(admin.email), teacherClient = await signIn(teacher.email);
    const before = await request('/students/changes','GET',undefined,teacherClient);
    assert.deepEqual(Object.keys(before.data),['version']);
    assert.equal((await request('/students/changes')).status,401);
    const update = {name:'Updated Child', rollNumber:'1', expectedUpdatedAt:student.updatedAt.toISOString()};
    assert.equal((await request(`/students/${student.id}/identity`,'PATCH',update,teacherClient)).status,403);
    assert.equal((await request(`/students/${student.id}/identity`,'PATCH',update,{cookie:adminClient.cookie})).status,403);
    const saved = await request(`/students/${student.id}/identity`,'PATCH',update,adminClient);
    assert.equal(saved.status,200,JSON.stringify(saved.data));
    assert.equal(saved.data.details.motherName,values.details.motherName);
    assert.equal((await request(`/students/${student.id}/identity`,'PATCH',{...update,name:'Stale overwrite'},adminClient)).status,409);
    const draftSaved = await request(`/students/${draft.id}/identity`,'PATCH',{name:'Updated Imported Child',rollNumber:'2',expectedUpdatedAt:draft.updatedAt.toISOString()},adminClient);
    assert.equal(draftSaved.status,200,JSON.stringify(draftSaved.data));
    assert.equal(draftSaved.data.details.importNote,'Original import');
    const after = await request('/students/changes','GET',undefined,teacherClient);
    assert.notEqual(after.data.version,before.data.version);
    for (const endpoint of ['/students/register','/attendance/roster']) {
      const roster = await request(endpoint,'GET',undefined,teacherClient);
      assert.equal(roster.data.find((s:any)=>s.id===student.id).name,'Updated Child');
      assert.equal(roster.data.find((s:any)=>s.id===draft.id).details.rollNumber,'2');
      assert.ok(roster.data.find((s:any)=>s.id===draft.id).updatedAt);
    }
    for (const [id,name] of [[student.id,'Updated Child'],[draft.id,'Updated Imported Child']]) {
      const profile = await request(`/students/${id}/profile?month=2026-12`,'GET',undefined,teacherClient);
      assert.equal(profile.data.student.name,name);
      assert.equal(profile.data.attendance.length,1,'Renaming preserves attendance links');
    }
    const full = {...values, name:'Final Child', admissionNo:'OM-CORRECTED', email:'corrected-child@fixture.test', parentName:'Corrected Guardian', parentEmail:'corrected-guardian@fixture.test', phone:'9999999999', address:'Corrected address', section:'B', details:{...values.details,rollNumber:'12'},expectedUpdatedAt:saved.data.updatedAt};
    const edited = await request(`/students/${student.id}`,'PUT',full,adminClient);
    assert.equal(edited.status,200,JSON.stringify(edited.data));
    assert.equal(edited.data.id,student.id);
    assert.equal(edited.data.admissionNo,'OM-CORRECTED');
    assert.equal(edited.data.parentEmail,full.parentEmail);
    assert.notEqual(edited.data.parentId,parent.id);
    assert.equal((await db.user.findUniqueOrThrow({where:{id:parent.id}})).email,parent.email,'Other guardian links are not rewritten');
    const account = await db.user.findUniqueOrThrow({where:{id:studentUser.id}});
    assert.equal(account.name,'Final Child');assert.equal(account.email,full.email);assert.equal(account.passwordHash,passwordHash);
    assert.equal((await request('/attendance/roster','GET',undefined,teacherClient)).data.some((s:any)=>s.id===student.id),false,'Moving section updates teacher scope');
    assert.equal((await request(`/students/${student.id}/profile`,'GET',undefined,teacherClient)).status,403);
    assert.equal((await request(`/students/${student.id}`,'PUT',{...full,name:'Stale'},adminClient)).status,409);
    const draftFull = {...draftSaved.data, name:'Final imported name',phone:'9998887777'};
    delete draftFull.id;delete draftFull.isDraft;delete draftFull.admissionNo;delete draftFull.updatedAt;
    const finalDraft = await request(`/student-drafts/${draft.id}`,'PUT',{...draftFull,expectedUpdatedAt:draftSaved.data.updatedAt},adminClient);
    assert.equal(finalDraft.status,200,JSON.stringify(finalDraft.data));
    assert.equal((await request(`/student-drafts/${draft.id}`,'PUT',{...draftFull,expectedUpdatedAt:draftSaved.data.updatedAt},adminClient)).status,409);
    assert.equal((await request('/students/register','GET',undefined,teacherClient)).data.find((s:any)=>s.id===draft.id).phone,'9998887777');
  } finally {
    await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    await flushActivity(); await db.$disconnect();
  }
});
