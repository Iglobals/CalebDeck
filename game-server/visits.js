// Lagos is UTC+1 year round. Store one bounded activity record per account.
// Count authenticated campus opens, including setup. Other profile operations
// and room checks never call this function.
const dayMs = 86400000
export const lagosDay = ms => Math.floor((ms + 3600000) / dayMs)

export function nextVisit(previous, now) {
  const day = lagosDay(now)
  if (previous && (now <= previous.lastAt ||
      (previous.lastDay === day && now - previous.lastAt < 30 * 60000))) return null
  const days = (previous?.days ?? []).filter(d => d > day - 7 && d < day)
  return {lastAt: now, lastDay: day, visits: (previous?.visits ?? 0) + 1, days: [...days, day]}
}

export async function recordVisit(db, uid, now = Date.now()) {
  const ref = db.collection('calebLifeActivity').doc(uid)
  try {
    await db.runTransaction(async tx => {
      const next = nextVisit((await tx.get(ref)).data(), now)
      if (next) tx.set(ref, next)
    }, {maxAttempts: 2})
  } catch {
    // Metrics must never deny access or expose player identity in logs.
    console.warn('Caleb Life visit count unavailable')
  }
}
