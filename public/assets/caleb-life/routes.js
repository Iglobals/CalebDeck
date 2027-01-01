import {directions,junctions,sitesBySlot} from './tour-map.js'
import {free, obstacles, places, point,inside} from './world.js'

export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
export const stops = places.slice(0,6).map(([,x,z])=>({x,z}))

// Index 6 to 10 are indoor landings, 11 and 12 are the Ayo benches.
for(let i=1;i<=5;i++)stops.push(point(i,0,3))
stops.push(point(3,-2,6),point(3,2,6),point(2,-3,4),point(2,3,4),point(2,-3,8),point(2,3,8))

// Reserve seat IDs 11..16 for server-only interactions.
for(const [,x,z] of places.slice(6))stops.push({x,z})
export const destination=i=>i>5?i+11:i
export const slot=i=>i>16?i-11:i>5?i-5:i
export const publicStop=i=>Number.isInteger(i)&&i>=0&&!!stops[i]&&(i<11||i>16)

// Segment vs the same expanded footprints used by walking collision.
export function clear(a,b) {
  if (!free(a.x,a.z) || !free(b.x,b.z)) return false
  return !obstacles.some(([x,z,w,d])=>{
    let lo=0, hi=1
    function crosses(start,delta,half) {
      if (!delta) return Math.abs(start)<half
      const p=(-half-start)/delta, q=(half-start)/delta
      lo=Math.max(lo,Math.min(p,q))
      hi=Math.min(hi,Math.max(p,q))
      return lo<hi
    }
    return crosses(a.x-x,b.x-a.x,w/2+.37) && crosses(a.z-z,b.z-a.z,d/2+.37)
  })
}

// Use the specified campus road network. Only off-road approaches and
// furniture detours need a local grid search. Never cache a campus per seat.
const roads=Object.entries(junctions).map(([key,[x,z]])=>({key,x,z}))
function nearest(p){
 let best=Infinity,result
 for(const r of roads){
  const d=distance(p,r)
  if(d<best&&clear(p,r)){result=r;best=d}
 }
 return result||roads.reduce((a,b)=>distance(p,a)<distance(p,b)?a:b)
}
function detour(start,goal){
 if(clear(start,goal))return [goal]
 const open=[],seen=new Set()
 function add(x,z,prev,cost){
  const key=x+512*z
  if(seen.has(key)||!free(x,z)||prev===start&&!clear(prev,{x,z}))return
  seen.add(key)
  const h=distance({x,z},goal)
  const node={x,z,prev,cost,score:cost+h*1.2}
  let i=open.length
  while(i&&open[i-1].score<node.score)i--
  open.splice(i,0,node)
 }
 for(let x=Math.floor(start.x)-1;x<=Math.ceil(start.x)+1;x++)
  for(let z=Math.floor(start.z)-1;z<=Math.ceil(start.z)+1;z++)add(x,z,start,distance({x,z},start))
 while(open.length&&seen.size<4000){
  const p=open.pop()
  if(distance(p,goal)<6&&clear(p,goal)){
   const path=[goal]
   for(let n=p;n!==start;n=n.prev)if(!clear(n.prev,path[0]))path.unshift({x:n.x,z:n.z})
   return path
  }
  for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]])add(p.x+x,p.z+z,p,p.cost+1)
 }
 return []
}
export function route(start,index){
 const goal=stops[index]
 if(!goal||!free(start.x,start.z))return []
 const room=inside(start.x,start.z),target=inside(goal.x,goal.z)
 const path=[start]
 const join=p=>{
  const steps=detour(path.at(-1),p)
  if(!steps.length)return false
  path.push(...steps)
  return true
 }
 if(room===target&&(room||distance(start,goal)<18))return join(goal)?path:[]
 if(room&&!join(stops[room]))return []
 const from=nearest(path.at(-1)),to=sitesBySlot[target||slot(index)].stop
 const outside=target?stops[target]:goal
 if(from&&distance(path.at(-1),outside)>18){
  for(const key of directions(from.key,to)){
   const [x,z]=junctions[key]
   if(!join({x,z}))return []
  }
 }
 if(target&&!join(outside))return []
 return join(goal)?path:[]
}
