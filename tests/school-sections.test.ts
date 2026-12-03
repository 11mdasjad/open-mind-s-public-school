import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classKey,studentGroupLabel,studentGroups} from '../shared/student-register';
import {matchesAssignment} from '../server/student-register';
test('section cards separate rosters, preserve pending records and include empty A/B groups',()=>{
 const roster=[{className:'Nursery',section:'A'},{className:'Nursery',section:'B'},{className:'Nursery',section:''},{className:'Class 1',section:'A'},{className:'One',section:'B'},{className:'Class 2',section:'C'}];
 const groups=studentGroups(roster);
 for(const label of ['Nursery A','Nursery B','One A','One B','Nursery · Section pending','Class 2 C'])assert.equal(groups.find(g=>g.label===label)?.count,1);
 assert.ok(!groups.some(g=>['Nursery','Class 1','Class 2'].includes(g.label)));
 assert.deepEqual(studentGroups([]).filter(g=>/^(Nursery|One)/.test(g.label)).map(g=>g.label),['Nursery A','Nursery B','One A','One B']);
 assert.equal(classKey('One'),classKey('Class 1'));
 assert.equal(studentGroupLabel({className:'1',section:'A'}),'One A');
});
test('teacher mapping requires the exact section and session',()=>{
 const assignment=[{title:'Class 1',data:{section:'A',session:'2026–2027'}}];
 assert.equal(matchesAssignment({className:'One',section:'A',session:'2026–2027'},assignment),true);
 for(const student of [{className:'Class 1',section:'B',session:'2026–2027'},{className:'Class 1',section:'A',session:'2025–2026'},{className:'Nursery',section:'A',session:'2026–2027'}])assert.equal(matchesAssignment(student,assignment),false);
});
