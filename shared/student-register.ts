export const schoolClasses = ['Nursery','LKG','UKG',...Array.from({length:7},(_,i)=>`Class ${i+1}`)];
export const classKey = (value = '') => {
  const key = value.trim().toLowerCase().replace(/^(class|grade|standard|std\.?)\s*/, '').replace(/(st|nd|rd|th)$/, '');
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
