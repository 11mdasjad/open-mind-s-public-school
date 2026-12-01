import {canAccessModule,portalForRole} from '../../shared/portals';
export type Row=Record<string,any>;
export type Feature={key:string;label:string;description:string;icon:string;permission?:string};
const item=(key:string,label:string,description:string,icon:string,permission?:string):Feature=>({key,label,description,icon,permission});
export const features:Feature[]=[
 item('overview','Home','Your school day at a glance','home'),
 item('students','Student records','Profiles, class lists and registration','students','students'),
 item('users','People and Sharing','Generate and share school login credentials','users','users'),
 item('employees','Teacher & staff records','Profiles and employee management','users','employees'),
 item('academics','Classes & sections','Class teachers, subjects and sessions','classes','academics'),
 item('attendance','Attendance register','Mark, save and review attendance','attendance','attendance'),
 item('attendance-calendar','Attendance calendar','Daily marks and monthly history','attendance','attendance'),
 item('homework','Homework','Instructions, due dates and assignments','study','homework'),
 item('submissions','Assignment submissions','Written work, attachments and feedback','tasks','submissions'),
 item('timetable','Timetable','Your weekly class schedule','calendar','timetable'),
 item('exams','Examinations & marks','Schedules, marks and result approval','results','exams'),
 item('results','Results & report card','Published marks and PDF report cards','results','exams'),
 item('fees','Fees & payments','Invoices, balances and online payment','fees','fees'),
 item('fee-history','Fee history & receipts','Verified payments and receipt downloads','receipt','fees'),
 item('feeStructures','Fee structures','Tuition and transport fee breakdown','receipt','feeStructures'),
 item('documents','Documents','Secure uploads and downloads','document','documents'),
 item('notices','Notices','Updates from your school','notice','notices'),
 item('notifications','Notifications','Your personal school inbox','bell','notifications'),
 item('leave','Leave applications','Apply and track school decisions','calendar','leave'),
 item('approvals','Approval queue','Review leave, results and collections','tasks','approvals'),
 item('library','Library','Books and available copies','book','library'),
 item('loans','My library loans','Issued books and return dates','book','loans'),
 item('events','School events','Upcoming dates and activities','calendar','events'),
 item('reports','Reports & exports','Student records and downloadable reports','reports','reports'),
 item('analytics','Attendance & fee reports','School-wide monitoring and totals','reports','analytics'),
 item('settings','Account settings','Password, account and sign out','settings','settings'),
 item('support','Help & contact','Contact details provided by the school','help'),
];
export const featureByKey=Object.fromEntries(features.map(f=>[f.key,f]));
export const groups:Record<string,{title:string;description:string;keys:string[]}>= {
 study:{title:'Study',description:'Everything you need to keep learning.',keys:['homework','submissions','documents','library','loans']},
 schedule:{title:'Your schedule',description:'Classes, examinations and the school calendar.',keys:['timetable','exams','events','attendance-calendar','leave']},
 classes:{title:'Your classes',description:'Students and learning, all in one place.',keys:['students','academics','timetable','results']},
 tasks:{title:'Teaching tasks',description:'Plan lessons, review work and track progress.',keys:['homework','submissions','exams','notices','leave','notifications']},
 management:{title:'School management',description:'Manage the people and systems behind each school day.',keys:['students','employees','users','academics','attendance','homework','submissions','exams','fees','feeStructures','fee-history','notices','leave','approvals','library','events']},
 profile:{title:'Your profile',description:'Your account, school records and preferences.',keys:['students','employees','attendance-calendar','fee-history','leave','documents','settings','support']},
};
export const navigation=(role:string)=>{
 const kind=portalForRole(role);
 if(kind==='student')return [['overview','Home','home'],['study','Study','study'],['schedule','Schedule','calendar'],['results','Results','results'],['profile','Profile','profile']];
 if(kind==='teacher')return [['overview','Home','home'],['classes','Classes','classes'],['attendance','Attendance','attendance'],['tasks','Tasks','tasks'],['profile','Profile','profile']];
 return [['overview','Home','home'],['management','Management','classes'],['reports','Reports','reports'],['notifications','Notifications','bell'],['profile','Profile','profile']];
};
export function available(feature:Feature,user:Row){return !feature.permission||canAccessModule(user.role,feature.permission,user.permissions);}
export function groupFeatures(key:string,user:Row){
 return (groups[key]?.keys||[]).map(k=>featureByKey[k]).filter(f=>f&&available(f,user))
  .filter(f=>key!=='profile'||!['students','employees'].includes(f.key)||(user.role==='Student'?f.key==='students':f.key==='employees'));
}
export function activeTab(screen:string,role:string){
 const nav=navigation(role);if(nav.some(n=>n[0]===screen))return screen;
 if(['settings','support','documents','fee-history'].includes(screen))return 'profile';
 for(const [key]of nav)if(groups[key]?.keys.includes(screen))return key;
 return 'overview';
}
