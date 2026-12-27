# First-party Firebase authentication helper rollout

## Why

The direct Google sign-in on `/admin/login` opens the Firebase Hosting helper at `calebdeck-1f4bc.firebaseapp.com/__/auth/handler`. On the affected mobile network this host does not load, although CalebDeck and Google do. This is not the separate ICA customer sign-in (which uses a server-side Google OAuth redirect). A transparent first-party rewrite avoids the browser needing to reach Firebase Hosting directly for the popup/iframe helper.

The approach follows [Firebase's reverse-proxy option](https://firebase.google.com/docs/auth/web/redirect-best-practices) and [Vercel external rewrites](https://vercel.com/docs/routing/rewrites). It does not proxy Google OAuth itself or Firebase's authentication/token APIs.

## Stage 1: deploy routing only

The existing build variable `VITE_FIREBASE_AUTH_DOMAIN` stays unchanged. The new routes must be tested on a Vercel preview and on the production domain before activating the custom auth domain. No OAuth credentials, API keys, admin allowlists, authentication providers or Firebase rules need to change.

- `/__/auth/handler` and `/__/auth/iframe` must be actual Firebase helper HTML (no CalebDeck SPA HTML and no 3xx to firebaseapp.com).
- `/__/auth/handler.js`, `/__/auth/iframe.js`, and `/__/auth/experiments.js` must return JavaScript, not the SPA.
- The auth iframe should have `X-Frame-Options: SAMEORIGIN`, not DENY; `/admin/login` and other application pages must still have DENY. No caching of auth helper responses.
- Verify `/__/firebase/init.json` matches the upstream response (the project's existing Firebase Hosting endpoint currently returns 404; this popup flow does not depend on that optional configuration file). Do not fake initialization configuration.
- Verify external rewrite preserves the method and query string; never publish OAuth URLs containing a state, credential, code, token, or account identifier. Do not paste secrets into logs.
- Test the same public paths on an affected Glo connection: they should load while remaining under calebdeck.com. A proxy cannot fix a separate block of Google or Firebase authentication/token APIs.

## Stage 2: configure and activate

1. In Firebase Console, select project `calebdeck-1f4bc` > Authentication > Settings > Authorized domains. Verify `calebdeck.com` is present. Keep existing authorized domains. In Google Cloud Console for the same Firebase project, identify the exact Web OAuth client currently configured for Firebase Google sign-in.
2. Add the exact OAuth authorized redirect URI `https://calebdeck.com/__/auth/handler` on that client, retaining the original Firebase redirect URI. Do not rotate credentials, disable the provider, or relax Firebase admin role checks. If the OAuth configuration uses authorized JavaScript origins, verify `https://calebdeck.com` is included.
3. After stage 1 is verified, set Vercel production `VITE_FIREBASE_AUTH_DOMAIN=calebdeck.com` (hostname only) and rebuild/redeploy. Do not change the Firebase project ID or public API key. For a full preview login on a preview hostname, configure its exact Firebase domain and OAuth redirect URI first; otherwise preview testing is limited to helper transport. Existing www redirects to apex; recheck that after deployment.
4. In a fresh browser session, use the same authorized test admin account over Wi-Fi, then Glo on the affected device. Confirm the first helper URL is on calebdeck.com, Google account selection completes, then the popup closes and admin allowlist verification succeeds. Check that an unallowlisted account is still denied. Verify existing CalebNet and rider Google sign-in in a test account, and the ordinary i-CON and email/password flows remain unchanged.
5. If login still fails, capture only the first failing host/path and Firebase error code (never account identifiers or credentials). An unreachable identitytoolkit.googleapis.com or securetoken.googleapis.com would be a separate network problem.
6. Rollback: restore the prior `VITE_FIREBASE_AUTH_DOMAIN` and rebuild; the routing-only change can remain or be reverted independently. Existing Google redirect URI must be retained for rollback.

Local route regression test: `node scripts/test-firebase-auth-proxy.mjs`. This validates route/headers configuration, not real Vercel edge behavior, Google account authorization, or a mobile-carrier test.
