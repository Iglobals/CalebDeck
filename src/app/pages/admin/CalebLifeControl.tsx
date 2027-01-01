import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Check, Copy, Globe, LockKeyhole, RefreshCw, TriangleAlert } from 'lucide-react';
import { isAdminHost } from '../../../config/adminHost';
import { changeLaunch, checkCampus, configured, useCalebLife } from '../../../hooks/useCalebLife';
import { LifeTesters } from './LifeTesters';
import { LifeActivity } from './LifeActivity';
import './life-admin.css';

const sections = ['Testers', 'Players & visits', 'Public access'] as const;
type Room = 'checking' | 'private' | 'public' | 'failed';

export function CalebLifeControl() {
  const { enabled, loading, failed } = useCalebLife();
  const [section, setSection] = useState<typeof sections[number]>('Testers');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [room, setRoom] = useState<Room>('checking');
  const [attempt, setAttempt] = useState(0);
  const [detail, setDetail] = useState('');
  const [copied, setCopied] = useState('');
  const studentPage = (isAdminHost() ? 'https://calebdeck.com' : window.location.origin) + '/caleb-life';
  const testLink = studentPage + '?pilot=1';
  const privateMode = !loading && !failed && !enabled;
  const connected = room === 'private' || room === 'public';

  useEffect(() => {
    let active = true;
    setRoom('checking');
    setDetail('');
    checkCampus().then(restricted => {
      if (active) setRoom(restricted ? 'private' : 'public');
    }).catch(reason => {
      if (!active) return;
      setRoom('failed');
      setDetail(reason instanceof Error ? reason.message : 'Check the room configuration.');
    });
    return () => { active = false; };
  }, [attempt]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(testLink);
      setCopied('Copied. Each tester must sign in with their approved account.');
    } catch {
      setCopied('Copy this link manually — ' + testLink);
    }
  }

  async function toggle() {
    if (!window.confirm(enabled
      ? 'Pause public access? Only approved testers will be able to play.'
      : 'Open Caleb Life to everyone signed in with i-CON? This is a public launch.')) return;
    setSaving(true);
    setError('');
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
    <div className="life-admin">
      <section className="life-status" aria-label="Campus availability">
        <div className="life-row">
          <span className="life-icon">{failed || loading ? <TriangleAlert /> : enabled ? <Globe /> : <LockKeyhole />}</span>
          <div className="life-grow">
            <h2>{failed ? 'Access unknown' : loading ? 'Checking access…' : enabled ? 'Public access on' : 'Private testing'}</h2>
            <p>{failed ? 'The launch setting could not be read. Reload this page.' : loading ? 'Reading the launch setting…' :
              enabled ? (room === 'private' ? 'This room only accepts testers. Pause public access to restore the student preview.' :
              'Public launch is enabled for i-CON users.') :
              'Only approved testers can play. Everyone else sees “In development”.'}</p>
          </div>
        </div>
        <div className="life-connection">
          <span role="status" className={connected ? 'life-ok' : room === 'failed' ? 'life-warning' : ''}>
            <span className="life-dot" />{connected ? 'Game room connected' :
              room === 'checking' ? 'Checking the game room…' : 'Room connection unconfirmed'}
          </span>
          <button type="button" className="life-link" disabled={room === 'checking'} onClick={() => setAttempt(n => n + 1)}>
            <RefreshCw size={14} /> {room === 'failed' ? 'Retry' : 'Recheck'}
          </button>
        </div>
        {room === 'failed' && <div role="alert">
          <p>You can still approve testers. Check the connection again before your demo.</p>
          <details><summary>Technical details</summary>{detail}</details>
        </div>}
      </section>

      <nav className="life-tabs" aria-label="Caleb Life sections">
        {sections.map(label => <button key={label} type="button" aria-pressed={section === label}
          onClick={() => setSection(label)}>{label}</button>)}
      </nav>

      {/* Keep pending addresses and individual results when reviewing other sections. */}
      <div hidden={section !== 'Testers'}>
        <LifeTesters>
          {configured && privateMode && (
            <div className="life-invite">
              <button type="button" className="life-secondary" onClick={copyLink}>
                {copied.startsWith('Copied') ? <Check size={16} /> : <Copy size={16} />} Copy tester link
              </button>
              <p role="status">{copied || 'Share after approval. The link alone does not grant access.'}</p>
            </div>
          )}
        </LifeTesters>
      </div>
      {section === 'Players & visits' && <LifeActivity />}
      {section === 'Public access' && (
        <section className="life-card">
          <h2>Public launch</h2>
          <p>{enabled ? 'Pausing returns students to the preview. Approved testers keep their access.' :
            room === 'private' ? 'This game room only accepts approved testers. Public launch is unavailable.' :
            'Leave this off for private tests. Turning it on opens the game to all i-CON users.'}</p>
          <button type="button" role="switch" aria-checked={enabled} aria-label="Public launch"
            disabled={loading || failed || saving || (!enabled && room !== 'public')}
            onClick={toggle} className="life-primary">
            {saving ? 'Saving…' : enabled ? 'Pause public access' : 'Launch publicly'}
          </button>
          {error && <p role="alert">{error}</p>}
        </section>
      )}
      <a className="life-link" href={studentPage} target="_blank" rel="noopener noreferrer">
        Student page <ArrowUpRight size={16} />
      </a>
    </div>
  );
}
