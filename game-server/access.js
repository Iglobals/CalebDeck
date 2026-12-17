// Only verified Firebase ID token claims reach this gate.
export function launchGate(sessions) {
  let live = false
  return {
    update(value) {
      live = value === true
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
