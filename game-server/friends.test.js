import test from 'node:test'
import assert from 'node:assert/strict'
import {EventEmitter} from 'node:events'
import {attachFriends} from './friends.js'
import {relay} from './chat.js'

function setup(){
  const clients=[1,2,3].map(id=>Object.assign(new EventEmitter(),{p:{id,x:0,z:16},readyState:1,inbox:[]}))
  const send=(peer,m)=>peer.inbox.push(m)
  for(const c of clients) c.post=attachFriends(c,{clients},send)
  return {clients,send}
}
test('two-way acceptance required, no delivery to a bystander, invite uses current area',()=>{
  const {clients:[a,b,c]}=setup()
  a.post({action:'request',to:2},0)
  a.post({action:'accept',to:2},10)
  a.post({action:'message',to:2,text:'hello'},20)
  assert.equal(b.inbox.length,1)
  b.post({action:'accept',to:1},30)
  a.post({action:'message',from:3,to:2,text:' hello '},40)
  assert.deepEqual(b.inbox.at(-1),{direct:true,from:1,to:2,text:'hello'})
  a.post({action:'invite',to:2},41)
  assert.equal(b.inbox.length,3)
  b.post({action:'invite',place:4,to:1},50)
  assert.equal(a.inbox.at(-1).place,0)
  assert.equal(c.inbox.length,0)
  b.emit('close')
  assert.equal(a.links.size,0)
  assert.equal(a.inbox.at(-1).state,'left')
})
test('decline or removal prevents repeat contact, block also filters public chat',()=>{
  for(const accept of [false,true]){
    const {clients,send}=setup()
    const [a,b,c]=clients
    a.post({action:'request',to:2},0)
    if(accept)b.post({action:'accept',to:1},1)
    b.post({action:'remove',to:1},2)
    const n=b.inbox.length
    a.post({action:'request',to:2},3000)
    a.post({action:'message',to:2,text:'hello'},4000)
    assert.equal(b.inbox.length,n)
    b.post({action:'block',to:1},5000)
    relay(a,clients,{chat:'public'},send,6000)
    assert.equal(b.inbox.at(-1).state,'blocked')
    assert.equal(c.inbox.at(-1).chat,'public')
  }
})
