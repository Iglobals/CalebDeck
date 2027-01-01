import {makeCamera} from './camera-mode.js'
import {daylight,timeOfDay} from './daylight.js'
import {accountUI,playerName} from './account.js'
import {makePhone} from './phone.js'
import {interior,fabrics} from './rooms.js'
import {buildCampus} from './tour-scene.js'
import {atmosphere} from './atmosphere.js'
import {inside,point,facing,local,furnished,obstacles} from './world.js'
import {ayoTable} from './ayo-ui.js'
import {social} from './social.js'
import {campus} from './campus.js'
import {challenge} from './rush.js'
import {model,pose,release,stride} from './student.js'
import {fitting,closeStudio,renderStudio} from './fitting.js'
import {roster,movementSender} from './network.js'
import {places,zone,free,advance} from './world.js'
const mobile=matchMedia("(pointer:coarse)").matches
const T=THREE,$=id=>document.getElementById(id),scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.08,310),r=new T.WebGLRenderer({antialias:!mobile,canvas:$('game')})
r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;r.shadowMap.enabled=!mobile;r.shadowMap.type=T.PCFSoftShadowMap
// Sky and static ground shading work without a mobile shadow-map pass.
scene.fog=new T.FogExp2(0xf5eedf,.014)
const sun=new T.DirectionalLight(0xffe2b8,2.28)
sun.position.set(-24,38,20);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-36,right:36,bottom:-36,top:36,far:100})
sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.024
const fill=new T.HemisphereLight(0xeef7ff,0xffdfd1,1.86)
scene.add(sun,fill)
const panes=[]
const pi=Math.PI
const campusScene=buildCampus(T,scene,panes)
const effects=atmosphere(T,scene,campusScene,mobile)
const light=daylight(scene,sun,fill,panes)

