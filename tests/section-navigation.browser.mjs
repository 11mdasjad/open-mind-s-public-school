import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
const origin='https://www.openmindspublicschool.in';
const user={id:'fixture-admin',name:'Test Admin',role:'Super Admin'};
const groups=[['Nursery','A'],['Nursery','B'],['Class 1','A'],['Class 1','B']].map(([className,section])=>({className,section,session:'2026–2027',count:1,teacherId:'',conflict:false}));
const drafts=groups.map((g,i)=>({id:`fixture-${i}`,data:{...g,name:`Child ${i}`,details:{rollNumber:'1'}}}));
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true});
try {
 for(const directory of ['dist','dist-mobile']) {
  const page=await browser.newPage({viewport:{width:directory==='dist'?1280:390,height:900}});
  const errors=[],saved=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url()),p=url.pathname;
   if(url.origin!==origin)return route.abort();
   if(p.startsWith('/api/')) {
    let json=[];
    if(p==='/api/auth/me'||p==='/api/auth/login')json={user,csrf:'test-csrf'};
    else if(p==='/api/setup')json={required:false};
    else if(p==='/api/public')json={pages:{},settings:{}};
    else if(p==='/api/integrations')json={};
    else if(p==='/api/school-settings')json={academicSession:'2026–2027'};
    else if(p.includes('notifications'))json={rows:[],recent:[],total:0,unread:0};
    else if(p==='/api/student-drafts')json=drafts;
    else if(p==='/api/users/class-mappings') {
     if(route.request().method()==='PUT'){saved.push(route.request().postDataJSON());json={ok:true};}
     else json={groups,teachers:[{id:'teacher-1',name:'Teacher One',email:'teacher@openmind.in'}]};
    }
    return route.fulfill({json});
   }
   try{return route.fulfill({body:await readFile(path.join(directory,p==='/'?'index.html':p)),contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.jpeg':'image/jpeg','.svg':'image/svg+xml'})[path.extname(p)]||'text/html'});}catch{return route.fulfill({status:404,body:'Missing asset'});}
  });
  await page.goto(origin+'/#/admin/students');
  if(directory==='dist-mobile'){
   await page.locator('[name=identifier]').fill('fixture@openmind.in');await page.locator('[name=password]').fill('fixture-password');await page.getByRole('button',{name:'Sign in as super admin'}).click();
   await expect(page).toHaveURL(/#\/admin\/overview$/);
   await page.evaluate(()=>location.hash='/admin/students');
  }
  for(const label of ['Nursery A','Nursery B','One A','One B'])await expect(page.getByRole('button',{name:`${label}, 1 student`,exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Nursery A, 1 student',exact:true}).click();
  await expect(page.locator('.student-roster-table')).toContainText('Child 0');
  await expect(page.locator('.student-roster-table')).not.toContainText('Child 1');
  await page.evaluate(()=>location.hash='/admin/users');
  await page.getByRole('button',{name:'Assign classes & sections',exact:true}).click();
  await expect(page.locator('.people-mapping-row')).toHaveCount(4);
  for(const label of ['Nursery A','Nursery B','One A','One B'])await expect(page.locator('.people-mapping-row strong').filter({hasText:new RegExp(`^${label}$`)})).toBeVisible();
  const oneB=page.locator('.people-mapping-row').filter({has:page.locator('strong',{hasText:'One B'})});
  await oneB.getByRole('combobox').selectOption('teacher-1');await oneB.getByRole('button',{name:'Save mapping'}).click();
  await expect(page.getByRole('status')).toContainText('One B mapping saved');
  assert.deepEqual(saved,[{className:'Class 1',section:'B',session:'2026–2027',teacherId:'teacher-1'}]);
  assert.deepEqual(errors,[]);
  await page.screenshot({path:`test-results/section-mapping-${directory}.png`,fullPage:true});
  await page.close();
 }
 console.log('PASS: website and APK show four separate student groups and save exact class/section/session teacher mappings. Fixtures only.');
}finally{await browser.close();}
