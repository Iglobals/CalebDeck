import React, { useState } from 'react';
import { Link } from 'react-router';
import { Gamepad2 } from 'lucide-react';
import { changeLaunch, configured, useCalebLife } from '../../../hooks/useCalebLife';

export function CalebLifeControl() {
  const { enabled, loading, failed } = useCalebLife();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const status = failed ? 'Unavailable' : loading ? 'Checking…' : enabled ? 'Live' : 'In development';

  async function toggle() {
    if (!window.confirm(enabled
      ? 'Return Caleb Life to development? This disconnects all players except approved testers.'
      : 'Open Caleb Life to everyone signed in with i-CON? Check that the game server is running first.')) return;
    setSaving(true);
    setError(false);
    try {
      await changeLaunch(!enabled);
    } catch {
      setError(true);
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
          enabled ? 'Students can play after signing in with i-CON.' :
          'Everyone sees the preview. Only approved testers can play.'}
      </p>
      {!configured && <p className="text-xs">This build needs a secure VITE_CALEB_LIFE_WS address ending in /room to show Play.</p>}
      {error && <p role="alert">Could not save. Check your connection and admin access.</p>}
      <div className="flex items-center justify-between text-xs font-bold">
        <Link to="/caleb-life" className="underline">View page</Link>
        <button type="button" role="switch" aria-checked={enabled} aria-label="Launch Caleb Life"
          disabled={loading || failed || saving || (!configured && !enabled)}
          onClick={toggle} className="flex items-center gap-2 py-2 disabled:opacity-50">
          {enabled ? 'Pause game' : 'Launch game'}
          <span className={'rounded-full w-11 p-1 ' + (enabled ? 'bg-emerald-600' : 'bg-slate-500')}>
            <span className={'block bg-white rounded-full size-4 transition-transform ' + (enabled ? 'translate-x-5' : '')} />
          </span>
        </button>
      </div>
    </section>
  );
}
