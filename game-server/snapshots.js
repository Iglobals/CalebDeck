import {encode} from '../public/assets/caleb-life/world.js'

// A roster change always replaces the entire frame, including a same-size swap.
function difference(previous,full){
 const changed=[]
 for(let i=0;i<full.length;i+=12){
   for(let j=i;j<i+12;j++){
     if(previous[j]===full[j])continue
     if(j<i+4)return full
     changed.push(i)
     break
   }
 }
 if(!changed.length)return null
 if(changed.length*12===full.length)return full
 // A one-byte prefix distinguishes patches from legacy multiples of 12 bytes.
 const patch=new Uint8Array(1+12*changed.length)
 patch[0]=1
 changed.forEach((offset,i)=>patch.set(full.subarray(offset,offset+12),1+i*12))
 return patch
}

export function broadcast(instance,players,now){
 const full=new Uint8Array(encode(players))
 const previous=instance.previous
 const update=previous?.length===full.length && now-instance.lastFull<2000
   ? difference(previous,full) : full
 if(!update)return
 if(update===full)instance.lastFull=now
 instance.previous=full
 for(const c of instance.clients){
   if(c.readyState!==1)continue
   // Ordered WebSockets allow patches until a slow connection skips a frame.
   if(c.bufferedAmount>=65536){c.needsFull=true;continue}
   c.send(c.deltas&&!c.needsFull?update:full)
   c.needsFull=false
 }
}
