import {recordVisit} from './visits.js'
import {loadProfile} from './profile.js'
import {campusVersion,enter,tick} from './room.js'
import {getFirestore} from 'firebase-admin/firestore'
import {currentPilot,launchGate} from './access.js'
import http from 'node:http'
import {WebSocketServer} from 'ws'
import {initializeApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
const origin=process.env.DECK_ORIGIN
if(!origin || new URL(origin).protocol!=='https:' || new URL(origin).origin!==origin || !process.env.FIREBASE_PROJECT_ID)throw Error('Set HTTPS DECK_ORIGIN and FIREBASE_PROJECT_ID')
const adminOrigin=process.env.ADMIN_ORIGIN
if(adminOrigin&&(new URL(adminOrigin).protocol!=='https:'||new URL(adminOrigin).origin!==adminOrigin))throw Error('Invalid ADMIN_ORIGIN')
initializeApp({projectId:process.env.FIREBASE_PROJECT_ID})
const server=http.createServer((req,res)=>{
 res.writeHead(req.url==='/healthz'?204:req.url==='/readyz'?(gate.ready?204:503):404,{'Cache-Control':'no-store'})
 res.end()
})
const rooms=new Set()
const room=new WebSocketServer({noServer:true,maxPayload:8192})
server.on('upgrade',(r,s,h)=>{
 const checkOnly=r.headers.origin!==origin
 if(r.url!='/room'||room.clients.size>=1250||(checkOnly&&(!adminOrigin||r.headers.origin!==adminOrigin)))return s.destroy()
 room.handleUpgrade(r,s,h,c=>room.emit('connection',c,checkOnly))
})
let id=0
const send=(c,o)=>{if(c.readyState===1&&c.bufferedAmount<65536)c.send(JSON.stringify(o))}
const sessions=new Map()
const pilotOnly=process.env.PILOT_ONLY==='true'
const gate=launchGate(sessions,pilotOnly)
getFirestore().doc('settings/calebLife').onSnapshot(
  snapshot=>gate.update(snapshot.data()?.live),
  ()=>{
    gate.unavailable()
    console.error('Launch status unavailable. Restart after restoring Firestore access.')
  }
)
room.on('connection',(c,checkOnly)=>{
 c.live=true
 c.on('pong',()=>c.live=true)
 c.on('error',()=>c.terminate())
 const deadline=setTimeout(()=>c.terminate(),10000)
 c.once('close',()=>clearTimeout(deadline))
 c.once('message',async (raw,binary)=>{
   try{
     if(binary)throw Error()
     if(raw.toString()==='caleb-life:check:v1'){
       send(c,{service:'caleb-life:v1',campus:campusVersion,project:process.env.FIREBASE_PROJECT_ID,ready:gate.ready,pilotOnly})
       c.close(1000)
       return
     }
     if(checkOnly)return c.close(4003)
     const auth=getAuth()
     const claims=await auth.verifyIdToken(raw.toString(),true)
     if(claims.calebLifePilot===true&&!await currentPilot(auth,claims))throw Error()
     if(!gate.allows(claims) || sessions.has(claims.uid))throw Error()
     if(c.readyState!==1)return
     clearTimeout(deadline)
     c.pilot=claims.calebLifePilot===true
     sessions.set(claims.uid,c)
     const expiry=setTimeout(()=>c.close(4001),Math.max(1,claims.exp*1000-Date.now()))
     c.once('close',()=>{sessions.delete(claims.uid);clearTimeout(expiry)})
     void recordVisit(getFirestore(),claims.uid)
     const ref=getFirestore().collection('calebLifeProfiles').doc(claims.uid)
     await loadProfile(c,ref,send,profile=>{
       if(!gate.allows(claims))return c.close(4004)
       c.profile=profile
       join(c,ref)
     }).catch(()=>c.close(4010))
   }catch{c.close(4003)}
 })
})
function join(c,ref){
 let instance=Array.from(rooms).find(group=>group.clients.size<25)
 if(!instance){
   instance={clients:new Set(),empty:()=>rooms.delete(instance)}
   rooms.add(instance)
 }
 enter(instance,c,ref,++id,send)
}
setInterval(()=>{for(const c of room.clients){if(!c.live)c.terminate();else{c.live=false;c.ping()}}},20000)
setInterval(()=>{
 const now=Date.now()
 for(const instance of rooms)tick(instance,now)
},50)
server.listen(Number(process.env.PORT||3000),process.env.HOST||'0.0.0.0')
