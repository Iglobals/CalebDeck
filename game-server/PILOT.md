# CalebLife staging and release plan

## Two-person presentation

1. Both participants sign in to CalebDeck once with their own i-CON accounts. Use separate devices and avoid duplicate tabs.
2. In [Admin → Caleb Life](https://admin.calebdeck.com/admin/caleb-life), keep **Public access** off. In **Testers**, fill the two email rows, select **Check accounts**, review who is eligible, then **Approve 2 testers**. Approvals are additive. Remove any previous approvals you no longer want. Existing sessions can remain for up to an hour.
3. Check for **Game room connected**. The page checks the room automatically and **Recheck** repeats the test without joining. This verifies the room and Firebase project configuration. Each player still needs an approved sign-in.
4. Use **Copy tester link**. Opening the link refreshes access for a signed-in student. A guest can sign in through i-CON. Anyone without approval still gets the public teaser after sign-in. The ordinary [student page](https://calebdeck.com/caleb-life) also works after signing out and back in.
5. Rehearse first in Safari on the presentation phone with Balanced graphics. Enter on both devices, finish onboarding, confirm **2 online** at Main Gate, move, exchange area chat and accept a friend request. Try Ayo together at New Cafeteria. Allow about 35 seconds for the guided walk from Main Gate. Reload one client and verify its profile returns. Re-establish friendship after leaving.
6. Use a separate signed-in non-tester to verify the teaser. Only proceed with the presentation if both test accounts can enter and see each other, controls feel responsive and other students remain excluded. Have a short recording of a successful rehearsal ready in case of venue connectivity problems.

Run `node game-server/checks/private-entry.cjs` from the repository root with Playwright installed. Set `CHROMIUM_PATH` to use a system browser. After a site build, set `SHOT_DIR` to an existing directory to verify the compiled mobile styles and capture the entry page.

## What counts as a playable campus

PRD §21.1, GDD Phases 0–1 and Technical Build Blueprint Gate 2 put the two-student meeting first. The current version uses a 3D campus and the existing CalebDeck i-CON and Firebase account flow. A successful local test is only part of the evidence.

| Requirement | How to check it | Still to verify |
| --- | --- | --- |
| Two players see one another move | `checks/meeting.cjs` opens two Chromium browsers, tracks the other avatar's visible name tag in Three.js, moves each joystick, exchanges area chat and checks departure. | Meet at Main Gate on two physical devices on different networks. Check motion and camera response on iPhone 13 in Safari and the in-app browser. |
| Returning student keeps an identity | The demo Auth and Firestore tests check separate profiles, nickname, bunk, outfit and decor, and reject non-testers while paused. | Test real i-CON login, return to campus, reload, leave and sign out. Confirm the university's eligibility rule. A verified email and a default student role alone do not establish enrolment. |
| Playable destinations and interaction | Check the Main Gate, David Hall, New Cafeteria and Multipurpose Hall, plus University Library and JUPEB Building. Run the movement, collision, chat and Ayo tests. | Walk together to New Cafeteria, sit at the table, play a friend, then rejoin after a network interruption. |

Keep public launch paused for this trial. Use a reviewed pilot-only room, its trusted WebSocket address on both builds and two explicitly approved testers. Verify another signed-in account still sees the teaser. Record device, browser, network, build and pass or failure for each step without recording tokens or student details.

Phase Two is incomplete. Friends and messages are session-only. CourseRooms, voice notes, image and document sharing and a second multiplayer game still need work. The camera album stays on the device and 8 AM Rush is solo.

## Launch control

Use the Caleb Life sidebar entry and open Public access at /admin/caleb-life. The switch writes a single public boolean called live to settings/calebLife. Missing or invalid values mean development. Only admins can write settings. Deploy the Firestore rules with this change and provision privileged roles through trusted administration. Check existing admin memberships before launch.

With the switch off, students see the teaser at /caleb-life. Approved testers can still play with a configured server. On a public-capable service, Launch publicly opens access to i-CON users (the Firebase custom token sign-in flow in this project). The Node room service must have permission to listen to this Firestore document in the same project as the site. A configured URL does not prove server health. Verify a tester can join before launching. If the listener reports a terminal error, restore Firestore access and restart the room process.

To roll back, confirm Pause public access. Verify that existing regular sessions disconnect, testers retain access, and the landing page, menus and student home show the preview again. If Firestore is unavailable, stop the room service at the host. Use separate projects for staging and production so their switches are independent.

## Staging setup

1. Use a separate CalebDeck staging deployment, Firebase project, authorized sign-in domain and test accounts. Use the existing CalebDeck onboarding flow. Confirm the identity and student eligibility policy with the university. Grant the boolean custom claim calebLifePilot only through trusted administration to approved test users, preserving other claims. Have users refresh sign-in after changes.
2. Run npm ci in game-server. Use Node 24, a managed service identity with minimal Firebase permissions to verify current users and revocations, and Application Default Credentials. Configure FIREBASE_PROJECT_ID, DECK_ORIGIN (the exact HTTPS staging origin without a trailing slash) and PORT. Run npm start from game-server with ../public/assets/caleb-life/world.js included in the deployed file tree. Health checks use GET /healthz.
3. Use a WebSocket-capable HTTPS service for the room process. Start with one always-on staging instance and set connection and origin rate limits at the ingress. Keep credentials out of Git, logs and browser builds. Restrict network access to the pilot. The room process accepts no guests. It checks Firebase tokens and pilot claims on connection. Tokens expire and are refreshed through the parent. Immediate mid-session bans still need a server disconnect mechanism.
4. Set the staging frontend build variable VITE_CALEB_LIFE_WS to the trusted wss endpoint ending in /room. Protect this variable against unreviewed changes because it receives a Firebase ID token. Run npm ci and npm run build in the repository root. The game loads on demand. Check that the assets under /assets/caleb-life/ resolve directly, including index.html, with the correct MIME types. Open /caleb-life in the staging app.
5. Check eligible sign-in, declined ineligible users, sign-out, token refresh, joining with a friend, room isolation, backgrounding, reconnects, two-device chat and withdrawal of access. Test both the iPhone 13 in-app browser and Safari, then lower-end Android phones on Wi-Fi and cellular. Test the switch in staging with a guest, student, pilot and admin. Confirm the game sign-in returns to /caleb-life. Confirm non-admin writes are denied and switching off blocks new non-pilot connections.

## What is measured

The local guest harness opened 1,000 synthetic sockets over roughly four seconds. Forty independent groups held 25 each. Clients sent synchronized direction changes with an input heartbeat every 150 ms. Two ten-second samples measured received application payload on loopback. The JSON version averaged 37,027 bytes/s/player and 19.6 updates/s. Binary averaged 5,360 bytes/s/player and 17.9 updates/s, with 95% of update gaps at or below 58.2 ms. Each full binary snapshot is 300 bytes. The simulation excludes TLS, web rendering, Firebase, login bursts, storage, chat, mobile network latency and sustained load. Updates per second are independent of graphics FPS. A thousand simultaneous players in one scene was not tested.

## Required before broad release

- Establish target devices, mobile data budgets, regional latency, peak concurrent sessions, expected login arrival rate and a hosting budget. Track frame time during motion, touch-to-first-frame, server tick time, queue pressure, reconnects, disconnects, authentication failures and payload bytes. Proposed minimums are 30 sustained FPS and 95th percentile input-to-first-motion below 100 ms on target phones. Verify in real devices and thermal soak tests.
- Keep simulation state in memory. Reuse Firestore for durable private profiles, avatar preferences, consent and progress, with server-controlled writes for rewards and eligibility. Do not write positions per frame. Scope all data to institution and owner. Keep wallet access separate. No game progression is saved by this build.
- Introduce a room directory and shared session leases such as managed Redis before adding replicas. Allocate friends to the same instance and use reconnect tickets, graceful draining and backoff with jitter. The current duplicate check is per process. Test 100, 500 and 1,000 real authenticated sessions at increasing arrival rates, then sustain expected peak for an hour, simulate a replica failure and verify recovery. Run on isolated staging with billing limits.
- Add mute, block, report, moderator review, privacy disclosures, retention controls, audit trails and incident response before enabling open student chat. Review dependencies, Firebase permissions and data flows independently. Test backup recovery and rollback.
- Improve campus fidelity from approved reference photos, test small interactive spots, interiors and activity timers with students, then add vehicles on a suitable road network. No vehicle system is included here.

## 8 AM Rush and student wardrobe

Deploy the matching client and room service together. The fourth appearance value (0–3) uses the two spare bits of the appearance byte. The live editor previews changes before saving, and Cancel preserves the current look. Three animated classmates are local scenery, excluded from presence counts. The sprint is solo. During a run other players continue to see your avatar at the starting location in their shared world. Scores and gold headphones are stored in the current browser, with no cash value, cloud sync, shared visibility or leaderboard.

For acceptance testing, enter Avatar, rotate and zoom, test the available combinations, cancel once and then save. Join from a second browser to confirm the outfit. Start 8 AM Rush. Change lanes, jump over stripes, lose all hearts, retry, finish all three runs and reopen Avatar. Check the headphones after reload and toggle them off. Verify gameplay in portrait and landscape on physical phones.

## People and public chat

Ship game-server/chat.js alongside server.js and deploy the room first. Its welcome packet enables Nearby on compatible clients. Area messages go to the same location in the same room. Nearby messages can cross a location boundary within 8 world metres. Both audiences are public. The server computes recipients and sender identity and limits chat to one message per 1.2 seconds per connection.

People searches other guests in the current room. Map previews a location once. Mute only hides messages in the receiving client until reconnect. Chat history is held in memory. Persistent blocks, reporting and moderation still need implementation before public launch.

For staging, join with two different accounts, mute and unmute, exchange messages, walk apart across a location boundary and verify both audiences. Confirm Nearby is disabled with a previous room build.

## Room friends and direct messages

Deploy friends.js alongside chat.js and server.js before the client. The roomFriends welcome flag enables requests. Use People to request, accept, decline, remove or block. A declined, cancelled or removed connection stays closed until reconnect. Block also filters both public audiences between the two connections. These controls do not hide avatar positions.

Accepted friends can message each other and invite each other to a location in the current room. The server routes DMs to the pair and computes the sender's location for each invite. The recipient chooses whether to travel. Messages pass through the room server and are not end-to-end encrypted. Messages, relationships and blocks are temporary. Reconnecting clears them. Durable account blocks, reporting and moderation are required before broad rollout.

Test with three connections. Check both directions of consent, invite from a second location, verify the third client receives no private packets, then block and verify public filtering and disconnect cleanup.

## Ayo at New Cafeteria

Deploy game-server/ayo.js with the room service and public/assets/caleb-life/ayo-ui.js with the game. The welcome flag ayoReady enables the table. Open Ayo directly or travel to New Cafeteria and select Play Ayo from the activity menu. The board uses the Oware Abapa variant, including mandatory feeding and no capture when sweeping a row. A repeated position or 240 moves settles remaining seeds to the players on whose sides they lie. Score 25 to win, or 24 each to draw.

Choose solo practice or invite a confirmed friend in the same room. The inviter takes the first turn. Invitations last 30 seconds, with a ten-second cooldown between sends. Closing the panel preserves the table. Each turn expires after two minutes. Leaving, disconnecting, blocking or removing the other player closes the table. Only completed games appear in recent results, up to five per connection. No currency, account ranking or permanent history is involved.

Check in staging with two connected friends and a bystander. Verify that only the invited player can accept, both players see their own row at the bottom, legal moves change after a turn, the bystander receives no table state, and leaving frees both players for another game.

## Walkable interiors

Ship the client and room service together. Include game-server/walking.js and preserve the relative paths to public/assets/caleb-life/{world,routes}.js in the server image. Serve rooms.js with the updated game assets. Restart the pilot room between sessions since connections and seat reservations are temporary.

From Campus, walk to each of the five destinations and check that manual movement cancels the route. At New Cafeteria, have two friends sit opposite each other through an Ayo invitation. Confirm a third player can watch the avatars without receiving private moves. At David Hall, check that two players can rest on separate bunks and that leaving releases the seats. The room is shared and has no permanent bed assignments.

## David Hall room assignments

This supersedes the shared room behaviour above. Ship game-server/hall.js with the service and the matching game, rooms, social, routes and style assets. Each campus instance has rooms 204 through 210 with four usable lower bunks per room. The server assigns a free bunk on join and releases it on disconnect. From inside David Hall, use My room to switch to a vacant bunk, change shared lighting or open room chat.

Test with three clients in one campus. Have two race for the same vacant bunk in another room. Confirm only one moves, that the other two can still chat locally, and that the winner no longer receives either area or nearby messages from their old room. Exit the building, return and verify the reservation. Disconnect and check the bunk becomes available. The campus roster, movement snapshots and assignments remain campus-wide. These rooms are social spaces with open registration, not private accommodation. Direct messages still follow the existing friend rules.

## Bunk decor

Deploy the updated hall.js and static game assets together. Inside David Hall, choose My room → Decorate my bunk. Changes preview locally until saved. Six fabrics and four shelf settings are cosmetic. The server accepts only codes 0–23 and applies a choice to the sender's current bunk.

The game server restores your preferred bunk and optional decor from your Firebase game profile. If the bunk is occupied, your decor moves to the assigned bed. Disconnect releases it. For older profiles, the browser can restore a local design until the first explicit save. The game applies each preview locally and only writes the selected combination when you press Save decor.

Verify with two guests that previews remain local, a saved design appears for the roommate and changing bunks clears the previous design. Reload while another guest occupies the preferred bunk to check fallback.

## Student phone and photo assignments

Ship work.js alongside server.js and phone.js alongside game.js. Use the same client and room service release. The new phone opens the inbox, campus tools, photo desk, wallet, album and backpack store. An assignment requires two indoor stops in order. The server checks the player's position, sequence and balance, pays 30 CalebCoins on completion and controls prices and ownership. It does not evaluate photo content. The last six small in-game images remain in browser memory. No camera permission or photo upload is required.

These are non-redeemable pilot rewards. Each new socket starts with zero coins and a navy backpack. The album, wallet, purchases and messages reset on reconnect. Do not promise durable goods or real value. Before any persistent economy, implement account storage, idempotent transactions and abuse limits.

Tap the coin balance at the top of campus to go straight to Wallet. Tap the phone beside the shortcut bar to see all apps. Tap or swipe up on the home indicator to leave an app, then repeat to put the phone away. The clock and battery reflect in-game time and energy.

To check the interface locally, start the disposable preview described below. With Playwright and Chromium available, run `node game-server/checks/phone.cjs` from the repository root. Set `CHROMIUM_PATH` to use a system browser or `SHOT_DIR` to save screenshots. The test creates a temporary player on loopback, checks portrait and landscape layouts, sends a chat message, completes a photography job, buys Clay and verifies both wallet entries.

Verify with two accounts. Accept a request through Phone → Inbox, read a message, and check the badge clears. Use Jobs to walk into New Cafeteria and the Library, taking a photo at each. Verify the album, buy Clay, check the wallet and confirm the other player sees the backpack without receiving balance or history.

### Campus camera

The camera button beside Help and the shortcut inside Phone → Album open the same viewfinder. Drag to turn, choose a pose and try the zoom and lighting controls. The outdoor sky follows your study day, with golden hour at 16:00 and blue hour at 18:00. Photo lighting and poses are local previews. Closing the camera restores your view without advancing the clock.

The shutter stores a local snapshot in the six-image session album. Select Download to keep a JPEG on your device. No camera permission, photo uploads or server rewards are involved in personal shots. The photographer assignment still uses Take photo at the two assigned locations. Both capture paths hide player name tags.

With the disposable server running, use `node game-server/checks/camera.cjs` with the same Playwright setup as the phone test. It checks portrait and landscape controls, photo export, a look saved across reload, a fresh album after reconnect and David Hall decoration. The separate Firebase emulator check exercises both room servers with two authenticated profiles and verifies isolation and restore on reconnect.

## Cloud Run pilot and launch check

Build from the repository root with Docker BuildKit and a reviewed commit.

```sh
docker build -f game-server/Dockerfile -t caleb-life-room:pilot .
```

Publish the image to your approved Artifact Registry repository. Use a separate staging service and project first. Cloud Run needs a billing-enabled project. Start with one service instance, a 3600-second request timeout, HTTP/1 WebSocket upgrades and an ingress concurrency limit above the pilot population. Allow headroom for the admin check. Multiple replicas cannot yet share room state. On Cloud Run, long-lived connections incur compute costs and clients reconnect at request timeout. A reconnect currently resets session progress.

Set FIREBASE_PROJECT_ID to the frontend's Firebase project, DECK_ORIGIN to the exact student origin and ADMIN_ORIGIN to the exact admin origin if separate. For production these site origins are https://calebdeck.com and https://admin.calebdeck.com. Never use a wildcard. Keep Cloud Run's injected PORT. Use a dedicated service identity with Firestore read and Firebase Auth user lookup for revocation checks. Avoid service account keys. The browser needs WebSocket ingress without a Cloud Run IAM login prompt. The game verifies Firebase tokens before room admission. Restrict traffic and set rate limits before inviting testers.

1. Confirm GET /healthz returns 204. GET /readyz should return 503 before the first Firestore setting snapshot, then 204 even while the game is paused. A terminal listener failure resets readiness. This is a startup check, not a continuous Firebase availability guarantee.
2. Configure VITE_CALEB_LIFE_WS on both student and admin builds to the trusted wss:// service host with path /room. Rebuild and redeploy both. Keep the live setting false.
3. Open Caleb Life in the admin dashboard and check the connection status. The probe sends no credentials and cannot join a room. It checks the current origin, protocol version, project and Firestore listener initialization. A separate admin origin permits only the probe. Launch repeats the check. Pause skips it. If the game server is unreachable while live, pause using Firestore and check the hosting service.
4. Confirm two approved pilot users on different devices can sign in, walk together, chat and play Ayo while regular users still see the teaser. Test revocation, reporting procedures and load before expanding access. Test pause and relaunch in staging. See the staging setup and broad release criteria above.

## Existing CalebDeck accounts and restricted deployment

Keep the same Firebase project as the connected CalebDeck build. Guests use the existing /api/auth/login flow, which resolves the i-CON identity and returns to /caleb-life. The iframe accepts a token only from its same-origin parent. The server verifies it with Firebase Admin and keys calebLifeProfiles/{uid} exclusively from the verified identity. First entry asks for a public nickname and a virtual David Hall bed preference. Other clients receive display names and temporary room identifiers. Do not copy email, real hostel, auth data or financial balances into game profiles. Treat nickname plus session number as a display label, never as authorization.

The game service now needs Firestore document get, listen, create and update permissions and Auth user lookup. No game profile reads or writes are required from client SDKs. Use a dedicated runtime identity and review IAM carefully since Admin SDK access bypasses Firestore rules. Profile edits use Phone → Settings. A preferred bed is only assigned if available. Choosing another bed in the room is temporary. Save look and Save decor persist optional look (four integer choices from 0 to 3) and decor (0 to 23) on the same game profile. A save writes only the game fields after validation, at most once per field every three seconds. Neither movement nor changing a preview writes to Firebase. The demo server only uses browser storage. Gold headphones remain device-local. Leaving destroys the iframe without signing out. Explicit sign-out requires confirmation and invokes CalebDeck logout. Session goods, chat and photos still reset on reconnect.

### Approve a tester or withdraw access

A trusted operator can update one existing Firebase user at a time. Confirm the approved tester's UID in the correct project. Use Node 24.2 or later and an authorized operator environment with Application Default Credentials and Firebase Auth user lookup and update permissions. The room service itself only needs Auth lookup. Do not grant it user update permission.

From `game-server`, run a dry run first. The commands below assume the operator has set the project and tester UID locally.

```sh
node tools/pilot-access.mjs "$PROJECT_ID" "$TESTER_UID" grant
node tools/pilot-access.mjs "$PROJECT_ID" "$TESTER_UID" grant --apply
```

Use `remove` in place of `grant` to withdraw access. Only `--apply` writes. The tool reads the current custom claims, changes only `calebLifePilot` and verifies the result. Serialize changes to a single account because Firebase replaces the entire claims map. This tool cannot create accounts or enable public launch.

After approval, sign back in to refresh the token. New pilot connections check the current account as well as the token, so removing approval blocks reconnects even with a cached token. This adds an Auth user lookup per pilot admission and on the experimental edge profile bridge. Existing connections can last until token expiry, up to an hour. Stop the restricted room if an immediate shutdown is necessary. Removing the tester claim does not revoke ordinary access when the campus is public.

### Local checks

For local integration tests, install the locked game-server dependencies, Java compatible with the installed Firebase CLI and the Auth and Firestore emulators. From game-server run

```sh
firebase emulators:exec --project demo-caleb-life --config firebase.test.json --only auth,firestore "node checks/pilot.mjs"
```

This uses a disposable demo project with loopback ports 9099, 8787 and 8791. The test creates fake identities and changes the emulator launch flag. Never point it at an actual project.

For the two-browser check, make Playwright with `routeWebSocket` support (1.48 or newer) and Chromium available. Set `CHROMIUM_PATH` for a system Chromium and optionally `SHOT_DIR` for screenshots. From `game-server` run

```sh
firebase emulators:exec --project demo-caleb-life --config firebase.test.json --only auth,firestore "node checks/pilot.mjs --browsers --full-room"
```

The browser test uses two separate demo Firebase accounts with the pilot claim. Playwright stands in for the signed-in parent page and HTTPS transport. It serves the unmodified game iframe and relays frames to the real local Node room. The test checks the two stored profiles. The separate full-room test uses sockets. Neither test measures hosted capacity or goes through the real i-CON sign-in page.

To run just the browser interactions without Firebase, start an empty `node checks/preview.mjs` and run `node checks/meeting.cjs` in another terminal with the same `PORT`.

### Deploying the restricted room

For Cloud Run, review the merged commit in a clean checkout. Confirm Cloud Run, Cloud Build and Artifact Registry APIs, billing, the regional Docker repository, build permissions and the runtime identity. The operator must have deploy, build, service-account use and ingress configuration permissions. The pilot requires a public TLS transport for browser WebSockets. Every player still needs a verified Firebase ID token and the calebLifePilot custom claim. The dedicated pilot service ignores the public switch and the admin check blocks public launch against it. Keep settings/calebLife.live false.

Set PROJECT_ID, REGION, REGISTRY, ROOM_IDENTITY, DECK_ORIGIN and ADMIN_ORIGIN in an authorized Cloud Shell. Run game-server/ship-pilot.sh to review the plan, then game-server/ship-pilot.sh --deploy only with deployment approval. The script uses the committed files at HEAD, builds a container and deploys only caleb-life-pilot. It does not create IAM roles, enable billing, change login providers, grant tester claims or modify Vercel. Apply the printed VITE_CALEB_LIFE_WS to the intended site and admin build environments and redeploy. Verify the admin check, two separate approved testers, a rejected non-tester and logout. To stop this pilot, remove its frontend endpoint and stop the dedicated service. The public pause switch alone does not disconnect approved testers.

## Voice notes after the multiplayer rehearsal

PRD §§7.4–7.5 and 21.2, GDD §9.5 and the technical storage plan put voice notes in Phase Two. They are not enabled. Establish persistent conversation membership, blocking and reporting before storing private audio.

* Start in one-to-one messages. Request microphone access only when recording. Cap recordings at 90 seconds. Support cancel, preview and explicit send. Show the sender, timestamp and duration with play, pause and replay. Plan for the same conversation outside the game.
* Use private Firebase Storage objects with server-validated file type, actual duration, size limits and per-account quotas. Store only message metadata and protected object references in the database. Check membership and blocks on upload and playback. Keep audio off the room WebSocket and avoid permanent public links.
* Confirm retention, deletion, moderation and cost limits before enabling uploads. Test iPhone Safari and Android playback, denied microphone permission, interrupted uploads, retries, oversize files and unrelated account rejection.

## Movement traffic and full-room checks

Run `node game-server/checks/traffic.mjs` from the repository root. It compares 60 seconds of simulated movement at 20 ticks per second with the previous full-room broadcast. Each of the 25 clients opts in to patches. The check reconstructs the roster and compares it to a full snapshot every tick. With 1, 5, 15 and 25 movers, the measured reductions in movement payload are 93.3%, 77.7%, 38.7% and 0% respectively. One minute of straight movement at 60 fps sends 300 input commands instead of 900. This excludes transport overhead, chat, sign-in and rendering. It does not measure phone frame rate, hosted capacity or billing.

Run the emulator command above with `node checks/pilot.mjs --full-room` inside the quotes for the 26-client check. It fills one room, checks movement and chat on all 25 sockets, then checks that the extra player is isolated. Use only the local demo project.

Deploy the server and static game assets together when possible. Older clients never request patches. Updated clients send deltas=1 with their appearance and accept legacy frames. New connections start with a full snapshot. Membership changes and periodic refreshes replace the roster, and a skipped update forces a full snapshot on the next send to that socket.

## Cloudflare tester-only room

One Durable Object runs the same room.js simulation as Node. There is a single 25-connection pilot room including pending handshakes. Additional connections get HTTP 429. This is unsuitable for a public launch. The room runs 50 ms ticks while occupied and stops ticking when empty. Active sockets prevent hibernation. A restart loses the room and players must reconnect.

Install root and game-server dependencies and put workerd 1.20250906.0 on PATH (or set WORKERD to its absolute path). From game-server run:

```sh
firebase emulators:exec --project demo-caleb-life --config firebase.test.json --only auth,firestore "bash checks/edge.sh"
```

The script uses loopback ports 8791–8793 and the existing demo emulator ports. LOCAL_BRIDGE only exists in the local Cap'n Proto test configuration. It runs the same pilotProfile verifier against emulators without contacting Vercel. The test times 20 direction changes up to the final receiver on 25 local sockets. This measures tick scheduling and transport on one machine, excluding browser rendering, Internet latency and hosted limits.

Hosted wiring for an approved test

* Keep the public launch flag off. The checked-in Wrangler defaults disable routing. Preserve the approved pilot endpoint, ENABLED=true, the existing ROOMS binding and the v1 Durable Object migration when updating the hosted Worker. Set DECK_ORIGIN=https://calebdeck.com for players and ADMIN_ORIGIN=https://admin.calebdeck.com for checks only. Never set LOCAL_BRIDGE in a deployment.
* The existing Vercel auth handler requires CALEB_LIFE_EDGE_PILOT=true for POST /api/auth/life-pilot on https://calebdeck.com. This route is disabled by default. It verifies the existing ID token with revocation checking and the calebLifePilot claim on entry and profile saves. It only reads or saves the caller's game preferences. No Firebase service account key belongs on Cloudflare. Do not log tokens. Limit handshake traffic before exposing the Worker.
* A hosted test needs an approved HTTPS route and a trusted wss:// endpoint ending in /room on the tester build. Deploy the matching site and Worker. The dashboard sends a credential-free check. The Worker asks GET /api/auth/life-pilot for the public Firebase project ID and reports its campus version and tester-only policy. No student profile is read. Older Workers reject the check, even if approved players can join. A site merge alone does not update Cloudflare. Do not use this room for public activation. Disabling the bridge blocks new admissions, while existing connections last until token expiry (at most an hour). End active pilot sessions separately if immediate shutdown is needed.

### Cafeteria Cup playtest

Start the disposable development server with `node game-server/checks/preview.mjs` and visit http://127.0.0.1:3000/ on the same machine. Only use this mode on loopback or an owner-only cloud preview. It uses the same room simulation with a browser-local demo nickname and bunk, with no production sign-in. Never deploy the development server to a public host.

Tap Ayo to walk to New Cafeteria. Beat Tomi (6 seeds), Kola (12) and Zainab (25) to earn 10, 20 and 30 CalebCoins. Each opponent pays once per session. Replays are free. Spend coins in Phone → Store. Session coins, purchases and Cup progress reset when disconnected. Friend matches retain the 25-seed rules and do not pay out.

### Dashboard tester access

Use Admin → Caleb Life → Testers. Enter one address per row or paste up to ten separated by commas, spaces or newlines. Check the exact email for each participant. Confirm only the eligible accounts you intend to approve. Clear form clears inputs and leaves existing approvals in place. Only active accounts with a verified email can receive access. A verified email alone does not confirm enrolment. Testers should sign out and back in after approval. Removing a tester blocks new private sessions, but an existing connection can last up to an hour.

The dashboard uses POST /api/auth/admin-life-tester with the existing verified admin session. The backend requires Auth lookup and update permissions and writes requests and confirmations to the admin activity log. If a request has no confirmation, check the account again before retrying. Serialize changes with any other custom claim writers. No changes to the public switch or game hosting are made here.

From game-server with both dependency trees installed, run the real API handler against disposable Firebase accounts using
```sh
npx -y firebase-tools@latest emulators:exec --project demo-caleb-life --config firebase.test.json --only auth,firestore "cd .. && node scripts/test-life-admin.mjs"
```
Run `npm run build`, `node scripts/test-admin-pwa.mjs` and `node game-server/checks/admin.cjs` from the repository root with Playwright and Chromium available for the isolated UI test.

### Player activity and privacy

The admin-only POST /api/auth/admin-life handler uses the same verified, allowlisted admin checks as tester approval. It pages through dashboard grant records and checks the current Firebase Auth claim before listing an address. It does not enumerate all CalebDeck accounts. A direct claim set outside the dashboard may be absent. Check an exact email to verify or remove that access. The roster refreshes on approval, removal and manual refresh. Profile details are limited to the game nickname and timestamps. No messages, bed assignment or movement history are returned.

A visit is an authenticated campus open, including first-time setup, grouped into 30-minute windows per account and reset at Lagos midnight. The Cloudflare pilot records these on verified profile loads in the existing Vercel bridge. The Node alternative records authorized entries. These are not simultaneous player counts. The data excludes public page views, failed auth, edits and dashboard checks. Private Firestore documents at calebLifeActivity/{uid} hold the running count, last counted open and a bounded seven-day list. The dashboard counts distinct accounts today and over the last seven and thirty Lagos calendar days. Older game profiles can have no activity history. Tracking starts at deployment. No historic data is backfilled.

The existing Cloudflare PR #73 connection check remains compatible. Deploy the site and API together. No new Worker build, public launch, new project, or client Firestore permissions are needed. Confirm the API service identity can read profiles, audit records and account status and can read/write the activity collection. Rehearse real sign-ins before presenting. Review the data retention and deletion policy before a wider launch.

### Shared campus v2

The main gate is now the spawn point. The client, Node room and Cloudflare
Worker must come from the same revision. The welcome packet includes
`campus: 2`. Before promoting the site, deploy the reviewed room bundle,
reconnect pilot clients and confirm the v2 greeting. A v2 client displays
an update notice on a v1 room. Roll back the room and site together.
Keep the public launch flag unchanged.

* **Map** opens the live route map. Pan, zoom, tap a pin or use the place
  picker. Names controls both map labels and floating markers. Directions
  draws a trail. Walk here and Walk inside use the authoritative room.
* **Campus** provides direct entry walks to University Library, David Hall,
  New Cafeteria, Multipurpose Hall and JUPEB. The teaching room uses JUPEB.
  The other locations currently have exterior approaches. Only the server
  can allocate Ayo and bunk seats.
* **Avatar** stores four base appearance choices plus seven optional face
  and build presets. Existing four-value profiles still load. Room entry and
  edits synchronize the extra choices outside the 12-byte movement stream.
* **Phone → Settings → Graphics** switches between Balanced and Cinematic.
  Balanced is the touch default. Check Blue hour in Camera to see the lamps
  and the optional half-resolution planar reflection and bloom pass.
  Compare sustained frame times and temperature on a physical phone.

The source is the student walkthrough in *Caleb Life Campus World Specification
v1.0*. Preserve the CL001–CL032 IDs in `public/assets/caleb-life/tour-map.js`.
The road nodes and facades use relative scene units. The two cafeterias share
CL023. The sports grounds and ATM have their own approaches. CL030 stays in
the picker without a route until Praise Hall is located. Refine the hostel
names and order, library turns, road dimensions, sports layout, chapel and
facades as visual references arrive.

Run `npm test` in game-server. From the repository root start
`node game-server/checks/preview.mjs` then run
`node game-server/checks/tour.cjs` and `node game-server/checks/meeting.cjs`
with Playwright and Chromium installed. Use a fresh disposable room per test.
Set CHROMIUM_PATH if using a system browser. SHOT_DIR optionally saves images.
