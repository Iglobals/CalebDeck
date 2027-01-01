import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, Plus, RefreshCw, Users, X } from 'lucide-react';
import { fetchLifeTesters, manageLifeTester, type ApprovedTester, type LifeTester } from '../../../services/adminAuth';

interface Row { email: string; account?: LifeTester; error?: string }
const blank = (): Row => ({ email: '' });
const normalize = (email: string) => email.trim().toLowerCase();
const eligible = (row: Row) => row.account?.eligible && !row.account.approved;
const maxRows = 10;
const lastVisit = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export function LifeTesters({ children }: { children?: React.ReactNode }) {
  const [rows, setRows] = useState<Row[]>([blank(), blank()]);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [approved, setApproved] = useState<ApprovedTester[]>([]);
  const [listError, setListError] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState<{ cursor?: string }>({});
  const [next, setNext] = useState<string | null>(null);
  const filled = rows.filter(row => normalize(row.email));
  const ready = filled.filter(eligible);
  const hasEdits = filled.some(row => !row.account && !row.error);
  const disabled = !!busy;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setListError('');
    fetchLifeTesters(page.cursor).then(data => {
      if (!active) return;
      setApproved(old => {
        const items = [...(page.cursor ? old : []), ...data.testers];
        return [...new Map(items.map(t => [t.uid, t])).values()].sort((a, b) => a.email.localeCompare(b.email));
      });
      setNext(data.next);
    }).catch(() => {
      if (active) setListError('Could not load approvals. Refresh the list to check access.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page]);

  function edit(index: number, email: string) {
    setNotice('');
    setRows(rows.map((row, i) => i === index ? { email } : row));
  }

  function paste(e: React.ClipboardEvent<HTMLInputElement>, index: number) {
    const emails = e.clipboardData.getData('text').trim().split(/[,;\s]+/).filter(Boolean);
    if (emails.length < 2) return;
    e.preventDefault();
    const rest = rows.slice(index + 1).filter(row => normalize(row.email));
    const result = [...rows.slice(0, index), ...emails.map(email => ({ email })), ...rest];
    if (result.length > maxRows) return setNotice('Add up to 10 emails at a time. Nothing was pasted.');
    setNotice('');
    setRows(result);
  }

  async function run(operation: 'lookup' | 'grant') {
    if (disabled || !filled.length) return;
    const grant = operation === 'grant';
    if (grant && (hasEdits || !ready.length || !window.confirm(
      'Approve private access for these accounts?\n\n' + ready.map(row => row.email).join('\n')))) return;
    setBusy(operation);
    setNotice('');
    let added = 0;
    // Each row gets its own UID-checked operation and audit trail. A failed
    // account must never undo or hide a successful approval in the same form.
    const results: Row[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
      const email = normalize(row.email);
      if (!email || (grant && !eligible(row))) { results.push(row); continue; }
      if (seen.has(email)) { results.push({ email, error: 'This email is already listed above.' }); continue; }
      seen.add(email);
      try {
        const account = await manageLifeTester(email, operation, grant ? row.account?.uid : undefined);
        if (!account.uid || typeof account.approved !== 'boolean' || (grant && !account.approved))
          throw new Error('Could not confirm access. Check this account again.');
        results.push({ email, account });
        if (grant) added++;
      } catch (err) {
        results.push({ email, error: err instanceof Error ? err.message : 'Could not check this account.' });
      }
    }
    setRows(results);
    if (added) setNotice(added === 1 ? '1 tester approved.' : added + ' testers approved.');
    if (grant || results.some(row => row.account?.approved)) setPage({});
    setBusy('');
  }

  async function remove(tester: ApprovedTester) {
    if (disabled || !window.confirm('Remove private access for ' + tester.email + '? An existing session can last up to an hour.')) return;
    setBusy(tester.uid);
    setNotice('');
    try {
      const result = await manageLifeTester(tester.email, 'remove', tester.uid);
      if (result.approved !== false) throw new Error('Could not confirm removal. Check this account again.');
      setApproved(old => old.filter(t => t.uid !== tester.uid));
      setRows(old => old.map(row => row.account?.uid === tester.uid ? { email: row.email } : row));
      setNotice('Private access removed. An open session can last up to an hour.');
      setPage({});
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Check this account again before retrying.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="life-columns">
      <section className="life-card">
        <h2>Add private testers</h2>
        <p>Use one email per row. Each person must sign in to CalebDeck once before you approve them.</p>
        <form noValidate onSubmit={e => { e.preventDefault(); run('lookup'); }}>
          {rows.map((row, index) => (
            <div className="life-field" key={index}>
              <label htmlFor={'tester-' + index}>Tester {index + 1} email</label>
              <div className="life-row">
                <div className="life-input life-grow">
                  <Mail size={17} />
                  <input id={'tester-' + index} type="email" autoCapitalize="none" autoComplete="off"
                    spellCheck={false} maxLength={254} value={row.email} disabled={disabled}
                    placeholder={index === 0 ? 'you@example.com' : 'tester@example.com'}
                    aria-invalid={!!row.error} aria-describedby={'result-' + index}
                    onPaste={event => paste(event, index)} onChange={event => edit(index, event.target.value)} />
                </div>
                {rows.length > 2 && <button type="button" className="life-clear" aria-label={'Delete row ' + (index + 1)}
                  disabled={disabled} onClick={() => { setRows(rows.filter((_, i) => i !== index)); setNotice(''); }}><X size={17} /></button>}
              </div>
              <div id={'result-' + index} aria-live="polite">
                {row.error && <p role="alert">{row.error}</p>}
                {row.account && <div className="life-row life-result">
                  <span className={row.account.eligible ? 'life-ok' : 'life-warning'}>
                    {row.account.approved ? 'Approved' : row.account.eligible ? 'Ready for approval' : 'Email unverified or account disabled'}
                  </span>
                  {row.account.approved && !approved.some(t => t.uid === row.account?.uid) &&
                    <button type="button" className="life-link" disabled={disabled}
                      onClick={() => remove({ uid: row.account!.uid, email: row.email, eligible: row.account!.eligible })}>Remove access</button>}
                </div>}
              </div>
            </div>
          ))}
          <div className="life-actions">
            {rows.length < maxRows && <button type="button" className="life-link" disabled={disabled}
              onClick={() => { setRows([...rows, blank()]); setNotice(''); }}>
              <Plus size={16} /> Add another email
            </button>}
            {filled.length > 0 && <button type="button" className="life-link" disabled={disabled}
              onClick={() => { setRows([blank(), blank()]); setNotice(''); }}>Clear form</button>}
          </div>
          {ready.length > 0 && !hasEdits ?
            <button type="button" className="life-primary" disabled={disabled} onClick={() => run('grant')}>
              {busy === 'grant' ? 'Approving…' : 'Approve ' + ready.length + (ready.length === 1 ? ' tester' : ' testers')}
            </button> :
            <button type="submit" className="life-primary" disabled={disabled || !filled.length}>
              {busy === 'lookup' ? 'Checking…' : filled.length === 1 ? 'Check account' : 'Check accounts'}
            </button>}
          {notice && <p role="status" className="life-notice">{notice}</p>}
        </form>
        {children}
      </section>

      <section className="life-card">
        <div className="life-row">
          <h2 className="life-grow">Approved testers{!loading && !listError && !next && ' (' + approved.length + ')'}</h2>
          <button type="button" className="life-clear" aria-label="Refresh approvals" disabled={loading || disabled}
            onClick={() => setPage({})}><RefreshCw size={16} /></button>
        </div>
        <p>Approvals made in this dashboard. Removing access blocks the next private sign-in.</p>
        {listError && <p role="alert">{listError}</p>}
        {loading && <p role="status">Checking approvals…</p>}
        {!loading && !listError && !next && !approved.length &&
          <div className="life-empty"><Users size={23} />No testers approved here yet.</div>}
        <ul className="life-list">
          {approved.map(t => <li key={t.uid}>
            <div className="life-grow">
              <strong>{t.email}</strong>
              <span className={t.eligible ? 'life-ok' : 'life-warning'}>
                {t.eligible ? <><CheckCircle2 size={14} /> Approved</> : 'Check account status'}
              </span>
              <p>{t.nickname ? t.nickname + ' · ' : ''}{t.lastAt ?
                'Last visit ' + lastVisit.format(t.lastAt) + ' WAT' : 'No visit recorded yet'}</p>
            </div>
            <button type="button" className="life-remove" aria-label={'Remove ' + t.email}
              disabled={disabled || loading || !!listError} onClick={() => remove(t)}>
              {busy === t.uid ? 'Removing…' : 'Remove'}
            </button>
          </li>)}
        </ul>
        {next && <button type="button" className="life-secondary" disabled={loading || disabled}
          onClick={() => setPage({ cursor: next })}>Load more approvals</button>}
      </section>
    </div>
  );
}
