import {chromium, expect as baseExpect} from '@playwright/test';
const expect=baseExpect.configure({timeout:15000});
const directory=process.argv[2]||'dist';
import assert from 'node:assert/strict';
import {readFile, mkdir} from 'node:fs/promises';
import path from 'node:path';

// Separate browser contexts simulate staff devices; all data and HTTP are fixtures.
const origin = 'https://www.openmindspublicschool.in';
const browser = await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless:true});
let version = 1, failNextSave = true, failNextProfile = false, failedProfileReads = 0;
const stamp = () => new Date(Date.UTC(2026,11,4,0,0,version)).toISOString();
const common = {className:'Nursery',section:'A',session:'2026–2027',dob:'2020-01-01',gender:'Female',parentName:'Guardian',parentEmail:'parent@fixture.test',phone:'9999999999',address:'School Road'};
let registered = {...common,id:'registered',name:'Registered Child',admissionNo:'OM-01',email:'child@fixture.test',isDraft:false,updatedAt:stamp(),details:{rollNumber:'9',motherName:'Guardian mother'}};
let draft = {...common,id:'draft',name:'Imported Child',admissionNo:'',email:'',isDraft:true,updatedAt:stamp(),details:{rollNumber:'3',importNote:'Keep original source'}};
const errors = [], writes = [];
async function open(role, route, viewport={width:1400,height:1000}) {
  const context = await browser.newContext({viewport, reducedMotion:'reduce'});
  const page = await context.newPage(); page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',async intercepted=>{
    const request=intercepted.request(),url=new URL(request.url()),p=url.pathname;
    if(url.origin!==origin)return intercepted.abort();
    if(p.startsWith('/api/')) {
      let json=[];
      if(p==='/api/auth/me'||p==='/api/auth/login')json={user:{id:role,name:role==='Student'?registered.name:role,role},csrf:'fixture-csrf'};
      else if(p==='/api/setup')json={required:false};
      else if(p==='/api/public')json={pages:{},settings:{}};
      else if(p==='/api/school-settings')json={academicSession:'2026–2027'};
      else if(p.includes('notifications'))json={rows:[],recent:[],total:0,unread:0};
      else if(p==='/api/integrations')json={};
      else if(p==='/api/students/changes')json={version:String(version)};
      else if(p==='/api/students'&&request.method()==='GET')json=[registered];
      else if(p==='/api/student-drafts')json=[{id:draft.id,updatedAt:draft.updatedAt,data:draft}];
      else if(p==='/api/students/register'||p==='/api/attendance/roster')json=[registered,draft];
      else if(p==='/api/attendance/register')json={records:[],month:url.searchParams.get('month')};
      else if(p.endsWith('/profile')){if(failNextProfile){failNextProfile=false;failedProfileReads++;return intercepted.fulfill({status:503,json:{error:'Temporary refresh interruption'}});}json={student:p.includes('/draft/')?draft:registered,month:url.searchParams.get('month'),access:{edit:role==='Super Admin',attendance:true,fees:false,documents:false},invoices:[],pending:[],documents:[],attendance:[],photo:null};}
      else if(p.endsWith('/identity')&&request.method()==='PATCH'){
        assert.equal(request.headers()['x-csrf-token'],'fixture-csrf');
        if(failNextSave){failNextSave=false;return intercepted.fulfill({status:503,json:{error:'Save interrupted. Please retry.'}});}
        const body=request.postDataJSON(),old=p.includes('/draft/')?draft:registered;
        if(body.expectedUpdatedAt!==old.updatedAt)return intercepted.fulfill({status:409,json:{error:'Changed elsewhere.'}});
        writes.push(body);version++;failNextProfile=true;
        json={...old,name:body.name,details:{...old.details,rollNumber:body.rollNumber},updatedAt:stamp()};
        if(old.isDraft)draft=json;else registered=json;
      }else if(p==='/api/student-drafts/draft'&&request.method()==='PUT'){
        const body=request.postDataJSON();assert.equal(body.expectedUpdatedAt,draft.updatedAt);writes.push(body);version++;
        draft={...draft,...body,updatedAt:stamp()};json={id:draft.id,updatedAt:draft.updatedAt,data:draft};
      }
      return intercepted.fulfill({json});
    }
    try {return intercepted.fulfill({body:await readFile(path.join(directory,p==='/'?'index.html':p)),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.jpeg':'image/jpeg','.svg':'image/svg+xml'})[path.extname(p)]||(p==='/'?'text/html':'application/octet-stream')});}
    catch {return intercepted.fulfill({status:404,body:'Missing fixture asset'});}
  });
  await page.goto(origin+'/#/'+route);
  if(directory==='dist-mobile'){
    if(role==='Class Teacher'||role==='Student')await page.getByRole('link',{name:role==='Student'?'Student':'Teacher',exact:true}).click();
    await expect(page.getByRole('button',{name:role==='Student'?'Sign in as student':role==='Class Teacher'?'Sign in as teacher':'Sign in as super admin',exact:true})).toBeVisible();
    await page.locator('[name=identifier]').fill('fixture@school.test');
    await page.locator('[name=password]').fill('fixture-password');
    await page.getByRole('button',{name:/Sign in as/}).click();
    await expect(page).toHaveURL(/overview$/);
    await page.evaluate(value=>location.hash='/'+value,route);
  }
  return page;
}
try {
  const admin=await open('Super Admin','admin/students');
  const teacher=await open('Class Teacher','teacher/attendance');
  const profile=await open('Class Teacher','teacher/students?profile=draft');
  const pupil=await open('Student','student/students?profile=registered');
  await teacher.getByRole('button',{name:'Nursery A attendance, 2 students',exact:true}).click();
  await teacher.getByRole('group',{name:'Attendance for Imported Child'}).getByRole(directory==='dist-mobile'?'checkbox':'radio',{name:'Present',exact:true}).check();
  await admin.getByRole('button',{name:'Nursery A, 2 students',exact:true}).click();
  await admin.getByRole('button',{name:'Edit class list'}).click();
  let row=admin.getByRole('form',{name:'Edit Imported Child',exact:true});
  await row.getByRole('textbox',{name:'Name for Imported Child',exact:true}).fill('Corrected Child');
  await row.getByRole('textbox',{name:'Roll number for Imported Child',exact:true}).fill('1');
  await row.getByRole('button',{name:'Save student',exact:true}).click();
  await expect(row.getByRole('alert')).toContainText('Your changes are still here');
  await expect(row.getByRole('textbox',{name:'Name for Imported Child',exact:true})).toHaveValue('Corrected Child');
  assert.equal(writes.length,0);
  await row.getByRole('button',{name:'Save student',exact:true}).click();
  row=admin.getByRole('form',{name:'Edit Corrected Child',exact:true});
  await expect(row.getByRole('status')).toContainText('Saved');
  await expect(profile.getByRole('heading',{name:'Corrected Child',exact:true})).toBeVisible();
  assert.equal(failedProfileReads,1,'A failed background refresh was retried automatically');
  const attendanceRow=teacher.locator('tbody tr').filter({hasText:'Corrected Child'});
  await expect(attendanceRow).toContainText('1');
  await expect(attendanceRow.getByRole(directory==='dist-mobile'?'checkbox':'radio',{name:'Present',exact:true})).toBeChecked();
  await expect(teacher.locator('tbody tr').first()).toContainText('Corrected Child');

  const registeredRow=admin.getByRole('form',{name:'Edit Registered Child',exact:true});
  await registeredRow.getByRole('textbox',{name:'Name for Registered Child',exact:true}).fill('Corrected Registered Child');
  await registeredRow.getByRole('button',{name:'Save student',exact:true}).click();
  await expect(pupil.getByRole('heading',{name:'Corrected Registered Child',exact:true})).toBeVisible();
  await expect(pupil.locator('.sidebar-user')).toContainText('Corrected Registered Child');
  await row.getByRole('textbox',{name:'Name for Corrected Child',exact:true}).fill('Unsubmitted typing');
  version++;draft={...draft,name:'Changed on another device',updatedAt:stamp()};
  row=admin.getByRole('form',{name:'Edit Changed on another device',exact:true});
  await expect(row.getByRole('textbox',{name:'Name for Changed on another device',exact:true})).toHaveValue('Unsubmitted typing');
  await expect(row.getByRole('button',{name:'Save student',exact:true})).toBeDisabled();
  await row.getByRole('button',{name:'Load latest details',exact:true}).click();
  await expect(row.getByRole('textbox',{name:'Name for Changed on another device',exact:true})).toHaveValue(draft.name);
  await row.getByRole('button',{name:'All details',exact:true}).click();
  const form=admin.getByRole('dialog');
  await form.getByLabel('Full name').fill('Final Student Name');
  await form.getByLabel('Roll number').fill('2');
  await form.getByLabel('Parent phone').fill('9876543210');
  await form.getByRole('button',{name:'Save record',exact:true}).click();
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  await expect(admin.locator('.student-roster-table')).toContainText('Final Student Name');
  assert.equal(draft.phone,'9876543210');assert.equal(draft.details.importNote,'Keep original source');
  await expect(profile.getByRole('heading',{name:'Final Student Name',exact:true})).toBeVisible();
  await profile.reload();
  if(directory==='dist-mobile'){
    await profile.getByRole('link',{name:'Teacher',exact:true}).click();
    await expect(profile.getByRole('button',{name:'Sign in as teacher',exact:true})).toBeVisible();
    await profile.locator('[name=identifier]').fill('fixture@school.test');
    await profile.locator('[name=password]').fill('fixture-password');
    await profile.getByRole('button',{name:'Sign in as teacher',exact:true}).click();
    await expect(profile).toHaveURL(/overview$/);
    await profile.evaluate(()=>location.hash='/teacher/students?profile=draft');
  }
  await expect(profile.getByRole('heading',{name:'Final Student Name',exact:true})).toBeVisible();
  await expect(teacher.getByRole('button',{name:'Edit class list'})).toHaveCount(0);
  await admin.setViewportSize({width:390,height:844});
  await admin.getByRole('button',{name:'Edit class list'}).click();
  await expect(admin.getByRole('form',{name:'Edit Final Student Name',exact:true})).toBeVisible();
  // Saved rolls move rows in both directions without discarding another row's typing.
  const sortedRows=admin.locator('.student-edit-row');
  const movingRow=admin.getByRole('form',{name:'Edit Final Student Name',exact:true});
  const pendingRow=admin.getByRole('form',{name:'Edit Corrected Registered Child',exact:true});
  const pendingName=pendingRow.getByRole('textbox',{name:'Name for Corrected Registered Child',exact:true});
  await pendingName.fill('Keep this unsaved name');
  await movingRow.getByRole('textbox',{name:'Roll number for Final Student Name',exact:true}).fill('15');
  await expect(sortedRows.first()).toHaveAttribute('aria-label','Edit Final Student Name');
  failNextSave=true;
  await movingRow.getByRole('button',{name:'Save student',exact:true}).click();
  await expect(movingRow.getByRole('alert')).toBeVisible();
  await expect(sortedRows.first()).toHaveAttribute('aria-label','Edit Final Student Name');
  await movingRow.getByRole('button',{name:'Save student',exact:true}).click();
  await expect(sortedRows.last()).toHaveAttribute('aria-label','Edit Final Student Name');
  await expect(pendingName).toHaveValue('Keep this unsaved name');
  await movingRow.getByRole('textbox',{name:'Roll number for Final Student Name',exact:true}).fill('1');
  await expect(sortedRows.last()).toHaveAttribute('aria-label','Edit Final Student Name');
  await movingRow.getByRole('button',{name:'Save student',exact:true}).click();
  await expect(sortedRows.first()).toHaveAttribute('aria-label','Edit Final Student Name');
  await expect(pendingName).toHaveValue('Keep this unsaved name');
  await pendingRow.getByRole('button',{name:'Undo changes',exact:true}).click();
  const overflow=await admin.getByRole('dialog').evaluate(el=>el.scrollWidth>el.clientWidth+2);
  assert.equal(overflow,false,'The class editor fits a phone screen');
  await mkdir('test-results',{recursive:true});
  await expect(admin.getByRole('dialog')).toHaveCSS('opacity','1');
  await admin.screenshot({path:`test-results/student-editing-${directory}-mobile.png`,fullPage:true});
  await admin.setViewportSize({width:1400,height:1000});
  await admin.screenshot({path:`test-results/student-editing-${directory}-desktop.png`,fullPage:true});
  await admin.getByRole('button',{name:'Close dialog',exact:true}).click();
  await expect(admin.locator('.student-roster-table tbody tr').first()).toContainText('Final Student Name');
  assert.deepEqual(errors,[]);
  console.log('PASS: class editing, retry, cross-device auto refresh, roll sorting, unsaved attendance, conflict protection, full details and mobile layout. Fixtures only.');
} finally {await browser.close();}
