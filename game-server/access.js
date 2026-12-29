// A previously issued ID token can keep its old claims for up to an hour.
// Check current tester access before accepting that token for a new session.
export async function currentPilot(auth,claims){
  if(claims.calebLifePilot!==true)return false
  const user=await auth.getUser(claims.uid)
  return !user.disabled&&user.customClaims?.calebLifePilot===true
}

// Only verified Firebase ID token claims reach this gate.
export function launchGate(sessions,pilotOnly=false) {
  let live = false, ready = false
  return {
    get ready() { return ready },
    unavailable() {
      this.update(false)
      ready = false
    },
    update(value) {
      ready = true
      live = !pilotOnly && value === true
      if (!live) {
        for (const client of sessions.values()) {
          if (!client.pilot) client.close(4004, 'Campus paused')
        }
      }
    },
    allows(claims) {
      return claims.calebLifePilot === true ||
        (live && claims.firebase?.sign_in_provider === 'custom')
    }
  }
}
