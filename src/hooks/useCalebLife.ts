import { checkGameServer } from './checkGameServer';
import { useEffect, useState } from 'react';
import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { db } from '../services/firebase';

export const endpoint = import.meta.env.VITE_CALEB_LIFE_WS;
export const configured = (() => {
  try {
    const url = new URL(endpoint);
    return url.protocol === 'wss:' && url.pathname === '/room' &&
      !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
})();
export const liveDescription = 'Choose your look, meet friends on campus and race the clock in 8AM Rush.';
const setting = doc(db, 'settings', 'calebLife');

export function useCalebLife() {
  const [state, setState] = useState({ enabled: false, loading: true, failed: false });
  useEffect(() => onSnapshot(setting, { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.hasPendingWrites) return;
    const cached = snapshot.metadata.fromCache;
    setState({ enabled: !cached && snapshot.data()?.live === true, loading: cached, failed: false });
  }, () => setState({ enabled: false, loading: false, failed: true })), []);
  return { ...state, live: configured && state.enabled };
}

export async function checkCampus() {
  if (!configured) throw new Error('Missing secure game server address.');
  return checkGameServer(endpoint, db.app.options.projectId || '');
}

export async function changeLaunch(enabled: boolean) {
  if (enabled && await checkCampus()) throw new Error('The connected server is restricted to approved testers. Keep public access paused.');
  await runTransaction(db, async transaction => {
    const current = await transaction.get(setting);
    if ((current.data()?.live === true) !== enabled) transaction.set(setting, { live: enabled });
  });
}
