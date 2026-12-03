import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

// Entirely isolated browser fixtures: no requests or writes to school records.
const origin = 'https://www.openmindspublicschool.in';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
await mkdir('test-results', { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [], requests = [], marks = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.savedFiles = [];
    window.SchoolFiles = { postMessage: message => window.savedFiles.push(JSON.parse(message)) };
  });
  const roster = [{ id:'mobile-student',name:'Test Student',className:'Nursery',section:'A',session:'2026–2027',details:{rollNumber:'1'},isDraft:true }];
  roster.push({id:'mobile-section-b',name:'Section B Student',className:'Nursery',section:'B',session:'2026–2027',details:{rollNumber:'1'},isDraft:true});
  let rejectLogin = true, csrfSeen = false;
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    requests.push(url.pathname);
    if (url.origin !== origin) return route.abort();
    if (url.pathname.startsWith('/api/')) {
      let json = [];
      const p = url.pathname;
      if (p === '/api/auth/login') {
        assert.equal(request.headers()['x-school-request'], '1');
        assert.equal(request.postDataJSON().portal, 'admin');
        if (rejectLogin) return route.fulfill({status:401,json:{error:'Email or password is incorrect.'}});
        json = {user:{id:'test-admin',name:'Test Admin',role:'Super Admin'},csrf:'fixture-csrf'};
      } else if (p === '/api/dashboard') json = {students:1,employees:0,collected:0,admissions:0};
      else if (p === '/api/school-settings') json = {academicSession:'2026–2027'};
      else if (p === '/api/integrations') json = {};
      else if (p.includes('notifications')) json = {rows:[],recent:[],unread:0,total:0};
      else if ((p === '/api/students/register' || p === '/api/attendance/roster')) json = roster;
      else if (p === '/api/employees') json = [{id:'e1',name:'Test Employee',employeeNo:'EMP-TEST',department:'Teaching',designation:'Teacher',email:'employee@example.invalid'}];
      else if (p === '/api/attendance/register') { assert.equal(url.searchParams.get('className'),'Nursery'); assert.equal(url.searchParams.get('section'),'A'); json = {records:marks,month:url.searchParams.get('month')}; }
      else if (p === '/api/attendance' && request.method() === 'POST') {
        csrfSeen = request.headers()['x-csrf-token'] === 'fixture-csrf';
        const body = request.postDataJSON();
        for (const row of body.records) marks.push({id:'mark',personKey:row.studentId,date:body.date,status:row.status,period:'Daily'});
        json = {ok:true};
      } else if (p === '/api/test-report') return route.fulfill({body:Buffer.from('%PDF-1.4\nfixture'),headers:{'content-type':'application/pdf','content-disposition':'attachment; filename="attendance.pdf"'}});
      return route.fulfill({json});
    }
    const filename = path.join('dist-mobile', url.pathname === '/' ? 'index.html' : url.pathname);
    const types = {'.html':'text/html','.js':'application/javascript','.css':'text/css','.jpeg':'image/jpeg','.svg':'image/svg+xml'};
    try { await route.fulfill({body:await readFile(filename),contentType:types[path.extname(filename)] || 'application/octet-stream'}); }
    catch { await route.fulfill({status:404,body:'Missing bundled asset'}); }
  });
  await page.goto(origin + '/#/admin/overview');
  await expect(page).toHaveURL(/#\/login\/admin$/);
  for (const width of [320,360,390,430,768]) {
    await page.setViewportSize({width,height:844});
    await expect(page.getByRole('button',{name:'Sign in as super admin'})).toBeVisible();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `No horizontal overflow at ${width}px`);
    await expect(page.locator('.auth-story')).toHaveCount(0);
  }
  for (const [label,kind] of [['Principal','principal'],['Teacher','teacher'],['HR','hr'],['Fees & Accounts','accounts'],['Student','student'],['Employee','employee'],['Super Admin','admin']]) {
    await page.getByRole('link',{name:label,exact:true}).click();
    await expect(page).toHaveURL(new RegExp(`#/login/${kind}$`));
    await expect(page.getByRole('button',{name:`Sign in as ${kind==='admin'?'super admin':label.toLowerCase()}`,exact:true})).toBeVisible();
  }
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'test-results/android-login.png',fullPage:true});
  await page.locator('[name=identifier]').fill('test@example.invalid');
  await page.locator('[name=password]').fill('fixture-password');
  await page.getByRole('button',{name:'Sign in as super admin'}).click();
  await expect(page.getByRole('alert')).toContainText('incorrect');
  rejectLogin = false;
  await page.getByRole('button',{name:'Sign in as super admin'}).click();
  await expect(page).toHaveURL(/#\/admin\/overview$/);
  await expect(page.locator('.apk-hero')).toBeVisible();
  await page.evaluate(() => location.hash = '/admin/attendance');
  await page.getByRole('button',{name:'Nursery A attendance, 1 students'}).click();
  await expect(page.getByRole('group',{name:'Attendance for Section B Student',exact:true})).toHaveCount(0);
  const attendance=page.getByRole('group',{name:'Attendance for Test Student',exact:true});
  const saveAttendance=page.getByRole('button',{name:'Save attendance',exact:true});
  // Regression: the serial column must not shift the name into the Section slot,
  // stretch each student over a screen, or squeeze the mark controls off-screen.
  for (const width of [320,360,390,430]) {
    await page.setViewportSize({width,height:844});
    const layout=await attendance.evaluate(group=>{
      const row=group.closest('tr'),cells=[...row.cells],rect=el=>el.getBoundingClientRect();
      const boxes=[...group.querySelectorAll('.rw-mark-box')].map(el=>({text:el.textContent,width:rect(el).width,height:rect(el).height}));
      return {overflow:document.documentElement.scrollWidth>innerWidth,height:rect(row).height,
        aligned:Math.abs(rect(cells[0]).top-rect(cells[2]).top)<4,
        namePrefix:getComputedStyle(cells[2],'::before').content,sectionPrefix:getComputedStyle(cells[3],'::before').content,
        controlsFit:rect(group).right<=rect(cells[5]).left,boxes};
    });
    assert.equal(layout.overflow,false,`Attendance fits ${width}px`);
    assert.ok(layout.height<210,`Compact student entry at ${width}px: ${layout.height}`);
    assert.equal(layout.aligned,true,'Serial and student name share the first line');
    assert.equal(layout.namePrefix,'none');assert.equal(layout.sectionPrefix,'"Section: "');
    assert.equal(layout.controlsFit,true,'Mark choices and saved state do not overlap');
    assert.deepEqual(layout.boxes.map(b=>b.text),['P','A','L']);
    assert.ok(layout.boxes.every(b=>b.width===44&&b.height===44),'Compact controls retain 44px tap targets');
    await attendance.scrollIntoViewIfNeeded();
    await page.screenshot({path:`test-results/android-attendance-compact-${width}.png`});
  }
  await page.setViewportSize({width:390,height:844});
  for(const status of ['Present','Absent','Leave']){
    const control=attendance.getByRole('checkbox',{name:status,exact:true});
    // Tap the visible tile, including its edge, rather than just the hidden input.
    const tile=control.locator('..');await tile.tap({position:{x:8,y:8}});
    await expect(control).toBeChecked();await expect(tile.locator('.rw-mark-check')).toHaveCSS('opacity','1');await expect(attendance.locator('input:checked')).toHaveCount(1);
    await tile.tap({position:{x:8,y:8}});await expect(control).not.toBeChecked();await expect(tile.locator('.rw-mark-check')).toHaveCSS('opacity','0');
    await expect(attendance.locator('input:checked')).toHaveCount(0);await expect(saveAttendance).toBeDisabled();
    await expect(page.locator('.rw-review-totals .rw-total-not-marked dd')).toHaveText('1');
  }
  await attendance.getByRole('checkbox',{name:'Present',exact:true}).tap();
  await attendance.getByRole('checkbox',{name:'Absent',exact:true}).tap();
  await expect(attendance.getByRole('checkbox',{name:'Present',exact:true})).not.toBeChecked();
  await expect(attendance.getByRole('checkbox',{name:'Absent',exact:true})).toBeChecked();
  await expect(attendance.locator('input:checked')).toHaveCount(1);
  await attendance.getByRole('checkbox',{name:'Absent',exact:true}).tap();
  const leave=attendance.getByRole('checkbox',{name:'Leave',exact:true});await leave.focus();await page.keyboard.press('Space');await expect(leave).toBeChecked();await page.keyboard.press('Space');await expect(leave).not.toBeChecked();
  await page.getByRole('button',{name:'Mark unmarked present',exact:true}).click();
  await expect(attendance.getByRole('checkbox',{name:'Present',exact:true})).toBeChecked();
  await attendance.getByRole('checkbox',{name:'Present',exact:true}).tap();await expect(saveAttendance).toBeDisabled();
  assert.equal(marks.length,0,'Toggling pending marks does not write to the server');
  await page.getByRole('group',{name:'Attendance for Test Student',exact:true}).getByRole('checkbox',{name:'Present',exact:true}).check();
  page.once('dialog',dialog=>dialog.dismiss());
  await page.getByRole('navigation',{name:'Main app navigation'}).getByRole('button',{name:'Home',exact:true}).click();
  await expect(page).toHaveURL(/#\/admin\/attendance$/);
  await expect(page.getByRole('group',{name:'Attendance for Test Student',exact:true}).getByRole('checkbox',{name:'Present',exact:true})).toBeChecked();
  await page.getByRole('button',{name:'Save attendance',exact:true}).click();
  await expect(page.locator('.sp-notice')).toContainText('Attendance saved');
  assert.equal(marks[0].status, 'Present');
  assert.equal(csrfSeen, true, 'Existing server CSRF contract is preserved');
  // Undoing a correction restores the existing saved mark without deleting it.
  await attendance.getByRole('checkbox',{name:'Absent',exact:true}).tap();
  await expect(attendance.getByRole('checkbox',{name:'Absent',exact:true})).toBeChecked();
  await attendance.getByRole('checkbox',{name:'Absent',exact:true}).tap();
  await expect(attendance.getByRole('checkbox',{name:'Present',exact:true})).toBeChecked();
  await expect(saveAttendance).toBeDisabled();assert.equal(marks.length,1);
  await expect(page.locator('.rw-review-totals .rw-total-present dd')).toHaveText('1');

  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  await page.screenshot({path:'test-results/android-attendance.png',fullPage:true});
  await page.evaluate(() => { const a=document.createElement('a');a.href='/api/test-report';document.body.append(a);a.click();a.remove(); });
  await expect.poll(() => page.evaluate(() => window.savedFiles.length)).toBe(1);
  assert.deepEqual(await page.evaluate(() => ({name:window.savedFiles[0].name,mime:window.savedFiles[0].mime})), {name:'attendance.pdf',mime:'application/pdf'});
  await page.evaluate(() => location.hash = '/admin/employees');
  await page.getByRole('button',{name:'CSV',exact:true}).click();
  await expect.poll(() => page.evaluate(() => window.savedFiles.length)).toBe(2);
  assert.match(Buffer.from(await page.evaluate(() => window.savedFiles[1].data), 'base64').toString(), /Test Employee/);
  await page.getByRole('button',{name:'Excel',exact:true}).click();
  await expect.poll(() => page.evaluate(() => window.savedFiles.length)).toBe(3);
  assert.match(await page.evaluate(() => window.savedFiles[2].name), /\.xlsx$/);
  assert.equal(Buffer.from(await page.evaluate(() => window.savedFiles[2].data), 'base64').subarray(0,2).toString(), 'PK');
  await page.evaluate(() => location.hash = '/admin/settings');
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await expect(page).toHaveURL(/#\/login\/admin$/);
  await page.evaluate(() => history.back());
  await expect(page.getByRole('button',{name:'Sign in as super admin'})).toBeVisible();
  await page.evaluate(() => location.hash = '/');
  await expect(page.getByRole('button',{name:'Sign in as super admin'})).toBeVisible();
  await expect(page.locator('.site-wrap')).toHaveCount(0);
  // Cold launches return to login even if an authenticated dashboard URL was supplied.
  await page.goto(origin + '/#/admin/attendance');
  await page.reload();
  await expect(page).toHaveURL(/#\/login\/admin$/);
  assert.equal(requests.includes('/api/public'), false);
  assert.equal(requests.includes('/api/auth/me'), false);
  assert.deepEqual(errors, []);
  console.log('PASS: login-first launch, all seven portal selectors, five mobile widths, invalid/valid login, attendance tap-to-toggle, switching, keyboard, bulk undo, saved-record preservation, CSRF attendance save, PDF/CSV/Excel handoff, logout/back, blocked homepage and cold restart. Fixtures only.');
} finally { await browser.close(); }
