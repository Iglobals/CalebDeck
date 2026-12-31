import {makeCamera} from './camera-mode.js'
import {daylight,timeOfDay} from './daylight.js'
import {accountUI,playerName} from './account.js'
import {makePhone} from './phone.js'
import {interior,fabrics} from './rooms.js'
import {inside,point,facing} from './world.js'
import {ayoTable} from './ayo-ui.js'
import {social} from './social.js'
import {campus} from './campus.js'
import {challenge} from './rush.js'
import {model,pose,release,stride} from './student.js'
import {fitting,closeStudio,renderStudio} from './fitting.js'
import {roster,movementSender} from './network.js'
import {places,zone,free,advance} from './world.js'
const mobile=matchMedia("(pointer:coarse)").matches
const T=THREE,$=id=>document.getElementById(id),scene=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.05,180),r=new T.WebGLRenderer({antialias:!mobile,canvas:$('game')})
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
box(0x61b959,0,-.21,0,180,.3,180)
for(let x=-5;x<5;x++)for(let z=-26;z<29;z++)box([0xe0bca4,0xe6c2aa,0xe8c6b0][Math.abs(x*7+z*13)%3],x+.5,-.055,z+.5,1,.11,1)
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
// Edging, gate lanterns, fluted pillars and hand-painted house colours.
for(const s of [-1,1]){
 for(let z=-25;z<23;z+=2){
  if(Math.abs(z+11)>2&&Math.abs(z-5)>2&&Math.abs(z+22)>2)
    box(0xb8765c,4.69*s,.004,z,.14,.008,2)
 }
 for(const z of [14.1,11.9]){
  box(black,5.97*s,3.21,z,.43,.73,.4)
  box(0xffca60,5.97*s,3.23,z,.46,.53,.42)
  mesh(world,roof,black,5.97*s,3.71,z,.7,.32,.66)
 }
 for(let i=0;i<3;i++)box(gold,s*(4.64-i*.17),4.01,13,.14,.16,1.35)
 for(let j=0;j<4;j++){
  const z=-18+j*8,x=s*7.5
  pole(black,x,2.42,z,.126,4.9,.126)
  ball(gold,x,4.94,z,.24,.24,.24)
  box(black,x-s*.42,4.74,z,.9,.066,.08)
  box(j%2?blue:0xd64b3b,x-s*.5,3.77,z,.81,1.83,.055)
  for(let k=0;k<3;k++)box(k===1?white:gold,x-s*.5,3.46+.22*k,z,.78,.107,.068).rotation.z=-s*.48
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
 const accent=name==='Library'?0x25477e:name==='David Hall'?0x397061:name==='New Cafeteria'?0xc44732:0x7c4250
 b(cream,0,h/2,-6,w,h,11)
 b(accent,0,.28,-.456,w,.56,.112)
 for(let side of [-1,1]){
  b(accent,side*1.12,1.37,-.15,.22,2.74,.65)
  b(gold,side*1.12,2.64,-.12,.29,.13,.79)
  b(0x633f39,side*2.75,.31,.22,1.32,.62,.46)
  b(0xb56640,side*2.75,.6,.22,1.42,.12,.52)
  for(let j=0;j<9;j++){
    const u=side*(2.22+j*.13)
    mesh(g,orb,j%2?0x2a8753:0x5eaf38,u,.76,.25,.36,.5,.48)
    mesh(g,orb,j%2?0xffb036:0xff6355,u,.98+j%2*.07,.27,.15,.18,.16)
  }
 }
 b(accent,0,2.75,.065,6.75,.13,1.18)
 b(gold,0,2.84,.065,6.8,.044,1.26)
 for(let i=0;i<9;i++) b(i%2?0x9e4734:0xa54e36,0,h+.18+i*.18,-.42-i*.53,w+.75-i*.94,.08,.14)
 mesh(g,roof,red,0,h+1,-6,w+1,2,12.6)
 for(let j=0;j<floors;j++){
 let y=j*3.4
 b(white,0,y+3.32,-5.6,w+.5,.26,11.8)
 for(let k=-6;k<=6;k+=2){
 b(white,k,y+1.56,-.46,1.55,2.35,.15)
 const pane=b(0x23476a,k,y+1.55,-.33,1.28,2.08,.15)
 if((j+Math.abs(k)/2+floors)%3!==1&&k!==0)panes.push(pane)
 b(0x65a0bb,k,y+2.31,-.245,1.28,.5,.02)
 b(0x477993,k,y+1.8,-.245,1.28,.37,.02)
 b(white,k,y+.48,-.31,1.72,.105,.47)
 if(j===0&&Math.abs(k)>1){
  b(accent,k,y+2.78,.02,1.8,.14,.91).rotation.x=.16
  b(gold,k,y+2.66,.45,1.8,.1,.06)
 }
 b(white,k,y+1.6,-.22,.06,2.1,.1);b(white,k,y+2,-.22,1.3,.08,.1)
 if(k%4===0)mesh(g,post,white,k,y+1.6,.15,.37,3.2,.37)
 }
 for(let side of [-1,1])for(let m=2;m<11;m+=2){b(white,side*w/2,y+1.6,-m,.1,2.3,1.5);b(0x426489,side*w/2+side*.08,y+1.6,-m,.1,2,1.3)}
 }
 b(0x14282b,0,1.3,-.1,2.28,2.7,.35)
 b(0xe9b578,0,2.51,.112,1.93,.09,.07)
 for(const side of [-1,1]){
  b(0x314866,side*.87,1.25,.092,.31,2.38,.04)
  b(0x6494ac,side*.87,2.126,.12,.31,.39,.021)
  b(gold,side*.72,1.262,.151,.05,.424,.055)
  b(0xa15a34,side*.87,.54,.088,.34,.708,.049)
 }
 label(name.toUpperCase(),x+.45*Math.sin(a),3.35,z+.45*Math.cos(a),6.6,1.17,a)
}
building(0,-26,0,'Caleb University',20,3)
for(let i=1;i<=4;i++){let s=i%2?-1:1;building(s*15,i<3?-11:5,-s*pi/2,places[i][0],14,i===3?1:2)}
let seed=7
function rand(){return (seed=seed*16807%2147483647)/2147483647}
// Curved palm blades replace dozens of overlapping solids per tree.
const blade=new T.BufferGeometry(),vertices=[],indices=[]
for(let i=0;i<=9;i++){
 const t=i/9,w=.39*Math.sin(Math.PI*t)**.68+.015
 for(const side of [-1,0,1])vertices.push(t*3,1.75*t-2.43*t*t-Math.abs(side)*w*.47,side*w)
 const n=i*3
 if(i<9)for(let k=n;k<n+2;k++)indices.push(k,k+1,k+3,k+1,k+4,k+3)
}
blade.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
blade.setIndex(indices);blade.computeVertexNormals()
function palm(x,z,h){
 for(let i=0;i<10;i++)pole(i%2?0x965231:0xbc7740,x,h*(i+.5)/10,z,.42-i*.017,h/10+.045,.42-i*.017)
 for(let j=0;j<15;j++){
  const leaf=mesh(world,blade,[0x247244,0x50a443,0x84bf32,0x277856][j%4],x,h,z,.88+(j%3)*.13,1,1)
  leaf.rotation.order='YXZ';leaf.rotation.y=j*2.4;leaf.rotation.z=(j%5)*.182-.35
 }
 for(let j=0;j<4;j++)ball(0x7ba238,x+Math.cos(j*1.57)*.21,h-.3,z+Math.sin(j*1.57)*.21,.35,.5,.35)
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

// Draw a single translucent, world-aligned shade layer. No texture uploads per frame.
const shade=document.createElement('canvas')
shade.width=shade.height=1024
const q=shade.getContext('2d')
q.translate(512,512);q.scale(16,16)
q.fillStyle='#321d4a'
q.globalAlpha=.17
for(const sign of [-1,1]){
 for(const z of [-11,5])q.fillRect(sign*15-1.5,z-7,3,14)
 for(const z of [-20,-14,-7,0,7,19]){
  q.save()
  q.translate(sign*7,z)
  q.rotate(-.56)
  q.fillRect(0,-.126,4.4,.25)
  q.translate(4.4,0)
  for(let k=0;k<11;k++){
   q.rotate(2.4)
   q.beginPath()
   q.ellipse(1.24,0,1.42,.22,0,0,pi*2);q.fill()
  }
  q.restore()
 }
}
q.globalAlpha=.23
q.fillRect(-2.88,9.55,11,2)
for(const x of [-6,6]){
 q.beginPath()
 q.moveTo(x-1,13.6);q.lineTo(x+1,13.6);q.lineTo(x+4.13,9.55);q.lineTo(x+2.12,9.55);q.fill()
}
const shadePlane=new T.Mesh(new T.PlaneGeometry(64,64),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false}))
shadePlane.rotation.x=-pi/2;shadePlane.position.y=.009;scene.add(shadePlane)
// Batch static meshes by shape.
world.updateMatrixWorld()
for(let geometry of [cube,orb,post,roof,blade]){
 let list=[];world.traverse(o=>{if(o.geometry===geometry)list.push(o)})
 let m=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({flatShading:true}),list.length)
 if(geometry===blade)m.material.side=T.DoubleSide
 list.forEach((o,i)=>{m.setMatrixAt(i,o.matrixWorld);m.setColorAt(i,o.material.color)})
 m.castShadow=m.receiveShadow=true;scene.add(m)
}
const light=daylight(scene,sun,fill,panes)
scene.remove(world)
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
 return (Math.abs(x-19)<.1||Math.abs(x-23)<.1)&&Math.abs(Math.abs(z+11)-3)<.1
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
     const seat=me.p.z>5?2:-2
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
  const a=t*.27+i*2.12
  const before=o.body.position.z
  o.body.position.set(i===0?-3.4:i===1?3.5:-2.45,0,Math.sin(a)*10+(i===2?-8:0))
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
let intro=true,appearanceSync=false,savedDecor=false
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
   if(Array.isArray(saved)&&saved.length===4&&saved.every(x=>Number.isInteger(x)&&x>=0&&x<4))look=saved
 }catch{}
 if(!endpoint.startsWith('wss://'))return
 const receivePlayers=roster()
 sendMovement=movementSender(send)
 ws=new WebSocket(endpoint)
 ws.onopen=()=>ws.send(token)
 ws.binaryType='arraybuffer'
 ws.onclose=e=>{photoMode.reset();phone.reset();ayo.reset(false);if([4010,4005,4004,4003].includes(e.code)){dialog.close();window.parent.postMessage({lifeClosed:e.code},location.origin);return}$('online').textContent='Reconnecting';setTimeout(connect,2400)}
 ws.onmessage=e=>{
 let m=typeof e.data==='string'?JSON.parse(e.data):{players:receivePlayers(e.data)}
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
   walking=null
   if(m.arrived===11||m.arrived===12) setTimeout(()=>{if(!dialog.open&&me?.p.emote==='Sit'&&inside(me.p.x,me.p.z)===3)ayo.open()},350)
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
 for(let [i,o] of players)if(!m.players.some(p=>p.id===i)){removeStudent(o.body);players.delete(i)}
 for(let p of m.players){
 let o=players.get(p.id)
 if(!o||o.alias!==playerName(p.id)||o.look!==String(p.look)||o.bag!==(bags[p.id]||0)){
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
let tour
async function openTour(){
 if(!me||ayo.busy()||walking!==null){toast('Finish your game or walk first.');return}
 try{
  const {createTour}=await import('./tour.js')
  if(!dialog.open||!$('tourStart')||!me)return
  tour??=createTour(r)
  send({x:0,z:0});onblur()
  dialog.close()
  tour.open(look)
 }catch{toast('Tour unavailable. Reload campus to retry.')}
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
$('help').onclick=()=>{menu('Play your campus');panel.textContent='Walk with WASD, arrows or the joystick. Hold Shift to run. Drag the scene to look around. Visit all five destinations on foot or use Map. Select a campus destination to walk through its entrance. Move manually to take control. Tap People to find a player’s area. Select Walk here to follow the gold dots or Fast travel to jump there. Area chat reaches your location. Nearby reaches anyone within 8 m. Mute hides a guest’s messages for this session. Keep personal details private.'}
;['Map','People','Chat','Emotes','Avatar'].forEach((name,i)=>{
 let b=button(name,[travel,friends,chat,emotes,avatar][i],document.querySelector('nav'))
 b.innerHTML=icon(['M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16','M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21v-2a7 5 0 0 1 14 0v2M17 4q6 3 0 7M19 15q4 1 3 6','M4 3h16q2 0 2 2v11q0 2-2 2H9l-6 4V5q0-2 1-2M8 9h9M8 13h6','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 14q4 6 8 0M9 9v1M15 9v1','M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5z'][i])+name
})
const startAyo=()=>{
 if(ayo.busy() || atBoard())ayo.open()
 else walk('table')
}
function atBoard(){
 return me && inside(me.p.x,me.p.z)===3 && me.p.emote==='Sit' && Math.abs(me.p.x+21)<.25 && Math.abs(Math.abs(me.p.z-5)-2)<.25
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
 if(tour?.active)return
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
onresize=()=>{camera.aspect=innerWidth/innerHeight;camera.fov=camera.aspect<1?Math.min(102,2*Math.atan(.48/camera.aspect)*180/pi+8):64;camera.updateProjectionMatrix();r.setPixelRatio(Math.min(devicePixelRatio,mobile?1:1.35,1100/innerWidth));r.setSize(innerWidth,innerHeight,false)}
onresize();connect()
let lastFrame='',prevTime=0
function turn(body,angle,dt){
 const delta=angle-body.rotation.y
 body.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*20))
}
function draw(ms){
 requestAnimationFrame(draw)
 if(tour?.active){
  if(!dialog.open&&ws?.readyState===1){tour.draw(ms);return}
  tour.close()
 }
 if(rush.draw(r,ms)||renderStudio(r,ms*.001)||!me)return
 // Keep room updates flowing under the phone without rendering campus at full speed.
 if(phone.active()&&ms-prev<100)return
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
 const nearDoor=!room&&area>0&&Math.hypot(me.p.x-places[area][1],me.p.z-places[area][2])<4
 const use=$('interact')
 const label=walking!==null?'Stop walking':nearDoor?'Enter '+places[area][0]:
   room&&room===phone.task()?'Take photo':room===3?(atBoard()?'Play Ayo':'Sit at Ayo table'):room===2&&hall?'My room · '+myRoom():room===2?(me.p.emote==='Sit'?'Rest on bed':'Go to bed'):room?actions[room]:''
 if(use.textContent!==label){use.textContent=label;use.hidden=!label}
 if(walking!==null && me.p.move&&!moving){
   const angle=me.p.a-yaw
   yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*4))
 }
 if(moving)intro=false
 for(const rig of players.values()){
 const {body,p}=rig
 const v=body.position,local=p.id===id
 const oldX=v.x,oldZ=v.z
 const error=Math.hypot(p.x-v.x,p.z-v.z)
 if(error>4)v.set(p.x,0,p.z)
 if(local&&moving){
   advance(v,cmd.x,cmd.z,dt*(cmd.run?6.4:3.8))
   turn(body,Math.atan2(-cmd.x,-cmd.z),dt)
 }
 if(!local||!moving&&ms-stopTime>140||error>1.6){
   const blend=1-Math.exp(-dt*(local?9:16))
   v.x+=(p.x-v.x)*blend;v.z+=(p.z-v.z)*blend
   if(local&&intro)body.rotation.y=pi-.23
   else if(!local||!moving)turn(body,p.a,dt)
 }
 if(!local){
   if(body.userData.tag)body.userData.tag.visible=!photoMode.active
   body.visible=(room!==2||flatOf(id)===flatOf(p.id))&&inside(p.x,p.z)===room&&v.distanceToSquared(me.body.position)<(mobile?256:1024)
   if(!body.visible)continue
 }
 const travel=Math.hypot(v.x-oldX,v.z-oldZ)
 const dance=p.emote==='Dance',sit=p.emote==='Sit'
 const swing=dance?Math.sin(t*9)*.45:stride(rig,dt,travel,local?cmd.run:travel>dt*5)
 if(local&&photoMode.active&&!sit){
   body.rotation.y=yaw+pi-.18
   pose(rig,t,0,photoMode.pose===2,false,photoMode.pose===1)
 }else pose(rig,t,swing,dance,sit,p.emote==='Wave')
 if(room===2 && sit && (Math.abs(p.x-19)<.1||Math.abs(p.x-23)<.1) && Math.abs(Math.abs(p.z+11)-3)<.1){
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
   if(room===5)camera.position.x=Math.max(-6.2,Math.min(6.2,camera.position.x))
   else camera.position.z=Math.max(places[room][2]-6.2,Math.min(places[room][2]+6.2,camera.position.z))
   const seatedPanel=close&&dialog.open&&panel.classList.contains('ayoPanel')&&camera.aspect<.9
   camera.lookAt(px-Math.sin(yaw)*1.25,seatedPanel?-2.05:close?1.14:1.38,pz-Math.cos(yaw)*1.25)
 }else{
 while(d<(intro?4.56:5.68)&&freeCamera(x+s*d,z+c*d))d+=.1
 camera.position.set(x+s*d,1.62+d*(pitch+.16),z+c*d)
 camera.lookAt(x-s*3,1.7-3*pitch+(intro?.53:.56),z-c*3)
 }
 if(photoMode.active){
   if(!onBed()&&!atBoard()){
     const range=room?3.95:Math.max(.86,Math.min(4.3,d))
     camera.position.set(x+Math.sin(yaw)*range,1.93+pitch*2.8,z+Math.cos(yaw)*range)
     if(room){
       const axis=room===5?'x':'z'
       const center=room===5?0:places[room][2]
       camera.position[axis]=Math.max(center-6.2,Math.min(center+6.2,camera.position[axis]))
     }
     camera.lookAt(x,1.26+(photoMode.zoom-1)*.46,z)
   }
   if(camera.zoom!==photoMode.zoom){
     camera.zoom=photoMode.zoom
     camera.updateProjectionMatrix()
   }
   r.render(scene,camera)
   photoMode.afterRender()
   return
 }
 if(room===2&&draftStyle!==null&&dialog.open&&panel.classList.contains('decor'))return focusBed()
 const frame=[room,innerWidth,innerHeight,yaw,pitch,...Array.from(players.values(),o=>[o.p.id,o.body.position.x.toFixed(3),o.body.position.z.toFixed(3),o.look,o.p.emote,o.p.move])].join()
 if(!moving&&frame===lastFrame&&ms-prevTime<(mobile?65:42)&&![...players.values()].some(o=>o.p.move||o.p.emote))return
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
 }else if(near&&area){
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

const atlas=campus({openTour,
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
     r.render(scene,camera)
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
 settings:account.settings,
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
 button('3D campus tour · Solo preview',openTour).id='tourStart'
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
