// Run only against local Firebase emulators with an isolated demo project.
import {initializeApp,deleteApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
import {getFirestore} from 'firebase-admin/firestore'
import WebSocket from 'ws'
import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {roster} from '../../public/assets/caleb-life/network.js'
import {randomUUID} from 'node:crypto'

const projectId='demo-caleb-life'
const origin='https://campus.example'
const env={FIREBASE_PROJECT_ID:projectId,DECK_ORIGIN:origin,ADMIN_ORIGIN:'https://admin.example',HOST:'127.0.0.1',PORT:'8791',
 FIRESTORE_EMULATOR_HOST:'127.0.0.1:8787',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099'}
Object.assign(process.env,env)
const app=initializeApp({projectId})
const auth=getAuth(app),db=getFirestore(app)
const setting=db.doc('settings/calebLife')
const sockets=[]
let server
async function until(f,label){
 for(let i=0;i<150;i++){
   const result=await f()
   if(result)return result
   await delay(80)
 }
 throw Error('Timeout waiting for '+label)
}
async function identity(pilot){
 const uid=randomUUID()
 await auth.createUser({uid})
 if(pilot)await auth.setCustomUserClaims(uid,{calebLifePilot:true})
 const token=await auth.createCustomToken(uid)
 const r=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,returnSecureToken:true})})
 assert.equal(r.status,200)
 return {uid,token:(await r.json()).idToken}
}
function open(account,site=origin){
 const ws=new WebSocket('ws://127.0.0.1:8791/room',{origin:site})
 sockets.push(ws)
 ws.packets=[]
 const decode=roster()
 ws.on('open',()=>ws.send(account.token))
 ws.on('message',(b,binary)=>{
   if(binary)ws.players=decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))
   else ws.packets.push(JSON.parse(b))
 })
 ws.on('close',code=>ws.code=code)
 ws.post=m=>ws.send(JSON.stringify(m))
 ws.wait=key=>until(()=>ws.packets.find(m=>m[key]),key)
 return ws
}
try{
 await setting.set({live:false})
 server=spawn(process.execPath,['server.js'],{cwd:new URL('../',import.meta.url),stdio:'inherit'})
 await until(async()=>{try{return (await fetch('http://127.0.0.1:8791/readyz')).ok}catch{return false}},'ready')
 const pilot=await identity(true),other=await identity(true),student=await identity(false)
 for(const blocked of [open(student),open(pilot,env.ADMIN_ORIGIN)])assert.equal(await until(()=>blocked.code,'rejected'),4003)
 const a=open(pilot)
 await a.wait('onboarding')
 a.post({profile:{nickname:'admin',bed:1}})
 await a.wait('profileError')
 a.post({profile:{nickname:'Kemi',bed:1,uid:student.uid,role:'admin'}})
 const first=await a.wait('id')
 assert.deepEqual((await db.doc('calebLifeProfiles/'+pilot.uid).get()).data(),{nickname:'Kemi',bed:1})
 const b=open(other)
 await b.wait('onboarding')
 b.post({profile:{nickname:'Tolu',bed:1}})
 const second=await b.wait('id')
 b.post({deltas:1})
 const hall=(await b.wait('hall')).hall
 assert.equal(hall.beds[1],first.id)
 assert.notEqual(hall.beds.indexOf(second.id),1)
 await until(()=>a.players?.length===2,'presence')
 a.post({chat:'Library?'})
 assert.equal((await b.wait('chat')).chat,'Library?')
 a.post({walk:6})
 await until(()=>b.players?.some(p=>p.id===first.id&&p.move),'movement')
 a.post({profile:{nickname:'Kemi22',bed:12}})
 await a.wait('profileSaved')
 await until(()=>b.packets.some(p=>p.names?.[first.id]==='Kemi22'),'name update')
 assert(!JSON.stringify(b.packets).includes(pilot.uid))
 a.close()
 await until(()=>a.code,'leave')
 const back=open(pilot)
 assert.deepEqual((await back.wait('id')).profile,{nickname:'Kemi22',bed:12})
 await setting.set({live:true})
 await delay(400)
 const live=open(student)
 await live.wait('onboarding')
 live.post({profile:{nickname:'Jay',bed:4}})
 await live.wait('id')
 await setting.set({live:false})
 assert.equal(await until(()=>live.code,'pause'),4004)
 assert.equal(back.readyState,1)
 if(process.argv.includes('--full-room')){
   async function join(index){
     const peer=open(await identity(true))
     await peer.wait('onboarding')
     peer.post({profile:{nickname:'Test'+index,bed:index}})
     await peer.wait('id')
     peer.post({deltas:1})
     return peer
   }
   const peers=[b,back,...await Promise.all(Array.from({length:23},(_,i)=>join(i)))]
   await until(()=>peers.every(p=>p.players?.length===25),'full room')
   const next=await join(23)
   await until(()=>next.players?.length===1,'overflow room')
   const before=b.players.find(p=>p.id===second.id).z
   b.post({x:0,z:-1})
   await until(()=>peers.every(p=>p.players.some(v=>v.id===second.id&&v.z<before)),'movement on all clients')
   b.post({x:0,z:0})
   b.post({chat:'Room check'})
   await until(()=>peers.every(p=>p.packets.some(m=>m.chat==='Room check')),'room chat')
   await delay(250)
   assert.equal(next.players.length,1)
   assert(!next.packets.some(m=>m.chat==='Room check'))
   console.log('PASS: 25 connected peers received movement and chat, player 26 isolated')
 }
 console.log('PASS: pilot access, profile privacy, shared movement/chat, reconnect, launch and pause')
}finally{
 for(const ws of sockets)ws.terminate()
 server?.kill()
 await deleteApp(app)
}