const exterior=scene.children.filter(o=>!o.isLight)
const rooms=new Map()
let indoors=0,walking=null,compatible=false
let hall,viewFlat,hasRoommates=false
const flatOf=player=>hall?Math.floor(hall.beds.indexOf(player)/4):0
const myRoom=()=>204+flatOf(id)
const letter=()=> 'ABCD'[hall.beds.indexOf(id)%4]
let draftStyle=null,bedFrame=""
let storageKey='calebLife.davidHall.v1',appearanceKey='look'
function rememberBed(){
 const bed=hall.beds.indexOf(id)
 if(bed<0||!hall.styles)return false
 try{
   localStorage.setItem(storageKey,JSON.stringify({bed,style:hall.styles[bed]}))
   return true
 }catch{return false}
}
function restoreBed(){
 try{
   const saved=JSON.parse(localStorage.getItem(storageKey))
   if(saved)send({hall:{restore:true,bed:hall.beds.indexOf(id),style:saved.style}})
 }catch{}
}
function updateHall(){
 bedFrame=""
 if(!hall)return
 const flat=flatOf(id)
 const styles=hall.styles?.slice(flat*4,flat*4+4)??[]
 if(draftStyle!==null)styles[hall.beds.indexOf(id)%4]=draftStyle
 rooms.get(2)?.userData.hall(flat,hall.lights[flat],styles)
}
function editBunk(){
 const bed=hall.beds.indexOf(id)
 draftStyle=hall.styles[bed]??[1,2,0,0][bed%4]
 menu('Bunk '+letter()+'   /   '+myRoom())
 panel.className='decor'
 panel.innerHTML='<p>Duvet <span></span></p><div></div><p>Bedside shelf</p><div></div>'
 const [colors,props]=panel.querySelectorAll('div')
 function preview(code){
   draftStyle=code
   panel.querySelector('span').textContent=fabrics[code%6][0]
   for(const [group,selected] of [[colors,code%6],[props,Math.floor(code/6)]]){
     Array.from(group.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===selected))
   }
   updateHall()
 }
 fabrics.forEach(([name,color],i)=>{
   const swatch=button('',()=>preview(draftStyle-draftStyle%6+i),colors)
   swatch.style.background=color
   swatch.setAttribute('aria-label',name)
 })
 ;['None','Books','Plant','Lamp'].forEach((name,i)=>button(name,()=>preview(draftStyle%6+i*6),props))
 button('Save decor',()=>{
   if(ws?.readyState!==1||!hall)return toast('Reconnecting. Try again shortly.')
   send({hall:{style:draftStyle}})
   dialog.close()
 }).className='saveDecor'
 preview(draftStyle)
}
function focusBed(){
 // This camera excludes moving avatars. Only redraw on layout or room changes.
 const key=[innerWidth,innerHeight,dialog.offsetHeight,draftStyle].join()
 if(key===bedFrame)return
 bedFrame=key
 const bed=hall.beds.indexOf(id)%4
 const side=bed%2?1:-1,depth=bed<2?4:8.5
 const dist=Math.max(3,3.45/camera.aspect*.59)
 const pos=point(2,side*(4.8-dist),depth-.44)
 const target=point(2,side*4.8,depth)
 camera.position.set(pos.x,1.99,pos.z)
 camera.lookAt(target.x,1.31,target.z)
 const offset=Math.round(dialog.offsetHeight*.48)
 camera.setViewOffset(innerWidth,innerHeight,0,offset,innerWidth,innerHeight)
 const actors=[...players.values(),...classmates].filter(o=>o.body.visible)
 actors.forEach(o=>o.body.visible=false)
 r.render(scene,camera)
 actors.forEach(o=>o.body.visible=true)
 camera.clearViewOffset()
}
function roomMenu(flat=flatOf(id)){
 viewFlat=flat
 menu('David Hall')
 panel.className='bunks'
 const bar=document.createElement('div')
 panel.append(bar)
 button('‹',()=>roomMenu((flat+6)%7),bar).ariaLabel='Previous room'
 const title=document.createElement('strong')
 title.textContent='Room '+(204+flat)
 bar.append(title)
 button('›',()=>roomMenu((flat+1)%7),bar).ariaLabel='Next room'
 const info=document.createElement('p')
 info.textContent='Your bunk · '+myRoom()+' / '+letter()+'   ·   Held until disconnect'
 panel.append(info)
 const plan=document.createElement('div')
 plan.className='floorPlan'
 panel.append(plan)
 for(const i of [2,3,0,1]){
   const index=flat*4+i,guest=hall.beds[index],mine=guest===id
   const seat=button('Bunk '+ 'ABCD'[i],()=>{
     if(mine&&onBed())return day()
     dialog.close()
     send({hall:index})
   },plan)
   seat.disabled=!!guest&&!mine
   seat.classList.toggle('own',mine)
   const status=document.createElement('small')
   const pos=players.get(guest)?.p
   const here=pos&&inside(pos.x,pos.z)===2
   status.textContent=mine?(onBed()?'Your bed':'Go to bed'):guest?playerName(guest)+(here?' · Here':' · Away'):'Move here'
   seat.append(status)
 }
 if(flat!==flatOf(id))button('Back to my room',()=>roomMenu())
 else{
   if(hall.styles)button('Decorate my bunk',editBunk)
   button(hall.lights[flat]?'Dim lights':'Turn lights up',()=>{send({hall:'light'});dialog.close()})
   button('Room chat',chat)
   if(onBed())button('Rest · My day',day)
 }
}
function onBed(){
 if(!me||me.p.emote!=='Sit')return false
 const {x,z}=me.p
 return (Math.abs(local(2,x,z).v-4)<.1||Math.abs(local(2,x,z).v-8)<.1)&&Math.abs(Math.abs(local(2,x,z).u)-3)<.1
}
function switchRoom(next){
 if(next===indoors)return
 const old=indoors
 if(old) rooms.get(old).visible=false
 indoors=next
 if(next&&!rooms.has(next)){
   const room=interior(next)
   rooms.set(next,room);scene.add(room)
 }
 if(next===2)updateHall()
 if(next)rooms.get(next).visible=true
 exterior.forEach(o=>o.visible=!next)
 document.body.classList.toggle('indoors',!!next)
 yaw=facing(next||old)+(next?0:pi)
 pitch=next?.27:.16
 intro=false
 if(next)toast(places[next][0]+(next===2?' · Room '+myRoom():''))
}
// Local background characters are never included in online presence.
const classmates=[[3,2,2,0],[2,1,1,0],[1,3,0,1]].map(outfit=>model(scene,outfit))
function animateClassmates(t,dt){
 classmates.forEach((o,i)=>{
  if(indoors){
   // Local residents are scenery. Only live players carry guest name tags.
   const spots=indoors===2?(hasRoommates?[]:[[-1.5,8.25,pi,false]]):
     indoors===3?[[3.42,4,-pi/2,true],[-3.42,4,pi/2,true],[2,8.52,pi,false]]:
     [[-2.63,2.88,0,false],[3.95,5.84,0,false]]
   if(indoors===3&&ayo.practice()&&![...players.values()].some(r=>r!==me&&r.p.emote==='Sit'&&inside(r.p.x,r.p.z)===3)){
     const seat=local(3,me.p.x,me.p.z).u<0?2:-2
     const rival=2-(ayo.level()??0)
     spots[rival]=[seat,6,seat===2?pi/2:-pi/2,true]
   }
   const spot=spots[i]
   o.body.visible=!!spot
   if(!spot)return
   const [u,v,a,seated]=spot
   const {x,z}=point(indoors,u,v)
   o.body.position.set(x,0,z)
   o.body.rotation.y=facing(indoors)+a
   pose(o,t+i,0,false,seated)
   if(indoors===2 && seated)o.g.position.y+=.29
   return
  }
  o.body.visible=true
  const a=t*.22+i*2.12
  const before=o.body.position.z
  o.body.position.set(i===0?-3.4:i===1?3.5:24.5,.04,i===2?-47+Math.sin(a)*11:23+Math.sin(a)*12)
  o.body.rotation.y=Math.cos(a)>0?pi:0
  pose(o,t,stride(o,dt,Math.abs(before-o.body.position.z)))
 })
}
let bags={}
function student(look,guest){

 const rig=model(scene,look,guest===id,bags[guest]),{body}=rig
 rig.bag=bags[guest]||0
 if(guest!==id){
 const c=document.createElement('canvas');c.width=256;c.height=64
 const ctx=c.getContext('2d');ctx.fillStyle='#112249';ctx.beginPath();ctx.roundRect(0,0,256,64,32);ctx.fill()
 ctx.fillStyle='white';ctx.font='bold 32px Arial';ctx.textAlign='center';ctx.fillText(playerName(guest),128,43,242)
 let tag=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c)}));tag.scale.set(1.3,.325,1);tag.position.y=3.06;body.add(tag);body.userData.tag=tag
 }
 rig.alias=playerName(guest)
 return rig
}
const players=new Map(),visited=new Set(),keys={},dialog=document.querySelector('dialog'),panel=document.querySelector('section')
let me,id,ws,yaw=0,pitch=.16,jx=0,jz=0,look=[0,0,0,0],timer,area=0
if(look.length===3)look.push(0)
let faceUntil=0,intro=true,appearanceSync=false,savedDecor=false
function toast(t){$('toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3000)}
function send(o){if(ws?.readyState===1)ws.send(JSON.stringify(o))}
function removeStudent(body){
 const tag=body.userData.tag
 if(tag){tag.material.map.dispose();tag.material.dispose()}
 release(body)
}
function connect(){
 if(window.parent!==window)window.parent.postMessage('life-ready',location.origin)
}
window.addEventListener('message',event=>{
 if(event.origin!==location.origin||event.source!==window.parent||!event.data?.pilot||ws?.readyState<2)return
 const {endpoint,token,uid}=event.data
 storageKey='calebLife.hall.'+uid
 appearanceKey='calebLife.look.'+uid
 try{
   const saved=JSON.parse(localStorage.getItem(appearanceKey))
   if(Array.isArray(saved)&&[4,11].includes(saved.length)&&saved.every(x=>Number.isInteger(x)&&x>=0&&x<4))look=saved
 }catch{}
 if(!endpoint.startsWith('wss://'))return
 const receivePlayers=roster(),features=new Map()
 sendMovement=movementSender(send)
 ws=new WebSocket(endpoint)
 ws.onopen=()=>ws.send(token)
 ws.binaryType='arraybuffer'
 ws.onclose=e=>{photoMode.reset();phone.reset();ayo.reset(false);if([4010,4005,4004,4003].includes(e.code)){dialog.close();window.parent.postMessage({lifeClosed:e.code},location.origin);return}$('online').textContent='Reconnecting';setTimeout(connect,2400)}
 ws.onmessage=e=>{
 let m=typeof e.data==='string'?JSON.parse(e.data):{players:receivePlayers(e.data)}
 if(m.features){
   for(const [key,values] of Object.entries(m.features))features.set(Number(key),values)
   return
 }
 if(account.receive(m))return
 if(m.work){phone.receive(m.work);return}
 if(m.bags){bags=m.bags;return}
 if(m.ayo){
   ayo.receive(m.ayo)
   if(m.ayo.approaching){intro=false;if(!atBoard())walking='table'}
   if(m.ayo.closed)walking=null
   return
 }
 if(m.appearanceError){toast(m.appearanceError);return}
 if(m.appearanceSaved){
   if(m.field==='decor')rememberBed()
   const item=m.field==='look'?'Look':'Decor'
   toast(item+(window.parent===window?' saved in this preview':' saved to your Caleb Life profile'))
   return
 }
 if(m.decorSaved){toast(rememberBed()?'Decor saved on this device':'Decor applied for this session');return}
 if(m.hall){
   const first=!hall
   const previous=hall?.beds.indexOf(id)
   hall=m.hall
   if(first&&hall.styles&&!savedDecor)restoreBed()
   if(!first&&previous!==hall.beds.indexOf(id)&&indoors===2)rememberBed()
   const start=flatOf(id)*4
   hasRoommates=hall.beds.slice(start,start+4).some(guest=>guest&&guest!==id)
   updateHall()
   if(dialog.open&&panel.classList.contains('bunks'))roomMenu(viewFlat)
   return
 }
 if(m.walkNotice){toast(m.walkNotice);return}
 if(m.walking!==undefined){walking=m.walking;intro=false;return}
 if(m.arrived!==undefined){
   faceUntil=performance.now()+850
   walking=null
   if(m.arrived===11||m.arrived===12) setTimeout(()=>{if(!dialog.open&&me?.p.emote==='Sit'&&inside(me.p.x,me.p.z)===3)ayo.open()},350)
   return
 }
 if(m.id&&m.campus!==2){
   menu('Campus update required')
   panel.textContent='This server is running the earlier campus. Reconnect after the room update.'
   ws.onmessage=null
   return
 }
 if(m.id){
   bags={};phone.reset()
   if(draftStyle!==null)dialog.close()
   hall=null;compatible=m.interiors===true;walking=null
   ayo.reset(m.ayoReady===true);socialUI.reset(m.nearbyChat===true,m.roomFriends===true)
   appearanceSync=m.appearanceSync===true
   if(m.profile?.look)look=m.profile.look
   savedDecor=Number.isInteger(m.profile?.decor)
   id=m.id;send({look,deltas:1});return
 }
 if(m.direct||m.contact||m.socialError){socialUI.contact(m);phone.refresh();return}
 if(m.chatError){if($('notice'))$('notice').textContent=m.chatError;else toast(m.chatError);return}
 if(m.chat){socialUI.receive(m);return}
 if($('online').textContent!==m.players.length+' online')$('online').textContent=m.players.length+' online'
 for(let [i,o] of players)if(!m.players.some(p=>p.id===i)){removeStudent(o.body);players.delete(i);features.delete(i)}
 for(const base of m.players){
 const p={...base,look:[...base.look,...(features.get(base.id)||[])]}
 let o=players.get(p.id)
 if(!o||o.alias!==playerName(p.id)||o.look!==String(p.look)||o.bag!==(bags[p.id]||0)){
 if(o)removeStudent(o.body)
 o=student(p.look,p.id);players.set(p.id,o);o.body.position.set(p.x,0,p.z)
 }
 o.p=p
 if(p.id===id){
 me=o;area=zone(p.x,p.z);if($('place').textContent!==places[area][0])$('place').textContent=places[area][0]
 let [,x,z]=places[area]
 updateDay(p);if(furnished(area)&&!visited.has(area)&&Math.hypot(p.x-x,p.z-z)<3.8){
 visited.add(area);$('score').textContent=visited.size+'/5';$('bar').value=visited.size
 let next=places.find((v,i)=>furnished(i)&&!visited.has(i))
 $('goal').textContent=next?'Visit '+next[0]:'Campus explorer!'
 toast(next?'✓ '+places[area][0]+' discovered':'★ Campus tour complete!')
 }
 }
 }
 }
})
const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>'
$('activities').innerHTML=icon('M2 8l10-5 10 5-10 5zM6 10v6q6 5 12 0v-6M22 8v8')+'Campus'
function menu(name){
 photoMode.close()
 panel.className=''
 $('menuTitle').textContent=name
 panel.replaceChildren()
 dialog.scrollTop=0
 if(!dialog.open)dialog.showModal()
}
function button(text,fn,parent=panel){let b=document.createElement('button');b.textContent=text;b.onclick=fn;parent.append(b);return b}
$('close').onclick=()=>dialog.close()
dialog.addEventListener('close',()=>{
 if(draftStyle!==null){draftStyle=null;updateHall()}
})
function walk(index){
 if(!compatible){toast('Room update required. Reconnect to enter.');return}
 atlas.cancel()
 if(dialog.open)dialog.close()
 intro=false
 send({walk:index})
}
function travel(){atlas.open()}
$('quest').onclick=$('where').onclick=travel
function chat(){socialUI.chat()}
function avatar(){
 fitting(look,(next,headset)=>{
 if(me)me.phones.visible=headset
 look=next;try{localStorage.setItem(appearanceKey,JSON.stringify(look))}catch{};send({look,saveLook:appearanceSync});intro=true
 })
}
function emotes(){menu('Emotes');for(let emote of ['Wave','Dance','Sit'])button(emote,()=>{send({emote});dialog.close()})}
function friends(){socialUI.people()}
$('help').onclick=()=>{menu('Play your campus');panel.textContent='Walk with WASD, arrows or the joystick. Hold Shift to run. Drag the scene to look around. Open Map to find landmarks. Choose Walk inside for furnished buildings, Walk here for outdoor stops, or Directions to follow the gold dots. Move manually to take control. Tap People to find a player’s area. Area chat reaches your location. Nearby reaches anyone within 8 m. Mute hides a guest’s messages for this session. Keep personal details private.'}
;['Map','People','Chat','Emotes','Avatar'].forEach((name,i)=>{
 let b=button(name,[travel,friends,chat,emotes,avatar][i],document.querySelector('nav'))
 b.innerHTML=icon(['M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16','M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-2a7 5 0 0 1 14 0v2M17 4q6 3 0 7M19 15q4 1 3 6','M4 3h16q2 0 2 2v11q0 2-2 2H9l-6 4V5q0-2 1-2M8 9h9M8 13h6','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 14q4 6 8 0M9 9v1M15 9v1','M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z'][i])+name
})
const startAyo=()=>{
 if(ayo.busy() || atBoard())ayo.open()
 else walk('table')
}
function atBoard(){
 return me && inside(me.p.x,me.p.z)===3 && me.p.emote==='Sit' && Math.abs(local(3,me.p.x,me.p.z).v-6)<.25 && Math.abs(Math.abs(local(3,me.p.x,me.p.z).u)-2)<.25
}
$('exitRoom').onclick=()=>walk(indoors)
$('interact').onclick=()=>{
 if(walking!==null&&ayo.busy()){ayo.open();return}
 if(walking!==null){send({walk:'stop'});walking=null;return}
 if(indoors&&indoors===phone.task())return phone.shoot()
 if(!indoors)return walk(area+5)
 if(indoors===3)return startAyo()
 if(indoors===2&&hall)return roomMenu()
 if(indoors===2&&me.p.emote!=='Sit')return walk('bed')
 day()
}
const rush=challenge({scene,menu,button,dialog,look:()=>look,players,send,
 hideExtras:hidden=>{
   classmates.forEach(o=>o.body.visible=!hidden)
   if(indoors){
     rooms.get(indoors).visible=!hidden
     exterior.forEach(o=>o.visible=hidden)
   }
 },
 reset:()=>{
 if(me){removeStudent(me.body);const next=student(look,id);next.p=me.p;next.body.position.copy(me.body.position);players.set(id,next);me=next}
 prev=0;lastFrame=''}})
onkeydown=e=>{
 if(photoMode.active){
   if(e.key==='Escape')photoMode.close()
   if(e.key===' '&&e.target===document.body&&!e.repeat)$('takeShot').click()
   return
 }
 if(rush.key(e))return;if(!$('studio').hidden){if(e.key==='Escape')closeStudio();return}if(dialog.open)return;keys[e.key.toLowerCase()]=1;if(e.key.toLowerCase()==='m')travel();if(e.key.toLowerCase()==='f')day();if(e.key==='Enter'){e.preventDefault();chat()}}
onkeyup=e=>delete keys[e.key.toLowerCase()]
onblur=()=>{for(let k in keys)delete keys[k];jx=jz=0}
let canvas=$('game'),stick=$('stick')
let cx=0,cy=0,dragging=false
canvas.onlostpointercapture=()=>{dragging=false}
canvas.onpointerdown=e=>{dragging=true;cx=e.clientX;cy=e.clientY;canvas.setPointerCapture(e.pointerId)}
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw-=(e.clientX-cx)*.006;cx=e.clientX;pitch=Math.max(-.07,Math.min(.86,pitch+(e.clientY-cy)*.004));cy=e.clientY}}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
stick.onpointermove=e=>{
 if(!stick.hasPointerCapture(e.pointerId))return
 let a=stick.getBoundingClientRect(),x=e.clientX-a.left-55,z=e.clientY-a.top-55,n=Math.max(37,Math.hypot(x,z));jx=x/n;jz=z/n
 stick.firstChild.style.transform='translate('+jx*37+'px,'+jz*37+'px)'
}
stick.onlostpointercapture=()=>{jx=jz=0;stick.firstChild.style.transform=''}
let sendMovement=movementSender(send),wasMoving=false,prev=0,stopTime=0
function input(){
 if(photoMode.active||ayo.locked()||dialog.open||ws?.readyState!==1||document.hidden)return {x:0,z:0}
 const x=jx+(keys.d||keys.arrowright||0)-(keys.a||keys.arrowleft||0)
 const z=jz+(keys.s||keys.arrowdown||0)-(keys.w||keys.arrowup||0)
 const n=Math.max(1,Math.hypot(x,z)),c=Math.cos(yaw),s=Math.sin(yaw)
 return {x:(x*c+z*s)/n,z:(z*c-x*s)/n,run:!!keys.shift||Math.hypot(jx,jz)>.95}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){onblur();send({x:0,z:0})}})
