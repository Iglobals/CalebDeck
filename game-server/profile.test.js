import test from 'node:test'
import assert from 'node:assert/strict'
import {preferences} from './profile.js'
test('profile writes have exactly two game fields',()=>{
 const data={nickname:' Nneka_3 ',bed:27,uid:'someone',role:'ADMIN',balance:500,email:'private'}
 assert.deepEqual(preferences(data),{nickname:'Nneka_3',bed:27})
 for(const nickname of [null,{},'A','@demo','admin','<script>','08112345678','ThisNicknameIsTooLong']){
   assert.equal(preferences({...data,nickname}),null)
 }
 for(const bed of [-1,28,'1',null,0.3])assert.equal(preferences({...data,bed}),null)
})

import {EventEmitter} from 'node:events'
import {attachProfile,savedProfile} from './profile.js'

test('only valid optional cosmetics are restored from a game profile',()=>{
 const base={nickname:'Kemi',bed:1}
 for(const look of [[-1,2,3,0],[3,1],['1',0,2,1],{},[0,1,2,4]]){
   assert.deepEqual(savedProfile({...base,look,decor:24,coins:100,role:'admin'}),base)
 }
 assert.deepEqual(savedProfile({...base,look:[1,0,2,3],decor:0,uid:'abc'}),{...base,look:[1,0,2,3],decor:0})
})
test('saving a look, decor or nickname preserves other choices and reports failures',async()=>{
 const c=Object.assign(new EventEmitter(),{readyState:1,p:{id:1},profile:{nickname:'Kemi',bed:1}})
 const writes=[],messages=[]
 const edit=attachProfile(c,{clients:[c]},{set:async p=>{if(p.decor===3)throw Error();writes.push(p)}},(_,m)=>messages.push(m))
 await c.saveLook([1,1,2,3],0)
 await c.saveLook([0,0,0,0],100)
 assert.ok(messages.at(-1).appearanceError)
 await c.saveDecor(13,200)
 await edit({nickname:'Kemi2',bed:3,look:[0,0,0,0],decor:0},300)
 assert.deepEqual(writes.at(-1),{nickname:'Kemi2',bed:3,look:[1,1,2,3],decor:13})
 await c.saveDecor(3,4000)
 assert.ok(messages.at(-1).appearanceError)
 assert.equal(c.profile.decor,13)
 assert.equal(writes.length,3)
})
