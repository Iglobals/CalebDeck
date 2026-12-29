// Trusted operator only. Not part of the client or deployed room image.
import {initializeApp,deleteApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
import {isDeepStrictEqual} from 'node:util'

export function parseArgs(args){
  const [projectId,uid,action,flag]=args
  if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId??'')||
     !/^[A-Za-z0-9_-]{1,128}$/.test(uid??'')||
     !['grant','remove'].includes(action)||
     !(args.length===3||args.length===4&&flag==='--apply')){
    throw Error('Usage: node tools/pilot-access.mjs PROJECT_ID FIREBASE_UID grant|remove [--apply]')
  }
  return {projectId,uid,grant:action==='grant',apply:flag==='--apply'}
}

export async function pilotAccess(auth,{uid,grant,apply}){
  if(typeof grant!=='boolean'||typeof apply!=='boolean')throw Error('Invalid pilot operation')
  const user=await auth.getUser(uid)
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

async function main(){
  const options=parseArgs(process.argv.slice(2))
  const app=initializeApp({projectId:options.projectId})
  try{
    const result=await pilotAccess(getAuth(app),options)
    console.log(options.projectId,options.apply?'Apply':'Dry run',result)
  }finally{await deleteApp(app)}
}
if(import.meta.main)main().catch(error=>{
  console.error(error.code??error.message)
  process.exitCode=1
})
