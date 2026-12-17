import test from 'node:test'
import assert from 'node:assert/strict'
import {places,free,zone} from '../public/assets/caleb-life/world.js'
test('tour stops accessible from spawn without fast travel',()=>{
 const todo=[[0,20]],seen=new Set()
 for(const [x,z] of todo){
 const k=x+','+z
 if(seen.has(k)||!free(x,z))continue
 seen.add(k)
 todo.push([x+1,z],[x-1,z],[x,z+1],[x,z-1])
 }
 places.forEach(([,x,z],i)=>{assert(seen.has(x+','+z));assert.equal(zone(x,z),i)})
})
test('walls, gate piers, tree trunks and buildings block movement',()=>{
 for(const p of [[6,13],[15,13],[7,7],[19,-11],[-21,5],[0,-26]])assert.equal(free(...p),false)
 assert(free(0,13))
})
import {encode,decode,advance} from '../public/assets/caleb-life/world.js'
test('multiplayer frame preserves identity, clothes and gestures',()=>{
 const p={id:82711,x:-1.42,z:21.05,a:-2.558,look:[2,3,1,3],move:true,emote:'Dance'}
 assert.deepEqual(decode(encode([p,p])),[p,p])
})
test('walking stops at gate pillars',()=>{
 const p={x:4.7,z:13}
 advance(p,1,0,.32)
 assert.equal(p.x,4.7)
})