onresize=()=>{camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<1?Math.min(88,2*Math.atan(.35/camera.aspect)*180/pi+5):64;camera.updateProjectionMatrix();r.setPixelRatio(Math.min(devicePixelRatio,mobile?1:1.35,1100/innerWidth));r.setSize(innerWidth,innerHeight,false)}
onresize();connect()
let lastFrame='',prevTime=0
function turn(body,angle,dt){
 const delta=angle-body.rotation.y
 body.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*20))
}
function draw(ms){
 requestAnimationFrame(draw)
 if(rush.draw(r,ms)||renderStudio(r,ms*.001)||!me)return
 // Keep room updates flowing under the phone without rendering campus at full speed.
 if(dialog.open&&panel.classList.contains('atlas')){
   atlas.update(ms,yaw);return
 }
 if(phone.active()&&ms-prev<240)return
 const dt=Math.min(.06,(ms-prev)/1000);prev=ms
 if(!dialog.open)yaw+=dt*1.6*((keys.q||0)-(keys.e||0))
 const cmd=input(),moving=!!(cmd.x||cmd.z)
 if(moving)walking=null
 sendMovement(cmd,ms)
 if(moving!==wasMoving){
   if(!moving)stopTime=ms
   wasMoving=moving
 }
 let t=ms*.001
 const room=inside(me.p.x,me.p.z)
 if(room===3&&rooms.has(3))rooms.get(3).userData.updateSeeds(ayo.board())
 switchRoom(room)
 light(photoMode.active?photoMode.tone:timeOfDay(hour),room,t)
 animateClassmates(t,dt)
 const nearDoor=!room&&furnished(area)&&Math.hypot(me.p.x-places[area][1],me.p.z-places[area][2])<4
 const use=$('interact')
 const label=walking!==null?'Stop walking':nearDoor?'Enter '+places[area][0]:
   room&&room===phone.task()?'Take photo':room===3?(atBoard()?'Play Ayo':'Sit at Ayo table'):room===2&&hall?'My room · '+myRoom():room===2?(me.p.emote==='Sit'?'Rest on bed':'Go to bed'):room?actions[room]:''
 if(use.textContent!==label){use.textContent=label;use.hidden=!label}
 if((walking!==null&&me.p.move||ms<faceUntil)&&!moving&&!dragging&&!photoMode.active){
   const angle=me.p.a-yaw
   yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*4))
 }
 if(moving){intro=false;faceUntil=0}
 for(const rig of players.values()){
 const {body,p}=rig
 const v=body.position,local=p.id===id
 const oldX=v.x,oldZ=v.z
 const error=Math.hypot(p.x-v.x,p.z-v.z)
 if(error>4)v.set(p.x,0,p.z)
 if(local&&moving){
   advance(v,cmd.x,cmd.z,dt*(cmd.run?4.6:2.15))
   turn(body,Math.atan2(-cmd.x,-cmd.z),dt)
 }
 if(!local||!moving&&ms-stopTime>140||error>1.6){
   const blend=1-Math.exp(-dt*(local?9:16))
   v.x+=(p.x-v.x)*blend;v.z+=(p.z-v.z)*blend
   if(local&&intro)body.rotation.y=0
   else if(!local||!moving)turn(body,p.a,dt)
 }
 if(!local){
   if(body.userData.tag)body.userData.tag.visible=!photoMode.active
   body.visible=(room!==2||flatOf(id)===flatOf(p.id))&&inside(p.x,p.z)===room&&v.distanceToSquared(me.body.position)<(mobile?256:1024)
   if(!body.visible)continue
 }
 const travel=Math.hypot(v.x-oldX,v.z-oldZ)
 const dance=p.emote==='Dance',sit=p.emote==='Sit'
 const swing=dance?Math.sin(t*9)*.45:stride(rig,dt,travel,local&&moving?cmd.run:travel>dt*3)
 if(local&&photoMode.active&&!sit){
   body.rotation.y=yaw+pi-.18
   pose(rig,t,0,photoMode.pose===2,false,photoMode.pose===1)
 }else pose(rig,t,swing,dance,sit,p.emote==='Wave')
 if(room===2 && sit && [4,8].some(v=>Math.abs(local(2,p.x,p.z).v-v)<.1) && Math.abs(Math.abs(local(2,p.x,p.z).u)-3)<.1){
   rig.g.position.y+=.28
   rig.g.position.z=.84
 }else rig.g.position.z=0
 }
 atlas.update(ms,yaw)
 let {x,z}=me.body.position,s=Math.sin(yaw),c=Math.cos(yaw),d=.3
 if(room){
   // A cutaway from the entrance side keeps the avatars in view at the threshold.
   const home=facing(room)
   if(atBoard() && walking===null && !dragging){
     const diff=home-yaw
     yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*6))
   }
   const delta=Math.atan2(Math.sin(yaw-home),Math.cos(yaw-home))
   yaw=home+Math.max(-1.02,Math.min(1.02,delta))
   const center=point(room,0,atBoard()?6:4)
   const close=atBoard()
   const follow=close?0:.69
   const px=center.x+(x-center.x)*follow,pz=center.z+(z-center.z)*follow
   const depth=close?5.32:5.65
   camera.position.set(px+Math.sin(yaw)*depth,3.4+pitch*2,pz+Math.cos(yaw)*depth)
   clampCamera(room)
   const seatedPanel=close&&dialog.open&&panel.classList.contains('ayoPanel')&&camera.aspect<.9
   camera.lookAt(px-Math.sin(yaw)*1.25,seatedPanel?-2.05:close?1.14:1.38,pz-Math.cos(yaw)*1.25)
 }else{
 while(d<(intro?5.6:5.48)&&freeCamera(x+s*d,z+c*d))d+=.1
 camera.position.set(x+s*d,1.92+d*(pitch+.13),z+c*d)
 camera.lookAt(x-s*3,1.53-3*pitch+(intro?.65:.48),z-c*3)
 }
 if(photoMode.active){
   if(!onBed()&&!atBoard()){
     const range=room?3.95:Math.max(.86,Math.min(4.3,d))
     camera.position.set(x+Math.sin(yaw)*range,1.93+pitch*2.8,z+Math.cos(yaw)*range)
     if(room){
       clampCamera(room)
     }
     camera.lookAt(x,1.26+(photoMode.zoom-1)*.46,z)
   }
   if(camera.zoom!==photoMode.zoom){
     camera.zoom=photoMode.zoom
     camera.updateProjectionMatrix()
   }
   effects.render(r,camera,photoMode.tone,room)
   photoMode.afterRender()
   return
 }
 if(room===2&&draftStyle!==null&&dialog.open&&panel.classList.contains('decor'))return focusBed()
 const frame=[room,innerWidth,innerHeight,yaw,pitch,...Array.from(players.values(),o=>[o.p.id,o.body.position.x.toFixed(3),o.body.position.z.toFixed(3),o.look,o.p.emote,o.p.move])].join()
 if(!moving&&frame===lastFrame&&ms-prevTime<(mobile?65:42)&&![...players.values()].some(o=>o.p.move||o.p.emote))return
 lastFrame=frame;prevTime=ms
 effects.render(r,camera,timeOfDay(hour),room)
 atlas.labels(ms,room)
}
function clampCamera(room){
 const p=local(room,camera.position.x,camera.position.z)
 const {x,z}=point(room,Math.max(-6.25,Math.min(6.25,p.u)),p.v)
 camera.position.x=x;camera.position.z=z
}
function freeCamera(x,z){
 return !inside(x,z)&&!obstacles.some(([a,b,w,d])=>Math.abs(x-a)<w/2+.12&&Math.abs(z-b)<d/2+.12)
}
requestAnimationFrame(draw)
// Local practice mode. These stats carry no persistent value.
let energy=70,points=0,hour=8,days=1,near=false
const actions=['Plan a study day','Study for a test','Take a nap','Eat jollof rice','Join rehearsal','Attend a lecture']
const cost=[0,25,-45,-30,15,35],gain=[0,3,0,0,1,4]
function updateDay(p){
 const [,x,z]=places[area]
 near=!!inside(p.x,p.z)||Math.hypot(p.x-x,p.z-z)<3.8
 syncDay()
}
function syncDay(){
 const key=[days,hour,energy].join('-')
 if($('day').dataset.line===key)return
 $('day').dataset.line=key
 $('gameDay').textContent='Day '+days
 $('gameTime').textContent=String(hour).padStart(2,'0')+':00'
 $('energy').textContent=energy+'%'
 $('day').classList.toggle('tired',energy<25)
 $('day').ariaLabel='Day '+days+' at '+hour+':00, '+energy+'% energy. View my day'
}
function day(){
 menu('Day '+days+' · '+hour+':00')
 panel.textContent='Energy '+energy+'%  •  Study points '+points+'/10. Earn 10 points by 18:00. Rest at David Hall or eat at the cafeteria to recover.'
 if(points>=10||hour>=18){
 panel.textContent=points>=10?'You made the honour roll!':'Classes are over. Try balancing your study time and breaks tomorrow.'
 button('Start next day',()=>{days++;energy=70;hour=8;points=0;syncDay();dialog.close()})
 }else if(near&&furnished(area)){
 let i=area
 if(i===2&&hall&&!onBed()){
   button(indoors===2?'Go to bed':'Walk to David Hall',()=>walk(indoors===2?'bed':7))
 }else button(actions[i]+' · 1 hour · '+(cost[i]>0?'−':'+')+Math.abs(cost[i])+'% energy',()=>{
 if(energy<cost[i]){panel.textContent='Low energy. Head to David Hall or the New Cafeteria.';button('Campus map',travel);return}
 energy=Math.min(100,energy-cost[i]);points+=gain[i];hour++;syncDay();day()
 })
 }
 if(area===3&&!$('ayo').hidden)button('Go to the Ayo table',startAyo)
 button('Campus map',travel)
}
$('day').onclick=day

