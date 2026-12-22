import {inside} from '../public/assets/caleb-life/world.js'

// Seven four-person rooms cover the 25 connections in a campus instance.
export function joinHall(c,instance,send){
 const beds=instance.beds??=Array(28).fill(null)
 const lights=instance.lights??=Array(7).fill(true)
 function assign(index){
   if(c.bunk!==undefined)beds[c.bunk]=null
   c.bunk=index
   c.flat=Math.floor(index/4)
   beds[index]=c.p.id
 }
 function publish(){
   const hall={beds,lights}
   for(const peer of instance.clients)send(peer,{hall})
 }
 assign(beds.indexOf(null))
 publish()
 c.once('close',()=>{
   beds[c.bunk]=null
   publish()
 })
 return (action,now)=>{
   if(c.match||inside(c.p.x,c.p.z)!==2||now-(c.lastHall??-Infinity)<500)return
   c.lastHall=now
   if(action==='light'){
     lights[c.flat]=!lights[c.flat]
     publish()
     return
   }
   if(!Number.isInteger(action)||action<0||action>=beds.length)return
   if(beds[action]!==null&&action!==c.bunk)return send(c,{walkNotice:'That bunk is taken. Pick an open one.'})
   if(!c.walkTo(13+action%4))return send(c,{walkNotice:'Move clear of the wall and try again.'})
   assign(action)
   publish()
   send(c,{walking:c.seat})
 }
}
