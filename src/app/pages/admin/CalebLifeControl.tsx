import { LifeTesters } from './LifeTesters';
import React, { useState } from 'react';
import { Link } from 'react-router';
import { Gamepad2 } from 'lucide-react';
import { changeLaunch, checkCampus, configured, useCalebLife } from '../../../hooks/useCalebLife';

export function CalebLifeControl() {
  const { enabled, loading, failed } = useCalebLife();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState('');

  async function check() {
    setChecking(true);
    setChecked('');
    setError('');
    try {
      const pilot = await checkCampus();
      setChecked(new Date().toLocaleTimeString() + (pilot ? ' · Tester-only server' : ''));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Game server check failed.');
    } finally {
      setChecking(false);
    }
  }
  const status = failed ? 'Unavailable' : loading ? 'Checking…' : !configured ? 'Setup required' : enabled ? 'Launch enabled' : 'In development';

  async function toggle() {
    if (!window.confirm(enabled
      ? 'Return Caleb Life to development? This disconnects all players except approved testers.'
      : 'Open Caleb Life to everyone signed in with i-CON? The server connection will be checked first.')) return;
    setSaving(true);
    setError('');
    setChecked('');
    try {
      await changeLaunch(!enabled);
    } catch (reason) {
      setError(reason instanceof Error && reason.name === 'Error' ? reason.message :
        'Could not save. Check your connection and admin access.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-gray-50 text-slate-900 dark:border-white/10 dark:bg-[#120E1D] dark:text-white p-5 flex flex-col justify-between gap-4">
      <div className="flex items-center gap-3">
        <Gamepad2 className="text-emerald-600" />
        <h2 className="font-black grow">Caleb Life</h2>
        <span role="status" className="text-xs font-bold">{saving ? 'Saving…' : status}</span>
      </div>
      <p className="text-xs leading-relaxed">
        {failed ? 'Could not read launch status. Reload to retry.' : loading ? 'Waiting for the server…' :
          !configured ? 'This site has no usable game connection. Students see the preview.' :
          enabled ? 'Access is enabled for i-CON users. Check the connection if they cannot enter.' :
          'Everyone sees the preview. Only approved testers can play.'}
      </p>
      {!configured && <p className="text-xs">This build needs a secure VITE_CALEB_LIFE_WS address ending in /room to show Play.</p>}
      {configured && <div className="text-xs space-y-2">
        <button type="button" className="underline disabled:opacity-50" disabled={checking || saving}
          onClick={check}>{checking ? 'Checking room connection…' : 'Check game server'}</button>
        {checked && <p role="status">Room connection and Firestore check passed at {checked}. Verify student sign-in with a pilot account.</p>}
      </div>}
      {error && <p role="alert" className="text-xs">{error}</p>}
      <div className="flex items-center justify-between text-xs font-bold">
        <Link to="/caleb-life" className="underline">View page</Link>
        <button type="button" role="switch" aria-checked={enabled} aria-label="Launch Caleb Life"
          disabled={loading || failed || saving || (!enabled && (checking || !configured))}
          onClick={toggle} className="flex items-center gap-2 py-2 disabled:opacity-50">
          {enabled ? 'Pause game' : 'Launch game'}
          <span className={'rounded-full w-11 p-1 ' + (enabled ? 'bg-emerald-600' : 'bg-slate-500')}>
            <span className={'block bg-white rounded-full size-4 transition-transform ' + (enabled ? 'translate-x-5' : '')} />
          </span>
        </button>
      </div>
      <LifeTesters />
    </section>
  );
}
