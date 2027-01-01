import {DurableObject} from 'cloudflare:workers'
import {campusVersion,enter,tick} from '../room.js'
import {loadProfile} from '../profile.js'

export default {
 fetch(request,env){
   const url=new URL(request.url)
   if(env.ENABLED!=='true'||url.pathname!=='/room'||url.search)return new Response(null,{status:404})
   if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426})
   const origin=request.headers.get('Origin')
   if(!env.DECK_ORIGIN||!origin||(origin!==env.DECK_ORIGIN&&origin!==env.ADMIN_ORIGIN))return new Response(null,{status:403})
   return env.ROOMS.get(env.ROOMS.idFromName('pilot-v1')).fetch(request)
 }
}

const send=(c,data)=>c.send(JSON.stringify(data))

// Translate the small subset of Node socket events used by the shared simulation.
function adapter(socket){
 const closes=[],messages=new Set()
 let closed=false
 const client={
   get readyState(){return closed?3:socket.readyState},
   get bufferedAmount(){return socket.bufferedAmount??0},
   on(event,fn){if(event==='message')messages.add(fn)},
   off(event,fn){messages.delete(fn)},
   once(event,fn){if(event==='close')closes.push(fn)},
   send(data){
     if(client.readyState!==1)return
     try{socket.send(data)}catch{client.close(4010)}
   },
   close(code){
     if(closed)return
     closed=true
     try{socket.close(code)}catch{}
     messages.clear()
     for(const fn of closes)fn()
   },
   receive(data){for(const fn of [...messages])fn(data,false)}
 }
 socket.addEventListener('error',()=>client.close(4010))
 socket.addEventListener('close',()=>client.close(1000))
 return client
}

export class Campus extends DurableObject {
 clients=new Set()
 sessions=new Map()
 connections=0
 counter=0
 empty(){clearInterval(this.timer);this.timer=null;this.previous=null}

 async fetch(request){
   const checkOnly=request.headers.get('Origin')!==this.env.DECK_ORIGIN
   if(this.connections>=25)return new Response(null,{status:429})
   const [browser,socket]=Object.values(new WebSocketPair())
   socket.accept()
   const c=adapter(socket)
   this.connections++
   const deadline=setTimeout(()=>c.close(4003),10000)
   c.once('close',()=>{this.connections--;clearTimeout(deadline)})
   let started=false,start=0,count=0
   socket.addEventListener('message',({data})=>{
     const now=Date.now()
     if(now-start>=1000){start=now;count=0}
     if(++count>45)return c.close(4008)
     if(typeof data!=='string'||data.length>(started?512:8192))return c.close(4003)
     if(started)return c.receive(data)
     started=true
     if(data==='caleb-life:check:v1')return void this.check(c)
     if(checkOnly)return c.close(4003)
     this.authenticate(c,data,deadline).catch(()=>c.close(4010))
   })
   return new Response(null,{status:101,webSocket:browser})
 }

 // Never forward player credentials during a dashboard check. The bridge
 // reports its own project, independently of the browser's configuration.
 async check(c){
   try{
     const r=await this.bridge({method:'GET'})
     const project=r.ok?(await r.json()).project:null
     send(c,{service:'caleb-life:v1',campus:campusVersion,pilotOnly:true,
       ready:typeof project==='string'&&!!project,project})
     c.close(1000)
   }catch{c.close(4010)}
 }

 bridge(options){
   const req=new Request('https://calebdeck.com/api/auth/life-pilot',{
     ...options,redirect:'manual',signal:AbortSignal.timeout(options.method==='GET'?6500:8000)
   })
   return this.env.LOCAL_BRIDGE?this.env.LOCAL_BRIDGE.fetch(req):fetch(req)
 }

 async authenticate(c,token,deadline){
   if(!/^[A-Za-z0-9._-]+$/.test(token))return c.close(4003)
   const request=async profile=>{
     const r=await this.bridge({
       method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
       body:JSON.stringify({profile})
     })
     if(r.status===403)c.close(4003)
     if(!r.ok)throw Error('Pilot unavailable')
     return r.json()
   }
   const {uid,exp,profile}=await request()
   if(c.readyState!==1)return
   const ttl=exp*1000-Date.now()
   if(!uid||!Number.isFinite(ttl)||ttl<=0||this.sessions.has(uid))return c.close(4003)
   clearTimeout(deadline)
   this.sessions.set(uid,c)
   const expiry=setTimeout(()=>c.close(4001),Math.min(ttl,3600000))
   c.once('close',()=>{this.sessions.delete(uid);clearTimeout(expiry)})
   const ref={get:async()=>({data:()=>profile}),set:request}
   await loadProfile(c,ref,send,p=>{
     c.profile=p
     enter(this,c,ref,++this.counter,send)
     this.timer??=setInterval(()=>tick(this,Date.now()),50)
   })
 }
}
