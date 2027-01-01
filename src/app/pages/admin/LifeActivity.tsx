import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { fetchLifeOverview, fetchLifePlayers, type LifeOverview, type LifePlayer } from '../../../services/adminAuth';

const dayName = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short' });
const date = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

export function LifeActivity() {
  const [stats, setStats] = useState<LifeOverview>();
  const [players, setPlayers] = useState<LifePlayer[]>([]);
  const [page, setPage] = useState<{ cursor?: string }>({});
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setBusy(true);
    setError('');
    Promise.all([page.cursor ? null : fetchLifeOverview(), fetchLifePlayers(page.cursor)]).then(([overview, list]) => {
      if (!active) return;
      if (overview) setStats(overview);
      setPlayers(old => page.cursor ? [...old, ...list.players] : list.players);
      setNext(list.next);
    }).catch(() => {
      if (active) setError('Could not update activity. Refresh to try again.');
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [page]);

  return (
    <>
      <section className="life-card">
        <div className="life-row">
          <h2 className="life-grow">Campus activity</h2>
          <button type="button" className="life-link" onClick={() => setPage({})} disabled={busy}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
        {busy && <p role="status">Loading activity…</p>}
        {error && <p role="alert">{error}</p>}
        {stats && <>
          <dl className="life-metrics">
            {[
              ['Player profiles', stats.profiles], ['Total visits', stats.visits],
              ['Active today', stats.daily[6]], ['Active in 7 days', stats.weekly], ['Active in 30 days', stats.monthly],
            ].map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value.toLocaleString()}</dd></div>)}
          </dl>
          <p>Visits count signed-in campus opens, including setup. Reopens within 30 minutes count once per Lagos day. Active players are unique accounts that opened campus.</p>
          <h3>Daily active players</h3>
          <ol className="life-chart">
            {stats.daily.map((value, i) => (
              <li key={i}>
                <strong>{value}</strong>
                <div style={{ height: value ? Math.max(4, 64 * value / Math.max(...stats.daily)) : 2 }} />
                {i === 6 ? 'Today' : dayName.format((stats.today - 6 + i) * 86400000)}
              </li>
            ))}
          </ol>
        </>}
      </section>
      <section className="life-card">
        <h2>Player profiles</h2>
        <p>Last counted visit in Lagos time. Older profiles may have no recorded visits yet.</p>
        {!busy && !error && !players.length && <div className="life-empty">No player profiles yet.</div>}
        <ul className="life-list">
          {players.map((player, i) => <li key={i}>
            <div className="life-grow">
              <strong>{player.nickname}</strong>
              <p>{player.lastAt ? date.format(player.lastAt) : 'Joined ' + date.format(player.createdAt)}</p>
            </div>
            <span>{player.visits == null ? 'No visits recorded' : player.visits.toLocaleString() + (player.visits === 1 ? ' visit' : ' visits')}</span>
          </li>)}
        </ul>
        {next && <button type="button" className="life-secondary" disabled={busy} onClick={() => setPage({ cursor: next })}>
          {busy ? 'Loading…' : 'Load more players'}
        </button>}
      </section>
    </>
  );
}
