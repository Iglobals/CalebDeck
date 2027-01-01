import { AggregateField, FieldPath } from 'firebase-admin/firestore';
import { lagosDay } from '../game-server/visits.js';

const count = async query => (await query.count().get()).data().count;
const pageSize = 25;

async function overview(db) {
  const today = lagosDay(Date.now());
  const activity = db.collection('calebLifeActivity');
  const week = Array.from({ length: 7 }, (_, i) => today - 6 + i);
  const [profiles, totals, weekly, monthly, daily] = await Promise.all([
    count(db.collection('calebLifeProfiles')),
    activity.aggregate({ visits: AggregateField.sum('visits') }).get(),
    count(activity.where('lastDay', '>=', today - 6)),
    count(activity.where('lastDay', '>=', today - 29)),
    Promise.all(week.map(day => count(activity.where('days', 'array-contains', day)))),
  ]);
  return { profiles, visits: totals.data().visits, weekly, monthly, daily, today };
}

async function page(query, cursor, size) {
  const ordered = query.orderBy(FieldPath.documentId());
  const result = await (cursor ? ordered.startAfter(cursor) : ordered).limit(size + 1).get();
  const docs = result.docs.slice(0, size);
  return { docs, next: result.size > size ? docs[size - 1].id : null };
}

// Read only the display name, never the rest of a profile, email or messages.
async function players(db, cursor) {
  const { docs, next } = await page(db.collection('calebLifeProfiles').select('nickname'), cursor, pageSize);
  const refs = docs.map(doc => db.collection('calebLifeActivity').doc(doc.id));
  const visits = refs.length ? await db.getAll(...refs) : [];
  return {
    next,
    players: docs.map((doc, i) => ({
      nickname: doc.get('nickname') || 'Unnamed player',
      visits: visits[i].get('visits') ?? null,
      lastAt: visits[i].get('lastAt') ?? null,
      createdAt: doc.createTime.toMillis(),
    })),
  };
}

// Existing dashboard grants predate this page. Use the bounded audit query
// to identify candidates and Firebase Auth for the current approval. Never
// scan the CalebDeck user directory or treat a stale log as permission.
async function testers(auth, db, cursor) {
  const query = db.collection('admin_activity_logs')
    .where('action', 'in', ['LIFE_TESTER_GRANT_REQUESTED', 'LIFE_TESTER_GRANT_CONFIRMED'])
    .select('target');
  const { docs, next } = await page(query, cursor, 100);
  const uids = [...new Set(docs.map(d => d.get('target')).filter(uid =>
    typeof uid === 'string' && uid.length > 0 && uid.length <= 128 && !uid.includes('/')))];
  const { users } = uids.length ? await auth.getUsers(uids.map(uid => ({ uid }))) : { users: [] };
  const approved = users.filter(user => user.customClaims?.calebLifePilot === true && user.email);
  if (!approved.length) return { next, testers: [] };
  const [profiles, visits] = await Promise.all([
    db.getAll(...approved.map(user => db.collection('calebLifeProfiles').doc(user.uid)), { fieldMask: ['nickname'] }),
    db.getAll(...approved.map(user => db.collection('calebLifeActivity').doc(user.uid)), { fieldMask: ['lastAt'] }),
  ]);
  return {
    next,
    testers: approved.map((user, i) => ({
      uid: user.uid, email: user.email, eligible: user.emailVerified && !user.disabled,
      nickname: profiles[i].get('nickname') ?? null,
      lastAt: visits[i].get('lastAt') ?? null,
    })),
  };
}

export async function lifeAdmin(auth, db, body) {
  const { view, cursor } = body ?? {};
  if (cursor != null && (typeof cursor !== 'string' || !cursor || cursor.length > 128 || cursor.includes('/'))) return null;
  if (view === 'overview') return overview(db);
  if (view === 'players') return players(db, cursor);
  if (view === 'testers') return testers(auth, db, cursor);
  return null;
}
