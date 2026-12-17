import {places,zone,free,advance,decode} from './world.js'
const mobile=matchMedia("(pointer:coarse)").matches
const T=THREE,$=id=>document.getElementById(id),scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.05,180),r=new T.WebGLRenderer({antialias:!mobile,canvas:$('game')})
r.shadowMap.autoUpdate=false;r.shadowMap.needsUpdate=true;r.shadowMap.enabled=!mobile;r.shadowMap.type=T.PCFSoftShadowMap
scene.background=new T.Color(0x81d5ff);scene.fog=new T.FogExp2(0xc1e7ff,.016)
const sun=new T.DirectionalLight(0xffe1b4,2.05)
sun.position.set(-24,38,20);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-36,right:36,bottom:-36,top:36,far:100})
sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.024
scene.add(sun,new T.HemisphereLight(0xfffaff,0xd2cced,1.8))
const cube=new T.BoxGeometry(),orb=new T.DodecahedronGeometry(.5,0),post=new T.CylinderGeometry(.42,.5,1,10),roof=new T.ConeGeometry(.71,1,4).rotateY(Math.PI/4),pi=Math.PI
const mats=new Map()
function mesh(parent,g,c,x,y,z,w,h,d){
 if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c,flatShading:true}))
 const o=new T.Mesh(g,mats.get(c));o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o
}
const group=(parent=scene,x=0,y=0,z=0)=>{let o=new T.Group();parent.add(o);o.position.set(x,y,z);return o}
const world=group(),box=(...a)=>mesh(world,cube,...a),ball=(...a)=>mesh(world,orb,...a),pole=(...a)=>mesh(world,post,...a)
const cream=0xffe5b6,white=0xfff8eb,blue=0x173578,gold=0xffb62b,red=0xd74d39,black=0x242336
function label(str,x,y,z,w,h,rot=0){
 let c=document.createElement('canvas');c.width=1536;c.height=256
 let ctx=c.getContext('2d');ctx.fillStyle='#10295e';ctx.fillRect(0,0,1536,256);ctx.strokeStyle='#ffcc58';ctx.lineWidth=10;ctx.strokeRect(10,10,1516,236)
 ctx.fillStyle='#ffdf84';ctx.textAlign='center';ctx.font='bold 140px Georgia';ctx.fillText(str,768,175,1440)
 let map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 let m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));m.position.set(x,y,z);m.rotation.y=rot;scene.add(m)
}
box(0x7abf50,0,-.21,0,180,.3,180)
for(let x=-5;x<5;x++)for(let z=-26;z<29;z++)box([0xe1bda3,0xe7c5af,0xeac8b2][Math.abs(x*7+z*13)%3],x+.5,-.055,z+.5,.993,.11,.993)
for(let z of [-11,5,-22])for(let s of [-1,1])box(0xe2c2a3,10*s,-.055,z,10,.11,4)
for(let s of [-1,1]){
 for(let z=-26;z<28;z++)if(![-11,5,-22].some(a=>Math.abs(z+.5-a)<2))box(z%2?white:black,5.14*s,.06,z+.5,.28,.2,1)
 let x=6*s
 box(cream,x,3,13,1.7,6,1.7);box(blue,x,3.2,13.86,1.1,4.6,.04)
 for(let y of [.25,.75,5.7,6.1])box(y===.75?gold:white,x,y,13,2,.26,2)
 mesh(world,roof,red,x,6.7,13,2.45,1.05,2.45);ball(gold,x,7.27,13,.3,.4,.3)
 for(let j of [-1,1])pole(white,x+j*.65,3.25,13.89,.24,4.8,.24)
 box(cream,18*s,1,13,22,2,1);box(red,18*s,2.05,13,22,.15,1.2)
 for(let j=9;j<30;j+=3){box(white,j*s,1.17,13,.6,2.34,1.3);box(blue,j*s,.29,13,.68,.58,1.36)}
 for(let j=0;j<3;j++){
 let u=(8+j*2)*s;pole(black,u,2.3,14,.08,4.6,.08);ball(gold,u,4.68,14,.17,.17,.17)
 box(j===1?gold:blue,u+.44*s,3.53,14,.84,2,.04);box(white,u+.44*s,3,14.03,.84,.14,.03).rotation.z=.49*s
 }
}
box(cream,0,5,13,11,1.8,1.18)
for(let y of [4.12,5.89])box(white,0,y,13,11.5,.17,1.55)
mesh(world,roof,red,0,6.44,13,11.8,1,2)
label('CALEB UNIVERSITY',0,5,13.61,10.1,1.44)
label('PLAY YOUR CAMPUS',0,5,12.39,10,1.44,pi)
function building(x,z,a,name,w,floors){
 let g=group(world,x,0,z);g.rotation.y=a
 let b=(...args)=>mesh(g,cube,...args),h=3.4*floors
 b(cream,0,h/2,-6,w,h,11)
 mesh(g,roof,red,0,h+1,-6,w+1,2,12.6)
 for(let j=0;j<floors;j++){
 let y=j*3.4
 b(white,0,y+3.32,-5.6,w+.5,.26,11.8)
 for(let k=-6;k<=6;k+=2){
 b(white,k,y+1.56,-.46,1.55,2.35,.15)
 b(0x35608a,k,y+1.55,-.33,1.28,2.08,.15)
 b(white,k,y+1.6,-.22,.06,2.1,.1);b(white,k,y+2,-.22,1.3,.08,.1)
 if(k%4===0)mesh(g,post,white,k,y+1.6,.15,.37,3.2,.37)
 }
 for(let side of [-1,1])for(let m=2;m<11;m+=2){b(white,side*w/2,y+1.6,-m,.1,2.3,1.5);b(0x426489,side*w/2+side*.08,y+1.6,-m,.1,2,1.3)}
 }
 b(0x703825,0,1.3,-.1,2,2.6,.35);b(gold,0,1.26,.1,.08,2.5,.1)
 label(name.toUpperCase(),x+.45*Math.sin(a),3.35,z+.45*Math.cos(a),6.6,1.17,a)
}
building(0,-26,0,'Caleb University',20,3)
for(let i=1;i<=4;i++){let s=i%2?-1:1;building(s*15,i<3?-11:5,-s*pi/2,places[i][0],14,i===3?1:2)}
let seed=7
function rand(){return (seed=seed*16807%2147483647)/2147483647}
function palm(x,z,h){
 for(let i=0;i<12;i++)pole(i%2?0x965231:0xbc7740,x,h*(i+.5)/12,z,.48-i*.017,h/12+.04,.48-i*.017)
 for(let j=0;j<12;j++){
 let a=j*2.4,g=group(world,x,h,z);g.rotation.y=a
 for(let i=0;i<6;i++){
 let f=i*.48,leaf=mesh(g,orb,[0x247244,0x50a443,0x84bf32][j%3],f,.5*f-.29*f*f+(j%2)*f*.54,0,.95,.21,.95-i*.1)
 leaf.rotation.z=Math.atan(.5-.58*f+j%2*.54)
 }
 }
}
for(let s of [-1,1]){
 for(let z of [-20,-14,-7,0,7,19])palm(s*7,z,5.6+rand()*2)
 for(let i=0;i<120;i++){
 let z=rand()*47-24;if(Math.abs(z-5)<3||Math.abs(z+11)<3)continue
 let x=s*(5.7+rand()*1.4);ball(0x398343,x,.2,z,1,.88,1)
 ball([0xff4d78,0xffba22,white][i%3],x,.62,z,.27,.27,.27)
 }
 for(let i=0;i<55;i++){
 let x=(i%2?31+rand()*7:rand()*38)*s,z=i%2?rand()*65-35:(i%3?30:-32)
 pole(0x705037,x,2,z,1,5,1)
 ball([0x347849,0x68a537,0x33895b][i%3],x,5,z,7,5+rand()*6,7)
 }
}
for(let s of [-1,1]){
 for(let i=0;i<10;i++){
 const x=(10+rand()*13)*s,z=15+rand()*5
 ball(i%2?0x56a839:0x267a47,x,3.4,z,4,4,4);pole(0x975829,x,1.3,z,.48,3,.48)
 }
}
for(let i=0;i<40;i++)ball(white,rand()*105-53,16+rand()*6,-50,13,4,6)
// Batch static scenery into four instanced draws.
world.updateMatrixWorld()
for(let geometry of [cube,orb,post,roof]){
 let list=[];world.traverse(o=>{if(o.geometry===geometry)list.push(o)})
 let m=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({flatShading:true}),list.length)
 list.forEach((o,i)=>{m.setMatrixAt(i,o.matrixWorld);m.setColorAt(i,o.material.color)})
 m.castShadow=m.receiveShadow=true;scene.add(m)
}
scene.remove(world)
function student(look,guest){

 let body=group(),g=group(body),legs=[],arms=[]
 let skin=[0x934626,0x572918,0xbc6f40,0xe29863][look[0]],shirt=[0xffbb14,0x1962da,0xdc3850,0x20ae80][look[1]]
 const part=(...a)=>mesh(g,cube,...a),round=(...a)=>mesh(g,orb,...a)
 round(shirt,0,1,0,.79,.89,.54);part(shirt,0,.89,0,.56,.4,.38)
 round(skin,0,1.64,0,.83,.85,.78)
 for(let s of [-1,1]){
 let l=group(g,s*.151,.74,0),a=group(g,s*.345,1.22,0);legs.push(l);arms.push(a)
 mesh(l,cube,0x25314c,0,-.305,0,.25,.62,.28)
 mesh(l,cube,white,0,-.63,-.05,.27,.19,.43)
 mesh(l,cube,black,0,-.705,-.05,.28,.045,.44)
 mesh(a,orb,shirt,0,-.13,0,.29,.48,.4)
 mesh(a,post,skin,0,-.42,0,.19,.41,.21)
 mesh(a,orb,skin,0,-.61,0,.22,.24,.25)
 round(skin,s*.365,1.61,0,.15,.21,.14)
 round(black,s*.14,1.63,-.346,.072,.118,.058)
 part(blue,s*.19,1.12,0,.07,.45,.5)
 }
 part(white,0,1.49,-.355,.13,.027,.022)
 round(0x201825,0,1.91,.04,.92,.58,.87)
 if(look[2]!==1)for(let i=0;i<(mobile&&guest!==id?0:13);i++)round(0x201825,.318*Math.sin(i*2.4),1.93+.04*Math.sin(i),.3*Math.cos(i*2.4),.33,.33,.33)
 if(look[2]===2)round(black,0,2.22,0,.59,.51,.58)
 if(look[2]===3)round(black,0,1.52,.34,.8,1.2,.45)
 part(blue,0,1,.31,.5,.64,.26);part(0x2652a8,0,.91,.46,.43,.31,.09);part(gold,0,1,.515,.39,.04,.03)
 part(white,0,1.19,.451,.11,.086,.026)
 if(guest!==id){
 const c=document.createElement('canvas');c.width=256;c.height=64
 const ctx=c.getContext('2d');ctx.fillStyle='#112249';ctx.beginPath();ctx.roundRect(0,0,256,64,32);ctx.fill()
 ctx.fillStyle='white';ctx.font='bold 32px Arial';ctx.textAlign='center';ctx.fillText('Guest '+guest,128,43)
 let tag=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c)}));tag.scale.set(1.3,.325,1);tag.position.y=2.65;body.add(tag);body.userData.tag=tag
 }
 body.traverse(o=>o.castShadow=false);mesh(body,orb,0x715b56,0,.018,0,.96,.018,.6).castShadow=false;return {body,g,arms,legs,look:String(look)}
}
const players=new Map(),visited=new Set(),keys={},log=[],dialog=document.querySelector('dialog'),panel=document.querySelector('section')
let me,id,ws,yaw=0,pitch=.16,jx=0,jz=0,look=JSON.parse(localStorage.look||'[0,0,0]'),timer,area=0
function toast(t){$('toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3000)}
function send(o){if(ws?.readyState===1)ws.send(JSON.stringify(o))}
function removeStudent(body){
 const tag=body.userData.tag
 if(tag){tag.material.map.dispose();tag.material.dispose()}
 scene.remove(body)
}
function connect(){
 if(window.parent!==window)window.parent.postMessage('life-ready',location.origin)
}
window.addEventListener('message',event=>{
 if(event.origin!==location.origin||event.source!==window.parent||!event.data?.pilot||ws?.readyState<2)return
 const {endpoint,token}=event.data
 if(!endpoint.startsWith('wss://'))return
 ws=new WebSocket(endpoint)
 ws.onopen=()=>ws.send(token)
 ws.binaryType='arraybuffer'
 ws.onclose=e=>{if(e.code===4003){$('online').textContent='Access denied';toast('Check your pilot access and close any other game tab.');return}$('online').textContent='Reconnecting';setTimeout(connect,2400)}
 ws.onmessage=e=>{
 let m=typeof e.data==='string'?JSON.parse(e.data):{players:decode(e.data)}
 if(m.id){id=m.id;send({look});return}
 if(m.chat){
 let line='Guest '+m.from+' · '+m.chat
 log.push([m.area,line]);if(log.length>25)log.shift()
 toast(line);messages();return
 }
 if($('online').textContent!==m.players.length+' online')$('online').textContent=m.players.length+' online'
 for(let [i,o] of players)if(!m.players.some(p=>p.id===i)){removeStudent(o.body);players.delete(i)}
 for(let p of m.players){
 let o=players.get(p.id)
 if(!o||o.look!==String(p.look)){
 if(o)removeStudent(o.body)
 o=student(p.look,p.id);players.set(p.id,o);o.body.position.set(p.x,0,p.z)
 }
 o.p=p
 if(p.id===id){
 me=o;area=zone(p.x,p.z);if($('place').textContent!==places[area][0])$('place').textContent=places[area][0]
 let [,x,z]=places[area]
 updateDay(p);if(area&&!visited.has(area)&&Math.hypot(p.x-x,p.z-z)<3.8){
 visited.add(area);$('score').textContent=visited.size+'/5';$('bar').value=visited.size
 let next=places.find((v,i)=>i&&!visited.has(i))
 $('goal').textContent=next?'Visit '+next[0]:'Campus explorer!'
 toast(next?'✓ '+places[area][0]+' discovered':'★ Campus tour complete!')
 }
 }
 }
 }
})
const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+d+'"/></svg>'
$('where').innerHTML=icon('M12 22S4 14 4 9a8 8 0 1 1 16 0q0 5-8 13 M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0')+'<span id="place">Main Gate</span>⌄'
function menu(name){
 document.querySelector('h2').textContent=name;panel.replaceChildren();dialog.showModal()
}
function button(text,fn,parent=panel){let b=document.createElement('button');b.textContent=text;b.onclick=fn;parent.append(b);return b}
$('close').onclick=()=>dialog.close()
function travel(){
 menu('Campus map')
 let map=document.createElement('canvas');map.id='plan';map.width=620;map.height=320;panel.append(map)
 let ctx=map.getContext('2d');ctx.fillStyle='#88c672';ctx.fillRect(0,0,620,320)
 ctx.fillStyle='#ffe1b6';ctx.fillRect(260,0,100,320)
 for(let z of [-11,5])ctx.fillRect(110,170+z*6-12,400,24)
 places.forEach(([name,x,z],i)=>{
 let a=310+x*16,b=170+z*6
 ctx.fillStyle=i===area?'#fbc647':'#142e57';ctx.beginPath();ctx.roundRect(a-99,b-20,198,40,12);ctx.fill()
 ctx.fillStyle=i===area?'#142e57':'white';ctx.font='bold 20px Arial';ctx.textAlign='center';ctx.fillText(name,a,b+7)
 })
 if(me){ctx.fillStyle='#1760ff';ctx.strokeStyle='white';ctx.lineWidth=4;ctx.beginPath();ctx.arc(310+me.p.x*10,170+me.p.z*6,9,0,pi*2);ctx.fill();ctx.stroke()}
 map.onclick=e=>{let a=e.offsetX*620/map.clientWidth,b=e.offsetY*320/map.clientHeight
 places.forEach(([,x,z],i)=>{if(Math.abs(a-310-x*16)<99&&Math.abs(b-170-z*6)<20)panel.querySelectorAll('button')[i].click()})}

 places.forEach(([name,x,z],i)=>destination(i,name,x,z))
}
function destination(i,name,x,z){
 button((i===area?'● ':visited.has(i)?'✓ ':'')+name,()=>{
 send({go:i});yaw=i&&i<5?Math.sign(x)*-pi/2:0;dialog.close()
 })
}
$('quest').onclick=$('where').onclick=travel
function messages(){
 if(!$('log'))return
 $('log').textContent=log.filter(v=>v[0]===area).slice(-5).map(v=>v[1]).join('\n')||'No messages here yet.'
}
function chat(){
 menu(places[area][0]+' chat')
 panel.innerHTML='<div id="log"></div><input maxlength="120" placeholder="Say hello…" aria-label="Message">'
 messages()
 let input=panel.lastChild
 function post(){if(input.value.trim()){send({chat:input.value});input.value=''}}
 input.onkeydown=e=>{if(e.key==='Enter')post()};button('Send',post);input.focus()
}
function avatar(){
 menu('Your avatar')
 let sets=[['Cocoa','Ebony','Chestnut','Honey'],['Gold','Blue','Red','Green'],['Curls','Crop','Bun','Long']]
 sets.forEach((set,i)=>{
 let b=button('',()=>{look[i]=(look[i]+1)%4;localStorage.look=JSON.stringify(look);send({look});update()})
 function update(){b.textContent=['Skin','Shirt','Hair'][i]+'   ·   '+set[look[i]]+'    ›'}update()
 })
}
function emotes(){menu('Emotes');for(let emote of ['Wave','Dance','Sit'])button(emote,()=>{send({emote});dialog.close()})}
function friends(){menu('On campus');for(let {p} of players.values())button('Guest '+p.id+(p.id===id?' (you)':'')+' · '+places[zone(p.x,p.z)][0],()=>joinGuest(p))}
function joinGuest(p){send({go:zone(p.x,p.z)});dialog.close()}
$('help').onclick=()=>{menu('Play your campus');panel.textContent='Walk with WASD, arrows or the joystick. Hold Shift to run. Drag the scene to look around. Visit all five destinations on foot or use Map. Tap People to travel to another guest’s area. Chat is public within each area. This is a guest demo. Keep personal details private.'}
;['Map','People','Chat','Emotes','Avatar'].forEach((name,i)=>{
 let b=button(name,[travel,friends,chat,emotes,avatar][i],document.querySelector('nav'))
 b.innerHTML=icon(['M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16','M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-2a7 5 0 0 1 14 0v2M17 4q6 3 0 7M19 15q4 1 3 6','M4 3h16q2 0 2 2v11q0 2-2 2H9l-6 4V5q0-2 1-2M8 9h9M8 13h6','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 14q4 6 8 0M9 9v1M15 9v1','M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z'][i])+name
})
onkeydown=e=>{if(dialog.open)return;keys[e.key.toLowerCase()]=1;if(e.key.toLowerCase()==='m')travel();if(e.key.toLowerCase()==='f')day();if(e.key==='Enter'){e.preventDefault();chat()}}
onkeyup=e=>delete keys[e.key.toLowerCase()]
onblur=()=>{for(let k in keys)delete keys[k];jx=jz=0}
let canvas=$('game'),stick=$('stick')
let cx=0,cy=0
canvas.onpointerdown=e=>{cx=e.clientX;cy=e.clientY;canvas.setPointerCapture(e.pointerId)}
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw-=(e.clientX-cx)*.006;cx=e.clientX;pitch=Math.max(-.07,Math.min(.86,pitch+(e.clientY-cy)*.004));cy=e.clientY}}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
stick.onpointermove=e=>{
 if(!stick.hasPointerCapture(e.pointerId))return
 let a=stick.getBoundingClientRect(),x=e.clientX-a.left-55,z=e.clientY-a.top-55,n=Math.max(37,Math.hypot(x,z));jx=x/n;jz=z/n
 stick.firstChild.style.transform='translate('+jx*37+'px,'+jz*37+'px)'
}
stick.onlostpointercapture=()=>{jx=jz=0;stick.firstChild.style.transform=''}
let lastSent=0,wasMoving=false,prev=0,stopTime=0
function input(){
 if(dialog.open||ws?.readyState!==1||document.hidden)return {x:0,z:0}
 const x=jx+(keys.d||keys.arrowright||0)-(keys.a||keys.arrowleft||0)
 const z=jz+(keys.s||keys.arrowdown||0)-(keys.w||keys.arrowup||0)
 const n=Math.max(1,Math.hypot(x,z)),c=Math.cos(yaw),s=Math.sin(yaw)
 return {x:(x*c+z*s)/n,z:(z*c-x*s)/n,run:!!keys.shift||Math.hypot(jx,jz)>.95}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){onblur();send({x:0,z:0})}})
