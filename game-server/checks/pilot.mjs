// Run only against local Firebase emulators with an isolated demo project.
import {initializeApp,deleteApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
import {getFirestore} from 'firebase-admin/firestore'
import WebSocket from 'ws'
import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {roster} from '../../public/assets/caleb-life/network.js'
import http from 'node:http'
import {pilotProfile} from '../edge/profile.js'
import {pilotAccess} from '../tools/pilot-access.mjs'
import {performance} from 'node:perf_hooks'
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
const edge=process.argv.includes('--edge')
let server,bridge
async function until(f,label,tries=150){
 for(let i=0;i<tries;i++){
   const result=await f()
   if(result)return result
   await delay(80)
 }
 throw Error('Timeout waiting for '+label)
}
async function identity(pilot){
 const uid=randomUUID()
 await auth.createUser({uid})
 if(pilot)await pilotAccess(auth,{uid,grant:true,apply:true})
 const token=await auth.createCustomToken(uid)
 const r=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=demo',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,returnSecureToken:true})})
 assert.equal(r.status,200)
 return {uid,token:(await r.json()).idToken}
}
function open(account,site=origin){
 const ws=new WebSocket(edge?'ws://127.0.0.1:8792/room':'ws://127.0.0.1:8791/room',{origin:site})
 sockets.push(ws)
 ws.packets=[]
 const decode=roster()
 ws.on('open',()=>ws.send(account.token))
 ws.on('message',(b,binary)=>{
   if(binary){
     ws.players=decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))
     ws.measure?.(ws.players)
   }
   else ws.packets.push(JSON.parse(b))
 })
 ws.on('close',code=>ws.code=code)
 ws.post=m=>ws.send(JSON.stringify(m))
 ws.wait=key=>until(()=>ws.packets.find(m=>m[key]),key)
 return ws
}
try{
 await setting.set({live:false})
 if(edge){
   bridge=http.createServer(async(req,res)=>{
     try{
       assert.equal(req.url,'/api/auth/life-pilot')
       if(req.method==='GET'){
         assert.equal(req.headers.authorization,undefined)
         res.writeHead(200).end(JSON.stringify({project:projectId}))
         return
       }
       let body=''
       for await(const chunk of req)body+=chunk
       const result=await pilotProfile(auth,db,req.headers.authorization.slice(7),JSON.parse(body))
       res.writeHead(result.status).end(JSON.stringify(result.data??{}))
     }catch(e){console.error(e.name,e.code);res.writeHead(500).end()}
   })
   await new Promise(resolve=>bridge.listen(8793,'127.0.0.1',resolve))
   assert.equal((await fetch('http://127.0.0.1:8792/room')).status,426)
 }else{
   server=spawn(process.execPath,['server.js'],{cwd:new URL('../',import.meta.url),stdio:'inherit'})
   await until(async()=>{try{return (await fetch('http://127.0.0.1:8791/readyz')).ok}catch{return false}},'ready')
 }
 for(const site of [origin,env.ADMIN_ORIGIN]){
   const probe=open({token:'caleb-life:check:v1'},site)
   const reply=await probe.wait('service')
   assert.deepEqual(reply,{service:'caleb-life:v1',campus:2,pilotOnly:edge,ready:true,project:projectId})
   assert.equal(await until(()=>probe.code,'probe closed'),1000)
   assert.equal(probe.packets.length,1)
 }
 console.log('PASS: student and admin probes report campus v2 and the correct access policy without joining')
 const pilot=await identity(true),other=await identity(true),student=await identity(false)
 const withdrawn=await identity(true)
 await pilotAccess(auth,{uid:withdrawn.uid,grant:false,apply:true})
 const withdrawnSocket=open(withdrawn)
 assert.equal(await until(()=>withdrawnSocket.code,'removed tester'),4003)
 console.log('PASS: removed tester denied on reconnect with a previously issued token')
 for(const blocked of [open(student),open(pilot,env.ADMIN_ORIGIN)])assert.equal(await until(()=>blocked.code,'rejected'),4003)
 if(process.argv.includes('--browsers')){
   assert(!edge,'Use the Node room for browser checks')
   const {check}=await import('./meeting.cjs')
   const testers=[await identity(true),await identity(true)]
   await check(testers)
   for(const [i,tester] of testers.entries()){
     const profile=await db.doc('calebLifeProfiles/'+tester.uid).get()
     assert.deepEqual(profile.data(),{nickname:['Kemi','Tolu'][i],bed:0})
   }
   console.log('PASS: two pilot accounts entered the paused campus in separate browsers and saved separate profiles')
 }
 const a=open(pilot)
 await a.wait('onboarding')
 const duplicate=open(pilot)
 assert.equal(await until(()=>duplicate.code,'duplicate'),4003)
 a.post({profile:{nickname:'admin',bed:1}})
 await a.wait('profileError')
 a.post({profile:{nickname:'Kemi',bed:1,uid:student.uid,role:'admin'}})
 const first=await a.wait('id')
 assert.equal(first.campus,2)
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
 const look=[3,1,2,0]
 a.post({look,saveLook:true,uid:other.uid})
 assert.equal((await a.wait('appearanceSaved')).field,'look')
 a.post({walk:7})
 await until(()=>b.players?.some(p=>p.id===first.id&&p.move),'movement')
 await until(()=>a.packets.some(p=>p.arrived===7),'enter David Hall',900)
 a.post({hall:{style:17}})
 await until(()=>a.packets.some(p=>p.field==='decor'),'save decor')
 a.post({profile:{nickname:'Kemi22',bed:12}})
 await a.wait('profileSaved')
 await until(()=>b.packets.some(p=>p.names?.[first.id]==='Kemi22'),'name update')
 assert(!JSON.stringify(b.packets).includes(pilot.uid))
 a.close()
 await until(()=>a.code,'leave')
 const back=open(pilot)
 const restored=(await back.wait('id')).profile
 assert.deepEqual(restored,{nickname:'Kemi22',bed:12,look,decor:17})
 assert.equal((await back.wait('hall')).hall.styles[12],17)
 assert.deepEqual((await db.doc('calebLifeProfiles/'+other.uid).get()).data(),{nickname:'Tolu',bed:1})
 assert(!b.packets.some(m=>m.appearanceSaved))
 console.log('PASS: saved look and bunk decor restored across sessions with the same Firebase identity')
 back.post({walk:'table'})
 await until(()=>back.packets.some(p=>[11,12].includes(p.arrived)),'Ayo bench',900)
 back.post({ayo:'practice',level:0})
 const round=(await back.wait('ayo')).ayo
 assert.equal(round.opponent.target,6)
 back.post({ayo:'play',number:round.number,ply:0,pit:0})
 await until(()=>back.packets.some(p=>p.ayo?.ply===2),'opponent response')
 back.post({ayo:'leave',number:round.number})
 await until(()=>back.packets.some(p=>p.ayo?.closed),'leave practice')
 back.post({walk:0})
 await until(()=>back.packets.some(p=>p.arrived===0),'return to gate',900)
 console.log('PASS: walk to café, start cup, opponent response and leave')
 if(!edge){
   await setting.set({live:true})
   await delay(400)
   const live=open(student)
   await live.wait('onboarding')
   live.post({profile:{nickname:'Jay',bed:4}})
   await live.wait('id')
   await setting.set({live:false})
   assert.equal(await until(()=>live.code,'pause'),4004)
   assert.equal(back.readyState,1)
 }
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
   const next=edge?null:await join(23)
   if(edge){
     for(const [site,status] of [[origin,429],[env.ADMIN_ORIGIN,429],['https://unrelated.example',403]]){
       const probe=new WebSocket('ws://127.0.0.1:8792/room',{origin:site})
       await new Promise((resolve,reject)=>{
         probe.once('unexpected-response',(_,res)=>{res.resume();resolve(res.statusCode)})
         probe.once('error',reject)
         probe.once('open',()=>{probe.terminate();reject(Error('Unexpected admission'))})
       }).then(actual=>assert.equal(actual,status))
     }
   }else await until(()=>next.players?.length===1,'overflow room')
   const before=b.players.find(p=>p.id===second.id).z
   b.post({x:0,z:-1})
   await until(()=>peers.every(p=>p.players.some(v=>v.id===second.id&&v.z<before)),'movement on all clients')
   b.post({x:0,z:0})
   b.post({chat:'Room check'})
   await until(()=>peers.every(p=>p.packets.some(m=>m.chat==='Room check')),'room chat')
   await delay(250)
   // Measure the last of 25 receivers, including the wait for a simulation tick.
   const timings=[]
   for(let i=0;i<20;i++){
     const dir=i%2?-1:1
     const pending=new Set(peers)
     const start=performance.now()
     for(const peer of peers)peer.measure=players=>{
       const actor=players.find(p=>p.id===second.id)
       if(actor?.move&&Math.sign(actor.a)===-dir&&Math.abs(actor.a)<2){
         pending.delete(peer)
         if(!pending.size&&timings.length===i)timings.push(performance.now()-start)
       }
     }
     b.post({x:dir,z:0})
     await until(()=>!pending.size,'turn on all clients')
   }
   b.post({x:0,z:0})
   timings.sort((a,b)=>a-b)
   console.log(edge?'workerd':'node','20 turns to 25 clients (ms)',{median:Math.round((timings[9]+timings[10])/2),p95:Math.round(timings[18])})
   if(next){
     assert.equal(next.players.length,1)
     assert(!next.packets.some(m=>m.chat==='Room check'))
   }
   console.log(edge?'PASS: 25 peers, overflow rejected, unrelated origin blocked':'PASS: 25 connected peers received movement and chat, player 26 isolated')
 }
 console.log(edge?'PASS: Cloudflare pilot access, duplicate rejection, profile privacy, movement, chat and reconnect':'PASS: pilot access, profile privacy, shared movement/chat, reconnect, launch and pause')
}finally{
 for(const ws of sockets)ws.terminate()
 bridge?.close()
 server?.kill()
 await deleteApp(app)
}
