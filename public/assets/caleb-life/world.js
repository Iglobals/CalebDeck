export const places=[['Main Gate',0,16],['Library',-12,-11],['David Hall',12,-11],['New Cafeteria',-12,5],['Multipurpose Hall',12,5],['School Building',0,-23]]
// Room coordinates: u points right when entering, v points into the building.
export const facing=i=>i===5?0:i%2?Math.PI/2:-Math.PI/2
export function point(i,u,v){
 if(i===5)return {x:u,z:-26-v}
 const side=i%2?-1:1
 return {x:side*(15+v),z:places[i][2]+side*u}
}
export function inside(x,z){
 if(z < -26 && Math.abs(x)<7)return 5
 if(Math.abs(x)<=15)return 0
 if(Math.abs(z+11)<7)return x<0?1:2
 if(Math.abs(z-5)<7)return x<0?3:4
 return 0
}
export const obstacles=[]
for(const s of [-1,1]){
 obstacles.push([s*6,13,1.7,1.7],[s*18,13,21,1])

 for(const z of [-20,-14,-7,0,7,19])obstacles.push([s*7,z,1,1])
}
// Solid walls with a central doorway. Furniture uses the same coordinates as the 3D meshes.
for(let i=1;i<=5;i++){
 const solid=(u,v,w,d)=>{
  const {x,z}=point(i,u,v)
  obstacles.push([x,z,i===5?w:d,i===5?d:w])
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
obstacles.push([17,-31,20,12],[-17,-31,20,12])
export function free(x,z){
 return Math.abs(x)<27 && z<22 && z> -37 && !obstacles.some(([a,b,w,d])=>Math.abs(x-a)<w/2+.37&&Math.abs(z-b)<d/2+.37)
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