onresize=()=>{camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<1?Math.min(102,2*Math.atan(.48/camera.aspect)*180/pi+8):64;camera.updateProjectionMatrix();r.setPixelRatio(Math.min(devicePixelRatio,mobile?1:1.35,1100/innerWidth));r.setSize(innerWidth,innerHeight)}
onresize();connect()
let lastFrame='',prevTime=0
function draw(ms){
 requestAnimationFrame(draw)
 if(!me)return
 const dt=Math.min(.06,(ms-prev)/1000);prev=ms
 if(!dialog.open)yaw+=dt*1.6*((keys.q||0)-(keys.e||0))
 const cmd=input(),moving=!!(cmd.x||cmd.z)
 if(moving!==wasMoving||moving&&ms-lastSent>=60){
   send(cmd);lastSent=ms
   if(!moving)stopTime=ms
   wasMoving=moving
 }
 let t=ms*.001
 for(let {body,g,arms,legs,p} of players.values()){
 const v=body.position,local=p.id===id
 const error=Math.hypot(p.x-v.x,p.z-v.z)
 if(error>4)v.set(p.x,0,p.z)
 if(local&&moving){
   advance(v,cmd.x,cmd.z,dt*(cmd.run?6.4:3.8))
   body.rotation.y=Math.atan2(-cmd.x,-cmd.z)
 }
 if(!local||!moving&&ms-stopTime>140||error>1.6){
   const blend=1-Math.exp(-dt*(local?9:16))
   v.x+=(p.x-v.x)*blend;v.z+=(p.z-v.z)*blend
   if(!local||!moving)body.rotation.y=p.a
 }
 if(!local){
   body.visible=v.distanceToSquared(me.body.position)<(mobile?256:1024)
   if(!body.visible)continue
 }
 let dance=p.emote==='Dance',sit=p.emote==='Sit',swing=(local?moving:p.move)?Math.sin(t*12)*.68:dance?Math.sin(t*9)*.45:0
 g.position.y=sit?-.54:Math.abs(swing)*.11+.012*Math.sin(t*3)
 g.rotation.z=dance?.25*Math.cos(t*9):0
 for(let i of [0,1]){
 legs[i].rotation.x=sit?1.55:swing*(i?1:-1)
 arms[i].rotation.x=-swing*(i?1:-1)
 arms[i].rotation.z=dance?(i?2:-2):i&&p.emote==='Wave'?2.6+Math.sin(t*12)*.45:(i?.1:-.1)
 }
 }
 let {x,z}=me.body.position,s=Math.sin(yaw),c=Math.cos(yaw),d=.3
 while(d<6.5&&freeCamera(x+s*d,z+c*d))d+=.1
 camera.position.set(x+s*d,1.62+d*(pitch+.16),z+c*d)
 camera.lookAt(x-s*3,1.7-3*pitch+.76,z-c*3)
 const frame=[innerWidth,innerHeight,yaw,pitch,...Array.from(players.values(),o=>[o.p.id,o.body.position.x.toFixed(3),o.body.position.z.toFixed(3),o.look,o.p.emote,o.p.move])].join()
 if(!moving&&frame===lastFrame&&ms-prevTime<300&&![...players.values()].some(o=>o.p.move||o.p.emote))return
 lastFrame=frame;prevTime=ms;r.render(scene,camera)
}
function freeCamera(x,z){return z> -25.7&&!(Math.abs(x)>14.6&&z<12.5&&z>-18.4)&&!(Math.abs(x)>5&&Math.abs(z-13)<.95)}
requestAnimationFrame(draw)
// Local practice mode. These stats carry no persistent value.
let energy=70,points=0,hour=8,days=1,near=false
const actions=['Plan a study day','Study for a test','Take a nap','Eat jollof rice','Join rehearsal','Attend a lecture']
const cost=[0,25,-45,-30,15,35],gain=[0,3,0,0,1,4]
function updateDay(p){
 const [,x,z]=places[area]
 near=Math.hypot(p.x-x,p.z-z)<3.8
 const line=(near?actions[area]:'My day')+' · '+hour+':00'
 if($('day').dataset.line!==line){
 $('day').dataset.line=line
 $('day').innerHTML='<small>DAY '+days+' · '+energy+'% ENERGY</small><br>'+line
 }
}
function day(){
 menu('Day '+days+' · '+hour+':00')
 panel.textContent='Energy '+energy+'%  •  Study points '+points+'/10. Earn 10 points by 18:00. Rest at David Hall or eat at the cafeteria to recover.'
 if(points>=10||hour>=18){
 panel.textContent=points>=10?'You made the honour roll!':'Classes are over. Try balancing your study time and breaks tomorrow.'
 button('Start next day',()=>{days++;energy=70;hour=8;points=0;dialog.close()})
 }else if(near&&area){
 let i=area
 button(actions[i]+' · 1 hour · '+(cost[i]>0?'−':'+')+Math.abs(cost[i])+'% energy',()=>{
 if(energy<cost[i]){panel.textContent='Low energy. Head to David Hall or the New Cafeteria.';button('Campus map',travel);return}
 energy=Math.min(100,energy-cost[i]);points+=gain[i];hour++;day()
 })
 }
 button('Campus map',travel)
}
$('day').onclick=day
