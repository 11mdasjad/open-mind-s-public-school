import {test} from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import {createHash} from 'node:crypto';
import {app} from '../server/app';
import {db} from '../server/db';
import {flushActivity} from '../server/activity';

test('Issued credentials survive failed attempts, legacy locks and session expiry', async () => {
  assert.match(process.env.DATABASE_URL || '', /\/test_people/, 'Use the isolated test runner');
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${(server.address() as any).port}`;
  const password = 'Existing-school-password-8472';
  const passwordHash = await bcrypt.hash(password, 4);
  async function login(identifier: string, secret = password, portal = 'teacher') {
    const response = await fetch(origin + '/api/auth/login', {
      method: 'POST',
      headers: {'content-type': 'application/json', 'x-school-request': '1'},
      body: JSON.stringify({identifier, password: secret, portal}),
    });
    return {status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0], retryAfter: response.headers.get('retry-after')};
  }
  try {
    const admin = await db.user.create({data: {
      name: 'Existing administrator', email: 'existing-admin@test.example', role: 'Super Admin',
      passwordHash, failedAttempts: 12, lockedUntil: new Date(Date.now() + 86400000),
      createdAt: new Date('2020-01-01'),
    }});
    const teacher = await db.user.create({data: {
      name: 'Existing teacher', email: 'existing-teacher@test.example', role: 'Class Teacher', passwordHash,
    }});
    assert.equal((await login(admin.email, password, 'admin')).status, 200, 'Correct password works during a legacy lock');
    let saved = await db.user.findUniqueOrThrow({where: {id: admin.id}});
    assert.equal(saved.lockedUntil, null);
    assert.equal(saved.failedAttempts, 0);
    assert.equal(saved.passwordHash, passwordHash, 'Login never rotates the issued password');

    for (let i = 0; i < 7; i++) assert.equal((await login(teacher.email, 'wrong')).status, 401);
    assert.equal((await login(teacher.email)).status, 200, 'Five failures must not lock out the correct password');
    saved = await db.user.findUniqueOrThrow({where: {id: teacher.id}});
    assert.equal(saved.lockedUntil, null);
    assert.equal(saved.passwordHash, passwordHash);

    for (let i = 0; i < 23; i++) assert.equal((await login(teacher.email, 'wrong')).status, 401);
    const limited = await login('  EXISTING-TEACHER@test.example  ', 'wrong');
    assert.equal(limited.status, 429, 'Normalized identifiers share the failed-login limit');
    assert.match(limited.data.error, /15 minutes/);
    assert.ok(Number(limited.retryAfter) > 0);
    for (let i = 0; i < 31; i++) {
      assert.equal((await login(admin.email, password, 'admin')).status, 200,
        'Other accounts on the same connection and repeated successful sign-ins remain usable');
    }

    const signed = await login(admin.email, password, 'admin');
    const token = signed.cookie!.slice('om_session='.length);
    const sessionId = createHash('sha256').update(token).digest('hex');
    await db.session.update({where: {id: sessionId}, data: {expiresAt: new Date(0)}});
    const expired = await fetch(origin + '/api/auth/me', {headers: {cookie: signed.cookie!}});
    assert.equal(expired.status, 401, 'Session expiry remains enforced');
    assert.equal((await login(admin.email, password, 'admin')).status, 200, 'Session expiry does not expire the password');
    assert.equal((await login(admin.email, password, 'teacher')).status, 403, 'Portal authorization remains enforced');
    await db.user.update({where: {id: admin.id}, data: {active: false}});
    assert.equal((await login(admin.email, password, 'admin')).status, 401, 'Deactivation remains enforced');
    assert.equal((await db.user.findUniqueOrThrow({where: {id: admin.id}})).passwordHash, passwordHash);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await flushActivity();
    await db.$disconnect();
  }
});
