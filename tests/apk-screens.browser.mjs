import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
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
 const invoice={id:'i1',number:'INV-TEST',title:'Tuition',studentId:'s1',student:{name:student.name},amount:35000,dueDate:day,issueStatus:'Issued',paid:0,outstanding:35000,status:'Unpaid',payments:[],adjustments:[]};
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
  if(p==='/api/auth/login'){role={admin:'Super Admin',student:'Student',teacher:'Teacher'}[req.postDataJSON().portal];assert.ok(role);json={user:{id:role==='Teacher'?'teacher':'u1',name:role==='Student'?'Test Student':role==='Teacher'?'Test Teacher':'Test Admin',email:'user@example.invalid',role},csrf:'test-csrf'};}
  else if(p==='/api/auth/recovery'||p==='/api/auth/logout')json={ok:true};
  else if(p==='/api/dashboard'){if(failDashboard)return route.fulfill({status:503,json:{error:'Test service temporarily unavailable.'}});json={students:1,employees:1,collected:0,admissions:0};}
  else if(p==='/api/portal-summary')json={students:[student],employee:null,attendance:[{id:'a1',studentId:'s1',personKey:'s1',date:day,status:'Present',period:'Daily'}],invoices:[invoice],pending:35000,payroll:[],leave:[],notices:[],events:[],homework:assignments,submissions,timetable:[],exams:[exam]};
  else if(p==='/api/workspace-summary')json={kind:'teacher',counts:{students:1,pendingApprovals:0},employee,requests:[],unread:0};
  else if(p==='/api/school-settings')json={name:"Open Mind's Public School",academicSession:'2026–2027',email:'office@example.invalid',phone:'',address:'Test school address'};
  else if(p==='/api/integrations')json={payments:false};
  else if(p.startsWith('/api/notifications'))json={rows:[],recent:[],unread:0,total:0,all:0,page:1,asOf:new Date().toISOString()};
  else if(p==='/api/students'||(p==='/api/students/register'||p==='/api/attendance/roster'))json=[student];
  else if(p==='/api/employees'||p==='/api/directory')json=[employee];
  else if(p==='/api/fees')json=[invoice];
  else if(p==='/api/fees/office/state')json={session:'2026–2027',sessions:['2026–2027'],students:[{...student,assignment:{transportRequired:false,route:''}}],invoices:[invoice],collections:[],current:[],versions:[],permissions:{},integrations:{gateway:false},initialized:true};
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
 const login=async(portal)=>{await page.goto(origin+'/');await page.reload();await page.getByRole('link',{name:portal==='admin'?'Super Admin':portal==='student'?'Student':'Teacher',exact:true}).click();await expect(page.getByRole('button',{name:portal==='admin'?'Sign in as super admin':`Sign in as ${portal}`,exact:true})).toBeVisible();await page.locator('[name=identifier]').fill('fixture@example.invalid');await page.locator('[name=password]').fill('fixture-password');await page.getByRole('button',{name:/^Sign in as /}).click();await expect(page).toHaveURL(new RegExp(`#/${portal}/overview$`));};
 await login('student');
 await expect(page.getByRole('navigation',{name:'Main app navigation'})).toContainText('HomeStudyScheduleResultsProfile');
 for(const key of ['study','schedule','profile','attendance-calendar','results','fee-history','support','homework','submissions','timetable','exams','fees','students','library','loans','events','notices','notifications','leave','documents','settings']){
  await go(key,'student');assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Student ${key} fits mobile width`);
 }
 await go('submissions','student');await page.getByRole('button',{name:'Add submission',exact:true}).click();
 await page.getByRole('dialog').getByRole('combobox').selectOption('hw1');await page.getByLabel('Your work',{exact:true}).fill('A test-only summary of chapter one.');await page.getByRole('button',{name:'Submit assignment',exact:true}).click();
 await expect(page.getByRole('dialog')).toHaveCount(0);assert.equal(submissions[0].data.answer,'A test-only summary of chapter one.');
 await go('attendance-calendar','student');await page.screenshot({path:'test-results/apk-student-calendar.png',fullPage:true});
 await login('teacher');await expect(page.getByRole('navigation',{name:'Main app navigation'})).toContainText('HomeClassesAttendanceTasksProfile');
 for(const screen of ['overview','classes','attendance','students']){
  await go(screen,'teacher');
  await page.getByRole('button',{name:'Open navigation',exact:true}).click();
  await expect(page.locator('.portal-sidebar.open')).toBeVisible();
  await expect.poll(()=>page.locator('.portal-sidebar.open').evaluate(el=>Math.round(el.getBoundingClientRect().left))).toBe(0);
  await expect(page.locator('.apk-drawer')).toHaveCount(0);
  await expect(page.locator('.portal-sidebar').getByRole('button',{name:'People and Sharing',exact:true})).toHaveCount(0);
  const colour=await page.locator('.portal-sidebar').evaluate(el=>getComputedStyle(el).backgroundImage);
  assert.ok(colour.includes('30, 97, 206'),'Every screen uses the same blue navigation');
  await page.screenshot({path:`test-results/apk-blue-menu-${screen}.png`});
  await page.keyboard.press('Escape');await expect(page.locator('.portal-sidebar.open')).toHaveCount(0);
 }
 await go('overview','teacher');await page.getByRole('button',{name:'Open navigation',exact:true}).click();
 await page.locator('.portal-sidebar').getByRole('button',{name:'Attendance',exact:true}).click();
 await expect(page).toHaveURL(/#\/teacher\/attendance$/);await expect(page.locator('.portal-sidebar.open')).toHaveCount(0);

 for(const key of ['classes','tasks','profile','students','academics','attendance','homework','submissions','timetable','exams','leave','notifications'])await go(key,'teacher');
 await go('homework','teacher');await page.getByRole('button',{name:'Add assignment',exact:true}).click();
 const form=page.getByRole('dialog');for(const [name,value]of [['Assignment title','New test homework'],['Class','Class 4'],['Section (leave blank if none)','A'],['Subject','English'],['Due date',day],['Instructions','Write a short paragraph.']])await form.getByLabel(name,{exact:true}).fill(value);
 await form.getByRole('button',{name:/Save/}).click();await expect(form).toHaveCount(0);assert.equal(assignments.length,2);
 await go('submissions','teacher');await page.getByRole('button',{name:'Review work',exact:true}).click();await page.getByLabel('Score (out of 100)',{exact:true}).fill('85');await page.getByLabel('Feedback',{exact:true}).fill('Test feedback');await page.getByRole('dialog').getByRole('button',{name:/Save/}).click();await expect(page.getByRole('dialog')).toHaveCount(0);assert.equal(submissions[0].data.score,85);
 await go('overview','teacher');await page.screenshot({path:'test-results/apk-teacher-home.png',fullPage:true});
 await login('admin');for(const key of ['management','reports','notifications','profile','students','employees','academics','attendance','homework','exams','fees','feeStructures','fee-history','leave','approvals','analytics'])await go(key,'admin');

 // Use the available WebView size after native bars/keyboard have been inset.
 // Native system-bar placement still requires an Android device check.
 for(const [width,height] of [[320,568],[360,640],[390,780],[430,872],[568,260],[844,330],[768,960]]){
  await page.setViewportSize({width,height});
  for(const screen of ['overview','notifications']){
   await go(screen,'admin');await page.evaluate(()=>window.scrollTo(0,0));
   const layout=await page.evaluate(()=>{
    const header=document.querySelector('.apk-header,.portal-header').getBoundingClientRect();
    const nav=document.querySelector('.apk-bottom-nav').getBoundingClientRect();
    const buttons=[...document.querySelectorAll('.apk-bottom-nav button')].map(el=>el.getBoundingClientRect());
    return {overflow:document.documentElement.scrollWidth>innerWidth,
     header:header.top>=0&&header.bottom<nav.top,
     tabs:buttons.every(b=>b.left>=0&&b.right<=innerWidth&&b.top>=nav.top&&b.bottom<=innerHeight)};
   });
   assert.deepEqual(layout,{overflow:false,header:true,tabs:true},`${screen} fits ${width}x${height}`);
   await page.getByRole('button',{name:'Open navigation',exact:true}).click();
   const sidebar=page.locator('.portal-sidebar.open');
   await expect.poll(()=>sidebar.evaluate(el=>Math.round(el.getBoundingClientRect().left))).toBe(0);
   const last=sidebar.locator('nav button').last();await last.scrollIntoViewIfNeeded();
   const drawer=await sidebar.evaluate(el=>{
    const box=el.getBoundingClientRect(),nav=el.querySelector('nav').getBoundingClientRect();
    const buttons=el.querySelectorAll('nav button'),b=buttons[buttons.length-1].getBoundingClientRect();
    const footer=el.querySelector('.sidebar-user').getBoundingClientRect();
    const close=el.querySelector('.sidebar-close').getBoundingClientRect();
    return {fits:box.left>=0&&box.right<=innerWidth&&box.top>=0&&box.bottom<=innerHeight,
     scrollable:nav.height>=44&&b.top>=nav.top-1&&b.bottom<=nav.bottom+1,
     footer:footer.top>=nav.bottom-1&&footer.bottom<=innerHeight,
     close:close.width>=44&&close.height>=44&&close.top>=0&&close.bottom<=innerHeight};
   });
   assert.deepEqual(drawer,{fits:true,scrollable:true,footer:true,close:true},`${screen} drawer fits ${width}x${height}`);
   if(screen==='overview')await page.screenshot({path:`test-results/apk-viewport-menu-${width}x${height}.png`});
   await page.getByRole('button',{name:'Close navigation',exact:true}).click();
  }
 }
 await page.setViewportSize({width:390,height:844});

 await go('reports','admin');
 const studentPicker=page.getByRole('combobox',{name:'Select student for report'});
 for(const name of ['Student profile','ID card','Report card'])await expect(page.getByRole('button',{name,exact:true})).toBeDisabled();
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});await page.evaluate(()=>window.scrollTo(0,0));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`Reports fits ${width}px`);
  const sizes=await page.evaluate(()=>Array.from(document.querySelectorAll('.report-card p,.report-card select,.report-card button')).map(el=>({font:parseFloat(getComputedStyle(el).fontSize),height:el.getBoundingClientRect().height,control:el.matches('select,button')})));
  assert.ok(sizes.every(s=>s.font>=14&&(!s.control||s.height>=48)),`Reports readable touch targets at ${width}px`);
 }
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:'test-results/apk-reports-unselected.png'});
 await studentPicker.selectOption('s1');
 const downloadsBefore=await page.evaluate(()=>window.savedFiles.length);
 for(const [i,name]of ['Student profile','ID card','Report card'].entries()){
  const button=page.getByRole('button',{name,exact:true});await expect(button).toBeEnabled();await button.click();
  await expect.poll(()=>page.evaluate(()=>window.savedFiles.length)).toBe(downloadsBefore+i+1);
 }
 assert.deepEqual(await page.evaluate(n=>window.savedFiles.slice(n).map(f=>f.name),downloadsBefore),['student.pdf','idcard.pdf','reportcard.pdf']);
 await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:'test-results/apk-reports-selected.png'});
 await page.locator('.report-card').last().evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await page.screenshot({path:'test-results/apk-reports-export.png'});
 const beforeInbox=calls.length;
 await go('notifications','admin');
 await expect(page.getByRole('button',{name:'Refresh notifications'})).toBeEnabled();
 assert.ok(!calls.slice(beforeInbox).some(call=>['/api/students','/api/directory','/api/integrations'].includes(call)),'Inbox does not download unrelated directories or payment settings');
 for(const width of [320,360,390,430]){
  await page.setViewportSize({width,height:844});await page.evaluate(()=>window.scrollTo(0,0));
  const layout=await page.evaluate(()=>{
   const header=document.querySelector('.portal-header'),title=document.querySelector('.breadcrumbs strong'),bell=document.querySelector('.notification-bell');
   const t=title.getBoundingClientRect(),h=header.getBoundingClientRect(),b=bell.getBoundingClientRect();
   const sizes=Object.fromEntries(['.breadcrumbs strong','.breadcrumbs > span','.notification-hero p','.notification-inbox-heading p','.notification-overview small','.notification-tabs button','.apk-bottom-nav button span'].map(sel=>[sel,parseFloat(getComputedStyle(document.querySelector(sel)).fontSize)]));
   return {overflow:document.documentElement.scrollWidth>innerWidth,inside:t.left>=0&&t.right<=b.left&&t.top>=h.top&&t.bottom<=h.bottom,sizes};
  });
  assert.equal(layout.overflow,false,`Notifications fits ${width}px`);assert.equal(layout.inside,true,`Header title stays visible at ${width}px`);
  for(const [sel,size]of Object.entries(layout.sizes))assert.ok(size>=(sel.includes(' p')?14:12),`${sel} readable at ${width}px: ${size}`);
  await expect(page.locator('.apk-all-features')).toHaveCount(0);
  await page.getByRole('tab',{name:'Unread',exact:true}).click();
  await expect(page.getByRole('tab',{name:'Unread',exact:true})).toHaveAttribute('aria-selected','true');
  await page.getByRole('tab',{name:'All',exact:true}).click();
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:`test-results/apk-notifications-${width}.png`});
 }
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'Open navigation',exact:true}).click();
 await expect(page.locator('.portal-sidebar')).toHaveClass(/open/);
 await page.locator('.sidebar-scrim').click({position:{x:350,y:300}});
 await page.locator('.notification-inbox').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 await page.screenshot({path:'test-results/apk-notifications-inbox.png'});
 await go('overview','admin');await page.screenshot({path:'test-results/apk-admin-home.png',fullPage:true});
 failDashboard=true;await go('management','admin');await go('overview','admin');await expect(page.getByRole('alert')).toContainText('Test service temporarily unavailable');failDashboard=false;await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.locator('.apk-metrics')).toBeVisible();
 expire=true;await go('settings','admin').catch(()=>{});await expect(page.locator('.apk-login')).toBeVisible();expire=false;
 await expect(page.getByRole('link',{name:'Parent',exact:true})).toHaveCount(0);
 await expect(page.getByText(/DEMO ONLY|Preview Parent|not connected/i)).toHaveCount(0);
 const count=calls.length;
 for(const path of ['/preview/parent/overview','/preview/parent/payment','/preview/parent/homework','/parent/overview']){
  await page.evaluate(path=>{location.hash=path;},path);
  await expect(page).toHaveURL(/#\/login\/admin$/);
  await expect(page.locator('.apk-login')).toBeVisible();
 }
 assert.equal(calls.length,count,'Removed preview URLs never authenticate or request school data');
 await page.getByRole('link',{name:'Student',exact:true}).click();
 await expect(page.getByRole('button',{name:'Sign in as student'})).toBeVisible();
 await context.setOffline(true);await expect(page.getByRole('button',{name:'Sign in as student'})).toBeDisabled();await expect(page.getByRole('status').filter({hasText:'offline'})).toBeVisible();await context.setOffline(false);
 await page.locator('[name=identifier]').fill('remembered@example.invalid');await page.locator('[name=password]').fill('never-store-this-password');await page.getByLabel('Remember me',{exact:true}).check();await page.getByRole('button',{name:'Sign in as student'}).click();await expect(page).toHaveURL(/#\/student\/overview$/);await page.reload();await expect(page.locator('[name=identifier]')).toHaveValue('remembered@example.invalid');await expect(page.locator('[name=password]')).toHaveValue('');assert.equal(await page.evaluate(()=>JSON.stringify(localStorage).includes('never-store-this-password')),false);
 assert.deepEqual(errors,[]);assert.ok(mutations.includes('/api/records/homework'));assert.ok(mutations.includes('/api/records/submissions'));assert.ok(mutations.includes('/api/records/submissions/sub1/feedback'));
 console.log('PASS: student/teacher/admin screen coverage, role tabs, homework creation/submission/review, retry, session expiry, offline login, remember-username-only, removed preview routes, readable notification/header/report layouts at four phone widths, drawer/header/tab bounds at seven phone/landscape/tablet viewport sizes, and all three report PDF downloads.');
}catch(error){if(page){await page.screenshot({path:'test-results/apk-screens-failure.png',fullPage:true});console.error((await page.locator('body').ariaSnapshot()).slice(-7000));}throw error;}finally{await browser.close();}
