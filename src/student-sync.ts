import {useEffect, useState} from 'react';
import {api, invalidateReads} from './api';
import {announceStudentChange, studentChangeChannel, studentChangeEvent, studentRefreshFailedEvent} from './student-events';

export function useStudentRevision() {
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const changed = () => setRevision(value => value + 1);
    window.addEventListener(studentChangeEvent, changed);
    return () => window.removeEventListener(studentChangeEvent, changed);
  }, []);
  return revision;
}

// A renamed student's signed-in header must match the refreshed profile too.
export function useStudentAccount(account: Record<string, any> | null, onUpdate: (user: any) => void) {
  const revision = useStudentRevision();
  useEffect(() => {
    if (account?.role !== 'Student') return;
    let active = true;
    void api('/auth/me').then(result => {if (active && result.user?.id === account.id) onUpdate(result.user);}).catch(() => {});
    return () => {active = false;};
  }, [account?.id, account?.role, revision, onUpdate]);
}

export function useStudentSync(enabled: boolean, accountId: string) {
  useEffect(() => {
    if (!enabled) return;
    let active = true, pending = false, version: string | undefined;
    const retry = () => {version = undefined;};
    const changed = () => {invalidateReads(); announceStudentChange(false);};
    const check = async () => {
      if (!active || pending || document.visibilityState === 'hidden') return;
      pending = true;
      try {
        const result = await api('/students/changes');
        if (active && typeof result.version === 'string' && result.version !== version) {
          version = result.version;
          changed();
        }
      } catch { /* Keep the last loaded records; reconnect/focus retries below. */ }
      finally {pending = false;}
    };
    const channel = typeof window.BroadcastChannel === 'function' ? new BroadcastChannel(studentChangeChannel) : null;
    if (channel) channel.onmessage = event => {if (event.data === 'changed') {changed(); void check();}};
    const interval = window.setInterval(check, 5000);
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    window.addEventListener(studentRefreshFailedEvent, retry);
    document.addEventListener('visibilitychange', check);
    void check();
    return () => {
      active = false;
      clearInterval(interval);
      channel?.close();
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
      window.removeEventListener(studentRefreshFailedEvent, retry);
      document.removeEventListener('visibilitychange', check);
    };
  }, [enabled, accountId]);
}
