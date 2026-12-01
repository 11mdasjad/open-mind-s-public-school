import { isPortalRoute } from '../shared/portals';

export const mobileApp = import.meta.env.VITE_MOBILE_APP === 'true';

export function appRoute(route: string) {
  if (!mobileApp) return route || '/';
  return isPortalRoute(route) || route.startsWith('/login') || route.startsWith('/activate/')
    ? route : '/login/admin';
}

declare global {
  interface Window { SchoolFiles?: { postMessage: (message: string) => void }; }
}

export async function saveFile(blob: Blob, name: string) {
  if (mobileApp) {
    if (!window.SchoolFiles) throw new Error('File saving needs an updated Android System WebView.');
    if (blob.size > 20 * 1024 * 1024) throw new Error('Export is too large. Choose fewer records (maximum 20 MB).');
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(new Error('Could not prepare the file. Please try again.'));
      reader.readAsDataURL(blob);
    });
    window.SchoolFiles.postMessage(JSON.stringify({ name, mime: blob.type.split(';')[0] || 'application/octet-stream', data }));
    return;
  }
  const url = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadFile(blob: Blob, name: string) {
  void saveFile(blob, name).catch(error => window.alert(error.message));
}

export function initializeMobileApp() {
  if (!mobileApp) return;
  document.documentElement.classList.add('mobile-app');
  // A cold launch always starts at sign-in, including with an existing server session.
  history.replaceState(null, '', '#/login/admin');
  document.addEventListener('click', event => {
    const link = (event.target as Element)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!link || event.defaultPrevented) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return;
    event.preventDefault();
    void (async () => {
      const response = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
      if (!response.ok) throw new Error('The file could not be downloaded. Check your connection and sign in again if needed.');
      const disposition = response.headers.get('content-disposition') || '';
      const mime = response.headers.get('content-type') || '';
      const name = disposition.match(/filename="?([^";]+)"?/i)?.[1]
        || `school-document.${mime.includes('pdf') ? 'pdf' : mime.includes('png') ? 'png' : mime.includes('jpeg') ? 'jpg' : 'bin'}`;
      await saveFile(await response.blob(), name);
    })().catch(error => window.alert(error.message));
  });
}
