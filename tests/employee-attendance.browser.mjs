import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
const origin='https://www.openmindspublicschool.in',day=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});
const pastDay=n=>{const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-n);return d.toISOString().slice(0,10);};
const employees=[{id:'e1',name:'First Teacher',designation:'Class Teacher'},{id:'e2',name:'Second Teacher',designation:'Teacher'},{id:'e3',name:'School Employee',designation:'Employee'}];
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});await mkdir('test-results',{recursive:true});
try{
 for(const directory of ['dist','dist-mobile'])for(const role of ['Super Admin','Principal','Class Teacher','HR Manager','Employee']){
  const kind=role==='Super Admin'?'admin':role==='Principal'?'principal':role==='Class Teacher'?'teacher':role==='HR Manager'?'hr':'employee';
  const page=await browser.newPage({viewport:{width:directory==='dist'?1280:390,height:900}});page.setDefaultTimeout(12000);
  const marks=[{id:'saved',employeeId:'e1',personKey:'e1',date:day,period:'Daily',status:'Present'},...['Absent','Leave'].map((status,i)=>({id:'past-'+i,employeeId:'e1',personKey:'e1',date:pastDay(i+1),period:'Daily',status}))],posts=[],errors=[];let failNextSave=false;
  page.on('pageerror',e=>errors.push(e.message));
  const user={id:'fixture-'+kind,name:'First Teacher',role};
  await page.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url()),p=url.pathname;if(url.origin!==origin)return route.abort();
   if(p.startsWith('/api/')){
    let json=[];
    if(p==='/api/auth/me'||p==='/api/auth/login')json={user,csrf:'fixture-csrf'};
    else if(p==='/api/setup')json={required:false};else if(p==='/api/public')json={pages:{},settings:{}};
    else if(p==='/api/school-settings')json={academicSession:'2026–2027'};else if(p==='/api/integrations')json={};
    else if(p.includes('notifications'))json={rows:[],recent:[],total:0,unread:0};
    else if(p==='/api/directory')json=employees;
    else if(p==='/api/attendance/self')json=marks.filter(r=>r.employeeId==='e1');
    else if(p==='/api/attendance'&&request.method()==='GET')json=marks.filter(r=>r.date===url.searchParams.get('date'));
    else if(p==='/api/attendance'&&request.method()==='POST'){
     if(failNextSave){failNextSave=false;return route.fulfill({status:503,json:{error:'Temporary connection error.'}});}
     const body=request.postDataJSON();assert.equal(body.period,'Daily');posts.push(body);
     for(const row of body.records){if(row.status==='Not marked'){const index=marks.findIndex(r=>r.employeeId===row.employeeId&&r.date===body.date);if(index>=0)marks.splice(index,1);continue;}const prior=marks.find(r=>r.employeeId===row.employeeId&&r.date===body.date);if(prior)prior.status=row.status;else marks.push({id:row.employeeId,employeeId:row.employeeId,personKey:row.employeeId,date:body.date,period:'Daily',status:row.status});}json={ok:true};
    }
    else if(p==='/api/attendance/check')throw Error('Removed check-in endpoint must not be called');
    return route.fulfill({json});
   }
   try{return route.fulfill({body:await readFile(path.join(directory,p==='/'?'index.html':p)),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.jpeg':'image/jpeg','.svg':'image/svg+xml'})[path.extname(p)]||'text/html'});}catch{return route.fulfill({status:404,body:'Missing asset'});}
  });
  if(directory==='dist-mobile'){
   await page.goto(origin+'/#/login/admin');
   if(kind!=='admin')await page.getByRole('link',{name:({principal:'Principal',teacher:'Teacher',hr:'HR',employee:'Employee'})[kind],exact:true}).click();
   await expect(page.getByRole('button',{name:'Sign in as '+({admin:'super admin',principal:'principal',teacher:'teacher',hr:'hr',employee:'employee'})[kind],exact:true})).toBeVisible();
   await page.locator('[name=identifier]').fill('fixture@example.invalid');await page.locator('[name=password]').fill('fixture-password');
   await page.getByRole('button',{name:'Sign in as '+({admin:'super admin',principal:'principal',teacher:'teacher',hr:'hr',employee:'employee'})[kind]}).click();
   await expect(page).toHaveURL(new RegExp(`#/${kind}/overview$`));
   await expect(page.getByRole('region',{name:'My attendance today'}).getByText('Present',{exact:true})).toBeVisible();
   await page.evaluate(k=>location.hash=`/${k}/attendance`,kind);
  }else await page.goto(origin+`/#/${kind}/attendance`);
  await page.getByRole('button',{name:role==='Super Admin'||role==='Principal'?'Employee attendance':'My attendance',exact:true}).click();
  await expect(page.getByRole('button',{name:/^Check in$|^Check out$/})).toHaveCount(0);
  const workspace=page.getByRole('region',{name:'Employee attendance',exact:true});
  if(role==='Super Admin'||role==='Principal'){
   const first=workspace.getByRole('group',{name:'Employee attendance for First Teacher',exact:true});
   await expect(first.getByRole('button',{name:'Present',exact:true})).toHaveAttribute('aria-pressed','true');
   await expect(first.getByRole('button',{name:'Present',exact:true})).toBeDisabled();
   await expect(workspace.getByText('Attendance already recorded',{exact:false})).toContainText(day);
   await workspace.getByRole('button',{name:'Edit attendance',exact:true}).click();
   await expect(first.getByRole('button',{name:'Present',exact:true})).toBeEnabled();
   const second=workspace.getByRole('group',{name:'Employee attendance for Second Teacher'});
   for(const status of ['Present','Absent','Leave']){
    await second.getByRole('button',{name:status,exact:true}).click();
    await expect(second.getByRole('button',{name:status,exact:true})).toHaveAttribute('aria-pressed','true');
    await second.getByRole('button',{name:status,exact:true}).click();
    await expect(second.locator('[aria-pressed=true]')).toHaveCount(0);
    await expect(workspace.getByRole('button',{name:/^(Save employee attendance|Save changes)$/})).toBeDisabled();
   }
   await workspace.getByRole('group',{name:'Employee attendance for Second Teacher'}).getByRole('button',{name:'Absent',exact:true}).click();
   await workspace.getByRole('group',{name:'Employee attendance for School Employee'}).getByRole('button',{name:'Leave',exact:true}).click();
   failNextSave=true;await workspace.getByRole('button',{name:/^(Save employee attendance|Save changes)$/}).click();
   await expect(workspace.getByRole('alert')).toContainText('Your selections are still here');
   await workspace.getByRole('button',{name:/^(Save employee attendance|Save changes)$/}).click();
   await expect(workspace.locator('.ea-message')).toContainText('Employee attendance saved');
   assert.deepEqual(posts[0].records,[{employeeId:'e2',status:'Absent'},{employeeId:'e3',status:'Leave'}]);
   await expect(first.getByRole('button',{name:'Present',exact:true})).toHaveAttribute('aria-pressed','true');
   assert.equal(posts[0].records.some(r=>r.employeeId==='e1'),false,'Saved rows are not silently resubmitted');
   for(const width of directory==='dist-mobile'?[320,390]:[1280]){await page.setViewportSize({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${role} ${width}px overflow`);}
   await page.screenshot({path:`test-results/employee-attendance-${directory}-${kind}.png`,fullPage:true});
   // Returning to a saved date requires explicit edit; a fresh date stays markable.
   await workspace.getByLabel('Employee attendance date').fill(pastDay(3));
   await expect(first.getByRole('button',{name:'Present',exact:true})).toBeEnabled();
   await expect(workspace.getByRole('button',{name:'Edit attendance',exact:true})).toHaveCount(0);
   await workspace.getByLabel('Employee attendance date').fill(day);
   await expect(first.getByRole('button',{name:'Present',exact:true})).toBeDisabled();
   await workspace.getByRole('button',{name:'Edit attendance',exact:true}).click();
   await first.getByRole('button',{name:'Absent',exact:true}).click();
   page.once('dialog',dialog=>dialog.accept());
   await workspace.getByRole('button',{name:'Cancel edit',exact:true}).click();
   await expect(first.getByRole('button',{name:'Present',exact:true})).toHaveAttribute('aria-pressed','true');
   await expect(first.getByRole('button',{name:'Present',exact:true})).toBeDisabled();
   const save=workspace.getByRole('button',{name:/^(Save employee attendance|Save changes)$/});
   for(const status of ['Present','Absent','Leave']){
    await workspace.getByRole('button',{name:'Edit attendance',exact:true}).click();
    if(status!=='Present'){await first.getByRole('button',{name:status,exact:true}).click();await save.click();await expect(first.getByRole('button',{name:status,exact:true})).toHaveAttribute('aria-pressed','true');await workspace.getByRole('button',{name:'Edit attendance',exact:true}).click();}
    await first.getByRole('button',{name:status,exact:true}).click();
    await expect(first.locator('[aria-pressed=true]')).toHaveCount(0);
    await expect(workspace.getByText('Clear attendance · unsaved')).toBeVisible();
    await save.click();
    await expect(save).toBeDisabled();
    await expect(workspace.locator('.ea-table tr').filter({has:page.getByRole('group',{name:'Employee attendance for First Teacher',exact:true})}).getByText('Not marked',{exact:true})).toBeVisible();
    assert.deepEqual(posts.at(-1).records,[{employeeId:'e1',status:'Not marked'}]);
    await workspace.getByRole('button',{name:'My attendance',exact:true}).click();
    await expect(workspace.locator('.ea-own-status').getByText('Not marked',{exact:true})).toBeVisible();
    await workspace.getByRole('button',{name:'Employees',exact:true}).click();
   }
   await workspace.getByRole('button',{name:'Edit attendance',exact:true}).click();
   await first.getByRole('button',{name:'Present',exact:true}).click();await save.click();
   await expect(first.getByRole('button',{name:'Present',exact:true})).toHaveAttribute('aria-pressed','true');
   await workspace.getByRole('button',{name:'My attendance',exact:true}).click();
  }else{
   await expect(workspace.getByRole('button',{name:'Employees',exact:true})).toHaveCount(0);
   await expect(workspace.getByRole('button',{name:/^(Save employee attendance|Save changes)$/})).toHaveCount(0);
   await expect(workspace.getByRole('button',{name:'Edit attendance',exact:true})).toHaveCount(0);
   assert.equal(posts.length,0);
  }
  await expect(workspace.locator('.ea-own-status').getByText('Present',{exact:true})).toBeVisible();
  await expect(workspace.locator('.ea-history')).toContainText('Present');
  await expect(workspace.getByRole('columnheader',{name:/Check|Hours/})).toHaveCount(0);
  for(const [offset,status] of [[1,'Absent'],[2,'Leave']]){
   await workspace.getByLabel('Employee attendance date').fill(pastDay(offset));
   await expect(workspace.locator('.ea-own-status').getByText(status,{exact:true})).toBeVisible();
   await expect(workspace.locator('.ea-own-status')).toContainText(pastDay(offset));
  }
  await workspace.getByLabel('Employee attendance date').fill(day);
  await workspace.getByRole('button',{name:`View attendance for ${day}`,exact:true}).click();
  await expect(workspace.locator('.ea-own-status').getByText('Present',{exact:true})).toBeVisible();
  await workspace.getByLabel('Employee attendance date').fill(pastDay(3));
  await expect(workspace.locator('.ea-own-status').getByText('Not marked',{exact:true})).toBeVisible();
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('PASS: repeated clicks clear saved/unsaved P/A/Leave; each date shows its own status, clears show Not marked; admin permissions, retry and mobile layout pass on web/APK.');
}finally{await browser.close();}
