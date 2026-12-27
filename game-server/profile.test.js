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
