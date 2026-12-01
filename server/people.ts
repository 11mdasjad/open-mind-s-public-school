import bcrypt from 'bcryptjs';
import {randomInt, randomUUID} from 'node:crypto';
import {z} from 'zod';
import {db} from './db.js';
import {generatedRoles, schoolLoginEmail, type GeneratedCredential} from '../shared/people.js';
import {portalForRole} from '../shared/portals.js';
import {classKey,classLabel} from '../shared/student-register.js';
import {mappingKey} from '../shared/people.js';

export const generateSchoolPassword = () => String(randomInt(10000000, 100000000));
const personSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*@openmind\.in$/).max(76).optional(),
  role: z.enum(generatedRoles).default('Class Teacher'),
}).strict();
export const peopleSchema = z.object({people:z.array(personSchema).min(1).max(50)}).strict();
export class PeopleError extends Error {
  constructor(public status:number, message:string){super(message);}
}

// Hash outside the transaction; create logins, linked profiles and audit records atomically.
export async function createPeople(input:unknown, actorId:string):Promise<GeneratedCredential[]> {
  const {people} = peopleSchema.parse(input);
  const prepared: (z.infer<typeof personSchema> & {email:string;password:string;passwordHash:string})[] = [];
  const emails = new Set<string>();
  for(const person of people){
    const email = person.email || schoolLoginEmail(person.name);
    personSchema.shape.email.parse(email);
    if(emails.has(email))throw new PeopleError(409, `Duplicate email: ${email}. Give each person a unique login email.`);
    emails.add(email);
    const password = generateSchoolPassword();
    prepared.push({...person,email,password,passwordHash:await bcrypt.hash(password,12)});
  }
  try {
    return await db.$transaction(async tx=>{
      const existing = await tx.user.findFirst({where:{email:{in:[...emails]}},select:{email:true}});
      const employee = await tx.employee.findFirst({where:{email:{in:[...emails]}},select:{email:true}});
      if(existing || employee)throw new PeopleError(409, `${(existing || employee)!.email} already exists. No accounts were created. Manage the existing account instead.`);
      const credentials:GeneratedCredential[] = [];
      for(const person of prepared){
        const user = await tx.user.create({data:{name:person.name,email:person.email,role:person.role,passwordHash:person.passwordHash}});
        const employee = await tx.employee.create({data:{
          userId:user.id,employeeNo:`EMP-${randomUUID().replaceAll('-','').slice(0,12).toUpperCase()}`,
          name:person.name,email:person.email,designation:person.role,
          phone:'',department:person.role==='Employee'?'':'Teaching',joiningDate:'',qualification:'',
          details:{profileIncomplete:true,source:'people-and-sharing'},
        }});
        await tx.auditLog.create({data:{actorId,action:'create-account',entity:'user',entityId:user.id}});
        credentials.push({userId:user.id,name:user.name,email:user.email,role:user.role,employeeNo:employee.employeeNo,password:person.password,portal:portalForRole(user.role)});
      }
      return credentials;
    },{timeout:20000});
  } catch(error:any){
    if(error.code==='P2002')throw new PeopleError(409,'A login or employee record already exists. Refresh the list before retrying. No accounts were created.');
    throw error;
  }
}

