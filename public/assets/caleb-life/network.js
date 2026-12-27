import {decode} from './world.js'

export function roster(){
 let players=[]
 return data=>{
   if(data.byteLength%12===0)players=decode(data)
   else {
     const changes=decode(data.slice(1))
     for(const p of changes){
       const slot=players.findIndex(peer=>peer.id===p.id)
       if(slot!==-1)players[slot]=p
     }
   }
   return players
 }
}

// Keep straight-line movement alive below the server's 350 ms cutoff.
// Starts, stops, reversals and sprint toggles do not wait for a heartbeat.
export function movementSender(send){
 let last={x:0,z:0},time=-Infinity
 return (cmd,ms)=>{
   const moving=!!(cmd.x||cmd.z)
   const elapsed=ms-time
   if(moving===!!(last.x||last.z)){
     if(!moving)return
     const change=Math.hypot(cmd.x-last.x,cmd.z-last.z)
     if(last.run===cmd.run && change<1 && (elapsed<60 || (change<.06&&elapsed<200)))return
   }
   send(cmd)
   last=cmd
   time=ms
 }
}
