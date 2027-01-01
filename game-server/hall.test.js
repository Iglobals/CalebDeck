import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {joinHall} from './hall.js'
import {setupWalking,walkTick} from './walking.js'
import {relay} from './chat.js'

function campus(){
 const instance={clients:new Set()}
 const send=(c,data)=>c.packet=data
 for(let id=1;id<=25;id++){
   const c=Object.assign(new EventEmitter(),{p:{id,x:110,z:-14}})
   instance.clients.add(c)
   setupWalking(c,instance,send)
   c.change=joinHall(c,instance,send)
 }
 return instance
}
test('25 residents, competing claims, travel, lighting and disconnect',()=>{
 const world=campus(),[a,b,c,d,e]=world.clients
 assert.equal(new Set(world.beds.filter(Boolean)).size,25)
 for(const player of [a,b,c,d,e]){
   player.walkCommand('bed',0)
   while(player.path)walkTick(player)
   assert.equal(player.p.emote,'Sit')
   assert.equal(player.seat,13+player.bunk%4)
 }
 a.change(27,1000)
 b.change(27,1000)
 assert.ok(b.packet.walkNotice)
 assert.equal(b.bunk,1)
 assert.equal(world.beds[27],1)
 assert.equal(world.beds[0],null)
 a.change('light',2000)
 assert.equal(world.lights[6],false)
 assert.equal(world.lights[0],true)
 a.emit('close')
 assert.equal(world.beds[27],null)
 b.p.x=0
 b.change(27,3000)
 assert.equal(b.bunk,1)
})
test('area and proximity chat reach only the same David Hall room',()=>{
 const {clients}=campus(),[a]=clients
 for(const scope of ['area','nearby']){
   const recipients=[]
   relay(a,clients,{chat:'Hi',scope},peer=>recipients.push(peer.p.id),scope==='area'?0:2000)
   assert.deepEqual(recipients,[1,2,3,4])
 }
})
test('restore respects occupants, decor follows the resident and clears on exit',()=>{
 const world=campus(),[a,b,c]=world.clients
 for(const peer of [a,b]) {
   peer.p.x=0
   peer.change({restore:true,bed:26,style:17},1)
   peer.change({restore:true,bed:27,style:3},2)
   peer.p.x=110
 }
 assert.equal(a.bunk,26)
 assert.equal(b.bunk,1)
 assert.equal(world.styles[26],17)
 assert.equal(world.styles[1],17)
 c.change({style:24},1000)
 assert.equal(world.styles[2],null)
 c.change({style:21,bed:26},2000)
 assert.equal(world.styles[26],17)
 assert.equal(world.styles[2],21)
 c.change(27,3000)
 assert.equal(world.styles[27],21)
 assert.equal(world.styles[2],null)
 c.emit('close')
 assert.equal(world.styles[27],null)
})
