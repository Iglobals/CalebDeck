import {free, obstacles, places, point} from './world.js'

export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
export const stops = places.map(([,x,z])=>({x,z}))

// Index 6 to 10 are indoor landings, 11 and 12 are the Ayo benches.
for(let i=1;i<=5;i++)stops.push(point(i,0,3))
stops.push(point(3,-2,6),point(3,2,6),point(2,-3,4),point(2,3,4),point(2,-3,8),point(2,3,8))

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

// Cache one reverse breadth-first search per destination. Each update only
// finds a nearby connected point, then skips corners with clear sight lines.
const fields=new Map()
function field(index) {
  if (fields.has(index)) return fields.get(index)
  const queue=[stops[index]], grid=new Map([[queue[0].x+64*queue[0].z,queue[0]]])
  for (const point of queue) {
    for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x=point.x+dx,z=point.z+dz,key=x+64*z
      if (grid.has(key) || !free(x,z)) continue
      const node={x,z,next:point}
      grid.set(key,node)
      queue.push(node)
    }
  }
  fields.set(index,grid)
  return grid
}

export function route(start,index) {
  const goal=stops[index]
  if (clear(start,goal)) return [start,goal]
  const grid=field(index)
  let node, best=Infinity
  for (let x=Math.floor(start.x)-1;x<=Math.ceil(start.x)+1;x++) {
    for (let z=Math.floor(start.z)-1;z<=Math.ceil(start.z)+1;z++) {
      const candidate=grid.get(x+64*z)
      if (candidate && distance(start,candidate)<best && clear(start,candidate)) {
        best=distance(start,candidate)
        node=candidate
      }
    }
  }
  if (!node) return []
  const path=[start]
  while (node) {
    while (node.next && clear(path.at(-1),node.next)) node=node.next
    path.push(node)
    node=node.next
  }
  return path
}
