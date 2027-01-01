import {attachProfile,validLook} from './profile.js'
import {attachWork} from './work.js'
import {joinHall} from './hall.js'
import {setupWalking,walkTick} from './walking.js'
import {attachAyo} from './ayo.js'
import {attachFriends} from './friends.js'
import {relay} from './chat.js'
import {broadcast} from './snapshots.js'
import {advance} from '../public/assets/caleb-life/world.js'

export const campusVersion=2

export function enter(instance,c,ref,id,send){
 instance.clients.add(c)
 c.once('close',()=>{instance.clients.delete(c);if(!instance.clients.size)instance.empty()})
 const p=c.p={id,x:([0,1.7,-1.7,3.4,-3.4][(instance.clients.size-1)%5]),z:46,a:0,look:c.profile.look??[0,0,0,0],move:false,emote:''}

 // Facial and body presets change rarely. Keep the 12-byte movement
 // packet intact and send these details only on join or edit.
 const features=peer=>peer.p.look.slice(4)
 const announce=()=>{for(const peer of instance.clients)send(peer,{features:{[id]:features(c)}})}
 setupWalking(c,instance,send)
 c.arrive=index=>send(c,{arrived:index})
 const contact=attachFriends(c,instance,send)
 const ayo=attachAyo(c,instance,send)
 send(c,{id,campus:campusVersion,profile:c.profile,appearanceSync:true,nearbyChat:true,roomFriends:true,ayoReady:true,interiors:true})
 send(c,{features:Object.fromEntries([...instance.clients].map(peer=>[peer.p.id,features(peer)]))})
 if(features(c).length)announce()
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
 if(m.deltas===1)c.deltas=true
 const {x,z,look,chat,emote}=m
 if(Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=1&&Math.abs(z)<=1){
 if((x||z)&&!c.match&&(c.path||c.seat))c.cancelWalk()
 if(!c.match)c.input={x,z,time:now,run:m.run===true}
 }
 if(validLook(look)){
   const changed=String(features(c))!==String(look.slice(4))
   if(changed&&now-(c.lastFeatures??-Infinity)<750)return
   p.look=look
   if(changed){c.lastFeatures=now;announce()}
   if(m.saveLook===true)c.saveLook(look,now)
 }
 if(!c.seat&&!c.path&&['Wave','Dance','Sit'].includes(emote)){p.emote=emote;c.until=now+3500}
 if(chat!==undefined) relay(c,instance.clients,m,send,now)
 })
}

export function tick(instance,now){
 const players=[]
 for(const c of instance.clients){
 let {p,input:i}=c;p.move=false
 if(now>c.until)p.emote=''
 if(c.path)walkTick(c)
 else if(!c.match&&i&&now-i.time<350&&(i.x||i.z)){
 advance(p,i.x,i.z,i.run?.23:.1075)
 p.a=Math.atan2(-i.x,-i.z);p.move=true;p.emote=''
 }
 players.push(p)
 }
 broadcast(instance,players,now)
}
