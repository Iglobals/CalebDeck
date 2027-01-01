import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkGameServer} from '../src/hooks/checkGameServer.ts'

test('admin checks send no credentials and require a matching ready service',async t=>{
 const original=globalThis.WebSocket
 t.after(()=>{globalThis.WebSocket=original})
 let reply,closed
 globalThis.WebSocket=class {
   constructor(){queueMicrotask(()=>this.onopen())}
   send(message){
     assert.equal(message,'caleb-life:check:v1')
     if(!reply)return this.onclose()
     this.onmessage({data:reply})
   }
   close(){closed=true}
 }
 const check=()=>checkGameServer('wss://campus.example/room','pilot')
 await assert.rejects(check(),/reach/)
 reply='bad'
 await assert.rejects(check(),/reach/)
 const handshake={service:'caleb-life:v1',campus:2,project:'pilot',ready:true,pilotOnly:false}
 for(const [fields,reason] of [
   [{project:'other'},/projects differ/],
   [{ready:false},/Firebase/],
   [{campus:undefined},/versions differ/],
   [{campus:1},/versions differ/],
   [{pilotOnly:undefined},/access policy/],
   [{pilotOnly:'false'},/access policy/]
 ]){
   reply=JSON.stringify({...handshake,...fields})
   await assert.rejects(check(),reason)
 }
 reply=JSON.stringify(handshake)
 closed=false
 assert.equal(await check(),false)
 assert.equal(closed,true)
 reply=JSON.stringify({...handshake,pilotOnly:true})
 assert.equal(await check(),true)
})
