import {moduleCatalog,canAccessModule,portalNames,permissionsForRole,delegatableModules} from '../shared/portals.ts';
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';

const origin='https://www.openmindspublicschool.in';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
await mkdir('test-results',{recursive:true});
let page;
try{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 page=await context.newPage();page.setDefaultTimeout(10000);
 const errors=[],calls=[],mutations=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.savedFiles=[];window.SchoolFiles={postMessage:value=>window.savedFiles.push(JSON.parse(value))};});
 const day=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}),month=day.slice(0,7);
 const student={id:'s1',name:'Test Student',className:'Class 4',section:'A',admissionNo:'TEST-001',session:'2026–2027',email:'student@example.invalid',parentName:'Test Guardian',parentEmail:'guardian@example.invalid',phone:'',details:{rollNumber:'1'},dob:'2016-04-01',gender:'Female',address:''};
 const employee={id:'e1',name:'Test Teacher',employeeNo:'EMP-TEST',userId:'teacher',designation:'Teacher',department:'Teaching',email:'teacher@example.invalid',details:{}};
 const assignments=[{id:'hw1',title:'Reading assignment',status:'Active',data:{className:'Class 4',section:'A',subject:'English',dueDate:day,instructions:'Read chapter one and write a summary.'}}],submissions=[];
 const exam={id:'exam1',name:'Term assessment',subject:'English',className:'Class 4',session:'2026–2027',date:day,maxMarks:50,passMarks:20,published:true,marks:[{id:'m1',studentId:'s1',score:42,remarks:'Good progress'}]};
 const invoice={id:'i1',number:'INV-TEST',title:'Tuition',studentId:'s1',student:{name:student.name},amount:35000,dueDate:day,issueStatus:'Issued',paid:0,outstanding:35000,status:'Unpaid',payments:[],adjustments:[],installments:[],items:[],snapshot:{},overdueAmount:0};
 let role='Super Admin',expire=false,failDashboard=false;
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),p=url.pathname;
  if(url.origin!==origin)return route.abort();
  if(!p.startsWith('/api/')){
   const file=path.join('dist-mobile',p==='/'?'index.html':p),type={'.html':'text/html','.js':'application/javascript','.css':'text/css','.jpeg':'image/jpeg','.svg':'image/svg+xml'}[path.extname(file)];
   try{return route.fulfill({body:await readFile(file),contentType:type||'application/octet-stream'});}catch{return route.fulfill({status:404,body:'Missing asset'});}
  }
  if(/^\/api\/reports\/(student|idcard|reportcard)\/s1$/.test(p))return route.fulfill({body:Buffer.from('%PDF-1.4\nfixture'),headers:{'content-type':'application/pdf'}});
  calls.push(p);if(expire&&!p.startsWith('/api/auth/'))return route.fulfill({status:401,json:{error:'Sign in required.'}});
  let json=[];
  if(req.method()!=='GET'){mutations.push(p);assert.equal(req.headers()['x-school-request'],'1');if(!p.startsWith('/api/auth/'))assert.equal(req.headers()['x-csrf-token'],'test-csrf');}
  if(p==='/api/auth/login'){role={admin:'Super Admin',principal:'Principal',student:'Student',teacher:'Teacher',hr:'HR Manager',accounts:'Accountant',employee:'Employee'}[req.postDataJSON().portal];assert.ok(role);json={user:{id:role==='Teacher'?'teacher':'u1',name:role==='Student'?'Test Student':role==='Teacher'?'Test Teacher':'Test Admin',email:'user@example.invalid',role},csrf:'test-csrf'};}
  else if(p==='/api/auth/recovery'||p==='/api/auth/logout')json={ok:true};
  else if(p==='/api/dashboard'){if(failDashboard)return route.fulfill({status:503,json:{error:'Test service temporarily unavailable.'}});json={students:1,employees:1,collected:0,admissions:0};}
  else if(p==='/api/portal-summary')json={students:[student],employee:null,attendance:[{id:'a1',studentId:'s1',personKey:'s1',date:day,status:'Present',period:'Daily'}],invoices:[invoice],pending:35000,payroll:[],leave:[],notices:[],events:[],homework:assignments,submissions,timetable:[],exams:[exam]};
  else if(p==='/api/workspace-summary')json={kind:'teacher',counts:{students:1,pendingApprovals:0},employee,requests:[],unread:0};
  else if(p==='/api/school-settings')json={name:"Open Mind's Public School",academicSession:'2026–2027',email:'office@example.invalid',phone:'',address:'Test school address'};
  else if(p==='/api/permission-catalog')json={modules:moduleCatalog,baseRoles:['Teacher','Student','Employee'],defaults:Object.fromEntries(['Teacher','Student','Employee'].map(r=>[r,permissionsForRole(r)])),delegatableModules};
  else if(p==='/api/activity')json={rows:[],users:[],summary:{total:0,people:0,changed:0,blocked:0},total:0,page:1,staff:[]};
  else if(p.startsWith('/api/fees/office/ledger/'))json={opening:0,closing:35000,outstanding:35000,advance:0,entries:[]};
  else if(p.startsWith('/api/fees/office/reports/'))json={rows:[]};
  else if(p==='/api/integrations')json={payments:false};
  else if(p.startsWith('/api/notifications'))json={rows:[],recent:[],unread:0,total:0,all:0,page:1,asOf:new Date().toISOString()};
  else if(p==='/api/students'||(p==='/api/students/register'||p==='/api/attendance/roster'))json=[student];
  else if(p==='/api/employees'||p==='/api/directory')json=[employee];
  else if(p==='/api/fees')json=[invoice];
  else if(p==='/api/fees/office/state')json={session:'2026–2027',sessions:['2026–2027'],students:[{...student,assignment:{transportRequired:false,route:'',extraKeys:[],discountKeys:[]}}],invoices:[invoice],collections:[],current:[],versions:[],assignments:[],actors:{},pendingLegacy:[],batches:[],followups:[],permissions:{manage:true,collect:true,approve:true,configure:true},integrations:{gateway:false},initialized:true};
  else if(p==='/api/fees/schedule')json={session:'2026–2027',tuition:[],transport:[]};
  else if(p==='/api/exams')json=[exam];
  else if(p==='/api/documents')json=[];
  else if(p==='/api/attendance/register')json={month,records:[]};
  else if(p==='/api/students/s1/profile')json={student,access:{fees:true,payments:false,attendance:true,documents:true,edit:false,uploadDocuments:true},invoices:[invoice],attendance:[],pending:[],documents:[],photo:null};
  else if(p==='/api/records/homework'){
   if(req.method()==='POST'){const body=req.postDataJSON();json={id:'hw2',title:body.title,status:'Active',data:body};assignments.push(json);}else json=assignments;
  }else if(p==='/api/records/submissions'){
   if(req.method()==='POST'){const body=req.postDataJSON();json={id:'sub1',title:body.title,studentId:'s1',student,status:'Submitted',relatedTitle:'Reading assignment',data:body};submissions.push(json);}else json=submissions;
  }else if(p==='/api/records/submissions/sub1/feedback'){const body=req.postDataJSON();submissions[0].data={...submissions[0].data,...body};json={ok:true};}
  else if(p==='/api/records/timetable')json=[{id:'t1',title:'English',status:'Active',data:{className:'Class 4',section:'A',day:'Monday',start:'09:00',end:'09:40',teacherId:'e1',room:'Room A'}}];
  else if(p==='/api/records/academics')json=[{id:'class1',title:'Class 4',data:{section:'A',session:'2026–2027',subjects:'English',teacherId:'e1'}}];
  else if(p==='/api/analytics')json={date:day,studentCount:1,employeeCount:1,classes:[],departments:[],exams:[],billed:35000,collected:0,pending:35000};
  return route.fulfill({json});
 });
 const go=async(key,portal)=>{await page.evaluate(hash=>{location.hash=hash;},`/${portal}/${key}`);await expect(page).toHaveURL(new RegExp(`#/${portal}/${key}$`));await page.locator('.apk-skeleton').waitFor({state:'hidden'});await page.locator('.portal-content .skeleton').first().waitFor({state:'hidden'});};
 const login=async(portal)=>{await page.goto(origin+'/');await page.reload();await page.getByRole('link',{name:portalNames[portal],exact:true}).click();await expect(page.getByRole('button',{name:`Sign in as ${portalNames[portal].toLowerCase()}`,exact:true})).toBeVisible();await page.locator('[name=identifier]').fill('fixture@example.invalid');await page.locator('[name=password]').fill('fixture-password');await page.getByRole('button',{name:/^Sign in as /}).click();await expect(page).toHaveURL(new RegExp(`#/${portal}/overview$`));};

 const audit=[];
 async function inspect(label){
  await page.waitForTimeout(250);
  await page.locator('.apk-skeleton,.portal-content .skeleton,.fo-loading').first().waitFor({state:'hidden'});
  await page.evaluate(()=>document.fonts.ready);
  const report=await page.evaluate(()=>{
   const shown=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width&&r.height&&s.visibility!=='hidden'&&s.display!=='none'&&!el.closest('.portal-sidebar:not(.open)');};
   const lum=c=>{const v=c.match(/[\d.]+/g)?.slice(0,3).map(n=>{const v=+n/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return v? .2126*v[0]+.7152*v[1]+.0722*v[2]:0;};
   const text=Array.from(document.querySelectorAll('body *')).filter(el=>shown(el)&&Array.from(el.childNodes).some(n=>n.nodeType===3&&n.textContent.trim()));
   const small=text.filter(el=>parseFloat(getComputedStyle(el).fontSize)<12).map(el=>({tag:el.tagName,cls:el.getAttribute('class')||'',text:el.textContent.trim().slice(0,65),size:getComputedStyle(el).fontSize,html:el.parentElement.outerHTML.slice(0,400)}));
   const pale=text.filter(el=>{const s=getComputedStyle(el);if(el.closest('button:disabled,a[aria-disabled=true]'))return false;const l=lum(s.color);return l>.19&&l<.65;}).map(el=>({tag:el.tagName,cls:el.getAttribute('class')||'',text:el.textContent.trim().slice(0,65),color:getComputedStyle(el).color}));
   const overflow=Array.from(document.querySelectorAll('body *')).filter(el=>shown(el)&&el.getBoundingClientRect().right>innerWidth+1&&!el.closest('.table-scroll,.sp-table-scroll,.fo-table-scroll,.flow-table,.fs-table-scroll,.fee-overview-table,.employee-directory-tabs,.fo-nav,.sp-tabs')).slice(0,15).map(el=>({tag:el.tagName,cls:el.getAttribute('class')||'',width:el.getBoundingClientRect().width}));
   return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,small,pale,overflow};
  });audit.push({label,...report});
  await writeFile(process.env.APK_AUDIT_DETAIL_ONLY?'test-results/apk-details-audit.json':'test-results/apk-all-pages-audit.json',JSON.stringify({audit,errors},null,2));
 }
 const hidden=['vehicles','routes','transport','inventory','purchases','delivery-logs'];
 const roles={admin:'Super Admin',principal:'Principal',teacher:'Teacher',hr:'HR Manager',accounts:'Accountant',student:'Student',employee:'Employee'};
 for(const [portal,role]of Object.entries(roles).filter(([p])=>!process.env.APK_AUDIT_DETAIL_ONLY)){
  await login(portal);await inspect(portal+'/overview');
  const keys=[...Object.keys(moduleCatalog).filter(k=>!hidden.includes(k)&&k!=='overview'&&canAccessModule(role,k)),...({student:['study','schedule','results','profile','attendance-calendar','fee-history'],teacher:['classes','tasks','profile','attendance-calendar'],admin:['management','profile','fee-history']}[portal]||['profile'])];
  for(const key of keys){
   try{await go(key,portal);await page.setViewportSize({width:360,height:800});await inspect(portal+'/'+key);
    if(portal==='admin'){
     await page.setViewportSize({width:320,height:740});await inspect(portal+'/'+key);
     const add=page.locator('.heading-actions').getByRole('button',{name:/^Add /}).first();
     if(await add.isVisible()){await add.click();if(await page.getByRole('dialog').isVisible()){await inspect('form/'+key);if(['students','employees','exams'].includes(key))await page.screenshot({path:'test-results/apk-form-'+key+'.png'});await page.getByRole('button',{name:'Close dialog',exact:true}).click();}}
    }
   }catch(e){audit.push({label:portal+'/'+key,error:String(e).slice(0,250)});if(await page.getByRole('dialog').isVisible())await page.keyboard.press('Escape');}
  }
 }
 await login('admin');await go('fees','admin');await page.getByRole('navigation',{name:'Fees and payments sections'}).waitFor();
 const feeTabs=await page.locator('.fo-nav button').allTextContents();
 for(const name of feeTabs){
  try{await page.locator('.fo-nav').getByRole('button',{name,exact:true}).click();await inspect('fees/'+name);
   const add=page.locator('.fo-main').getByRole('button',{name:/^Add |^Request concession/}).first();
   if(await add.isVisible()){await add.click();if(await page.getByRole('dialog').isVisible()){await inspect('fee-form/'+name);await page.getByRole('button',{name:'Close dialog',exact:true}).click();}}
  }catch(e){audit.push({label:'fees/'+name,error:String(e).slice(0,250)});if(await page.getByRole('dialog').isVisible())await page.getByRole('button',{name:'Close dialog',exact:true}).click();}
 }
 await page.locator('.fo-nav').getByRole('button',{name:'Student Fee Management',exact:true}).click();
 await page.getByRole('button',{name:'Open fee profile',exact:true}).click();await inspect('fees/student-detail');
 for(const name of ['Edit fee / transport assignment','Collect payment']){
  await page.getByRole('button',{name,exact:true}).click();await page.getByRole('dialog').waitFor();await inspect('fee-form/'+name);await page.getByRole('button',{name:'Close dialog',exact:true}).click();
 }
 await go('employees','admin');await page.getByRole('button',{name:'View Test Teacher profile and activity'}).click();await inspect('employees/detail');
 await go('audit','admin');
 for(const name of ['Activity stream','Staff overview','Record audit']){await page.getByRole('tab',{name,exact:true}).click();await inspect('audit/'+name);}
 await page.evaluate(()=>location.hash='/admin/students?profile=s1');
 await page.getByRole('tablist',{name:'Student profile sections'}).waitFor();
 for(const name of ['Overview','Fees','Attendance','Documents']){await page.getByRole('tab',{name,exact:true}).click();await inspect('student-profile/'+name);await page.screenshot({path:'test-results/apk-profile-'+name.toLowerCase()+'.png'});}
 await go('attendance','admin');await page.getByRole('button',{name:'Class 4 A attendance, 1 students'}).click();await inspect('attendance/class-register');
 for(const key of ['attendance','fees','employees','permissions','settings','audit']){
  await go(key,'admin');await inspect('capture/'+key);await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'test-results/apk-all-'+key+'.png'});
 }
 await writeFile(process.env.APK_AUDIT_DETAIL_ONLY?'test-results/apk-details-audit.json':'test-results/apk-all-pages-audit.json',JSON.stringify({audit,errors},null,2));
 assert.deepEqual(errors,[],'No page runtime errors');
 assert.deepEqual(audit.filter(a=>a.error),[],'Every page and form is reachable');
 assert.deepEqual(audit.filter(a=>a.scrollWidth>a.width),[],'No page-level horizontal overflow');
 assert.deepEqual(audit.filter(a=>a.small?.length),[],'All rendered text is at least 12px');
 console.log(JSON.stringify({pages:audit.length,overflow:audit.filter(a=>a.scrollWidth>a.width).map(a=>a.label),small:audit.reduce((n,a)=>n+(a.small?.length||0),0),errors:audit.filter(a=>a.error),pageErrors:errors},null,2));
}finally{await browser.close();}
