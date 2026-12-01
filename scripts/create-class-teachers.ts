import {mkdirSync,openSync,writeFileSync,closeSync} from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import {db} from '../server/db.js';
import {createPeople} from '../server/people.js';

const names=['Anisha Kumari','Sabiha Khatoon','Sakina Khatoon','Muskan Singh','Priyanka Kumari','Prity Kumari','Priya Kumari','Mira Kashyap','Amarjeet Kr. Manjhi','MD. Nehaluddin','MD. Aashkarim','MD. Jalaluddin','Bablu Kumar','Vibha Kumari','Mamta Kumari'];
const output=path.resolve('data/private/class-teacher-credentials-2026-12-02.txt');
process.umask(0o077);
let fd:number|undefined;
try {
  const admin=await db.user.findFirst({where:{role:'Super Admin',active:true},select:{id:true}});
  if(!admin)throw Error('An active school administrator is required.');
  mkdirSync(path.dirname(output),{recursive:true,mode:0o700});
  // Refuse to overwrite a previously issued credential sheet or reset existing accounts.
  fd=openSync(output,'wx',0o600);
  const credentials=await createPeople({people:names.map(name=>({name,role:'Class Teacher'}))},admin.id);
  const content=["Open Mind's Public School — PRIVATE",'Class Teacher logins · Issued 2 December 2026',
    'Teacher portal: https://www.openmindspublicschool.in/#/login/teacher',
    'Admin: assign class, section and academic session in Classes & subjects / Academic setup.',
    'Share only the relevant login with each teacher. Change passwords in Account settings after signing in.','',
    ...credentials.map((c,i)=>`${i+1}. ${c.name}\nEmail: ${c.email}\nPassword: ${c.password}\nEmployee ID: ${c.employeeNo}\nRole: Class Teacher\n`)].join('\n');
  writeFileSync(fd,content);closeSync(fd);fd=undefined;
  for(const credential of credentials){
    const account=await db.user.findUniqueOrThrow({where:{id:credential.userId},include:{employees:true}});
    if(!account.active||account.role!=='Class Teacher'||account.employees.length!==1||!await bcrypt.compare(credential.password,account.passwordHash))throw Error('Post-creation verification failed; credentials have been saved for inspection.');
  }
  console.log(JSON.stringify({created:credentials.length,verified:credentials.length,credentialsFile:output,passwords:'8 digits',role:'Class Teacher',mapping:'Awaiting administrator assignment'}));
}catch(error:any){console.error(error.code||error.message);process.exitCode=1;}finally{if(fd!==undefined)closeSync(fd);await db.$disconnect();}
