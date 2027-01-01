import {test} from 'node:test'
import assert from 'node:assert/strict'
import {pilotProfile} from './edge/profile.js'
import {nextVisit,lagosDay,recordVisit} from './visits.js'

test('authenticated visits group reconnects, respect Lagos midnight and keep only seven daily buckets',()=>{
 const start=Date.parse('2026-03-05T22:59:00Z')
 const first=nextVisit(undefined,start)
 assert.equal(first.visits,1)
 assert.equal(nextVisit(first,start),null)
 assert.equal(nextVisit(first,start-1),null)
 assert.equal(nextVisit(first,start+59000),null)
 const midnight=nextVisit(first,start+60000)
 assert.equal(midnight.visits,2)
 assert.deepEqual(midnight.days,[lagosDay(start),lagosDay(start)+1])
 assert.equal(nextVisit(midnight,midnight.lastAt+1799999),null)
 const later=nextVisit(midnight,midnight.lastAt+1800000)
 assert.deepEqual(later.days,midnight.days)
 assert.equal(later.visits,3)
 const week=nextVisit(later,later.lastAt+6*86400000)
 assert.deepEqual(week.days,[midnight.lastDay,midnight.lastDay+6])
})
test('metrics failure never denies entry',async()=>{
 const db={collection:()=>({doc:()=>({})}),runTransaction:async()=>{throw Error()}}
 await recordVisit(db,'demo')
})

test('a slow activity write cannot hold up profile access until room timeout', {timeout:3000}, async()=>{
 const uid='player'
 const auth={
   verifyIdToken:async()=>({uid,calebLifePilot:true,exp:123}),
   getUser:async()=>({customClaims:{calebLifePilot:true}})
 }
 const db={
   collection:()=>({doc:()=>({get:async()=>({data:()=>({nickname:'Tobi',bed:1})})})}),
   runTransaction:()=>new Promise(()=>{})
 }
 const result=await pilotProfile(auth,db,'demo',{})
 assert.equal(result.status,200)
 assert.equal(result.data.profile.nickname,'Tobi')
})
