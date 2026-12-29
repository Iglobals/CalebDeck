import {test} from 'node:test'
import assert from 'node:assert/strict'
import {currentPilot} from './access.js'
import {pilotProfile} from './edge/profile.js'
import {parseArgs,pilotAccess} from './tools/pilot-access.mjs'

const uid='sample-user'
const args=['demo-caleb-life',uid,'grant']
test('pilot tooling requires one project, one UID, an explicit operation and exact write flag',()=>{
  assert.deepEqual(parseArgs(args),{projectId:args[0],uid,grant:true,apply:false})
  assert.equal(parseArgs([...args,'--apply']).apply,true)
  for(const bad of [[],[...args,'--all'],[...args,'--apply','extra'],[args[0],'','grant'],
    ['-',uid,'grant'],[args[0],'*','grant'],[args[0],uid,'admin']]){
    assert.throws(()=>parseArgs(bad),/Usage/)
  }
})

test('planning and repeats do not write, grant and removal keep unrelated claims',async()=>{
  const original={role:'STUDENT',campus:{verified:false}}
  let claims=original,writes=0
  const auth={
    async getUser(id){assert.equal(id,uid);return {customClaims:claims}},
    async setCustomUserClaims(id,data){assert.equal(id,uid);writes++;claims=data}
  }
  const grant=parseArgs([...args,'--apply'])
  const remove=parseArgs([args[0],uid,'remove','--apply'])
  await pilotAccess(auth,parseArgs(args))
  assert.equal(writes,0)
  await pilotAccess(auth,grant)
  await pilotAccess(auth,grant)
  await pilotAccess(auth,{...remove,apply:false})
  assert.deepEqual(claims,{...original,calebLifePilot:true})
  assert.equal(writes,1)
  await pilotAccess(auth,remove)
  await pilotAccess(auth,remove)
  assert.deepEqual(claims,original)
  assert.equal(writes,2)
})

test('disabled accounts and unconfirmed changes do not report a successful grant',async()=>{
  const grant=parseArgs([...args,'--apply'])
  await assert.rejects(pilotAccess({getUser:async()=>({disabled:true})},grant),/disabled/)
  const unchanged={getUser:async()=>({}),setCustomUserClaims:async()=>{}}
  await assert.rejects(pilotAccess(unchanged,grant),/Check the account/)
})

test('pilot connections require a current grant as well as a verified token with the claim',async()=>{
  const claims={uid,calebLifePilot:true}
  const auth={verifyIdToken:async()=>claims,getUser:async()=>({customClaims:{calebLifePilot:true}})}
  assert.equal(await currentPilot(auth,claims),true)
  assert.equal(await currentPilot({}, {uid}),false)
  for(const record of [{},{customClaims:{calebLifePilot:'true'}},{disabled:true,customClaims:{calebLifePilot:true}}]){
    auth.getUser=async()=>record
    assert.equal(await currentPilot(auth,claims),false)
    assert.equal((await pilotProfile(auth,{},'demo',{profile:{nickname:'Kemi',bed:2}})).status,403)
  }
})
