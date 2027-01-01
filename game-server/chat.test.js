import test from 'node:test'
import assert from 'node:assert/strict'
import {relay} from './chat.js'

test('room chat uses server identity and area, nearby crosses area boundaries',()=>{
  const clients=[0,8,9].map((z,id)=>({p:{x:0,z:46-z,id}}))
  const packets=[]
  const send=(peer,m)=>packets.push([peer.p.id,m])
  const post=(scope,now)=>relay(clients[0],clients,{chat:' yo ',from:80,area:5,scope},send,now)
  post('nearby',0)
  assert.deepEqual(packets.map(([id])=>id),[0,1])
  assert.deepEqual(packets[0][1],{from:0,area:0,chat:'yo',scope:'nearby'})
  packets.length=0
  post('area',100)
  assert.ok(packets[0][1].chatError)
  packets.length=0
  post('area',1200)
  assert.deepEqual(packets.map(([id])=>id),[0,1,2])
  clients[1].p.z=29
  clients[0].p.z=36
  clients[1].p.x=3
  packets.length=0
  post('area',2400)
  assert.deepEqual(packets.map(([id])=>id),[0,2])
  packets.length=0
  post('nearby',3600)
  assert.deepEqual(packets.map(([id])=>id),[0,1,2])
})
test('invalid audiences, empty and oversized messages are ignored',()=>{
  const sender={p:{id:1,x:0,z:0}}
  for(const msg of [{scope:'all',chat:'hello'},{chat:' '},{chat:'x'.repeat(121)},{chat:3}])
    relay(sender,[sender],msg,()=>assert.fail(),1)
})
