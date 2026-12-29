import {isDeepStrictEqual} from 'node:util'

export async function pilotAccess(auth,{uid,grant,apply,expectedEmail}){
  if(typeof grant!=='boolean'||typeof apply!=='boolean')throw Error('Invalid pilot operation')
  const user=await auth.getUser(uid)
  if(expectedEmail && (user.email?.toLowerCase()!==expectedEmail || (grant && !user.emailVerified)))throw Error('Account changed')
  if(grant&&user.disabled)throw Error('Cannot grant access to a disabled account')
  const current=user.customClaims??{}
  const next={...current}
  if(grant)next.calebLifePilot=true
  else delete next.calebLifePilot
  if(isDeepStrictEqual(current,next))return 'No change needed'
  if(!apply)return grant?'Would grant pilot access':'Would remove pilot access'
  // Admin SDK replaces the complete claims map. Never clear unrelated roles.
  await auth.setCustomUserClaims(uid,next)
  const saved=await auth.getUser(uid)
  if(!isDeepStrictEqual(saved.customClaims??{},next))throw Error('Check the account before retrying')
  return grant?'Pilot access granted':'Pilot access removed'
}
