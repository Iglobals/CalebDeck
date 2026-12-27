import test from 'node:test'
import assert from 'node:assert/strict'
import {attachWork} from './work.js'
import {point} from '../public/assets/caleb-life/world.js'
test('two distinct indoor stops pay once and inventory is server controlled',()=>{
 const c={p:{id:1,x:0,z:20}},peer={p:{id:2}}
 const run=attachWork(c,{clients:new Set([c,peer])},(client,data)=>Object.assign(client,data))
 let now=0
 const act=x=>run(x,now+=500)
 act(1)
 assert.equal(c.work.event,'short')
 act('start')
 act('shoot')
 assert.equal(c.work.step,0)
 for(const i of [3,3,1]){
   Object.assign(c.p,point(i,0,3))
   act('shoot')
 }
 act('shoot')
 assert.equal(c.work.balance,30)
 for(const invalid of [-1,'1',4,{balance:1000},null])act(invalid)
 assert.equal(c.work.balance,30)
 act(1)
 assert.equal(c.work.balance,0)
 assert.equal(peer.work,undefined)
 assert.equal(peer.bags[1],1)
 act(0)
 act(1)
 assert.equal(c.work.history.length,2)
 assert.equal(c.bag,1)
 act('start')
 act('cancel')
 assert.equal(c.work.step,-1)
})

test('an unfinished route cannot pay during travel, a match or after cancellation',()=>{
 const c={p:{id:1,...point(3,0,3)}}
 const act=attachWork(c,{clients:new Set([c])},(client,data)=>Object.assign(client,data))
 act('start',0)
 c.path=[{}]
 act('shoot',500)
 assert.equal(c.work.event,'wrongPlace')
 c.path=null
 c.match={}
 act('shoot',1000)
 assert.equal(c.work.step,0)
 c.match=null
 act('shoot',1500)
 assert.equal(c.work.step,1)
 act('cancel',2000)
 Object.assign(c.p,point(1,0,3))
 act('shoot',2500)
 assert.equal(c.work.balance,0)
 assert.equal(c.work.step,-1)
})
