import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import EmbeddedPostgres from 'embedded-postgres';
import {createServer} from 'node:net';
const dir=mkdtempSync(path.join(tmpdir(),'school-people-test-'));
const socket=createServer();await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve));
const port=socket.address().port;await new Promise(resolve=>socket.close(resolve));
const password=randomBytes(24).toString('hex');
const postgres=new EmbeddedPostgres({databaseDir:path.join(dir,'pg'),user:'test_school',password,port,persistent:false,authMethod:'scram-sha-256',postgresFlags:['-h','127.0.0.1','-k',dir],onLog:()=>{},onError:()=>{}});
const env={...process.env,NODE_ENV:'test',DATABASE_URL:`postgresql://test_school:${password}@127.0.0.1:${port}/test_people`};
async function run(args){await new Promise((resolve,reject)=>{const child=spawn(process.execPath,args,{env,stdio:'inherit'});child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error(`Check failed (${code})`)));});}
try{
  await postgres.initialise();await postgres.start();
  const suites=process.argv.slice(2).length?process.argv.slice(2):['tests/people.test.ts'];
  for(const [index,suite] of suites.entries()){
    const database='test_people_'+index;await postgres.createDatabase(database);
    env.DATABASE_URL=`postgresql://test_school:${password}@127.0.0.1:${port}/${database}`;
    await run(['node_modules/prisma/build/index.js','db','push','--skip-generate']);
    await run(['node_modules/tsx/dist/cli.mjs','--test',suite]);
  }
}catch(error){console.error(error.message);process.exitCode=1;}finally{if(postgres.process)await postgres.stop();rmSync(dir,{recursive:true,force:true});}
