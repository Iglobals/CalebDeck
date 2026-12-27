import test from 'node:test'
import assert from 'node:assert/strict'
import {broadcast} from './snapshots.js'
import {roster,movementSender} from '../public/assets/caleb-life/network.js'
import {encode,decode} from '../public/assets/caleb-life/world.js'

function peer(deltas){
 const read=roster()
 return {readyState:1,deltas,bufferedAmount:0,sizes:[],send(bytes){
   this.sizes.push(bytes.length)
   this.players=read(bytes.buffer)
 }}
}
const student=id=>({id,x:0,z:0,a:0,look:[0,0,0,0],move:false,emote:''})
test('legacy, partial, skipped, idle and replacement frames converge',()=>{
 const a=peer(true),b=peer(false)
 const room={clients:[a,b]},players=[student(1),student(2)]
 function tick(ms){
   broadcast(room,players,ms)
   assert.deepEqual(b.players,decode(encode(players)))
   if(!a.bufferedAmount)assert.deepEqual(a.players,b.players)
 }
 tick(0)
 players[1].x++
 tick(50)
 a.bufferedAmount=65536
 players[0].look[1]=2
 tick(100)
 a.bufferedAmount=0
 players[1].z++
 tick(150)
 tick(200)
 tick(2150)
 players[0]=student(3)
 tick(2200)
 players.pop()
 tick(2250)
 assert.deepEqual(a.sizes,[24,13,24,24,24,12])
 assert.deepEqual(b.sizes,[24,24,24,24,24,24,12])
})
test('straight walking heartbeats, turns, sprint and stop',()=>{
 const sent=[]
 const move=movementSender(m=>sent.push(m))
 const east={x:1,z:0}
 move(east,0)
 move(east,100)
 move(east,200)
 move({x:-1,z:0},210)
 move({...east,run:true},220)
 move({x:0,z:0},225)
 move({x:0,z:0},500)
 assert.equal(sent.length,5)
 assert.equal(sent.at(-1).x,0)
})
