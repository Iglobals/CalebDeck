// Deterministic payload comparison. No cloud, network or account access.
import assert from 'node:assert/strict'
import {broadcast} from '../snapshots.js'
import {movementSender,roster} from '../../public/assets/caleb-life/network.js'
import {decode,encode} from '../../public/assets/caleb-life/world.js'

for(const moving of [0,1,5,15,25]){
 const players=Array.from({length:25},(_,id)=>({id,x:0,z:id,a:0,look:[0,0,0,0],move:id<moving,emote:''}))
 const read=roster()
 let legacy=0,optimized=0,current
 const room={clients:[{readyState:1,bufferedAmount:0,deltas:true,send(bytes){
   optimized+=bytes.length*25
   current=read(bytes.buffer)
 }}]}
 for(let ms=0;ms<60000;ms+=50){
   for(const p of players)if(p.move)p.x+=ms%8000<4000?.19:-.19
   const full=encode(players)
   if(moving||ms%2000===0)legacy+=full.byteLength*25
   broadcast(room,players,ms)
   assert.deepEqual(current,decode(full))
 }
 assert.ok(optimized<=legacy)
 console.log({moving,legacy,optimized,savedPercent:(100*(1-optimized/legacy)).toFixed(1)})
}

let before=0,after=0,last=-Infinity
const move=movementSender(()=>after++)
for(let i=0;i<3600;i++){
 const ms=i*1000/60
 if(ms-last>=60){before++;last=ms}
 move({x:1,z:0},ms)
}
console.log('60 seconds walking straight at 60 fps',{before,after})
assert.equal(after,300)
