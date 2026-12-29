// Trusted operator only. Not part of the client or deployed room image.
import {initializeApp,deleteApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
import {pilotAccess} from './update-pilot.js'
export {pilotAccess}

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
