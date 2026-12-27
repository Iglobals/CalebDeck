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
 const service='caleb-life:v1'
 reply=JSON.stringify({service,project:'other',ready:true})
 await assert.rejects(check(),/projects differ/)
 reply=JSON.stringify({service,project:'pilot',ready:false})
 await assert.rejects(check(),/Firestore/)
 reply=JSON.stringify({service,project:'pilot',ready:true})
 closed=false
 assert.equal(await check(),false)
 assert.equal(closed,true)
 reply=JSON.stringify({service,project:'pilot',ready:true,pilotOnly:true})
 assert.equal(await check(),true)
})
