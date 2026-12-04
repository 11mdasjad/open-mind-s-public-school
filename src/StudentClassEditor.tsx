import {useEffect, useState} from 'react';
import {api} from './api';
import {compareStudentRoll} from '../shared/student-register';
import './student-class-editor.css';
type Student = Record<string, any>;

function StudentRow({student, onSaved, onDetails}: {student: Student; onSaved: (row: Student) => void; onDetails: (row: Student) => void}) {
  const values = (row: Student) => ({name: row.name || '', rollNumber: String(row.details?.rollNumber ?? ''), expectedUpdatedAt: row.updatedAt});
  const [original, setOriginal] = useState(() => values(student));
  const [draft, setDraft] = useState(original), [busy, setBusy] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState(false);
  const dirty = draft.name !== original.name || draft.rollNumber !== original.rollNumber;
  useEffect(() => {
    if (!dirty) {const next = values(student); setOriginal(next); setDraft(next);}
  }, [student.updatedAt, student.name, student.details?.rollNumber, dirty]);
  const changedElsewhere = dirty && student.updatedAt !== original.expectedUpdatedAt;
  return <form className="student-edit-row" data-student-dirty={dirty} aria-label={`Edit ${student.name}`} onSubmit={async event => {
    event.preventDefault(); setBusy(true); setError(''); setSaved(false);
    try {
      const row = await api(`/students/${student.id}/identity`, 'PATCH', draft);
      const next = values(row); setOriginal(next); setDraft(next); setSaved(true); onSaved(row);
    } catch (e: any) {setError(e.message);} finally {setBusy(false);}
  }}>
    <label>Roll number<input aria-label={`Roll number for ${student.name}`} value={draft.rollNumber} maxLength={100} disabled={busy} onChange={event => {setDraft({...draft, rollNumber: event.target.value}); setSaved(false);}}/></label>
    <label>Student name<input aria-label={`Name for ${student.name}`} value={draft.name} maxLength={1000} required disabled={busy} onChange={event => {setDraft({...draft, name: event.target.value}); setSaved(false);}}/></label>
    <div className="student-edit-actions"><button className="button dark" disabled={busy || !dirty || changedElsewhere}>{busy ? 'Saving…' : 'Save student'}</button><button className="button light" type="button" disabled={busy} onClick={() => onDetails(student)}>All details</button></div>
    <p className="student-edit-status" role="status">{changedElsewhere ? 'Updated elsewhere. Load the latest details before editing again.' : dirty ? 'Unsaved changes' : saved ? 'Saved. Other open screens update automatically.' : `${student.className} ${student.section || ''} · ${student.admissionNo || 'Registration pending'}`}</p>
    {error && <p className="form-error" role="alert">{error} Your changes are still here.</p>}
    {(dirty || error) && <button className="small-button" type="button" disabled={busy} onClick={() => {const next = values(student); setOriginal(next); setDraft(next); setError(''); setSaved(false);}}>{changedElsewhere ? 'Load latest details' : 'Undo changes'}</button>}
  </form>;
}

export function StudentClassEditor({students, onSaved, onDetails}: {students: Student[]; onSaved: (row: Student) => void; onDetails: (row: Student) => void}) {
  const orderedStudents = [...students].sort(compareStudentRoll);
  return <section className="student-class-editor"><p>Edit each child’s name and roll number, then save that student. This admin list automatically reorders by the saved roll number. Open All details to edit class, section, guardian and other information. Saved changes appear on other open screens within about 5 seconds while connected.</p>
    {orderedStudents.map(student => <StudentRow key={student.id} student={student} onSaved={onSaved} onDetails={onDetails}/>)}
  </section>;
}
