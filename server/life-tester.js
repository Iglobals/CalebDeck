import { pilotAccess } from '../game-server/tools/update-pilot.js';

const failure = (status, error) => ({ status, data: { error } });

// Only called after verifyAdmin. Never accept a claims map or an account role.
export async function manageLifeTester(auth, body, audit) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const operation = body?.operation;
  if (!['lookup', 'grant', 'remove'].includes(operation) ||
      email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return failure(400, 'Enter an existing CalebDeck account email.');
  }
  let user;
  try {
    user = await auth.getUserByEmail(email);
  } catch (error) {
    return error.code === 'auth/user-not-found'
      ? failure(404, 'No account found. Have the tester sign in to CalebDeck first.')
      : failure(503, 'Could not check Firebase access.');
  }
  const { uid, disabled, emailVerified } = user;
  const approved = user.customClaims?.calebLifePilot === true;
  const eligible = emailVerified === true && !disabled;
  const result = access => ({ status: 200, data: { uid, approved: access, eligible } });
  if (operation === 'lookup') return result(approved);
  if (uid !== body.uid) return failure(409, 'Account changed. Check the email again.');
  const grant = operation === 'grant';
  if (grant && !eligible) return failure(409, 'A verified, active account is required.');
  if (grant === approved) return result(approved);
  try {
    await audit(operation + '_requested', uid);
    await pilotAccess(auth, { uid, grant, apply: true, expectedEmail: email });
    await audit(operation + '_confirmed', uid);
    return result(grant);
  } catch {
    return failure(503, 'Could not confirm the change. Check the account and activity log before retrying.');
  }
}
