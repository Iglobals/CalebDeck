import test from 'node:test'
import assert from 'node:assert/strict'
import {route,stops,clear,publicStop} from '../public/assets/caleb-life/routes.js'
import {free} from '../public/assets/caleb-life/world.js'
import {junctions,edges} from '../public/assets/caleb-life/tour-map.js'

function check(start,i){
 const path=route(start,i)
 assert.deepEqual(path.at(-1),stops[i],JSON.stringify({start,i}))
 for(let j=1;j<path.length;j++){
  const a=path[j-1],b=path[j]
  assert.ok(clear(a,b))
  const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)*3)
  for(let k=0;k<n;k++)assert.ok(free(a.x+(b.x-a.x)*k/n,a.z+(b.z-a.z)*k/n))
 }
}
test('all pairs of doors, seats and landmarks have collision-free routes',()=>{
 for(const p of stops)for(let i=0;i<stops.length;i++)check(p,i)
})
test('on foot from across the campus, including off the main road',()=>{
 for(let x=-48;x<156;x+=13)for(let z=-96;z<51;z+=9){
  if(!free(x,z))continue
  for(const i of [0,6,8,11,16,30])check({x,z},i)
 }
})
test('roads are unobstructed and private seat numbers cannot be requested directly',()=>{
 for(const pair of edges)assert.ok(clear(...pair.map(key=>({x:junctions[key][0],z:junctions[key][1]}))))
 for(const i of [11,12,13,14,15,16,-1,1.5,999,'0'])assert.equal(publicStop(i),false)
 assert.ok(publicStop(17))
})
