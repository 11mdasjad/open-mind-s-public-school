export const studentChangeEvent = 'school-students-changed';
export const studentChangeChannel = 'school-student-updates';
export const studentRefreshFailedEvent = 'school-student-refresh-failed';

export function announceStudentChange(broadcast = true) {
  window.dispatchEvent(new Event(studentChangeEvent));
  // Share only an invalidation signal, never student data or credentials.
  if (broadcast && typeof window.BroadcastChannel === 'function') {
    const channel = new BroadcastChannel(studentChangeChannel);
    channel.postMessage('changed');
    channel.close();
  }
}
