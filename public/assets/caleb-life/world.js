import {blocks,sitesBySlot,junctions,trees} from './tour-map.js'

const doors=sitesBySlot.slice(0,6).map((site,i)=>{
 const [x,z,q]=(i&&blocks.find(b=>b.room===i)?.front)||site.front
 return {x,z,c:Math.round(Math.cos(q*Math.PI/2)),s:Math.round(Math.sin(q*Math.PI/2)),a:q*Math.PI/2}
})
export const facing=i=>doors[i].a
export function point(i,u,v){
 const {x,z,c,s}=doors[i]
 return {x:x+c*u-s*v,z:z-s*u-c*v}
}
export function local(i,x,z){
 const d=doors[i]
 x-=d.x;z-=d.z
 return {u:x*d.c-z*d.s,v:-x*d.s-z*d.c}
}
export const furnished=i=>i>=1&&i<=5
export const places=sitesBySlot.map((p,i)=>{
 const [x,z]=junctions[p.stop]
 const [a,b,q]=p.front
 const approach=furnished(i)?point(i,0,-3):p.asset==='sport'?{x:a,z:b}:
  ['block','bank','atm','admin','hall','site'].includes(p.asset)?
   {x:Math.round(a+3*Math.sin(q*Math.PI/2)),z:Math.round(b+3*Math.cos(q*Math.PI/2))}:{x,z}
 return [i===3?'New Cafeteria':p.name,approach.x,approach.z]
})
export function inside(x,z){
 for(let i=1;i<=5;i++){
  const {u,v}=local(i,x,z)
  if(v>0&&v<11.5&&Math.abs(u)<7)return i
 }
 return 0
}
export const obstacles=[[0,0,4.6,4.6],[105,18,11,.7]]
for(const side of [-1,1])obstacles.push([side*5,38,1.42,1.6],[side*16,38,21,.6])
for(const [x,z] of trees)obstacles.push([x,z,.48,.48])
for(const {room,front:[x,z,q],width} of blocks){
 if(room)continue
 const s=Math.round(Math.sin(q*Math.PI/2)),c=Math.round(Math.cos(q*Math.PI/2))
 obstacles.push([x-2*s,z-2*c,s?8:width,s?width:8])
}
// Solid walls with a central doorway. Furniture uses the same coordinates as the 3D meshes.
for(let i=1;i<=5;i++){
 const solid=(u,v,w,d)=>{
  const {x,z}=point(i,u,v)
  obstacles.push([x,z,doors[i].c?w:d,doors[i].c?d:w])
 }
 solid(0,11.5,14,1.3)
 for(const side of [-1,1]){
  solid(7*side,5.5,.96,11)
  solid(4.1*side,0,5.8,.3)
  if(i===2)for(const v of [4,8.5])solid(side*4.8,v,2.4,3.1)
  if(i===3)solid(side*4.7,4,1.65,2.6)
  if(i===1||i===5)for(const v of [4,7])solid(side*3.7,v,3.4,1.2)
  if(i===4)for(const v of [3,5,7])solid(side*3.8,v,4,1)
 }
 if(i===3){solid(0,6,2.2,1.6);solid(0,9.4,11,1.3)}
 if(i===2||i===1||i===4||i===5)solid(0,10,12,1.6)
}
// Bounded broad phase shared by prediction, the server and routing.
const cells=new Map(),cell=n=>Math.floor(n/8)
for(const rect of obstacles){
 const [x,z,w,d]=rect
 for(let i=cell(x-w/2-.37);i<=cell(x+w/2+.37);i++)
  for(let j=cell(z-d/2-.37);j<=cell(z+d/2+.37);j++){
   const key=i+j*64
   if(!cells.has(key))cells.set(key,[])
   cells.get(key).push(rect)
  }
}
export function free(x,z){
 return x> -49 && x<156 && z<51 && z> -97 && !cells.get(cell(x)+64*cell(z))?.some(([a,b,w,d])=>Math.abs(x-a)<w/2+.37&&Math.abs(z-b)<d/2+.37)
}
export function zone(x,z){
 const room=inside(x,z)
 if(room)return room
 let i=0,r=Infinity
 places.forEach(([,a,b],j)=>{let d=Math.hypot(a-x,b-z);if(d<r){r=d;i=j}})
 return i
}

// 12 bytes per guest. Centimetres and milliradians.
const gestures=['','Wave','Dance','Sit']
export function encode(players){
 const v=new DataView(new ArrayBuffer(players.length*12))
 players.forEach((p,i)=>{
 const n=i*12
 v.setUint32(n,p.id)
 v.setInt16(n+4,Math.round(p.x*100))
 v.setInt16(n+6,Math.round(p.z*100))
 v.setInt16(n+8,Math.round(p.a*1000))
 v.setUint8(n+10,p.look[0]+4*p.look[1]+16*p.look[2]+64*(p.look[3]||0))
 v.setUint8(n+11,2*gestures.indexOf(p.emote)+Number(p.move))
 })
 return v.buffer
}
export function decode(data){
 const v=new DataView(data),players=[]
 for(let n=0;n<data.byteLength;n+=12){
 const a=v.getUint8(n+10),b=v.getUint8(n+11)
 players.push({id:v.getUint32(n),x:v.getInt16(n+4)/100,z:v.getInt16(n+6)/100,a:v.getInt16(n+8)/1000,look:[a&3,(a>>2)&3,(a>>4)&3,a>>6],move:!!(b&1),emote:gestures[b>>1]})
 }
 return players
}
export function advance(p,x,z,speed){
 const f=speed/Math.max(1,Math.hypot(x,z))
 if(free(p.x+x*f,p.z))p.x+=x*f
 if(free(p.x,p.z+z*f))p.z+=z*f
}
