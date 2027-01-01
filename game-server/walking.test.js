import {test} from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {setupWalking,walkTick} from './walking.js'
import {attachAyo} from './ayo.js'
import {free,inside} from '../public/assets/caleb-life/world.js'

function setup(){
 const clients=[1,2,3].map(id=>Object.assign(new EventEmitter(),{p:{id,x:0,z:46},links:new Map(),readyState:1}))
 const send=(c,data)=>c.last=data
 for(const c of clients){
  setupWalking(c,{clients},send)
  c.play=attachAyo(c,{clients},send)
 }
 return clients
}
function finish(c){
 let steps=0
 while(c.path){
  const {x,z}=c.p
  walkTick(c)
  assert.ok(Math.hypot(c.p.x-x,c.p.z-z)<=.221)
  assert.ok(free(c.p.x,c.p.z))
  assert.ok(++steps<1800)
 }
}
test('continuous journeys through doors, seat reservation, manual interruption',()=>{
 const [a,b]=setup()
 let now=0
 for(const index of [8,7,6,9,10,0]){
  a.walkCommand(index,now+=1000)
  finish(a)
  assert.equal(inside(a.p.x,a.p.z),index?index-5:0)
 }
 for(const player of [a,b]){
  player.walkCommand(7,90000)
  finish(player)
  player.walkCommand('bed',91000)
  finish(player)
  assert.equal(player.p.emote,'Sit')
 }
 assert.notEqual(a.seat,b.seat)
 a.walkCommand(0,92000)
 walkTick(a)
 a.cancelWalk()
 assert.equal(a.path,null)
 assert.equal(a.seat,null)
})
test('Ayo starts only when both friends reach different cafeteria seats',()=>{
 const [a,b,c]=setup()
 a.links.set(b,'friends');b.links.set(a,'friends')
 a.play({ayo:'practice'},0)
 assert.ok(a.last.ayo.error)
 a.walkCommand('table',1)
 finish(a)
 a.play({ayo:'invite',to:2},1000)
 b.play({ayo:'accept',number:a.match.number},1001)
 assert.equal(a.match.g,null)
 c.walkCommand('table',1)
 assert.ok(c.last.walkNotice)
 finish(b)
 assert.equal(a.match.g.ply,0)
 assert.ok(a.atTable()&&b.atTable())
 assert.notEqual(a.seat,b.seat)
 b.emit('close')
 assert.equal(a.match,null)
})