export function registerPeopleRoutes(router:any,{wrap,fail}:{wrap:any;fail:(status:number,message:string)=>never}){
  const requireAdmin = (req:any) => {if(req.account.role!=='Super Admin')fail(403,'Only Super Admin can generate login credentials.');};
  const handle = (error:any) => {if(error instanceof PeopleError)fail(error.status,error.message);throw error;};
  router.get('/users/class-mappings',wrap(async(req:any,res:any)=>{
    requireAdmin(req);
    const [students,drafts,classes,teachers]=await Promise.all([
      db.student.findMany({where:{archived:false},select:{className:true,section:true,session:true}}),
      db.entry.findMany({where:{module:'studentDrafts',archived:false},select:{data:true}}),
      db.entry.findMany({where:{module:'academics',archived:false},select:{title:true,data:true}}),
      db.employee.findMany({where:{archived:false,user:{active:true,role:{in:['Teacher','Class Teacher']}}},select:{id:true,name:true,email:true},orderBy:{name:'asc'}}),
    ]);
    const groups=new Map<string,{className:string;section:string;session:string;count:number;teacherId:string;conflict:boolean}>();
    const group=(s:any)=>{
      const className=classLabel(String(s.className||'').trim()),section=String(s.section||'').trim(),session=String(s.session||'').trim();
      if(!className)return null;
      const key=mappingKey(classKey(className),section,session);
      if(!groups.has(key))groups.set(key,{className,section,session,count:0,teacherId:'',conflict:false});
      return groups.get(key)!;
    };
    for(const s of [...students,...drafts.map(d=>d.data)]){const g=group(s);if(g)g.count++;}
    for(const c of classes){const d=c.data as any,g=group({...d,className:c.title});if(g){if(g.teacherId&&g.teacherId!==d.teacherId)g.conflict=true;g.teacherId=d.teacherId||'';}}
    res.json({groups:[...groups.values()].sort((a,b)=>a.className.localeCompare(b.className,undefined,{numeric:true})||a.section.localeCompare(b.section)||a.session.localeCompare(b.session)),teachers});
  }));
  router.put('/users/class-mappings',wrap(async(req:any,res:any)=>{
    requireAdmin(req);
    const d=z.object({className:z.string().trim().min(1).max(100),section:z.string().trim().max(100),session:z.string().trim().max(100),teacherId:z.string().min(1)}).strict().parse(req.body);
    await db.$transaction(async tx=>{
      if(!await tx.employee.findFirst({where:{id:d.teacherId,archived:false,user:{active:true,role:{in:['Teacher','Class Teacher']}}}}))fail(400,'Choose an active teacher.');
      const classes=await tx.entry.findMany({where:{module:'academics',archived:false}});
      const matching=classes.filter(c=>{const data=c.data as any;return classKey(c.title)===classKey(d.className)&&String(data.section||'').trim()===d.section&&String(data.session||'').trim()===d.session;});
      if(matching.length){for(const c of matching)await tx.entry.update({where:{id:c.id},data:{data:{...(c.data as any),teacherId:d.teacherId}}});}
      else {
        // Deterministic ID prevents concurrent assignments from creating duplicate class groups.
        const key=mappingKey(classKey(d.className),d.section,d.session);
        const {createHash}=await import('node:crypto');
        const id='class-map-'+createHash('sha256').update(key).digest('hex').slice(0,32);
        const data={section:d.section,session:d.session,teacherId:d.teacherId,subjects:''};
        await tx.entry.upsert({where:{id},create:{id,module:'academics',title:classLabel(d.className),data,userId:req.account.id},update:{data,archived:false}});
      }
      await tx.auditLog.create({data:{actorId:req.account.id,action:'assign-class',entity:'employee',entityId:d.teacherId}});
    });
    res.json({ok:true});
  }));
  router.post('/users/generate',wrap(async(req:any,res:any)=>{
    requireAdmin(req);
    try {
      const credentials = await createPeople(req.body,req.account.id);
      (req as any).activityAction={action:'create-account',entity:'user',entityId:credentials[0].userId};
      res.set('Cache-Control','no-store').status(201).json({credentials});
    } catch(error){handle(error);}
  }));
  router.post('/users/:id/generated-credentials',wrap(async(req:any,res:any)=>{
    requireAdmin(req);
    z.object({}).strict().parse(req.body);
    const password=generateSchoolPassword(),passwordHash=await bcrypt.hash(password,12);
    const credentials=await db.$transaction(async tx=>{
      const user=await tx.user.findUnique({where:{id:req.params.id},include:{employees:true}});
      if(!user||!user.active||user.id===req.account.id||!generatedRoles.includes(user.role as any))return fail(400,'Choose an active teacher or employee account.');
      if(user.employees.some((e:any)=>e.archived))fail(400,'This employee is archived.');
      await tx.user.update({where:{id:user.id},data:{passwordHash,failedAttempts:0,lockedUntil:null}});
      await tx.session.deleteMany({where:{userId:user.id}});
      await tx.passwordReset.deleteMany({where:{userId:user.id}});
      await tx.auditLog.create({data:{actorId:req.account.id,action:'set-password',entity:'user',entityId:user.id}});
      return {userId:user.id,name:user.name,email:user.email,role:user.role,employeeNo:user.employees[0]?.employeeNo||'',password,portal:portalForRole(user.role)};
    });
    (req as any).activityAction={action:'set-password',entity:'user',entityId:credentials.userId};
    res.set('Cache-Control','no-store').json({credentials});
  }));
}
