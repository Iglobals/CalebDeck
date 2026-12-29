// Local, disposable profiles. No Firebase, production tokens or durable data.
import http from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import {WebSocketServer} from 'ws'
import {loadProfile,savedProfile} from '../profile.js'
import {enter,tick} from '../room.js'

const host=process.env.CODEX_PREVIEW_HOST
const port=Number(process.env.PORT||3000)
if(host&&!/^[a-z0-9-]+--preview\.chatgpt\.site$/.test(host))throw Error('Use the owner-only preview hostname')
const assets=new URL('../../public/assets/caleb-life/',import.meta.url)
const names=new Set(readdirSync(assets).filter(name=>/\.(js|html|css|svg)$/.test(name)))
const server=http.createServer((req,res)=>{
  const name=req.url==='/'?'index.html':req.url.slice(1)
  if(!names.has(name)){res.writeHead(404);res.end();return}
  let content=readFileSync(new URL(name,assets),'utf8')
  // Replace only the parent handshake in this development response.
  if(name==='game.js'){
    content=content.replace("if(window.parent!==window)window.parent.postMessage('life-ready',location.origin)",
      "window.postMessage({pilot:true,endpoint:location.origin.replace('http','ws')+'/room',token:localStorage.demoIdentity||'null',uid:'preview'},location.origin)")
      .replace("if(!endpoint.startsWith('wss://'))return","if(endpoint!==location.origin.replace('http','ws')+'/room')return")
      .replace('if(account.receive(m))return','if(m.profileSaved||m.appearanceSaved||m.profile)localStorage.demoIdentity=JSON.stringify(m.profileSaved||m.appearanceSaved||m.profile);if(account.receive(m))return')
  }
  res.writeHead(200,{'Content-Type':({'js':'text/javascript','css':'text/css','svg':'image/svg+xml','html':'text/html'})[name.split('.').pop()]+'; charset=utf-8',
    'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' "+(host?'wss://'+host:'ws://127.0.0.1:'+port)+"; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"})
  res.end(content)
})
const sockets=new WebSocketServer({noServer:true,maxPayload:512})
const room={clients:new Set(),empty(){clearInterval(this.timer);this.timer=null;this.previous=null}}
let serial=0
const send=(c,m)=>{if(c.readyState===1)c.send(JSON.stringify(m))}
server.on('upgrade',(req,socket,head)=>{
 const origin=req.headers.origin
 if(req.url!=='/room'||sockets.clients.size>=25||
   !(origin==='http://127.0.0.1:'+port || (host&&origin==='https://'+host)))return socket.destroy()
 sockets.handleUpgrade(req,socket,head,c=>{
   c.on('error',()=>c.terminate())
   const timeout=setTimeout(()=>c.terminate(),10000)
   c.once('close',()=>clearTimeout(timeout))
   c.once('message',raw=>{
     clearTimeout(timeout)
     let saved
     try{saved=savedProfile(JSON.parse(raw.toString()))}catch{}
     const ref={get:async()=>({data:()=>saved}),set:async data=>{saved=data}}
     loadProfile(c,ref,send,profile=>{
       c.profile=profile
       enter(room,c,ref,++serial,send)
       room.timer??=setInterval(()=>tick(room,Date.now()),50)
     }).catch(()=>c.close(4010))
   })
 })
})
server.listen(port,host?'0.0.0.0':'127.0.0.1')
