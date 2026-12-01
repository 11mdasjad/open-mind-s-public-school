import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const android = fileURLToPath(new URL('../android/', import.meta.url));
const properties = path.join(android, 'signing.properties');
const keystore = path.join(android, 'keystore/school-release.jks');
if (existsSync(properties) && existsSync(keystore)) { console.log('Using the existing school release signing key.'); process.exit(0); }
if (existsSync(properties) || existsSync(keystore)) throw new Error('Incomplete signing configuration. Restore the existing key and properties; do not replace a published signing key.');
mkdirSync(path.dirname(keystore), { recursive: true, mode: 0o700 });
const password = randomBytes(32).toString('hex');
const keytool = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin/keytool') : 'keytool';
const result = spawnSync(keytool, ['-genkeypair','-keystore',keystore,'-storetype','JKS','-alias','school-release',
  '-keyalg','RSA','-keysize','3072','-validity','10000','-dname',"CN=Open Mind School, O=Open Mind Public School, C=IN",
  '-storepass:env','SCHOOL_KEY_PASSWORD','-keypass:env','SCHOOL_KEY_PASSWORD'],
  { env: { ...process.env, SCHOOL_KEY_PASSWORD: password }, stdio: 'inherit' });
if (result.status !== 0) process.exit(result.status || 1);
writeFileSync(properties, `storeFile=keystore/school-release.jks\nstorePassword=${password}\nkeyAlias=school-release\nkeyPassword=${password}\n`, { mode: 0o600 });
console.log('Created a private release signing key. Back up android/keystore and android/signing.properties together.');
