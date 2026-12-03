import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const origin='https://www.openmindspublicschool.in',day=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const group={className:'Nursery',section:'A',session:'2026–2027'};
const students=[{id:'s1',name:'First Child',...group,details:{rollNumber:'1'}},{id:'s2',name:'Second Child',...group,details:{rollNumber:'2'}}];
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});await mkdir('test-results',{recursive:true});
try{for(const directory of ['dist','dist-mobile']){
 let grant=null,marks=[],failNext=true,posts=[];
 async function pageFor(kind){
  const user={id:kind,name:kind==='teacher'?'Class Owner':'Cover Employee',role:kind==='teacher'?'Class Teacher':'Employee'};
  const page=await browser.newPage({viewport:{width:directory==='dist'?1280:390,height:900}});page.setDefaultTimeout(12000);
  page.on('pageerror',e=>{throw e;});
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url()),p=url.pathname;if(url.origin!==origin)return route.abort();
   if(p.startsWith('/api/')){
    let json=[];
    if(p==='/api/auth/me'||p==='/api/auth/login')json={user,csrf:'fixture-csrf'};
    else if(p==='/api/setup')json={required:false};else if(p==='/api/public')json={pages:{},settings:{}};
    else if(p==='/api/school-settings')json={academicSession:group.session};else if(p==='/api/integrations')json={};
    else if(p.includes('notifications'))json={rows:[],recent:[],total:0,unread:0};
    else if(p==='/api/attendance/roster')json=kind==='teacher'?students:[];
    else if(p==='/api/attendance/shares'&&req.method()==='GET')json={classes:kind==='teacher'?[group]:[],recipients:kind==='teacher'?[{userId:'employee',name:'Cover Employee',designation:'Employee'}]:[],shares:grant?[{...grant,canRevoke:kind==='teacher'}]:[]};
    else if(p==='/api/attendance/shares'&&req.method()==='POST'){assert.equal(kind,'teacher');assert.deepEqual(req.postDataJSON(),{...group,recipientUserId:'employee',date:day});grant={id:'shared',...req.postDataJSON(),ownerId:'teacher',ownerName:'Class Owner',recipientName:'Cover Employee',status:'Active'};json={ok:true,id:'shared'};}
    else if(p==='/api/attendance/shares/shared/revoke'){grant.status='Revoked';json={ok:true};}
    else if(p==='/api/attendance/shared/shared'){
     assert.equal(kind,'employee');if(grant.status!=='Active')return route.fulfill({status:403,json:{error:'This attendance assignment is no longer available.'}});
     if(req.method()==='GET')json={assignment:grant,students,records:marks};
     else{const body=req.postDataJSON();assert.deepEqual(Object.keys(body),['records']);if(failNext){failNext=false;return route.fulfill({status:503,json:{error:'Temporary connection error.'}});}posts.push(body);for(const r of body.records){const previous=marks.find(m=>m.personKey===r.studentId);if(previous)previous.status=r.status;else marks.push({personKey:r.studentId,status:r.status,date:day,period:'Daily'});}json={ok:true};}
    }
    else if(p==='/api/attendance/register')json={records:marks,month:day.slice(0,7)};
    return route.fulfill({json});
   }
   try{return route.fulfill({body:await readFile(path.join(directory,p==='/'?'index.html':p)),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.jpeg':'image/jpeg','.svg':'image/svg+xml'})[path.extname(p)]||'text/html'});}catch{return route.fulfill({status:404,body:'Missing asset'});}
  });
  if(directory==='dist-mobile'){
   await page.goto(origin+'/#/login/admin');await page.getByRole('link',{name:kind==='teacher'?'Teacher':'Employee',exact:true}).click();
   await expect(page.getByRole('button',{name:'Sign in as '+kind,exact:true})).toBeVisible();
   await page.locator('[name=identifier]').fill('fixture@example.invalid');await page.locator('[name=password]').fill('fixture-password');await page.getByRole('button',{name:'Sign in as '+kind,exact:true}).click();await expect(page).toHaveURL(new RegExp(`#/${kind}/overview$`));await page.evaluate(k=>location.hash=`/${k}/attendance`,kind);
  }else await page.goto(origin+`/#/${kind}/attendance`);
  const sharing=page.getByRole('region',{name:'Attendance sharing',exact:true});await sharing.getByRole('button',{name:/Share \/ take class attendance/}).click();return {page,sharing};
 }
 const owner=await pageFor('teacher');await owner.sharing.getByLabel('Share attendance class').selectOption('0');await owner.sharing.getByLabel('Attendance recipient').selectOption('employee');await owner.sharing.getByRole('button',{name:'Share attendance',exact:true}).click();await expect(owner.sharing.getByRole('status')).toContainText('Attendance shared');await expect(owner.sharing.getByText(day+' · To Cover Employee')).toBeVisible();
 const cover=await pageFor('employee');await expect(cover.sharing.getByLabel('Share attendance class')).toHaveCount(0);await cover.sharing.getByRole('button',{name:'Open shared attendance'}).click();
 const register=cover.page.getByRole('region',{name:'Shared class attendance'});await expect(register.getByRole('heading')).toContainText('Nursery A');
 await register.getByRole('group',{name:'Shared attendance for First Child'}).getByRole('button',{name:'Present',exact:true}).click();await register.getByRole('group',{name:'Shared attendance for Second Child'}).getByRole('button',{name:'Absent',exact:true}).click();
 await register.getByRole('button',{name:'Save shared attendance',exact:true}).click();await expect(register.getByRole('alert')).toContainText('Your selections are still here');
 await register.getByRole('button',{name:'Save shared attendance',exact:true}).click();await expect(register.getByRole('status')).toContainText('Students can see it');assert.deepEqual(posts[0].records,[{studentId:'s1',status:'Present'},{studentId:'s2',status:'Absent'}]);
 await expect(register.getByRole('button',{name:'Edit attendance',exact:true})).toBeVisible();
 for(const width of directory==='dist-mobile'?[320,390]:[1280]){await cover.page.setViewportSize({width,height:900});assert.equal(await cover.page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${directory} ${width}px overflow`);}
 await cover.page.screenshot({path:`test-results/attendance-sharing-${directory}.png`,fullPage:true});
 // The owner's regular register reads these exact same saved marks.
 await owner.page.getByRole('button',{name:'Nursery A attendance, 2 students',exact:true}).click();await expect(owner.page.getByRole('group',{name:'Attendance for First Child',exact:true}).getByLabel('Present',{exact:true})).toBeChecked();
 await owner.sharing.getByRole('button',{name:'Withdraw sharing',exact:true}).click();await expect(owner.sharing.getByRole('status')).toContainText('withdrawn');
 await register.getByRole('button',{name:'Edit attendance',exact:true}).click();await register.getByRole('group',{name:'Shared attendance for First Child'}).getByRole('button',{name:'Leave',exact:true}).click();await register.getByRole('button',{name:'Save shared attendance',exact:true}).click();await expect(register.getByRole('alert')).toContainText('no longer available');assert.equal(posts.length,1);
 await owner.page.close();await cover.page.close();
}
console.log('PASS: teacher shares class/date, employee saves shared attendance, saved marks appear in original register, withdrawn access rejects stale saves, web and APK layouts fit.');
}finally{await browser.close();}
