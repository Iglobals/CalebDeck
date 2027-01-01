import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {enter,tick} from './room.js'
import {roster} from '../public/assets/caleb-life/network.js'
import {inside,free} from '../public/assets/caleb-life/world.js'
import {stops,distance} from '../public/assets/caleb-life/routes.js'
import {validLook} from './profile.js'

test('two students cross the new campus, share looks and occupy unique Ayo seats',async()=>{
 const room={clients:new Set(),empty(){}}
 const send=(p,m)=>p.events.push(m)
 const [a,b]=['Kemi','Tolu'].map((nickname,i)=>{
  const receive=roster()
  const c=Object.assign(new EventEmitter(),{profile:{nickname,bed:i},readyState:1,events:[],
   send(data){this.peers=receive(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength))},
   post(m){this.emit('message',JSON.stringify(m))}})
  enter(room,c,{set:async data=>c.stored=data},i+1,send)
  return c
 })
 let now=Date.now()
 tick(room,now)
 assert.equal(a.events.find(e=>e.id).campus,2)
 assert.equal(a.p.z,46)
 assert.equal(b.peers.length,2)
 const look=[0,1,3,2,1,0,1,3,2,0,2]
 assert.ok(validLook(look))
 assert.ok(!validLook([...look,1]))
 assert.ok(!validLook([...look.slice(0,-1),9]))
 a.post({look,saveLook:true})
 await Promise.resolve()
 assert.deepEqual(a.stored.look,look)
 assert.deepEqual(b.events.at(-1).features[1],look.slice(4))
 a.post({walk:'table'});b.post({walk:'table'})
 for(let i=0;i<1600&&(a.path||b.path);i++){
  tick(room,now+=50)
  for(const c of [a,b])assert.ok(free(c.p.x,c.p.z))
 }
 assert.ok(a.atTable()&&b.atTable())
 assert.notEqual(a.seat,b.seat)
 for(const c of [a,b]){
  assert.equal(inside(c.p.x,c.p.z),3)
  assert.ok(distance(c.p,stops[c.seat])<.01)
  assert.ok(c.peers.every(p=>p.emote==='Sit'&&inside(p.x,p.z)===3))
 }
 a.emit('close');b.emit('close')
})
