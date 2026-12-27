import {loadProfile,attachProfile} from './profile.js'
import {attachWork} from './work.js'
import {joinHall} from './hall.js'
import {setupWalking,walkTick} from './walking.js'
import {attachAyo} from './ayo.js'
import {attachFriends} from './friends.js'
import {relay} from './chat.js'
import {getFirestore} from 'firebase-admin/firestore'
import {launchGate} from './access.js'
import http from 'node:http'
import {WebSocketServer} from 'ws'
import {initializeApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
import {encode,advance} from '../public/assets/caleb-life/world.js'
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
       send(c,{service:'caleb-life:v1',project:process.env.FIREBASE_PROJECT_ID,ready:gate.ready,pilotOnly})
       c.close(1000)
       return
     }
     if(checkOnly)return c.close(4003)
     const claims=await getAuth().verifyIdToken(raw.toString(),true)
     if(!gate.allows(claims) || sessions.has(claims.uid))throw Error()
     if(c.readyState!==1)return
     clearTimeout(deadline)
     c.pilot=claims.calebLifePilot===true
     sessions.set(claims.uid,c)
     const expiry=setTimeout(()=>c.close(4001),Math.max(1,claims.exp*1000-Date.now()))
     c.once('close',()=>{sessions.delete(claims.uid);clearTimeout(expiry)})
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
   instance={clients:new Set(),previous:Buffer.alloc(0)}
   rooms.add(instance)
 }
 instance.clients.add(c)
 c.once('close',()=>{instance.clients.delete(c);if(!instance.clients.size)rooms.delete(instance)})
 const p=c.p={id:++id,x:([0,1.7,-1.7,3.4,-3.4][(instance.clients.size-1)%5]),z:20,a:0,look:[0,0,0,0],move:false,emote:''}

 setupWalking(c,instance,send)
 c.arrive=index=>send(c,{arrived:index})
 const contact=attachFriends(c,instance,send)
 const ayo=attachAyo(c,instance,send)
 send(c,{id,profile:c.profile,nearbyChat:true,roomFriends:true,ayoReady:true,interiors:true})
 const editProfile=attachProfile(c,instance,ref,send)
 const work=attachWork(c,instance,send)
 const hall=joinHall(c,instance,send)
 let start=0,count=0
 c.on('message',b=>{
 if(b.length>512)return c.close(1009)
 const now=Date.now()
 if(now-start>1000){start=now;count=0}
 if(++count>45)return c.close(1008)
 let m;try{m=JSON.parse(b)}catch{return}
 if(!m||typeof m!=='object')return
 if(m.profile!==undefined)return editProfile(m.profile,now)
 if(m.work!==undefined)return work(m.work,now)
 if(m.hall!==undefined)return hall(m.hall,now)
 if(m.walk!==undefined)return c.walkCommand(m.walk,now)
 if(m.ayo!==undefined)return ayo(m,now)
 if(m.action!==undefined)return contact(m,now)
 const {x,z,look,chat,emote}=m
 if(Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=1&&Math.abs(z)<=1){
 if((x||z)&&!c.match&&(c.path||c.seat))c.cancelWalk()
 if(!c.match)c.input={x,z,time:now,run:m.run===true}
 }
 if(Array.isArray(look)&&look.length===4&&look.every(n=>Number.isInteger(n)&&n>=0&&n<4))p.look=look
 if(!c.seat&&!c.path&&['Wave','Dance','Sit'].includes(emote)){p.emote=emote;c.until=now+3500}
 if(chat!==undefined) relay(c,instance.clients,m,send,now)
 })
}
setInterval(()=>{for(const c of room.clients){if(!c.live)c.terminate();else{c.live=false;c.ping()}}},20000)
setInterval(()=>{
 const now=Date.now()
 for(const instance of rooms){
 const players=[]
 for(const c of instance.clients){
 let {p,input:i}=c;p.move=false
 if(now>c.until)p.emote=''
 if(c.path)walkTick(c)
 else if(!c.match&&i&&now-i.time<350&&(i.x||i.z)){
 advance(p,i.x,i.z,i.run?.32:.19)
 p.a=Math.atan2(-i.x,-i.z);p.move=true;p.emote=''
 }
 players.push(p)
 }
 const packet=Buffer.from(encode(players))
 if(packet.equals(instance.previous) && now-instance.last<2000)continue
 instance.previous=packet
 instance.last=now
 for(const c of instance.clients){
   if(c.readyState===1 && c.bufferedAmount<65536)c.send(packet)
 }
 }
},50)
server.listen(Number(process.env.PORT||3000),process.env.HOST||'0.0.0.0')
