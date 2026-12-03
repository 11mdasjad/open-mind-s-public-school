import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
const origin='https://www.openmindspublicschool.in';
const user={id:'fixture-teacher',name:'Fixture Teacher',role:'Class Teacher'};
const roster=[{id:'assigned-child',name:'Assigned Child',className:'Nursery',section:'B',session:'2026–2027',isDraft:true,details:{rollNumber:'1'}}];
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try {
 for(const directory of ['dist','dist-mobile']){
  const page=await browser.newPage({viewport:{width:directory==='dist'?1280:390,height:900}});
  page.setDefaultTimeout(12000);
  const errors=[],saved=[],requests=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',async route=>{
   const request=route.request(),url=new URL(request.url()),p=url.pathname;
   if(url.origin!==origin)return route.abort();
   if(p.startsWith('/api/')){
    requests.push(p);let json=[];
    if(p==='/api/auth/me'||p==='/api/auth/login')json={user,csrf:'fixture-csrf'};
    else if(p==='/api/setup')json={required:false};
    else if(p==='/api/public')json={pages:{},settings:{}};
    else if(p==='/api/integrations')json={};
    else if(p==='/api/school-settings')json={academicSession:'2026–2027'};
    else if(p.includes('notifications'))json={rows:[],recent:[],total:0,unread:0};
    else if(p==='/api/students/register'||p==='/api/attendance/roster')json=roster;
    else if(p==='/api/attendance/register')json={records:[],month:url.searchParams.get('month')};
    else if(p==='/api/attendance'&&request.method()==='POST'){saved.push(request.postDataJSON());json={ok:true};}
    return route.fulfill({json});
   }
   try{return route.fulfill({body:await readFile(path.join(directory,p==='/'?'index.html':p)),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.jpeg':'image/jpeg','.svg':'image/svg+xml'})[path.extname(p)]||'text/html'});}catch{return route.fulfill({status:404,body:'Missing asset'});}
  });
  if(directory==='dist-mobile'){
   await page.goto(origin+'/#/login/teacher');
   await page.getByRole('link',{name:'Teacher',exact:true}).click();
   await page.locator('[name=identifier]').fill('fixture@openmind.in');await page.locator('[name=password]').fill('fixture-password');await page.getByRole('button',{name:'Sign in as teacher'}).click();
   await expect(page).toHaveURL(/#\/teacher\/overview$/);
   await page.evaluate(()=>location.hash='/teacher/students');
  }else await page.goto(origin+'/#/teacher/students');
  await expect(page.locator('.student-class-card')).toHaveCount(1);
  await page.getByRole('button',{name:'Nursery B, 1 student',exact:true}).click();
  await expect(page.locator('.student-roster-table')).toContainText('Assigned Child');
  await expect(page.getByRole('button',{name:'Edit details',exact:true})).toHaveCount(0);
  await expect(page.getByRole('button',{name:'View details',exact:true})).toBeVisible();
  assert.ok(requests.includes('/api/students/register'));assert.ok(!requests.includes('/api/student-drafts'));
  await page.screenshot({path:`test-results/teacher-roster-${directory}.png`,fullPage:true});
  await page.evaluate(()=>location.hash='/teacher/attendance');
  await expect(page.locator('.student-class-card')).toHaveCount(1);
  await page.getByRole('button',{name:'Nursery B attendance, 1 students',exact:true}).click();
  await page.getByRole('group',{name:'Attendance for Assigned Child'}).getByRole(directory==='dist-mobile'?'checkbox':'radio',{name:'Present',exact:true}).check();
  await page.getByRole('button',{name:'Save attendance',exact:true}).click();
  await expect(page.locator('.sp-notice')).toContainText('Attendance saved');
  assert.equal(saved.length,1);assert.deepEqual(saved[0].records,[{studentId:'assigned-child',status:'Present'}]);
  assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('PASS: teacher sees assigned imported students only and saves attendance in website and APK. Fixtures only.');
}finally{await browser.close();}
