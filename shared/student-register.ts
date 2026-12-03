export const schoolClasses = ['Nursery','LKG','UKG',...Array.from({length:7},(_,i)=>`Class ${i+1}`)];
export const classKey = (value = '') => {
  const key = value.trim().toLowerCase().replace(/^(class|grade|standard|std\.?)\s*/, '').replace(/(st|nd|rd|th)$/, '');
  if (key === 'one') return 'class-1';
  return /^\d+$/.test(key) ? `class-${Number(key)}` : key;
};
export const classLabel = (value: string) => schoolClasses.find(label=>classKey(label)===classKey(value)) || value;

type RollStudent = {details?:{rollNumber?:unknown};name?:string;id?:string};
const rollOrder = new Intl.Collator('en-IN', {numeric:true, sensitivity:'base'});
export function compareStudentRoll(a:RollStudent,b:RollStudent) {
  const first=String(a.details?.rollNumber??'').trim(),second=String(b.details?.rollNumber??'').trim();
  if(!first&&second)return 1;
  if(first&&!second)return -1;
  return rollOrder.compare(first,second)
    || rollOrder.compare(a.name||'',b.name||'')
    || String(a.id||'').localeCompare(String(b.id||''));
}

// Store class and section separately; use the same group labels in web and APK.
export type StudentGroup = {className:string;section?:string};
export const sectionedClasses = ['nursery', 'class-1'];
export function studentGroupLabel(student:StudentGroup) {
  const base=classKey(student.className)==='class-1'?'One':classLabel(student.className);
  const section=String(student.section||'').trim();
  return section?`${base} ${section}`:sectionedClasses.includes(classKey(student.className))?`${base} · Section pending`:base;
}
export function studentGroups(roster:StudentGroup[]) {
  const defaults:StudentGroup[]=schoolClasses.flatMap(className=>sectionedClasses.includes(classKey(className))?['A','B'].map(section=>({className,section})):[{className,section:''}]);
  const groups=new Map<string,StudentGroup>();
  for(const row of [...defaults,...roster]) {
    if(!row.className)continue;
    // Once a class has sections, omit its empty default card unless students need placement.
    if(!row.section&&!sectionedClasses.includes(classKey(row.className))&&roster.some(s=>classKey(s.className)===classKey(row.className)&&s.section)&&!roster.some(s=>classKey(s.className)===classKey(row.className)&&!s.section))continue;
    groups.set(studentGroupLabel(row),{className:classLabel(row.className),section:String(row.section||'').trim()});
  }
  return [...groups].map(([label,group])=>({...group,label,key:label,count:roster.filter(s=>studentGroupLabel(s)===label).length}));
}