const atlas=campus({camera,
  scene,players,self:()=>me,menu,button,panel,dialog,visited,actions,toast,day,
  travel:walk
})

// Keep the phone frame for apps opened from its dock. Direct HUD shortcuts
// still use the roomy standalone menus, including mandatory first sign-in.
function openPanel(title,kind,setup=false){
 if(!setup&&phone.active())return phone.openApp(title,kind)
 menu(title)
 panel.className=kind
 return panel
}
const socialUI=social({
  flatOf,players,self:()=>me,openPanel,dialog,button,locate:i=>atlas.open(i),
  send,connected:()=>ws?.readyState===1,toast
})
setInterval(()=>{if(dialog.open) socialUI.update()},350)

const account=accountUI({openPanel,dialog,send,toast,avatar})
let beforePhoto
const photoMode=makeCamera({
 start(){
   if(!me||ws?.readyState!==1||walking!==null||ayo.busy()){
     dialog.close()
     toast('Finish walking or playing Ayo before taking a photo.')
     return
   }
   dialog.close()
   beforePhoto={yaw,pitch,rotation:me.body.rotation.y}
   pitch=.07
   return {tone:timeOfDay(hour),place:places[area][0],seated:me.p.emote==='Sit'}
 },
 finish(){
   yaw=beforePhoto.yaw;pitch=beforePhoto.pitch
   me.body.rotation.y=beforePhoto.rotation
   camera.zoom=1;camera.updateProjectionMatrix()
   lastFrame=''
 },
 resetInput:()=>window.onblur(),
 album:()=>phone.gallery(),
 snap(tone){
   // Render only the shutter frame at higher resolution on small displays.
   const longer=Math.max(innerWidth,innerHeight)
   const scale=Math.min(2,1440/longer/r.getPixelRatio())
   const print=document.createElement('canvas')
   try{
     if(scale>1)r.setSize(innerWidth*scale,innerHeight*scale,false)
     effects.render(r,camera,photoMode.tone,indoors)
     const size=Math.min(1,1440/Math.max(r.domElement.width,r.domElement.height))
     print.width=Math.round(r.domElement.width*size);print.height=Math.round(r.domElement.height*size)
     print.getContext('2d').drawImage(r.domElement,0,0,print.width,print.height)
   }finally{
     if(scale>1){
       r.setSize(innerWidth,innerHeight,false)
       r.render(scene,camera)
     }
   }
   phone.keep({title:places[area][0]+' · '+tone,image:print})
   return print
 }
})
const phone=makePhone({
 openCamera:photoMode.open,
 settings:()=>{
  account.settings()
  const mode=button('',()=>{effects.toggle();update()},dialog.querySelector('.playerSetup'))
  function update(){mode.textContent='Graphics · '+(effects.enabled()?'Cinematic':'Balanced')}
  update()
 },
 avatar:()=>{dialog.close();avatar()},
 playAyo:()=>{dialog.close();startAyo()},
 sprint:()=>{if(indoors){toast('Step outside to start 8 AM Rush.');dialog.close();return}$('rush').click()},
 schedule:()=>({hour,days,energy}),
 menu,panel,button,icon,dialog,social:socialUI,send,walk,travel,day,toast,
 location:()=>places[area][0],
 capture(){
   // Draw directly to a small local print without retaining the WebGL buffer.
   const print=document.createElement('canvas')
   const scale=480/Math.max(r.domElement.width,r.domElement.height)
   print.width=Math.round(r.domElement.width*scale)
   print.height=Math.round(r.domElement.height*scale)
   const tags=Array.from(players.values(),o=>o.body.userData.tag).filter(tag=>tag?.visible)
   tags.forEach(tag=>tag.visible=false)
   try{
     r.render(scene,camera)
     print.getContext('2d').drawImage(r.domElement,0,0,print.width,print.height)
   }finally{tags.forEach(tag=>tag.visible=true)}
   return print
 }
})
dialog.addEventListener('close',()=>phone.refresh())
const ayo=ayoTable({menu,button,panel,dialog,send,toast,
  friends:socialUI.friendIds,locate:i=>atlas.open(i)})

$('ayo').onclick=startAyo
$('activities').onclick=()=>{
 menu('Campus')
 panel.className='campusMenu'
 button('Explore campus map',travel).id='openAtlas'
 const captions=['','Study desks & books','Room '+myRoom()+(hall?' / Bunk '+letter():''),'Dining hall & Ayo','Stage & seating','Lecture room']
 const counts=places.map(()=>0)
 for(const {p} of players.values())if(p.id!==id&&(inside(p.x,p.z)!==2||flatOf(p.id)===flatOf(id)))counts[inside(p.x,p.z)]++
 for(const i of [3,2,1,4,5]){
  const item=button('',()=>i===indoors?(i===2&&hall?roomMenu():day()):walk(i+5))
  item.dataset.number='0'+i
  const title=document.createElement('span')
  title.textContent=places[i][0]
  const detail=document.createElement('small')
  detail.textContent=captions[i]+(i===indoors?' · Here':'')+(counts[i]?' · '+counts[i]+' inside':'')
  title.append(detail)
  item.append(title)
 }
 if(!indoors)button('8 AM Rush',()=>{dialog.close();$('rush').click()})
 button('My day · '+energy+'% energy',day)
}
