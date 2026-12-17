export const places=[['Main Gate',0,16],['Library',-12,-11],['David Hall',12,-11],['New Cafeteria',-12,5],['Multipurpose Hall',12,5],['School Building',0,-23]]
export const obstacles=[]
for(const s of [-1,1]){
 obstacles.push([s*6,13,1.7,1.7],[s*18,13,21,1])
 for(const z of [-11,5])obstacles.push([s*21,z,12,14])
 for(const z of [-20,-14,-7,0,7,19])obstacles.push([s*7,z,1,1])
}
export function free(x,z){
 return Math.abs(x)<27 && z<22 && z> -25 && !obstacles.some(([a,b,w,d])=>Math.abs(x-a)<w/2+.37&&Math.abs(z-b)<d/2+.37)
}
export function zone(x,z){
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
