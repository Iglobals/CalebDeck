import React, { useState } from 'react';
import { manageLifeTester, type LifeTester } from '../../../services/adminAuth';

export function LifeTesters() {
  const [email, setEmail] = useState('');
  const [account, setAccount] = useState<LifeTester | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(operation: 'lookup' | 'grant' | 'remove') {
    if (busy) return;
    if (operation !== 'lookup' && (!account || !window.confirm(operation === 'grant'
      ? 'Approve ' + email + ' for private Caleb Life testing?'
      : 'Remove private access for ' + email + '? An open session may last up to an hour.'))) return;
    setBusy(true);
    setError('');
    try {
      const result = await manageLifeTester(email.trim(), operation, account?.uid);
      if (!result.uid || typeof result.approved !== 'boolean') throw new Error('Tester service unavailable.');
      setAccount(result);
    } catch (err) {
      setAccount(null);
      setError(err instanceof Error ? err.message : 'Unable to check this account.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="border-t border-gray-200 dark:border-white/10 pt-3 text-xs">
      <summary className="cursor-pointer font-bold">Private testers</summary>
      <p className="mt-3">Each tester must sign in to CalebDeck once. Check and approve each verified account separately. All previously approved testers keep access until removed.</p>
      <form className="flex gap-2 flex-wrap mt-3" onSubmit={e => { e.preventDefault(); run('lookup'); }}>
        <input aria-label="Tester email" type="email" required maxLength={254} value={email} disabled={busy}
          className="min-w-0 grow rounded-lg border bg-transparent p-2" placeholder="CalebDeck email"
          onChange={e => { setEmail(e.target.value); setAccount(null); setError(''); }} />
        <button disabled={busy} className="font-semibold underline p-2">{busy ? 'Checking…' : 'Check account'}</button>
      </form>
      {error && <p role="alert" className="mt-2">{error}</p>}
      {account && <div className="mt-3 space-y-2">
        <p role="status">{account.approved
          ? 'Approved. Open the tester link or sign back in to refresh access.'
          : 'No private access. An existing session can last up to an hour.'}</p>
        {!account.eligible && <p>Account disabled or email unverified. Approval is unavailable.</p>}
        {(account.approved || account.eligible) && <button type="button" disabled={busy}
          className="rounded-lg px-3 py-2 font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-900"
          onClick={() => run(account.approved ? 'remove' : 'grant')}>
          {account.approved ? 'Remove tester' : 'Approve tester'}
        </button>}
      </div>}
    </details>
  );
}
